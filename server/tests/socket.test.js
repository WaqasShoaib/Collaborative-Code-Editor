import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";
import { io as ioclient } from "socket.io-client";

// ── Mock Session ──────────────────────────────────────────────────────────────
vi.mock("../models/Session.js", () => ({
  default: {
    findOne: vi.fn(),
    create: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

import Session from "../models/Session.js";
import { createApp, WELCOME_COMMENT } from "../app.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

const TEST_PORT = 3098;
const SERVER_URL = `http://localhost:${TEST_PORT}`;

/** Wait for a socket event, reject on timeout */
function waitFor(socket, event, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`Timed out waiting for "${event}"`)),
      timeoutMs,
    );
    socket.once(event, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

/** Connect a socket.io client and wait for the 'connect' event */
function connect(opts = {}) {
  return new Promise((resolve, reject) => {
    const s = ioclient(SERVER_URL, {
      transports: ["websocket"],
      forceNew: true,
      ...opts,
    });
    s.once("connect", () => resolve(s));
    s.once("connect_error", reject);
    setTimeout(() => reject(new Error("connect timeout")), 3000);
  });
}

/** Disconnect a socket and wait for the server to process it */
function disconnect(socket) {
  return new Promise((resolve) => {
    socket.once("disconnect", resolve);
    socket.disconnect();
  });
}

// ── Server lifecycle ──────────────────────────────────────────────────────────

let httpServer, rooms;

beforeAll(async () => {
  ({ httpServer, rooms } = createApp({ clientUrl: "*" }));
  await new Promise((resolve) => httpServer.listen(TEST_PORT, resolve));
});

afterAll(async () => {
  await new Promise((resolve, reject) =>
    httpServer.close((err) => (err ? reject(err) : resolve())),
  );
});

beforeEach(() => {
  vi.clearAllMocks();
  Session.findOne.mockResolvedValue({
    content: "// saved code",
    language: "javascript",
  });
  Session.create.mockResolvedValue({
    content: WELCOME_COMMENT,
    language: "javascript",
  });
  Session.findOneAndUpdate.mockResolvedValue({});
});

// ─────────────────────────────────────────────────────────────────────────────
// join-room
// ─────────────────────────────────────────────────────────────────────────────

describe("join-room → room-joined", () => {
  it("emits room-joined to the joining socket", async () => {
    const client = await connect();
    const roomJoined = waitFor(client, "room-joined");
    client.emit("join-room", {
      roomId: "room-jt-1",
      userId: "u1",
      userName: "Alice",
      color: "#f00",
    });
    const data = await roomJoined;
    expect(data).toHaveProperty("content");
    expect(data).toHaveProperty("language");
    expect(data).toHaveProperty("users");
    await disconnect(client);
  });

  it("room-joined content matches saved session", async () => {
    Session.findOne.mockResolvedValue({
      content: "// hello world",
      language: "python",
    });
    const client = await connect();
    const p = waitFor(client, "room-joined");
    client.emit("join-room", {
      roomId: "room-jt-2",
      userId: "u1",
      userName: "Alice",
      color: "#f00",
    });
    const { content, language } = await p;
    expect(content).toBe("// hello world");
    expect(language).toBe("python");
    await disconnect(client);
  });

  it("room-joined seeds with WELCOME_COMMENT when room is new", async () => {
    Session.findOne.mockResolvedValue(null);
    Session.create.mockResolvedValue({
      content: WELCOME_COMMENT,
      language: "javascript",
    });
    const client = await connect();
    const p = waitFor(client, "room-joined");
    client.emit("join-room", {
      roomId: "room-jt-new",
      userId: "u1",
      userName: "Alice",
      color: "#f00",
    });
    const { content } = await p;
    expect(content).toBe(WELCOME_COMMENT);
    await disconnect(client);
  });

  it("room-joined users array includes the joining user", async () => {
    const client = await connect();
    const p = waitFor(client, "room-joined");
    client.emit("join-room", {
      roomId: "room-jt-3",
      userId: "user-abc",
      userName: "Bob",
      color: "#00f",
    });
    const { users } = await p;
    expect(users).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: "user-abc", userName: "Bob" }),
      ]),
    );
    await disconnect(client);
  });

  it("existing users receive user-joined when a second user joins", async () => {
    const roomId = "room-jt-4";
    const clientA = await connect();
    const aJoined = waitFor(clientA, "room-joined");
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    await aJoined;

    const clientB = await connect();
    const userJoined = waitFor(clientA, "user-joined"); // A waits for B's arrival
    clientB.emit("join-room", {
      roomId,
      userId: "uB",
      userName: "Bob",
      color: "#00f",
    });
    const data = await userJoined;

    expect(data).toMatchObject({
      userId: "uB",
      userName: "Bob",
      color: "#00f",
    });
    await disconnect(clientA);
    await disconnect(clientB);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// code-change
// ─────────────────────────────────────────────────────────────────────────────

describe("code-change → code-update", () => {
  async function setupRoom(roomId) {
    const clientA = await connect();
    const clientB = await connect();
    // Register listeners BEFORE emitting so the events are not missed
    const pA = waitFor(clientA, "room-joined");
    const pB = waitFor(clientB, "room-joined");
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId,
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await Promise.all([pA, pB]);
    return { clientA, clientB };
  }

  it("other client receives code-update", async () => {
    const { clientA, clientB } = await setupRoom("room-cc-1");
    const p = waitFor(clientB, "code-update");
    clientA.emit("code-change", {
      roomId: "room-cc-1",
      content: "const x = 42;",
      language: "javascript",
    });
    const { content } = await p;
    expect(content).toBe("const x = 42;");
    await disconnect(clientA);
    await disconnect(clientB);
  });

  it("sender does NOT receive code-update (echo prevention)", async () => {
    const { clientA, clientB } = await setupRoom("room-cc-2");
    let echoed = false;
    clientA.on("code-update", () => {
      echoed = true;
    });
    clientA.emit("code-change", {
      roomId: "room-cc-2",
      content: "no echo",
      language: "javascript",
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(echoed).toBe(false);
    await disconnect(clientA);
    await disconnect(clientB);
  });

  it("code-update includes senderId", async () => {
    const { clientA, clientB } = await setupRoom("room-cc-3");
    const p = waitFor(clientB, "code-update");
    clientA.emit("code-change", {
      roomId: "room-cc-3",
      content: "hello",
      language: "javascript",
    });
    const data = await p;
    expect(data).toHaveProperty("senderId");
    expect(typeof data.senderId).toBe("string");
    await disconnect(clientA);
    await disconnect(clientB);
  });

  it("clients in different rooms do not receive each other code-update", async () => {
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId: "room-iso-A",
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId: "room-iso-B",
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    let leaked = false;
    clientB.on("code-update", () => {
      leaked = true;
    });
    clientA.emit("code-change", {
      roomId: "room-iso-A",
      content: "secret",
      language: "javascript",
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(leaked).toBe(false);
    await disconnect(clientA);
    await disconnect(clientB);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// language-change
// ─────────────────────────────────────────────────────────────────────────────

describe("language-change → language-update", () => {
  it("other client receives language-update", async () => {
    const roomId = "room-lc-1";
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId,
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    const p = waitFor(clientB, "language-update");
    clientA.emit("language-change", { roomId, language: "python" });
    const { language } = await p;
    expect(language).toBe("python");
    await disconnect(clientA);
    await disconnect(clientB);
  });

  it("sender does NOT receive language-update", async () => {
    const roomId = "room-lc-2";
    const clientA = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    await new Promise((r) => setTimeout(r, 100));

    let echoed = false;
    clientA.on("language-update", () => {
      echoed = true;
    });
    clientA.emit("language-change", { roomId, language: "rust" });
    await new Promise((r) => setTimeout(r, 300));
    expect(echoed).toBe(false);
    await disconnect(clientA);
  });

  it("persists language via Session.findOneAndUpdate", async () => {
    const roomId = "room-lc-3";
    const clientA = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    await new Promise((r) => setTimeout(r, 100));

    clientA.emit("language-change", { roomId, language: "typescript" });
    await new Promise((r) => setTimeout(r, 200));
    expect(Session.findOneAndUpdate).toHaveBeenCalledWith(
      { roomId },
      expect.objectContaining({ language: "typescript" }),
      expect.anything(),
    );
    await disconnect(clientA);
  });

  it("supports all 8 languages", async () => {
    const langs = [
      "javascript",
      "typescript",
      "python",
      "rust",
      "go",
      "html",
      "css",
      "json",
    ];
    for (const lang of langs) {
      const roomId = `room-lc-lang-${lang}`;
      const clientA = await connect();
      const clientB = await connect();
      clientA.emit("join-room", {
        roomId,
        userId: "uA",
        userName: "Alice",
        color: "#f00",
      });
      clientB.emit("join-room", {
        roomId,
        userId: "uB",
        userName: "Bob",
        color: "#0f0",
      });
      await new Promise((r) => setTimeout(r, 100));

      const p = waitFor(clientB, "language-update");
      clientA.emit("language-change", { roomId, language: lang });
      const { language } = await p;
      expect(language).toBe(lang);
      await disconnect(clientA);
      await disconnect(clientB);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// cursor-move
// ─────────────────────────────────────────────────────────────────────────────

describe("cursor-move → cursor-update", () => {
  it("other client receives cursor-update with correct fields", async () => {
    const roomId = "room-cur-1";
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId,
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    const p = waitFor(clientB, "cursor-update");
    clientA.emit("cursor-move", {
      roomId,
      userId: "uA",
      position: { lineNumber: 5, column: 10 },
    });
    const data = await p;
    expect(data.userId).toBe("uA");
    expect(data.userName).toBe("Alice");
    expect(data.color).toBe("#f00");
    expect(data.position).toEqual({ lineNumber: 5, column: 10 });
    await disconnect(clientA);
    await disconnect(clientB);
  });

  it("sender does NOT receive their own cursor-update", async () => {
    const roomId = "room-cur-2";
    const clientA = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    await new Promise((r) => setTimeout(r, 100));

    let echoed = false;
    clientA.on("cursor-update", () => {
      echoed = true;
    });
    clientA.emit("cursor-move", {
      roomId,
      userId: "uA",
      position: { lineNumber: 1, column: 1 },
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(echoed).toBe(false);
    await disconnect(clientA);
  });

  it("cursor-move is silently ignored for unknown rooms", async () => {
    const clientA = await connect();
    // Don't join any room — just fire cursor-move
    let threw = false;
    clientA.on("error", () => {
      threw = true;
    });
    clientA.emit("cursor-move", {
      roomId: "nonexistent",
      userId: "uA",
      position: { lineNumber: 1, column: 1 },
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(threw).toBe(false);
    await disconnect(clientA);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// disconnect / user-left
// ─────────────────────────────────────────────────────────────────────────────

describe("disconnect → user-left", () => {
  it("remaining users receive user-left when a peer disconnects", async () => {
    const roomId = "room-dc-1";
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId,
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    const p = waitFor(clientA, "user-left");
    clientB.disconnect();
    const data = await p;
    expect(data.userId).toBe("uB");
    await disconnect(clientA);
  });

  it("user-left includes the userId of the disconnected user", async () => {
    const roomId = "room-dc-2";
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId,
      userId: "leave-me",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    const p = waitFor(clientA, "user-left");
    clientB.disconnect();
    const { userId } = await p;
    expect(userId).toBe("leave-me");
    await disconnect(clientA);
  });

  it("room is removed from memory when the last user leaves", async () => {
    const roomId = "room-dc-cleanup";
    const clientA = await connect();
    clientA.emit("join-room", {
      roomId,
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    await new Promise((r) => setTimeout(r, 150));

    expect(rooms.has(roomId)).toBe(true);
    await disconnect(clientA);
    await new Promise((r) => setTimeout(r, 200));
    expect(rooms.has(roomId)).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Room isolation
// ─────────────────────────────────────────────────────────────────────────────

describe("room isolation", () => {
  it("code-update does not leak between different rooms", async () => {
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId: "iso-room-X",
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId: "iso-room-Y",
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    let leaked = false;
    clientB.on("code-update", () => {
      leaked = true;
    });
    clientA.emit("code-change", {
      roomId: "iso-room-X",
      content: "private",
      language: "javascript",
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(leaked).toBe(false);
    await disconnect(clientA);
    await disconnect(clientB);
  });

  it("user-joined does not leak between different rooms", async () => {
    const clientA = await connect();
    const clientB = await connect();
    const clientC = await connect();
    clientA.emit("join-room", {
      roomId: "iso-room-P",
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId: "iso-room-Q",
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    let leaked = false;
    clientB.on("user-joined", () => {
      leaked = true;
    });
    clientC.emit("join-room", {
      roomId: "iso-room-P",
      userId: "uC",
      userName: "Carol",
      color: "#00f",
    });
    await new Promise((r) => setTimeout(r, 300));
    expect(leaked).toBe(false);
    await disconnect(clientA);
    await disconnect(clientB);
    await disconnect(clientC);
  });

  it("language-update does not leak between different rooms", async () => {
    const clientA = await connect();
    const clientB = await connect();
    clientA.emit("join-room", {
      roomId: "iso-lang-A",
      userId: "uA",
      userName: "Alice",
      color: "#f00",
    });
    clientB.emit("join-room", {
      roomId: "iso-lang-B",
      userId: "uB",
      userName: "Bob",
      color: "#0f0",
    });
    await new Promise((r) => setTimeout(r, 150));

    let leaked = false;
    clientB.on("language-update", () => {
      leaked = true;
    });
    clientA.emit("language-change", { roomId: "iso-lang-A", language: "rust" });
    await new Promise((r) => setTimeout(r, 300));
    expect(leaked).toBe(false);
    await disconnect(clientA);
    await disconnect(clientB);
  });
});
