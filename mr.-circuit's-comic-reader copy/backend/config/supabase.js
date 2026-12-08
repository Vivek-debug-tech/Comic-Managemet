const { createClient } = require('@supabase/supabase-js');
const { supabaseUrl, supabaseKey } = require('./env');

let supabase = null;
if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
} else {
  console.warn('Supabase keys not configured - DB operations will fail until configured.');
}

module.exports = supabase;
