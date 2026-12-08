const supabase = require('../config/supabase');

async function seed() {
  if (!supabase) {
    console.error('Supabase client not configured. Set SUPABASE_URL and SUPABASE_KEY in backend/.env');
    process.exit(1);
  }

  const codes = [
    'B6FKE','3Z9SV','BZRUY','LFREG','ZDHJJ','7JWJF','EH4ZA','Y2VPB','ETWP6','HYXBD',
    'EFVPT','M2K5K','FBZUU','Z3MTL','9ZT48','T3HJW','XNENE','7RDLE','9VBF8','8FW88',
    '5SVM5','2E4NJ','P6U2M','6JG9P','NPMCB','5WB4C','BSC89','7R862','K9MTS','VKVK4',
    'M9JP9','CGHWM','BLDVH','KB878','L43NN','W5BH3','XJT6S','LCG3Z','B74F4','3PBH9',
    'FH97T','AFZ2L','4FDSR','RYENM','ULZ57','SMD5F','482UV','68TN8','K5W3V','898UL'
  ];

  // Prepare payloads - unassigned pool (label null, assigned_user null)
  const payloads = codes.map(c => ({ code: c, code_type: 'individual', label: null, assigned_user: null, active: true }));

  try {
    console.log('Seeding', payloads.length, 'codes...');
    // Use upsert to avoid duplicates
    const { data, error } = await supabase.from('access_codes').upsert(payloads, { onConflict: ['code'] }).select();
    if (error) {
      console.error('Error seeding codes:', error);
      process.exit(1);
    }
    console.log('Seeded codes:', data.length);
    process.exit(0);
  } catch (err) {
    console.error('Unexpected error:', err);
    process.exit(1);
  }
}

seed();
