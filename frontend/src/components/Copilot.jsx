import { useState, useEffect, useRef } from 'react'
import { askCopilot, fetchChatSessions, createChatSession, fetchChatHistory, deleteChatSession } from '../api'
import ReactMarkdown from 'react-markdown'
import { toast } from 'react-hot-toast'

export default function Copilot({ confirm }) {
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [chat, setChat] = useState([])
  const [question, setQuestion] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const scrollRef = useRef(null)

  // 初始化获取会话列表
  useEffect(() => {
    loadSessions()
  }, [])

  // 切换会话时加载历史记录
  useEffect(() => {
    if (activeSessionId) {
      loadHistory(activeSessionId)
    } else {
      setChat([])
    }
  }, [activeSessionId])

  // 自动滚动到底部
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [chat, loading])

  const loadSessions = async () => {
    setSessionsLoading(true)
    try {
      const data = await fetchChatSessions()
      setSessions(data)
      if (data.length > 0 && !activeSessionId) {
        setActiveSessionId(data[0].id)
      }
    } catch (err) {
      toast.error('无法加载会话列表')
    } finally {
      setSessionsLoading(false)
    }
  }

  const loadHistory = async (sessionId) => {
    try {
      const history = await fetchChatHistory(sessionId)
      setChat(history)
    } catch (err) {
      toast.error('无法加载聊天记录')
    }
  }

  const handleNewChat = async () => {
    try {
      const newSession = await createChatSession('新会话')
      setSessions([newSession, ...sessions])
      setActiveSessionId(newSession.id)
      setChat([])
      setQuestion('')
    } catch (err) {
      toast.error('创建会话失败')
    }
  }

  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation()
    confirm('删除会话', '确定要删除该历史会话吗？删除后将无法找回。', async () => {
      try {
        await deleteChatSession(sessionId)
        const updatedSessions = sessions.filter(s => s.id !== sessionId)
        setSessions(updatedSessions)
        if (activeSessionId === sessionId) {
          setActiveSessionId(updatedSessions.length > 0 ? updatedSessions[0].id : null)
        }
        toast.success('会话已删除')
      } catch (err) {
        toast.error('删除失败')
      }
    })
  }

  const submitQuestion = async (q) => {
    if (!q.trim() || loading) return

    let currentSessionId = activeSessionId
    
    // 如果没有活动会话，先创建一个
    if (!currentSessionId) {
      try {
        const newSession = await createChatSession(q.substring(0, 20))
        currentSessionId = newSession.id
        setSessions([newSession, ...sessions])
        setActiveSessionId(currentSessionId)
      } catch (err) {
        toast.error('创建会话失败')
        return
      }
    }

    const userMsg = { role: 'user', content: q, created_at: new Date() }
    setChat((prev) => [...prev, userMsg])
    setQuestion('')
    setLoading(true)

    try {
      const data = await askCopilot(q, currentSessionId)
      const aiMsg = { role: 'ai', content: data.answer, created_at: new Date() }
      setChat((prev) => [...prev, aiMsg])
      
      // 更新侧边栏标题（如果是第一条消息）
      if (chat.length === 0) {
        loadSessions()
      }
    } catch (err) {
      const errMsg = { role: 'error', content: '抱歉，分析过程中出现了点问题。', created_at: new Date() }
      setChat((prev) => [...prev, errMsg])
    } finally {
      setLoading(false)
    }
  }

  const handleAsk = (e) => {
    e.preventDefault()
    submitQuestion(question)
  }

  return (
    <div className="flex h-full animate-in fade-in duration-500 bg-slate-50/20">
      {/* Sidebar: Session History */}
      <div className="w-64 border-r border-slate-200 bg-white flex flex-col shrink-0 shadow-sm">
        <div className="p-4 border-b border-slate-100">
          <button 
            onClick={handleNewChat}
            className="w-full py-2.5 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-900 transition-all flex items-center justify-center gap-2 shadow-sm active:scale-[0.98]"
          >
            <span className="text-base">+</span> 新建会话
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {sessionsLoading ? (
            <div className="p-4 space-y-3">
              {[1,2,3].map(i => <div key={i} className="h-10 bg-slate-50 rounded-md animate-pulse"></div>)}
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-8 text-center text-[10px] font-bold text-slate-300 uppercase tracking-widest leading-loose">
              暂无历史会话
            </div>
          ) : (
            sessions.map(s => (
              <div 
                key={s.id}
                onClick={() => setActiveSessionId(s.id)}
                className={`group relative p-3 rounded-lg cursor-pointer transition-all ${
                  activeSessionId === s.id 
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-100 shadow-sm' 
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs opacity-60">💬</span>
                  <p className="text-[11px] font-bold truncate pr-6">{s.title || '新会话'}</p>
                </div>
                <button 
                  onClick={(e) => handleDeleteSession(e, s.id)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded hover:bg-red-100 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all text-[10px]"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="p-4 bg-white/50 border-b border-slate-100 flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 bg-slate-800 rounded-lg flex items-center justify-center shadow-md">
            <span className="text-white text-sm">🤖</span>
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">AI Copilot 财务助手</h2>
            <p className="text-[9px] font-medium text-slate-400 uppercase tracking-widest mt-0.5">
              {activeSessionId ? `正在对话：${sessions.find(s => s.id === activeSessionId)?.title || '...'}` : '深度财务数据分析与趋势洞察'}
            </p>
          </div>
        </div>

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar"
        >
          {chat.length === 0 && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 opacity-60">
              <div className="text-5xl">📈</div>
              <p className="font-bold text-[11px] uppercase tracking-widest">请提问有关报销数据的问题，例如：</p>
              <div className="grid grid-cols-1 gap-2 w-full max-w-sm">
                {[
                  '本月有哪些风险拦截记录？', 
                  '哪个类别的费用支出频率最高？', 
                  '分析最近的报销是否存在异常。'
                ].map(q => (
                  <div 
                    key={q} 
                    onClick={() => submitQuestion(q)}
                    className="bg-white px-4 py-3 rounded-xl border border-slate-200 text-[11px] font-bold text-slate-500 text-center hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-100 cursor-pointer transition-all active:scale-95 shadow-sm"
                  >
                    “{q}”
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {chat.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in duration-300`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-5 py-3 shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-slate-800 text-white rounded-br-none'
                    : msg.role === 'error'
                    ? 'bg-red-50 text-red-600 border border-red-100 rounded-bl-none italic text-xs'
                    : 'bg-white text-slate-700 rounded-bl-none border border-slate-200'
                }`}
              >
                <div className="prose prose-sm max-w-none text-[12px] leading-relaxed font-medium">
                  {msg.role === 'ai' ? (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  ) : (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )}
                </div>
                <div className={`text-[8px] mt-1.5 opacity-40 font-bold uppercase tracking-tighter ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                  {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start animate-pulse">
              <div className="bg-white border border-slate-200 text-slate-400 rounded-2xl rounded-bl-none px-5 py-3 text-[10px] font-bold uppercase tracking-widest shadow-sm">
                AI 正在深度分析中...
              </div>
            </div>
          )}
        </div>

        <div className="p-6 pt-0 bg-transparent">
          <form onSubmit={handleAsk} className="relative max-w-4xl mx-auto">
            <input
              type="text"
              placeholder="向 AI 提问有关您报销数据的问题..."
              className="w-full pl-6 pr-16 py-4 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none shadow-md transition-all text-xs font-bold placeholder:text-slate-300"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="absolute right-2.5 top-2.5 w-10 h-10 bg-slate-800 text-white rounded-xl hover:bg-slate-900 disabled:bg-slate-200 transition-all shadow-lg active:scale-95 flex items-center justify-center border border-slate-700"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 10l7-7m0 0l7 7m-7-7v18" />
              </svg>
            </button>
          </form>
          <p className="text-[9px] text-center text-slate-400 mt-3 font-bold uppercase tracking-widest opacity-60">AI 助手可能会产生错误，请核实重要财务信息。</p>
        </div>
      </div>
    </div>
  )
}
