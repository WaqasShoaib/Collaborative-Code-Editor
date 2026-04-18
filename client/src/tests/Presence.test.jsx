import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import Presence from '../components/Presence';

const localUser = { userId: 'local-1', userName: 'Teal Fox', color: '#3b82f6' };

const remoteUser1 = { userId: 'remote-1', userName: 'Amber Bear', color: '#f59e0b' };
const remoteUser2 = { userId: 'remote-2', userName: 'Coral Wolf', color: '#ef4444' };

describe('Presence', () => {
  // ── Empty state ──────────────────────────────────────────────────────────
  it('renders nothing when users array is empty', () => {
    const { container } = render(<Presence users={[]} localUser={localUser} />);
    expect(container.firstChild).toBeNull();
  });

  // ── Avatar count ─────────────────────────────────────────────────────────
  it('renders one avatar bubble per user', () => {
    const users = [localUser, remoteUser1, remoteUser2];
    render(<Presence users={users} localUser={localUser} />);
    // Each avatar has the initials as text content inside a div with title
    const avatars = screen.getAllByTitle(/./);
    expect(avatars).toHaveLength(3);
  });

  it('renders a single avatar when only the local user is present', () => {
    render(<Presence users={[localUser]} localUser={localUser} />);
    const avatars = screen.getAllByTitle(/./);
    expect(avatars).toHaveLength(1);
  });

  // ── Initials ─────────────────────────────────────────────────────────────
  it('shows correct two-letter initials for a two-word name', () => {
    render(<Presence users={[localUser]} localUser={localUser} />);
    // "Teal Fox" → "TF"
    expect(screen.getByText('TF')).toBeInTheDocument();
  });

  it('shows correct initials for remote user', () => {
    render(<Presence users={[remoteUser1]} localUser={localUser} />);
    // "Amber Bear" → "AB"
    expect(screen.getByText('AB')).toBeInTheDocument();
  });

  it('only uses first two initials for long names', () => {
    const longNameUser = { userId: 'ln-1', userName: 'Alpha Beta Gamma', color: '#000' };
    render(<Presence users={[longNameUser]} localUser={localUser} />);
    // "Alpha Beta Gamma" → "AB" (slice(0,2))
    expect(screen.getByText('AB')).toBeInTheDocument();
  });

  // ── Local user highlight ──────────────────────────────────────────────────
  it('local user avatar has ring-2 class for highlight', () => {
    render(<Presence users={[localUser, remoteUser1]} localUser={localUser} />);
    const localAvatar = screen.getByTitle('Teal Fox (you)');
    expect(localAvatar.className).toContain('ring-2');
  });

  it('remote user avatar does NOT have ring-2 class', () => {
    render(<Presence users={[localUser, remoteUser1]} localUser={localUser} />);
    const remoteAvatar = screen.getByTitle('Amber Bear');
    expect(remoteAvatar.className).not.toContain('ring-2');
  });

  // ── Title / tooltip ───────────────────────────────────────────────────────
  it('local user title includes "(you)"', () => {
    render(<Presence users={[localUser]} localUser={localUser} />);
    expect(screen.getByTitle('Teal Fox (you)')).toBeInTheDocument();
  });

  it('remote user title does NOT include "(you)"', () => {
    render(<Presence users={[remoteUser1]} localUser={localUser} />);
    expect(screen.getByTitle('Amber Bear')).toBeInTheDocument();
    expect(screen.queryByTitle('Amber Bear (you)')).toBeNull();
  });

  // ── Ordering ─────────────────────────────────────────────────────────────
  it('local user appears before remote users', () => {
    // users array has remote first, local second — but component sorts local first
    const users = [remoteUser1, localUser];
    render(<Presence users={users} localUser={localUser} />);
    const allAvatars = screen.getAllByTitle(/./);
    // First avatar should be the local user
    expect(allAvatars[0].title).toBe('Teal Fox (you)');
  });

  // ── Avatar color ─────────────────────────────────────────────────────────
  it('avatar background color matches the user color', () => {
    render(<Presence users={[localUser]} localUser={localUser} />);
    const avatar = screen.getByTitle('Teal Fox (you)');
    expect(avatar).toHaveStyle({ backgroundColor: '#3b82f6' });
  });
});
