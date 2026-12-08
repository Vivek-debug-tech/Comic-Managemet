import React, { useEffect } from 'react'

export default function ConfirmModal({ visible, title, message, onConfirm, onCancel }) {
  // Handle Escape key
  useEffect(() => {
    if (!visible) return
    
    function handleEscape(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        if (onCancel) onCancel()
      }
    }
    
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [visible, onCancel])
  
  if (!visible) return null
  
  const handleConfirm = () => {
    console.log('ConfirmModal: Confirm clicked')
    if (onConfirm) onConfirm()
  }
  
  const handleCancel = () => {
    console.log('ConfirmModal: Cancel clicked')
    if (onCancel) onCancel()
  }
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={handleCancel}></div>
      <div className="relative bg-gray-900 border border-gray-700 rounded-lg p-6 max-w-lg w-full mx-auto">
        <h3 className="text-lg font-bold text-white mb-2">{title || 'Confirm'}</h3>
        <div className="text-gray-300 mb-6">{message}</div>
        <div className="flex gap-3 justify-end">
          <button 
            onClick={handleCancel} 
            className="px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 min-h-[44px]"
          >
            Cancel
          </button>
          <button 
            onClick={handleConfirm} 
            className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-400 focus:outline-none focus:ring-2 focus:ring-red-500 min-h-[44px]"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  )
}
