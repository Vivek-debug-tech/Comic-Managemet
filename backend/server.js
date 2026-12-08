const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const upload = require('./middleware/upload');
const pagesController = require('./controllers/pagesController');
const audioController = require('./controllers/audioController');
const { requireAdmin } = require('./middleware/auth');

// config
const { port } = require('./config/env');

// route modules
const adminAuth = require('./routes/admin/auth');
const adminComics = require('./routes/admin/comics');
const adminPages = require('./routes/admin/pages');
const adminAudio = require('./routes/admin/audio');
const adminCustomers = require('./routes/admin/customers');
const adminCodes = require('./routes/admin/codes');
const adminLogs = require('./routes/admin/logs');
const adminAssets = require('./routes/admin/assets');

const readerComics = require('./routes/reader/comics');
const readerValidate = require('./routes/reader/validate');
const devCodeDebug = require('./routes/dev/code_debug');

const { errorHandler } = require('./middleware/errorHandler');

const app = express();
// Request logging
app.use(morgan('dev'));

// CORS with Range header support for audio streaming
app.use(cors({
  origin: function (origin, callback) {
    // allow non-browser tools like curl or same-origin requests with no origin
    if (!origin) return callback(null, true);
    // allow any http://localhost(:port) or http://127.0.0.1(:port) origin during development
    if (origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) {
      return callback(null, true);
    }
    // reject other origins without throwing error - return false to block with proper CORS response
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Range', 'Accept', 'Accept-Encoding'],
  exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'Content-Type'],
  credentials: true
}));
app.use(express.json());

// Audio streaming middleware with full HTTP Range support for <audio> elements
app.use('/uploads', (req, res, next) => {
  const fs = require('fs');
  const filePath = path.join(__dirname, 'storage', 'uploads', req.path);
  
  // Log every audio request with headers
  console.log(`📥 AUDIO REQUEST: ${req.method} ${req.path}`);
  console.log(`   Range Header: ${req.headers.range || 'NONE'}`);
  console.log(`   User-Agent: ${req.headers['user-agent']?.substring(0, 50) || 'N/A'}`);
  
  // Check if file exists
  if (!fs.existsSync(filePath)) {
    console.log(`❌ FILE NOT FOUND: ${req.path}`);
    return next(); // Pass to next middleware for 404
  }
  
  // Get file stats
  const stats = fs.statSync(filePath);
  const fileSize = stats.size;
  
  // Reject zero-byte files
  if (fileSize === 0) {
    console.error(`❌ ZERO-BYTE FILE REJECTED: ${req.path}`);
    return res.status(404).json({ error: 'File is empty' });
  }
  
  // Detect file extension and MIME type
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.flac': 'audio/flac',
    '.webm': 'audio/webm',
    '.opus': 'audio/opus'
  };
  
  const contentType = mimeTypes[ext];
  
  // Only handle audio files with this middleware
  if (!contentType) {
    return next(); // Pass non-audio files to express.static
  }
  
  console.log(`🎵 AUDIO FILE DETECTED: ${ext} (${fileSize} bytes)`);
  
  // Parse Range header (e.g., "bytes=0-" or "bytes=1024-2047")
  const range = req.headers.range;
  
  if (!range) {
    // No Range header - send entire file with 200 OK
    console.log(`📤 FULL FILE RESPONSE (200): ${fileSize} bytes`);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length'
    });
    
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
    
    stream.on('error', (err) => {
      console.error(`❌ STREAM ERROR: ${err.message}`);
      res.end();
    });
    
    return;
  }
  
  // Handle Range request for streaming/seeking
  const parts = range.replace(/bytes=/, "").split("-");
  const start = parseInt(parts[0], 10);
  const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
  const chunkSize = (end - start) + 1;
  
  // Validate range
  if (start >= fileSize || end >= fileSize || start > end) {
    console.error(`❌ INVALID RANGE: bytes=${start}-${end} (fileSize: ${fileSize})`);
    res.writeHead(416, {
      'Content-Range': `bytes */${fileSize}`
    });
    return res.end();
  }
  
  console.log(`📤 PARTIAL CONTENT (206): bytes ${start}-${end}/${fileSize} (${chunkSize} bytes)`);
  
  // Send HTTP 206 Partial Content
  res.writeHead(206, {
    'Content-Type': contentType,
    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
    'Accept-Ranges': 'bytes',
    'Content-Length': chunkSize,
    'Cache-Control': 'public, max-age=86400',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length'
  });
  
  // Stream the requested chunk
  const stream = fs.createReadStream(filePath, { start, end });
  stream.pipe(res);
  
  stream.on('error', (err) => {
    console.error(`❌ STREAM ERROR: ${err.message}`);
    res.end();
  });
  
  stream.on('end', () => {
    console.log(`✅ STREAM COMPLETE: ${req.path}`);
  });
});

