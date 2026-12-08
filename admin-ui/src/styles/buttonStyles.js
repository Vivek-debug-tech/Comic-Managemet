/**
 * Standardized Button Styles for Admin UI
 * 
 * Use these classes for consistent button styling across the application
 */

export const buttonStyles = {
  // Base styles for all buttons
  base: 'inline-flex items-center justify-center gap-2 font-semibold rounded transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed',
  
  // Size variants
  sizes: {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-6 py-3 text-lg min-h-[48px]', // Better for touch
  },
  
  // Color variants
  variants: {
    primary: 'bg-cyan-500 text-black hover:bg-cyan-400 focus:ring-cyan-500',
    secondary: 'bg-gray-700 text-white hover:bg-gray-600 focus:ring-gray-500',
    danger: 'bg-red-500 text-white hover:bg-red-400 focus:ring-red-500',
    success: 'bg-green-500 text-white hover:bg-green-400 focus:ring-green-500',
    purple: 'bg-purple-500 text-white hover:bg-purple-400 focus:ring-purple-500',
    blue: 'bg-blue-500 text-white hover:bg-blue-400 focus:ring-blue-500',
  }
}

/**
 * Helper function to combine button classes
 * 
 * @param {string} variant - Button variant (primary, secondary, danger, etc.)
 * @param {string} size - Button size (sm, md, lg)
 * @param {string} className - Additional custom classes
 * @returns {string} Combined class string
 * 
 * Example:
 * <button className={getButtonClass('primary', 'lg')}>Save</button>
 */
export function getButtonClass(variant = 'primary', size = 'md', className = '') {
  return `${buttonStyles.base} ${buttonStyles.variants[variant]} ${buttonStyles.sizes[size]} ${className}`
}

/**
 * Mobile-first responsive utilities
 */
export const responsiveUtils = {
  // Table containers - horizontal scroll on mobile
  tableContainer: 'overflow-x-auto',
  
  // Grid systems - responsive columns
  gridCols: {
    1: 'grid grid-cols-1',
    2: 'grid grid-cols-1 md:grid-cols-2',
    3: 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
    6: 'grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6',
  },
  
  // Touch-friendly minimum sizes
  touchTarget: 'min-h-[44px] min-w-[44px]', // 44px minimum for accessibility
}
