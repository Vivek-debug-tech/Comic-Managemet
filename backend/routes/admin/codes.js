const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const { generateCodeHandler, listCodes, updateCode } = require('../../controllers/codesController');

const router = express.Router();
router.use(requireAdmin);

router.post('/generate', generateCodeHandler);
router.get('/', listCodes);
router.patch('/:id', updateCode);

module.exports = router;
