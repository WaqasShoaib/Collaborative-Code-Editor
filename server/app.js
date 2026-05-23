import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import { nanoid } from "nanoid";
import Session from "./models/Session.js";
import vm from "vm";
import { execFileSync } from "child_process";
import { writeFileSync, mkdtempSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { transform as sucraseTransform } from "sucrase";

// ── Detect available runtimes once at startup ─────────────────────────────────
function detectCmd(candidates) {
  for (const cmd of candidates) {
    try {
      execFileSync(cmd, ["--version"], { timeout: 3000, stdio: "ignore" });
      return cmd;
    } catch {}
  }
  return null;
}

const PYTHON_CMD = detectCmd(["python3", "python"]);
const GO_CMD = detectCmd(["go"]);
const RUST_CMD = detectCmd(["rustc"]);

console.log(
  `[runtime] python=${PYTHON_CMD ?? "none"}  go=${GO_CMD ?? "none"}  rust=${RUST_CMD ?? "none"}`,
);

// ── Local execution helpers ───────────────────────────────────────────────────

/** Run JavaScript in a restricted vm sandbox. */
function execJS(code) {
  const start = Date.now();
  const out = [];
  const errOut = [];

  const fmt = (args) =>
    args
      .map((x) =>
        typeof x === "object" && x !== null ? JSON.stringify(x) : String(x),
      )
      .join(" ");

  const sandbox = vm.createContext({
    console: {
      log: (...a) => out.push(fmt(a)),
      info: (...a) => out.push(fmt(a)),
      warn: (...a) => out.push(fmt(a)),
      error: (...a) => errOut.push(fmt(a)),
    },
    // Safe globals
    Math,
    JSON,
    Date,
    RegExp,
    Error,
    TypeError,
    RangeError,
    SyntaxError,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Symbol,
    BigInt,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    encodeURI,
    decodeURI,
    setTimeout: () => {},
    setInterval: () => {},
    clearTimeout: () => {},
    clearInterval: () => {},
    undefined,
    NaN,
    Infinity,
  });

  try {
    vm.runInContext(code, sandbox, { timeout: 10_000 });
  } catch (err) {
    return {
      output: out.join("\n"),
      stderr: err.message,
      ms: Date.now() - start,
    };
  }

  return {
    output: out.join("\n"),
    stderr: errOut.join("\n"),
    ms: Date.now() - start,
  };
}

/** Transpile TypeScript → JavaScript with sucrase, then run in vm. */
function execTS(code) {
  try {
    const { code: jsCode } = sucraseTransform(code, {
      transforms: ["typescript"],
    });
    return execJS(jsCode);
  } catch (err) {
    return { output: "", stderr: `TypeScript error: ${err.message}`, ms: 0 };
  }
}

/** Run Python via subprocess. */
function execPython(code) {
  if (!PYTHON_CMD) {
    return {
      output: "",
      stderr: "Python is not installed on this server.",
      ms: 0,
    };
  }
  const start = Date.now();
  try {
    const stdout = execFileSync(PYTHON_CMD, ["-c", code], {
      timeout: 10_000,
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });
    return { output: stdout.trimEnd(), stderr: "", ms: Date.now() - start };
  } catch (err) {
    return {
      output: (err.stdout ?? "").trimEnd(),
      stderr: (err.stderr ?? err.message).trimEnd(),
      ms: Date.now() - start,
    };
  }
}

/** Run Go via `go run <tempfile>`. */
function execGo(code) {
  if (!GO_CMD) {
    return { output: "", stderr: "Go is not installed on this server.", ms: 0 };
  }
  const start = Date.now();
  const dir = mkdtempSync(join(tmpdir(), "gorun-"));
  const src = join(dir, "main.go");
  writeFileSync(src, code);
  try {
    const stdout = execFileSync(GO_CMD, ["run", src], {
      timeout: 30_000,
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });
    return { output: stdout.trimEnd(), stderr: "", ms: Date.now() - start };
  } catch (err) {
    return {
      output: (err.stdout ?? "").trimEnd(),
      stderr: (err.stderr ?? err.message).trimEnd(),
      ms: Date.now() - start,
    };
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

/** Compile and run Rust via `rustc`. */
function execRust(code) {
  if (!RUST_CMD) {
    return {
      output: "",
      stderr: "Rust (rustc) is not installed on this server.",
      ms: 0,
    };
  }
  const start = Date.now();
  const dir = mkdtempSync(join(tmpdir(), "rustrun-"));
  const src = join(dir, "main.rs");
  const bin = join(dir, process.platform === "win32" ? "main.exe" : "main");
  writeFileSync(src, code);
  try {
    // Compile
    execFileSync(RUST_CMD, [src, "-o", bin], {
      timeout: 60_000,
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });
    // Run
    const stdout = execFileSync(bin, [], {
      timeout: 10_000,
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });
    return { output: stdout.trimEnd(), stderr: "", ms: Date.now() - start };
  } catch (err) {
    return {
      output: (err.stdout ?? "").trimEnd(),
      stderr: (err.stderr ?? err.message).trimEnd(),
      ms: Date.now() - start,
    };
  } finally {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {}
  }
}

/** Dispatch to the right executor. */
async function executeLocally(language, code) {
  switch (language) {
    case "javascript":
      return execJS(code);
    case "typescript":
      return execTS(code);
    case "python":
      return execPython(code);
    case "go":
      return execGo(code);
    case "rust":
      return execRust(code);
    case "html":
    case "css":
    case "json":
      return {
        output: "",
        stderr: `"${language}" cannot be executed directly. Switch to JavaScript, TypeScript, Python, Go, or Rust.`,
        ms: 0,
      };
    default:
      return {
        output: "",
        stderr: `Unsupported language: "${language}".`,
        ms: 0,
      };
  }
}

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
export function createApp({
  clientUrl = process.env.CLIENT_URL || "http://localhost:5173",
} = {}) {
  const app = express();
  const httpServer = createServer(app);

  app.use(cors({ origin: clientUrl, credentials: true }));
  app.use(express.json());

  const io = new Server(httpServer, {
    cors: { origin: clientUrl, methods: ["GET", "POST"], credentials: true },
    transports: ["websocket", "polling"],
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
        language: "javascript",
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
          { upsert: true, new: true },
        );
      } catch (err) {
        console.error(`Failed to persist room ${roomId}:`, err.message);
      }
    }, 2000);
  }

  // ── REST endpoints ────────────────────────────────────────────────────────

  app.post("/api/rooms", async (req, res) => {
    try {
      const roomId = nanoid(10);
      await getOrCreateSession(roomId);
      res.json({ roomId });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  // ── Code execution (local engine) ────────────────────────────────────────
  // JS/TS: Node.js vm sandbox  |  Python: subprocess  |  Go/Rust: temp-file compile+run
  // No external API keys required.

  app.post("/api/execute", async (req, res) => {
    const { language, code } = req.body ?? {};

    if (!language || code === undefined) {
      return res.status(400).json({
        output: "",
        stderr: "Missing language or code in request body.",
        ms: 0,
        language,
      });
    }

    try {
      const result = await executeLocally(language, code);
      return res.json({ ...result, language });
    } catch (err) {
      return res.status(500).json({
        output: "",
        stderr: `Execution engine error: ${err.message}`,
        ms: 0,
        language,
      });
    }
  });

  // ── Socket.io ─────────────────────────────────────────────────────────────

  io.on("connection", (socket) => {
    socket.on("join-room", async ({ roomId, userId, userName, color }) => {
      socket.join(roomId);
      const room = getRoom(roomId);
      room.users.set(socket.id, { userId, userName, color });

      let session;
      try {
        session = await getOrCreateSession(roomId);
      } catch {
        session = { content: WELCOME_COMMENT, language: "javascript" };
      }

      socket.emit("room-joined", {
        content: session.content,
        language: session.language,
        users: [...room.users.values()],
      });

      socket.to(roomId).emit("user-joined", { userId, userName, color });
    });

    socket.on("code-change", ({ roomId, content, language }) => {
      socket.to(roomId).emit("code-update", { content, senderId: socket.id });
      scheduleSave(roomId, content, language || "javascript");
    });

    socket.on("language-change", async ({ roomId, language }) => {
      socket.to(roomId).emit("language-update", { language });
      try {
        await Session.findOneAndUpdate(
          { roomId },
          { language, updatedAt: new Date() },
          { upsert: true },
        );
      } catch (err) {
        console.error("language-change DB error:", err.message);
      }
    });

    socket.on("cursor-move", ({ roomId, userId, position }) => {
      const room = rooms.get(roomId);
      if (!room) return;
      const user = room.users.get(socket.id);
      if (!user) return;
      socket.to(roomId).emit("cursor-update", {
        userId,
        userName: user.userName,
        color: user.color,
        position,
      });
    });

    // run-result — broadcast execution output to the whole room (including sender)
    socket.on("run-result", ({ roomId, output, stderr, language, ms }) => {
      io.to(roomId).emit("run-result", { output, stderr, language, ms });
    });

    socket.on("disconnect", () => {
      for (const [roomId, room] of rooms.entries()) {
        if (room.users.has(socket.id)) {
          const user = room.users.get(socket.id);
          room.users.delete(socket.id);
          io.to(roomId).emit("user-left", { userId: user.userId });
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
