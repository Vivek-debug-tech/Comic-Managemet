const supabase = require('../config/supabase');

async function checkNullUrls() {
  if (!supabase) {
    console.error('Supabase not configured');
    process.exit(1);
  }

  // Check for null or empty audio_url
  const { data, error } = await supabase
    .from('audio_tracks')
    .select('*')
    .or('audio_url.is.null,audio_url.eq.');

  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }

  console.log('\n=== Audio Tracks with NULL or empty audio_url ===\n');
  if (!data || data.length === 0) {
    console.log('✅ No rows found with NULL audio_url. Database is clean!\n');
  } else {
    console.log(`Found ${data.length} rows:\n`);
    data.forEach((row, i) => {
      console.log(`${i + 1}. ID: ${row.id}`);
      console.log(`   Comic ID: ${row.comic_id}`);
      console.log(`   Filename: ${row.filename}`);
      console.log(`   URL: ${row.audio_url}`);
      console.log(`   Created: ${row.created_at}\n`);
    });
  }

  process.exit(0);
}

checkNullUrls();
