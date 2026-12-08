import React from 'react'
import { Loader } from 'lucide-react'

/**
 * Standardized Loading Spinner Component
 * Shows a centered loading spinner with optional message
 */
export function LoadingSpinner({ message = 'Loading...', size = 'md' }) {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-12 h-12'
  }
  
  return (
    <div className="flex items-center justify-center py-12">
      <Loader className={`${sizeClasses[size]} text-cyan-400 animate-spin`} />
      {message && <span className="ml-3 text-gray-400">{message}</span>}
    </div>
  )
}

/**
 * Empty State Component
 * Shows when no data is available
 */
export function EmptyState({ message = 'No data found', icon = null }) {
  return (
    <div className="text-center py-12 text-gray-400">
      {icon && <div className="mb-3 flex justify-center">{icon}</div>}
      <p>{message}</p>
    </div>
  )
}

/**
 * Error State Component
 * Shows error messages with retry option
 */
export function ErrorState({ message = 'Something went wrong', onRetry = null }) {
  return (
    <div className="text-center py-12">
      <p className="text-red-400 mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-400"
        >
          Try Again
        </button>
      )}
    </div>
  )
}
