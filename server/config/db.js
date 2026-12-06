const mongoose = require('mongoose');

async function connectDB(mongoUri, options = {}) {
  const uri = mongoUri || process.env.MONGO_URI;
  if (!uri || uri.includes('<username>') || uri.includes('<rotated_password>') || uri === 'your_mongodb_atlas_connection_string') {
    throw new Error('MONGO_URI is not configured with a valid connection string in server/.env');
  }

  const dbName = options.dbName || process.env.MONGO_DB_NAME || 'trustvault';

  await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: options.serverSelectionTimeoutMS || 10000,
  });

  return mongoose.connection;
}

module.exports = { connectDB };

