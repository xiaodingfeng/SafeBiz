import { useState, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import Navbar from './components/Navbar'
import Upload from './components/Upload'
import Dashboard from './components/Dashboard'
import Rules from './components/Rules'
import Copilot from './components/Copilot'
import Admin from './components/Admin'
import Login from './components/Login'
import Register from './components/Register'
import api from './api'

// --- Custom Confirmation Dialog Component ---
const ConfirmDialog = ({ isOpen, title, message, onConfirm, onCancel, confirmText = "确认", cancelText = "取消", type = "danger" }) => {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-100">
        <div className="p-6">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight mb-2">{title}</h3>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">{message}</p>
        </div>
        <div className="bg-slate-50 px-6 py-4 flex justify-end gap-3 border-t border-slate-100">
          <button 
            onClick={onCancel}
            className="px-4 py-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:bg-slate-200 rounded-lg transition-all"
          >
            {cancelText}
          </button>
          <button 
            onClick={onConfirm}
            className={`px-4 py-2 text-[10px] font-bold text-white uppercase tracking-widest rounded-lg shadow-sm transition-all active:scale-95 ${
              type === 'danger' ? 'bg-red-500 hover:bg-red-600' : 'bg-slate-800 hover:bg-slate-900'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState('upload') 
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [authView, setAuthView] = useState('login')

  // --- Global Confirmation State ---
  const [confirmState, setConfirmState] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    type: 'danger'
  })

  const showConfirm = (title, message, onConfirm, type = 'danger') => {
    setConfirmState({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        onConfirm()
        setConfirmState(prev => ({ ...prev, isOpen: false }))
      },
      type
    })
  }

  const checkAuth = async () => {
    const token = localStorage.getItem('safebiz_token')
    if (token) {
      try {
        const res = await api.get('/api/users/me')
        setCurrentUser(res.data)
        setIsAuthenticated(true)
      } catch (err) {
        localStorage.removeItem('safebiz_token')
        setIsAuthenticated(false)
      }
    }
  }

  useEffect(() => { checkAuth() }, [])

  const handleLogout = () => {
    localStorage.removeItem('safebiz_token')
    setIsAuthenticated(false)
    setCurrentUser(null)
    setAuthView('login')
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 selection:bg-indigo-100">
        <Toaster position="top-center" />
        <div className="mb-10 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center shadow-xl mx-auto mb-6">
             <span className="text-white text-2xl font-black italic">SB</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">SafeBiz 智能风控</h1>
          <p className="text-slate-400 font-medium mt-2">企业级费用审计与风险控制专家</p>
        </div>
        {authView === 'login' ? (
          <Login onLoginSuccess={checkAuth} onGoToRegister={() => setAuthView('register')} />
        ) : (
          <Register onRegisterSuccess={() => setAuthView('login')} onGoToLogin={() => setAuthView('login')} />
        )}
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden font-sans selection:bg-indigo-100">
      <Toaster position="top-center" toastOptions={{ duration: 3000, className: 'text-xs font-bold rounded-lg border border-slate-200 shadow-lg' }} />
      <Navbar page={page} setPage={setPage} onLogout={handleLogout} user={currentUser} />
      
      <main className="flex-1 overflow-hidden relative">
        {/* Workbench sub-nav */}
        {(page === 'upload' || page === 'dashboard') && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex bg-white/90 backdrop-blur-md p-1 rounded-lg border border-slate-200 shadow-sm">
            <button onClick={() => setPage('upload')} className={`px-4 py-1.5 rounded text-[11px] font-bold transition-all duration-200 ${page === 'upload' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              📤 极速上传
            </button>
            <button onClick={() => setPage('dashboard')} className={`px-4 py-1.5 rounded text-[11px] font-bold transition-all duration-200 ${page === 'dashboard' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              📊 费用明细
            </button>
          </div>
        )}

        {/* Governance sub-nav */}
        {(page === 'rules' || page === 'admin') && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex bg-white/90 backdrop-blur-md p-1 rounded-lg border border-slate-200 shadow-sm">
            <button onClick={() => setPage('rules')} className={`px-4 py-1.5 rounded text-[11px] font-bold transition-all duration-200 ${page === 'rules' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
              ⚙️ 个人规则
            </button>
            {currentUser?.is_admin && (
              <button onClick={() => setPage('admin')} className={`px-4 py-1.5 rounded text-[11px] font-bold transition-all duration-200 ${page === 'admin' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'}`}>
                🛡️ 全局审计
              </button>
            )}
          </div>
        )}

        <div className="h-full w-full">
          {page === 'upload'    && <Upload confirm={showConfirm} />}
          {page === 'dashboard' && <Dashboard confirm={showConfirm} />}
          {page === 'rules'     && <Rules confirm={showConfirm} />}
          {page === 'copilot'   && <Copilot confirm={showConfirm} />}
          {page === 'admin'     && <Admin confirm={showConfirm} />}
        </div>
      </main>

      {/* Global Confirm Dialog */}
      <ConfirmDialog 
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
        type={confirmState.type}
      />
    </div>
  )
}
