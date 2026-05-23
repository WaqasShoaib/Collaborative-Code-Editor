import { Link } from "react-router-dom";
import useIdentity from "../hooks/useIdentity";

/**
 * Shared top navigation bar for non-room pages.
 * Shows logo left + optional avatar/identity controls right.
 */
export default function Navbar() {
  const { username, color, clearUsername } = useIdentity();

  // First letter of username for the avatar
  const initial = username ? username[0].toUpperCase() : null;

  return (
    <nav className="sticky top-0 z-50 bg-[#0f1117] border-b border-[#2a2d3a] h-14 flex items-center px-6 font-sans">
      <div className="max-w-5xl mx-auto w-full flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 no-underline group">
          <div className="w-7 h-7 bg-[#6366f1] rounded-md flex items-center justify-center flex-shrink-0 group-hover:bg-[#4f46e5] transition-colors duration-150">
            <span className="text-white font-bold text-[11px] font-mono select-none">
              {"</>"}
            </span>
          </div>
          <span className="font-semibold text-[#f1f5f9] text-[15px] tracking-tight">
            CodeSync
          </span>
        </Link>

        {/* Right side */}
        <div className="flex items-center gap-3">
          {username ? (
            <>
              {/* Avatar bubble */}
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold select-none"
                style={{ backgroundColor: color }}
                title={username}
              >
                {initial}
              </div>
              {/* Name */}
              <span className="text-[#f1f5f9] text-sm hidden sm:inline">
                {username}
              </span>
              {/* Not you? */}
              <button
                onClick={clearUsername}
                className="text-[#64748b] hover:text-[#f1f5f9] text-xs transition-colors duration-150"
                title="Change display name"
              >
                Not you?
              </button>
            </>
          ) : (
            <span className="text-[#64748b] text-sm">No account needed</span>
          )}
        </div>
      </div>
    </nav>
  );
}
