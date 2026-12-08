const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const { listComics, getComic, createComic, updateComic, deleteComic } = require('../../controllers/comicsController');

const router = express.Router();

router.use(requireAdmin);

router.get('/', listComics);
router.post('/', createComic);
router.get('/:id', getComic);
router.patch('/:id', updateComic);
router.delete('/:id', deleteComic);

module.exports = router;
