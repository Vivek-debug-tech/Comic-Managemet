
import { useEffect, useState } from 'react'
import { BarChart3, BookOpen, Activity, AlertCircle, RefreshCw, Users } from 'lucide-react'
import apiFetch from './api'

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalComics: 0,
    published: 0,
    draft: 0,
    activeCodes: 0,
    customers: 0,
    recentLogs: 0,
    errors: 0
  })
  const [loading, setLoading] = useState(true)
  const [partialErrors, setPartialErrors] = useState([]) // Track which stats failed

  async function fetchStats() {
    setLoading(true)
    setPartialErrors([])
    
    const failedStats = []
    let comicsData = []
    let codesData = []
    let logsData = []
    let customersData = []
    // Fetch customers stats (independent)
    try {
      const customersRes = await apiFetch('/api/admin/customers', { method: 'GET' })
      if (customersRes.ok) {
        const customers = await customersRes.json()
        customersData = customers.data || []
      } else {
        failedStats.push('Customers')
      }
    } catch (e) {
      console.error('Failed to fetch customers:', e)
      failedStats.push('Customers')
    }

    // Fetch comics stats (independent)
    try {
      const comicsRes = await apiFetch('/api/admin/comics', { method: 'GET' })
      if (comicsRes.ok) {
        const comics = await comicsRes.json()
        comicsData = comics.data || []
      } else {
        failedStats.push('Comics')
      }
    } catch (e) {
      console.error('Failed to fetch comics:', e)
      failedStats.push('Comics')
    }

    // Fetch codes stats (independent)
    try {
      const codesRes = await apiFetch('/api/admin/codes', { method: 'GET' })
      if (codesRes.ok) {
        const codes = await codesRes.json()
        codesData = codes.data || []
      } else {
        failedStats.push('Codes')
      }
    } catch (e) {
      console.error('Failed to fetch codes:', e)
      failedStats.push('Codes')
    }

    // Fetch logs stats (independent)
    try {
      const logsRes = await apiFetch('/api/admin/logs', { method: 'GET' })
      if (logsRes.ok) {
        const logs = await logsRes.json()
        logsData = logs.data || []
      } else {
        failedStats.push('Logs')
      }
    } catch (e) {
      console.error('Failed to fetch logs:', e)
      failedStats.push('Logs')
    }

    // Update stats with whatever we got
    setStats({
      totalComics: comicsData.length,
      published: comicsData.filter(c => c.status === 'published').length,
      draft: comicsData.filter(c => c.status === 'draft').length,
      activeCodes: codesData.filter(c => c.active).length,
      customers: customersData.length,
      recentLogs: logsData.slice(0, 10).length,
      errors: logsData.filter(l => l.result !== 'success').length
    })
    
    setPartialErrors(failedStats)
    setLoading(false)
  }

  // Initial load
  useEffect(() => {
    fetchStats()
  }, [])

  const StatCard = ({ icon: Icon, label, value, color, loading }) => (
    <div className="group relative bg-gradient-to-br from-white to-slate-50 border-2 border-slate-200 rounded-2xl p-8 hover:border-cyan-400/50 transition-all duration-500 hover:shadow-[0_20px_60px_-15px_rgba(6,182,212,0.3)] hover:-translate-y-2 overflow-hidden">
      {/* Animated glow effect on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/0 via-blue-500/0 to-purple-500/0 group-hover:from-cyan-500/5 group-hover:via-blue-500/5 group-hover:to-purple-500/5 transition-all duration-500 rounded-2xl"></div>
      
      {/* Subtle tech pattern overlay */}
      <div className="absolute inset-0 opacity-[0.02] group-hover:opacity-[0.04] transition-opacity duration-500" style={{backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(6, 182, 212, 0.5) 1px, transparent 1px)', backgroundSize: '24px 24px'}}></div>
      
      <div className="relative flex items-center justify-between">
        <div className="flex-1">
          <p className="text-slate-500 text-xs font-bold mb-3 uppercase tracking-[0.15em] group-hover:text-cyan-600 transition-colors duration-300">{label}</p>
          {loading ? (
            <div className="h-12 w-32 bg-gradient-to-r from-slate-200 via-slate-300 to-slate-200 rounded-xl animate-pulse"></div>
          ) : (
            <p className={`text-5xl font-extrabold bg-gradient-to-br ${color.replace('text-', 'from-')} ${color.replace('text-', 'to-').replace('600', '400')} bg-clip-text text-transparent drop-shadow-sm`}>
              {value}
            </p>
          )}
        </div>
        {/* Icon with gradient background and glow */}
        <div className="relative">
          <div className={`absolute inset-0 ${color.replace('text-', 'bg-')}/10 rounded-2xl blur-2xl group-hover:blur-3xl transition-all duration-500 group-hover:scale-125`}></div>
          <div className={`relative p-5 rounded-2xl bg-gradient-to-br ${color.replace('text-', 'from-')}/10 ${color.replace('text-', 'to-').replace('600', '400')}/5 group-hover:scale-110 transition-transform duration-500`}>
            <Icon className={`w-12 h-12 ${color} opacity-60 group-hover:opacity-100 transition-all duration-500 drop-shadow-lg`} strokeWidth={2.5} />
          </div>
        </div>
      </div>
      
      {/* Bottom accent line */}
      <div className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${color.replace('text-', 'from-')}/0 ${color.replace('text-', 'via-')}/40 ${color.replace('text-', 'to-')}/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500`}></div>
    </div>
  )

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Animated tech-themed background */}
      <div className="fixed inset-0 bg-gradient-to-br from-slate-50 via-blue-50/30 to-cyan-50/20">
        {/* Subtle animated gradient orbs */}
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-radial from-cyan-200/20 via-blue-200/10 to-transparent rounded-full blur-3xl animate-[float_20s_ease-in-out_infinite]"></div>
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-gradient-radial from-purple-200/20 via-blue-200/10 to-transparent rounded-full blur-3xl animate-[float_25s_ease-in-out_infinite] animation-delay-2s"></div>
        
        {/* Tech grid pattern */}
        <div className="absolute inset-0 opacity-[0.015]" style={{backgroundImage: 'linear-gradient(rgba(6, 182, 212, 0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(6, 182, 212, 0.3) 1px, transparent 1px)', backgroundSize: '60px 60px'}}></div>
        
        {/* Dot pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03]" style={{backgroundImage: 'radial-gradient(circle, rgba(6, 182, 212, 0.4) 1px, transparent 1px)', backgroundSize: '40px 40px'}}></div>
      </div>

      <div className="relative z-10 p-8">
        <div className="flex justify-between items-center mb-12">
          <div>
            <h1 className="text-5xl font-extrabold bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800 bg-clip-text text-transparent mb-2 tracking-tight drop-shadow-sm">Dashboard</h1>
            <p className="text-slate-500 text-sm font-medium">System Overview & Analytics</p>
          </div>
          <button
            onClick={fetchStats}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-400 hover:bg-blue-500 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span className="text-sm">Refresh</span>
          </button>
        </div>

        {partialErrors.length > 0 && (
          <div className="mb-10 bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-2xl p-6 flex items-start gap-5 shadow-xl shadow-yellow-500/10 backdrop-blur-sm">
            <div className="p-3 bg-yellow-400/20 rounded-xl">
              <AlertCircle className="w-7 h-7 text-yellow-600" strokeWidth={2.5} />
            </div>
            <div className="flex-1">
              <p className="text-yellow-900 font-bold mb-2 text-lg">Partial Data Available</p>
              <p className="text-yellow-700 text-sm font-medium leading-relaxed">
                Some statistics couldn't be loaded: <span className="font-bold">{partialErrors.join(', ')}</span>. 
                Showing available data.
              </p>
            </div>
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <StatCard 
            icon={BookOpen}
            label="Total Comics"
            value={stats.totalComics}
            color="text-cyan-600"
            loading={loading}
          />
          <StatCard 
            icon={BarChart3}
            label="Published"
            value={stats.published}
            color="text-green-600"
            loading={loading}
          />
          <StatCard 
            icon={BarChart3}
            label="Drafts"
            value={stats.draft}
            color="text-yellow-600"
            loading={loading}
          />
          <StatCard 
            icon={Users}
            label="Customers"
            value={stats.customers}
            color="text-blue-600"
            loading={loading}
          />
          <StatCard 
            icon={Activity}
            label="Recent Access"
            value={stats.recentLogs}
            color="text-purple-600"
            loading={loading}
          />
          <StatCard 
            icon={AlertCircle}
            label="Errors"
            value={stats.errors}
            color="text-red-600"
            loading={loading}
          />
        </div>
      </div>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -30px) scale(1.05); }
          66% { transform: translate(-30px, 30px) scale(0.95); }
        }
        .animation-delay-2s {
          animation-delay: 2s;
        }
      `}</style>
    </div>
  )
}
