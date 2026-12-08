import React, { useState } from 'react'
import apiFetch from './api'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await apiFetch('/api/admin/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) })
      const json = await res.json()
      const token = json.token
      localStorage.setItem('admin_token', token)
      onLogin(token)
    } catch (e) {
      setError(e.message || 'Network error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex font-[Inter,sans-serif]">
      {/* Left side - Blueprint Blue with technical schematics */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden" style={{
        background: 'radial-gradient(ellipse at center, #1e3a5f 0%, #0f1f3d 50%, #070e1f 100%)'
      }}>
        {/* Technical schematic patterns - Resistors, Capacitors, Logic Gates */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.08]" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="resistor" x="0" y="0" width="120" height="120" patternUnits="userSpaceOnUse">
              {/* Resistor symbol */}
              <rect x="20" y="58" width="4" height="4" fill="white"/>
              <rect x="24" y="54" width="4" height="12" fill="white"/>
              <rect x="28" y="58" width="4" height="4" fill="white"/>
              <rect x="32" y="54" width="4" height="12" fill="white"/>
              <rect x="36" y="58" width="4" height="4" fill="white"/>
              <rect x="40" y="54" width="4" height="12" fill="white"/>
              <rect x="44" y="58" width="4" height="4" fill="white"/>
              <line x1="10" y1="60" x2="20" y2="60" stroke="white" strokeWidth="1"/>
              <line x1="48" y1="60" x2="58" y2="60" stroke="white" strokeWidth="1"/>
              {/* Capacitor symbol */}
              <line x1="70" y1="55" x2="70" y2="65" stroke="white" strokeWidth="2"/>
              <line x1="75" y1="55" x2="75" y2="65" stroke="white" strokeWidth="2"/>
              <line x1="60" y1="60" x2="70" y2="60" stroke="white" strokeWidth="1"/>
              <line x1="75" y1="60" x2="85" y2="60" stroke="white" strokeWidth="1"/>
            </pattern>
            
            <pattern id="logicGates" x="0" y="0" width="150" height="150" patternUnits="userSpaceOnUse">
              {/* AND gate */}
              <path d="M20,30 L20,50 L30,50 A10,10 0 0,0 30,30 Z" fill="none" stroke="white" strokeWidth="1.5"/>
              <line x1="10" y1="35" x2="20" y2="35" stroke="white" strokeWidth="1"/>
              <line x1="10" y1="45" x2="20" y2="45" stroke="white" strokeWidth="1"/>
              <line x1="40" y1="40" x2="50" y2="40" stroke="white" strokeWidth="1"/>
              {/* OR gate */}
              <path d="M70,80 Q75,80 80,85 Q85,90 85,95 Q85,100 80,105 Q75,110 70,110 Q73,95 70,80" fill="none" stroke="white" strokeWidth="1.5"/>
              <line x1="60" y1="85" x2="70" y2="85" stroke="white" strokeWidth="1"/>
              <line x1="60" y1="105" x2="70" y2="105" stroke="white" strokeWidth="1"/>
              <line x1="85" y1="95" x2="95" y2="95" stroke="white" strokeWidth="1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#resistor)"/>
          <rect width="100%" height="100%" fill="url(#logicGates)"/>
        </svg>

        {/* Connected dots and lines (electronic nodes - particles.js style) */}
        <svg className="absolute inset-0 w-full h-full opacity-20" xmlns="http://www.w3.org/2000/svg">
          {/* Nodes */}
          <circle cx="15%" cy="20%" r="3" fill="white"/>
          <circle cx="30%" cy="35%" r="3" fill="white"/>
          <circle cx="45%" cy="25%" r="3" fill="white"/>
          <circle cx="60%" cy="45%" r="3" fill="white"/>
          <circle cx="75%" cy="30%" r="3" fill="white"/>
          <circle cx="85%" cy="55%" r="3" fill="white"/>
          <circle cx="25%" cy="65%" r="3" fill="white"/>
          <circle cx="50%" cy="75%" r="3" fill="white"/>
          <circle cx="70%" cy="70%" r="3" fill="white"/>
          <circle cx="40%" cy="85%" r="3" fill="white"/>
          
          {/* Connection lines */}
          <line x1="15%" y1="20%" x2="30%" y2="35%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="30%" y1="35%" x2="45%" y2="25%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="45%" y1="25%" x2="60%" y2="45%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="60%" y1="45%" x2="75%" y2="30%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="75%" y1="30%" x2="85%" y2="55%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="30%" y1="35%" x2="25%" y2="65%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="60%" y1="45%" x2="50%" y2="75%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="50%" y1="75%" x2="70%" y2="70%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="25%" y1="65%" x2="40%" y2="85%" stroke="white" strokeWidth="1" opacity="0.5"/>
          <line x1="50%" y1="75%" x2="40%" y2="85%" stroke="white" strokeWidth="1" opacity="0.5"/>
        </svg>
        
        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center items-center w-full p-16 text-white">
          <div className="text-center">
            {/* Technical drawing style logo */}
            <div className="mb-12 flex justify-center relative">
              <svg width="280" height="280" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                {/* Corner brackets for technical hardware feel */}
                {/* Top-left corner */}
                <line x1="40" y1="40" x2="60" y2="40" stroke="white" strokeWidth="2.5"/>
                <line x1="40" y1="40" x2="40" y2="60" stroke="white" strokeWidth="2.5"/>
                {/* Top-right corner */}
                <line x1="140" y1="40" x2="160" y2="40" stroke="white" strokeWidth="2.5"/>
                <line x1="160" y1="40" x2="160" y2="60" stroke="white" strokeWidth="2.5"/>
                {/* Bottom-right corner */}
                <line x1="160" y1="140" x2="160" y2="160" stroke="white" strokeWidth="2.5"/>
                <line x1="140" y1="160" x2="160" y2="160" stroke="white" strokeWidth="2.5"/>
                {/* Bottom-left corner */}
                <line x1="40" y1="140" x2="40" y2="160" stroke="white" strokeWidth="2.5"/>
                <line x1="40" y1="160" x2="60" y2="160" stroke="white" strokeWidth="2.5"/>
                
                {/* Central chip icon - technical drawing style */}
                <rect x="70" y="70" width="60" height="60" fill="none" stroke="white" strokeWidth="2.5"/>
                <rect x="80" y="80" width="40" height="40" fill="none" stroke="white" strokeWidth="1.5"/>
                
                {/* Chip pins - left */}
                <line x1="60" y1="85" x2="70" y2="85" stroke="white" strokeWidth="2"/>
                <line x1="60" y1="100" x2="70" y2="100" stroke="white" strokeWidth="2"/>
                <line x1="60" y1="115" x2="70" y2="115" stroke="white" strokeWidth="2"/>
                
                {/* Chip pins - right */}
                <line x1="130" y1="85" x2="140" y2="85" stroke="white" strokeWidth="2"/>
                <line x1="130" y1="100" x2="140" y2="100" stroke="white" strokeWidth="2"/>
                <line x1="130" y1="115" x2="140" y2="115" stroke="white" strokeWidth="2"/>
                
                {/* Chip pins - top */}
                <line x1="85" y1="60" x2="85" y2="70" stroke="white" strokeWidth="2"/>
                <line x1="100" y1="60" x2="100" y2="70" stroke="white" strokeWidth="2"/>
                <line x1="115" y1="60" x2="115" y2="70" stroke="white" strokeWidth="2"/>
                
                {/* Chip pins - bottom */}
                <line x1="85" y1="130" x2="85" y2="140" stroke="white" strokeWidth="2"/>
                <line x1="100" y1="130" x2="100" y2="140" stroke="white" strokeWidth="2"/>
                <line x1="115" y1="130" x2="115" y2="140" stroke="white" strokeWidth="2"/>
                
                {/* Internal circuit details */}
                <circle cx="90" cy="90" r="3" fill="white"/>
                <circle cx="110" cy="90" r="3" fill="white"/>
                <circle cx="90" cy="110" r="3" fill="white"/>
                <circle cx="110" cy="110" r="3" fill="white"/>
                <line x1="90" y1="90" x2="110" y2="90" stroke="white" strokeWidth="1"/>
                <line x1="90" y1="110" x2="110" y2="110" stroke="white" strokeWidth="1"/>
                <line x1="90" y1="90" x2="90" y2="110" stroke="white" strokeWidth="1"/>
                <line x1="110" y1="90" x2="110" y2="110" stroke="white" strokeWidth="1"/>
                
                {/* Corner measurement marks */}
                <line x1="35" y1="40" x2="40" y2="40" stroke="white" strokeWidth="1"/>
                <line x1="35" y1="160" x2="40" y2="160" stroke="white" strokeWidth="1"/>
                <line x1="160" y1="35" x2="160" y2="40" stroke="white" strokeWidth="1"/>
                <line x1="40" y1="35" x2="40" y2="40" stroke="white" strokeWidth="1"/>
              </svg>
            </div>
            
            <h1 className="text-6xl font-extrabold mb-4 tracking-tight" style={{fontFamily: 'monospace', letterSpacing: '0.15em'}}>MR. CIRCUIT</h1>
            <h2 className="text-base font-light tracking-[0.05em] opacity-80" style={{fontFamily: 'monospace'}}>ADMIN CONTROL PANEL</h2>
            <div className="mt-6 flex items-center justify-center gap-2 opacity-60">
              <div className="w-2 h-2 bg-white rounded-full"></div>
              <div className="text-xs tracking-widest" style={{fontFamily: 'monospace'}}>SYSTEM v2.0</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right side - Light greyish-blue with glass effect login */}
      <div className="flex-1 flex items-center justify-center p-8" style={{backgroundColor: '#f0f4f8'}}>
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 shadow-lg mb-4">
              <svg width="32" height="32" viewBox="0 0 100 100">
                <polygon points="50,10 85,30 85,70 50,90 15,70 15,30" fill="none" stroke="white" strokeWidth="6"/>
              </svg>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-800">Mr. Circuit Admin</h1>
          </div>

          {/* Login Card with glass effect */}
          <div className="bg-white/80 backdrop-blur-[10px] rounded-2xl shadow-xl p-10 border border-white/50">
            <div className="mb-8">
              <h2 className="text-4xl font-extrabold text-[#4a5568] mb-2" style={{fontFamily: 'Inter, Poppins, Montserrat, sans-serif'}}>Welcome Back</h2>
              <p className="text-slate-500 font-medium">Sign in to your admin account</p>
            </div>
            
            {error && (
              <div className="mb-6 px-4 py-3 bg-red-50 rounded-xl shadow-sm text-red-700 text-sm font-semibold flex items-center gap-3">
                <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={submit} className="space-y-6">
              {/* Username Input */}
              <div>
                <label className="block text-sm font-bold text-[#4a5568] mb-2" htmlFor="username">
                  Username
                </label>
                <input
                  id="username"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full px-4 py-3.5 border-2 border-slate-300 rounded-lg focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/30 outline-none transition-all font-medium text-slate-800 placeholder:text-slate-400 bg-white"
                  style={{padding: '12px 16px'}}
                  placeholder="Enter your username"
                  autoComplete="username"
                  required
                />
              </div>

              {/* Password Input */}
              <div>
                <label className="block text-sm font-bold text-[#4a5568] mb-2" htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full pr-12 border-2 border-slate-300 rounded-lg focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/30 outline-none transition-all font-medium text-slate-800 placeholder:text-slate-400 bg-white"
                    style={{padding: '12px 16px', paddingRight: '48px'}}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(v => !v)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between">
                <label className="flex items-center text-slate-700 text-sm select-none cursor-pointer hover:text-slate-900 transition-colors">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="mr-2 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span className="font-semibold">Remember Me</span>
                </label>
                <a href="#" className="text-[#3b82f6] text-sm font-bold hover:text-blue-700 transition-colors">
                  Forgot Password?
                </a>
              </div>

              {/* Sign In Button */}
              <button
                type="submit"
                className="w-full py-4 px-6 font-bold text-base rounded-lg shadow-lg hover:shadow-xl transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                style={{backgroundColor: '#fbbf24', color: '#0f1f3d', hover: {backgroundColor: '#f59e0b'}}}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f59e0b'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#fbbf24'}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
