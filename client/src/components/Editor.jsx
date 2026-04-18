import { useRef, useEffect, useCallback } from "react";
import MonacoEditor from "@monaco-editor/react";

const DEBOUNCE_MS = 50;

const MONACO_LANG_MAP = {
  javascript: "javascript",
  typescript: "typescript",
  python: "python",
  rust: "rust",
  go: "go",
  html: "html",
  css: "css",
  json: "json",
};

// Sanitize a userId into a valid CSS class name segment
function userClass(userId) {
  return `rc-${userId.replace(/[^a-z0-9]/gi, "").slice(0, 20)}`;
}

// Inject (once) a <style> block for a specific remote user's cursor color
function ensureCursorStyle(userId, color) {
  const cls = userClass(userId);
  const styleId = `cursor-style-${cls}`;
  if (document.getElementById(styleId)) return cls;

  const style = document.createElement("style");
  style.id = styleId;
  // The decoration lands on a zero-width range; we draw a colored left-border
  // via an ::after pseudo-element to simulate a cursor caret.
  style.textContent = `
    .${cls} {
      border-left: 2px solid ${color};
      margin-left: -1px;
      animation: cursorBlink 1.2s ease-in-out infinite;
    }
    .${cls}-label {
      background: ${color};
      color: #fff;
      font-size: 10px;
      font-family: 'JetBrains Mono', monospace;
      padding: 1px 4px;
      border-radius: 3px;
      line-height: 1;
      pointer-events: none;
      white-space: nowrap;
      opacity: 0.9;
    }
    @keyframes cursorBlink {
      0%, 100% { opacity: 1;   }
      50%       { opacity: 0.3; }
    }
  `;
  document.head.appendChild(style);
  return cls;
}

export default function Editor({
  roomId,
  socket,
  content,
  setContent,
  language,
  localUser,
  remoteCursors,
}) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const suppressRef = useRef(false);
  const debounceTimer = useRef(null);
  // Map<userId, string[]>  — Monaco decoration ID arrays, one entry per user
  const decorationsRef = useRef({});

  // ── Apply remote content without clobbering local cursor position ──────────
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const model = editor.getModel();
    const remoteValue = content;
    if (!model || remoteValue === model.getValue()) return;

    const position = editor.getPosition();
    const selections = editor.getSelections();

    suppressRef.current = true;
    editor.executeEdits("remote", [
      {
        range: model.getFullModelRange(),
        text: remoteValue,
      },
    ]);
    suppressRef.current = false;

    // Restore cursor / selection
    if (selections?.length) editor.setSelections(selections);
    else if (position) editor.setPosition(position);
  }, [content]);

  // ── Render per-user cursor decorations ────────────────────────────────────
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const incoming = Object.values(remoteCursors).filter(
      (c) => c.userId !== localUser.userId && c.position,
    );

    // Build a set of current userIds so we can clear stale ones
    const activeIds = new Set(incoming.map((c) => c.userId));

    // Clear decorations for users who left
    for (const uid of Object.keys(decorationsRef.current)) {
      if (!activeIds.has(uid)) {
        decorationsRef.current[uid] = editor.deltaDecorations(
          decorationsRef.current[uid] ?? [],
          [],
        );
        delete decorationsRef.current[uid];
      }
    }

    // Upsert decorations for each active remote user
    for (const { userId, color, userName, position } of incoming) {
      const cls = ensureCursorStyle(userId, color);
      const { lineNumber, column } = position;

      const newDecs = [
        // Cursor caret — zero-width range with a colored left border
        {
          range: new monaco.Range(lineNumber, column, lineNumber, column),
          options: {
            className: cls,
            zIndex: 10,
            hoverMessage: { value: `**${userName}**` },
            stickiness:
              monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        },
        // Name label above the caret — shown as a "before content" decoration
        // on the same line so it floats over the text without shifting layout.
        {
          range: new monaco.Range(lineNumber, column, lineNumber, column),
          options: {
            before: {
              content: userName,
              inlineClassName: `${cls}-label`,
            },
            stickiness:
              monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          },
        },
      ];

      decorationsRef.current[userId] = editor.deltaDecorations(
        decorationsRef.current[userId] ?? [],
        newDecs,
      );
    }
  }, [remoteCursors, localUser.userId]);

  // ── Monaco mount ──────────────────────────────────────────────────────────
  const handleEditorDidMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;

      editor.onDidChangeCursorPosition((e) => {
        if (!socket) return;
        socket.emit("cursor-move", {
          roomId,
          userId: localUser.userId,
          position: {
            lineNumber: e.position.lineNumber,
            column: e.position.column,
          },
        });
      });
    },
    [socket, roomId, localUser.userId],
  );

  // ── onChange — debounced broadcast ────────────────────────────────────────
  const handleChange = useCallback(
    (value) => {
      if (suppressRef.current) return;

      setContent(value ?? "");

      clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        if (!socket) return;
        socket.emit("code-change", {
          roomId,
          content: value ?? "",
          language,
        });
      }, DEBOUNCE_MS);
    },
    [socket, roomId, language, setContent],
  );

  // Cleanup debounce timer on unmount
  useEffect(() => () => clearTimeout(debounceTimer.current), []);

  return (
    <MonacoEditor
      height="100%"
      language={MONACO_LANG_MAP[language] ?? "javascript"}
      value={content}
      theme="vs-dark"
      onChange={handleChange}
      onMount={handleEditorDidMount}
      options={{
        fontSize: 14,
        fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
        fontLigatures: true,
        minimap: { enabled: false },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        lineNumbers: "on",
        renderLineHighlight: "all",
        cursorBlinking: "smooth",
        smoothScrolling: true,
        tabSize: 2,
        wordWrap: "on",
        padding: { top: 16 },
      }}
    />
  );
}
