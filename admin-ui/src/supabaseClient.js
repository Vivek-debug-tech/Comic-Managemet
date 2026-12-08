import { createClient } from '@supabase/supabase-js'

// Replace with your project's values or use env during build
const SUPABASE_URL = 'https://hsiunzjcryksxsddkuoi.supabase.co'
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
