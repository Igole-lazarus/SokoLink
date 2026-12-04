const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const uploadDirectory = path.join(__dirname, '..', 'Uploads', 'profiles');
const extensionsByMimeType = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
};

const upload = multer({
    storage: multer.diskStorage({
        destination(req, file, callback) {
            fs.mkdir(uploadDirectory, { recursive: true }, (error) => {
                callback(error, uploadDirectory);
            });
        },
        filename(req, file, callback) {
            callback(null, `${crypto.randomBytes(16).toString('hex')}${extensionsByMimeType[file.mimetype]}`);
        }
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter(req, file, callback) {
        if (!extensionsByMimeType[file.mimetype]) {
            const error = new Error('Upload a JPEG, PNG, or WebP profile photo.');
            error.statusCode = 400;
            return callback(error);
        }

        return callback(null, true);
    }
});

function uploadProfilePhoto(req, res, next) {
    upload.single('photo')(req, res, (error) => {
        if (!error) return next();

        if (error instanceof multer.MulterError) {
            const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
            const message = error.code === 'LIMIT_FILE_SIZE'
                ? 'Profile photos must be 5 MB or smaller.'
                : 'Upload one profile photo using the photo field.';
            return res.status(statusCode).json({ message });
        }

        if (error.statusCode === 400) {
            return res.status(400).json({ message: error.message });
        }

        return next(error);
    });
}

module.exports = uploadProfilePhoto;
