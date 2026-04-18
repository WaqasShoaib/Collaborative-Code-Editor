# 🖊️ CodeCollab — Real-Time Collaborative Code Editor

A mini Google Docs for code. Create a room, share the link, and code together live with real-time sync, live cursor tracking, presence avatars, and persistent sessions — no login required.

---

## ✨ Features

| Feature | Details |
|---|---|
| **Real-time sync** | Every keystroke broadcasts to all room members via Socket.io (debounced at 50 ms) |
| **Live cursors** | Remote cursors rendered as colored vertical bars via Monaco decorations API |
| **Presence avatars** | Color-coded avatar bubbles with initials and hover tooltips |
| **Language selector** | Switch between JS, TS, Python, Rust, Go, HTML, CSS, JSON — synced to all clients |
| **Session persistence** | Room content & language saved to MongoDB; survives page refresh and reconnects |
| **Shareable links** | One-click copy of the room URL with a "Copied!" toast |
| **No auth required** | Open a link → you're in. Random display names assigned automatically |

---

## 🗂️ Project Structure

```
/
├── client/                        ← Vite + React 18 (deploy to Vercel)
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.jsx           ← Create / join room UI
│   │   │   └── Room.jsx           ← Editor + presence + socket wiring
│   │   ├── components/
│   │   │   ├── Editor.jsx         ← Monaco wrapper + remote cursor decorations
│   │   │   ├── Toolbar.jsx        ← Language picker, share button, status pill
│   │   │   └── Presence.jsx       ← Live avatar row
│   │   ├── hooks/
│   │   │   └── useSocket.js       ← Socket.io connection + all room events
│   │   ├── App.jsx                ← React Router routes
│   │   ├── main.jsx
│   │   └── index.css              ← Tailwind + custom animations
│   ├── .env                       ← VITE_SERVER_URL (local dev)
│   ├── vercel.json                ← SPA rewrite rule
│   ├── tailwind.config.js
│   └── vite.config.js
│
└── server/                        ← Express + Socket.io (deploy to Railway/Render)
    ├── models/
    │   └── Session.js             ← Mongoose schema
    ├── index.js                   ← Server entry: REST + all Socket.io handlers
    └── .env                       ← PORT, MONGODB_URI, CLIENT_URL
```

---

## 🚀 Quick Start (Local Dev)

### Prerequisites

- **Node.js** 18+ (tested on 20.x)
- **MongoDB Atlas** account (free tier works perfectly) — or a local MongoDB instance

### 1 — Clone & install

```bash
git clone https://github.com/your-username/collab-editor.git
cd collab-editor

# Install all dependencies (root + server + client)
npm run install:all
```

### 2 — Configure the server

Edit `server/.env`:

```env
PORT=3001
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/collab-editor?retryWrites=true&w=majority
CLIENT_URL=http://localhost:5173
```

> **MongoDB Atlas setup:**
> 1. Create a free cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
> 2. Create a database user under **Database Access**
> 3. Allow network access from anywhere (0.0.0.0/0) under **Network Access**
> 4. Copy the connection string from **Connect → Drivers**

### 3 — Configure the client

Edit `client/.env` (already created with defaults):

```env
VITE_SERVER_URL=http://localhost:3001
```

### 4 — Run both services

```bash
# From the project root — runs server + client concurrently
npm run dev
```

Or run them separately:

```bash
npm run dev:server   # http://localhost:3001
npm run dev:client   # http://localhost:5173
```

