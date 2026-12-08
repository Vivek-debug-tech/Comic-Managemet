import React, { useState, useEffect } from 'react'
import { LayoutDashboard, BookOpen, Users, Key, FileText } from 'lucide-react'
import Login from './Login'
import Dashboard from './Dashboard'
import ComicsManager from './ComicsManager'
import ComicEditor from './ComicEditor'
import CodesManager from './CodesManager'
import AccessLogs from './AccessLogs'
import NotificationCenter from './Notification.jsx'

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [editingComic, setEditingComic] = useState(null)
  const [showEditor, setShowEditor] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('admin_token')
    if (token) setIsLoggedIn(true)

    // Listen for unauthorized events from API layer
    function handleUnauthorized() {
      setIsLoggedIn(false)
    }

    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  function handleLogin() {
    setIsLoggedIn(true)
  }

  function handleLogout() {
    localStorage.removeItem('admin_token')
    setIsLoggedIn(false)
  }

  function handleEditComic(comic) {
    setEditingComic(comic)
    setShowEditor(true)
  }

  function handleCloseEditor() {
    setShowEditor(false)
    setEditingComic(null)
  }

  function handleSaveComic(savedComic) {
    // keep editor open and load the saved comic so admin can upload pages/audio
    setEditingComic(savedComic || null)
    setShowEditor(true)
    // switch to comics tab to reflect saved list
    setActiveTab('comics')
  }

  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} />
  }

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'comics', label: 'Comics', icon: BookOpen },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'codes', label: 'Access Codes', icon: Key },
    { id: 'logs', label: 'Access Logs', icon: FileText }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200">
      {/* Navigation */}
      <nav className="bg-white border-b-4 border-slate-300 shadow-lg sticky top-0 z-40">
        <div className="px-8 py-5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center shadow-md">
              <span className="text-white font-extrabold text-xl">M</span>
            </div>
            <h1 className="text-3xl font-extrabold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Mr. Circuit Admin</h1>
          </div>
          <button
            onClick={handleLogout}
            className="px-6 py-2.5 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
          >
            Logout
          </button>
        </div>

        {/* Tabs */}
        <div className="px-8 flex gap-2 bg-gradient-to-r from-slate-100 to-slate-200 border-t-2 border-slate-300">
          {tabs.map(tab => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-6 py-4 flex items-center gap-2 transition-all font-bold border-b-4 ${
                  activeTab === tab.id
                    ? 'bg-white border-blue-600 text-blue-600 shadow-md'
                    : 'border-transparent text-slate-600 hover:text-blue-600 hover:bg-white/50'
                }`}
              >
                <Icon size={20} />
                {tab.label}
              </button>
            )
          })}
        </div>
      </nav>
      
      {/* Main Content */}
      <div className="relative">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'comics' && <ComicsManager onEditComic={handleEditComic} />}
        {activeTab === 'customers' && <CodesManager showCustomersOnly={true} />}
        {activeTab === 'codes' && <CodesManager showCodesOnly={true} />}
        {activeTab === 'logs' && <AccessLogs />}
      </div>

      <NotificationCenter />

      {/* Comic Editor Modal */}
      {showEditor && (
        <ComicEditor
          comic={editingComic}
          onClose={handleCloseEditor}
          onSave={handleSaveComic}
        />
      )}
    </div>
  )
}
