import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Toolbar from '../components/Toolbar';

const defaultProps = {
  roomId:           'abc123xyz0',
  language:         'javascript',
  onLanguageChange: vi.fn(),
  users:            [
    { userId: 'u1', userName: 'Teal Fox',   color: '#3b82f6' },
    { userId: 'u2', userName: 'Amber Bear', color: '#f59e0b' },
  ],
  localUser:        { userId: 'u1', userName: 'Teal Fox', color: '#3b82f6' },
  connected:        true,
  onShare:          vi.fn(),
};

describe('Toolbar', () => {
  // ── Brand ────────────────────────────────────────────────────────────────
  it('renders the brand name "CodeCollab"', () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.getByText('CodeCollab')).toBeInTheDocument();
  });

  // ── Room ID ───────────────────────────────────────────────────────────────
  it('displays the roomId', () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.getByText('abc123xyz0')).toBeInTheDocument();
  });

  // ── Language selector ─────────────────────────────────────────────────────
  it('renders a language <select> element', () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('language select has exactly 8 options', () => {
    render(<Toolbar {...defaultProps} />);
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(8);
  });

  it('language select options include JavaScript, TypeScript, Python, Rust, Go, HTML, CSS, JSON', () => {
    render(<Toolbar {...defaultProps} />);
    ['JavaScript', 'TypeScript', 'Python', 'Rust', 'Go', 'HTML', 'CSS', 'JSON'].forEach((lang) => {
      expect(screen.getByRole('option', { name: lang })).toBeInTheDocument();
    });
  });

  it('selected language matches the language prop', () => {
    render(<Toolbar {...defaultProps} language="python" />);
    expect(screen.getByRole('combobox')).toHaveValue('python');
  });

  it('calls onLanguageChange when a new language is selected', () => {
    const onLanguageChange = vi.fn();
    render(<Toolbar {...defaultProps} onLanguageChange={onLanguageChange} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'typescript' } });
    expect(onLanguageChange).toHaveBeenCalledWith('typescript');
  });

  it('calls onLanguageChange with correct value for each language', () => {
    const languages = ['javascript', 'typescript', 'python', 'rust', 'go', 'html', 'css', 'json'];
    for (const lang of languages) {
      const onLanguageChange = vi.fn();
      const { unmount } = render(<Toolbar {...defaultProps} onLanguageChange={onLanguageChange} />);
      fireEvent.change(screen.getByRole('combobox'), { target: { value: lang } });
      expect(onLanguageChange).toHaveBeenCalledWith(lang);
      unmount();
    }
  });

  // ── Connection status ─────────────────────────────────────────────────────
  it('shows "Live" when connected is true', () => {
    render(<Toolbar {...defaultProps} connected={true} />);
    expect(screen.getByText('Live')).toBeInTheDocument();
  });

  it('shows "Offline" when connected is false', () => {
    render(<Toolbar {...defaultProps} connected={false} />);
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });

  it('does not show "Offline" when connected is true', () => {
    render(<Toolbar {...defaultProps} connected={true} />);
    expect(screen.queryByText('Offline')).toBeNull();
  });

  it('does not show "Live" when connected is false', () => {
    render(<Toolbar {...defaultProps} connected={false} />);
    expect(screen.queryByText('Live')).toBeNull();
  });

  // ── User count ────────────────────────────────────────────────────────────
  it('shows the correct number of online users', () => {
    render(<Toolbar {...defaultProps} users={defaultProps.users} />);
    // defaultProps has 2 users
    expect(screen.getByText(/2 online/i)).toBeInTheDocument();
  });

  it('shows "1 online" when there is one user', () => {
    render(<Toolbar {...defaultProps} users={[defaultProps.localUser]} />);
    expect(screen.getByText(/1 online/i)).toBeInTheDocument();
  });

  it('shows "0 online" when there are no users', () => {
    render(<Toolbar {...defaultProps} users={[]} />);
    expect(screen.getByText(/0 online/i)).toBeInTheDocument();
  });

  // ── Share button ──────────────────────────────────────────────────────────
  it('renders a Share button', () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.getByRole('button', { name: /share/i })).toBeInTheDocument();
  });

  it('calls onShare when the Share button is clicked', () => {
    const onShare = vi.fn();
    render(<Toolbar {...defaultProps} onShare={onShare} />);
    fireEvent.click(screen.getByRole('button', { name: /share/i }));
    expect(onShare).toHaveBeenCalledOnce();
  });

  it('calls onShare only once per click', () => {
    const onShare = vi.fn();
    render(<Toolbar {...defaultProps} onShare={onShare} />);
    const btn = screen.getByRole('button', { name: /share/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(onShare).toHaveBeenCalledTimes(2);
  });
});
