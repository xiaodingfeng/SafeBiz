import { useState, useRef, useEffect } from 'react'
import { toast } from 'react-hot-toast'
import { uploadExpense, confirmBatchExpenses, confirmExpense, rejectExpense } from '../api'

const STATUS_STYLES = {
  '已通过': 'bg-emerald-50/50 text-emerald-600/80 border-emerald-100/50',
  '已拒绝': 'bg-red-50/50 text-red-500/80 border-red-100/50',
  '待核查':  'bg-amber-50/50 text-amber-600/80 border-amber-100/50',
}

function Row({ label, value, highlight }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</span>
      <span className={`text-[11px] font-bold truncate max-w-[180px] ${highlight ? 'text-red-500/80' : 'text-slate-700'}`}>{value}</span>
    </div>
  )
}

export default function Upload({ confirm }) {
  const [files, setFiles] = useState([])
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [progress, setProgress] = useState({}) // { index: 'pending' | 'processing' | 'done' | 'error' }
  const inputRef = useRef()

  const handleFiles = (fList) => {
    const newFiles = Array.from(fList).filter(f => {
      const allowed = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
      return allowed.includes(f.type)
    })
    if (newFiles.length === 0) {
      toast.error('仅支持 JPEG, PNG 或 PDF 文件。')
      return
    }
    const updatedFiles = [...files, ...newFiles].slice(0, 10)
    setFiles(updatedFiles)
    setResults([]) 
    // Initialize progress
    const newProgress = {}
    updatedFiles.forEach((_, i) => { newProgress[i] = 'pending' })
    setProgress(newProgress)
    
    // Reset input value to allow re-uploading same files
    if (inputRef.current) inputRef.current.value = ''
  }

  const clearQueue = () => {
    setFiles([])
    setResults([])
    setProgress({})
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleSubmit = async () => {
    if (files.length === 0) return
    setLoading(true)
    const newResults = new Array(files.length).fill(null)
    
    for (let i = 0; i < files.length; i++) {
      if (results[i]) continue; 
      
      setProgress(prev => ({ ...prev, [i]: 'processing' }))
      try {
        const res = await uploadExpense(files[i])
        newResults[i] = res
        setProgress(prev => ({ ...prev, [i]: 'done' }))
        setResults([...newResults]) 
        if (i === 0 || !selectedIdx) setSelectedIdx(i)
      } catch (err) {
        setProgress(prev => ({ ...prev, [i]: 'error' }))
        toast.error(`${files[i].name} 解析失败`)
      }
    }
    
    toast.success('队列解析处理完毕')
    setLoading(false)
  }

  const handleSingleConfirm = async (idx) => {
    const item = results[idx]
    if (!item || item.is_confirmed || confirming) return
    setConfirming(true)
    try {
      await confirmExpense(item.id)
      const updatedResults = [...results]
      // DO NOT change 'status' here either
      updatedResults[idx] = { ...item, is_confirmed: true, storage_status: '已入库' }
      setResults(updatedResults)
      toast.success('确认入库成功')
    } catch (err) {
      toast.error('入库失败')
    } finally {
      setConfirming(false)
    }
  }

  const handleSingleReject = async (idx) => {
    const item = results[idx]
    if (!item || item.is_confirmed || confirming) return

    confirm('取消入库', '确定要取消入库并拒绝该单据吗？该操作将使单据进入“已拒绝”归档状态。', async () => {
      setConfirming(true)
      try {
        console.log('Attempting to reject expense:', item.id)
        const res = await rejectExpense(item.id)
        console.log('Reject response:', res)

        setResults(prev => {
          const updated = [...prev]
          updated[idx] = { ...item, is_confirmed: true, storage_status: '已拒绝' }
          return updated
        })
        toast.success('已拒绝入库')
      } catch (err) {
        console.error('Reject operation failed details:', err)
        const detail = err.response?.data?.detail || '操作失败'
        toast.error(detail)
      } finally {
        setConfirming(false)
      }
    })
  }

  const handleBatchConfirm = async () => {
    const idsToConfirm = results.filter(r => r && !r.is_confirmed).map(r => r.id)
    if (idsToConfirm.length === 0) return
    setConfirming(true)
    try {
      await confirmBatchExpenses(idsToConfirm)
      setResults(prev => prev.map(r => r ? { ...r, is_confirmed: true, storage_status: '已入库', status: '已通过' } : r))
      toast.success('选中单据已全部入库')
    } catch (err) {
      toast.error('批量入库失败')
    } finally {
      setConfirming(false)
    }
  }

  const currentResult = results[selectedIdx]
  const isDuplicate = currentResult?.risk_reason?.includes('重复') || currentResult?.risk_reason?.includes('拦截')

  return (
    <div className="h-full flex items-center justify-center p-6 pt-12 overflow-hidden animate-in fade-in duration-500 bg-slate-50/30">
      <div className="w-full max-w-5xl h-[580px] flex gap-6">
        
        {/* Left Column */}
        <div className="flex-1 flex flex-col gap-5 min-w-0">
          <div className="shrink-0 px-1">
            <h1 className="text-lg font-bold text-slate-800 tracking-tight">智能费用识别工作台</h1>
            <p className="text-[10px] font-medium text-slate-400 mt-1 uppercase tracking-widest">支持多单并发 OCR 解析与 AI 实时审计</p>
          </div>

          <div 
            onClick={() => !loading && results.length === 0 && inputRef.current.click()}
            className={`shrink-0 h-28 border-2 border-dashed rounded-xl flex flex-col items-center justify-center transition-all duration-300 ${
              loading ? 'border-slate-100 bg-slate-50/50 cursor-wait' :
              results.length > 0 ? 'border-slate-100 bg-slate-50/50 cursor-default opacity-60' : 
              'border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 cursor-pointer shadow-sm group'
            }`}
          >
            <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
            <div className={`text-2xl mb-1.5 transition-transform group-hover:scale-110 ${loading ? 'animate-bounce text-indigo-500' : 'text-slate-300'}`}>📁</div>
            <p className="text-[11px] font-bold text-slate-500 text-center px-6 leading-relaxed">
              {loading ? '正在解析任务...' : results.length > 0 ? '任务已处理，请清空后继续' : '点击此处 或 拖拽发票文件至此 (支持批量上传)'}
            </p>
          </div>

          <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col min-h-0">
            <div className="px-5 py-3 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                 <span className="w-1.5 h-1.5 bg-slate-400 rounded-full"></span>
                 待处理队列 ({files.length}/10)
              </span>
              {files.length > 0 && !loading && (
                <button onClick={clearQueue} className="text-[10px] font-bold text-slate-400 hover:text-red-500 transition-colors">清空队列</button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar border-b border-slate-50">
              {files.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-[11px] font-bold text-slate-300 italic opacity-60">
                   等待任务加入...
                </div>
              ) : (
                files.map((f, i) => (
                  <div 
                    key={i} 
                    onClick={() => results[i] && setSelectedIdx(i)}
                    className={`flex items-center justify-between p-3 rounded-lg transition-all duration-200 border ${
                      selectedIdx === i && results[i] ? 'bg-slate-800 border-slate-800 text-white shadow-md' : 
                      'bg-white border-slate-100 hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-3 truncate">
                      <div className={`w-8 h-8 rounded flex items-center justify-center text-sm shrink-0 ${selectedIdx === i && results[i] ? 'bg-white/10' : 'bg-slate-50 text-slate-400 border border-slate-100'}`}>
                        {progress[i] === 'done' ? '📄' : progress[i] === 'processing' ? '⏳' : progress[i] === 'error' ? '❌' : '📁'}
                      </div>
                      <div className="truncate">
                        <p className="text-[11px] font-bold truncate leading-none mb-1.5">{f.name}</p>
                        <p className={`text-[9px] font-medium uppercase tracking-widest ${selectedIdx === i && results[i] ? 'text-slate-400' : 'text-slate-400'}`}>
                          {progress[i] === 'processing' ? '正在识别' : progress[i] === 'done' ? '完成' : progress[i] === 'error' ? '失败' : '等待'}
                        </p>
                      </div>
                    </div>
                    {results[i] && (
                      <div className="flex items-center gap-2">
                        {results[i].is_confirmed && <span className="text-[10px]">✅</span>}
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                          selectedIdx === i ? 'bg-white/10 text-white border-white/20' : STATUS_STYLES[results[i].status]
                        }`}>
                          {results[i].status}
                        </span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex gap-3 shrink-0">
            <button 
              onClick={handleSubmit} 
              disabled={files.length === 0 || loading || results.filter(r => r).length === files.length}
              className="flex-1 h-10 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-900 transition-all active:scale-[0.98] flex items-center justify-center shadow-sm"
            >
              {loading ? 'AI 正在解析中...' : '开始识别'}
            </button>
            {results.some(r => r) && (
              <button 
                onClick={handleBatchConfirm}
                disabled={confirming || results.every(r => !r || r.is_confirmed)}
                className="flex-1 h-10 bg-emerald-600/70 text-white rounded-lg text-xs font-bold hover:bg-emerald-600 transition-all active:scale-[0.98] flex items-center justify-center shadow-sm border border-emerald-600/10"
              >
                {confirming ? '归档中...' : '批量确认入库'}
              </button>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="w-[360px] bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col overflow-hidden shrink-0">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">审计报告详情</span>
            {currentResult && (
              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${STATUS_STYLES[currentResult.status]}`}>
                {currentResult.status}
              </span>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            {currentResult ? (
              <div className="space-y-5 animate-in fade-in duration-300">
                <div className="space-y-0.5">
                  <Row label="发票号码" value={currentResult.invoice_number || '---'} />
                  <Row label="销售方"   value={currentResult.merchant} />
                  <Row label="合计金额" value={`¥ ${currentResult.amount.toFixed(2)}`} highlight={currentResult.amount > 1000} />
                  <Row label="开票日期" value={currentResult.date} />
                  <Row label="费用类别" value={currentResult.category.toUpperCase()} />
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2 px-0.5">AI 审计点评</label>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg italic">
                    <p className="text-[11px] text-slate-600 leading-relaxed font-medium">"{currentResult.ai_comment}"</p>
                  </div>
                </div>

                {currentResult.risk_reason && (
                  <div className="pt-1">
                    <label className="text-[10px] font-bold text-red-400 uppercase tracking-widest block mb-2 px-0.5">合规风险提示</label>
                    <div className="p-4 bg-red-50/30 rounded-lg border border-red-100/50">
                       <p className="text-[11px] font-bold text-red-500/80 leading-relaxed">{currentResult.risk_reason}</p>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-40 grayscale p-10">
                <div className="text-5xl mb-4">📄</div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-loose">请选择一项单据<br/>查看分析详情</p>
              </div>
            )}
          </div>

          <div className="p-5 bg-slate-50 border-t border-slate-100">
            {currentResult ? (
              currentResult.is_confirmed ? (
                <div className="w-full h-10 bg-emerald-50/50 text-emerald-600 rounded-lg text-[10px] font-bold uppercase flex items-center justify-center border border-emerald-100 tracking-widest">
                  {currentResult.storage_status === '已拒绝' ? '❌ 已拒绝入库' : '✅ 已完成归档'}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {isDuplicate && (
                    <div className="p-2.5 bg-amber-50/50 text-[9px] text-amber-700 font-bold rounded-lg border border-amber-100/50 flex items-start gap-2">
                      <span className="text-xs">⚠️</span>
                      <span>该单据可能存在重复，继续将标记为异常记录。</span>
                    </div>
                  )}
                  <button 
                    onClick={() => handleSingleConfirm(selectedIdx)}
                    disabled={confirming}
                    className={`w-full h-10 rounded-lg text-[10px] font-bold uppercase tracking-widest shadow-sm transition-all active:scale-[0.97] flex items-center justify-center border ${
                      isDuplicate ? 'bg-amber-500/70 text-white border-amber-600/50' : 'bg-slate-800 text-white border-slate-900 hover:bg-slate-900'
                    }`}
                  >
                    {confirming ? '处理中...' : isDuplicate ? '强制入库 (FORCE)' : '确认入库 (ARCHIVE)'}
                  </button>
                  <button 
                    onClick={() => handleSingleReject(selectedIdx)}
                    disabled={confirming}
                    className="w-full h-10 bg-white text-red-600 border border-red-200 rounded-lg text-[10px] font-bold uppercase tracking-widest hover:bg-red-50 transition-all active:scale-[0.97] flex items-center justify-center shadow-sm"
                  >
                    取消入库 (REJECT)
                  </button>
                </div>
              )
            ) : (
              <div className="w-full h-10 bg-white text-slate-300 rounded-lg text-[10px] font-bold uppercase flex items-center justify-center border border-slate-100 tracking-widest">
                等待操作
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
