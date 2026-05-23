import { Play, ChevronDown, ChevronUp, Clock, Terminal } from "lucide-react";

// Language display names
const LANG_LABELS = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  python: "Python",
  rust: "Rust",
  go: "Go",
  html: "HTML",
  css: "CSS",
  json: "JSON",
};

export default function OutputPanel({
  result,
  running,
  language,
  onRun,
  collapsed,
  onToggle,
}) {
  const displayLang = result?.language ?? language;
  const langLabel = LANG_LABELS[displayLang] ?? displayLang;

  return (
    <div className="flex flex-col h-full bg-[#1a1d27] border-t border-[#2a2d3a] font-sans">
      {/* ── Header bar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 h-10 shrink-0 border-b border-[#2a2d3a]">
        {/* Left: label + language pill + collapse toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggle}
            className="flex items-center gap-1.5 text-[#64748b] hover:text-[#f1f5f9] transition-colors duration-150"
            title={collapsed ? "Expand output" : "Collapse output"}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span className="text-xs font-medium uppercase tracking-wider">
              Output
            </span>
          </button>

          {/* Language pill */}
          <span className="text-[10px] font-mono bg-[#0f1117] border border-[#2a2d3a] text-[#6366f1] px-2 py-0.5 rounded">
            {langLabel}
          </span>
        </div>

        {/* Right: execution time + Run button */}
        <div className="flex items-center gap-3">
          {/* Execution time badge — only shown after a run */}
          {result?.ms != null && !running && (
            <span className="flex items-center gap-1 text-[11px] text-[#64748b]">
              <Clock size={11} />
              Ran in {result.ms}ms
            </span>
          )}

          {/* Run button */}
          <button
            onClick={onRun}
            disabled={running}
            className="flex items-center gap-1.5 bg-[#6366f1] hover:bg-[#4f46e5] active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-all duration-150"
            title="Run code (Ctrl+Enter / ⌘+Enter)"
          >
            {running ? (
              <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Play size={12} fill="currentColor" />
            )}
            {running ? "Running…" : "Run"}
            {!running && (
              <span className="text-white/50 text-[10px] ml-0.5 hidden sm:inline">
                ⌘↵
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Output body (hidden when collapsed) ────────────────────────────── */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto bg-[#0a0c12] p-4 font-mono text-sm min-h-0">
          {/* Running state */}
          {running && (
            <div className="flex items-center gap-3 text-[#64748b]">
              <span className="output-spinner" />
              <span>Executing…</span>
            </div>
          )}

          {/* Idle state — no result yet */}
          {!running && result === null && (
            <div className="flex items-center gap-2 text-[#64748b]">
              <Terminal size={14} className="shrink-0" />
              <span>
                Press{" "}
                <kbd className="bg-[#1a1d27] border border-[#2a2d3a] text-[#f1f5f9] text-xs px-1.5 py-0.5 rounded">
                  ⌘↵
                </kbd>{" "}
                to run your code
              </span>
            </div>
          )}

          {/* Result */}
          {!running && result !== null && (
            <>
              {/* stderr */}
              {result.stderr && (
                <div className="text-[#ef4444] whitespace-pre-wrap break-words">
                  <span className="text-[#ef4444]/60 text-xs uppercase tracking-wide select-none">
                    Error:{" "}
                  </span>
                  {result.stderr}
                </div>
              )}

              {/* stdout */}
              {result.output && (
                <div className="text-[#f1f5f9] whitespace-pre-wrap break-words">
                  {result.stderr && (
                    <div className="my-2 border-t border-[#2a2d3a]" />
                  )}
                  {result.output}
                </div>
              )}

              {/* Empty output */}
              {!result.stderr && !result.output && (
                <span className="text-[#64748b]">No output</span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
