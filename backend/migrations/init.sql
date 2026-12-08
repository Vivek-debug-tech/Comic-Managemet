/* Initial schema for Mr. Circuit Comic Reader (Supabase/Postgres) */
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users / Customers
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE,
  name text,
  phone text,
  created_at timestamptz DEFAULT now()
);

-- Comics
CREATE TABLE IF NOT EXISTS comics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  title text NOT NULL,
  issue_number text,
  tag text,
  description text,
  cover_url text,
  status text NOT NULL DEFAULT 'draft',
  created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Pages
CREATE TABLE IF NOT EXISTS pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comic_id uuid REFERENCES comics(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  image_url text NOT NULL,
  is_cover boolean DEFAULT false,
  is_backcover boolean DEFAULT false,
  transcript text,
  created_at timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS pages_comic_page_number_idx ON pages(comic_id, page_number);

-- Audio Tracks
CREATE TABLE IF NOT EXISTS audio_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comic_id uuid REFERENCES comics(id) ON DELETE CASCADE,
  title text,
  filename text NOT NULL,
  audio_url text NOT NULL,
  duration_sec numeric,
  mime text,
  created_at timestamptz DEFAULT now(),
  uploaded_by uuid REFERENCES users(id)
);

-- Ensure columns exist for existing deployments (safe migrations)
ALTER TABLE comics ADD COLUMN IF NOT EXISTS issue_number text;
ALTER TABLE comics ADD COLUMN IF NOT EXISTS tag text;
ALTER TABLE comics ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE comics ADD COLUMN IF NOT EXISTS back_cover_url text;

ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS title text;
-- CRITICAL: audio_url must have NOT NULL constraint
-- Removed unsafe migration that allowed NULL values
-- If column doesn't exist, it will be created by initial schema with NOT NULL
-- DO NOT ADD: ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS audio_url text;

-- Audio Mappings
CREATE TABLE IF NOT EXISTS audio_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id uuid REFERENCES audio_tracks(id) ON DELETE CASCADE,
  start_page integer,
  end_page integer,
  single_page boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Access Codes
CREATE TABLE IF NOT EXISTS access_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  code_type text NOT NULL DEFAULT 'individual',
  label text,
  assigned_user uuid REFERENCES users(id),
  expires_at timestamptz,
  active boolean DEFAULT true,
  created_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  last_used_at timestamptz
);

-- Access Logs
CREATE TABLE IF NOT EXISTS access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid REFERENCES access_codes(id),
  used_at timestamptz DEFAULT now(),
  ip inet,
  user_agent text,
  result text,
  page_requested integer,
  session_info jsonb
);

-- Assets registry
CREATE TABLE IF NOT EXISTS assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  path text NOT NULL,
  url text NOT NULL,
  size bigint,
  mime text,
  uploaded_by uuid REFERENCES users(id),
  created_at timestamptz DEFAULT now()
);

-- ============================================
-- AUDIO TRACKS INTEGRITY ENFORCEMENT
-- ============================================

-- One-time cleanup: Delete any audio_tracks rows with NULL or empty audio_url
-- This should be run after deploying the fixed schema
DELETE FROM audio_tracks WHERE audio_url IS NULL OR audio_url = '';

-- Add NOT NULL constraint if it doesn't exist (for existing deployments)
-- This will fail if there are NULL values, which is good - run cleanup first
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'audio_tracks' 
    AND column_name = 'audio_url' 
    AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE audio_tracks ALTER COLUMN audio_url SET NOT NULL;
  END IF;
END $$;

-- Verification query (run separately to check):
-- SELECT COUNT(*) FROM audio_tracks WHERE audio_url IS NULL OR audio_url = '';
-- Expected result: 0
