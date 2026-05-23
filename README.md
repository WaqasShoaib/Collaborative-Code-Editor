# 🖊️ CodeSync — Real-Time Collaborative Code Editor

A mini Google Docs for code. Create a room, share the link, and code together live with real-time sync, live cursor tracking, presence avatars, persistent sessions, and in-browser code execution — no login required.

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
| **Username identity** | Display name saved to localStorage — never asked twice. Deterministic color per name |
| **Code execution** | Run JS, TS, Python, Go, Rust directly in the editor. Output is shared with the whole room |
| **No auth required** | Open a link → you're in. Pick a display name and start coding |

---

## 🗂️ Project Structure

```
/
├── client/                        ← Vite + React 18 (deploy to Vercel)
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Landing.jsx        ← Marketing landing page (/)
│   │   │   └── Room.jsx           ← Editor + presence + execution + socket wiring
│   │   ├── components/
│   │   │   ├── Editor.jsx         ← Monaco wrapper + remote cursor decorations
│   │   │   ├── Toolbar.jsx        ← Language picker, share button, avatar
│   │   │   ├── Presence.jsx       ← Live avatar row
│   │   │   ├── OutputPanel.jsx    ← Code execution output (collapsible)
│   │   │   ├── UsernameModal.jsx  ← First-visit name prompt
│   │   │   └── Navbar.jsx         ← Shared top nav for Landing
│   │   ├── hooks/
│   │   │   ├── useSocket.js       ← Socket.io connection + all room events
│   │   │   ├── useIdentity.js     ← localStorage username + deterministic color
│   │   │   └── useCodeRunner.js   ← Calls /api/execute, manages run state
│   │   ├── App.jsx                ← React Router routes
│   │   ├── main.jsx
│   │   └── index.css              ← Tailwind + design tokens + animations
│   ├── .env                       ← VITE_SERVER_URL (local dev)
│   ├── vercel.json                ← SPA rewrite rule
│   ├── tailwind.config.js
│   └── vite.config.js
│
└── server/                        ← Express + Socket.io (deploy to Railway)
    ├── models/
    │   └── Session.js             ← Mongoose schema
    ├── app.js                     ← createApp() factory: REST + sockets + execution engine
    ├── index.js                   ← Entry point: connects Mongoose, starts listener
    ├── nixpacks.toml              ← Railway build config (adds Python, Go, Rust)
    └── .env                       ← PORT, MONGODB_URI, CLIENT_URL
```

---

## ⚙️ How Code Execution Works

This is the most important architectural point to understand before deploying.

### Execution happens on the Railway server — never on Vercel

```
User clicks "Run" in browser (Vercel)
        │
        │  POST /api/execute  { language: "python", code: "print(42)" }
        ▼
  Railway server  (Node.js Express process)
        │
        ├── javascript / typescript → vm.runInNewContext()  (in-process V8 sandbox)
        ├── python                  → execFileSync('python3', ['-c', code])
        ├── go                      → execFileSync('go', ['run', tempfile.go])
        └── rust                    → rustc tempfile.rs -o bin  +  execFileSync(bin)
        │
        │  { output, stderr, ms }
        ▼
  Browser renders result in OutputPanel
  Socket broadcasts run-result to all peers in the room
```

Vercel hosts only the **static React bundle** — it never executes user code. All execution runs inside the Railway container.

### Language support matrix

| Language | Engine | Works locally | Works on Railway (default) | Works on Railway (nixpacks.toml) |
|---|---|---|---|---|
| JavaScript | Node.js `vm` sandbox | ✅ | ✅ | ✅ |
| TypeScript | `sucrase` strips types → `vm` | ✅ | ✅ | ✅ |
| Python | `python3 -c` subprocess | ✅ if Python installed | ❌ not in default image | ✅ |
| Go | `go run` subprocess | ✅ if Go installed | ❌ not in default image | ✅ |
| Rust | `rustc` + run binary | ✅ if Rust installed | ❌ not in default image | ✅ |
| HTML / CSS / JSON | — | friendly error | friendly error | friendly error |

### Why no external API?

Every major free code-execution API now requires authentication:

