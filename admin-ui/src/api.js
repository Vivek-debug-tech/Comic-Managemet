// In dev prefer a relative base so Vite dev server proxy handles requests and avoids CORS/port issues.
export const API_BASE = import.meta.env.DEV
  ? (import.meta.env.VITE_API_BASE_URL_DEV !== undefined ? import.meta.env.VITE_API_BASE_URL_DEV : '')
  : (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001')

export default async function apiFetch(path, opts = {}) {
  const base = API_BASE
  const token = localStorage.getItem('admin_token')

  const headers = new Headers(opts.headers || {})
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const fetchOpts = { ...opts, headers }
  // Avoid cached 304 responses from the backend during dev; request fresh body
  if (!fetchOpts.cache) fetchOpts.cache = 'no-cache'
  let res
  // Try the primary URL (relative in dev so Vite proxy handles it, or absolute in prod)
  const primaryUrl = (base || '') + path
  try {
    res = await fetch(primaryUrl, fetchOpts)
  } catch (err) {
    console.warn('Primary fetch failed:', primaryUrl, err)
    // If in dev, attempt a direct call to the backend at localhost:3001 as a fallback
    if (import.meta.env.DEV) {
      try {
        const fallbackBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'
        const fallbackUrl = fallbackBase + path
        console.info('Attempting fallback fetch to backend:', fallbackUrl)
        res = await fetch(fallbackUrl, fetchOpts)
      } catch (fallbackErr) {
        console.error('Fallback fetch also failed:', fallbackErr)
        const e = new Error(`Network error: could not reach backend at ${primaryUrl} or fallback ${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001'}`)
        e.status = 0
        throw e
      }
    } else {
      console.error('Network error while calling API:', primaryUrl, err)
      const e = new Error(`Network error: could not reach backend at ${primaryUrl}`)
      e.status = 0
      throw e
    }
  }

  // If unauthorized: clear token and trigger logout via custom event
  if (res.status === 401) {
    localStorage.removeItem('admin_token')
    // Dispatch custom event to notify App component to update isLoggedIn state
    window.dispatchEvent(new CustomEvent('auth:unauthorized'))
    const e = new Error('Unauthorized')
    e.status = 401
    throw e
  }

  if (!res.ok) {
    // Try to surface backend error message when possible
    let body = null
    try {
      const txt = await res.text()
      try { body = JSON.parse(txt) } catch (_) { body = txt }
    } catch (readErr) {
      // ignore
    }
    const msg = (body && (body.message || body.error)) || res.statusText || 'API Error'
    const e = new Error(msg)
    e.status = res.status || 500
    e.body = body
    throw e
  }

  return res
}
