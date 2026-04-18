/**
 * Renders a row of avatar bubbles for each connected user.
 * The local user is always shown first, with a subtle ring.
 */
export default function Presence({ users, localUser }) {
  if (!users.length) return null;

  // Put local user first, then remotes
  const sorted = [
    ...users.filter((u) => u.userId === localUser.userId),
    ...users.filter((u) => u.userId !== localUser.userId),
  ];

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
      {sorted.map((user) => {
        const isLocal = user.userId === localUser.userId;
        const initials = user.userName
          .split(' ')
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);

        return (
          <div
            key={user.userId}
            className="relative group flex-shrink-0"
          >
            {/* Avatar bubble */}
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold select-none transition-transform group-hover:scale-110 ${isLocal ? 'ring-2 ring-white ring-offset-1 ring-offset-[#161b22]' : ''}`}
              style={{ backgroundColor: user.color }}
              title={user.userName + (isLocal ? ' (you)' : '')}
            >
              {initials}
            </div>

            {/* Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
              <div className="bg-[#1c2128] border border-[#30363d] text-white text-xs rounded-lg px-2.5 py-1 whitespace-nowrap shadow-xl">
                {user.userName}{isLocal ? ' (you)' : ''}
              </div>
              <div className="w-2 h-2 bg-[#1c2128] border-r border-b border-[#30363d] rotate-45 mx-auto -mt-1" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
