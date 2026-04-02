import { useState } from 'react'
import { registerUser } from '../api'

export default function Register({ onRegisterSuccess, onGoToLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致。')
      return
    }

    setLoading(true)
    try {
      await registerUser(email, password)
      onRegisterSuccess()
    } catch (err) {
      setError(err.response?.data?.detail || '注册失败，该邮箱可能已被占用。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in zoom-in duration-500">
      <div className="w-full max-w-md p-10 bg-white rounded-3xl shadow-xl shadow-indigo-100/50 border border-gray-100">
        <h2 className="text-2xl font-black text-center text-indigo-600 mb-8 tracking-tight uppercase">创建新账号</h2>
        
        {error && (
          <div className="p-4 mb-6 text-xs font-bold text-red-600 bg-red-50 rounded-xl border border-red-100 animate-shake">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 px-1">邮箱地址</label>
            <input
              type="email"
              required
              placeholder="name@company.com"
              className="w-full px-5 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all placeholder:text-gray-300"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 px-1">设置密码</label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="至少 6 位字符"
              className="w-full px-5 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all placeholder:text-gray-300"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2 px-1">确认密码</label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="再次输入密码"
              className="w-full px-5 py-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all placeholder:text-gray-300"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full px-5 py-3.5 text-xs font-black text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:bg-gray-200 shadow-lg shadow-indigo-100 transition-all active:scale-[0.98] border border-indigo-500 uppercase tracking-widest"
          >
            {loading ? '正在开通账号...' : '立即开通'}
          </button>
        </form>

        <div className="mt-8 text-center pt-6 border-t border-gray-50">
          <p className="text-[11px] font-bold text-gray-500">
            已有账号？{' '}
            <button
              onClick={onGoToLogin}
              className="font-black text-indigo-600 hover:text-indigo-700 underline underline-offset-4 decoration-2 decoration-indigo-200 transition-colors"
            >
              直接登录
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
