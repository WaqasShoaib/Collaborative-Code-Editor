import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { nanoid } from 'nanoid';
import Session from './models/Session.js';

export const WELCOME_COMMENT = `// Welcome to the collaborative editor! 🎉
// Share the URL to invite others.
// Start coding below — changes sync in real time.

function greet(name) {
  console.log(\`Hello, \${name}!\`);
}

greet('World');
`;

/**
 * Creates a fully-wired Express + Socket.io app WITHOUT starting the HTTP server.
 * Call httpServer.listen(port, cb) yourself.
 */
export function createApp({ clientUrl = process.env.CLIENT_URL || 'http://localhost:5173' } = {}) {
  const app = express();
  const httpServer = createServer(app);

  app.use(cors({ origin: clientUrl, credentials: true }));
  app.use(express.json());

  const io = new Server(httpServer, {
    cors: { origin: clientUrl, methods: ['GET', 'POST'], credentials: true },
    transports: ['websocket', 'polling'],
  });

  // ── In-memory room state ──────────────────────────────────────────────────
  const rooms = new Map();

  function getRoom(roomId) {
    if (!rooms.has(roomId)) {
      rooms.set(roomId, { users: new Map(), saveTimer: null });
    }
    return rooms.get(roomId);
  }

  // ── Persistence helpers ───────────────────────────────────────────────────

  async function getOrCreateSession(roomId) {
    let session = await Session.findOne({ roomId });
    if (!session) {
      session = await Session.create({
        roomId,
        content: WELCOME_COMMENT,
        language: 'javascript',
      });
    }
    return session;
  }

  function scheduleSave(roomId, content, language) {
    const room = getRoom(roomId);
    if (room.saveTimer) clearTimeout(room.saveTimer);
    room.saveTimer = setTimeout(async () => {
      try {
        await Session.findOneAndUpdate(
          { roomId },
          { content, language, updatedAt: new Date() },
          { upsert: true, new: true }
        );
      } catch (err) {
        console.error(`Failed to persist room ${roomId}:`, err.message);
      }
    }, 2000);
  }

  // ── REST endpoints ────────────────────────────────────────────────────────

  app.post('/api/rooms', async (req, res) => {
    try {
      const roomId = nanoid(10);
      await getOrCreateSession(roomId);
      res.json({ roomId });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  // ── Socket.io ─────────────────────────────────────────────────────────────

  io.on('connection', (socket) => {
    socket.on('join-room', async ({ roomId, userId, userName, color }) => {
      socket.join(roomId);
      const room = getRoom(roomId);
      room.users.set(socket.id, { userId, userName, color });

      let session;
      try {
        session = await getOrCreateSession(roomId);
      } catch {
        session = { content: WELCOME_COMMENT, language: 'javascript' };
      }

      socket.emit('room-joined', {
        content: session.content,
        language: session.language,
        users: [...room.users.values()],
      });

      socket.to(roomId).emit('user-joined', { userId, userName, color });
    });

    socket.on('code-change', ({ roomId, content, language }) => {
      socket.to(roomId).emit('code-update', { content, senderId: socket.id });
      scheduleSave(roomId, content, language || 'javascript');
    });

    socket.on('language-change', async ({ roomId, language }) => {
      socket.to(roomId).emit('language-update', { language });
      try {
        await Session.findOneAndUpdate(
          { roomId },
          { language, updatedAt: new Date() },
          { upsert: true }
        );
      } catch (err) {
        console.error('language-change DB error:', err.message);
      }
    });

    socket.on('cursor-move', ({ roomId, userId, position }) => {
      const room = rooms.get(roomId);
      if (!room) return;
      const user = room.users.get(socket.id);
      if (!user) return;
      socket.to(roomId).emit('cursor-update', {
        userId,
        userName: user.userName,
        color: user.color,
        position,
      });
    });

    socket.on('disconnect', () => {
      for (const [roomId, room] of rooms.entries()) {
        if (room.users.has(socket.id)) {
          const user = room.users.get(socket.id);
          room.users.delete(socket.id);
          io.to(roomId).emit('user-left', { userId: user.userId });
          if (room.users.size === 0) {
            if (room.saveTimer) clearTimeout(room.saveTimer);
            rooms.delete(roomId);
          }
          break;
        }
      }
    });
  });

  return { app, httpServer, io, rooms };
}
