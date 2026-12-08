const { createClient } = require('@supabase/supabase-js');
const { supabaseUrl, supabaseKey } = require('./env');

let supabase = null;
if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
} else {
  console.warn('Supabase not configured. DB operations will be no-ops.');
}

module.exports = supabase;
