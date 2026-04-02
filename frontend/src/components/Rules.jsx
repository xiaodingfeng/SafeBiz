import { useState, useEffect } from 'react'
import { fetchRules, createRule, deleteRule } from '../api'
import { toast } from 'react-hot-toast'

export default function Rules({ confirm }) {
  const [rules, setRules] = useState([])
  const [loading, setLoading] = useState(true)
  const [newRule, setNewRule] = useState({ name: '', condition: '', action: '待核查' })

  const loadRules = async () => {
    setLoading(true)
    try {
      const data = await fetchRules()
      setRules(data)
    } catch (err) {
      toast.error('无法加载规则')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadRules() }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await createRule(newRule)
      toast.success('个人风控规则已保存')
      setNewRule({ name: '', condition: '', action: '待核查' })
      loadRules()
    } catch (err) {
      toast.error('保存失败，请检查表达式语法')
    }
  }

  const handleDeleteRule = (id) => {
    confirm('删除规则', '确定要删除该风控规则吗？删除后将立即停止该逻辑的自动审计。', async () => {
      try {
        await deleteRule(id)
        toast.success('规则已移除')
        loadRules()
      } catch (err) {
        toast.error('删除失败')
      }
    })
  }

  return (
    <div className="h-full flex flex-col pt-12 px-6 pb-4 gap-5 overflow-hidden animate-in fade-in duration-500 bg-slate-50/50">
      <div className="shrink-0">
        <h1 className="text-lg font-bold text-slate-800 tracking-tight">个人风控中心</h1>
        <p className="text-[11px] text-slate-500 mt-0.5">配置您的个人专属审计逻辑与自动化风险响应策略</p>
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
        {/* Left Column: Form & Help */}
        <div className="w-[340px] shrink-0 flex flex-col gap-5 overflow-hidden">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm shrink-0">
            <h2 className="text-xs font-bold text-slate-700 mb-4 flex items-center gap-2">
              <span className="w-1 h-3 bg-indigo-600 rounded-full"></span>
              新增策略配置
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1 px-0.5 uppercase tracking-wider">规则名称</label>
                <input
                  type="text"
                  placeholder="如：高额餐饮预警"
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                  value={newRule.name}
                  onChange={e => setNewRule({...newRule, name: e.target.value})}
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1 px-0.5 uppercase tracking-wider flex justify-between">
                  <span>Python 逻辑表达式</span>
                  <span className="text-indigo-400 cursor-help" title="需符合 Python 语法，如: amount > 1000">语法说明</span>
                </label>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="amount > 1000"
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                    value={newRule.condition}
                    onChange={e => setNewRule({...newRule, condition: e.target.value})}
                    required
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '高额拦截', cond: 'amount > 2000' },
                      { label: '特定类别', cond: "category == '餐饮'" },
                      { label: '重复拦截', cond: 'is_duplicate == True' }
                    ].map(tpl => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setNewRule({...newRule, condition: tpl.cond})}
                        className="px-2 py-0.5 bg-indigo-50 text-indigo-500 rounded text-[9px] font-bold border border-indigo-100 hover:bg-indigo-100 transition-colors"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="relative">
                <label className="text-[10px] font-bold text-slate-500 block mb-1 px-0.5 uppercase tracking-wider">响应动作</label>
                <select
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 outline-none shadow-sm focus:ring-1 focus:ring-indigo-500 appearance-none cursor-pointer transition-all"
                  value={newRule.action}
                  onChange={e => setNewRule({...newRule, action: e.target.value})}
                >
                  <option value="已通过">✅ 自动通过</option>
                  <option value="已拒绝">🚫 直接拦截</option>
                  <option value="待核查">🔍 人工核查</option>
                </select>
                <div className="absolute right-3 bottom-2.5 pointer-events-none text-slate-400 opacity-50">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-9 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-900 transition-all active:scale-[0.98] mt-1 shadow-sm"
              >
                保存并生效
              </button>
            </form>
          </div>

          <div className="flex-1 bg-white border border-slate-200 rounded-xl p-5 overflow-hidden flex flex-col">
            <h2 className="text-xs font-bold text-slate-700 mb-3 flex items-center gap-2">
               <span className="w-1 h-3 bg-slate-400 rounded-full"></span>
               可用审计字段指南
            </h2>
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { key: 'amount', desc: '金额 (数值)' },
                  { key: 'category', desc: '类别 (文本)' },
                  { key: 'merchant', desc: '商家 (文本)' },
                  { key: 'is_duplicate', desc: '重复 (布尔)' },
                ].map(f => (
                  <div key={f.key} className="flex justify-between items-center bg-slate-50 px-2 py-1.5 rounded border border-slate-100">
                    <code className="text-[10px] text-indigo-600 font-bold">{f.key}</code>
                    <span className="text-[10px] text-slate-400 font-medium">{f.desc}</span>
                  </div>
                ))}
              </div>
              <div className="bg-indigo-50/50 p-3 rounded-lg border border-dashed border-indigo-200">
                <p className="text-[10px] font-bold text-indigo-400 mb-1.5 uppercase tracking-wider">逻辑示例</p>
                <p className="text-[10px] text-indigo-600 font-mono leading-relaxed">
                  category == 'meal' and amount &gt; 500
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Rule List */}
        <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-100 bg-slate-50/50">
             <div className="flex items-center gap-3">
               <h2 className="text-sm font-bold text-slate-800">已部署策略列表</h2>
               <span className="text-[10px] font-bold text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full">
                 共 {rules.length} 条
               </span>
             </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
            {loading ? (
              Array(4).fill(0).map((_, i) => (
                <div key={i} className="h-16 bg-slate-50 rounded-lg animate-pulse border border-slate-100"></div>
              ))
            ) : rules.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-300 opacity-60">
                <div className="text-4xl mb-3">📂</div>
                <p className="text-xs font-medium">暂无已定义的策略</p>
              </div>
            ) : (
              rules.map(rule => (
                <div key={rule.id} className="group flex items-center justify-between p-3.5 bg-white border border-slate-100 rounded-lg hover:border-indigo-200 hover:shadow-sm transition-all duration-200">
                  <div className="flex-1 pr-6">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="text-[11px] font-bold text-slate-800">{rule.name}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                        rule.action === '已拒绝' ? 'bg-red-50 text-red-600/80 border-red-100' : 
                        rule.action === '已通过' ? 'bg-emerald-50 text-emerald-600/80 border-emerald-100' : 
                        'bg-amber-50 text-amber-500/80 border-amber-100'
                      }`}>{rule.action}</span>
                    </div>
                    <code className="text-[10px] text-indigo-600 font-mono bg-indigo-50/50 px-2 py-0.5 rounded border border-indigo-100/50">
                      {rule.condition}
                    </code>
                  </div>
                  <button
                    onClick={() => handleDeleteRule(rule.id)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-slate-50 text-slate-400 opacity-0 group-hover:opacity-100 transition-all hover:bg-red-50 hover:text-red-500 border border-slate-100 hover:border-red-100"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
