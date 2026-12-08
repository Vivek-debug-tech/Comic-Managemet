const express = require('express');
const supabase = require('../../config/supabase');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../../config/env');

const router = express.Router();

router.post('/', async (req, res) => {
  const { code, comicId } = req.body;
  const normalizedCode = (code || '').toString().trim().toUpperCase();
  if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
  const { data: codeRow, error } = await supabase.from('access_codes').select('*').eq('code', normalizedCode).maybeSingle();
  if (error) {
    console.error('DB error looking up code', error);
    return res.status(500).json({ valid: false, reason: 'NOT_FOUND' });
  }

  if (!codeRow) {
    // log invalid lookup
    await supabase.from('access_logs').insert([{ code_id: null, result: 'not_found', page_requested: null }]);
    return res.status(400).json({ valid: false, reason: 'NOT_FOUND' });
  }

  if (!codeRow.active) {
    await supabase.from('access_logs').insert([{ code_id: codeRow.id, result: 'blocked' }]);
    return res.status(400).json({ valid: false, reason: 'BLOCKED' });
  }

  if (codeRow.expires_at && new Date(codeRow.expires_at) < new Date()) {
    await supabase.from('access_logs').insert([{ code_id: codeRow.id, result: 'expired' }]);
    return res.status(400).json({ valid: false, reason: 'EXPIRED' });
  }

  // If code is a subscription code, allow access to all comics
  if (codeRow.code_type !== 'subscription') {
    // For non-subscription codes, enforce label/comicId match
    if (codeRow.label && comicId && codeRow.label !== comicId) {
      await supabase.from('access_logs').insert([{ code_id: codeRow.id, result: 'wrong_comic' }]);
      return res.status(400).json({ valid: false, reason: 'WRONG_COMIC' });
    }
  }

  // Success: assigned_user MAY be null (unassigned subscription codes are valid)
  await supabase.from('access_logs').insert([{ code_id: codeRow.id, result: 'success' }]);
  await supabase.from('access_codes').update({ last_used_at: new Date() }).eq('id', codeRow.id);

  const token = jwt.sign({ code_id: codeRow.id, comicId, assigned_user: codeRow.assigned_user || null, scope: 'subscription' }, jwtSecret, { expiresIn: '15m' });
  
  // Calculate subscription expiry (1 year from now if not set, or use existing expiry)
  const subscriptionExpiry = codeRow.expires_at || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  
  res.json({ 
    valid: true, 
    scope: 'subscription', 
    assignedUser: codeRow.assigned_user || null, 
    token, 
    expiresAt: subscriptionExpiry,
    expires_at: new Date(Date.now() + 15 * 60 * 1000) 
  });
});

module.exports = router;
