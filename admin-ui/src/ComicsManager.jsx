import React, { useEffect, useState, useRef } from 'react'
import { Plus, Edit, Trash2, Eye, Filter, BookOpen, Search, CheckSquare, Square, ChevronLeft, ChevronRight } from 'lucide-react'
import apiFetch from './api'
import { notify } from './NotificationHelper'
import { resolveAssetUrl } from './asset'
import { extractData, normalizeImageUrl } from './apiHelpers'
import ConfirmModal from './ConfirmModal'

export default function ComicsManager({ onEditComic }) {
  const [comics, setComics] = useState([])
  const [filter, setFilter] = useState('all')
  const [searchInput, setSearchInput] = useState('') // Immediate input value
  const [searchQuery, setSearchQuery] = useState('') // Debounced search value
  const [loading, setLoading] = useState(true)
  const [selectedComics, setSelectedComics] = useState([])
  const [currentPage, setCurrentPage] = useState(1)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [confirmBulkAction, setConfirmBulkAction] = useState(null)
  const itemsPerPage = 12

  // Debounce search input (400ms delay)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    fetchComics()
  }, [])

  async function fetchComics() {
    try {
      setLoading(true)
      const res = await apiFetch('/api/admin/comics', { method: 'GET' })
      const json = await res.json()
      const list = extractData(json) || []
      
      // Fetch all cover pages in parallel using Promise.all
      const coverPromises = list.map(async (comic) => {
        try {
          // If comic already has cover_url at metadata level, use it directly
          if (comic.cover_url) {
            comic._cover_image = comic.cover_url
            return comic
          }
          
          // Otherwise, fetch pages to find the cover page
          const pRes = await apiFetch(`/api/admin/pages?comic_id=${comic.id}`, { method: 'GET' })
          if (pRes.ok) {
            const pJson = await pRes.json()
            const pages = extractData(pJson) || []
            const coverPage = pages.find(p => p.is_cover || p.isCover)
            if (coverPage) {
              comic._cover_image = normalizeImageUrl(coverPage)
            } else {
              // Fallback: use first page if no cover marked
              comic._cover_image = pages[0] ? normalizeImageUrl(pages[0]) : null
            }
          } else {
            console.warn(`Failed to fetch pages for comic ${comic.id}: ${pRes.status}`)
            comic._cover_image = null
          }
        } catch (e) {
          console.warn(`Error fetching cover for comic ${comic.id}:`, e.message)
          comic._cover_image = null
        }
        return comic
      })
      
      // Wait for all cover fetches to complete in parallel
      await Promise.all(coverPromises)
      
      setComics(list)
      setLoading(false)
    } catch (e) {
      console.error('Failed to fetch comics', e)
      notify({ type: 'error', message: 'Failed to load comics' })
      setLoading(false)
    }
  }

  async function deleteComic(id) {
    setConfirmDeleteId(id)
  }

  async function doDeleteComic() {
    const id = confirmDeleteId
    console.log('doDeleteComic called with id:', id)
    setConfirmDeleteId(null)
    if (!id) {
      console.log('No id provided, aborting delete')
      return
    }
    try {
      console.log('Sending DELETE request to /api/admin/comics/' + id)
      const res = await apiFetch(`/api/admin/comics/${id}`, { method: 'DELETE' })
      console.log('DELETE response status:', res.status, res.ok)
      if (!res.ok) {
        const errorText = await res.text()
        console.error('DELETE failed with error:', errorText)
        throw new Error(errorText || 'Failed to delete comic')
      }
      notify({ type: 'success', message: 'Comic deleted successfully' })
      console.log('Comic deleted successfully, refreshing list')
      setSelectedComics([])
      fetchComics()
    } catch (e) {
      console.error('Delete comic failed', e)
      notify({ type: 'error', message: 'Failed to delete comic: ' + (e.message || e) })
    }
  }

  function toggleSelectComic(comicId) {
    setSelectedComics(prev => 
      prev.includes(comicId) 
        ? prev.filter(id => id !== comicId)
        : [...prev, comicId]
    )
  }

  function toggleSelectAll() {
    if (selectedComics.length === paginatedComics.length) {
      setSelectedComics([])
    } else {
      setSelectedComics(paginatedComics.map(c => c.id))
    }
  }

  async function handleBulkAction(action) {
    setConfirmBulkAction(action)
  }

  async function executeBulkAction() {
    const action = confirmBulkAction
    setConfirmBulkAction(null)
    
    if (!action || selectedComics.length === 0) return

    try {
      if (action === 'delete') {
        let successCount = 0
        let failCount = 0
        
        for (const comicId of selectedComics) {
          try {
            const res = await apiFetch(`/api/admin/comics/${comicId}`, { method: 'DELETE' })
            if (res.ok) successCount++
            else failCount++
          } catch (e) {
            failCount++
          }
        }
        
        notify({ 
          type: successCount > 0 ? 'success' : 'error', 
          message: `Deleted ${successCount} comic(s)${failCount > 0 ? `, ${failCount} failed` : ''}` 
        })
      } else if (action === 'publish' || action === 'draft') {
        let successCount = 0
        let failCount = 0
        
        for (const comicId of selectedComics) {
          try {
            const res = await apiFetch(`/api/admin/comics/${comicId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: action === 'publish' ? 'published' : 'draft' })
            })
            if (res.ok) successCount++
            else failCount++
          } catch (e) {
            failCount++
          }
        }
        
        notify({ 
          type: successCount > 0 ? 'success' : 'error', 
          message: `Updated ${successCount} comic(s) to ${action === 'publish' ? 'published' : 'draft'}${failCount > 0 ? `, ${failCount} failed` : ''}` 
        })
      }
      
      setSelectedComics([])
      fetchComics()
    } catch (e) {
      console.error('Bulk action failed', e)
      notify({ type: 'error', message: 'Bulk action failed: ' + (e.message || e) })
    }
  }

  // Filter by status and search query
  const filtered = comics.filter(c => {
    const matchesFilter = filter === 'all' || c.status === filter
    const matchesSearch = !searchQuery || c.title?.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesFilter && matchesSearch
  })

  // Pagination
  const totalPages = Math.ceil(filtered.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedComics = filtered.slice(startIndex, startIndex + itemsPerPage)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [filter, searchQuery])

  // DEV-only: log resolved image URLs once after comics are populated
  const _loggedComicsRef = useRef(false)
  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && comics.length && !_loggedComicsRef.current) {
      try {
        comics.forEach(comic => {
          let rawCandidate = comic._cover_image || normalizeImageUrl(comic)
          let raw = typeof rawCandidate === 'string' ? rawCandidate.trim() : (rawCandidate ? String(rawCandidate).trim() : '')
          if (raw && !raw.startsWith('/') && !raw.startsWith('http') && raw.includes('uploads/')) {
            const idx = raw.indexOf('uploads/')
            raw = '/' + raw.substring(idx)
          }
          const src = raw ? resolveAssetUrl(raw) : undefined
          console.debug('Resolved image URL:', src)
          if (!src) console.debug('-> resolved to undefined for comic id', comic.id)
        })
      } catch (e) { /* ignore logging errors */ }
      _loggedComicsRef.current = true
    }
  }, [comics])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 p-8">
      <div className="flex justify-between items-center mb-10">
        <h1 className="text-5xl font-extrabold text-slate-900">Comics Manager</h1>
        <button
          onClick={() => onEditComic(null)}
          className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
        >
          <Plus size={20} /> Create Comic
        </button>
      </div>

      {/* Search Bar */}
      <div className="mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Search comics by title..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white border-2 border-slate-300 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all shadow-sm font-medium"
          />
        </div>
      </div>

      {/* Filters and Bulk Actions */}
      <div className="flex justify-between items-center mb-8">
        <div className="flex gap-3">
          {['all', 'published', 'draft'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-5 py-2.5 rounded-lg capitalize font-bold transition-all ${
                filter === f 
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' 
                  : 'bg-white text-slate-700 border-2 border-slate-300 hover:border-blue-400 hover:shadow-md'
              }`}
            >
              {f} {!loading && `(${comics.filter(c => f === 'all' || c.status === f).length})`}
            </button>
          ))}
        </div>

        {selectedComics.length > 0 && (
          <div className="flex items-center gap-3">
            <span className="text-slate-700 text-sm font-bold">{selectedComics.length} selected</span>
            <button
              onClick={() => handleBulkAction('publish')}
              className="px-4 py-2 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 shadow-md hover:shadow-lg transition-all text-sm"
            >
              Publish
            </button>
            <button
              onClick={() => handleBulkAction('draft')}
              className="px-4 py-2 bg-yellow-600 text-white font-bold rounded-lg hover:bg-yellow-700 shadow-md hover:shadow-lg transition-all text-sm"
            >
              Draft
            </button>
            <button
              onClick={() => handleBulkAction('delete')}
              className="px-4 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 shadow-md hover:shadow-lg transition-all text-sm"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Select All Checkbox */}
      {!loading && paginatedComics.length > 0 && (
        <div className="mb-6 flex items-center gap-2">
          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-2 text-slate-700 hover:text-slate-900 transition-colors font-semibold"
          >
            {selectedComics.length === paginatedComics.length && paginatedComics.length > 0 ? (
              <CheckSquare size={20} className="text-blue-600" />
            ) : (
              <Square size={20} />
            )}
            <span className="text-sm">Select all on this page</span>
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white border-2 border-slate-300 rounded-xl overflow-hidden shadow-lg">
              <div className="w-full h-56 bg-slate-200 animate-pulse"></div>
              <div className="p-6 space-y-3">
                <div className="h-6 bg-slate-200 rounded-lg animate-pulse w-3/4"></div>
                <div className="h-4 bg-slate-200 rounded-lg animate-pulse w-1/2"></div>
                <div className="h-4 bg-slate-200 rounded-lg animate-pulse w-full"></div>
                <div className="flex justify-between items-center pt-2">
                  <div className="h-6 w-20 bg-slate-200 rounded-full animate-pulse"></div>
                  <div className="flex gap-2">
                    <div className="h-9 w-9 bg-slate-200 rounded-lg animate-pulse"></div>
                    <div className="h-9 w-9 bg-slate-200 rounded-lg animate-pulse"></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Comics Grid */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {paginatedComics.map(comic => {
          // derive candidate and validate at render time (do not mutate data)
          const candidate = comic._cover_image || normalizeImageUrl(comic)
          let raw = typeof candidate === 'string' ? candidate.trim() : (candidate ? String(candidate).trim() : '')
          if (raw && !raw.startsWith('/') && !raw.startsWith('http')) {
            if (raw.includes('uploads/')) {
              const idx = raw.indexOf('uploads/')
              raw = '/' + raw.substring(idx)
            } else if (/[.][a-zA-Z0-9]{2,5}$/.test(raw)) {
              // looks like a bare filename; assume it's stored directly under /uploads
              raw = '/uploads/' + raw
            }
          }
          const src = raw ? resolveAssetUrl(raw) : undefined
          const isSelected = selectedComics.includes(comic.id)
          
          return (
            <div 
              key={comic.id} 
              className={`bg-white border-2 ${isSelected ? 'border-blue-500 ring-2 ring-blue-200' : 'border-slate-300'} rounded-xl overflow-hidden shadow-lg hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 relative`}
            >
              {/* Selection Checkbox */}
              <div className="absolute top-3 left-3 z-10">
                <button
                  onClick={() => toggleSelectComic(comic.id)}
                  className="bg-white/95 p-2 rounded-lg hover:bg-white shadow-md transition-all border border-slate-200"
                >
                  {isSelected ? (
                    <CheckSquare size={20} className="text-blue-600" />
                  ) : (
                    <Square size={20} className="text-slate-400" />
                  )}
                </button>
              </div>

              { src ? (
                <img 
                  src={src} 
                  alt={comic.title || 'Comic cover'} 
                  className="w-full h-56 object-cover"
                  onError={(e) => {
                    // Hide broken image and show fallback
                    e.target.style.display = 'none'
                    const fallback = e.target.nextElementSibling
                    if (fallback) fallback.style.display = 'flex'
                  }}
                />
              ) : null}
              
              {/* Fallback placeholder (shown on error or no src) */}
              <div 
                className="w-full h-56 bg-slate-200 flex items-center justify-center text-slate-400 font-semibold"
                style={{ display: src ? 'none' : 'flex' }}
              >
                No cover
              </div>

              <div className="p-6">
                <h3 className="text-xl font-extrabold text-slate-900 mb-2">{comic.title}</h3>
                {comic.issue_number && (
                  <p className="text-slate-600 text-sm mb-2 font-semibold">Issue #{comic.issue_number}</p>
                )}
                <p className="text-slate-600 text-sm mb-4 line-clamp-2 leading-relaxed">{comic.description}</p>
                
                <div className="flex items-center justify-between">
                  <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                    comic.status === 'published' 
                      ? 'bg-green-100 text-green-700 border border-green-300' 
                      : 'bg-yellow-100 text-yellow-700 border border-yellow-300'
                  }`}>
                    {comic.status}
                  </span>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => onEditComic(comic)}
                      className="p-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md hover:shadow-lg transition-all"
                      title="Edit comic"
                    >
                      <Edit size={16} />
                    </button>
                    <button
                      onClick={() => deleteComic(comic.id)}
                      className="p-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 shadow-md hover:shadow-lg transition-all"
                      title="Delete comic"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
        </div>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="mt-10 flex justify-center items-center gap-4">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className={`p-3 rounded-lg shadow-md transition-all ${
              currentPage === 1 
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                : 'bg-white border-2 border-slate-300 text-slate-700 hover:border-blue-500 hover:shadow-lg'
            }`}
          >
            <ChevronLeft size={20} />
          </button>
          
          <div className="flex items-center gap-2">
            {[...Array(totalPages)].map((_, i) => {
              const page = i + 1
              // Show first, last, current, and adjacent pages
              if (page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1) {
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-11 h-11 rounded-lg font-bold shadow-md transition-all ${
                      currentPage === page
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg'
                        : 'bg-white border-2 border-slate-300 text-slate-700 hover:border-blue-500 hover:shadow-lg'
                    }`}
                  >
                    {page}
                  </button>
                )
              } else if (page === currentPage - 2 || page === currentPage + 2) {
                return <span key={page} className="text-slate-400 font-bold">...</span>
              }
              return null
            })}
          </div>

          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className={`p-3 rounded-lg shadow-md transition-all ${
              currentPage === totalPages 
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                : 'bg-white border-2 border-slate-300 text-slate-700 hover:border-blue-500 hover:shadow-lg'
            }`}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}

      {/* Results Info */}
      {!loading && (
        <div className="mt-6 text-center text-slate-600 text-sm font-semibold">
          Showing {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filtered.length)} of {filtered.length} comics
        </div>
      )}

      <ConfirmModal
        visible={!!confirmDeleteId}
        title="Delete Comic"
        message="Delete this comic? This action cannot be undone."
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={doDeleteComic}
      />

      <ConfirmModal
        visible={!!confirmBulkAction}
        title={`Bulk ${confirmBulkAction === 'delete' ? 'Delete' : confirmBulkAction === 'publish' ? 'Publish' : 'Draft'} Comics`}
        message={`Are you sure you want to ${confirmBulkAction} ${selectedComics.length} selected comic(s)? ${confirmBulkAction === 'delete' ? 'This action cannot be undone.' : ''}`}
        onCancel={() => setConfirmBulkAction(null)}
        onConfirm={executeBulkAction}
      />

      {!loading && filtered.length === 0 && (
        <div className="text-center py-24 text-slate-500">
          <BookOpen size={80} className="mx-auto mb-6 opacity-20" />
          <p className="text-2xl font-bold mb-2">No comics found</p>
          <p className="text-base mt-2">{searchQuery ? 'Try a different search term' : 'Create your first comic to get started'}</p>
        </div>
      )}
    </div>
  )
}
