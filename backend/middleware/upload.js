const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { assetsBasePath } = require('../config/env');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Store all files directly in uploads/ directory (no nested comics/comicId folders)
    const bucketFromParams = req.params.bucket;
    let bucket = bucketFromParams || (req.body.bucket || '');
    // Prevent double "uploads/" in path - remove if present in bucket name
    if (bucket === 'uploads') bucket = '';
    const dest = bucket ? path.join(assetsBasePath, bucket) : assetsBasePath;
    ensureDir(dest);
    cb(null, dest);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname) || '';
    cb(null, `${Date.now()}-${uuidv4()}${ext}`);
  }
});

// file filters
function imageFilter(req, file, cb) {
  if (!file.mimetype.startsWith('image/')) return cb(new Error('INVALID_FILE_TYPE'));
  cb(null, true);
}

function audioFilter(req, file, cb) {
  const ok = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/x-wav'].includes(file.mimetype);
  if (!ok) return cb(new Error('UNSUPPORTED_AUDIO_FORMAT'));
  cb(null, true);
}

// Limits
const IMAGE_MAX_BYTES = 10 * 1024 * 1024; // 10MB
const AUDIO_MAX_BYTES = 50 * 1024 * 1024; // 50MB

const upload = multer({ storage });
const uploadImage = multer({ storage, fileFilter: imageFilter, limits: { fileSize: IMAGE_MAX_BYTES } });
const uploadAudio = multer({ storage, fileFilter: audioFilter, limits: { fileSize: AUDIO_MAX_BYTES } });

module.exports = upload; // default for compatibility
module.exports.image = uploadImage
module.exports.audio = uploadAudio
