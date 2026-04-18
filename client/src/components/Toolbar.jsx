const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python',     label: 'Python'     },
  { value: 'rust',       label: 'Rust'       },
  { value: 'go',         label: 'Go'         },
  { value: 'html',       label: 'HTML'       },
  { value: 'css',        label: 'CSS'        },
  { value: 'json',       label: 'JSON'       },
];

export default function Toolbar({
  roomId,
  language,
  onLanguageChange,
  users,
  localUser,
  connected,
  onShare,
}) {
  return (
    <header className="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[#30363d] shrink-0 gap-3 flex-wrap">
      {/* Left: Brand + room ID */}
      <div className="flex items-center gap-3">
        <span className="text-xl">🖊️</span>
        <span className="font-bold text-white text-sm tracking-wide">CodeCollab</span>
        <span className="hidden sm:flex items-center gap-1.5 text-xs text-[#8b949e] bg-[#21262d] px-2.5 py-1 rounded-lg border border-[#30363d]">
          <span className="font-mono">{roomId}</span>
        </span>
      </div>

      {/* Centre: Language selector */}
      <div className="flex items-center gap-2">
        <select
          value={language}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="bg-[#21262d] border border-[#30363d] text-[#e6edf3] text-xs rounded-lg px-3 py-1.5 outline-none cursor-pointer hover:border-[#58a6ff] transition-colors focus:border-[#58a6ff]"
        >
          {LANGUAGES.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </div>

      {/* Right: status + share */}
      <div className="flex items-center gap-3">
        {/* Connection indicator */}
        <span className={`flex items-center gap-1.5 text-xs ${connected ? 'text-[#3fb950]' : 'text-[#f85149]'}`}>
          <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[#3fb950]' : 'bg-[#f85149]'} animate-pulse`} />
          {connected ? 'Live' : 'Offline'}
        </span>

        {/* User count */}
        <span className="text-xs text-[#8b949e] bg-[#21262d] px-2.5 py-1 rounded-lg border border-[#30363d]">
          👥 {users.length} online
        </span>

        {/* Share button */}
        <button
          onClick={onShare}
          className="flex items-center gap-1.5 text-xs font-medium bg-[#238636] hover:bg-[#2ea043] text-white px-3 py-1.5 rounded-lg transition-colors"
        >
          🔗 Share
        </button>
      </div>
    </header>
  );
}
