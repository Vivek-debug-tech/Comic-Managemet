// Small helpers to normalize API responses and asset fields without mutating objects
export function extractData(body) {
  if (!body) return null
  // common shapes: { data: ... }, { data: { pages: [...] } }, { pages: [...] }, { audioTrack: ... }
  if (body.data !== undefined) return body.data
  if (body.pages !== undefined) return body.pages
  if (body.audioTrack !== undefined) return body.audioTrack
  return body
}

export function normalizeImageUrl(obj) {
  if (!obj) return null
  if (typeof obj === 'string') return obj
  return obj.image_url || obj.imageUrl || obj.url || obj.image || obj.cover || obj.cover_url || null
}

export function normalizeAudioUrl(obj) {
  if (!obj) return null
  if (typeof obj === 'string') return obj
  return obj.audio_url || obj.audioUrl || obj.url || null
}

export default { extractData, normalizeImageUrl, normalizeAudioUrl }
