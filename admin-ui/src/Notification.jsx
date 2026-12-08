import React, { useState, useEffect } from 'react'
import { subscribe } from './NotificationHelper'

export default function NotificationCenter() {
  const [note, setNote] = useState(null)

  useEffect(() => {
    const unsub = subscribe(n => {
      setNote(n)
      if (n) setTimeout(() => setNote(null), 4500)
    })
    return unsub
  }, [])

  if (!note) return null

  const bg = note.type === 'error' ? 'bg-red-600' : (note.type === 'success' ? 'bg-green-400 text-black' : 'bg-gray-700')

  return (
    <div className={`fixed top-4 right-4 z-50 p-3 rounded shadow ${bg}`}>
      <div className="text-sm">{note.message}</div>
    </div>
  )
}
