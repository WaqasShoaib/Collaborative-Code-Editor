import { useState, useRef, useEffect } from "react";
import { User } from "lucide-react";

/**
 * Blocks room access until the user picks a display name.
 *
 * Props:
 *   onSubmit(name: string) — called when the user confirms their name
 */
export default function UsernameModal({ onSubmit }) {
  const [value, setValue] = useState("");
  const inputRef = useRef(null);

  // Auto-focus the input when the modal mounts
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length < 2) return;
    onSubmit(trimmed);
  }

  const valid = value.trim().length >= 2;

  return (
    /* Backdrop */
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
      {/* Card */}
      <div className="modal-content bg-[#1a1d27] border border-[#2a2d3a] rounded-xl w-full max-w-[400px] p-8 shadow-2xl">
        {/* Icon */}
        <div className="w-10 h-10 bg-[#6366f1]/10 border border-[#6366f1]/20 rounded-xl flex items-center justify-center mb-5">
          <User size={18} className="text-[#6366f1]" />
        </div>

        {/* Heading */}
        <h2 className="text-lg font-semibold text-[#f1f5f9] mb-1">
          What should we call you?
        </h2>
        <p className="text-sm text-[#64748b] mb-6">
          Your name appears as a cursor label for your teammates.
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. Alex"
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            className="w-full bg-[#0f1117] border border-[#2a2d3a] focus:border-[#6366f1] rounded-lg px-4 py-2.5 text-[#f1f5f9] placeholder-[#64748b] text-sm outline-none transition-colors duration-150"
          />

          <button
            type="submit"
            disabled={!valid}
            className="w-full bg-[#6366f1] hover:bg-[#4f46e5] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium py-2.5 rounded-lg transition-all duration-150 text-sm"
          >
            Enter room →
          </button>
        </form>

        {/* Hint */}
        <p className="mt-4 text-center text-xs text-[#64748b]">
          Saved locally — you won't be asked again.
        </p>
      </div>
    </div>
  );
}
