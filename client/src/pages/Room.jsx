import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import useSocket from "../hooks/useSocket";
import useIdentity from "../hooks/useIdentity";
import useCodeRunner from "../hooks/useCodeRunner";
import Editor from "../components/Editor";
import Toolbar from "../components/Toolbar";
import Presence from "../components/Presence";
import UsernameModal from "../components/UsernameModal";
import OutputPanel from "../components/OutputPanel";

// ── Stable userId per browser tab ────────────────────────────────────────────
function getTabUserId() {
  try {
    const stored = sessionStorage.getItem("codesync-uid");
    if (stored) return stored;
  } catch {}
  const id = crypto.randomUUID();
  try {
    sessionStorage.setItem("codesync-uid", id);
  } catch {}
  return id;
}

export default function Room() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  // ── Identity ──────────────────────────────────────────────────────────────
  const { username, color, setUsername, clearUsername } = useIdentity();
  const [showModal, setShowModal] = useState(!username);
  const userId = useRef(getTabUserId()).current;

  // localUser is null until the user has entered a display name
  const localUser = username ? { userId, userName: username, color } : null;

  // ── Editor / room state ───────────────────────────────────────────────────
  const [content, setContent] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [users, setUsers] = useState([]);
  const [cursors, setCursors] = useState({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // ── Split-pane state ──────────────────────────────────────────────────────
  const [splitRatio, setSplitRatio] = useState(0.65);
  const [outputCollapsed, setOutputCollapsed] = useState(true);
  const containerRef = useRef(null);
  const isDragging = useRef(false);

  // ── Code runner ───────────────────────────────────────────────────────────
  const {
    run,
    result: runResult,
    running,
    setExternalResult,
  } = useCodeRunner();

  // ── Socket ────────────────────────────────────────────────────────────────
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
      setUsers((prev) =>
        prev.find((u) => u.userId === user.userId) ? prev : [...prev, user],
      );
    },
    onUserLeft({ userId }) {
      setUsers((prev) => prev.filter((u) => u.userId !== userId));
      setCursors((prev) => {
        const n = { ...prev };
        delete n[userId];
        return n;
      });
    },
    onCursorUpdate(data) {
      setCursors((prev) => ({ ...prev, [data.userId]: data }));
    },
    onRunResult(data) {
      setExternalResult(data);
      setOutputCollapsed(false);
    },
  });

  // ── Run handler ───────────────────────────────────────────────────────────
  const handleRun = useCallback(async () => {
    setOutputCollapsed(false);
    const result = await run(content, language);
    if (result && socket) {
      socket.emit("run-result", { roomId, ...result });
    }
  }, [run, content, language, socket, roomId]);

  // ── Keyboard shortcut: Ctrl+Enter / ⌘+Enter ──────────────────────────────
  useEffect(() => {
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleRun();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleRun]);

  // ── Drag-handle resize ────────────────────────────────────────────────────
  useEffect(() => {
    function onMouseMove(e) {
      if (!isDragging.current || !containerRef.current) return;
      const { top, height } = containerRef.current.getBoundingClientRect();
      const ratio = (e.clientY - top) / height;
      setSplitRatio(Math.max(0.25, Math.min(0.85, ratio)));
    }
    function onMouseUp() {
      isDragging.current = false;
    }
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  // ── Helpers ───────────────────────────────────────────────────────────────
  function handleShare() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setToast("Link copied!");
      setTimeout(() => setToast(""), 2000);
    });
  }

  function handleLanguageChange(lang) {
    setLanguage(lang);
    socket?.emit("language-change", { roomId, language: lang });
  }

  function handleUsernameSubmit(name) {
    setUsername(name);
    setShowModal(false);
    setLoading(true); // reset so spinner shows while re-joining
  }

  function handleClearIdentity() {
    clearUsername();
    setShowModal(true);
    setLoading(true);
    setUsers([]);
    setCursors({});
  }

  // ── Route guard ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!roomId || roomId.length < 3) navigate("/");
  }, [roomId, navigate]);

  // ─────────────────────────────────────────────────────────────────────────

  // Presence fallback: empty user when modal is showing (nothing renders)
  const presenceLocalUser = localUser ?? {
    userId: "",
    userName: "",
    color: "#6366f1",
  };

  return (
    <div className="flex flex-col h-screen bg-[#0f1117] overflow-hidden font-sans">
      {/* Username modal — shown on first visit or after "Not you?" */}
      {showModal && <UsernameModal onSubmit={handleUsernameSubmit} />}

      {/* Toolbar */}
      <Toolbar
        roomId={roomId}
        language={language}
        onLanguageChange={handleLanguageChange}
        users={users}
        localUser={localUser}
        connected={connected}
        onShare={handleShare}
        onClearIdentity={handleClearIdentity}
      />

      {/* Presence bar */}
      <div className="flex items-center px-4 py-1.5 bg-[#1a1d27] border-b border-[#2a2d3a] shrink-0 min-h-[36px]">
        <Presence users={users} localUser={presenceLocalUser} />
      </div>

      {/* ── Split-pane container ──────────────────────────────────────────── */}
      <div
        ref={containerRef}
        className="flex-1 flex flex-col overflow-hidden min-h-0"
      >
        {/* Editor pane */}
        <div
          className="overflow-hidden min-h-0"
          style={{
            height: outputCollapsed
              ? "100%"
              : `calc(${splitRatio * 100}% - 2px)`,
          }}
        >
          {/* Show loading spinner only when we have a username (connected, waiting for room-joined) */}
          {loading && username ? (
            <div className="flex h-full items-center justify-center bg-[#0f1117]">
              <div className="flex flex-col items-center gap-4 text-[#64748b]">
                <span className="w-8 h-8 border-4 border-[#2a2d3a] border-t-[#6366f1] rounded-full animate-spin" />
                <span className="text-sm">Loading session…</span>
              </div>
            </div>
          ) : localUser ? (
            <Editor
              roomId={roomId}
              socket={socket}
              content={content}
              setContent={setContent}
              language={language}
              localUser={localUser}
              remoteCursors={cursors}
            />
          ) : (
            /* No username yet — blank area behind the modal */
            <div className="h-full bg-[#0f1117]" />
          )}
        </div>

        {/* Drag handle — only visible when output is expanded */}
        {!outputCollapsed && (
          <div
            className="drag-handle"
            onMouseDown={() => {
              isDragging.current = true;
            }}
          />
        )}

        {/* Output panel */}
        <div
          className="shrink-0 overflow-hidden min-h-0"
          style={{
            height: outputCollapsed ? "auto" : `${(1 - splitRatio) * 100}%`,
          }}
        >
          <OutputPanel
            result={runResult}
            running={running}
            language={language}
            onRun={handleRun}
            collapsed={outputCollapsed}
            onToggle={() => setOutputCollapsed((v) => !v)}
          />
        </div>
      </div>

      {/* Toast notification */}
      {toast && (
        <div className="toast-enter fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#6366f1] text-white text-sm font-medium px-5 py-2.5 rounded-full shadow-lg z-50 pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
