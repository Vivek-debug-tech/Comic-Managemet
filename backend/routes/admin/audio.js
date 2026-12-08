const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const upload = require('../../middleware/upload');
const rateLimit = require('../../middleware/rateLimit');
const audioController = require('../../controllers/audioController');
const { uploadAudio, mapAudio, listAudioTracks, listMappings, deleteAudio } = audioController;

const router = express.Router();
router.use(requireAdmin);

// CRITICAL: Audio upload route with strict file validation
// This middleware chain ensures audio uploads ONLY happen when files exist
router.post('/upload/:comicId', rateLimit, upload.audio.single('audio'), (req, res, next) => {
  // Route-level guard: Validate file exists before reaching controller
  // This is a safety net in case multer doesn't catch edge cases
  const file = req.file;
  
  if (!file) {
    console.log('[Audio Route] No file in request - returning skipped (audio is optional)');
    return res.status(200).json({ success: true, skipped: true, message: 'No audio file provided' });
  }
  
  // Extra validation: file must have valid properties
  if (!file.filename || !file.size || file.size === 0) {
    console.error('[Audio Route] Invalid file properties:', { filename: file.filename, size: file.size });
    return res.status(400).json({ error: 'Invalid file: missing filename or zero size' });
  }
  
  // File exists and is valid - proceed to controller
  next();
}, uploadAudio);

router.post('/map/:trackId', mapAudio);
router.get('/', listAudioTracks);
router.get('/mappings', listMappings);
// Delete individual audio mapping by ID (must come before /:id route)
router.delete('/mapping/:id', audioController.deleteMapping);
router.delete('/:id', deleteAudio);

module.exports = router;
