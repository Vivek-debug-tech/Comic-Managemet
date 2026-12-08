import React, { useEffect, useState } from 'react'
import { Filter, Download, RefreshCw, Loader, ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import apiFetch from './api'
import { notify } from './NotificationHelper'

export default function AccessLogs() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [codeInput, setCodeInput] = useState('') // Immediate input value
  const [filter, setFilter] = useState({ 
    result: 'all', 
    code: '',
    startDate: '',
    endDate: ''
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [autoRefresh, setAutoRefresh] = useState(false)

  const itemsPerPage = 50

  // Debounce code filter input (400ms delay)
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter(prev => ({ ...prev, code: codeInput }))
    }, 400)
    return () => clearTimeout(timer)
  }, [codeInput])

  useEffect(() => {
    fetchLogs()
  }, [])

  // Auto-refresh only when enabled
  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(fetchLogs, 60000) // 60 seconds
    return () => clearInterval(interval)
  }, [autoRefresh])

  async function fetchLogs() {
    try {
      setLoading(true)
      const res = await apiFetch('/api/admin/logs', { method: 'GET' })
      const data = await res.json()
      setLogs(data.data || [])
    } catch (e) {
      console.error('Failed to fetch logs', e)
      notify({ type: 'error', message: 'Failed to load access logs' })
    } finally {
      setLoading(false)
    }
  }

  function handleManualRefresh() {
    fetchLogs()
    notify({ type: 'success', message: 'Logs refreshed' })
  }

  function exportCSV() {
    const logsToExport = filtered.length > 0 ? filtered : logs
    
    if (logsToExport.length === 0) {
      notify({ type: 'error', message: 'No logs to export' })
      return
    }

    const csv = [
      'Timestamp,Code,Result,IP,Page Requested,Comic ID',
      ...logsToExport.map(l => 
        `${new Date(l.created_at).toISOString()},${l.code},${l.result},${l.ip_address || 'N/A'},${l.page_requested || 'N/A'},${l.comic_id || 'N/A'}`
      )
    ].join('\n')
    
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `access-logs-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    
    notify({ type: 'success', message: `Exported ${logsToExport.length} logs` })
  }

  // Filter logs
  const filtered = logs.filter(log => {
    // Result filter
    if (filter.result !== 'all' && log.result !== filter.result) return false
    
    // Code filter
    if (filter.code && !log.code.toLowerCase().includes(filter.code.toLowerCase())) return false
    
    // Date range filter
    if (filter.startDate || filter.endDate) {
      const logDate = new Date(log.created_at)
      if (filter.startDate && logDate < new Date(filter.startDate)) return false
      if (filter.endDate) {
        const endDate = new Date(filter.endDate)
        endDate.setHours(23, 59, 59, 999) // Include entire end date
        if (logDate > endDate) return false
      }
    }
    
    return true
  })

  // Pagination
  const totalPages = Math.ceil(filtered.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentLogs = filtered.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [filter.result, filter.code, filter.startDate, filter.endDate])

  const resultColors = {
    success: 'bg-green-100 text-green-700 border-green-300',
    invalid: 'bg-red-100 text-red-700 border-red-300',
    blocked: 'bg-orange-100 text-orange-700 border-orange-300',
    expired: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    unassigned: 'bg-purple-100 text-purple-700 border-purple-300',
    wrong_comic: 'bg-pink-100 text-pink-700 border-pink-300'
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 p-8">
      <div className="bg-white border-2 border-slate-300 rounded-xl p-8 shadow-lg">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-extrabold text-slate-900">Access Logs ({filtered.length})</h1>
        <div className="flex gap-3 items-center">
          {/* Auto-refresh toggle */}
          <label className="flex items-center gap-2 text-slate-700 text-sm font-medium cursor-pointer hover:text-slate-900">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="w-4 h-4 accent-blue-600 cursor-pointer"
            />
            Auto-refresh (60s)
          </label>
          
          {/* Manual refresh button */}
          <button
            onClick={handleManualRefresh}
            disabled={loading}
            className="px-5 py-2.5 bg-white border-2 border-slate-300 hover:border-blue-500 text-slate-700 font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          
          <button
            onClick={exportCSV}
            className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Download size={18} /> Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-50 border-2 border-slate-300 rounded-xl p-6 mb-6 shadow-sm">
        <div className="flex gap-4 items-end flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Search Code</label>
            <input
              type="text"
              placeholder="Filter by code..."
              value={codeInput}
              onChange={e => setCodeInput(e.target.value)}
              className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
            />
          </div>
          
          <div className="min-w-[150px]">
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Result</label>
            <select
              value={filter.result}
              onChange={e => setFilter({...filter, result: e.target.value})}
              className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-bold cursor-pointer shadow-sm"
            >
              <option value="all">All Results</option>
              <option value="success">Success</option>
              <option value="invalid">Invalid</option>
              <option value="blocked">Blocked</option>
              <option value="expired">Expired</option>
              <option value="unassigned">Unassigned</option>
              <option value="wrong_comic">Wrong Comic</option>
            </select>
          </div>
          
          <div className="min-w-[180px]">
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Start Date</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="date"
                value={filter.startDate}
                onChange={e => setFilter({...filter, startDate: e.target.value})}
                className="w-full pl-11 pr-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
              />
            </div>
          </div>
          
          <div className="min-w-[180px]">
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">End Date</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="date"
                value={filter.endDate}
                onChange={e => setFilter({...filter, endDate: e.target.value})}
                className="w-full pl-11 pr-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
              />
            </div>
          </div>
          
          {(filter.code || filter.result !== 'all' || filter.startDate || filter.endDate) && (
            <button
              onClick={() => setFilter({ result: 'all', code: '', startDate: '', endDate: '' })}
              className="px-5 py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white border-2 border-slate-300 rounded-xl overflow-hidden shadow-md">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader className="w-12 h-12 text-blue-600 animate-spin" />
            <span className="ml-4 text-slate-700 text-lg font-bold">Loading access logs...</span>
          </div>
        ) : currentLogs.length === 0 ? (
          <div className="text-center py-20 text-slate-500">
            <p className="text-xl font-bold">{filter.code || filter.result !== 'all' || filter.startDate || filter.endDate
              ? 'No logs found matching your filters.'
              : 'No access logs found.'}</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gradient-to-r from-slate-100 to-slate-200">
                  <tr>
                    <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Timestamp</th>
                    <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Code</th>
                    <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Result</th>
                    <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">IP Address</th>
                    <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Page Requested</th>
                    <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Comic ID</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {currentLogs.map(log => (
                    <tr key={log.id} className="border-t-2 border-slate-200 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-slate-700 font-medium">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <code className="bg-slate-200 border border-slate-300 px-3 py-1.5 rounded-lg text-blue-700 font-mono font-bold">
                          {log.code}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border ${resultColors[log.result] || 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                          {log.result}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700 font-medium">{log.ip_address || 'N/A'}</td>
                      <td className="px-4 py-3 text-slate-700 font-medium">{log.page_requested || 'N/A'}</td>
                      <td className="px-4 py-3 text-slate-700 font-medium">{log.comic_id || 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between p-6 border-t-2 border-slate-200 bg-slate-50">
                <div className="text-sm text-slate-700 font-bold">
                  Showing {startIndex + 1}-{Math.min(endIndex, filtered.length)} of {filtered.length} logs
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={`p-2 rounded-lg border-2 transition-all shadow-md ${currentPage === 1 ? 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed' : 'bg-white border-slate-300 text-slate-800 hover:border-blue-500 hover:shadow-lg'}`}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  
                  <div className="flex gap-2">
                    {(() => {
                      const pages = []
                      if (totalPages <= 7) {
                        for (let i = 1; i <= totalPages; i++) pages.push(i)
                      } else {
                        if (currentPage <= 3) {
                          pages.push(1, 2, 3, 4, '...', totalPages)
                        } else if (currentPage >= totalPages - 2) {
                          pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages)
                        } else {
                          pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages)
                        }
                      }
                      return pages.map((page, idx) => 
                        page === '...' ? (
                          <span key={`ellipsis-${idx}`} className="px-3 py-2 text-slate-400 font-bold">...</span>
                        ) : (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`px-4 py-2 rounded-lg border-2 font-bold shadow-md transition-all ${page === currentPage ? 'bg-gradient-to-r from-blue-600 to-indigo-600 border-blue-700 text-white shadow-lg' : 'bg-white border-slate-300 text-slate-800 hover:border-blue-500 hover:shadow-lg'}`}
                          >
                            {page}
                          </button>
                        )
                      )
                    })()}
                  </div>
                  
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className={`p-2 rounded-lg border-2 transition-all shadow-md ${currentPage === totalPages ? 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed' : 'bg-white border-slate-300 text-slate-800 hover:border-blue-500 hover:shadow-lg'}`}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {!loading && filtered.length > 0 && totalPages <= 1 && (
        <div className="mt-6 text-slate-600 text-sm font-medium">
          Showing {filtered.length} of {logs.length} total logs
        </div>
      )}
      </div>
    </div>
  )
}
