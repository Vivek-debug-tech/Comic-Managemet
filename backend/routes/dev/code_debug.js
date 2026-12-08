const express = require('express');
const supabase = require('../../config/supabase');

const router = express.Router();

// Dev-only: return access_codes row for a given code (query param `code`)
router.get('/code', async (req, res) => {
  try {
    const q = (req.query.code || '').toString().trim().toUpperCase();
    if (!q) return res.status(400).json({ error: 'missing code query param' });
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('access_codes').select('*').eq('code', q).maybeSingle();
    if (error) return res.status(500).json({ error });
    if (!data) return res.status(404).json({ error: 'not_found' });
    // Return the row so developer can inspect assigned_user, active, expires_at, label
    res.json({ data });
  } catch (err) {
    console.error('Dev code debug error', err);
    res.status(500).json({ error: 'internal' });
  }
});

module.exports = router;
