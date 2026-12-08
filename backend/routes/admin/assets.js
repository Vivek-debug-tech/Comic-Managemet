const express = require('express');
const { requireAdmin } = require('../../middleware/auth');
const fs = require('fs');
const path = require('path');
const { assetsBasePath } = require('../../config/env');

const router = express.Router();
router.use(requireAdmin);

router.get('/', (req, res) => {
  // List buckets and files (simple implementation)
  const buckets = {};
  if (fs.existsSync(assetsBasePath)) {
    const bucketNames = fs.readdirSync(assetsBasePath);
    for (const b of bucketNames) {
      const files = fs.readdirSync(path.join(assetsBasePath, b));
      buckets[b] = files;
    }
  }
  res.json({ data: buckets });
});

router.delete('/:bucket/:filename', (req, res) => {
  const { bucket, filename } = req.params;
  const p = path.join(assetsBasePath, bucket, filename);
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
    return res.json({ ok: true });
  }
  res.status(404).json({ error: 'Not found' });
});

module.exports = router;
