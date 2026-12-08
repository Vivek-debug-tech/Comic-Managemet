/**
 * Cleanup Script: Remove audio_tracks rows with NULL or empty audio_url
 * 
 * Purpose: One-time cleanup to remove invalid audio_tracks rows that may have
 * been created before strict validation was enforced.
 * 
 * Safety: This script only deletes rows where audio_url IS NULL or empty.
 * It does NOT delete rows with valid audio URLs.
 * 
 * Run: node scripts/cleanup_null_audio_urls.js
 */

const supabase = require('../config/supabase');

async function cleanupNullAudioUrls() {
  console.log('=== Audio Tracks Cleanup Script ===\n');
  
  if (!supabase) {
    console.error('ERROR: Supabase not configured. Check backend/.env file.');
    process.exit(1);
  }
  
  try {
    // Step 1: Find all audio_tracks with null/empty audio_url
    console.log('Step 1: Searching for audio_tracks with null/empty audio_url...');
    const { data: nullTracks, error: searchError } = await supabase
      .from('audio_tracks')
      .select('id, comic_id, filename, audio_url, created_at')
      .or('audio_url.is.null,audio_url.eq.');
    
    if (searchError) {
      console.error('ERROR searching for null audio_url rows:', searchError);
      process.exit(1);
    }
    
    if (!nullTracks || nullTracks.length === 0) {
      console.log('✅ No audio_tracks with null/empty audio_url found. Database is clean!');
      process.exit(0);
    }
    
    console.log(`\n⚠️  Found ${nullTracks.length} audio_tracks with null/empty audio_url:\n`);
    nullTracks.forEach((track, index) => {
      console.log(`  ${index + 1}. ID: ${track.id}`);
      console.log(`     Comic ID: ${track.comic_id}`);
      console.log(`     Filename: ${track.filename || 'null'}`);
      console.log(`     URL: ${track.audio_url || 'null'}`);
      console.log(`     Created: ${track.created_at || 'unknown'}\n`);
    });
    
    // Step 2: Delete related mappings first (foreign key constraint)
    console.log('Step 2: Deleting related audio_mappings...');
    const trackIds = nullTracks.map(t => t.id);
    const { error: mappingsError } = await supabase
      .from('audio_mappings')
      .delete()
      .in('track_id', trackIds);
    
    if (mappingsError) {
      console.error('ERROR deleting audio_mappings:', mappingsError);
      console.log('Continuing with audio_tracks cleanup...\n');
    } else {
      console.log('✅ Audio mappings deleted successfully.\n');
    }
    
    // Step 3: Delete audio_tracks with null audio_url
    console.log('Step 3: Deleting audio_tracks with null/empty audio_url...');
    const { error: deleteError } = await supabase
      .from('audio_tracks')
      .delete()
      .or('audio_url.is.null,audio_url.eq.');
    
    if (deleteError) {
      console.error('ERROR deleting audio_tracks:', deleteError);
      process.exit(1);
    }
    
    console.log(`✅ Successfully deleted ${nullTracks.length} audio_tracks with null/empty audio_url.\n`);
    
    // Step 4: Verify cleanup
    console.log('Step 4: Verifying cleanup...');
    const { data: remainingNullTracks, error: verifyError } = await supabase
      .from('audio_tracks')
      .select('id')
      .or('audio_url.is.null,audio_url.eq.');
    
    if (verifyError) {
      console.error('ERROR verifying cleanup:', verifyError);
      process.exit(1);
    }
    
    if (remainingNullTracks && remainingNullTracks.length > 0) {
      console.error(`⚠️  WARNING: ${remainingNullTracks.length} rows with null audio_url still exist!`);
      process.exit(1);
    }
    
    console.log('✅ Verification passed: No null audio_url rows remain.\n');
    console.log('=== Cleanup Complete ===');
    console.log('Summary:');
    console.log(`  - Deleted ${nullTracks.length} audio_tracks rows`);
    console.log('  - Database is now clean');
    console.log('  - Future uploads are protected by validation layers\n');
    
    process.exit(0);
    
  } catch (error) {
    console.error('UNEXPECTED ERROR:', error);
    process.exit(1);
  }
}

// Run cleanup
cleanupNullAudioUrls();
