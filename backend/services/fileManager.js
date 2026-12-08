const path = require('path');
const fs = require('fs');
const { assetsBasePath } = require('../config/env');

function getAssetUrl(bucket, filename) {
  // Served from /uploads route
  return `/uploads/${bucket}/${filename}`;
}

function saveFile(tempPath, bucket, filename) {
  const destDir = path.join(assetsBasePath, bucket);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  const destPath = path.join(destDir, filename);
  fs.renameSync(tempPath, destPath);
  // structured log
  try { console.log(JSON.stringify({ event: 'file_saved', bucket, filename, path: destPath })) } catch (e) {}
  return { path: destPath, url: getAssetUrl(bucket, filename) };
}

function deleteFile(bucket, filename) {
  const p = path.join(assetsBasePath, bucket, filename);
  try {
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
      try { console.log(JSON.stringify({ event: 'file_deleted', bucket, filename, path: p })) } catch (e) {}
    }
  } catch (e) {
    console.error('Failed to delete file', p, e);
  }
}

module.exports = { getAssetUrl, saveFile, deleteFile };
