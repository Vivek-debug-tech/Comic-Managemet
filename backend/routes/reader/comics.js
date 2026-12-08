const express = require('express');
const supabase = require('../../config/supabase');
const router = express.Router();

// Public: list published comics
router.get('/', async (req, res) => {
  if (!supabase) return res.json({ data: [] });
  const { data, error } = await supabase.from('comics').select('id,title,tag,cover_url,status').eq('status', 'published').order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json({ data });
});

// Get comic + pages (published or admin preview if token present)
router.get('/:id', async (req, res) => {
  const id = req.params.id;
  if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
  const { data: comic } = await supabase.from('comics').select('*').eq('id', id).limit(1).single();
  if (!comic) return res.status(404).json({ error: 'Not found' });
  if (comic.status !== 'published') return res.status(403).json({ error: 'Not published' });
  const { data: pages } = await supabase.from('pages').select('*').eq('comic_id', id).order('page_number', { ascending: true });
  let { data: audio_tracks } = await supabase
    .from('audio_tracks')
    .select('id,audio_url,filename,created_at,audio_mappings(start_page,end_page,single_page)')
    .eq('comic_id', id)
    .order('created_at', { ascending: true });
  
  console.log('[READER API] Raw audio_tracks from DB:', JSON.stringify(audio_tracks, null, 2));
  
  // Flatten mapping fields and ensure .url is present for frontend compatibility
  if (Array.isArray(audio_tracks)) {
    audio_tracks = audio_tracks.map(track => {
      const mapping = Array.isArray(track.audio_mappings) && track.audio_mappings.length > 0
        ? track.audio_mappings[0]
        : {};
      return {
        ...track,
        url: track.url || track.audio_url || null,
        start_page: mapping.start_page,
        end_page: mapping.end_page,
        single_page: mapping.single_page
      };
    });
    console.log('[READER API] Processed audio_tracks:', JSON.stringify(audio_tracks, null, 2));
  }
  res.json({ data: { ...comic, pages, audio_tracks } });
});

module.exports = router;
