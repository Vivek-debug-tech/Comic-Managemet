import React, { useEffect, useState } from 'react'
import { Plus, Key, UserPlus, Download, Upload, RefreshCw, Search, ChevronLeft, ChevronRight, Loader, CheckSquare, Square } from 'lucide-react'
import apiFetch from './api'
import { notify } from './NotificationHelper'
import ConfirmModal from './ConfirmModal'

export default function CodesManager({ showCustomersOnly = false, showCodesOnly = false }) {
  const [customers, setCustomers] = useState([])
  const [codes, setCodes] = useState([])
  const [comics, setComics] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('') // Immediate input value
  const [searchQuery, setSearchQuery] = useState('') // Debounced search value
  const [statusFilter, setStatusFilter] = useState('all') // all, active, inactive
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedCodes, setSelectedCodes] = useState([])
  const [showAddCustomer, setShowAddCustomer] = useState(false)
  const [showGenerateCodes, setShowGenerateCodes] = useState(false)
  const [showBulkGenerate, setShowBulkGenerate] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '' })
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(null)
  const [confirmBulkGenerate, setConfirmBulkGenerate] = useState(null)

  const itemsPerPage = 20

  // Debounce search input (400ms delay)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    fetchData()
  }, [])

  async function fetchData() {
    try {
      setLoading(true)
      const [customersRes, codesRes, comicsRes] = await Promise.all([
        apiFetch('/api/admin/customers', { method: 'GET' }),
        apiFetch('/api/admin/codes', { method: 'GET' }),
        apiFetch('/api/admin/comics', { method: 'GET' })
      ])

      const customersData = await customersRes.json()
      const codesData = await codesRes.json()
      const comicsData = await comicsRes.json()

      setCustomers(customersData.data || [])
      setCodes(codesData.data || [])
      setComics(comicsData.data || [])
    } catch (e) {
      console.error('Failed to fetch data', e)
      notify({ type: 'error', message: 'Failed to load data. Please refresh the page.' })
    } finally {
      setLoading(false)
    }
  }

  async function toggleCodeStatus(codeId, currentStatus) {
    try {
      const res = await apiFetch(`/api/admin/codes/${codeId}`, { 
        method: 'PATCH', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ active: !currentStatus }) 
      })
      if (res.ok) {
        notify({ type: 'success', message: `Code ${currentStatus ? 'revoked' : 'activated'} successfully` })
        fetchData()
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to update code (${res.status})` })
      }
    } catch (e) {
      notify({ type: 'error', message: 'Network error: Unable to update code' })
    }
  }

  function handleEditCustomer(customer) {
    setEditingCustomer(customer)
    setEditForm({ name: customer.name || '', email: customer.email || '', phone: customer.phone || '' })
  }

  async function handleSaveEdit() {
    if (!editingCustomer) return
    try {
      const res = await apiFetch(`/api/admin/customers/${editingCustomer.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      })
      if (res.ok) {
        notify({ type: 'success', message: 'Customer updated successfully' })
        setEditingCustomer(null)
        setEditForm({ name: '', email: '', phone: '' })
        fetchData()
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to update customer (${res.status})` })
      }
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Network error: Unable to update customer' })
    }
  }

  function handleDeleteCustomer(customer) {
    setConfirmDeleteCustomer(customer)
  }

  async function doDeleteCustomer() {
    if (!confirmDeleteCustomer) return
    try {
      const res = await apiFetch(`/api/admin/customers/${confirmDeleteCustomer.id}`, { method: 'DELETE' })
      if (res.ok) {
        notify({ type: 'success', message: 'Customer deleted successfully' })
        setConfirmDeleteCustomer(null)
        fetchData()
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to delete customer (${res.status})` })
        setConfirmDeleteCustomer(null)
      }
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Network error: Unable to delete customer' })
      setConfirmDeleteCustomer(null)
    }
  }

  // Toggle individual code selection
  function toggleSelectCode(codeId) {
    setSelectedCodes(prev => 
      prev.includes(codeId) ? prev.filter(id => id !== codeId) : [...prev, codeId]
    )
  }

  // Toggle all codes on current page
  function toggleSelectAll() {
    const currentCodeIds = currentCodes.map(c => c.id)
    if (currentCodeIds.every(id => selectedCodes.includes(id))) {
      setSelectedCodes(prev => prev.filter(id => !currentCodeIds.includes(id)))
    } else {
      setSelectedCodes(prev => [...new Set([...prev, ...currentCodeIds])])
    }
  }

  // Export selected codes to CSV
  function exportSelectedCodes() {
    const codesToExport = selectedCodes.length > 0 
      ? codes.filter(c => selectedCodes.includes(c.id))
      : codes

    if (codesToExport.length === 0) {
      notify({ type: 'error', message: 'No codes to export' })
      return
    }

    const csv = [
      'Code,Status,Type,Label,Assigned User,Created',
      ...codesToExport.map(c => 
        `${c.code},${c.active ? 'Active' : 'Inactive'},${c.type || 'individual'},${c.label || ''},${c.assigned_user || ''},${new Date(c.created_at).toLocaleDateString()}`
      )
    ].join('\n')
    
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `access-codes-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    
    notify({ type: 'success', message: `Exported ${codesToExport.length} codes` })
    setSelectedCodes([])
  }

  // Filter and paginate codes
  const filteredCodes = codes.filter(code => {
    // Status filter
    if (statusFilter === 'active' && !code.active) return false
    if (statusFilter === 'inactive' && code.active) return false
    
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      const codeStr = (code.code || '').toLowerCase()
      const label = (code.label || '').toLowerCase()
      const type = (code.type || '').toLowerCase()
      return codeStr.includes(query) || label.includes(query) || type.includes(query)
    }
    
    return true
  })

  // Pagination
  const totalPages = Math.ceil(filteredCodes.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentCodes = filteredCodes.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter])

  function exportCSV() {
    exportSelectedCodes()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 p-8">
      <div className="bg-white border-2 border-slate-300 rounded-xl p-8 shadow-lg">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-4xl font-extrabold text-slate-900">
          {showCustomersOnly ? 'Customers' : showCodesOnly ? 'Access Codes' : 'Users & Access Codes'}
        </h1>
        <div className="flex gap-3">
          {selectedCodes.length > 0 && (
            <button
              onClick={exportSelectedCodes}
              className="px-5 py-2.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
            >
              <Download size={18} /> Export Selected ({selectedCodes.length})
            </button>
          )}
          <button
            onClick={exportCSV}
            className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
          >
            <Download size={18} /> Export {selectedCodes.length > 0 ? 'Selected' : 'All'}
          </button>
          {!showCustomersOnly && (
            <>
              <button
                onClick={() => setShowGenerateCodes(true)}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
              >
                <Key size={18} /> Generate Codes
              </button>
              <button
                onClick={() => setShowBulkGenerate(true)}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-700 to-purple-800 hover:from-purple-800 hover:to-purple-900 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
              >
                <Key size={18} /> Bulk Generate
              </button>
            </>
          )}
          {!showCodesOnly && (
            <button
              onClick={() => setShowAddCustomer(true)}
              className="px-5 py-2.5 bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all flex items-center gap-2"
            >
              <UserPlus size={18} /> Add Customer
            </button>
          )}
        </div>
      </div>

      {/* Customers Table */}
      {!showCodesOnly && (
        <div className="bg-white border-2 border-slate-300 rounded-xl p-6 mb-8 shadow-md">
          <h2 className="text-3xl font-extrabold text-slate-900 mb-6">Customers ({customers.length})</h2>
        <div className="overflow-x-auto rounded-xl border-2 border-slate-300">
          <table className="w-full text-left">
            <thead className="bg-gradient-to-r from-slate-100 to-slate-200">
              <tr>
                <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Name</th>
                <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Email</th>
                <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Phone</th>
                <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Access Code</th>
                <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {customers.map(customer => {
                const code = codes.find(c => c.assigned_user === customer.id)
                return (
                  <tr key={customer.id} className="border-t-2 border-slate-200 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-900 font-bold">{customer.name}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{customer.email}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{customer.phone}</td>
                    <td className="px-4 py-3">
                      <code className="bg-slate-200 border border-slate-300 px-3 py-1.5 rounded-lg text-blue-700 font-mono font-bold">
                        {code?.code || 'N/A'}
                      </code>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border ${
                        code?.active 
                          ? 'bg-green-100 text-green-700 border-green-300' 
                          : 'bg-slate-100 text-slate-600 border-slate-300'
                      }`}>
                        {code?.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleEditCustomer(customer)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg mr-3 shadow-md hover:shadow-lg transition-all"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteCustomer(customer)}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {/* Access Codes Table */}
      {!showCustomersOnly && (
        <div className="bg-white border-2 border-slate-300 rounded-xl p-6 shadow-md">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-extrabold text-slate-900">All Access Codes ({filteredCodes.length})</h2>
            
            <div className="flex gap-3 items-center">
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-bold shadow-sm cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>

              {/* Search Bar */}
              <div className="relative w-80">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
                <input
                  type="text"
                  placeholder="Search codes..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader className="w-12 h-12 text-blue-600 animate-spin" />
              <span className="ml-4 text-slate-700 text-lg font-bold">Loading access codes...</span>
            </div>
          ) : currentCodes.length === 0 ? (
            <div className="text-center py-20 text-slate-500">
              <p className="text-xl font-bold">{searchQuery || statusFilter !== 'all' ? 'No codes found matching your filters.' : 'No access codes found.'}</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border-2 border-slate-300">
                <table className="w-full text-left">
                  <thead className="bg-gradient-to-r from-slate-100 to-slate-200">
                    <tr>
                      <th className="px-4 py-3">
                        <button
                          onClick={toggleSelectAll}
                          className="text-slate-700 hover:text-blue-600 transition-colors"
                        >
                          {currentCodes.every(c => selectedCodes.includes(c.id)) ? (
                            <CheckSquare size={20} />
                          ) : (
                            <Square size={20} />
                          )}
                        </button>
                      </th>
                      <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Code</th>
                      <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Type</th>
                      <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Label (Comic ID)</th>
                      <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Assigned User</th>
                      <th className="px-4 py-3 text-slate-800 text-sm font-bold uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {currentCodes.map(code => (
                      <tr 
                        key={code.id} 
                        className={`border-t-2 border-slate-200 transition-colors ${selectedCodes.includes(code.id) ? 'bg-blue-50 border-blue-300' : 'hover:bg-slate-50'}`}
                      >
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleSelectCode(code.id)}
                            className="text-slate-600 hover:text-blue-600 transition-colors"
                          >
                            {selectedCodes.includes(code.id) ? (
                              <CheckSquare size={20} className="text-blue-600" />
                            ) : (
                              <Square size={20} />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <code className="bg-slate-200 border border-slate-300 px-3 py-1.5 rounded-lg text-blue-700 font-mono font-bold">
                            {code.code}
                          </code>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider border ${
                            code.active 
                              ? 'bg-green-100 text-green-700 border-green-300' 
                              : 'bg-red-100 text-red-700 border-red-300'
                          }`}>
                            {code.active ? 'Active' : 'Revoked'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-medium">{code.type || 'individual'}</td>
                        <td className="px-4 py-3 text-slate-700 font-medium">{code.label || 'N/A'}</td>
                        <td className="px-4 py-3 text-slate-700 font-medium">
                          {code.assigned_user ? `User ${code.assigned_user}` : 'Unassigned'}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => toggleCodeStatus(code.id, code.active)}
                            className={`px-4 py-2 rounded-lg text-sm font-bold shadow-md hover:shadow-lg transition-all ${
                              code.active 
                                ? 'bg-red-600 hover:bg-red-700 text-white' 
                                : 'bg-green-600 hover:bg-green-700 text-white'
                            }`}
                          >
                            {code.active ? 'Revoke' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6">
                  <div className="text-sm text-slate-700 font-bold">
                    Showing {startIndex + 1}-{Math.min(endIndex, filteredCodes.length)} of {filteredCodes.length}
                    {selectedCodes.length > 0 && ` (${selectedCodes.length} selected)`}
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
      )}

      {/* Add Customer Modal */}
      {showAddCustomer && (
        <AddCustomerModal 
          comics={comics} 
          onClose={() => setShowAddCustomer(false)} 
          onSuccess={() => { fetchData(); setShowAddCustomer(false); }}
        />
      )}

      {/* Generate Codes Modal */}
      {showGenerateCodes && (
        <GenerateCodesModal 
          onClose={() => setShowGenerateCodes(false)}
          onSuccess={() => { fetchData(); setShowGenerateCodes(false); }}
        />
      )}

      {/* Bulk Generate Modal */}
      {showBulkGenerate && (
        <BulkGenerateModal 
          onClose={() => setShowBulkGenerate(false)}
          onSuccess={() => { fetchData(); setShowBulkGenerate(false); }}
        />
      )}

      {/* Edit Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-50 p-4">
          <div className="bg-white border-2 border-slate-300 rounded-xl p-8 max-w-md w-full shadow-2xl">
            <h4 className="text-3xl font-extrabold text-slate-900 mb-6">Edit Customer</h4>
            <div className="space-y-5">
              <div>
                <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
                />
              </div>
              <div>
                <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
                />
              </div>
              <div>
                <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Phone</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
                />
              </div>
            </div>
            <div className="flex gap-4 mt-8">
              <button
                onClick={handleSaveEdit}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
              >
                Save
              </button>
              <button
                onClick={() => {
                  setEditingCustomer(null)
                  setEditForm({ name: '', email: '', phone: '' })
                }}
                className="flex-1 px-6 py-3 bg-white border-2 border-slate-300 hover:border-blue-500 text-slate-700 font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Customer Confirmation */}
      <ConfirmModal
        visible={!!confirmDeleteCustomer}
        title="Delete Customer"
        message={`Delete customer "${confirmDeleteCustomer?.name}"? This action cannot be undone.`}
        onCancel={() => setConfirmDeleteCustomer(null)}
        onConfirm={doDeleteCustomer}
      />
      </div>
    </div>
  )
}

function AddCustomerModal({ comics, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: ''
  })

  async function handleSubmit() {
    try {
      const res = await apiFetch('/api/admin/customers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formData) })

      if (res.ok) {
        notify({ type: 'success', message: 'Customer added successfully' })
        onSuccess()
      } else {
        notify({ type: 'error', message: 'Failed to add customer' })
      }
    } catch (e) {
      notify({ type: 'error', message: 'Error: ' + e.message })
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-50">
      <div className="bg-white border-2 border-slate-300 rounded-xl p-8 max-w-md w-full shadow-2xl">
        <h2 className="text-3xl font-extrabold text-slate-900 mb-6">Add Customer</h2>
        <div className="space-y-5">
          <input
            type="text"
            placeholder="Name"
            value={formData.name}
            onChange={e => setFormData({...formData, name: e.target.value})}
            className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
          />
          <input
            type="email"
            placeholder="Email"
            value={formData.email}
            onChange={e => setFormData({...formData, email: e.target.value})}
            className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
          />
          <input
            type="tel"
            placeholder="Phone"
            value={formData.phone}
            onChange={e => setFormData({...formData, phone: e.target.value})}
            className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
          />
        </div>
        <p className="text-sm text-slate-600 font-medium mt-4 mb-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          This customer will be assigned a subscription access code that grants access to all comics.
        </p>
        <div className="flex gap-4 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-6 py-3 bg-white border-2 border-slate-300 hover:border-blue-500 text-slate-700 font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
          >
            Add Customer
          </button>
        </div>
      </div>
    </div>
  )
}

function GenerateCodesModal({ onClose, onSuccess }) {
  const [count, setCount] = useState(10)
  const [prefix, setPrefix] = useState('')
  const [generating, setGenerating] = useState(false)

  async function handleGenerate() {
    if (count < 1 || count > 100) {
      notify({ type: 'error', message: 'Please enter a valid count (1-100)' })
      return
    }

    try {
      setGenerating(true)
      const res = await apiFetch('/api/admin/codes/generate', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ count, prefix }) 
      })

      if (res.ok) {
        notify({ type: 'success', message: `Generated ${count} codes successfully!` })
        onSuccess()
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to generate codes (${res.status})` })
      }
    } catch (e) {
      notify({ type: 'error', message: 'Network error: Unable to generate codes' })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-50">
      <div className="bg-white border-2 border-slate-300 rounded-xl p-8 max-w-md w-full shadow-2xl">
        <h2 className="text-3xl font-extrabold text-slate-900 mb-6">Generate Access Codes</h2>
        <div className="space-y-5">
          <div>
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Number of codes (1-100)</label>
            <input
              type="number"
              placeholder="Number of codes"
              value={count}
              onChange={e => setCount(parseInt(e.target.value) || 0)}
              className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
              min="1"
              max="100"
              disabled={generating}
            />
          </div>
          <div>
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Prefix (optional, max 3 chars)</label>
            <input
              type="text"
              placeholder="Prefix (optional)"
              value={prefix}
              onChange={e => setPrefix(e.target.value)}
              className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
              maxLength="3"
              disabled={generating}
            />
          </div>
        </div>
        <div className="flex gap-4 mt-8">
          <button
            onClick={onClose}
            disabled={generating}
            className="flex-1 px-6 py-3 bg-white border-2 border-slate-300 hover:border-blue-500 text-slate-700 font-bold rounded-lg shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {generating && <Loader size={18} className="animate-spin" />}
            Generate
          </button>
        </div>
      </div>
    </div>
  )
}

