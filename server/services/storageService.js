const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const mongoose = require('mongoose');
const {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');

const SAFE_STORAGE_KEY_REGEX = /^documents\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.[a-z0-9]+$/;

function validateStorageKey(key) {
  if (
    typeof key !== 'string' ||
    !SAFE_STORAGE_KEY_REGEX.test(key) ||
    key.includes('..') ||
    key.includes('\\')
  ) {
    const err = new Error('Invalid storage object key.');
    err.statusCode = 400;
    throw err;
  }
}

function isR2Configured(env = process.env) {
  const hasEndpointOrAccount = Boolean(
    (env.R2_ENDPOINT && env.R2_ENDPOINT.trim()) ||
      (env.R2_ACCOUNT_ID && env.R2_ACCOUNT_ID.trim())
  );

  return Boolean(
    hasEndpointOrAccount &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_ACCESS_KEY_ID.trim() &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_SECRET_ACCESS_KEY.trim() &&
      env.R2_BUCKET_NAME &&
      env.R2_BUCKET_NAME.trim()
  );
}

function createR2StorageAdapter(env = process.env) {
  const bucketName = env.R2_BUCKET_NAME.trim();
  const endpoint =
    env.R2_ENDPOINT && env.R2_ENDPOINT.trim()
      ? env.R2_ENDPOINT.trim()
      : `https://${env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`;
  const region = env.R2_REGION && env.R2_REGION.trim() ? env.R2_REGION.trim() : 'auto';

  const client = new S3Client({
    region,
    endpoint,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID.trim(),
      secretAccessKey: env.R2_SECRET_ACCESS_KEY.trim(),
    },
  });

  return {
    provider: 'r2',
    isCloud: true,

    async putObject({ key, body, contentType }) {
      validateStorageKey(key);
      await client.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: key,
          Body: body,
          ContentType: contentType,
        })
      );
    },

    async headObject(key) {
      validateStorageKey(key);
      try {
        await client.send(
          new HeadObjectCommand({
            Bucket: bucketName,
            Key: key,
          })
        );
        return true;
      } catch (err) {
        if (err?.name === 'NotFound' || err?.$metadata?.httpStatusCode === 404) {
          return false;
        }
        throw err;
      }
    },

    async getObjectStream(key) {
      validateStorageKey(key);
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucketName,
          Key: key,
        })
      );
      return response.Body;
    },

    async deleteObject(key) {
      validateStorageKey(key);
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: key,
        })
      );
    },
  };
}

function createLocalStorageAdapter(baseDir) {
  const resolvedBase = path.resolve(baseDir);

  function resolveSafePath(key) {
    validateStorageKey(key);
    const targetPath = path.resolve(resolvedBase, key);
    if (!targetPath.startsWith(`${resolvedBase}${path.sep}`)) {
      const err = new Error('Storage path traversal blocked.');
      err.statusCode = 400;
      throw err;
    }
    return targetPath;
  }

  return {
    provider: 'local',
    isCloud: false,

    async putObject({ key, body }) {
      const targetPath = resolveSafePath(key);
      await fsp.mkdir(path.dirname(targetPath), { recursive: true });
      await fsp.writeFile(targetPath, body, { flag: 'wx' });
    },

    async headObject(key) {
      const targetPath = resolveSafePath(key);
      try {
        const stat = await fsp.stat(targetPath);
        return stat.isFile();
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          return false;
        }
        throw err;
      }
    },

    async getObjectStream(key) {
      const targetPath = resolveSafePath(key);
      const exists = await this.headObject(key);
      if (!exists) {
        const err = new Error('Stored document object not found.');
        err.code = 'ENOENT';
        err.statusCode = 404;
        throw err;
      }
      return fs.createReadStream(targetPath);
    },

    async deleteObject(key) {
      const targetPath = resolveSafePath(key);
      await fsp.unlink(targetPath);
    },
  };
}

function createGridFsStorageAdapter(connection, options = {}) {
  const bucketName = options.bucketName || 'fs';
  let cachedBucket = null;
  let cachedDb = null;

  function getBucket() {
    const db = connection?.db || mongoose.connection?.db;
    if (!db) {
      const err = new Error('MongoDB connection is not ready for GridFS storage.');
      err.statusCode = 503;
      throw err;
    }
    if (!cachedBucket || cachedDb !== db) {
      cachedBucket = new mongoose.mongo.GridFSBucket(db, { bucketName });
      cachedDb = db;
    }
    return cachedBucket;
  }

  async function findFileRecord(bucket, key) {
    validateStorageKey(key);
    const files = await bucket
      .find({ filename: key })
      .sort({ uploadDate: -1 })
      .limit(1)
      .toArray();
    return files[0] || null;
  }

  return {
    provider: 'gridfs',
    isCloud: true,
    isPersistent: true,

    async putObject({ key, body, contentType }) {
      validateStorageKey(key);
      const bucket = getBucket();
      return new Promise((resolve, reject) => {
        const uploadStream = bucket.openUploadStream(key, {
          metadata: {
            contentType,
            storageKey: key,
          },
        });
        uploadStream.once('error', reject);
        uploadStream.once('finish', () => {
          resolve({ fileId: uploadStream.id });
        });
        uploadStream.end(body);
      });
    },

    async headObject(key) {
      const bucket = getBucket();
      const file = await findFileRecord(bucket, key);
      return Boolean(file);
    },

    async getObjectStream(key) {
      const bucket = getBucket();
      const file = await findFileRecord(bucket, key);
      if (!file) {
        const err = new Error('Stored document object not found.');
        err.code = 'ENOENT';
        err.statusCode = 404;
        throw err;
      }
      return bucket.openDownloadStream(file._id);
    },

    async deleteObject(key) {
      validateStorageKey(key);
      const bucket = getBucket();
      const files = await bucket.find({ filename: key }).toArray();
      if (files.length === 0) {
        const err = new Error('Stored document object not found.');
        err.code = 'ENOENT';
        err.statusCode = 404;
        throw err;
      }
      for (const file of files) {
        await bucket.delete(file._id);
      }
    },
  };
}

function createStorageService(options = {}) {
  if (options.adapter) {
    return options.adapter;
  }

  const env = options.env || process.env;

  if (options.forceLocal) {
    const defaultLocalDir = path.resolve(__dirname, '../.private_storage');
    return createLocalStorageAdapter(options.localBaseDir || defaultLocalDir);
  }

  if (isR2Configured(env)) {
    return createR2StorageAdapter(env);
  }

  const connection = options.mongooseConnection || mongoose.connection;
  if (connection && (connection.db || connection.readyState === 1)) {
    return createGridFsStorageAdapter(connection, {
      bucketName: options.gridFsBucketName || 'fs',
    });
  }

  if (env.NODE_ENV === 'production' && !options.allowLocalInProd) {
    throw new Error(
      'Permanent storage requires a connected MongoDB GridFS database or Cloudflare R2 configuration.'
    );
  }

  const defaultLocalDir = path.resolve(__dirname, '../.private_storage');
  return createLocalStorageAdapter(options.localBaseDir || defaultLocalDir);
}

module.exports = {
  isR2Configured,
  createR2StorageAdapter,
  createLocalStorageAdapter,
  createGridFsStorageAdapter,
  createStorageService,
  validateStorageKey,
};