- **Piston (emkc.org)** — whitelist-only since Feb 2026 (`401 Unauthorized`)
- **Judge0** — requires RapidAPI key
- **Glot.io** — requires API token
- **Wandbox** — OCI runtime errors on public instance
- **codapi.org** — `405 Method Not Allowed` on `/v1/run`

Running code locally on the server is actually **faster** (no round-trip to a third party), **more reliable**, and **free forever**.

### Making Python / Go / Rust work on Railway

The `server/nixpacks.toml` file instructs Railway's build system to install the required runtimes:

```toml
[phases.setup]
nixPkgs = ["nodejs_20", "python312", "go_1_22", "rustup"]
```

Railway automatically picks up this file when you deploy. After adding it, all five languages will work in production. See the [Production Deployment](#-production-deployment) section below.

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

### Server → Railway

1. Push the repo to GitHub.
2. Create a new Railway project → **Deploy from GitHub repo**.
3. Set the **root directory** to `server/`.
4. Add environment variables in the Railway dashboard:

```
PORT=3001
MONGODB_URI=<your Atlas connection string>
CLIENT_URL=https://your-vercel-app.vercel.app
```

5. Railway detects `nixpacks.toml` and installs **Node.js 20, Python 3.12, Go 1.22, and Rust** automatically — all five languages will work in the execution engine.
6. Railway runs `node index.js` to start the server. On startup you'll see:

```
[runtime] python=python3  go=go  rust=rustc
🚀 Server running on port 3001
✅ MongoDB connected
```

> **Without nixpacks.toml** only JavaScript and TypeScript work (they use Node's built-in `vm` module). Python, Go, and Rust need their runtimes present in the container.

### Server → Render (alternative)

1. New Web Service → connect your repo, root dir = `server/`.
2. Build command: `npm install`
3. Start command: `node index.js`
4. Add the same three environment variables.
5. To enable Python/Go/Rust on Render, use a **Docker** deploy with a custom `Dockerfile`:

```dockerfile
FROM node:20-slim
RUN apt-get update && apt-get install -y python3 golang rustc cargo && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["node", "index.js"]
```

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
| `run-result` | `{ roomId, output, stderr, language, ms }` | Share execution output with the whole room |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `room-joined` | `{ content, language, users[] }` | Sent to joining socket; includes full session state |
| `code-update` | `{ content, senderId }` | Broadcasted to all *other* clients in the room |
| `language-update` | `{ language }` | All clients switch Monaco language mode |
| `cursor-update` | `{ userId, userName, color, position }` | Render remote cursor decoration |
| `user-joined` | `{ userId, userName, color }` | Add user to presence bar |
| `user-left` | `{ userId }` | Remove user from presence bar and clear their cursor |
| `run-result` | `{ output, stderr, language, ms }` | Broadcast execution output to **all** clients in room |

---

## 🔑 REST API Reference

| Method | Path | Body | Description |
|---|---|---|---|
| `GET` | `/api/health` | — | Returns `{ status: "ok" }` — used for uptime checks |
| `POST` | `/api/rooms` | — | Generates a `nanoid(10)` room ID, creates a MongoDB session, returns `{ roomId }` |
| `POST` | `/api/execute` | `{ language, code }` | Executes code locally on the server, returns `{ output, stderr, ms, language }` |

### `/api/execute` language support

```
javascript  → vm.runInNewContext()  (always available)
typescript  → sucrase.transform() + vm  (always available)
python      → python3 -c "code"  (requires Python on server)
go          → go run tempfile.go  (requires Go on server)
rust        → rustc tempfile.rs -o bin && ./bin  (requires Rust on server)
html/css/json → friendly error message
```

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
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin (set to your Vercel URL in production) |

### Client environment variables

| Variable | Default | Description |
|---|---|---|
| `VITE_SERVER_URL` | `http://localhost:3001` | Backend URL for REST + Socket.io (set to your Railway URL in production) |

### Railway Nixpacks (`server/nixpacks.toml`)

Controls which system packages are installed in the Railway container at build time. Without this file, only JavaScript and TypeScript execute (they don't need external runtimes). With it, all five languages work:

```toml
[phases.setup]
nixPkgs = ["nodejs_20", "python312", "go_1_22", "rustup"]
```

The server detects available runtimes on startup and logs them:
```
[runtime] python=python3  go=go  rust=rustc
```
If a runtime is missing, the endpoint returns a friendly error instead of crashing.

---

## 🧰 Tech Stack

**Frontend**
- [React 18](https://react.dev/) + [Vite 5](https://vitejs.dev/)
- [@monaco-editor/react](https://github.com/suren-atoyan/monaco-react) — VS Code's editor engine
- [Socket.io-client](https://socket.io/) — real-time bidirectional events
- [React Router v6](https://reactrouter.com/) — `/room/:roomId` routing
- [Tailwind CSS v3](https://tailwindcss.com/) — utility-first styling
- [Lucide React](https://lucide.dev/) — icon set

**Backend**
- [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)
- [Socket.io](https://socket.io/) — WebSocket server with polling fallback
- [Mongoose](https://mongoosejs.com/) + [MongoDB Atlas](https://www.mongodb.com/atlas) — session persistence
- [nanoid](https://github.com/ai/nanoid) — URL-safe room ID generation
- [sucrase](https://github.com/alangpierce/sucrase) — fast TypeScript→JS transpiler (no type checking)
- Node.js built-in `vm` module — sandboxed JavaScript execution
- Native subprocesses (`python3`, `go`, `rustc`) — execution for compiled languages

---

## 🔒 Security Notes

- **No auth** — this is by design; rooms are ephemeral collaboration spaces.
- Room IDs are `nanoid(10)` — 64^10 ≈ 1.15 quadrillion possible IDs; not guessable by brute force.
- CORS is locked to `CLIENT_URL` — set it precisely in production.
- MongoDB credentials live in `.env` — never commit this file.
- The `.env` file is git-ignored by default via the pattern in the `server/` directory.
- **Code execution security** — the `vm` sandbox restricts JS to safe globals (no `require`, no `process`, no `fs`). Subprocess execution (Python, Go, Rust) runs with the server process's OS permissions. For a public deployment, consider wrapping subprocesses in Docker `--network none --memory 128m` or using a dedicated sandboxing service. For a private/team tool this is acceptable.
- **Username identity** — names are stored only in `localStorage`. There is no server-side identity or session — anyone can claim any name.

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

**"Could not reach the server" on the Landing page**
→ Make sure the server is running (`npm run dev:server`) and `VITE_SERVER_URL` points to the right port.

**MongoDB connection error on startup**
→ Check your `MONGODB_URI` in `server/.env`. Ensure your IP is whitelisted in Atlas Network Access (allow `0.0.0.0/0` for Railway).

**Changes not syncing between tabs**
→ Open browser DevTools → Network → WS tab. Verify a WebSocket connection is open to `localhost:3001`.

**Remote cursors not showing**
→ Cursor events only fire on `onDidChangeCursorPosition`, so you need to actually click/type in the Monaco editor to trigger a broadcast.

**Vite proxy not working in dev**
→ The `vite.config.js` proxies `/api` → `localhost:3001`, so REST calls work without CORS in dev. If you changed the server port, update `server.proxy.target` in `vite.config.js`.

**Code execution returns "Python is not installed on this server"**
→ Locally: install Python and make sure `python` or `python3` is on your PATH. On Railway: the `server/nixpacks.toml` file adds Python at build time — commit it and redeploy.

**Code execution returns "Failed to execute: Piston API returned 401"** *(old error)*
→ Piston's public API became whitelist-only in Feb 2026. The app no longer calls Piston — execution runs locally on the Railway server. If you see this error you have an old version of `useCodeRunner.js` that still calls the external API. Pull the latest code.

**JavaScript execution behaves unexpectedly**
→ The `vm` sandbox only exposes safe globals (`Math`, `JSON`, `Array`, `Map`, `Set`, `Promise`, etc.). Calls to `require()`, `import()`, `fetch()`, `process`, `fs`, or any Node built-in will throw a `ReferenceError` — this is intentional. For network requests in user code, use Go or Python which run as real subprocesses.

**Go / Rust execution not working on Railway**
→ Make sure `server/nixpacks.toml` is committed and Railway has rebuilt the deployment after it was added. Check the build logs for `nixpacks setup` to confirm the packages were installed.

---

## 📄 License

MIT — do whatever you want with it.