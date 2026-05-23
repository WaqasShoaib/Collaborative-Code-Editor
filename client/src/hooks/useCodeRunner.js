import { useState, useCallback } from "react";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:3001";

const NON_EXECUTABLE = new Set(["html", "css", "json"]);

/**
 * Provides a run() function that calls our server-side /api/execute proxy.
 * The server handles Piston → codapi fallback logic, keeping the client simple.
 *
 * Returns:
 *   run(code, language)  — async, always returns a runResult object
 *   result               — null | { output, stderr, ms, language }
 *   running              — boolean
 *   setExternalResult    — inject a result received via socket from a peer
 */
export default function useCodeRunner() {
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  const run = useCallback(async (code, language) => {
    // Short-circuit non-executable languages before hitting the network
    if (NON_EXECUTABLE.has(language)) {
      const r = {
        output: "",
        stderr: `"${language}" cannot be executed directly. Switch to JavaScript, TypeScript, Python, Rust, or Go.`,
        ms: 0,
        language,
      };
      setResult(r);
      return r;
    }

    setRunning(true);
    const start = Date.now();

    try {
      const res = await fetch(`${SERVER_URL}/api/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code }),
      });

      const data = await res.json();
      const ms = Date.now() - start;

      // Server always returns { output, stderr, ms, language } even on error paths
      const runResult = {
        output: data.output ?? "",
        stderr: data.stderr ?? "",
        ms: data.ms ?? ms,
        language: data.language ?? language,
      };

      setResult(runResult);
      return runResult;
    } catch (err) {
      // Network-level failure (server unreachable, etc.)
      const ms = Date.now() - start;
      const runResult = {
        output: "",
        stderr: `Could not reach the execution server: ${err.message}`,
        ms,
        language,
      };
      setResult(runResult);
      return runResult;
    } finally {
      setRunning(false);
    }
  }, []);

  // Called when a run-result event arrives via socket from a peer
  const setExternalResult = useCallback((runResult) => {
    setResult(runResult);
  }, []);

  return { run, result, running, setExternalResult };
}
