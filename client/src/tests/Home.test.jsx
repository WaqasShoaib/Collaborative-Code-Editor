import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

// ── Mock react-router-dom's useNavigate ───────────────────────────────────────
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

import Home from '../pages/Home';

// ── Helper: render inside MemoryRouter ────────────────────────────────────────
function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );
}

// ── Mock fetch ────────────────────────────────────────────────────────────────
beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Home page', () => {
  // ── Static UI ──────────────────────────────────────────────────────────────
  it('renders the "New Room" button', () => {
    renderHome();
    expect(screen.getByRole('button', { name: /new room/i })).toBeInTheDocument();
  });

  it('renders the join-room input field', () => {
    renderHome();
    expect(screen.getByPlaceholderText(/paste room id or url/i)).toBeInTheDocument();
  });

  it('renders the "Join" button', () => {
    renderHome();
    expect(screen.getByRole('button', { name: /join/i })).toBeInTheDocument();
  });

  it('renders the app description text', () => {
    renderHome();
    expect(screen.getByText(/real-time collaborative code editor/i)).toBeInTheDocument();
  });

  // ── New Room creation ──────────────────────────────────────────────────────
  it('calls POST /api/rooms when "New Room" button is clicked', async () => {
    global.fetch.mockResolvedValueOnce({
      json: async () => ({ roomId: 'newroom123' }),
    });
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /new room/i }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledOnce());
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/rooms'),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('shows loading text while room is being created', async () => {
    // Never resolves so we stay in loading state
    global.fetch.mockReturnValueOnce(new Promise(() => {}));
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /new room/i }));
    await waitFor(() =>
      expect(screen.getByText(/creating room/i)).toBeInTheDocument()
    );
  });

  it('navigates to /room/:roomId after successful room creation', async () => {
    global.fetch.mockResolvedValueOnce({
      json: async () => ({ roomId: 'abc12def34' }),
    });
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /new room/i }));
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/room/abc12def34')
    );
  });

  it('"New Room" button is disabled while loading', async () => {
    global.fetch.mockReturnValueOnce(new Promise(() => {}));
    renderHome();
    const btn = screen.getByRole('button', { name: /new room/i });
    fireEvent.click(btn);
    await waitFor(() => expect(btn).toBeDisabled());
  });

  it('shows an error message when the server is unreachable', async () => {
    global.fetch.mockRejectedValueOnce(new Error('Network error'));
    renderHome();
    fireEvent.click(screen.getByRole('button', { name: /new room/i }));
    await waitFor(() =>
      expect(screen.getByText(/could not reach the server/i)).toBeInTheDocument()
    );
  });

  it('re-enables "New Room" button after a network error', async () => {
    global.fetch.mockRejectedValueOnce(new Error('Network error'));
    renderHome();
    const btn = screen.getByRole('button', { name: /new room/i });
    fireEvent.click(btn);
    await waitFor(() => expect(btn).not.toBeDisabled());
  });

  // ── Join by room ID ────────────────────────────────────────────────────────
  it('navigates to /room/:roomId when a plain roomId is submitted', async () => {
    renderHome();
    fireEvent.change(screen.getByPlaceholderText(/paste room id or url/i), {
      target: { value: 'myroom1234' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /join/i }).closest('form'));
    expect(mockNavigate).toHaveBeenCalledWith('/room/myroom1234');
  });

  it('extracts the roomId from a full URL and navigates correctly', async () => {
    renderHome();
    fireEvent.change(screen.getByPlaceholderText(/paste room id or url/i), {
      target: { value: 'http://localhost:5173/room/extracted99' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /join/i }).closest('form'));
    expect(mockNavigate).toHaveBeenCalledWith('/room/extracted99');
  });

  it('does not navigate when join input is empty', async () => {
    renderHome();
    fireEvent.submit(screen.getByRole('button', { name: /join/i }).closest('form'));
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('does not navigate when join input is only whitespace', async () => {
    renderHome();
    fireEvent.change(screen.getByPlaceholderText(/paste room id or url/i), {
      target: { value: '   ' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /join/i }).closest('form'));
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('trims whitespace from the join input', async () => {
    renderHome();
    fireEvent.change(screen.getByPlaceholderText(/paste room id or url/i), {
      target: { value: '  roomabc123  ' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /join/i }).closest('form'));
    expect(mockNavigate).toHaveBeenCalledWith('/room/roomabc123');
  });
});
