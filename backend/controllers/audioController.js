const supabase = require('../config/supabase');
const fileManager = require('../services/fileManager');
const fs = require('fs');
const path = require('path');
// ...existing code...

// Delete individual audio mapping by ID
exports.deleteMapping = async (req, res) => {
  const { id } = req.params;
  try {
    const { error } = await supabase
      .from('audio_mappings')
      .delete()
      .eq('id', id);
    if (error) {
      return res.status(500).json({ error: error.message });
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Failed to delete mapping' });
  }
};

// ==================================================================================
// CENTRALIZED AUDIO TRACK CREATION FUNCTION
// ==================================================================================
// This is the ONLY function that creates audio_tracks rows in the database.
// ALL audio track creation MUST go through this function.
// 
// WHY: Ensures EVERY audio_tracks insert has mandatory validation for audio_url.
// Database has NOT NULL constraint - violating it causes production errors.
//
// NEVER bypass this function. NEVER create audio_tracks rows directly elsewhere.
// ==================================================================================
async function createAudioTrack({ comic_id, audio_url, filename, title = null, duration_sec = null, mime = null }) {
  // ==================================================================================
  // HARD FAIL GUARD - audio_url VALIDATION
  // ==================================================================================
  // This guard CANNOT be removed or bypassed. It prevents constraint violations.
  // ==================================================================================
  
  if (!audio_url) {
    const errorMsg = 'BLOCKED audio_tracks insert — audio_url is null/undefined';
    console.error('==================================================================================');
    console.error('[createAudioTrack] CRITICAL ERROR:', errorMsg);
    console.error('[createAudioTrack] Payload:', JSON.stringify({ comic_id, audio_url, filename, title, duration_sec, mime }, null, 2));
    console.error('[createAudioTrack] This violates NOT NULL constraint on audio_tracks.audio_url');
    console.error('==================================================================================');
    throw new Error('audio_url is required and cannot be null or undefined');
  }
  
  if (typeof audio_url !== 'string') {
    const errorMsg = `BLOCKED audio_tracks insert — audio_url is not a string (type: ${typeof audio_url})`;
    console.error('==================================================================================');
    console.error('[createAudioTrack] CRITICAL ERROR:', errorMsg);
    console.error('[createAudioTrack] audio_url value:', audio_url);
    console.error('==================================================================================');
    throw new Error('audio_url must be a string');
  }
  
  if (audio_url.trim() === '') {
    const errorMsg = 'BLOCKED audio_tracks insert — audio_url is empty string';
    console.error('==================================================================================');
    console.error('[createAudioTrack] CRITICAL ERROR:', errorMsg);
    console.error('[createAudioTrack] audio_url:', JSON.stringify(audio_url));
    console.error('==================================================================================');
    throw new Error('audio_url is required and cannot be empty');
  }
  
  // Additional validation: filename is also required
  if (!filename || typeof filename !== 'string' || filename.trim() === '') {
    console.error('[createAudioTrack] BLOCKED: filename is missing or invalid');
    throw new Error('filename is required');
  }
  
  // Additional validation: comic_id is required
  if (!comic_id) {
    console.error('[createAudioTrack] BLOCKED: comic_id is missing');
    throw new Error('comic_id is required');
  }
  
  // Prepare payload for insert
  const payload = {
    comic_id,
    filename,
    audio_url,
    ...(title && { title }),
    ...(duration_sec && { duration_sec }),
    ...(mime && { mime })
  };
  
  // ==================================================================================
  // FINAL GUARD: Re-validate payload.audio_url right before insert
  // ==================================================================================
  // This is the LAST line of defense. If audio_url becomes null/undefined between
  // validation and insert, we catch it here.
  // ==================================================================================
  if (!payload.audio_url || typeof payload.audio_url !== 'string' || payload.audio_url.trim() === '') {
    console.error('==================================================================================');
    console.error('[createAudioTrack] CRITICAL: Payload audio_url is invalid at insert time');
    console.error('[createAudioTrack] payload.audio_url:', payload.audio_url);
    console.error('[createAudioTrack] typeof:', typeof payload.audio_url);
    console.error('[createAudioTrack] Full payload:', JSON.stringify(payload, null, 2));
    console.error('==================================================================================');
    throw new Error('Payload audio_url is invalid - cannot insert into audio_tracks');
  }
  
  // Log BEFORE insert for debugging
  console.log('==================================================================================');
  console.log('[createAudioTrack] PRE-INSERT VALIDATION PASSED');
  console.log('[createAudioTrack] Inserting into audio_tracks:', {
    comic_id: payload.comic_id,
    filename: payload.filename,
    audio_url: payload.audio_url,
    audio_url_length: payload.audio_url.length,
    audio_url_type: typeof payload.audio_url
  });
  console.log('==================================================================================');
  
  // ==================================================================================
  // TEMP DEBUG: Log complete payload before insert
  // ==================================================================================
  console.log('FINAL AUDIO INSERT PAYLOAD:', JSON.stringify(payload, null, 2));
  console.log('==================================================================================');
  
  // Execute insert
  if (!supabase) {
    throw new Error('Supabase not configured');
  }
  
  const { data, error } = await supabase
    .from('audio_tracks')
    .insert([payload])
    .select()
    .single();
  
  if (error) {
    console.error('==================================================================================');
    console.error('[createAudioTrack] DATABASE INSERT FAILED');
    console.error('[createAudioTrack] Error:', error);
    console.error('[createAudioTrack] Payload that failed:', JSON.stringify(payload, null, 2));
    console.error('==================================================================================');
    throw error;
  }
  
  // Validate response contains audio_url
  if (!data.audio_url || data.audio_url.trim() === '') {
    console.error('==================================================================================');
    console.error('[createAudioTrack] CRITICAL: Database returned NULL or empty audio_url');
    console.error('[createAudioTrack] Response:', JSON.stringify(data, null, 2));
    console.error('[createAudioTrack] Rolling back insert...');
    console.error('==================================================================================');
    
    // Rollback: delete the row we just created
    await supabase.from('audio_tracks').delete().eq('id', data.id);
    throw new Error('Database returned invalid audio_url - insert rolled back');
  }
  
  console.log('[createAudioTrack] SUCCESS: Created audio_track', { id: data.id, audio_url: data.audio_url });
  return data;
}

async function uploadAudio(req, res, next) {
  try {
    const comicId = req.params.comicId;
    const file = req.file || (req.files && req.files[0]);
    
    // Audio is optional - return success if no file provided
    if (!file) {
      console.log('[Audio Upload] No file provided - skipping (audio is optional)');
      return res.status(200).json({ success: true, skipped: true, message: 'No audio file provided' });
    }
    
    // ===== CRITICAL: Validate uploaded file BEFORE any DB operations =====
    // This ensures we NEVER insert audio_tracks row unless file is fully uploaded and valid
    
    if (!file.filename || file.filename.trim() === '') {
      console.error('[Audio Upload] REJECTED: missing filename');
      return res.status(400).json({ error: 'File upload failed: invalid filename' });
    }
    
    if (!file.size || file.size === 0) {
      console.error('[Audio Upload] REJECTED: zero size');
      try { 
        if (file.path) fs.unlinkSync(file.path);
      } catch (e) { 
        console.error('Failed to cleanup zero-size file', e) 
      }
      return res.status(400).json({ error: 'File upload failed: empty file' });
    }
    
    // Verify file actually exists on disk (multer should have saved it)
    if (!file.path || !fs.existsSync(file.path)) {
      console.error('[Audio Upload] REJECTED: file not found on disk', { path: file.path, filename: file.filename });
      return res.status(500).json({ error: 'File upload failed: file not saved to disk' });
    }
    
    // ===== File upload verified - now validate audio codec with ffprobe =====
    
    const { execFile } = require('child_process');
    const util = require('util');
    const execFileAsync = util.promisify(execFile);
    
    // Validate audio codec matches extension using ffprobe
    try {
      const ext = path.extname(file.filename).toLowerCase();
      
      console.log('[Audio Upload] Validating audio codec with ffprobe...');
      console.log('[Audio Upload] File:', file.path);
      console.log('[Audio Upload] Extension:', ext);
      
      // Run ffprobe to get audio stream info
      const { stdout } = await execFileAsync('ffprobe', [
        '-v', 'error',
        '-select_streams', 'a:0',
        '-show_entries', 'stream=codec_name:format=format_name',
        '-of', 'json',
        file.path
      ]);
      
      const probeData = JSON.parse(stdout);
      const codecName = probeData.streams?.[0]?.codec_name;
      const formatName = probeData.format?.format_name;
      
      console.log('[Audio Upload] ffprobe validation:');
      console.log('  filename:', file.filename);
      console.log('  codec_name:', codecName);
      console.log('  format_name:', formatName);
      
      // STRICT codec validation - only HTML5-compatible formats
      const allowedCodecs = {
        '.mp3': 'mp3',
        '.wav': 'pcm_s16le'
      };
      
      // Check if extension is supported
      if (!allowedCodecs[ext]) {
        console.error('[Audio Upload] REJECTED: Unsupported file extension:', ext);
        console.error('  filename:', file.filename);
        try { fs.unlinkSync(file.path); } catch (e) { console.error('Cleanup failed:', e); }
        return res.status(400).json({ 
          error: 'Unsupported audio format. Please upload MP3 or WAV only.' 
        });
      }
      
      // Check if codec matches EXACTLY (strict equality)
      if (codecName !== allowedCodecs[ext]) {
        console.error('[Audio Upload] REJECTED: Codec mismatch');
        console.error('  filename:', file.filename);
        console.error('  extension:', ext);
        console.error('  expected codec:', allowedCodecs[ext]);
        console.error('  actual codec:', codecName);
        console.error('  format_name:', formatName);
        try { fs.unlinkSync(file.path); } catch (e) { console.error('Cleanup failed:', e); }
        return res.status(400).json({ 
          error: 'Unsupported audio format. Please upload MP3 or WAV only.' 
        });
      }
      
      console.log('[Audio Upload] ✅ Codec validation passed');
      
    } catch (error) {
      console.error('[Audio Upload] CODEC VALIDATION FAILED');
      console.error('  filename:', file.filename);
      console.error('  error:', error.message);
      
      // Delete uploaded file - validation is MANDATORY
      try { 
        fs.unlinkSync(file.path); 
        console.log('[Audio Upload] Deleted invalid file:', file.filename);
      } catch (e) { 
        console.error('[Audio Upload] Cleanup failed:', e); 
      }
      
      // If ffprobe is not installed, reject with clear message
      if (error.code === 'ENOENT') {
        console.error('[Audio Upload] ffprobe not found - audio validation REQUIRED');
        return res.status(500).json({ 
          error: 'Audio validation system error. Contact administrator.' 
        });
      }
      
      // All other errors - reject upload
      return res.status(400).json({ 
        error: 'Unsupported audio format. Please upload MP3 or WAV only.' 
      });
    }
    
    // ===== Codec validation passed - now generate URL and prepare for DB insert =====
    
    const bucket = '';
    
    // Generate audio_url from uploaded file (stored directly in uploads/)
    const audio_url = bucket ? `/uploads/${bucket}/${file.filename}` : `/uploads/${file.filename}`;
    
    // ==================================================================================
    // CRITICAL: Validate audio_url immediately after generation
    // ==================================================================================
    // This ensures audio_url is valid BEFORE we attempt any database operations.
    // The database has NOT NULL constraint on audio_tracks.audio_url.
    // ==================================================================================
    if (!audio_url || typeof audio_url !== 'string' || audio_url.trim() === '' || audio_url === 'null' || audio_url === 'undefined') {
      console.error('==================================================================================');
      console.error('[Audio Upload] CRITICAL: Invalid audio_url generated');
      console.error('[Audio Upload] audio_url:', audio_url);
      console.error('[Audio Upload] typeof:', typeof audio_url);
      console.error('[Audio Upload] filename:', file.filename);
      console.error('[Audio Upload] bucket:', bucket);
      console.error('==================================================================================');
      try { fileManager.deleteFile(bucket, file.filename) } catch (e) { console.error('cleanup failed', e) }
      return res.status(400).json({ error: 'Failed to generate valid audio_url' });
    }
    
    const start_page = req.body.start_page || req.body.startPage || null
    const end_page = req.body.end_page || req.body.endPage || null

    if (supabase) {
      // idempotency guard: avoid duplicate filename for same comic
      try {
        const { data: exists, error: exErr } = await supabase.from('audio_tracks').select('id').eq('comic_id', comicId).eq('filename', file.filename).limit(1)
        if (!exErr && exists && exists.length > 0) {
          console.log('[Audio Upload] File already exists - returning existing track');
          return res.status(409).json({ success: false, error: { code: 'DUPLICATE_AUDIO', message: 'Audio file already uploaded' }, data: exists[0] })
        }
      } catch (e) { 
        console.warn('[Audio Upload] Idempotency check failed (non-critical):', e.message);
      }

      // ==================================================================================
      // DOUBLE VALIDATION: Verify audio_url one more time before DB call
      // ==================================================================================
      // Even though we validated above, re-check here as extra safety
      // ==================================================================================
      if (!audio_url || typeof audio_url !== 'string' || audio_url === 'null' || audio_url === 'undefined' || audio_url.trim() === '') {
        console.error('==================================================================================');
        console.error('[Audio Upload] BLOCKED: audio_url invalid before createAudioTrack call');
        console.error('[Audio Upload] audio_url:', audio_url);
        console.error('[Audio Upload] comicId:', comicId);
        console.error('[Audio Upload] filename:', file.filename);
        console.error('==================================================================================');
        try { fileManager.deleteFile('', file.filename) } catch (e) { console.error('cleanup failed', e) }
        return res.status(400).json({ error: 'Audio upload failed: audio_url is required before creating audio track' });
      }
      
      console.log('==================================================================================');
      console.log('[Audio Upload] Pre-insert validation passed');
      console.log('[Audio Upload] About to call createAudioTrack with:', { 
        comicId, 
        filename: file.filename, 
        audio_url: audio_url,
        audio_url_length: audio_url.length,
        audio_url_type: typeof audio_url,
        size: file.size,
        mimetype: file.mimetype 
      });
      console.log('==================================================================================');
      
      // ==================================================================================
      // USE CENTRALIZED createAudioTrack() FUNCTION
      // ==================================================================================
      // This function has mandatory validation and CANNOT be bypassed.
      // It will throw an error if audio_url is null/empty/invalid.
      // ==================================================================================
      
      let data;
      try {
        data = await createAudioTrack({
          comic_id: comicId,
          audio_url: audio_url,
          filename: file.filename,
          mime: file.mimetype
        });
      } catch (error) {
        console.error('[Audio Upload] createAudioTrack failed:', error.message);
        // Cleanup uploaded file since DB insert failed
        try { 
          fileManager.deleteFile('', file.filename);
          console.log('[Audio Upload] Cleaned up orphan file:', file.filename);
        } catch (e) { 
          console.error('[Audio Upload] Failed to cleanup file:', e);
        }
        
        // Return user-friendly error
        return res.status(400).json({ 
          error: error.message || 'Failed to create audio track record'
        });
      }
      
      // Audio track created successfully - now handle page mapping
      let mapping = null
      if (start_page) {
        const { data: mData, error: mErr } = await supabase.from('audio_mappings').insert([{ track_id: data.id, start_page: parseInt(start_page), end_page: end_page ? parseInt(end_page) : parseInt(start_page) }]).select().single();
        if (mErr) {
          // cleanup created track and file
          await supabase.from('audio_tracks').delete().eq('id', data.id)
          try { fileManager.deleteFile('', file.filename) } catch (e) { console.error('cleanup failed', e) }
          return next(mErr);
        }
        mapping = mData
      }
      
      // ===== SUCCESS: Return normalized response with audio_url =====
      // Note: createAudioTrack already validated audio_url, so data.audio_url is guaranteed valid
      const audioTrack = { 
        id: data.id, 
        audioUrl: data.audio_url, 
        audio_url: data.audio_url 
      }
      if (mapping) {
        audioTrack.startPage = mapping.start_page || mapping.startPage
        audioTrack.endPage = mapping.end_page || mapping.endPage
      }
      
      console.log('[Audio Upload] SUCCESS:', { id: data.id, audio_url: data.audio_url, filename: file.filename });
      return res.json({ success: true, audioTrack, data: audioTrack })
    }
    // No supabase configured - return normalized fallback
    res.json({ success: true, audioTrack: { id: null, audioUrl: audio_url, startPage: start_page ? parseInt(start_page) : null, endPage: end_page ? parseInt(end_page) : null }, data: { id: null, audioUrl: audio_url } });
  } catch (err) { next(err); }
}

async function mapAudio(req, res, next) {
  try {
    const trackId = req.params.trackId;
    const { start_page, end_page, single_page } = req.body;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    const { data, error } = await supabase.from('audio_mappings').insert([{ track_id: trackId, start_page, end_page, single_page }]).select().single();
    if (error) return next(error);
    res.json({ data });
  } catch (err) { next(err); }
}

async function listAudioTracks(req, res, next) {
  try {
    const comicId = req.query.comic_id;
    if (!supabase) return res.json({ data: [] });
    let query = supabase.from('audio_tracks').select('*');
    if (comicId) query = query.eq('comic_id', comicId);
    query = query.order('created_at', { ascending: false });
    const { data, error } = await query;
    if (error) return next(error);
    
    // CRITICAL GUARD: Filter out any rows with null/empty audio_url
    // These should never exist, but if they do, don't return them to frontend
    const validTracks = (data || []).filter(track => {
      if (!track.audio_url || track.audio_url === 'null' || track.audio_url.trim() === '') {
        console.error('[List Audio] WARNING: Found audio_track with null URL - ID:', track.id, 'Comic:', track.comic_id);
        console.error('[List Audio] This row should be deleted. Run cleanup script.');
        return false; // Exclude from response
      }
      return true;
    });
    
    res.json({ success: true, data: validTracks });
  } catch (err) { next(err); }
}

async function listMappings(req, res, next) {
  try {
    const comicId = req.query.comic_id;
    if (!supabase) return res.json({ data: [] });

    // find tracks for the comic, then fetch mappings for those tracks
    const { data: tracks, error: tErr } = await supabase.from('audio_tracks').select('id').eq('comic_id', comicId);
    if (tErr) return next(tErr);
    const trackIds = (tracks || []).map(t => t.id);
    if (trackIds.length === 0) return res.json({ data: [] });

    const { data, error } = await supabase.from('audio_mappings').select('*').in('track_id', trackIds).order('created_at', { ascending: true });
    if (error) return next(error);

    // normalize to include audio_track_id for frontend compatibility
    const normalized = (data || []).map(r => ({ ...r, audio_track_id: r.track_id }));
    res.json({ data: normalized });
  } catch (err) { next(err); }
}

async function deleteAudio(req, res, next) {
  try {
    const id = req.params.id;
    if (!supabase) return res.status(501).json({ error: 'Supabase not configured' });
    
    // Check if track has null URL and log warning
    const { data: track } = await supabase.from('audio_tracks').select('audio_url, comic_id').eq('id', id).single();
    if (track && (!track.audio_url || track.audio_url === 'null' || track.audio_url.trim() === '')) {
      console.warn('[Delete Audio] Deleting audio_track with null URL - ID:', id, 'Comic:', track.comic_id);
    }
    
    // delete mappings first
    await supabase.from('audio_mappings').delete().eq('track_id', id);
    const { error } = await supabase.from('audio_tracks').delete().eq('id', id);
    if (error) return next(error)
    res.json({ ok: true })
  } catch (err) { next(err) }
}

module.exports = { 
  createAudioTrack,  // Export centralized function for potential reuse
  uploadAudio, 
  mapAudio, 
  listAudioTracks, 
  listMappings,
  deleteAudio,
  deleteMapping: exports.deleteMapping  // Reference the already-exported function
};