function BulkGenerateModal({ onClose, onSuccess }) {
  const [count, setCount] = useState(50)
  const [prefix, setPrefix] = useState('')
  const [generating, setGenerating] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  async function handleBulkGenerate() {
    if (count < 10 || count > 500) {
      notify({ type: 'error', message: 'Please enter a valid count (10-500)' })
      return
    }

    setShowConfirm(true)
  }

  async function confirmGenerate() {
    setShowConfirm(false)

    try {
      setGenerating(true)
      const res = await apiFetch('/api/admin/codes/generate', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ count, prefix }) 
      })

      if (res.ok) {
        notify({ type: 'success', message: `Successfully generated ${count} codes!` })
        onSuccess()
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to generate codes (${res.status})` })
      }
    } catch (e) {
      notify({ type: 'error', message: 'Network error: Unable to generate codes' })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-50">
      <div className="bg-white border-2 border-slate-300 rounded-xl p-8 max-w-md w-full shadow-2xl">
        <h2 className="text-3xl font-extrabold text-slate-900 mb-4">Bulk Generate Codes</h2>
        <p className="text-slate-600 font-medium text-sm mb-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          Generate large batches of access codes (10-500). Use this for creating codes in bulk for distribution.
        </p>
        <div className="space-y-5">
          <div>
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Number of codes (10-500)</label>
            <input
              type="number"
              placeholder="Number of codes"
              value={count}
              onChange={e => setCount(parseInt(e.target.value) || 0)}
              className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium shadow-sm"
              min="10"
              max="500"
              disabled={generating}
            />
          </div>
          <div>
            <label className="block text-slate-800 text-sm font-bold mb-2 uppercase tracking-wider">Prefix (optional, max 3 chars)</label>
            <input
              type="text"
              placeholder="Prefix (optional)"
              value={prefix}
              onChange={e => setPrefix(e.target.value)}
              className="w-full px-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-lg focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
              maxLength="3"
              disabled={generating}
            />
          </div>
        </div>
        <div className="flex gap-4 mt-8">
          <button
            onClick={onClose}
            disabled={generating}
            className="flex-1 px-6 py-3 bg-white border-2 border-slate-300 hover:border-blue-500 text-slate-700 font-bold rounded-lg shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={handleBulkGenerate}
            disabled={generating}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white font-bold rounded-lg shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {generating && <Loader size={18} className="animate-spin" />}
            {generating ? 'Generating...' : 'Generate'}
          </button>
        </div>
        
        <ConfirmModal
          visible={showConfirm}
          title="Bulk Generate Codes"
          message={`Generate ${count} access codes? This may take a moment.`}
          onCancel={() => setShowConfirm(false)}
          onConfirm={confirmGenerate}
        />
      </div>
    </div>
  )
}
