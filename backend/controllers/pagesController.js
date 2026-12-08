const supabase = require('../config/supabase');
const fileManager = require('../services/fileManager');

async function uploadPages(req, res, next) {
  try {
    const comicId = req.params.comicId;
    const files = req.files || [];
    const results = [];

    // determine next page numbers if supabase available
    let nextPageNumber = 1;
    if (comicId && supabase) {
      const { data: existingPages, error: e } = await supabase.from('pages').select('page_number').eq('comic_id', comicId).order('page_number', { ascending: false }).limit(1);
      if (!e && existingPages && existingPages.length > 0) nextPageNumber = existingPages[0].page_number + 1;
    }

    for (const f of files) {
      const bucket = comicId ? `comics/${comicId}/pages` : '';
      const filename = f.filename;
      const imageUrl = bucket ? `/uploads/${bucket}/${filename}` : `/uploads/${filename}`;
      const id = require('uuid').v4();
      const pageNumber = nextPageNumber++;
      results.push({ id, pageNumber, imageUrl });
    }

    // Return pages array in expected format, additive success wrapper for compatibility
    return res.json({ success: true, pages: results, data: results });
  } catch (err) { next(err); }
}

async function createPage(req, res, next) {
  try {
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    // Check idempotency: if a page with same comic_id and filename exists, return a conflict-like response
    try {
      const filename = (payload.image_url || '').split('/').pop()
      if (filename) {
        const { data: exists, error: exErr } = await supabase.from('pages').select('id').eq('comic_id', payload.comic_id).eq('image_url', payload.image_url).limit(1)
        if (!exErr && exists && exists.length > 0) {
          return res.status(409).json({ success: false, error: { code: 'DUPLICATE_PAGE', message: 'Page already exists' }, data: exists[0] })
        }
      }
    } catch (e) { /* ignore idempotency checks on error */ }

    const { data, error } = await supabase.from('pages').insert([payload]).select().single();
    if (error) {
      // attempt to delete referenced file if present (best-effort cleanup)
      try {
        const filename = (payload.image_url || '').split('/').pop()
        if (filename && payload.image_url && payload.image_url.includes('/uploads/')) {
          const bucket = payload.image_url.replace('/uploads/', '').split('/').slice(0, -1).join('/')
          try { fileManager.deleteFile(bucket, filename) } catch (e) { console.error('cleanup failed', e) }
        }
      } catch (cleanupErr) { console.error('cleanup error', cleanupErr) }
      return next(error);
    }
    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function updatePage(req, res, next) {
  try {
    const id = req.params.id;
    const payload = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('pages').update(payload).eq('id', id).select().single();
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

async function deletePage(req, res, next) {
  try {
    const id = req.params.id;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    
    // Get page info before deleting to clean up file
    const { data: page } = await supabase.from('pages').select('image_url').eq('id', id).single();
    
    const { error } = await supabase.from('pages').delete().eq('id', id);
    if (error) {
      console.error('Delete page error:', error);
      return next(error);
    }
    
    // Try to delete the physical file (best effort)
    if (page && page.image_url) {
      try {
        const filename = page.image_url.split('/').pop();
        const pathParts = page.image_url.replace('/uploads/', '').split('/');
        if (pathParts.length > 1) {
          const bucket = pathParts.slice(0, -1).join('/');
          const fileManager = require('../services/fileManager');
          fileManager.deleteFile(bucket, filename);
        }
      } catch (cleanupErr) {
        console.error('Failed to delete page file:', cleanupErr);
        // Don't fail the request if file cleanup fails
      }
    }
    
    res.json({ success: true, ok: true });
  } catch (err) { 
    console.error('Delete page exception:', err);
    next(err); 
  }
}

async function listPages(req, res, next) {
  try {
    const comicId = req.query.comic_id;
    if (!supabase) return res.json({ data: [] });
    let query = supabase.from('pages').select('*');
    if (comicId) query = query.eq('comic_id', comicId);
    query = query.order('page_number', { ascending: true });
    const { data, error } = await query;
    if (error) return next(error);
    res.json({ success: true, data });
  } catch (err) { next(err); }
}

async function reorderPages(req, res, next) {
  try {
    const comicId = req.params.comicId;
    const order = req.body.order || [];
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    for (let i = 0; i < order.length; i++) {
      const pageId = order[i];
      await supabase.from('pages').update({ page_number: i + 1 }).eq('id', pageId);
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
}

module.exports = { uploadPages, reorderPages, createPage, updatePage, deletePage, listPages };
