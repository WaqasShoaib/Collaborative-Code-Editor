import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

/**
 * Manages a Socket.io connection for a single room.
 *
 * @param {string|undefined}  roomId
 * @param {{ userId, userName, color }|null}  localUser  — null = not ready yet (no username)
 * @param {object}            handlers  — event callbacks (all optional)
 */
export default function useSocket(roomId, localUser, handlers) {
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);
  const [connected, setConnected] = useState(false);

  // Always-current handler refs — no stale closures, no reconnects
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    // Wait until we have a room AND a confirmed identity
    if (!roomId || !localUser) return;

    const socket = io(SERVER_URL, {
      transports: ["websocket", "polling"],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    // ── Lifecycle ───────────────────────────────────────────────────────────
    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join-room", {
        roomId,
        userId: localUser.userId,
        userName: localUser.userName,
        color: localUser.color,
      });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", (err) =>
      console.warn("Socket connect error:", err.message),
    );

    // ── Room events ─────────────────────────────────────────────────────────
    socket.on("room-joined", (d) => handlersRef.current.onRoomJoined?.(d));
    socket.on("code-update", (d) => handlersRef.current.onCodeUpdate?.(d));
    socket.on("language-update", (d) =>
      handlersRef.current.onLanguageUpdate?.(d),
    );
    socket.on("user-joined", (d) => handlersRef.current.onUserJoined?.(d));
    socket.on("user-left", (d) => handlersRef.current.onUserLeft?.(d));
    socket.on("cursor-update", (d) => handlersRef.current.onCursorUpdate?.(d));
    socket.on("run-result", (d) => handlersRef.current.onRunResult?.(d)); // Phase 1

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [roomId, localUser?.userId]); // reconnect only on room or identity change

  return { socket: socketRef.current, connected };
}
