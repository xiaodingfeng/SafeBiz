export default function Navbar({ page, setPage, onLogout, user }) {
  const isAdmin = user?.is_admin || false

  const menuItems = [
    { id: 'workbench', label: '🖥️ 工作台', active: ['upload', 'dashboard'], show: true },
    { id: 'copilot', label: '🤖 AI 助手', active: ['copilot'], show: true },
    { id: 'governance', label: '⚖️ 治理中心', active: ['rules', 'admin'], show: true },
  ]

  return (
    <nav className="h-14 bg-slate-900 text-slate-300 px-6 flex items-center justify-between shadow-md z-50 flex-shrink-0">
      <div className="flex items-center gap-4">
        <div className="w-7 h-7 bg-indigo-500 rounded flex items-center justify-center shadow-sm">
          <span className="text-white text-[10px] font-black tracking-tighter">SB</span>
        </div>
        <div>
          <h1 className="text-xs font-bold text-white tracking-tight uppercase">SafeBiz 智能风控系统</h1>
          <p className="text-[9px] text-slate-400 font-medium tracking-widest uppercase opacity-80">Audit Management Console</p>
        </div>
      </div>

      <div className="flex items-center gap-8">
        <div className="flex gap-1">
          {menuItems.filter(i => i.show).map((item) => {
            const isActive = item.active.includes(page)
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.active[0])}
                className={`px-4 py-1.5 rounded-md text-[11px] font-bold transition-all duration-200 ${
                  isActive
                    ? 'bg-slate-800 text-white shadow-inner'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="h-4 w-px bg-slate-700"></div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block leading-none">
            <p className="text-[11px] font-bold text-slate-200">{user?.email?.split('@')[0]}</p>
            <p className="text-[9px] text-slate-500 font-medium mt-1 uppercase tracking-tighter">{isAdmin ? '系统管理员' : '标准用户'}</p>
          </div>
          <button
            onClick={onLogout}
            className="w-8 h-8 flex items-center justify-center rounded bg-slate-800 text-slate-400 hover:bg-red-900/50 hover:text-red-400 transition-all border border-slate-700 active:scale-95"
            title="退出系统"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </nav>
  )
}
