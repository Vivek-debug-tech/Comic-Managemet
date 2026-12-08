const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const adminComics = require('./routes/admin/comics');
const adminPages = require('./routes/admin/pages');
const adminAudio = require('./routes/admin/audio');
const adminCodes = require('./routes/admin/codes');
const readerComics = require('./routes/reader/comics');
const readerValidate = require('./routes/reader/validate');

const { errorHandler } = require('./middleware/errorHandler');

const app = express();
// Request logging
app.use(morgan('dev'));

// CORS - allow only the vite dev server during development
app.use(cors({ origin: ['http://localhost:5173'], methods: ['GET', 'POST', 'PUT', 'DELETE'], credentials: true }));
app.use(express.json());

// Serve uploads from canonical uploads path
app.use('/uploads', express.static(path.join(__dirname, 'storage', 'uploads')));

// Admin authentication (login) with basic rate limiting
const authLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, message: { message: 'Too many requests, try again later.' } });
app.use('/api/admin/auth', authLimiter, require('./routes/admin/auth'));

// Admin routes (protected by auth middleware inside)
app.use('/api/admin/comics', adminComics);
app.use('/api/admin/pages', adminPages);
app.use('/api/admin/audio', adminAudio);
app.use('/api/admin/codes', adminCodes);

// Reader routes
app.use('/api/reader/comics', readerComics);
app.use('/api/reader/validate', readerValidate);

// Health
app.get('/api/health', (req, res) => res.json({ ok: true, env: process.env.NODE_ENV || 'development' }));

// Global error handler
app.use(errorHandler);

// Always listen on 3001 for local development consistency
const PORT = 3001;

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
});

try {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`API running on http://localhost:${PORT}`);
  });
} catch (err) {
  console.error('Failed to start backend server:', err);
  process.exit(1);
}
