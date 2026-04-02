import { useState, useEffect } from 'react'
import { fetchAdminStats, fetchAdminRules, createAdminRule, deleteAdminRule, fetchUsers } from '../api'
import { toast } from 'react-hot-toast'

export default function Admin({ confirm }) {
  const [stats, setStats] = useState({ 
    total_expenses: 0, 
    total_amount: 0, 
    confirmed_amount: 0, 
    rejected_amount: 0,
    pending_amount: 0,
    total_users: 0 
  })
  const [rules, setRules] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [newRule, setNewRule] = useState({ name: '', condition: '', action: '待核查' })

  const loadData = async () => {
    setLoading(true)
    try {
      const [s, r, u] = await Promise.all([
        fetchAdminStats(),
        fetchAdminRules(),
        fetchUsers()
      ])
      setStats(s)
      setRules(r)
      setUsers(u)
    } catch (err) {
      toast.error('无法加载管理数据')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadData() }, [])

  const handleAddRule = async (e) => {
    e.preventDefault()
    try {
      await createAdminRule(newRule)
      toast.success('全局审计规则已发布')
      setNewRule({ name: '', condition: '', action: '待核查' })
      loadData()
    } catch (err) {
      toast.error('发布失败，请检查表达式语法')
    }
  }

  const handleDeleteRule = async (id) => {
    confirm('删除系统规则', '确定要下线该全局审计规则吗？下线后将影响全系统的自动风控判定。', async () => {
      try {
        await deleteAdminRule(id)
        toast.success('规则已下线')
        loadData()
      } catch (err) {
        toast.error('操作失败')
      }
    })
  }

  return (
    <div className="h-full flex flex-col pt-14 px-8 pb-6 gap-6 overflow-hidden animate-in fade-in duration-500 bg-slate-50/50">
      <div className="shrink-0 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-800 tracking-tight">全局审计监管控制台</h1>
          <p className="text-xs text-slate-500 mt-1">系统运行状态实时监控与全局审计策略核心管理</p>
        </div>
        <div className="flex gap-3">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 shadow-sm flex flex-col justify-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">活跃用户</span>
            <span className="text-base font-bold text-slate-700 mt-1">{stats.total_users}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 shadow-sm flex flex-col justify-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">累计单据</span>
            <span className="text-base font-bold text-slate-700 mt-1">{stats.total_expenses}</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
        {/* Left Column: Stats & Users */}
        <div className="w-[300px] shrink-0 flex flex-col gap-6 overflow-hidden">
          <div className="bg-slate-800 rounded-xl p-6 text-white shadow-md relative overflow-hidden shrink-0">
            <div className="relative z-10">
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">已确认报销总额</span>
              <p className="text-2xl font-bold mt-1 tracking-tight">¥ {stats.confirmed_amount.toLocaleString()}</p>
              
              <div className="mt-6 pt-5 border-t border-white/10 space-y-3">
                <div className="flex justify-between items-center text-slate-300">
                  <span className="text-[10px] font-bold uppercase tracking-widest">待处理流水</span>
                  <span className="text-xs font-bold font-mono">¥ {stats.pending_amount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-red-400">
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-80">已拒绝流水</span>
                  <span className="text-xs font-bold font-mono">¥ {stats.rejected_amount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">系统累计流水</span>
                  <span className="text-xs font-bold opacity-80 font-mono">¥ {stats.total_amount.toLocaleString()}</span>
                </div>
              </div>
            </div>
            <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/5 rounded-full blur-2xl"></div>
          </div>

          <div className="flex-1 bg-white border border-slate-200 rounded-xl p-6 shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between mb-5 shrink-0 border-b border-slate-50 pb-3">
               <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                 <span className="w-1 h-3 bg-emerald-500 rounded-full"></span>
                 系统用户库
               </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {users.map(u => (
                <div key={u.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-lg hover:bg-slate-100 transition-colors cursor-default">
                  <div className="truncate pr-3">
                    <p className="text-[11px] font-bold text-slate-700 truncate tracking-tight uppercase leading-none">{u.email.split('@')[0]}</p>
                    <p className="text-[9px] font-medium text-slate-400 mt-1 uppercase tracking-widest">{u.is_admin ? '超级管理员' : '普通用户'}</p>
                  </div>
                  <div className={`shrink-0 w-6 h-6 rounded flex items-center justify-center text-[9px] font-bold border ${u.is_admin ? 'bg-slate-700 text-white border-slate-800' : 'bg-white text-slate-300 border-slate-200'}`}>
                    {u.is_admin ? 'AD' : 'US'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Rule Engine */}
        <div className="flex-1 bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col overflow-hidden">
          <div className="flex items-start justify-between mb-6 shrink-0">
            <div>
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-tight">全局风控引擎管理</h2>
              <p className="text-[10px] text-slate-400 font-medium mt-1 uppercase tracking-widest opacity-70">部署并管理全系统级别的强制性审计策略</p>
            </div>
            
            <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg flex flex-col gap-3 max-w-md shadow-inner">
               <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                 <div className="w-6 h-6 bg-slate-800 rounded flex items-center justify-center text-xs shrink-0 shadow-sm">💡</div>
                 <p className="text-[10px] text-slate-500 font-bold uppercase">可用审计字段指南</p>
               </div>
               <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                  {[
                    { key: 'amount', desc: '金额 (数值)' },
                    { key: 'category', desc: '类别 (文本)' },
                    { key: 'merchant', desc: '商家 (文本)' },
                    { key: 'is_duplicate', desc: '重复 (布尔)' },
                  ].map(f => (
                    <div key={f.key} className="flex justify-between items-center">
                      <code className="text-[10px] text-indigo-600 font-bold">{f.key}</code>
                      <span className="text-[9px] text-slate-400 font-medium">{f.desc}</span>
                    </div>
                  ))}
               </div>
            </div>
          </div>

          {/* Consistent Rule Form */}
          <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg mb-6 shrink-0">
            <form onSubmit={handleAddRule} className="grid grid-cols-4 gap-3">
              <input
                type="text" placeholder="规则名称"
                className="h-10 px-3 bg-white border border-slate-200 rounded-lg text-[11px] font-medium focus:ring-1 focus:ring-slate-400 focus:border-slate-500 outline-none shadow-sm transition-all"
                value={newRule.name}
                onChange={e => setNewRule({...newRule, name: e.target.value})}
                required
              />
              <input
                type="text" placeholder="Python 表达式"
                className="h-10 px-3 bg-white border border-slate-200 rounded-lg text-[11px] font-mono focus:ring-1 focus:ring-slate-400 focus:border-slate-500 outline-none shadow-sm transition-all"
                value={newRule.condition}
                onChange={e => setNewRule({...newRule, condition: e.target.value})}
                required
              />
              <div className="relative">
                <select
                  className="w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-700 outline-none shadow-sm focus:ring-1 focus:ring-slate-400 appearance-none cursor-pointer transition-all"
                  value={newRule.action}
                  onChange={e => setNewRule({...newRule, action: e.target.value})}
                >
                  <option value="已通过">✅ 自动通过</option>
                  <option value="已拒绝">🚫 执行拦截</option>
                  <option value="待核查">🔍 转入核查</option>
                </select>
                <div className="absolute right-3 bottom-3 pointer-events-none text-slate-400 opacity-50">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </div>
              <button type="submit" className="h-10 bg-slate-800 text-white rounded-lg text-[11px] font-bold uppercase tracking-widest hover:bg-slate-900 transition-all shadow-sm active:scale-[0.97] border border-slate-700">
                部署策略
              </button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-center pr-1">快速模板:</span>
              {[
                { label: '大额审计', cond: 'amount > 5000' },
                { label: '合规分类', cond: "category in ['meal', 'transport']" },
                { label: '拦截特定商户', cond: "merchant == '异常商户'" }
              ].map(tpl => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setNewRule({...newRule, condition: tpl.cond})}
                  className="px-2 py-0.5 bg-white text-slate-500 rounded text-[9px] font-bold border border-slate-200 hover:bg-slate-100 hover:text-slate-700 transition-colors shadow-sm"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Rule List */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar min-h-0">
            {rules.map(r => (
              <div key={r.id} className="group flex items-center justify-between p-4 bg-white border border-slate-100 rounded-lg hover:border-slate-300 hover:shadow-sm transition-all duration-200">
                <div className="flex-1 pr-8">
                  <div className="flex items-center gap-3 mb-1.5">
                    <span className="text-[11px] font-bold text-slate-800 group-hover:text-indigo-600 transition-colors uppercase tracking-tight">{r.name}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                      r.action === '已拒绝' ? 'bg-red-50 text-red-600/80 border-red-100' : 
                      r.action === '已通过' ? 'bg-emerald-50 text-emerald-600/80 border-emerald-100' : 
                      'bg-amber-50 text-amber-500/80 border-amber-100'
                    }`}>{r.action}</span>
                  </div>
                  <code className="text-[10px] text-slate-500 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-200 inline-block shadow-inner">{r.condition}</code>
                </div>
                <button 
                  onClick={() => handleDeleteRule(r.id)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-50 text-slate-400 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-50 hover:text-red-600 active:scale-90 border border-slate-100 hover:border-red-100 shadow-sm"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
