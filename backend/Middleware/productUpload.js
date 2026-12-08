const multer = require('multer');

const supportedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter(req, file, callback) {
        if (!supportedImageTypes.has(file.mimetype)) {
            const error = new Error('Upload a JPEG, PNG, or WebP image.');
            error.statusCode = 400;
            return callback(error);
        }

        return callback(null, true);
    }
});

function uploadProductPhoto(req, res, next) {
    upload.single('photo')(req, res, (error) => {
        if (!error) return next();

        if (error instanceof multer.MulterError) {
            const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
            const message = error.code === 'LIMIT_FILE_SIZE'
                ? 'Product photos must be 5 MB or smaller.'
                : 'Upload one product photo using the photo field.';
            return res.status(statusCode).json({ message });
        }

        if (error.statusCode === 400) {
            return res.status(400).json({ message: error.message });
        }

        return next(error);
    });
}

module.exports = uploadProductPhoto;