// Serve non-audio static files normally
app.use('/uploads', express.static(path.join(__dirname, 'storage', 'uploads')));

// Admin authentication (login) with basic rate limiting
const authLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, message: { error: 'Too many requests, try again later.' } });
app.use('/api/admin/auth', authLimiter, adminAuth);

// Admin API - protected with requireAdmin middleware inside routes
app.use('/api/admin/comics', adminComics);
app.use('/api/admin/pages', adminPages);
app.use('/api/admin/audio', adminAudio);
app.use('/api/admin/customers', adminCustomers);
app.use('/api/admin/codes', adminCodes);
app.use('/api/admin/logs', adminLogs);
app.use('/api/admin/assets', adminAssets);

// Reader endpoints
app.use('/api/reader/comics', readerComics);
app.use('/api/reader/validate', readerValidate);
// Dev debug endpoints (non-sensitive, only for local development)
app.use('/api/dev', devCodeDebug);

app.get('/api/health', (req, res) => res.json({ ok: true, env: process.env.NODE_ENV || 'development' }));

// Simple non-namespaced health
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Public/admin protected helper endpoints to match frontend expectations
// Upload pages for a comic: returns JSON with pages and absolute URLs
app.post('/api/comics/:comicId/pages', requireAdmin, require('./middleware/rateLimit'), upload.image.any(), pagesController.uploadPages);

// LEGACY ROUTE: Upload audio with page-range mapping
// CRITICAL: This route has the SAME validation guards as the new /api/admin/audio/upload route
// Both routes call the SAME controller (audioController.uploadAudio) which has strict audio_url validation
app.post('/api/comics/:comicId/audio', requireAdmin, require('./middleware/rateLimit'), upload.audio.single('audio'), (req, res, next) => {
  // Route-level guard: Validate file exists before reaching controller
  // WHY: This prevents null audio_url from being inserted into audio_tracks
  const file = req.file;
  
  if (!file) {
    console.log('[Audio Legacy Route] No file in request - returning skipped (audio is optional)');
    return res.status(200).json({ success: true, skipped: true, message: 'No audio file provided' });
  }
  
  // Validate file properties
  if (!file.filename || !file.size || file.size === 0) {
    console.error('[Audio Legacy Route] Invalid file properties:', { filename: file.filename, size: file.size });
    return res.status(400).json({ error: 'Invalid file: missing filename or zero size' });
  }
  
  // File exists and is valid - proceed to controller
  next();
}, audioController.uploadAudio);

// Upload cover image for a comic (returns coverUrl)
app.post('/api/comics/:comicId/cover', requireAdmin, upload.image.single('cover'), async (req, res, next) => {
  try {
    const file = req.file || (req.files && req.files[0]);
    if (!file) return res.status(400).json({ error: 'No file uploaded' });
    const bucket = req.params.comicId ? `comics/${req.params.comicId}/covers` : '';
    const url = bucket ? `/uploads/${bucket}/${file.filename}` : `/uploads/${file.filename}`;
    res.json({ coverUrl: url });
  } catch (err) { next(err); }
});

// Global error handler (sanitize stack traces)
app.use((err, req, res, next) => {
  console.error(err && err.stack ? err.stack : err);
  errorHandler(err, req, res, next);
});

// Always listen on 3001 for local development consistency
const PORT = 3001;

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

/**
 * IMPORTANT:
 * - Local dev → run server
 * - Vercel → export app only
 */
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`API running on http://localhost:${PORT}`);
  });
}

module.exports = app;
