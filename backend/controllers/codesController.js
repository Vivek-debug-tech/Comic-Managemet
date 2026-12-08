const supabase = require('../config/supabase');
const { generateCode } = require('../services/codeGenerator');

async function generateCodeHandler(req, res, next) {
  try {
    const { type = 'individual', label = null, assigned_user = null, expires_at = null, count = 1, prefix = '' } = req.body || {};
    // Use 5-character codes by default to match seeded codes
    const length = parseInt(req.body?.length || 5, 10) || 5;
    const codes = [];
    // generate `count` unique codes (naive loop with rare collisions check)
    const generated = new Set();
    while (generated.size < count) {
      const c = generateCode(prefix || '', length);
      if (!generated.has(c)) generated.add(c);
    }
    for (const c of generated) codes.push({ code: c, code_type: type, label, assigned_user, expires_at });

    if (!supabase) return res.json({ data: codes });
    // insert multiple codes
    const { data, error } = await supabase.from('access_codes').insert(codes).select();
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

async function listCodes(req, res, next) {
  try {
    if (!supabase) return res.json({ data: [] });
    const { data, error } = await supabase.from('access_codes').select('*').order('created_at', { ascending: false });
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

async function updateCode(req, res, next) {
  try {
    const id = req.params.id;
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('access_codes').update(payload).eq('id', id).select().single();
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

module.exports = { generateCodeHandler, listCodes, updateCode };
