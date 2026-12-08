import React, { useEffect, useState } from 'react'
import apiFetch from './api'

// API base provided by ./api

export default function LiveComics() {
  const [comics, setComics] = useState([])

  useEffect(() => {
    let mounted = true

    async function fetchComics() {
      try {
        const res = await apiFetch('/api/admin/comics', { method: 'GET' })
        if (!res.ok) return
        const json = await res.json()
        if (mounted) setComics(json.data || [])
      } catch (e) {
        console.error('Failed to fetch comics', e)
      }
    }

    fetchComics()

    return () => {
      mounted = false
    }
  }, [])

  return (
    <div>
      <h2 className="text-2xl font-bold text-white mb-4">Live Comics</h2>
      <div className="grid gap-2">
        {comics.map(c => (
          <div key={c.id} className="p-4 bg-gray-800 border border-gray-700 rounded-lg hover:shadow-[0_0_10px_rgba(6,182,212,0.12)]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-lg font-semibold text-white">{c.title}</div>
                <div className="text-sm text-gray-300">{c.slug}</div>
              </div>
              <div className="text-sm uppercase tracking-wider text-gray-200 bg-gray-700 px-3 py-1 rounded-full">{c.status}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
