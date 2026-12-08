const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const { listLogs } = require('../../controllers/logsController');

const router = express.Router();
router.use(requireAdmin);

router.get('/', listLogs);

module.exports = router;
