const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const upload = require('../../middleware/upload');
const rateLimit = require('../../middleware/rateLimit');
const { uploadPages, reorderPages, createPage, updatePage, deletePage, listPages } = require('../../controllers/pagesController');

const router = express.Router();
router.use(requireAdmin);

// Upload multiple pages: accepts any field name
router.post('/upload', rateLimit, upload.image.any(), uploadPages);
router.post('/upload/:comicId', rateLimit, upload.image.any(), uploadPages);
router.post('/reorder/:comicId', reorderPages);

// CRUD for individual pages
router.get('/', listPages);
router.post('/', createPage);
router.put('/:id', updatePage);
router.delete('/:id', deletePage);

module.exports = router;
