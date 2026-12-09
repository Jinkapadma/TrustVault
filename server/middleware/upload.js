const multer = require('multer');
const { MAX_FILE_SIZE_BYTES } = require('../utils/fileValidation');

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 5,
    fieldSize: 2 * 1024,
  },
});

function handleSingleFileUpload(fieldName = 'file') {
  const uploader = uploadMiddleware.single(fieldName);

  return (req, res, next) => {
    uploader(req, res, (err) => {
      if (!err) {
        return next();
      }

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            error: 'File size exceeds the 10 MB maximum limit.',
          });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            error: 'Please upload a single file in the "file" field.',
          });
        }
        return res.status(400).json({
          error: 'Invalid multipart upload request.',
        });
      }

      return next(err);
    });
  };
}

module.exports = { handleSingleFileUpload };
