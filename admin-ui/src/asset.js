import { API_BASE } from './api'

export function resolveAssetUrl(p) {
  if (!p) return p
  if (typeof p !== 'string') return p
  // normalize slashes and trim
  let s = p.trim().replace(/\\/g, '/')
  if (!s) return s
  // If already absolute (http/https), return as-is
  if (s.startsWith('http://') || s.startsWith('https://')) return s
  
  // Determine the base URL to use
  // If API_BASE is empty (dev mode with Vite proxy), fallback to direct backend URL
  const baseUrl = API_BASE || 'http://localhost:3001'
  
  // If starts with uploads path, prefix baseUrl
  if (s.startsWith('/uploads')) return `${baseUrl}${s}`
  // If starts with 'uploads/...' (missing leading slash), normalize to '/uploads/...'
  if (s.startsWith('uploads/')) return `${baseUrl}/${s}`
  // If contains /uploads/ but missing leading slash, add it
  const idx = s.indexOf('/uploads/')
  if (idx !== -1) {
    const pathPart = s.startsWith('/') ? s : '/' + s.substring(idx)
    return `${baseUrl}${pathPart}`
  }
  // fallback: return original string
  return s
}

export default resolveAssetUrl
