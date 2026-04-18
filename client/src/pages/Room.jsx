import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import useSocket from '../hooks/useSocket';
import Editor from '../components/Editor';
import Toolbar from '../components/Toolbar';
import Presence from '../components/Presence';

// ── Random user identity ──────────────────────────────────────────────────────

const ADJECTIVES = ['Teal','Amber','Coral','Jade','Slate','Rose','Cyan','Gold','Lime','Plum'];
const NOUNS      = ['Fox','Bear','Wolf','Hawk','Lynx','Owl','Deer','Crow','Mink','Hare'];
const COLORS     = [
  '#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6',
  '#ec4899','#06b6d4','#84cc16','#f97316','#6366f1',
];

function randomUser() {
  const adj   = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun  = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  return {
    userId:   crypto.randomUUID(),
    userName: `${adj} ${noun}`,
    color,
  };
}

// Keep identity stable across re-renders in the same tab via sessionStorage
function getLocalUser() {
  try {
    const stored = sessionStorage.getItem('collab-user');
    if (stored) return JSON.parse(stored);
  } catch {}
  const user = randomUser();
  sessionStorage.setItem('collab-user', JSON.stringify(user));
  return user;
}

// ─────────────────────────────────────────────────────────────────────────────

export default function Room() {
  const { roomId }   = useParams();
  const navigate     = useNavigate();
  const localUser    = useRef(getLocalUser()).current;

  const [content,  setContent]  = useState('');
  const [language, setLanguage] = useState('javascript');
  const [users,    setUsers]    = useState([]);
  const [cursors,  setCursors]  = useState({});   // userId → cursor data
  const [loading,  setLoading]  = useState(true);
  const [toast,    setToast]    = useState('');

  const { socket, connected } = useSocket(roomId, localUser, {
    onRoomJoined({ content, language, users }) {
      setContent(content);
      setLanguage(language);
      setUsers(users);
      setLoading(false);
    },
    onCodeUpdate({ content }) {
      setContent(content);
    },
    onLanguageUpdate({ language }) {
      setLanguage(language);
    },
    onUserJoined(user) {
      setUsers((prev) => {
        if (prev.find((u) => u.userId === user.userId)) return prev;
        return [...prev, user];
      });
    },
    onUserLeft({ userId }) {
      setUsers((prev) => prev.filter((u) => u.userId !== userId));
      setCursors((prev) => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
    },
    onCursorUpdate(data) {
      setCursors((prev) => ({ ...prev, [data.userId]: data }));
    },
  });

  // ── Share / copy URL ────────────────────────────────────────────────────────

  function handleShare() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setToast('Copied!');
      setTimeout(() => setToast(''), 2000);
    });
  }

  // ── Language change (local + broadcast) ─────────────────────────────────────

  function handleLanguageChange(lang) {
    setLanguage(lang);
    socket?.emit('language-change', { roomId, language: lang });
  }

  // ── Invalid room guard ───────────────────────────────────────────────────────

  useEffect(() => {
    if (!roomId || roomId.length < 3) navigate('/');
  }, [roomId, navigate]);

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-screen bg-[#0d1117] overflow-hidden">
      {/* Toolbar */}
      <Toolbar
        roomId={roomId}
        language={language}
        onLanguageChange={handleLanguageChange}
        users={users}
        localUser={localUser}
        connected={connected}
        onShare={handleShare}
      />

      {/* Presence avatars (mobile-friendly row under toolbar) */}
      <div className="flex items-center px-4 py-1.5 bg-[#161b22] border-b border-[#21262d]">
        <Presence users={users} localUser={localUser} />
      </div>

      {/* Editor area */}
      <div className="flex-1 relative overflow-hidden">
        {loading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0d1117]">
            <div className="flex flex-col items-center gap-4 text-[#8b949e]">
              <span className="animate-spin w-8 h-8 border-4 border-[#30363d] border-t-[#58a6ff] rounded-full inline-block" />
              <span className="text-sm">Loading session…</span>
            </div>
          </div>
        ) : (
          <Editor
            roomId={roomId}
            socket={socket}
            content={content}
            setContent={setContent}
            language={language}
            localUser={localUser}
            remoteCursors={cursors}
          />
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="toast-enter fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#238636] text-white text-sm font-medium px-5 py-2.5 rounded-full shadow-lg z-50">
          ✅ {toast}
        </div>
      )}
    </div>
  );
}
