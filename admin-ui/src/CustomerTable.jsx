import React, { useEffect, useState } from 'react'
import { Search, ChevronLeft, ChevronRight, Loader } from 'lucide-react'
import apiFetch from './api'
import { notify } from './NotificationHelper'
import ConfirmModal from './ConfirmModal'

// API base provided by ./api

function StatusBadge({ status }) {
  const classes = {
    active: 'text-green-700 bg-green-100 border border-green-300',
    inactive: 'text-slate-600 bg-slate-100 border border-slate-300'
  }
  return <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${classes[status] || 'text-slate-600 bg-slate-100 border border-slate-300'}`}>{status}</span>
}

export default function CustomerTable() {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '' })
  const [confirmDelete, setConfirmDelete] = useState(null)

  const itemsPerPage = 15

  useEffect(() => {
    let mounted = true
    async function fetchCustomers() {
      try {
        setLoading(true)
        const res = await apiFetch('/api/admin/customers', { method: 'GET' })
        const json = await res.json()
        if (mounted && json.data) {
          setCustomers(json.data)
        }
      } catch (e) {
        console.error(e)
        if (mounted) {
          notify({ type: 'error', message: 'Failed to load customers' })
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }
    fetchCustomers()

    return () => { mounted = false }
  }, [])

  const handleEdit = (customer) => {
    setEditingCustomer(customer)
    setEditForm({ name: customer.name || '', email: customer.email || '', phone: customer.phone || '' })
  }

  const handleSaveEdit = async () => {
    if (!editingCustomer) return
    try {
      const res = await apiFetch(`/api/admin/customers/${editingCustomer.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      })
      if (res.ok) {
        const json = await res.json()
        setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? json.data : c))
        setEditingCustomer(null)
        setEditForm({ name: '', email: '', phone: '' })
        notify({ type: 'success', message: 'Customer updated successfully' })
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to update customer (${res.status})` })
      }
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Network error: Unable to update customer' })
    }
  }

  const handleDelete = async (customer) => {
    setConfirmDelete(customer)
  }

  const doDeleteCustomer = async () => {
    if (!confirmDelete) return
    try {
      const res = await apiFetch(`/api/admin/customers/${confirmDelete.id}`, { method: 'DELETE' })
      if (res.ok) {
        setCustomers(prev => prev.filter(c => c.id !== confirmDelete.id))
        notify({ type: 'success', message: 'Customer deleted successfully' })
        setConfirmDelete(null)
      } else {
        const errorData = await res.json().catch(() => ({ error: res.statusText || 'Unknown error' }))
        notify({ type: 'error', message: errorData.error || errorData.message || `Failed to delete customer (${res.status})` })
        setConfirmDelete(null)
      }
    } catch (e) {
      console.error(e)
      notify({ type: 'error', message: 'Network error: Unable to delete customer' })
      setConfirmDelete(null)
    }
  }

  // Filter customers by search query
  const filteredCustomers = customers.filter(customer => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    const name = (customer.name || '').toLowerCase()
    const email = (customer.email || '').toLowerCase()
    return name.includes(query) || email.includes(query)
  })

  // Pagination logic
  const totalPages = Math.ceil(filteredCustomers.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentCustomers = filteredCustomers.slice(startIndex, endIndex)

  // Reset to page 1 when search query changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 p-8">
      <div className="bg-white border-2 border-slate-300 rounded-xl p-8 shadow-lg">
      <div className="flex justify-between items-center mb-8">
        <h3 className="text-4xl font-extrabold text-slate-900">Customers ({filteredCustomers.length})</h3>
        
        {/* Search Bar */}
        <div className="relative w-80">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white text-slate-800 border-2 border-slate-300 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 font-medium placeholder-slate-400 shadow-sm"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader className="w-12 h-12 text-blue-600 animate-spin" />
          <span className="ml-4 text-slate-700 text-lg font-bold">Loading customers...</span>
        </div>
      ) : currentCustomers.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <p className="text-xl font-bold">{searchQuery ? 'No customers found matching your search.' : 'No customers found.'}</p>
        </div>
      ) : (
        <>
          <div className="overflow-auto rounded-xl border-2 border-slate-300 shadow-md">
            <table className="min-w-full text-left">
              <thead className="bg-gradient-to-r from-slate-100 to-slate-200 text-slate-800 uppercase text-xs tracking-wider">
                <tr>
                  <th className="p-4 font-bold">Name</th>
                  <th className="p-4 font-bold">Email</th>
                  <th className="p-4 font-bold">Phone</th>
                  <th className="p-4 font-bold">Status</th>
                  <th className="p-4 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {currentCustomers.map(c => (
                  <tr key={c.id} className="border-t-2 border-slate-200 hover:bg-slate-50 transition-colors">
                    <td className="p-4 text-slate-900 font-bold">{c.name}</td>
                    <td className="p-4 text-slate-700 font-medium">{c.email}</td>
                    <td className="p-4 text-slate-700 font-medium">{c.phone}</td>
                    <td className="p-4"><StatusBadge status={c.active ? 'active' : 'inactive'} /></td>
                    <td className="p-4">
                      <button
                        onClick={() => handleEdit(c)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg mr-3 shadow-md hover:shadow-lg transition-all"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-lg shadow-md hover:shadow-lg transition-all"
                      >
                        Delete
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
                Showing {startIndex + 1}-{Math.min(endIndex, filteredCustomers.length)} of {filteredCustomers.length}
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

      {/* Edit Modal */}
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

      {/* Confirm Delete Modal */}
      <ConfirmModal
        visible={!!confirmDelete}
        title="Delete Customer"
        message={`Delete customer "${confirmDelete?.name}"? This action cannot be undone.`}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={doDeleteCustomer}
      />
      </div>
    </div>
  )
}
