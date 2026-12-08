import React from 'react'
import { Loader } from 'lucide-react'

/**
 * Standardized Button Component
 * 
 * Variants:
 * - primary: Main action buttons (cyan)
 * - secondary: Secondary actions (gray)
 * - danger: Destructive actions (red)
 * - success: Positive actions (green)
 * 
 * Sizes:
 * - sm: Small button
 * - md: Medium button (default)
 * - lg: Large button (better for touch)
 */
export default function Button({ 
  children, 
  variant = 'primary', 
  size = 'md',
  loading = false,
  disabled = false,
  icon = null,
  onClick,
  type = 'button',
  className = '',
  ...props 
}) {
  const baseClasses = 'inline-flex items-center justify-center gap-2 font-semibold rounded transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed'
  
  const variantClasses = {
    primary: 'bg-cyan-500 text-black hover:bg-cyan-400 focus:ring-cyan-500',
    secondary: 'bg-gray-700 text-white hover:bg-gray-600 focus:ring-gray-500',
    danger: 'bg-red-500 text-white hover:bg-red-400 focus:ring-red-500',
    success: 'bg-green-500 text-white hover:bg-green-400 focus:ring-green-500',
    purple: 'bg-purple-500 text-white hover:bg-purple-400 focus:ring-purple-500',
    blue: 'bg-blue-500 text-white hover:bg-blue-400 focus:ring-blue-500'
  }
  
  const sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg min-h-[48px]' // Better for touch
  }
  
  const classes = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`
  
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={classes}
      {...props}
    >
      {loading && <Loader size={size === 'sm' ? 14 : size === 'lg' ? 20 : 16} className="animate-spin" />}
      {!loading && icon}
      {children}
    </button>
  )
}
