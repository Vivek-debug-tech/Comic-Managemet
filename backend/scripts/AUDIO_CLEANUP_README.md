# Audio Tracks Cleanup & Validation

## Overview
This document describes the backend protection system that ensures `audio_tracks.url` can **NEVER be null**.

## Backend Audit Results ✅

### Files That Touch `audio_tracks` Table:

1. **audioController.js** - ONLY place where rows are created
   - ✅ Creates rows ONLY after successful file upload
   - ✅ 7 validation layers before insert
   - ✅ Filters null URLs from list responses
   - ✅ Logs warnings when null URLs detected

2. **comicsController.js** - Only deletes (cascade cleanup)
   - ✅ Deletes audio_tracks when comic is deleted
   - ✅ Never creates or updates audio_tracks

3. **pagesController.js** - Never touches audio_tracks
   - ✅ No audio_tracks operations

## Validation Layers in audioController.js

### uploadAudio() Function - 7 Layers:

**Layer 1** - No file check (Line 11)
```javascript
if (!file) return 200 { skipped: true }
```

**Layer 2** - Filename validation (Line 16)
```javascript
if (!file.filename || file.filename.trim() === '') return 400
```

**Layer 3** - File size validation (Line 22)
```javascript
if (!file.size || file.size === 0) return 400
```

**Layer 4** - URL generation validation (Line 35)
```javascript
if (!url || url === 'null' || url.trim() === '') return 400
```

**Layer 5** - Pre-insert URL validation (Line 62)
```javascript
if (!url || url === 'null' || url === 'undefined' || url.trim() === '') {
  console.error('[Audio Upload] BLOCKED: null/empty URL detected');
  return 400;
}
```

**Layer 6** - Payload validation (Line 71)
```javascript
if (!payload.audio_url || payload.audio_url === 'null' || ...) {
  console.error('[Audio Upload] BLOCKED: Payload validation failed');
  return 400;
}
```

**Layer 7** - Response validation (Line 107)
```javascript
if (!responseUrl || responseUrl === 'null' || ...) {
  await supabase.from('audio_tracks').delete().eq('id', data.id);
  return 500;
}
```

### listAudioTracks() Function:
- ✅ Filters out any rows with null audio_url
- ✅ Logs warnings for null URL rows found
- ✅ Never returns null URL rows to frontend

### deleteAudio() Function:
- ✅ Checks for null URLs before deletion
- ✅ Logs warnings for null URL deletions
- ✅ Deletes mappings first (foreign key safety)

## Route-Level Protection

**audio.js Route** - Middleware chain:
1. `requireAdmin` - Auth check
2. `rateLimit` - DDoS protection
3. `upload.audio.single('audio')` - Multer processing
4. **Custom guard** - Validates file before controller
   - Returns `200 { skipped: true }` if no file
   - Returns `400` if invalid file
5. `uploadAudio` - Controller with 7 layers

## Cleanup Script

### Purpose
One-time cleanup to remove any existing audio_tracks rows with null/empty audio_url.

### Location
`backend/scripts/cleanup_null_audio_urls.js`

### How to Run

```bash
# Navigate to backend directory
cd backend

# Run cleanup script
node scripts/cleanup_null_audio_urls.js
```

### What It Does

1. **Searches** for audio_tracks with null/empty audio_url
2. **Displays** found rows with details
3. **Deletes** related audio_mappings (foreign key constraint)
4. **Deletes** audio_tracks with null audio_url
5. **Verifies** cleanup was successful
6. **Reports** results

### Safety Features

- ✅ Only deletes rows where `audio_url IS NULL` or empty
- ✅ Never deletes rows with valid audio URLs
- ✅ Handles foreign key constraints (deletes mappings first)
- ✅ Verifies cleanup before exit
- ✅ Detailed logging of all operations
- ✅ Clear error messages

### Expected Output

If null rows exist:
```
=== Audio Tracks Cleanup Script ===

Step 1: Searching for audio_tracks with null/empty audio_url...

⚠️  Found 3 audio_tracks with null/empty audio_url:

  1. ID: abc-123
     Comic ID: comic-456
     Filename: null
     URL: null
     Created: 2025-12-26T10:30:00Z

  ... (more rows)

Step 2: Deleting related audio_mappings...
✅ Audio mappings deleted successfully.

Step 3: Deleting audio_tracks with null/empty audio_url...
✅ Successfully deleted 3 audio_tracks with null/empty audio_url.

Step 4: Verifying cleanup...
✅ Verification passed: No null audio_url rows remain.

=== Cleanup Complete ===
Summary:
  - Deleted 3 audio_tracks rows
  - Database is now clean
  - Future uploads are protected by validation layers
```

If database is clean:
```
=== Audio Tracks Cleanup Script ===

Step 1: Searching for audio_tracks with null/empty audio_url...
✅ No audio_tracks with null/empty audio_url found. Database is clean!
```

## Comic Create/Save/Publish Endpoints

### Verified Safe ✅

**comicsController.js functions:**
- `createComic()` - Only creates comic record, never touches audio_tracks
- `updateComic()` - Only updates comic record, never touches audio_tracks
- `deleteComic()` - Deletes audio_tracks (cascade cleanup), never creates

**Result:**
- ✅ Saving comics never creates audio_tracks rows
- ✅ Publishing comics never creates audio_tracks rows
- ✅ Auto-save never creates audio_tracks rows

## Summary

### Current Protection
- ✅ **7 validation layers** in uploadAudio before insert
- ✅ **Route-level guard** blocks invalid requests
- ✅ **List endpoint** filters null URLs from responses
- ✅ **Delete endpoint** logs null URL deletions
- ✅ **Comic endpoints** never touch audio_tracks
- ✅ **Cleanup script** removes existing null rows

### Enforcement Rules
1. audio_tracks rows created **ONLY** after successful file upload
2. **No pre-creation** of rows for cover/back cover/page audio
3. **Guard before insert**: `if (!audioUrl) return;`
4. Comic save/publish **never** touch audio_tracks
5. Cleanup script **removes** existing null rows

### Result
- ✅ `audio_tracks.url` can **NEVER be null**
- ✅ If audio not uploaded, no row exists
- ✅ No changes to database schema
- ✅ No placeholder or empty string inserts
- ✅ All functionality preserved
