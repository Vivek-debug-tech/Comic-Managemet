import React, { useState, useEffect, useRef } from 'react'
import { Save, X, Upload, GripVertical, Trash2, Music, Play, Pause, Eye, Check, Loader, ArrowUp, ArrowDown } from 'lucide-react'
import apiFetch from './api'
import { notify } from './NotificationHelper'
import { resolveAssetUrl } from './asset'
import { extractData, normalizeImageUrl, normalizeAudioUrl } from './apiHelpers'
import ConfirmModal from './ConfirmModal'

export default function ComicEditor({ comic, onClose, onSave }) {
  // All useState declarations FIRST
  const [formData, setFormData] = useState({
    title: '',
    issue_number: '',
    description: '',
    status: 'draft',
    cover_url: '',
    back_cover_url: '',
    tag: ''
  })
  const [pages, setPages] = useState([])
  const [originalPages, setOriginalPages] = useState([])
  const [reorderPending, setReorderPending] = useState(false)
  const [pagesLoading, setPagesLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState({})
  const [confirmDeletePageId, setConfirmDeletePageId] = useState(null)
  const [confirmDeleteAudioId, setConfirmDeleteAudioId] = useState(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const [audioTracks, setAudioTracks] = useState([])
  const [audioDurations, setAudioDurations] = useState({})
  const [mappings, setMappings] = useState([])
  const [selectedAudio, setSelectedAudio] = useState(null)
  const [playingId, setPlayingId] = useState(null)
  const [previewMode, setPreviewMode] = useState(false)
  const [draggedPage, setDraggedPage] = useState(null)
  const [dragOverPage, setDragOverPage] = useState(null)
  const [selectedMapping, setSelectedMapping] = useState(null)
  const [mapInputs, setMapInputs] = useState({})
  const [audioUploadRange, setAudioUploadRange] = useState({ start: '', end: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [autoSaveError, setAutoSaveError] = useState(null)
  const [pageNumberWarnings, setPageNumberWarnings] = useState([])
  
  // All useRef declarations
  const _loggedPagesRef = useRef(false)
  const autoSaveTimerRef = useRef(null)
  const saveInProgressRef = useRef(false)
  const mountedRef = useRef(true)
  const audioRef = useRef(null)
  
  // Cleanup on unmount
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      
      // Clear auto-save timer
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = null
      }
      
      // Stop any playing audio and release resources
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e) {
      // Ctrl+S or Cmd+S to save (not in preview mode)
      if ((e.ctrlKey || e.metaKey) && e.key === 's' && !previewMode && !saving) {
        e.preventDefault()
        handleSave()
      }
      // Escape to close
      if (e.key === 'Escape' && !confirmDeletePageId && !confirmDeleteAudioId && !confirmClose) {
        e.preventDefault()
        if (previewMode) {
          setPreviewMode(false)
        } else {
          handleClose()
        }
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [previewMode, saving, confirmDeletePageId, confirmDeleteAudioId, confirmClose, hasUnsavedChanges, onClose])

  // small helper to upload with progress using XHR so we can surface progress UI
  function uploadWithProgress(path, formData, onProgress) {
    return new Promise((resolve, reject) => {
      try {
        const xhr = new XMLHttpRequest()
        const token = localStorage.getItem('admin_token')
        xhr.open('POST', (import.meta.env.DEV ? (import.meta.env.VITE_API_BASE_URL_DEV !== undefined ? import.meta.env.VITE_API_BASE_URL_DEV : '') : (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001')) + path)
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
        xhr.upload.onprogress = function (e) {
          if (e.lengthComputable && typeof onProgress === 'function') {
            onProgress(Math.round((e.loaded / e.total) * 100))
          }
        }
        xhr.onload = function () {
          try {
            const txt = xhr.responseText
            let json = null
            try { json = JSON.parse(txt) } catch (_) { json = txt }
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(json)
            } else {
              const err = new Error((json && (json.message || json.error)) || xhr.statusText || 'Upload failed')
              err.status = xhr.status
              err.body = json
              reject(err)
            }
          } catch (e) { reject(e) }
        }
        xhr.onerror = function (e) { reject(new Error('Network error during upload')) }
        xhr.send(formData)
      } catch (e) { reject(e) }
    })
  }

  useEffect(() => {
    if (comic) {
      setLoading(true)
      let cancelled = false
      
      // Fetch comic detail (metadata) first, then pages separately
      const fetchDetail = async () => {
        try {
          const res = await apiFetch(`/api/admin/comics/${comic.id}`, { method: 'GET' })
          if (cancelled) return
          
          if (res.ok) {
            const json = await res.json()
            const c = extractData(json) || {}
            
            if (!cancelled) {
              setFormData(prevForm => ({
                title: c.title || comic.title || '',
                issue_number: c.issue_number || comic.issue_number || '',
                description: c.description || comic.description || '',
                status: c.status || comic.status || 'draft',
                cover_url: c.cover_url || comic.cover_url || prevForm.cover_url || '',
                back_cover_url: c.back_cover_url || comic.back_cover_url || prevForm.back_cover_url || '',
                tag: c.tag || comic.tag || prevForm.tag || ''
              }))
              
              // Fetch pages explicitly after metadata loads
              // This ensures pages are always loaded, even if embedded pages field is missing
              await loadPagesForComic(c, cancelled)
              
              if (!cancelled) {
                setLoading(false)
              }
            }
          } else {
            if (!cancelled) {
              notify({ type: 'error', message: 'Failed to load comic metadata' })
              setLoading(false)
            }
          }
        } catch (e) { 
          console.error('Failed to fetch comic detail', e)
          if (!cancelled) {
            notify({ type: 'error', message: 'Failed to load comic. Please try again.' })
            setLoading(false)
          }
        }
      }
      
      // Helper to load pages after metadata (checks both embedded and separate fetch)
      const loadPagesForComic = async (comicData, isCancelled) => {
        if (isCancelled) return
        
        setPagesLoading(true)
        
        try {
          // Try embedded pages first (from comic detail response)
          let pagesArray = comicData.pages || []
          
          // If no embedded pages, fetch them separately
          if (pagesArray.length === 0) {
            const pagesRes = await apiFetch(`/api/admin/comics/${comic.id}`, { method: 'GET' })
            if (!isCancelled && pagesRes.ok) {
              const pagesJson = await pagesRes.json()
              const pagesData = extractData(pagesJson) || {}
              pagesArray = pagesData.pages || []
            }
          }
          
          if (!isCancelled && pagesArray.length > 0) {
            const sorted = pagesArray.slice().sort((a, b) => a.page_number - b.page_number)
            setOriginalPages(sorted)
            setPages(sorted)
            
            // Derive cover from pages if not set
            try {
              const coverPage = sorted.find(px => px.is_cover || px.isCover)
              if (coverPage) {
                const derived = normalizeImageUrl(coverPage)
                if (derived && !comicData.cover_url) {
                  setFormData(prev => ({ ...prev, cover_url: derived }))
                }
              }
            } catch (e) { /* ignore */ }
          }
        } catch (e) {
          console.error('Failed to load pages', e)
          if (!isCancelled) {
            notify({ type: 'warning', message: 'Pages failed to load. Try refreshing.' })
          }
        } finally {
          if (!isCancelled) {
            setPagesLoading(false)
          }
        }
      }
      
      // Set timeout to prevent infinite loading
      const timeout = setTimeout(() => {
        if (!cancelled) {
          console.error('Comic loading timeout')
          setLoading(false)
          notify({ type: 'error', message: 'Loading timeout. Please try again.' })
        }
      }, 10000)
      
      fetchDetail()
      // Fetch audio/mappings independently (don't block main loading)
      // Pass cancellation checker to prevent state updates after unmount
      fetchAudioTracks(() => cancelled)
      fetchMappings(() => cancelled)
      
      return () => {
        cancelled = true
        clearTimeout(timeout)
      }
    } else {
      setLoading(false)
    }
  }, [comic])

  // Validate page numbering (detect gaps and duplicates)
  useEffect(() => {
    if (pages.length === 0) {
      setPageNumberWarnings([])
      return
    }

    const warnings = []
    const pageNumbers = pages.map(p => p.page_number || p.pageNumber || 0).sort((a, b) => a - b)
    
    // Check for duplicates
    const duplicates = new Set()
    const seen = new Set()
    pageNumbers.forEach(num => {
      if (seen.has(num)) {
        duplicates.add(num)
      }
      seen.add(num)
    })
    
    if (duplicates.size > 0) {
      warnings.push(`Duplicate page numbers: ${Array.from(duplicates).join(', ')}`)
    }
    
    // Check for gaps (missing consecutive numbers)
    const gaps = []
    for (let i = 0; i < pageNumbers.length - 1; i++) {
      const current = pageNumbers[i]
      const next = pageNumbers[i + 1]
      if (next - current > 1) {
        // Found a gap
        const missing = []
        for (let j = current + 1; j < next; j++) {
          missing.push(j)
        }
        gaps.push(...missing)
      }
    }
    
    if (gaps.length > 0) {
      warnings.push(`Missing page numbers: ${gaps.join(', ')}`)
    }
    
    setPageNumberWarnings(warnings)
  }, [pages])

  // Track unsaved changes
  useEffect(() => {
    if (comic && formData.title) {
      setHasUnsavedChanges(true)
    }
  }, [formData])

  // Auto-save for drafts with debouncing (12 seconds after last change)
  useEffect(() => {
    // Don't auto-save if no changes, not a draft, in preview, or save already in progress
    if (!comic || !hasUnsavedChanges || formData.status !== 'draft' || previewMode || saveInProgressRef.current) {
      return
    }
    
    // Clear existing timer (debounce)
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
    }
    
    // Set new timer
    autoSaveTimerRef.current = setTimeout(() => {
      handleAutoSave()
    }, 12000)
    
    // Cleanup on unmount or dependency change
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
      }
    }
  }, [formData, hasUnsavedChanges, comic, previewMode])

  async function handleAutoSave() {
    // IMPORTANT: Auto-save ONLY saves comic metadata (title, description, status, etc.)
    // It NEVER triggers audio uploads. Audio uploads only happen via file input onChange events.
    // This ensures audio_tracks table is never modified during auto-save.
    
    // Prevent concurrent saves
    if (saveInProgressRef.current) {
      console.log('Auto-save skipped: save already in progress')
      return
    }
    
    // Validate before saving
    if (!comic || !formData.title || formData.status !== 'draft' || !mountedRef.current) {
      return
    }
    
    try {
      saveInProgressRef.current = true
      setSaving(true)
      setAutoSaveError(null)
      
      const payload = { ...formData }
      
      const res = await apiFetch(`/api/admin/comics/${comic.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      
      if (!mountedRef.current) return
      
      if (res.ok) {
        setLastSaved(new Date())
        setHasUnsavedChanges(false)
        setAutoSaveError(null)
      } else {
        const errorText = await res.text().catch(() => 'Unknown error')
        console.error('Auto-save failed with status:', res.status, errorText)
        setAutoSaveError('Auto-save failed')
      }
    } catch (e) {
      console.error('Auto-save failed', e)
      if (mountedRef.current) {
        setAutoSaveError('Auto-save error: ' + (e.message || 'Network issue'))
      }
    } finally {
      if (mountedRef.current) {
        setSaving(false)
        saveInProgressRef.current = false
      }
    }
  }

  async function handleCoverUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    // client-side validation (images only, max 10MB)

  // DEV-only: log resolved page image URLs once per mount (helps debug why images fail)
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return
    if (_loggedPagesRef.current) return
    try {
      const ordered = pages.slice().sort((a,b)=> (a.page_number || a.pageNumber || 0) - (b.page_number || b.pageNumber || 0))
      ordered.forEach(page => {
                      let rawUrl = normalizeImageUrl(page)
                      rawUrl = typeof rawUrl === 'string' ? rawUrl.trim() : (rawUrl ? String(rawUrl).trim() : '')
                      if (rawUrl && !rawUrl.startsWith('/') && !rawUrl.startsWith('http')) {
                        if (rawUrl.includes('uploads/')) {
                          const idx = rawUrl.indexOf('uploads/')
                          rawUrl = '/' + rawUrl.substring(idx)
                        } else if (/[.][a-zA-Z0-9]{2,5}$/.test(rawUrl)) {
                          // bare filename stored directly under uploads
                          rawUrl = '/uploads/' + rawUrl
                        }
                      }
        const src = rawUrl ? resolveAssetUrl(rawUrl) : undefined
        console.debug('Resolved image URL:', src)
      })
    } catch (e) { /* ignore dev logging errors */ }
    _loggedPagesRef.current = true
  }, [pages])
    if (!file.type.startsWith('image/')) return notify({ type: 'error', message: 'Cover must be an image' })
    if (file.size > 10 * 1024 * 1024) return notify({ type: 'error', message: 'Cover file is too large (max 10MB)' })

    const fd = new FormData()
    fd.append('pages', file)

    try {
      const result = await uploadWithProgress('/api/admin/pages/upload', fd, (p) => setUploadProgress(prev => ({ ...prev, cover: p })))
      const first = extractData(result) && Array.isArray(extractData(result)) ? extractData(result)[0] : (result.data && result.data[0]) || (result.pages && result.pages[0])
      const coverUrl = first?.url || first?.imageUrl || first?.image_url
      setFormData(prev => ({ ...prev, cover_url: coverUrl }))

      if (comic?.id) {
        await apiFetch('/api/admin/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comic_id: comic.id, page_number: 1, image_url: coverUrl, is_cover: true, is_backcover: false })
        })
        await fetchPages()
      }
      notify({ type: 'success', message: 'Cover uploaded' })
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Failed to upload cover: ' + (e.message || e) })
    } finally {
      setUploadProgress(prev => ({ ...prev, cover: null }))
    }
  }

  async function handleBackCoverUpload(e) {
    const file = e.target.files[0]
    if (!file) return
    // validate
    if (!file.type.startsWith('image/')) return notify({ type: 'error', message: 'Back cover must be an image' })
    if (file.size > 10 * 1024 * 1024) return notify({ type: 'error', message: 'Back cover too large (max 10MB)' })
    const fd = new FormData()
    fd.append('pages', file)
    try {
      const result = await uploadWithProgress('/api/admin/pages/upload', fd, (p) => setUploadProgress(prev => ({ ...prev, backCover: p })))
      const first = Array.isArray(result) ? result[0] : (extractData(result) && Array.isArray(extractData(result)) ? extractData(result)[0] : (result.data && result.data[0]) || (result.pages && result.pages[0]))
      const backCoverUrl = first?.url || first?.imageUrl || first?.image_url
      setFormData(prev => ({ ...prev, back_cover_url: backCoverUrl }))
      if (comic?.id) {
        const maxPageNum = pages.length > 0 ? Math.max(...pages.map(p => p.page_number)) : 0
        await apiFetch('/api/admin/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comic_id: comic.id, page_number: maxPageNum + 1, image_url: backCoverUrl, is_cover: false, is_backcover: true })
        })
        await fetchPages()
      }
      notify({ type: 'success', message: 'Back cover uploaded' })
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Failed to upload back cover: ' + (e.message || e) })
    } finally {
      setUploadProgress(prev => ({ ...prev, backCover: null }))
    }
  }

  async function fetchPages() {
    if (!comic?.id) return
    setPagesLoading(true)
    try {
      const res = await apiFetch(`/api/admin/comics/${comic.id}`, { method: 'GET' })
      if (res.ok) {
        const json = await res.json()
        const c = extractData(json) || {}
        const p = c.pages || []
        setPages(p.slice().sort((a, b) => a.page_number - b.page_number))
        setOriginalPages(prev => prev.length ? prev : p.slice())
      }
    } catch (e) {
      console.error('Failed to fetch pages', e)
      notify({ type: 'error', message: 'Failed to refresh pages' })
    } finally {
      setPagesLoading(false)
    }
  }

  function handleClose() {
    // Check if there are unsaved changes (excluding auto-saved drafts)
    if (hasUnsavedChanges && !lastSaved) {
      setConfirmClose(true)
    } else {
      onClose()
    }
  }

  // Helper to load audio duration from URL
  function loadAudioDuration(trackId, audioUrl) {
    try {
      const audio = new Audio(resolveAssetUrl(audioUrl))
      audio.addEventListener('loadedmetadata', () => {
        if (mountedRef.current && audio.duration && isFinite(audio.duration)) {
          setAudioDurations(prev => ({ ...prev, [trackId]: audio.duration }))
        }
      })
      // Cleanup on error
      audio.addEventListener('error', () => {
        console.warn(`Failed to load duration for track ${trackId}`)
      })
    } catch (e) {
      console.warn(`Error loading duration for track ${trackId}:`, e)
    }
  }

  // Format duration in MM:SS format
  function formatDuration(seconds) {
    if (!seconds || !isFinite(seconds)) return ''
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  async function fetchAudioTracks(isCancelled = () => false) {
    if (!comic?.id) return
    try {
      const res = await apiFetch(`/api/admin/audio?comic_id=${comic.id}`, { method: 'GET' })
      if (isCancelled()) return
      
      if (res.ok) {
        const json = await res.json()
        if (!isCancelled()) {
          const tracks = extractData(json) || []
          setAudioTracks(tracks)
          // Load duration for each track
          tracks.forEach(track => {
            if (track.audio_url) {
              loadAudioDuration(track.id, track.audio_url)
            }
          })
        }
      } else {
        if (!isCancelled()) {
          setAudioTracks([])
        }
      }
    } catch (e) {
      console.error('Failed to fetch audio', e)
      if (!isCancelled()) {
        notify({ type: 'error', message: 'Failed to load audio tracks' })
      }
    }
  }

  async function fetchMappings(isCancelled = () => false) {
    if (!comic?.id) return
    try {
      const res = await apiFetch(`/api/admin/audio/mappings?comic_id=${comic.id}`, { method: 'GET' })
      if (isCancelled()) return
      
      if (res.ok) {
        const json = await res.json()
        if (!isCancelled()) {
          setMappings(extractData(json) || [])
        }
      } else {
        if (!isCancelled()) {
          setMappings([])
        }
      }
    } catch (e) {
      console.error('Failed to fetch mappings', e)
      if (!isCancelled()) {
        notify({ type: 'error', message: 'Failed to load mappings' })
      }
    }
  }

  async function savePageOrder() {
    // Early return if no pages to update (not a failure case)
    if (!comic?.id || pages.length === 0) {
      console.log('No pages to save order for')
      return true
    }
    
    // Ensure deterministic page numbers (1-indexed: 1, 2, 3, ...)
    const updates = pages.map((page, index) => ({
      id: page.id,
      page_number: index + 1,
      current_page_number: page.page_number
    }))
    
    console.log(`Saving page order for ${updates.length} pages...`)
    
    // Track detailed results per page
    const results = []
    
    // Attempt to update each page, continuing even if one fails
    for (const update of updates) {
      try {
        const res = await apiFetch(`/api/admin/pages/${update.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ page_number: update.page_number })
        })
        
        if (res.ok) {
          results.push({ 
            id: update.id, 
            page_number: update.page_number, 
            success: true 
          })
        } else {
          const errorText = await res.text().catch(() => res.statusText)
          results.push({ 
            id: update.id, 
            page_number: update.page_number, 
            success: false, 
            error: `HTTP ${res.status}: ${errorText}` 
          })
          console.error(`Failed to update page ${update.id} to position ${update.page_number}: ${res.status}`)
        }
      } catch (e) {
        results.push({ 
          id: update.id, 
          page_number: update.page_number, 
          success: false, 
          error: e.message 
        })
        console.error(`Error updating page ${update.id} to position ${update.page_number}:`, e)
      }
    }
    
    // Analyze results
    const successCount = results.filter(r => r.success).length
    const failures = results.filter(r => !r.success)
    
    if (failures.length === 0) {
      console.log(`✓ Page order saved: ${successCount}/${updates.length} pages updated successfully`)
      return true
    } else {
      console.warn(`⚠ Page order partially saved: ${successCount}/${updates.length} succeeded, ${failures.length} failed`)
      console.warn('Failed pages:', failures.map(f => `ID ${f.id} → position ${f.page_number} (${f.error})`).join('; '))
      return false
    }
  }

  async function handleSave() {
    // IMPORTANT: Save ONLY saves comic metadata (title, description, status, pages order, etc.)
    // It NEVER triggers audio uploads. Audio uploads only happen via file input onChange events.
    // This ensures audio_tracks table is never modified during save/publish operations.
    
    console.log('handleSave called with formData:', formData)
    
    // Prevent concurrent saves
    if (saveInProgressRef.current) {
      notify({ type: 'info', message: 'Save already in progress...' })
      return
    }
    
    // Validate required fields
    if (!formData.title || formData.title.trim() === '') {
      notify({ type: 'error', message: 'Title is required' })
      return
    }
    
    try {
      saveInProgressRef.current = true
      setSaving(true)
      setAutoSaveError(null)
      const method = comic ? 'PATCH' : 'POST'
      const path = comic ? `/api/admin/comics/${comic.id}` : `/api/admin/comics`
      console.log('Save method:', method, 'path:', path)

      // Auto-generate slug from title if creating new comic
      const payload = { ...formData }
      if (!comic && formData.title) {
        payload.slug = formData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      }

      // Don't include pages_order in the comic payload - it's not a comics table column
      // Pages are managed separately through the pages API
      console.log('Sending payload:', payload)
      const res = await apiFetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      
      console.log('Save response status:', res.status, res.ok)

      if (res.ok) {
        const data = await res.json()
        const saved = extractData(data) || data.data
        // Cover/back are stored as `cover_url` / `back_cover_url` on the comic
        // They are NOT created as page records. Pages are separate objects.
        
        // If page order changed, persist it to backend
        if (reorderPending) {
          console.log('Saving page order...')
          const orderSaved = await savePageOrder()
          if (orderSaved) {
            notify({ type: 'success', message: 'Comic and page order saved successfully' })
          } else {
            notify({ type: 'warning', message: 'Comic saved, but some page order updates failed' })
          }
        } else {
          notify({ type: 'success', message: 'Comic saved successfully' })
        }
        
        onSave?.(saved)
        // saved successfully: clear pending flag and snapshot
        setOriginalPages(pages.slice())
        setReorderPending(false)
        setLastSaved(new Date())
        setHasUnsavedChanges(false)
      } else if (res.status === 401) {
        // apiFetch handles reload on 401, just return
        return
      } else if (res.status === 501) {
        // Backend indicates DB or Supabase not configured
        let body = null
        try { body = await res.json() } catch (e) {}
        console.error('Backend 501 response:', body || res.statusText)
        notify({ type: 'error', message: 'Save failed: backend database not configured. Check backend/.env and run migrations.' })
        return
      } else {
        let errorData = null
        try { errorData = await res.json() } catch (e) {}
        console.error('Save error:', errorData || res.statusText)
        setReorderPending(false)
        const errorMsg = errorData?.message || errorData?.error?.message || errorData?.error || res.statusText
        notify({ type: 'error', message: 'Failed to save comic: ' + errorMsg })
      }
    } catch (e) {
      console.error('Save exception:', e)
      setReorderPending(false)
      const errorMsg = e.body?.message || e.body?.error?.message || e.message
      notify({ type: 'error', message: 'Failed to save comic: ' + errorMsg })
    } finally {
      setSaving(false)
      saveInProgressRef.current = false
    }
  }

  async function handlePageUpload(e) {
    if (!comic?.id) {
        notify({ type: 'error', message: 'Please save the comic first before uploading pages' })
      return
    }
    // validate all files are images and not too large
    const files = Array.from(e.target.files)
    for (const f of files) {
      if (!f.type.startsWith('image/')) return notify({ type: 'error', message: 'All uploads must be images' })
      if (f.size > 10 * 1024 * 1024) return notify({ type: 'error', message: 'Each page must be <= 10MB' })
    }

    const fd = new FormData()
    files.forEach(file => fd.append('pages', file))
    try {
      const result = await uploadWithProgress('/api/admin/pages/upload', fd, (p) => setUploadProgress(prev => ({ ...prev, pages: p })))
      const uploaded = Array.isArray(result) ? result : (extractData(result) || result.data || result.pages || [])
      const currentMaxPage = pages.length > 0 ? Math.max(...pages.map(p => p.page_number)) : 0
      const created = []
      for (let i = 0; i < uploaded.length; i++) {
        const page = uploaded[i]
        const imageUrl = normalizeImageUrl(page)
        const resCreate = await apiFetch('/api/admin/pages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ comic_id: comic.id, page_number: currentMaxPage + i + 1, image_url: imageUrl, is_cover: false, is_backcover: false }) })
        if (resCreate.ok) {
          const j = await resCreate.json()
          created.push(j.data)
        }
      }
      // refresh pages from API
      try {
        await fetchPages()
        // auto-set cover if none exists
        const pHasCover = pages.some(p => p.is_cover)
        if (!pHasCover && created.length > 0) {
          try {
            const first = created[0]
            await apiFetch(`/api/admin/pages/${first.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_cover: true, is_backcover: false }) })
            await fetchPages()
          } catch (e) { console.error('Auto-set cover failed', e) }
        }
      } catch (e) {
        console.error('Failed to refresh pages after upload', e)
      }
      notify({ type: 'success', message: 'Pages uploaded' })
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Failed to upload pages: ' + (e.message || e) })
    } finally {
      setUploadProgress(prev => ({ ...prev, pages: null }))
    }
  }

  async function updatePageFlags(pageId, updates) {
    try {
      await apiFetch(`/api/admin/pages/${pageId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) })
      fetchPages()
    } catch (e) {
      notify({ type: 'error', message: 'Failed to update page' })
    }
  }

  async function toggleCover(page) {
    try {
      if (page.is_cover) {
        await apiFetch(`/api/admin/pages/${page.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_cover: false }) })
        await fetchPages()
        return
      }
      // unset other covers
      for (const p of pages) {
        if (p.is_cover && p.id !== page.id) {
          await apiFetch(`/api/admin/pages/${p.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_cover: false }) })
        }
      }
      // set this as cover and ensure it's not back
      await apiFetch(`/api/admin/pages/${page.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_cover: true, is_backcover: false }) })
      await fetchPages()
    } catch (e) { console.error(e); notify({ type: 'error', message: 'Failed to set cover' }) }
  }

  async function toggleBack(page) {
    try {
      if (page.is_backcover) {
        await apiFetch(`/api/admin/pages/${page.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_backcover: false }) })
        await fetchPages()
        return
      }
      // unset other back covers
      for (const p of pages) {
        if (p.is_backcover && p.id !== page.id) {
          await apiFetch(`/api/admin/pages/${p.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_backcover: false }) })
        }
      }
      // set this as back and ensure it's not cover
      await apiFetch(`/api/admin/pages/${page.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_backcover: true, is_cover: false }) })
      await fetchPages()
    } catch (e) { console.error(e); notify({ type: 'error', message: 'Failed to set back cover' }) }
  }

  // ===== CENTRALIZED AUDIO UPLOAD HELPER =====
  // This is the ONLY function that uploads audio files.
  // All audio upload handlers MUST use this helper.
  // Enforces strict validation: audio uploads ONLY happen when a real file exists.
  async function uploadAudioFile(file, options = {}) {
    const { comicId, startPage, endPage, successMessage = 'Audio uploaded' } = options;
    
    // CRITICAL: Guard against null/undefined/invalid files
    if (!file) {
      console.warn('[Audio Upload] No file provided - skipping upload');
      return { skipped: true, reason: 'no_file' };
    }
    
    // CRITICAL: Validate file has name and size
    if (!file.name || file.size === 0) {
      console.error('[Audio Upload] Invalid file - missing name or zero size:', { name: file.name, size: file.size });
      return { error: true, reason: 'invalid_file', message: 'Invalid audio file' };
    }
    
    // CRITICAL: Validate file is actually an audio file
    if (!file.type.startsWith('audio/')) {
      console.error('[Audio Upload] File is not audio:', file.type);
      return { error: true, reason: 'invalid_type', message: 'File must be an audio file' };
    }
    
    // CRITICAL: Validate comicId exists
    if (!comicId) {
      console.error('[Audio Upload] No comicId provided');
      return { error: true, reason: 'no_comic', message: 'Save the comic first' };
    }
    
    try {
      const formData = new FormData();
      formData.append('audio', file);
      
      // Only add page mapping if provided
      if (startPage) formData.append('start_page', startPage);
      if (endPage) formData.append('end_page', endPage);
      
      const res = await apiFetch(`/api/admin/audio/upload/${comicId}`, { 
        method: 'POST', 
        body: formData 
      });
      
      if (!res.ok) {
        // Extract error message from backend response
        let errorMessage = 'Upload failed';
        try {
          const errorData = await res.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch {
          // If JSON parsing fails, try plain text
          const errorText = await res.text().catch(() => res.statusText);
          errorMessage = errorText || errorMessage;
        }
        console.error('[Audio Upload] Server error:', { status: res.status, message: errorMessage });
        throw new Error(errorMessage);
      }
      
      const data = await res.json();
      
      // Backend may skip upload if no file (defensive check)
      if (data.skipped) {
        console.warn('[Audio Upload] Backend skipped upload:', data.message);
        return { skipped: true, reason: 'backend_skip' };
      }
      
      const track = extractData(data) || data.audioTrack || data.data;
      
      // CRITICAL: Validate response contains valid audio URL
      const audioUrl = track?.audio_url || track?.audioUrl;
      if (!audioUrl || audioUrl === 'null' || audioUrl === 'undefined' || audioUrl.trim() === '') {
        console.error('[Audio Upload] Server returned invalid/empty URL:', track);
        throw new Error('Server returned invalid audio URL - audio file may not have been saved properly');
      }
      
      // Success - return track data
      return {
        success: true,
        track,
        audioUrl,
        message: successMessage
      };
      
    } catch (error) {
      console.error('[Audio Upload] Failed:', error);
      return {
        error: true,
        reason: 'upload_failed',
        message: error.message || 'Upload failed'
      };
    }
  }

  async function handleAudioUpload(e, startPage, endPage) {
    // Reset input immediately to prevent re-triggers
    const inputElement = e.target;
    const file = e.target.files?.[0];
    
    // Use centralized upload helper
    const result = await uploadAudioFile(file, {
      comicId: comic?.id,
      startPage,
      endPage,
      successMessage: 'Audio uploaded'
    });
    
    // Always reset input after attempt
    if (inputElement) inputElement.value = '';
    
    // Handle result
    if (result.skipped) {
      // Silent skip - audio is optional
      return;
    }
    
    if (result.error) {
      notify({ type: 'error', message: result.message });
      return;
    }
    
    if (result.success) {
      setAudioTracks(prev => [...prev, result.track]);
      loadAudioDuration(result.track.id, result.audioUrl);
      notify({ type: 'success', message: result.message });
    }
  }

  async function handleCoverAudioUpload(e) {
    // Reset input immediately
    const inputElement = e.target;
    const file = e.target.files?.[0];
    
    // Find cover page
    const coverPage = pages.find(p => p.is_cover) || pages[0];
    const startPage = coverPage ? coverPage.page_number : 1;
    
    // Use centralized upload helper
    const result = await uploadAudioFile(file, {
      comicId: comic?.id,
      startPage,
      endPage: startPage,
      successMessage: 'Cover audio uploaded and mapped'
    });
    
    // Always reset input
    if (inputElement) inputElement.value = '';
    
    // Handle result
    if (result.skipped) {
      return; // Silent skip
    }
    
    if (result.error) {
      notify({ type: 'error', message: result.message });
      return;
    }
    
    if (result.success) {
      // Create mapping for cover page
      try {
        await createMapping(result.track.id, startPage, startPage);
        fetchAudioTracks();
        fetchMappings();
        notify({ type: 'success', message: result.message });
      } catch (error) {
        console.error('[Cover Audio] Mapping failed:', error);
        notify({ type: 'error', message: 'Audio uploaded but mapping failed' });
      }
    }
  }

  async function handleBackAudioUpload(e) {
    // Reset input immediately
    const inputElement = e.target;
    const file = e.target.files?.[0];
    
    // Find back cover page
    const backPage = pages.find(p => p.is_backcover) || pages[pages.length - 1];
    const backPageNum = backPage ? backPage.page_number : (pages[pages.length - 1]?.page_number || 1);
    
    // Use centralized upload helper
    const result = await uploadAudioFile(file, {
      comicId: comic?.id,
      startPage: backPageNum,
      endPage: backPageNum,
      successMessage: 'Back cover audio uploaded and mapped'
    });
    
    // Always reset input
    if (inputElement) inputElement.value = '';
    
    // Handle result
    if (result.skipped) {
      return; // Silent skip
    }
    
    if (result.error) {
      notify({ type: 'error', message: result.message });
      return;
    }
    
    if (result.success) {
      // Create mapping for back cover page
      try {
        await createMapping(result.track.id, backPageNum, backPageNum);
        fetchAudioTracks();
        fetchMappings();
        notify({ type: 'success', message: result.message });
      } catch (error) {
        console.error('[Back Audio] Mapping failed:', error);
        notify({ type: 'error', message: 'Audio uploaded but mapping failed' });
      }
    }
  }

  async function handleSpreadAudioUpload(e, start, end) {
    // removed: handled by uploading audio then mapping with manual start/end fields
  }

  // spreads concept removed: audio mapping will use explicit start/end page numbers

  async function deletePage(pageId) {
    setConfirmDeletePageId(pageId)
  }

  async function doDeletePage() {
    const id = confirmDeletePageId
    setConfirmDeletePageId(null)
    if (!id) return
    try {
      await apiFetch(`/api/admin/pages/${id}`, { method: 'DELETE' })
      await fetchPages()
      notify({ type: 'success', message: 'Page deleted' })
    } catch (e) {
      console.error('Delete page failed', e)
      notify({ type: 'error', message: 'Failed to delete page' })
    }
  }

  async function createMapping(audioId, startPage, endPage) {
    try {
      const res = await apiFetch(`/api/admin/audio/map/${audioId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ start_page: startPage, end_page: endPage || startPage }) })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || res.statusText)
      }
      const data = await res.json()
      setMappings(prev => [...prev, extractData(data) || data.data])
        notify({ type: 'success', message: 'Mapping created' })
    } catch (e) {
      console.error(e)
        notify({ type: 'error', message: 'Failed to create mapping: ' + (e.message || e) })
    }
  }

  async function deleteAudio(trackId) {
    setConfirmDeleteAudioId(trackId)
  }

  async function doDeleteAudio() {
    const id = confirmDeleteAudioId
    setConfirmDeleteAudioId(null)
    if (!id) return
    try {
      const res = await apiFetch(`/api/admin/audio/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setAudioTracks(prev => prev.filter(t => t.id !== id))
        setMappings(prev => prev.filter(m => m.audio_track_id !== id))
        notify({ type: 'success', message: 'Audio deleted' })
      } else {
        const text = await res.text()
        throw new Error(text || res.statusText)
      }
    } catch (e) {
      console.error('Delete audio failed', e)
      notify({ type: 'error', message: 'Delete failed. Backend may not expose DELETE /api/admin/audio/:id' })
    }
  }

  async function handleDrop(targetPageId) {
    // Local reorder only; persist when user clicks Save
    if (!draggedPage) return
    const order = pages.slice()
    const fromIdx = order.findIndex(p => p.id === draggedPage)
    let toIdx
    if (targetPageId) {
      toIdx = order.findIndex(p => p.id === targetPageId)
      if (toIdx === -1) return setDraggedPage(null)
    } else {
      toIdx = order.length // drop at end
    }
    if (fromIdx === -1) return setDraggedPage(null)
    const [moved] = order.splice(fromIdx, 1)
    order.splice(toIdx, 0, moved)
    // preserve cover/back flags and page_number sequence locally
    const newPages = order.map((p, idx) => ({ ...p, page_number: idx + 1 }))
    setOriginalPages(prev => prev.length ? prev : pages.slice())
    setPages(newPages)
    setReorderPending(true)
    setDraggedPage(null)
  }

  function movePage(pageId, direction) {
    const idx = pages.findIndex(p => p.id === pageId)
    if (idx === -1) return
    const newIdx = idx + direction
    if (newIdx < 0 || newIdx >= pages.length) return
    const copy = pages.slice()
    const [item] = copy.splice(idx, 1)
    copy.splice(newIdx, 0, item)
    setOriginalPages(prev => prev.length ? prev : pages.slice())
    setPages(copy.map((p, i) => ({ ...p, page_number: i + 1 })))
    setReorderPending(true)
  }

  async function handlePlay(track) {
    console.log('==========================================')
    console.log('🎵 PLAY CLICKED', { trackId: track.id, trackTitle: track.title })
    console.log('==========================================')
    
    try {
      // stop any existing audio
      if (audioRef.current) {
        console.log('⏹️ Stopping existing audio')
        audioRef.current.pause()
        audioRef.current.currentTime = 0
      }

      // ==================================================================================
      // FIX: Detect absolute URLs and use them directly, only resolve relative paths
      // ==================================================================================
      let finalUrl
      if (track.audio_url && (track.audio_url.startsWith('http://') || track.audio_url.startsWith('https://'))) {
        // Already absolute URL - use directly
        finalUrl = track.audio_url
        console.log('🌐 Using absolute URL directly:', finalUrl)
      } else {
        // Relative path - resolve it
        finalUrl = resolveAssetUrl(track.audio_url)
        console.log('🔗 Resolved relative URL:', finalUrl)
      }
      
      console.log('📁 Original audio_url:', track.audio_url)
      
      // Defensive check: abort if URL is invalid
      if (!finalUrl || finalUrl.trim() === '' || finalUrl === 'null' || finalUrl === 'undefined') {
        console.error('❌ Invalid audio URL - aborting playback')
        notify('Audio file URL is invalid', 'error')
        setPlayingId(null)
        return
      }
      
      const audio = new Audio()
      console.log('✅ Audio object created')
      
      // Determine MIME type from file extension
      const fileExtension = finalUrl.split('.').pop().toLowerCase().split('?')[0]
      console.log('🎵 File extension:', fileExtension)
      
      let mimeType = 'audio/mpeg' // Default to MP3
      if (fileExtension === 'mp3') {
        mimeType = 'audio/mpeg'
      } else if (fileExtension === 'wav') {
        mimeType = 'audio/wav'
      } else if (fileExtension === 'ogg') {
        mimeType = 'audio/ogg'
      } else if (fileExtension === 'm4a') {
        mimeType = 'audio/mp4'
      }
      console.log('🎧 MIME type:', mimeType)
      
      // ==================================================================================
      // CRITICAL FIX: Fetch audio with correct MIME type
      // This ensures browser receives audio with proper Content-Type
      // Prevents MEDIA_ELEMENT_ERROR: Format error
      // ==================================================================================
      
      // Set crossOrigin BEFORE src (required for CORS)
      audio.crossOrigin = 'anonymous'
      audio.preload = 'auto'
      
      // Fetch the audio file and create a Blob URL with correct MIME type
      console.log('📥 Fetching audio with correct MIME type...')
      fetch(finalUrl)
        .then(response => {
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`)
          }
          return response.blob()
        })
        .then(blob => {
          // Create a new Blob with the correct MIME type
          const typedBlob = new Blob([blob], { type: mimeType })
          const blobUrl = URL.createObjectURL(typedBlob)
          console.log('✅ Blob URL created with MIME type:', mimeType)
          
          // Set the blob URL as the audio source
          audio.src = blobUrl
          audioRef.current = audio
          
          console.log('🎧 Audio src set:', audio.src)
          console.log('📊 Audio readyState:', audio.readyState)
          console.log('🔊 Audio networkState:', audio.networkState)

          // Add comprehensive event listeners for debugging
          audio.onloadstart = () => console.log('📥 AUDIO LOADSTART')
          audio.onloadedmetadata = () => console.log('📊 AUDIO METADATA LOADED, duration:', audio.duration)
          audio.oncanplay = () => console.log('✅ AUDIO CAN PLAY')
          audio.oncanplaythrough = () => console.log('✅ AUDIO CAN PLAY THROUGH')
          audio.onplay = () => console.log('▶️ AUDIO ONPLAY EVENT')
          audio.onplaying = () => console.log('🎵 AUDIO PLAYING EVENT')
          audio.onpause = () => console.log('⏸️ AUDIO PAUSED')
          audio.onseeking = () => console.log('⏩ AUDIO SEEKING')
          audio.onseeked = () => console.log('✅ AUDIO SEEKED')
          audio.onstalled = () => console.log('⚠️ AUDIO STALLED')
          audio.onsuspend = () => console.log('⏸️ AUDIO SUSPENDED')
          audio.onwaiting = () => console.log('⏳ AUDIO WAITING')

          audio.onended = () => {
            console.log('🏁 AUDIO ENDED')
            setPlayingId(null)
            // Clean up blob URL to prevent memory leaks
            URL.revokeObjectURL(blobUrl)
          }

          audio.onerror = (e) => {
            console.error('==========================================')
            console.error('❌ AUDIO ERROR EVENT')
            console.error('Error:', e)
            console.error('Audio error code:', audio.error?.code)
            console.error('Audio error message:', audio.error?.message)
            console.error('Audio src:', audio.src)
            console.error('MIME type:', mimeType)
            console.error('Network state:', audio.networkState)
            console.error('Ready state:', audio.readyState)
            console.error('==========================================')
            setPlayingId(null)
            // Clean up blob URL
            URL.revokeObjectURL(blobUrl)
            
            const errorMessages = {
              1: 'MEDIA_ERR_ABORTED: Audio loading aborted',
              2: 'MEDIA_ERR_NETWORK: Network error while loading audio',
              3: 'MEDIA_ERR_DECODE: Audio decoding failed - file may be corrupted',
              4: 'MEDIA_ERR_SRC_NOT_SUPPORTED: Audio format not supported by browser'
            }
            const errorMsg = errorMessages[audio.error?.code] || 'Audio file could not be played'
            notify(errorMsg, 'error')
          }

          // ==================================================================================
          // FIX: Call load() first to force browser to reload the resource, THEN play()
          // This ensures the browser properly handles the audio with correct MIME type
          // ==================================================================================
          console.log('📥 Calling audio.load() to force reload...')
          audio.load()
          
          console.log('🎬 Calling audio.play()...')
          const playPromise = audio.play()
          console.log('📦 Play promise created:', playPromise)
          
          return playPromise
        })
        .then(() => {
          console.log('==========================================')
          console.log('✅ PLAY PROMISE RESOLVED - Audio playing!')
          console.log('Current time:', audio.currentTime)
          console.log('Duration:', audio.duration)
          console.log('Paused:', audio.paused)
          console.log('==========================================')
          
          setPlayingId(track.id) // ONLY after success
        })
        .catch(fetchErr => {
          console.error('==========================================')
          console.error('❌ FETCH OR PLAY ERROR')
          console.error('Error:', fetchErr)
          console.error('==========================================')
          throw fetchErr // Re-throw to be caught by outer try-catch
        })

    } catch (err) {
      console.error('==========================================')
      console.error('❌ PLAY PROMISE REJECTED')
      console.error('Error name:', err.name)
      console.error('Error message:', err.message)
      console.error('Error stack:', err.stack)
      console.error('==========================================')
      setPlayingId(null)
      
      // Provide specific error messages
      if (err.name === 'NotAllowedError') {
        notify('Browser blocked audio: User interaction required first', 'error')
      } else if (err.name === 'NotSupportedError') {
        notify('Audio format not supported by browser', 'error')
      } else {
        notify(`Audio playback failed: ${err.message}`, 'error')
      }
    }
  }

  function handlePause() {
    console.log('==========================================')
    console.log('⏸️ PAUSE CLICKED')
    console.log('==========================================')
    
    if (audioRef.current) {
      console.log('⏹️ Pausing audio')
      console.log('Current time before pause:', audioRef.current.currentTime)
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
      console.log('✅ Audio cleaned up')
    } else {
      console.log('⚠️ No audio to pause')
    }
    setPlayingId(null)
    console.log('✅ PlayingId set to null')
  }

  return (
    <>
    {loading ? (
      <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-50">
        <div className="bg-white border-2 border-slate-300 rounded-xl p-10 flex flex-col items-center gap-4 shadow-2xl">
          <Loader className="w-20 h-20 text-blue-600 animate-spin" />
          <div className="flex flex-col items-center gap-2">
            <p className="text-slate-900 text-2xl font-extrabold">Loading Comic Editor...</p>
            <p className="text-slate-600 text-sm font-semibold">Fetching comic data and pages</p>
          </div>
          {/* Progress skeleton */}
          <div className="w-64 space-y-3 mt-4">
            <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full animate-pulse" style={{width: '70%'}}></div>
            </div>
            <div className="flex justify-between text-xs text-slate-500 font-semibold">
              <span>Metadata</span>
              <span>Pages</span>
              <span>Audio</span>
            </div>
          </div>
        </div>
      </div>
    ) : (
    <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-50 overflow-auto p-4">
      <div className="bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 rounded-xl max-w-6xl w-full max-h-[90vh] overflow-auto shadow-2xl">
        <div className="sticky top-0 bg-white border-b-2 border-slate-300 p-6 flex justify-between items-center z-10 shadow-md">
          <div>
            {/* Restored heading as per user request, but without 'Select a comic below' since comics are now free */}
            <h1 className="text-4xl font-extrabold text-blue-700 mb-2">Comic Editor</h1>
            <h2 className="text-2xl font-bold text-slate-900">
              {comic ? 'Edit Comic' : 'New Comic'}
            </h2>
            {/* Save Status Indicator */}
            <div className="flex items-center gap-2 mt-2">
              {saving && (
                <div className="flex items-center gap-2 text-blue-600 text-sm font-semibold">
                  <Loader size={14} className="animate-spin" />
                  <span>Saving...</span>
                </div>
              )}
              {!saving && autoSaveError && (
                <div className="flex items-center gap-2 text-red-600 text-sm font-semibold">
                  <X size={14} />
                  <span>{autoSaveError}</span>
                </div>
              )}
              {!saving && !autoSaveError && lastSaved && (
                <div className="flex items-center gap-2 text-green-600 text-sm font-semibold">
                  <Check size={14} />
                  <span>Saved {lastSaved.toLocaleTimeString()}</span>
                </div>
              )}
              {!saving && !autoSaveError && !lastSaved && hasUnsavedChanges && (
                <span className="text-yellow-600 text-sm font-bold">Unsaved changes</span>
              )}
            </div>
          </div>
          <div className="flex gap-3">
            {!previewMode && (
              <button
                onClick={() => setPreviewMode(true)}
                className="px-5 py-2.5 bg-white border-2 border-slate-300 text-slate-700 font-bold rounded-lg hover:border-blue-500 hover:shadow-lg transition-all flex items-center gap-2"
              >
                <Eye size={18} /> Preview
              </button>
            )}
            {previewMode && (
              <button
                onClick={() => setPreviewMode(false)}
                className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-lg hover:from-blue-700 hover:to-indigo-700 shadow-md hover:shadow-lg transition-all"
              >
                Exit Preview
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={saving || previewMode}
              className={`px-6 py-2.5 ${previewMode ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md hover:shadow-lg'} font-bold rounded-lg transition-all flex items-center gap-2`}
            >
              <Save size={20} /> Save
            </button>
            <button onClick={handleClose} className="p-2.5 hover:bg-slate-200 rounded-lg transition-colors">
              <X className="text-slate-700" size={24} />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* Metadata Panel */}
          <div className="bg-white border-2 border-slate-300 p-8 rounded-xl shadow-lg">
            <h3 className="text-2xl font-extrabold text-slate-900 mb-6">Metadata</h3>
              <div className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Title *</label>
                  <input
                    type="text"
                    placeholder="Comic title"
                    value={formData.title}
                    onChange={e => setFormData({...formData, title: e.target.value})}
                    disabled={previewMode}
                    className="w-full px-4 py-3 bg-white text-slate-800 rounded-lg border-2 border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium placeholder-slate-400 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Issue Number</label>
                  <input
                    type="text"
                    placeholder="Issue #"
                    value={formData.issue_number}
                    onChange={e => setFormData({...formData, issue_number: e.target.value})}
                    disabled={previewMode}
                    className="w-full px-4 py-3 bg-white text-slate-800 rounded-lg border-2 border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium placeholder-slate-400 shadow-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Tag</label>
                  <input
                    type="text"
                    placeholder="Now Playing, Coming Soon, etc."
                    value={formData.tag || ''}
                    onChange={e => setFormData({...formData, tag: e.target.value})}
                    disabled={previewMode}
                    className="w-full px-4 py-3 bg-white text-slate-800 rounded-lg border-2 border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-50 disabled:cursor-not-allowed font-medium placeholder-slate-400 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Status</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData({...formData, status: e.target.value})}
                    disabled={previewMode}
                    className="w-full px-4 py-3 bg-white text-slate-800 rounded-lg border-2 border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:opacity-50 disabled:cursor-not-allowed font-bold shadow-sm"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Description</label>
                <textarea
                  placeholder="Enter comic description..."
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  disabled={previewMode}
                  className="w-full px-4 py-3 bg-white text-slate-800 rounded-lg border-2 border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 h-32 disabled:opacity-50 disabled:cursor-not-allowed font-medium placeholder-slate-400 shadow-sm"
                />
              </div>

              <div>
                <div className="mt-4">
                  <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Cover Audio</label>
                  <input type="file" accept="audio/*" onChange={handleCoverAudioUpload} className="w-full px-4 py-2 bg-white border-2 border-slate-300 rounded-lg text-slate-700 font-medium file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-bold hover:file:bg-blue-700 cursor-pointer" />
                </div>
              </div>
              <div>
                <div className="mt-4">
                  <label className="block text-sm font-bold text-slate-800 mb-2 uppercase tracking-wider">Back Cover Audio</label>
                  <input type="file" accept="audio/*" onChange={handleBackAudioUpload} className="w-full px-4 py-2 bg-white border-2 border-slate-300 rounded-lg text-slate-700 font-medium file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-bold hover:file:bg-blue-700 cursor-pointer" />
                </div>
              </div>
            </div>
          </div>

          {/* Pages Uploader */}
          {comic && (
            <div className="bg-white border-2 border-slate-300 p-8 rounded-xl shadow-lg">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-extrabold text-slate-900">Pages ({pages.length}) {reorderPending && <span className="ml-2 text-xs bg-yellow-500 text-white px-3 py-1 rounded-lg font-bold">Unsaved</span>}</h3>
                <label className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg cursor-pointer shadow-md hover:shadow-lg transition-all font-bold flex items-center gap-2">
                  <Upload size={18} /> Upload Pages
                  <input type="file" multiple accept="image/*" onChange={handlePageUpload} className="hidden" />
                </label>
              </div>
              
              {(uploadProgress.pages || uploadProgress.cover || uploadProgress.backCover) && (
                <div className="mb-6 p-4 bg-blue-50 border-2 border-blue-300 rounded-lg">
                  {uploadProgress.pages != null && <div className="text-sm text-blue-800 font-bold">Pages upload: {uploadProgress.pages}%</div>}
                  {uploadProgress.cover != null && <div className="text-sm text-blue-800 font-bold">Cover upload: {uploadProgress.cover}%</div>}
                  {uploadProgress.backCover != null && <div className="text-sm text-blue-800 font-bold">Back cover upload: {uploadProgress.backCover}%</div>}
                </div>
              )}
              
              {/* Page Numbering Warnings */}
              {pageNumberWarnings.length > 0 && (
                <div className="mb-6 p-4 bg-yellow-50 border-2 border-yellow-400 rounded-lg shadow-md">
                  <div className="flex items-start gap-3">
                    <div className="text-yellow-600 mt-0.5 text-xl font-bold">⚠</div>
                    <div className="flex-1">
                      <div className="text-yellow-800 font-bold text-base mb-2">Page Numbering Issues Detected</div>
                      {pageNumberWarnings.map((warning, idx) => (
                        <div key={idx} className="text-yellow-700 text-sm font-semibold">{warning}</div>
                      ))}
                      <div className="text-yellow-600 text-xs mt-2 font-medium">These issues may cause problems in the reader. You can still save, but consider fixing them.</div>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-4 md:grid-cols-6 gap-6">
                {(() => {
                  const ordered = pages.slice().sort((a,b)=> (a.page_number || a.pageNumber || 0) - (b.page_number || b.pageNumber || 0))
                  return ordered.map((page, idx) => (
                    <div
                    key={page.id}
                    className={`relative group ${
                      draggedPage === page.id 
                        ? 'opacity-50 scale-95' 
                        : dragOverPage === page.id 
                          ? 'ring-2 ring-green-400 ring-offset-2 ring-offset-gray-800 bg-green-500/10' 
                          : draggedPage && draggedPage !== page.id 
                            ? 'ring-1 ring-cyan-500/30' 
                            : ''
                    } transition-all duration-200`}
                    draggable={!previewMode}
                    onDragStart={(e) => { setDraggedPage(page.id); setDragOverPage(null); e.dataTransfer.effectAllowed = 'move' }}
                    onDragOver={(e) => { e.preventDefault(); if (draggedPage !== page.id) setDragOverPage(page.id) }}
                    onDragLeave={(e) => { if (e.currentTarget === e.target) setDragOverPage(null) }}
                    onDrop={(e) => { e.preventDefault(); handleDrop(page.id); setDragOverPage(null) }}
                    onDragEnd={() => { setDraggedPage(null); setDragOverPage(null) }}
                  >
                      {(() => {
                        // derive and validate at render time
                        let rawUrl = normalizeImageUrl(page)
                        rawUrl = typeof rawUrl === 'string' ? rawUrl.trim() : (rawUrl ? String(rawUrl).trim() : '')
                        if (rawUrl && !rawUrl.startsWith('/') && !rawUrl.startsWith('http') && rawUrl.includes('uploads/')) {
                          const idx = rawUrl.indexOf('uploads/')
                          rawUrl = '/' + rawUrl.substring(idx)
                        }
                        const src = rawUrl ? resolveAssetUrl(rawUrl) : undefined
                        if (src) {
                          return (
                            <img
                              src={src}
                              alt={`Page ${page.page_number || page.pageNumber || ''}`}
                              className="w-full aspect-[2/3] object-cover rounded-lg border-2 border-slate-300 shadow-md"
                            />
                          )
                        }
                        return (
                          <div className="w-full aspect-[2/3] bg-slate-200 rounded-lg border-2 border-slate-300 flex items-center justify-center text-slate-500 font-bold shadow-md">No image</div>
                        )
                      })()}
                    {!previewMode && (
                      <>
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                          <button
                            onClick={() => deletePage(page.id)}
                            className="p-2 bg-red-600 text-white rounded-lg hover:bg-red-700 shadow-md"
                            title="Delete page"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        {/* Keyboard reorder buttons */}
                        <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1">
                          {idx > 0 && (
                            <button
                              onClick={() => movePage(page.id, -1)}
                              className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md"
                              title="Move up"
                            >
                              <ArrowUp size={14} />
                            </button>
                          )}
                          {idx < ordered.length - 1 && (
                            <button
                              onClick={() => movePage(page.id, 1)}
                              className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md"
                              title="Move down"
                            >
                              <ArrowDown size={14} />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                    {/* Cover badge removed from pages grid (handled as comic thumbnail) */}
                    {page.is_backcover && (
                      <div className="absolute top-10 left-2 bg-orange-600 text-white text-xs px-2 py-1 rounded-lg font-bold shadow-md">Back</div>
                    )}
                    {(() => {
                      const pageNum = page.page_number || page.pageNumber
                      const hasMappings = mappings.some(m => pageNum >= m.start_page && pageNum <= (m.end_page || m.start_page))
                      if (hasMappings) {
                        return (
                          <div className="absolute top-10 right-2 bg-purple-600 text-white text-xs px-2 py-1 rounded-lg flex items-center gap-1 font-bold shadow-md">
                            <Music size={10} /> Audio
                          </div>
                        )
                      }
                      return null
                    })()}
                    <p className="text-xs text-slate-700 text-center mt-2 font-bold">
                      {page.is_cover ? 'COVER' : `PAGE ${page.page_number || idx + 1}`}
                    </p>
                  </div>
                  ))
                })()}
              </div>
            </div>
          )}

          {/* Spreads removed: use explicit start/end mapping per audio track */}

          {/* Audio Manager */}
          {comic && (
            <div className="bg-white border-2 border-slate-300 p-8 rounded-xl shadow-lg">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-extrabold text-slate-900">Audio Tracks ({audioTracks.length})</h3>
                {!previewMode && (
                  <div className="flex items-center gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-slate-700 font-bold uppercase">Start Page</label>
                      <select value={audioUploadRange.start} onChange={e => setAudioUploadRange(p => ({ ...p, start: e.target.value }))} className="w-32 px-3 py-2 bg-white border-2 border-slate-300 text-slate-800 rounded-lg text-sm font-bold focus:border-blue-500 focus:ring-2 focus:ring-blue-200">
                        <option value="">Select...</option>
                        {pages.map(p => <option key={`s-${p.id}`} value={p.page_number}>Page {p.page_number}</option>)}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs text-slate-700 font-bold uppercase">End Page</label>
                      <select value={audioUploadRange.end} onChange={e => setAudioUploadRange(p => ({ ...p, end: e.target.value }))} className="w-32 px-3 py-2 bg-white border-2 border-slate-300 text-slate-800 rounded-lg text-sm font-bold focus:border-blue-500 focus:ring-2 focus:ring-blue-200">
                        <option value="">Select...</option>
                        {pages.map(p => <option key={`e-${p.id}`} value={p.page_number}>Page {p.page_number}</option>)}
                      </select>
                    </div>
                    <label className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg cursor-pointer shadow-md hover:shadow-lg transition-all font-bold flex items-center gap-2 mt-5">
                      <Music size={18} /> Upload Audio
                      <input type="file" accept="audio/*" onChange={(e) => handleAudioUpload(e, audioUploadRange.start, audioUploadRange.end)} className="hidden" />
                    </label>
                  </div>
                )}
              </div>

              {audioTracks.map(track => {
                const trackMappings = mappings.filter(m => m.audio_track_id === track.id)
                const duration = audioDurations[track.id]
                return (
                  <div key={track.id} className="bg-slate-50 p-6 rounded-xl mb-6 border-2 border-slate-300 shadow-md">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className="text-slate-900 font-extrabold text-lg">{track.title}</span>
                        {duration && (
                          <span className="text-slate-600 text-sm font-bold">({formatDuration(duration)})</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={(e) => {
                            console.log('🖱️ BUTTON CLICKED', { 
                              trackId: track.id, 
                              currentPlayingId: playingId,
                              willPause: playingId === track.id,
                              event: e.type,
                              target: e.target.tagName
                            })
                            if (playingId === track.id) {
                              handlePause()
                            } else {
                              handlePlay(track)
                            }
                          }}
                          className="p-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md hover:shadow-lg transition-all"
                          title={playingId === track.id ? "Pause audio" : "Play audio"}
                          type="button"
                        >
                          {playingId === track.id ? <Pause size={18} /> : <Play size={18} />}
                        </button>
                        {!previewMode && (
                          <button
                            onClick={() => deleteAudio(track.id)}
                            className="p-3 bg-red-600 text-white rounded-lg hover:bg-red-700 shadow-md hover:shadow-lg transition-all"
                            title="Delete audio"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                    
                    {!previewMode && (
                      <div className="bg-white p-4 rounded-lg mt-4 border-2 border-blue-300 shadow-sm">
                        <div className="flex gap-3 items-start">
                          <div className="flex flex-col gap-1 flex-1">
                            <label className="text-xs text-slate-700 font-bold uppercase">Start Page</label>
                            <select
                              value={mapInputs[track.id]?.start || ''}
                              onChange={(e) => setMapInputs(prev => ({ ...prev, [track.id]: { ...prev[track.id], start: e.target.value } }))}
                              className="w-full px-3 py-2 bg-white border-2 border-slate-300 text-slate-800 rounded-lg text-sm font-bold focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                            >
                              <option value="">Select start...</option>
                              {pages.map(p => (
                                <option key={p.id} value={p.page_number}>Page {p.page_number}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex flex-col gap-1 flex-1">
                            <label className="text-xs text-slate-700 font-bold uppercase">End Page</label>
                            <select
                              value={mapInputs[track.id]?.end || ''}
                              onChange={(e) => setMapInputs(prev => ({ ...prev, [track.id]: { ...prev[track.id], end: e.target.value } }))}
                              className="w-full px-3 py-2 bg-white border-2 border-slate-300 text-slate-800 rounded-lg text-sm font-bold focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                            >
                              <option value="">Select end...</option>
                              {pages.map(p => (
                                <option key={p.id} value={p.page_number}>Page {p.page_number}</option>
                              ))}
                            </select>
                          </div>
                          <button
                            onClick={() => {
                              const vals = mapInputs[track.id] || {}
                              const s = parseInt(vals.start)
                              const e2 = parseInt(vals.end || vals.start)
                              if (!s || !e2) return notify({ type: 'error', message: 'Please select valid start and end pages' })
                              if (!pages.some(p => p.page_number === s) || !pages.some(p => p.page_number === e2)) return notify({ type: 'error', message: 'Selected page(s) do not exist' })
                              createMapping(track.id, s, e2)
                            }}
                            className="px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-md hover:shadow-lg transition-all mt-5"
                          >
                            Map
                          </button>
                        </div>
                        <div className="mt-3 text-sm text-slate-700">
                          <span className="font-bold">Current Mappings:</span> {mappings.filter(m => m.audio_track_id === track.id).map(m => 
                            <span key={m.id} style={{display:'inline-flex',alignItems:'center',marginRight:8}}>
                              {`${m.start_page}${m.end_page && m.end_page !== m.start_page ? `-${m.end_page}` : ''}`}
                              <button
                                style={{marginLeft:4,padding:'4px 8px',background:'#dc2626',color:'#fff',border:'none',borderRadius:6,cursor:'pointer',fontWeight:'bold'}}
                                title="Delete mapping"
                                onClick={async()=>{
                                  try {
                                    const res = await apiFetch(`/api/admin/audio/mapping/${m.id}`, { method: 'DELETE' });
                                    if(res.ok){
                                      setMappings(prev=>prev.filter(x=>x.id!==m.id));
                                      notify({type:'success',message:'Mapping deleted'});
                                    }else{
                                      notify({type:'error',message:'Failed to delete mapping'});
                                    }
                                  }catch(e){
                                    notify({type:'error',message:'Error deleting mapping'});
                                  }
                                }}
                              >✕</button>
                            </span>
                          )}
                          {mappings.filter(m => m.audio_track_id === track.id).length === 0 ? 'None' : ''}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Save Button */}
          <div className="flex gap-4 justify-end pt-4">
            <button
              onClick={handleClose}
              className="px-8 py-3 bg-white border-2 border-slate-300 text-slate-700 font-bold rounded-lg hover:border-blue-500 hover:shadow-lg transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Save size={20} /> Save Comic
            </button>
          </div>
        </div>
      </div>
    </div>
    )}

    <ConfirmModal
      visible={!!confirmDeletePageId}
      title="Delete Page"
      message="Delete this page?"
      onCancel={() => setConfirmDeletePageId(null)}
      onConfirm={doDeletePage}
    />
    <ConfirmModal
      visible={!!confirmDeleteAudioId}
      title="Delete Audio"
      message="Delete this audio track?"
      onCancel={() => setConfirmDeleteAudioId(null)}
      onConfirm={doDeleteAudio}
    />
    <ConfirmModal
      visible={confirmClose}
      title="Unsaved Changes"
      message="You have unsaved changes. Are you sure you want to close without saving?"
      onCancel={() => setConfirmClose(false)}
      onConfirm={() => {
        setConfirmClose(false)
        onClose()
      }}
    />
    </>
  )
}
