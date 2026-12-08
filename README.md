# Mr. Circuit Comic Reader

A digital comic platform with an interactive reader, narrated audio, subscription/access-code checks, and an administration dashboard. The repository contains the reader frontend, a React admin UI, and an Express API backed by Supabase.

## How It Works

1. An administrator signs in to the admin dashboard and creates or edits a comic.
2. The administrator uploads its cover, page images, and optional audio tracks. Audio tracks can be mapped to page ranges or individual pages.
3. Comic metadata, pages, audio mappings, access codes, customers, and access logs are managed through the Express API and Supabase.
4. Once a comic is published, the reader loads it from the public reader API.
5. Readers use an access code where required. The API checks whether the code is active, expired, and valid for the requested comic, then records the result.
6. Readers navigate the comic in the flipbook, zoom pages, and listen to mapped audio. Speech playback can use Gemini text-to-speech when configured, with browser speech synthesis as a fallback.

## Features

- Flipbook-style comic reader with page navigation, zoom, and sharing controls
- Bundled sample comics and page artwork
- Optional audio narration mapped to page ranges or single pages
- Gemini speech generation with browser speech fallback
- Comic, page, cover, and audio management in the admin UI
- Admin views for customers, access codes, dashboard metrics, and access logs
- Access-code validation with active/expiry checks and per-comic or subscription access
- Supabase/Postgres persistence for comic and access metadata
- Express API with protected admin endpoints and audio upload validation

## Repository Layout

```text
admin-ui/                              React/Vite administration dashboard
backend/                               Main Express API and Supabase schema
  config/                              API and Supabase configuration
  controllers/                         Comic, audio, code, customer, and log handlers
  migrations/init.sql                  Initial Supabase schema
  routes/                              Admin and reader API routes
  storage/uploads/                     Local runtime upload directory (ignored by Git)
mr.-circuit's-comic-reader copy/       React/Vite reader and bundled comic/audio assets
```

The reader's Vite configuration proxies API and upload requests to `http://localhost:3001`. The root `backend/` is the full API used by the local setup below. A smaller backend scaffold is also present under the reader directory; it is not needed for this three-process development setup.

## Technology

- Reader: React, TypeScript, Vite, React Router, Framer Motion
- Admin UI: React, Vite, Supabase JavaScript client
- API: Node.js, Express, JWT, Multer
- Database: Supabase (PostgreSQL)
- Optional speech generation: Google Gemini API

## Requirements

- Node.js and npm
- A Supabase project for database-backed comics, access codes, and admin operations
- `ffprobe` installed and available on `PATH` if you plan to upload audio through the admin UI

## Run Locally

Run the API, admin UI, and reader in three separate terminals.

### 1. Configure Supabase

Create a Supabase project and run [`backend/migrations/init.sql`](backend/migrations/init.sql) in its SQL editor to create the application tables. The migration includes a cleanup statement that deletes `audio_tracks` rows with a null or empty `audio_url`; review it before applying to any database that already contains data.

The API reads its configuration from `backend/.env`. From the repository root, create the file:

```powershell
Copy-Item backend/.env.example backend/.env
```

Set these values in `backend/.env`:

```dotenv
JWT_SECRET=replace_with_a_long_random_secret
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_server_side_supabase_key
ASSETS_BASE_PATH=./storage/uploads
```

Keep the server-side Supabase key private. The root API currently listens on port `3001` (the port is fixed in its server configuration).

Start the API:

```powershell
cd backend
npm install
npm run dev
```

The health endpoint is available at `http://localhost:3001/api/health`.

### 2. Start the Admin UI

The admin UI proxies `/api` and `/uploads` requests to the API on port `3001`. It also initializes a Supabase browser client. Set the anon/publishable key in `admin-ui/.env.local`:

```dotenv
VITE_SUPABASE_ANON_KEY=your_supabase_anon_or_publishable_key
```

The Supabase URL is currently configured in `admin-ui/src/supabaseClient.js`; make sure it matches the project used by the API. Browser environment variables are visible to users, so only use the anon/publishable key here and configure appropriate Supabase Row Level Security policies.

Start the admin UI in another terminal:

```powershell
cd admin-ui
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

### 3. Start the Comic Reader

The reader is in the directory whose name contains spaces and an apostrophe. From the repository root, run:

```powershell
cd "mr.-circuit's-comic-reader copy"
npm install
```

Gemini speech generation is optional. To enable it, create `.env.local` in that directory:

```dotenv
GEMINI_API_KEY=your_gemini_api_key
```

The Vite configuration injects this key into the browser bundle. Treat it as exposed to users; restrict the key and its quotas. Without a Gemini key, the reader falls back to browser speech synthesis.

Start the reader in another terminal:

```powershell
npm run dev
```

Open `http://localhost:3000`.

### Build Checks

Build the frontends independently:

```powershell
cd admin-ui
npm run build
```

```powershell
cd "mr.-circuit's-comic-reader copy"
npm run build
```

Run the API outside development mode with `npm start` from `backend/`.

## Audio Uploads

The API accepts MP3 and WAV uploads and uses `ffprobe` to verify that the codec matches the file extension. Install FFmpeg (which provides `ffprobe`) and ensure it is available on `PATH` before uploading audio. Uploaded files are stored under `backend/storage/uploads/` during local development; this directory is intentionally ignored by Git.

For production, configure durable object storage or a persistent volume for uploads. Local filesystem storage may be ephemeral on hosted/serverless platforms.

## Important Security and Deployment Notes

- **Admin authentication is a development scaffold.** `backend/routes/admin/auth.js` currently contains hard-coded demo credentials. Replace this with real authentication (for example, Supabase Auth) before exposing the app publicly. Do not rely on the current login route for production security.
- Set a strong, unique `JWT_SECRET`; do not use the development fallback.
- Never commit `.env` files or server-side Supabase keys. The root `.gitignore` excludes local environment files, dependencies, build output, and runtime uploads.
- The reader's Gemini key is bundled into client-side code when configured. Use key restrictions and quotas, or move speech generation behind a secured server endpoint for stronger protection.
- Apply and test Supabase Row Level Security policies appropriate to your deployment. The API and browser client use separate Supabase configuration.
- Verify upload persistence, CORS origins, API URLs, and environment variables for your hosting provider before deployment.

## Database Tables

The initial schema defines `users`, `comics`, `pages`, `audio_tracks`, `audio_mappings`, `access_codes`, `access_logs`, and `assets`. Comic publication status controls which comics are returned by the public reader listing endpoint.
