import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';

// ── Mock Session BEFORE app is imported ──────────────────────────────────────
vi.mock('../models/Session.js', () => ({
  default: {
    findOne:          vi.fn(),
    create:           vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

import Session from '../models/Session.js';
import { createApp, WELCOME_COMMENT } from '../app.js';

// ── Test server setup ─────────────────────────────────────────────────────────
const TEST_PORT = 3097;
const BASE_URL  = `http://localhost:${TEST_PORT}`;
let httpServer;

beforeAll(async () => {
  ({ httpServer } = createApp({ clientUrl: '*' }));
  await new Promise((resolve) => httpServer.listen(TEST_PORT, resolve));
});

afterAll(async () => {
  await new Promise((resolve, reject) =>
    httpServer.close((err) => (err ? reject(err) : resolve()))
  );
});

beforeEach(() => {
  vi.clearAllMocks();
  // Default: no existing session → triggers Session.create
  Session.findOne.mockResolvedValue(null);
  Session.create.mockResolvedValue({ content: WELCOME_COMMENT, language: 'javascript' });
  Session.findOneAndUpdate.mockResolvedValue({});
});

// ─────────────────────────────────────────────────────────────────────────────

describe('GET /api/health', () => {
  it('returns HTTP 200', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    expect(res.status).toBe(200);
  });

  it('returns { status: "ok" }', async () => {
    const res  = await fetch(`${BASE_URL}/api/health`);
    const body = await res.json();
    expect(body).toEqual({ status: 'ok' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────

describe('POST /api/rooms', () => {
  it('returns HTTP 200', async () => {
    const res = await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' });
    expect(res.status).toBe(200);
  });

  it('response body contains a roomId string', async () => {
    const res  = await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' });
    const body = await res.json();
    expect(body).toHaveProperty('roomId');
    expect(typeof body.roomId).toBe('string');
  });

  it('roomId is exactly 10 characters (nanoid(10))', async () => {
    const { roomId } = await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' }).then(r => r.json());
    expect(roomId).toHaveLength(10);
  });

  it('roomId contains only URL-safe characters', async () => {
    const { roomId } = await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' }).then(r => r.json());
    expect(roomId).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('each call returns a unique roomId', async () => {
    const [a, b, c] = await Promise.all([
      fetch(`${BASE_URL}/api/rooms`, { method: 'POST' }).then(r => r.json()),
      fetch(`${BASE_URL}/api/rooms`, { method: 'POST' }).then(r => r.json()),
      fetch(`${BASE_URL}/api/rooms`, { method: 'POST' }).then(r => r.json()),
    ]);
    const ids = [a.roomId, b.roomId, c.roomId];
    expect(new Set(ids).size).toBe(3);
  });

  it('calls Session.findOne to check for existing session', async () => {
    await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' });
    expect(Session.findOne).toHaveBeenCalledOnce();
  });

  it('calls Session.create when room is new (findOne returns null)', async () => {
    Session.findOne.mockResolvedValue(null);
    await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' });
    expect(Session.create).toHaveBeenCalledOnce();
  });

  it('does NOT call Session.create when session already exists', async () => {
    Session.findOne.mockResolvedValue({ content: '// existing', language: 'javascript' });
    await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' });
    expect(Session.create).not.toHaveBeenCalled();
  });

  it('seeds new session with WELCOME_COMMENT', async () => {
    Session.findOne.mockResolvedValue(null);
    await fetch(`${BASE_URL}/api/rooms`, { method: 'POST' });
    expect(Session.create).toHaveBeenCalledWith(
      expect.objectContaining({ content: WELCOME_COMMENT, language: 'javascript' })
    );
  });
});
