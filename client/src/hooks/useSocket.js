import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

/**
 * Manages a Socket.io connection for a single room.
 *
 * @param {string}   roomId
 * @param {{ userId, userName, color }} localUser
 * @param {object}   handlers  - event callbacks from the Room component
 */
export default function useSocket(roomId, localUser, handlers) {
  const socketRef    = useRef(null);
  const handlersRef  = useRef(handlers);    // always-current callbacks (no stale closure)
  const [connected, setConnected] = useState(false);

  // Keep handlersRef current without re-running the effect
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!roomId) return;

    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    // ── Connection lifecycle ────────────────────────────────────────────────
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-room', {
        roomId,
        userId:   localUser.userId,
        userName: localUser.userName,
        color:    localUser.color,
      });
    });

    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (err) =>
      console.warn('Socket connect error:', err.message)
    );

    // ── Room events ─────────────────────────────────────────────────────────
    socket.on('room-joined',     (data) => handlersRef.current.onRoomJoined?.(data));
    socket.on('code-update',     (data) => handlersRef.current.onCodeUpdate?.(data));
    socket.on('language-update', (data) => handlersRef.current.onLanguageUpdate?.(data));
    socket.on('user-joined',     (data) => handlersRef.current.onUserJoined?.(data));
    socket.on('user-left',       (data) => handlersRef.current.onUserLeft?.(data));
    socket.on('cursor-update',   (data) => handlersRef.current.onCursorUpdate?.(data));

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [roomId, localUser.userId]); // only reconnect if room or user identity changes

  return { socket: socketRef.current, connected };
}