Open [http://localhost:5173](http://localhost:5173), click **New Room**, and open the URL in a second tab to see real-time collaboration in action.

---

## 🌐 Production Deployment

### Server → Railway (or Render)

Railway and Render both support persistent WebSocket connections. Vercel does **not** — do not deploy the server there.

**Railway:**

1. Push the repo to GitHub.
2. Create a new Railway project → **Deploy from GitHub repo**.
3. Set the **root directory** to `server/`.
4. Add environment variables in the Railway dashboard:

```
PORT=3001
MONGODB_URI=<your Atlas connection string>
CLIENT_URL=https://your-vercel-app.vercel.app
```

5. Railway auto-detects Node and runs `npm start` → `node index.js`.

**Render (alternative):**

1. New Web Service → connect your repo, root dir = `server/`.
2. Build command: `npm install`
3. Start command: `node index.js`
4. Add the same three environment variables.

### Client → Vercel

1. Import your GitHub repo in the [Vercel dashboard](https://vercel.com/new).
2. Set the **root directory** to `client/`.
3. Add this environment variable:

```
VITE_SERVER_URL=https://your-railway-app.up.railway.app
```

4. Deploy — Vercel auto-detects Vite and runs `npm run build`.
5. The `vercel.json` rewrite rule handles client-side routing (`/room/:id` → `index.html`).

---

## 🔌 Socket.io Event Reference

### Client → Server

| Event | Payload | Description |
|---|---|---|
| `join-room` | `{ roomId, userId, userName, color }` | Join a room; server replies with `room-joined` |
| `code-change` | `{ roomId, content, language }` | Broadcast editor content; triggers debounced DB save |
| `language-change` | `{ roomId, language }` | Switch language for all clients; persisted immediately |
| `cursor-move` | `{ roomId, userId, position: { lineNumber, column } }` | Broadcast cursor position |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `room-joined` | `{ content, language, users[] }` | Sent to joining socket; includes full session state |
| `code-update` | `{ content, senderId }` | Broadcasted to all *other* clients in the room |
| `language-update` | `{ language }` | All clients switch Monaco language mode |
| `cursor-update` | `{ userId, userName, color, position }` | Render remote cursor decoration |
| `user-joined` | `{ userId, userName, color }` | Add user to presence bar |
| `user-left` | `{ userId }` | Remove user from presence bar and clear their cursor |

---

## 🗄️ MongoDB Schema

```js
Session {
  roomId:    String  (unique, indexed, required)
  content:   String  (default: welcome comment block)
  language:  String  (default: 'javascript')
  updatedAt: Date    (default: Date.now)
}
```

**Persistence strategy:**
- On `join-room`: upsert creates the session if it doesn't exist, seeding with the welcome snippet.
- On `code-change`: a 2-second debounced `setTimeout` upserts `{ content, language, updatedAt }`.
- On `language-change`: immediate upsert (language changes are infrequent and important to persist).

---

## 🏗️ Architecture Overview

```
Browser A                    Server (Railway)              Browser B
─────────────────────────    ─────────────────────────     ─────────────────────────
Home.jsx
  POST /api/rooms ─────────► nanoid() → MongoDB upsert
  ◄── { roomId } ───────────
  navigate(/room/abc123)

Room.jsx + useSocket.js
  WS connect ──────────────► io.on('connection')
  emit join-room ──────────► rooms.set(socketId, user)
                              Session.findOne(roomId) ───► MongoDB
  ◄── room-joined ──────────  emit room-joined
  setContent / setLanguage
  setUsers

Editor.jsx (Monaco)
  onChange (50ms debounce)
  emit code-change ────────► socket.to(room).emit        ──► code-update
                              scheduleSave (2s)  ────────►    MongoDB upsert
                                                          ◄── setContent (remote)

  onDidChangeCursorPosition
  emit cursor-move ────────► socket.to(room).emit        ──► cursor-update
                                                          ◄── Monaco decoration

Toolbar.jsx
  language select
  emit language-change ────► Session.findOneAndUpdate    ──► language-update
                                                          ◄── setLanguage
```

---

## ⚙️ Configuration Reference

### Server environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | HTTP + WebSocket port |
| `MONGODB_URI` | — | MongoDB Atlas connection string |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |

### Client environment variables

| Variable | Default | Description |
|---|---|---|
| `VITE_SERVER_URL` | `http://localhost:3001` | Backend URL for REST + Socket.io |

---

## 🧰 Tech Stack

**Frontend**
- [React 18](https://react.dev/) + [Vite 5](https://vitejs.dev/)
- [@monaco-editor/react](https://github.com/suren-atoyan/monaco-react) — VS Code's editor engine
- [Socket.io-client](https://socket.io/) — real-time bidirectional events
- [React Router v6](https://reactrouter.com/) — `/room/:roomId` routing
- [Tailwind CSS v3](https://tailwindcss.com/) — utility-first styling

**Backend**
- [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)
- [Socket.io](https://socket.io/) — WebSocket server with polling fallback
- [Mongoose](https://mongoosejs.com/) + [MongoDB Atlas](https://www.mongodb.com/atlas) — session persistence
- [nanoid](https://github.com/ai/nanoid) — URL-safe room ID generation

---

## 🔒 Security Notes

- **No auth** — this is by design; rooms are ephemeral collaboration spaces.
- Room IDs are `nanoid(10)` — 64^10 ≈ 1.15 quadrillion possible IDs; not guessable by brute force.
- CORS is locked to `CLIENT_URL` — set it precisely in production.
- MongoDB credentials live in `.env` — never commit this file.
- The `.env` file is git-ignored by default via the pattern in the `server/` directory.

---

## 📋 Available Scripts

From the **project root:**

```bash
npm run dev           # Start server + client concurrently (requires concurrently)
npm run dev:server    # Start only the Express server with nodemon
npm run dev:client    # Start only the Vite dev server
npm run build         # Build the client for production
npm run start:server  # Start the server in production mode
npm run install:all   # Install all deps (root + server + client)
```

From `server/`:

```bash
npm run dev           # nodemon index.js
npm start             # node index.js
```

From `client/`:

```bash
npm run dev           # Vite dev server on :5173
npm run build         # Production build → dist/
npm run preview       # Preview production build locally
```

---

## 🐛 Troubleshooting

**"Could not reach the server" on the Home page**
→ Make sure the server is running (`npm run dev:server`) and `VITE_SERVER_URL` points to the right port.

**MongoDB connection error on startup**
→ Check your `MONGODB_URI` in `server/.env`. Ensure your IP is whitelisted in Atlas Network Access.

**Changes not syncing between tabs**
→ Open browser DevTools → Network → WS tab. Verify a WebSocket connection is open to `localhost:3001`.

**Remote cursors not showing**
→ Cursor events only fire on `onDidChangeCursorPosition`, so you need to actually click/type in the Monaco editor to trigger a broadcast.

**Vite proxy not working in dev**
→ The `vite.config.js` proxies `/api` → `localhost:3001`, so REST calls work without CORS in dev. If you changed the server port, update `server.proxy.target` in `vite.config.js`.

---

## 📄 License

MIT — do whatever you want with it.