import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export default function Home() {
  const navigate = useNavigate();
  const [joining, setJoining] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError]     = useState('');

  async function handleNewRoom() {
    setCreating(true);
    setError('');
    try {
      const res  = await fetch(`${SERVER_URL}/api/rooms`, { method: 'POST' });
      const data = await res.json();
      navigate(`/room/${data.roomId}`);
    } catch {
      setError('Could not reach the server. Is it running?');
      setCreating(false);
    }
  }

  function handleJoin(e) {
    e.preventDefault();
    const trimmed = joining.trim();
    if (!trimmed) return;
    // Accept either a full URL or just the roomId
    const id = trimmed.includes('/room/')
      ? trimmed.split('/room/').pop()
      : trimmed;
    navigate(`/room/${id}`);
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0d1117] px-4">
      {/* Logo / Hero */}
      <div className="mb-10 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <span className="text-5xl">🖊️</span>
          <h1 className="text-4xl font-bold text-white tracking-tight">CodeCollab</h1>
        </div>
        <p className="text-[#8b949e] text-lg max-w-md">
          A real-time collaborative code editor. Create a room, share the link,
          and code together — no login required.
        </p>
      </div>

      {/* Card */}
      <div className="w-full max-w-md bg-[#161b22] border border-[#30363d] rounded-2xl p-8 shadow-2xl">
        {/* New Room */}
        <button
          onClick={handleNewRoom}
          disabled={creating}
          className="w-full py-3 px-6 rounded-xl bg-[#238636] hover:bg-[#2ea043] text-white font-semibold text-base transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {creating ? (
            <>
              <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
              Creating room…
            </>
          ) : (
            <>✨ New Room</>
          )}
        </button>

        <div className="flex items-center gap-4 my-6">
          <div className="flex-1 h-px bg-[#30363d]" />
          <span className="text-[#8b949e] text-sm">or join existing</span>
          <div className="flex-1 h-px bg-[#30363d]" />
        </div>

        {/* Join Room */}
        <form onSubmit={handleJoin} className="flex gap-2">
          <input
            value={joining}
            onChange={(e) => setJoining(e.target.value)}
            placeholder="Paste room ID or URL…"
            className="flex-1 bg-[#0d1117] border border-[#30363d] focus:border-[#58a6ff] rounded-xl px-4 py-2.5 text-sm text-white placeholder-[#484f58] outline-none transition-colors"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#21262d] hover:bg-[#30363d] text-white text-sm font-medium transition-colors border border-[#30363d]"
          >
            Join →
          </button>
        </form>

        {error && (
          <p className="mt-4 text-center text-sm text-red-400">{error}</p>
        )}
      </div>

      {/* Features */}
      <div className="mt-12 grid grid-cols-3 gap-6 max-w-lg w-full text-center">
        {[
          { icon: '⚡', label: 'Real-time sync' },
          { icon: '👥', label: 'Live cursors' },
          { icon: '💾', label: 'Auto-saved' },
        ].map(({ icon, label }) => (
          <div key={label} className="flex flex-col items-center gap-2">
            <span className="text-2xl">{icon}</span>
            <span className="text-[#8b949e] text-sm">{label}</span>
          </div>
        ))}
      </div>

      <p className="mt-10 text-[#484f58] text-xs">
        Powered by Monaco · Socket.io · MongoDB
      </p>
    </div>
  );
}
