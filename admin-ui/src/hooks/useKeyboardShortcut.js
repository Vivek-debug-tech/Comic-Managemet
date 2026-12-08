import React, { useEffect } from 'react'

/**
 * Hook to add keyboard shortcuts to a component
 * 
 * Usage:
 * useKeyboardShortcut('s', handleSave, true) // Ctrl+S
 * useKeyboardShortcut('Escape', handleClose)
 */
export function useKeyboardShortcut(key, callback, ctrlKey = false, deps = []) {
  useEffect(() => {
    function handleKeyDown(e) {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey
      
      if (ctrlKey && !isCtrlOrCmd) return
      if (!ctrlKey && isCtrlOrCmd) return
      
      if (e.key.toLowerCase() === key.toLowerCase()) {
        e.preventDefault()
        callback()
      }
    }
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [key, callback, ctrlKey, ...deps])
}

/**
 * Hook to close modal on Escape key
 */
export function useEscapeKey(callback, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    
    function handleEscape(e) {
      if (e.key === 'Escape') {
        e.preventDefault()
        callback()
      }
    }
    
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [callback, enabled])
}
