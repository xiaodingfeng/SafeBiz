import { useState, useEffect } from 'react'
import { fetchExpenses, fetchExpenseStats, confirmExpense, rejectExpense } from '../api'
import { toast } from 'react-hot-toast'

export default function Dashboard({ confirm }) {
  const [data, setData] = useState({ items: [], total: 0, pages: 0, page: 1 })
  const [stats, setStats] = useState({ 
    today: { total: 0, confirmed: 0, rejected: 0, pending: 0 },
    month: { total: 0, confirmed: 0, rejected: 0, pending: 0 },
    year: { total: 0, confirmed: 0, rejected: 0, pending: 0 }
  })
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedItem, setSelectedItem] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [rejecting, setRejecting] = useState(false)

  // Search states
  const [searchMerchant, setSearchMerchant] = useState('')
  const [searchStatus, setSearchStatus] = useState('')
  const [searchInvoice, setSearchInvoice] = useState('')
  const [searchStorageStatus, setSearchStorageStatus] = useState('')
  const [searchDate, setSearchDate] = useState('')

  const loadData = async (page) => {
    setLoading(true)
    try {
      const [expensesRes, statsRes] = await Promise.all([
        fetchExpenses(page, 15, searchMerchant, searchStatus, searchInvoice, '', searchDate, searchStorageStatus), 
        fetchExpenseStats()
      ])
      setData(expensesRes)
      setStats(statsRes)
    } catch (err) {
      toast.error('数据加载失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(currentPage)
  }, [currentPage])

  const handleSearch = (e) => {
    e.preventDefault()
    setCurrentPage(1)
    loadData(1)
  }

  const handleReset = () => {
    setSearchMerchant('')
    setSearchStatus('')
    setSearchInvoice('')
    setSearchStorageStatus('')
    setSearchDate('')
    setCurrentPage(1)
    // We need to wait for state updates or pass empty values directly
    setLoading(true)
    fetchExpenses(1, 15, '', '', '', '', '', '').then(res => {
      setData(res)
      setLoading(false)
    })
  }

  const handleConfirm = async (item) => {
    if (!item || item.is_confirmed || confirming) return
    setConfirming(true)
    try {
      await confirmExpense(item.id)
      toast.success('发票已确认入库')
      const updatedItem = { ...item, is_confirmed: true, storage_status: '已入库' }
      setSelectedItem(updatedItem)
      setData(prev => ({
        ...prev,
        items: prev.items.map(i => i.id === item.id ? updatedItem : i)
      }))
    } catch (err) {
      toast.error('入库失败')
    } finally {
      setConfirming(false)
    }
  }

  const handleReject = async (item) => {
    if (!item || item.is_confirmed || rejecting) return

    confirm('拒绝入库', '确定要拒绝该报销单入库吗？拒绝后将自动归档且不可修改。', async () => {
      setRejecting(true)
      try {
        await rejectExpense(item.id)
        toast.success('已标记为已拒绝并归档')
        const updatedItem = { ...item, storage_status: '已拒绝', is_confirmed: true }
        setSelectedItem(updatedItem)
        setData(prev => ({
          ...prev,
          items: prev.items.map(i => i.id === item.id ? updatedItem : i)
        }))
      } catch (err) {
        toast.error('操作失败')
      } finally {
        setRejecting(false)
      }
    })
  }

  const getStatusBadge = (status) => {
    const base = "px-2 py-0.5 rounded text-[10px] font-bold border "
    if (status === '已通过') return base + "bg-emerald-50/50 text-emerald-600/80 border-emerald-100/50"
    if (status === '已拒绝') return base + "bg-red-50/50 text-red-500/80 border-red-100/50"
    return base + "bg-amber-50/50 text-amber-600/80 border-amber-100/50"
  }

  // Helper to render Warehouse Status clearly
  const renderWarehouseStatus = (item) => {
    if (item.storage_status === '已入库') {
      return (
        <span className="text-emerald-600/80 font-bold text-[9px] uppercase tracking-wider bg-emerald-50/50 px-1.5 py-0.5 rounded border border-emerald-100/50">
          已入库
        </span>
      )
    }
    if (item.storage_status === '已拒绝') {
      return (
        <span className="text-red-500/80 font-bold text-[9px] uppercase tracking-wider bg-red-50/50 px-1.5 py-0.5 rounded border border-red-100/50">
          已拒绝
        </span>
      )
    }
    return (
      <span className="text-slate-400 font-bold text-[9px] uppercase tracking-wider bg-slate-100/50 px-1.5 py-0.5 rounded border border-slate-200">
        待处理
      </span>
    )
  }

  const formatDateTime = (dateStr) => {
    if (!dateStr) return '---'
    const date = new Date(dateStr)
    return date.toLocaleString('zh-CN', { 
      year: 'numeric', 
      month: '2-digit', 
      day: '2-digit', 
      hour: '2-digit', 
      minute: '2-digit' 
    })
  }

  return (
    <div className="h-full flex flex-col pt-14 px-6 pb-6 gap-5 overflow-hidden animate-in fade-in duration-500 bg-slate-50/30">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
        {[
          { label: '📅 今日概览', data: stats.today, border: 'border-l-4 border-l-emerald-400' },
          { label: '📊 本月概览', data: stats.month, border: 'border-l-4 border-l-indigo-400' },
          { label: '📈 年度概览', data: stats.year, border: 'border-l-4 border-l-slate-600' },
        ].map((s, i) => (
          <div key={i} className={`p-4 rounded-lg border border-slate-200 bg-white ${s.border} flex flex-col justify-center shadow-sm transition-all hover:shadow-md`}>
            <p className="text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider">{s.label}</p>
            <p className="text-xl font-bold text-slate-800 tracking-tight mb-2">
               ¥ {s.data.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
            <div className="grid grid-cols-3 gap-2 border-t border-slate-50 pt-2">
              <div className="flex flex-col">
                <span className="text-[8px] font-bold text-emerald-500 uppercase">已入库</span>
                <span className="text-[10px] font-bold text-slate-700">¥{s.data.confirmed.toLocaleString()}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] font-bold text-red-400 uppercase">已拒绝</span>
                <span className="text-[10px] font-bold text-slate-700">¥{s.data.rejected.toLocaleString()}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] font-bold text-amber-500 uppercase">待处理</span>
                <span className="text-[10px] font-bold text-slate-700">¥{s.data.pending.toLocaleString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex-1 flex gap-5 overflow-hidden min-h-0">
        {/* Table Area */}
        <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden">
          {/* Enhanced Search Bar */}
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 shrink-0">
            <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-3">
              <input
                type="text" placeholder="销售方"
                className="h-8 w-32 px-2.5 bg-white border border-slate-200 rounded text-[11px] focus:ring-1 focus:ring-indigo-500 outline-none"
                value={searchMerchant} onChange={(e) => setSearchMerchant(e.target.value)}
              />
              <input
                type="text" placeholder="发票单号"
                className="h-8 w-32 px-2.5 bg-white border border-slate-200 rounded text-[11px] focus:ring-1 focus:ring-indigo-500 outline-none font-mono"
                value={searchInvoice} onChange={(e) => setSearchInvoice(e.target.value)}
              />
              <input
                type="date"
                className="h-8 px-2 bg-white border border-slate-200 rounded text-[11px] focus:ring-1 focus:ring-indigo-500 outline-none"
                value={searchDate} onChange={(e) => setSearchDate(e.target.value)}
              />
              <select
                className="h-8 px-2 bg-white border border-slate-200 rounded text-[11px] font-bold text-slate-600 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                value={searchStatus} onChange={(e) => setSearchStatus(e.target.value)}
              >
                <option value="">所有风险</option>
                <option value="已通过">已通过</option>
                <option value="已拒绝">已拒绝</option>
                <option value="待核查">待核查</option>
              </select>
              <select
                className="h-8 px-2 bg-white border border-slate-200 rounded text-[11px] font-bold text-slate-600 outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                value={searchStorageStatus} onChange={(e) => setSearchStorageStatus(e.target.value)}
              >
                <option value="">所有库状态</option>
                <option value="待处理">待处理</option>
                <option value="已入库">已入库</option>
                <option value="已拒绝">已拒绝</option>
              </select>
              
              <div className="flex gap-1.5 ml-auto">
                <button type="submit" className="h-8 px-4 bg-slate-800 text-white rounded text-[11px] font-bold hover:bg-slate-900 active:scale-95 transition-all">查询</button>
                <button type="button" onClick={handleReset} className="h-8 px-3 bg-white border border-slate-200 text-slate-500 rounded text-[11px] font-bold hover:bg-slate-50 transition-all">重置</button>
              </div>
            </form>
          </div>

          <div className="flex-1 overflow-y-auto relative min-h-0 custom-scrollbar">
            <table className="w-full text-left border-separate border-spacing-0">
              <thead className="sticky top-0 bg-white z-10 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">发票日期</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">单号</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">销售方</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200 text-right">金额</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center border-b border-slate-200">风险</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest text-right border-b border-slate-200">库状态</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">创建时间</th>
                  <th className="px-4 py-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-200">最后操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array(10).fill(0).map((_, i) => (
                    <tr key={i} className="animate-pulse"><td colSpan="8" className="px-4 py-4"><div className="h-6 bg-slate-50 rounded w-full"></div></td></tr>
                  ))
                ) : data.items.length === 0 ? (
                  <tr><td colSpan="8" className="px-4 py-20 text-center text-xs text-slate-400 font-medium italic">暂无符合条件的费用明细记录</td></tr>
                ) : (
                  data.items.map((item) => (
                    <tr 
                      key={item.id} 
                      onClick={() => setSelectedItem(item)}
                      className={`group cursor-pointer transition-all duration-150 relative ${
                        selectedItem?.id === item.id 
                          ? 'bg-indigo-50/80 shadow-[inset_3px_0_0_0_#6366f1]' 
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-4 py-3 text-[11px] font-medium text-slate-600 whitespace-nowrap">{item.date}</td>
                      <td className="px-4 py-3 text-[11px] font-mono text-slate-400">{item.invoice_number || '---'}</td>
                      <td className="px-4 py-3 text-[11px] text-slate-700 truncate max-w-[150px] font-medium">{item.merchant}</td>
                      <td className="px-4 py-3 text-[11px] font-bold text-slate-900 text-right">¥ {item.amount.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className={getStatusBadge(item.status)}>{item.status}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {renderWarehouseStatus(item)}
                      </td>
                      <td className="px-4 py-3 text-[10px] text-slate-400 whitespace-nowrap">{formatDateTime(item.created_at)}</td>
                      <td className="px-4 py-3 text-[10px] text-slate-400 whitespace-nowrap">{formatDateTime(item.updated_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="shrink-0 bg-slate-50/50 px-5 py-2.5 flex items-center justify-between border-t border-slate-200">
            <div className="flex items-center gap-4">
              <p className="text-[10px] font-bold text-slate-500 uppercase">
                第 <span className="text-slate-800">{currentPage}</span> 页 / 共 {data.pages} 页
              </p>
              <div className="h-3 w-px bg-slate-200"></div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                总计 <span className="text-slate-600">{data.total}</span> 条记录
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 text-[9px] font-bold text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 transition-all shadow-sm"
              >
                上一页
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, data.pages))}
                disabled={currentPage === data.pages}
                className="px-3 py-1 text-[9px] font-bold text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-30 transition-all shadow-sm"
              >
                下一页
              </button>
            </div>
          </div>
        </div>

        {/* Detail Panel */}
        <div className="w-[320px] shrink-0 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h2 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">AI 审计报告详情</h2>
            <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
          </div>
          <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
            {selectedItem ? (
              <div className="space-y-6 animate-in fade-in duration-300">
                <section>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-0.5">审计判定结果</label>
                  <div className={`p-4 rounded-lg border ${selectedItem.status === '已拒绝' ? 'bg-red-50/30 border-red-100/50 text-red-700/80' : 'bg-emerald-50/30 border-emerald-100/50 text-emerald-700/80'}`}>
                    <p className="text-[11px] font-bold leading-relaxed">{selectedItem.risk_reason || '未检测到明显的财务合规性风险。'}</p>
                  </div>
                </section>

                <section>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-0.5">专家点评</label>
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 italic relative">
                    <p className="text-[11px] text-slate-600 leading-relaxed font-medium">"{selectedItem.ai_comment || '系统正在深度分析...'}"</p>
                  </div>
                </section>

                <section className="pt-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-0.5">系统决策指标</label>
                  <div className="space-y-2.5 bg-slate-50/50 p-4 rounded-lg border border-slate-100">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-500">决策引擎结果:</span>
                      <span className="text-[10px] font-bold text-slate-700">{selectedItem.final_decision}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-slate-500">模型置信评分:</span>
                      <span className="text-[10px] font-bold text-slate-600">{(selectedItem.confidence * 100).toFixed(0)}%</span>
                    </div>
                    <p className="text-[9px] text-slate-400 font-medium leading-normal border-t border-slate-100 pt-2.5 mt-1">{selectedItem.decision_reason}</p>
                  </div>
                </section>

                {!selectedItem.is_confirmed ? (
                  <div className="flex flex-col gap-2 pt-2">
                    <button 
                      onClick={() => handleConfirm(selectedItem)}
                      disabled={confirming || rejecting}
                      className="w-full py-3 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-900 transition-all active:scale-[0.98] disabled:opacity-50 shadow-sm"
                    >
                      {confirming ? '正在处理...' : '确认入库 (ARCHIVE)'}
                    </button>
                    <button 
                      onClick={() => handleReject(selectedItem)}
                      disabled={confirming || rejecting}
                      className="w-full py-3 bg-white text-red-600 border border-red-200 rounded-lg text-xs font-bold hover:bg-red-50 transition-all active:scale-[0.98] disabled:opacity-50"
                    >
                      {rejecting ? '正在处理...' : '手动拒绝 (REJECT)'}
                    </button>
                  </div>
                ) : (
                 <div className="p-3 bg-slate-100 text-slate-500 rounded-lg text-center text-[10px] font-bold border border-slate-200 flex flex-col items-center gap-1">
                     <span>🔒 该单据已归档锁定</span>
                     <span className="text-[9px] opacity-60 italic">
                        库状态：{selectedItem.storage_status} | 风险状态：{selectedItem.status}
                     </span>
                   </div>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 grayscale opacity-40">
                <div className="text-4xl mb-4">📄</div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-loose">请选择一项<br/>查看详细审计报告</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
