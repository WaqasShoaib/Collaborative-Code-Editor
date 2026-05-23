import { Share2, Wifi, WifiOff, Users, ChevronDown } from "lucide-react";

const LANGUAGES = [
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "python", label: "Python" },
  { value: "rust", label: "Rust" },
  { value: "go", label: "Go" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "json", label: "JSON" },
];

export default function Toolbar({
  roomId,
  language,
  onLanguageChange,
  users,
  localUser,
  connected,
  onShare,
  onClearIdentity,
}) {
  const initial = localUser?.userName?.[0]?.toUpperCase() ?? "?";

  return (
    <header className="flex items-center justify-between px-4 bg-[#0f1117] border-b border-[#2a2d3a] shrink-0 h-14 gap-3 font-sans">
      {/* ── Left: brand + room ID ─────────────────────────────────────────── */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Logo mark */}
        <div className="w-7 h-7 bg-[#6366f1] rounded-md flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-[11px] font-mono select-none">
            {"</>"}
          </span>
        </div>
        <span className="font-semibold text-[#f1f5f9] text-[15px] tracking-tight hidden sm:block">
          CodeSync
        </span>

        {/* Room ID chip */}
        {roomId && (
          <span className="hidden sm:flex items-center text-[11px] text-[#64748b] bg-[#1a1d27] border border-[#2a2d3a] px-2.5 py-1 rounded-lg font-mono truncate max-w-[140px]">
            {roomId}
          </span>
        )}
      </div>

      {/* ── Centre: language selector ─────────────────────────────────────── */}
      <div className="flex items-center">
        <div className="relative">
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="appearance-none bg-[#1a1d27] border border-[#2a2d3a] hover:border-[#6366f1] focus:border-[#6366f1] text-[#f1f5f9] text-xs rounded-lg pl-3 pr-8 py-1.5 outline-none cursor-pointer transition-colors duration-150"
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={12}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] pointer-events-none"
          />
        </div>
      </div>

      {/* ── Right: status indicators + share + avatar ─────────────────────── */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Connection pill */}
        <span
          className={`hidden sm:flex items-center gap-1.5 text-xs ${connected ? "text-[#22c55e]" : "text-[#ef4444]"}`}
        >
          {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
          {connected ? "Live" : "Offline"}
        </span>

        {/* User count */}
        <span className="hidden sm:flex items-center gap-1.5 text-xs text-[#64748b] bg-[#1a1d27] border border-[#2a2d3a] px-2.5 py-1 rounded-lg">
          <Users size={12} />
          {users.length} online
        </span>

        {/* Share button */}
        <button
          onClick={onShare}
          className="flex items-center gap-1.5 text-xs font-medium bg-[#1a1d27] hover:bg-[#2a2d3a] border border-[#2a2d3a] text-[#f1f5f9] px-3 py-1.5 rounded-lg transition-colors duration-150"
        >
          <Share2 size={13} />
          <span className="hidden sm:inline">Share</span>
        </button>

        {/* Username avatar + "Not you?" */}
        {localUser && (
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold select-none flex-shrink-0"
              style={{ backgroundColor: localUser.color }}
              title={localUser.userName}
            >
              {initial}
            </div>
            {onClearIdentity && (
              <button
                onClick={onClearIdentity}
                className="text-[#64748b] hover:text-[#f1f5f9] text-xs transition-colors duration-150 hidden md:inline"
                title="Change display name"
              >
                Not you?
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
