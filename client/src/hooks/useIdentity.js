import { useState } from 'react';

const LS_KEY = 'codesync_username';

// Deterministic color per username (same name → same color, every session)
const PALETTE = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function getColor(name) {
  if (!name) return '#6366f1';
  const hash = name.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return PALETTE[hash % PALETTE.length];
}

/**
 * Manages the local user's display name via localStorage.
 *
 * Returns:
 *   username    – string ('' if not set)
 *   color       – deterministic hex color for this username
 *   setUsername – (name: string) => void  — persists to localStorage
 *   clearUsername – () => void            — removes from localStorage
 */
export default function useIdentity() {
  const [username, setUsernameState] = useState(() => {
    try {
      return localStorage.getItem(LS_KEY) || '';
    } catch {
      return '';
    }
  });

  function setUsername(name) {
    const trimmed = name.trim();
    try {
      localStorage.setItem(LS_KEY, trimmed);
    } catch {}
    setUsernameState(trimmed);
  }

  function clearUsername() {
    try {
      localStorage.removeItem(LS_KEY);
    } catch {}
    setUsernameState('');
  }

  return {
    username,
    color: getColor(username),
    setUsername,
    clearUsername,
  };
}
