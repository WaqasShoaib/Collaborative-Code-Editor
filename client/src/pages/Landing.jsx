import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MousePointer2,
  Terminal,
  Database,
  ArrowRight,
  GitBranch,
  Users,
} from "lucide-react";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

// ── Feature cards data ────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: MousePointer2,
    title: "Live cursors",
    desc: "See your teammates' cursors and selections update in real time as they type.",
    anim: "card-animate-1",
  },
  {
    icon: Terminal,
    title: "Run your code",
    desc: "Execute in 30+ languages. Output is shared with everyone in the room instantly.",
    anim: "card-animate-2",
  },
  {
    icon: Database,
    title: "Persistent rooms",
    desc: "Sessions are saved to the cloud. Come back anytime and pick up exactly where you left off.",
    anim: "card-animate-3",
  },
];

// ── Fake presence avatars for the hero strip ──────────────────────────────────
const FAKE_USERS = [
  { name: "Alex", color: "#6366f1" },
  { name: "Sam", color: "#10b981" },
  { name: "Mia", color: "#f59e0b" },
];

export default function Landing() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [joining, setJoining] = useState("");

  async function handleStartCoding() {
    setCreating(true);
    setError("");
    try {
      const res = await fetch(`${SERVER_URL}/api/rooms`, { method: "POST" });
      const data = await res.json();
      navigate(`/room/${data.roomId}`);
    } catch {
      setError("Could not reach the server. Is it running?");
      setCreating(false);
    }
  }

  function handleJoin(e) {
    e.preventDefault();
    const trimmed = joining.trim();
    if (!trimmed) return;
    // Accept a full URL like https://…/room/abc123 or just the bare ID
    const id = trimmed.includes("/room/")
      ? trimmed.split("/room/").pop().split("?")[0].split("#")[0]
      : trimmed;
    if (id) navigate(`/room/${id}`);
  }

  return (
    <div className="min-h-screen bg-[#0f1117] font-sans">
      {/* ── Navbar ──────────────────────────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 bg-[#0f1117] border-b border-[#2a2d3a] h-14 flex items-center px-6">
        <div className="max-w-5xl mx-auto w-full flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-[#6366f1] rounded-md flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-sm font-mono">
                {"</>"}
              </span>
            </div>
            <span className="font-semibold text-[#f1f5f9] text-[15px] tracking-tight">
              CodeSync
            </span>
          </div>
          {/* Nav links */}
          <div className="flex items-center gap-2">
            <a
              href="#features"
              className="text-[#64748b] hover:text-[#f1f5f9] text-sm px-3 py-1.5 rounded-lg transition-colors duration-150"
            >
              Features
            </a>
            <a
              href="#"
              className="flex items-center gap-1.5 text-[#64748b] hover:text-[#f1f5f9] text-sm px-3 py-1.5 rounded-lg transition-colors duration-150"
            >
              <GitBranch size={14} />
              GitHub
            </a>
          </div>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-6 pt-24 pb-20 text-center hero-animate">
        {/* Pill badge */}
        <div className="inline-flex items-center gap-2 bg-[#1a1d27] border border-[#2a2d3a] text-[#64748b] text-xs font-medium px-3 py-1.5 rounded-full mb-8 tracking-wide uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
          Free · No sign-up required
        </div>

        {/* Headline */}
        <h1 className="text-5xl font-bold text-[#f1f5f9] leading-[1.08] tracking-tight mb-6 max-w-2xl mx-auto">
          Code together,
          <br />
          in real time.
        </h1>

        {/* Subtitle */}
        <p className="text-lg text-[#64748b] max-w-[520px] mx-auto mb-10 leading-relaxed">
          Create a room, share the link, and write code with your team. Live
          cursors, instant sync, run code in 30+ languages.
        </p>

        {/* CTAs */}
        <div className="flex items-center justify-center gap-3 flex-wrap mb-6">
          <button
            onClick={handleStartCoding}
            disabled={creating}
            className="inline-flex items-center gap-2 bg-[#6366f1] hover:bg-[#4f46e5] active:scale-[0.97] text-white font-medium px-5 py-2.5 rounded-lg transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed text-sm"
          >
            {creating ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating…
              </>
            ) : (
              <>
                Start coding
                <ArrowRight size={15} />
              </>
            )}
          </button>
          <a
            href="#"
            className="inline-flex items-center gap-2 bg-transparent border border-[#2a2d3a] hover:bg-[#1a1d27] text-[#f1f5f9] font-medium px-5 py-2.5 rounded-lg transition-all duration-150 text-sm"
          >
            <GitBranch size={15} />
            View on GitHub
          </a>
        </div>

        {/* Error */}
        {error && <p className="text-[#ef4444] text-sm mb-4">{error}</p>}

        {/* Join existing room */}
        <div className="flex items-center justify-center gap-4 mb-10 max-w-sm mx-auto">
          <div className="flex-1 h-px bg-[#2a2d3a]" />
          <span className="text-[#64748b] text-xs whitespace-nowrap">
            or join existing
          </span>
          <div className="flex-1 h-px bg-[#2a2d3a]" />
        </div>
        <form
          onSubmit={handleJoin}
          className="flex gap-2 max-w-sm mx-auto mb-10"
        >
          <input
            value={joining}
            onChange={(e) => setJoining(e.target.value)}
            placeholder="Paste room ID or URL…"
            spellCheck={false}
            autoComplete="off"
            className="flex-1 bg-[#1a1d27] border border-[#2a2d3a] focus:border-[#6366f1] rounded-lg px-4 py-2 text-sm text-[#f1f5f9] placeholder-[#64748b] outline-none transition-colors duration-150"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#1a1d27] hover:bg-[#2a2d3a] border border-[#2a2d3a] text-[#f1f5f9] text-sm font-medium transition-colors duration-150 whitespace-nowrap"
          >
            Join →
          </button>
        </form>

        {/* Fake presence strip */}
        <div className="inline-flex items-center gap-3 bg-[#1a1d27] border border-[#2a2d3a] rounded-full px-4 py-2">
          <div className="flex -space-x-2">
            {FAKE_USERS.map((u) => (
              <div
                key={u.name}
                className="w-6 h-6 rounded-full border-2 border-[#1a1d27] flex items-center justify-center text-white text-[9px] font-bold"
                style={{ backgroundColor: u.color }}
                title={u.name}
              >
                {u.name[0]}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-[#64748b] text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
            3 people coding right now
          </div>
        </div>
      </section>

      {/* ── Feature cards ───────────────────────────────────────────────────── */}
      <section id="features" className="max-w-5xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc, anim }) => (
            <div
              key={title}
              className={`bg-[#1a1d27] border border-[#2a2d3a] rounded-xl p-6 ${anim}`}
            >
              <div className="w-8 h-8 rounded-lg bg-[#6366f1]/10 flex items-center justify-center mb-4">
                <Icon size={16} className="text-[#6366f1]" />
              </div>
              <h3 className="text-[15px] font-medium text-[#f1f5f9] mb-2">
                {title}
              </h3>
              <p className="text-[13px] text-[#64748b] leading-relaxed">
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Editor preview mockup ────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-6 pb-20">
        <div className="bg-[#1a1d27] border border-[#2a2d3a] rounded-xl overflow-hidden shadow-2xl">
          {/* Browser chrome bar */}
          <div className="bg-[#0f1117] border-b border-[#2a2d3a] h-9 flex items-center px-4 gap-2">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-[#ef4444]/50" />
              <div className="w-3 h-3 rounded-full bg-[#f59e0b]/50" />
              <div className="w-3 h-3 rounded-full bg-[#22c55e]/50" />
            </div>
            <div className="flex-1 flex justify-center">
              <div className="bg-[#1a1d27] border border-[#2a2d3a] rounded px-8 py-0.5 text-[11px] text-[#64748b] font-mono">
                codesync.app/room/xK9mP2qR7n
              </div>
            </div>
          </div>

          {/* Fake app navbar */}
          <div className="bg-[#0f1117] border-b border-[#2a2d3a] h-12 flex items-center justify-between px-4">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 bg-[#6366f1] rounded flex items-center justify-center">
                <span className="text-white font-bold text-[10px] font-mono">
                  {"</>"}
                </span>
              </div>
              <span className="text-[#f1f5f9] font-medium text-sm">
                CodeSync
              </span>
              <span className="text-[#2a2d3a] text-xs font-mono bg-[#1a1d27] border border-[#2a2d3a] px-2 py-0.5 rounded">
                xK9mP2qR7n
              </span>
            </div>
            {/* Fake avatars */}
            <div className="flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {FAKE_USERS.map((u) => (
                  <div
                    key={u.name}
                    className="w-6 h-6 rounded-full border-2 border-[#0f1117] flex items-center justify-center text-white text-[9px] font-bold"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.name[0]}
                  </div>
                ))}
              </div>
              <span className="text-xs text-[#64748b]">3 online</span>
            </div>
          </div>

          {/* Fake editor */}
          <div className="bg-[#0a0c12] font-mono text-sm p-6 min-h-[180px] leading-7">
            <div>
              <span className="text-[#8b5cf6]">function </span>
              <span className="text-[#60a5fa]">fibonacci</span>
              <span className="text-[#f1f5f9]">(</span>
              <span className="text-[#fb923c]">n</span>
              <span className="text-[#f1f5f9]">) {"{"}</span>
            </div>
            <div className="pl-6">
              <span className="text-[#8b5cf6]">if </span>
              <span className="text-[#f1f5f9]">(n {"<="} </span>
              <span className="text-[#4ade80]">1</span>
              <span className="text-[#f1f5f9]">) </span>
              <span className="text-[#8b5cf6]">return </span>
              <span className="text-[#fb923c]">n</span>
              <span className="text-[#f1f5f9]">;</span>
            </div>
            <div className="pl-6">
              <span className="text-[#8b5cf6]">return </span>
              <span className="text-[#60a5fa]">fibonacci</span>
              <span className="text-[#f1f5f9]">(n - </span>
              <span className="text-[#4ade80]">1</span>
              <span className="text-[#f1f5f9]">) + </span>
              <span className="text-[#60a5fa]">fibonacci</span>
              <span className="text-[#f1f5f9]">(n - </span>
              <span className="text-[#4ade80]">2</span>
              <span className="text-[#f1f5f9]">);</span>
            </div>
            <div>
              <span className="text-[#f1f5f9]">{"}"}</span>
            </div>
            <div className="mt-2">
              <span className="text-[#64748b]">// </span>
              <span className="text-[#64748b] italic">
                ← Alex is typing here
              </span>
              <span className="inline-block w-0.5 h-4 bg-[#6366f1] ml-0.5 animate-pulse align-middle" />
            </div>
          </div>

          {/* Fake output panel */}
          <div className="bg-[#1a1d27] border-t border-[#2a2d3a] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[#64748b] text-xs font-medium uppercase tracking-wide">
                Output
              </span>
              <span className="text-[10px] bg-[#0f1117] border border-[#2a2d3a] text-[#6366f1] px-2 py-0.5 rounded font-mono">
                javascript
              </span>
            </div>
            <span className="text-[11px] text-[#64748b]">Ran in 312ms</span>
          </div>
          <div className="bg-[#0a0c12] px-4 py-3 font-mono text-sm text-[#22c55e]">
            55
          </div>
        </div>
      </section>

      {/* ── CTA strip ───────────────────────────────────────────────────────── */}
      <section className="bg-[#1a1d27] border-y border-[#2a2d3a] py-16">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <h2 className="text-2xl font-semibold text-[#f1f5f9] mb-3">
            Ready to start coding?
          </h2>
          <p className="text-[#64748b] text-sm mb-8">
            No account needed. Just create a room and share the link.
          </p>
          <button
            onClick={handleStartCoding}
            disabled={creating}
            className="inline-flex items-center gap-2 bg-[#6366f1] hover:bg-[#4f46e5] active:scale-[0.97] text-white font-medium px-6 py-2.5 rounded-lg transition-all duration-150 disabled:opacity-60 text-sm"
          >
            {creating ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating room…
              </>
            ) : (
              <>
                Create a room <ArrowRight size={15} />
              </>
            )}
          </button>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer className="border-t border-[#2a2d3a] py-6 px-6">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-[#6366f1] rounded flex items-center justify-center">
              <span className="text-white font-bold text-[9px] font-mono">
                {"</>"}
              </span>
            </div>
            <span className="text-[#f1f5f9] font-medium text-sm">CodeSync</span>
          </div>
          <span className="text-[#64748b] text-sm">
            Built with ♥ by Your Name
          </span>
        </div>
      </footer>
    </div>
  );
}
