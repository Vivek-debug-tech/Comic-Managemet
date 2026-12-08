const supabase = require('../config/supabase');

async function listLogs(req, res, next) {
  try {
    if (!supabase) return res.json({ data: [] });
    const { data, error } = await supabase.from('access_logs').select('*').order('used_at', { ascending: false }).limit(100);
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

module.exports = { listLogs };
