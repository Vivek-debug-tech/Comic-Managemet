/**
 * Audit Script: Check audio_tracks table for data integrity
 * 
 * Purpose: Verify audio_tracks table has no null/empty audio_url values
 * This script is safe to run anytime - it only reads data, never modifies.
 * 
 * Run: node scripts/audit_audio_tracks.js
 */

const supabase = require('../config/supabase');

async function auditAudioTracks() {
  console.log('=== Audio Tracks Audit Script ===\n');
  
  if (!supabase) {
    console.error('ERROR: Supabase not configured. Check backend/.env file.');
    process.exit(1);
  }
  
  try {
    // Count total audio_tracks
    console.log('1. Counting total audio_tracks...');
    const { count: totalCount, error: countError } = await supabase
      .from('audio_tracks')
      .select('*', { count: 'exact', head: true });
    
    if (countError) {
      console.error('ERROR counting audio_tracks:', countError);
      process.exit(1);
    }
    
    console.log(`   Total audio_tracks: ${totalCount || 0}\n`);
    
    if (totalCount === 0) {
      console.log('✅ No audio_tracks found. Nothing to audit.');
      process.exit(0);
    }
    
    // Check for null or empty audio_url
    console.log('2. Checking for null/empty audio_url values...');
    const { data: nullTracks, error: nullError } = await supabase
      .from('audio_tracks')
      .select('id, comic_id, filename, audio_url, created_at')
      .or('audio_url.is.null,audio_url.eq.');
    
    if (nullError) {
      console.error('ERROR checking for null audio_url:', nullError);
      process.exit(1);
    }
    
    if (!nullTracks || nullTracks.length === 0) {
      console.log('   ✅ No null/empty audio_url values found.\n');
    } else {
      console.log(`   ⚠️  Found ${nullTracks.length} audio_tracks with null/empty audio_url:\n`);
      nullTracks.forEach((track, index) => {
        console.log(`   ${index + 1}. ID: ${track.id}`);
        console.log(`      Comic ID: ${track.comic_id}`);
        console.log(`      Filename: ${track.filename || 'null'}`);
        console.log(`      URL: ${track.audio_url || 'null'}`);
        console.log(`      Created: ${track.created_at || 'unknown'}\n`);
      });
      console.log('   ACTION REQUIRED: Run cleanup script to remove these rows.');
      console.log('   Command: node scripts/cleanup_null_audio_urls.js\n');
    }
    
    // Get sample of valid tracks
    console.log('3. Sampling valid audio_tracks...');
    const { data: validSample, error: sampleError } = await supabase
      .from('audio_tracks')
      .select('id, comic_id, filename, audio_url')
      .not('audio_url', 'is', null)
      .neq('audio_url', '')
      .limit(5);
    
    if (sampleError) {
      console.error('ERROR fetching sample:', sampleError);
    } else if (validSample && validSample.length > 0) {
      console.log(`   Sample of valid tracks (${validSample.length} shown):\n`);
      validSample.forEach((track, index) => {
        console.log(`   ${index + 1}. ID: ${track.id}`);
        console.log(`      Comic: ${track.comic_id}`);
        console.log(`      File: ${track.filename}`);
        console.log(`      URL: ${track.audio_url}\n`);
      });
    }
    
    // Summary
    console.log('=== Audit Summary ===');
    console.log(`Total audio_tracks: ${totalCount || 0}`);
    console.log(`Valid tracks (with audio_url): ${totalCount - (nullTracks?.length || 0)}`);
    console.log(`Invalid tracks (null audio_url): ${nullTracks?.length || 0}`);
    
    if (nullTracks && nullTracks.length > 0) {
      console.log('\n⚠️  ACTION REQUIRED: Database has invalid rows.');
      console.log('Run: node scripts/cleanup_null_audio_urls.js');
      process.exit(1);
    } else {
      console.log('\n✅ Database integrity check PASSED.');
      console.log('All audio_tracks have valid audio_url values.');
      process.exit(0);
    }
    
  } catch (error) {
    console.error('UNEXPECTED ERROR:', error);
    process.exit(1);
  }
}

// Run audit
auditAudioTracks();
