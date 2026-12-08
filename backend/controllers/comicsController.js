const supabase = require('../config/supabase');

async function listComics(req, res, next) {
  try {
    if (!supabase) return res.json({ data: [] });
    const { data, error } = await supabase.from('comics').select('*').order('created_at', { ascending: false });
    if (error) return next(error);
    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function getComic(req, res, next) {
  try {
    const id = req.params.id;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('comics').select('*').eq('id', id).limit(1).single();
    if (error) return next(error);
    // fetch pages
    const { data: pages } = await supabase.from('pages').select('*').eq('comic_id', id).order('page_number', { ascending: true });
    res.json({ success: true, data: { ...data, pages } });
  } catch (err) { next(err); }
}

async function createComic(req, res, next) {
  try {
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('comics').insert([payload]).select().single();
    if (error) return next(error);
    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function updateComic(req, res, next) {
  try {
    const id = req.params.id;
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('comics').update(payload).eq('id', id).select().single();
    if (error) return next(error);
    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function deleteComic(req, res, next) {
  try {
    const id = req.params.id;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    
    // Delete related records first to avoid foreign key issues
    // Pages and audio_tracks should cascade automatically, but let's be explicit
    await supabase.from('pages').delete().eq('comic_id', id);
    await supabase.from('audio_tracks').delete().eq('comic_id', id);
    
    // Now delete the comic
    const { error } = await supabase.from('comics').delete().eq('id', id);
    if (error) {
      console.error('Delete comic error:', error);
      return next(error);
    }
    res.json({ success: true, ok: true });
  } catch (err) { 
    console.error('Delete comic exception:', err);
    next(err); 
  }
}

module.exports = { listComics, getComic, createComic, updateComic, deleteComic };
