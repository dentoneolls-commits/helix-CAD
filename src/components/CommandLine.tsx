import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, Terminal, WifiOff } from 'lucide-react';
import { CommandLogEntry } from '../types/cad';

interface CommandLineProps {
  logs: CommandLogEntry[];
  onExecute: (cmd: string) => void;
  onOpenAdminModal?: () => void;
  isUnlocked?: boolean;
  isOnline?: boolean;
}

const QUICK_COMMANDS = [
  'BOX',
  'SPHERE',
  'CYLINDER',
  'LINE',
  'CIRCLE',
  'EXTRUDE',
  'MOVE',
  'ROTATE',
  'SCALE',
  'DELETE',
  'GRID',
  'ZOOM',
];

export const CommandLine: React.FC<CommandLineProps> = ({
  logs,
  onExecute,
  onOpenAdminModal,
  isUnlocked = false,
  isOnline = true,
}) => {
  const [input, setInput] = useState('');
  const [expanded, setExpanded] = useState(true);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const logEndRef = useRef<HTMLDivElement>(null);

  const inputHistory = logs
    .filter((l) => l.type === 'input')
    .map((l) => l.text);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onExecute(trimmed);
    setInput('');
    setHistoryIdx(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (inputHistory.length === 0) return;
      const nextIdx =
        historyIdx === -1 ? inputHistory.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(inputHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx === -1) return;
      if (historyIdx >= inputHistory.length - 1) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(inputHistory[nextIdx]);
      }
    }
  };

  return (
    <section className="z-20 flex flex-col border-t border-zinc-800 bg-[#18181b] select-none">
      {/* History Drawer */}
      {expanded && (
        <div className="max-h-24 overflow-y-auto border-b border-zinc-800/80 bg-zinc-950/60 px-3 py-1.5 font-mono text-[11px] leading-relaxed">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className={
                entry.type === 'error'
                  ? 'text-rose-400'
                  : entry.type === 'input'
                  ? 'text-cyan-300'
                  : entry.type === 'info'
                  ? 'text-zinc-400'
                  : 'text-zinc-300'
              }
            >
              <span className="mr-2 text-zinc-600">{entry.timestamp}</span>
              <span>{entry.text}</span>
            </div>
          ))}
          <div ref={logEndRef} />
        </div>
      )}

      {/* Command Input Row + Subtle Footer Links */}
      <div className="flex h-9 items-center justify-between gap-2 px-3">
        <form onSubmit={handleSubmit} className="flex flex-1 items-center gap-2 min-w-0">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <label
            htmlFor="cad-command-input"
            className="font-mono text-xs font-semibold text-zinc-400 shrink-0"
          >
            Command:
          </label>
          <input
            id="cad-command-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type BOX, SPHERE, CYLINDER, LINE, CIRCLE, EXTRUDE, MOVE, STEP, DXF, STL, PDF, or HELP..."
            autoComplete="off"
            spellCheck={false}
            className="w-full min-w-0 bg-transparent font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none"
          />
        </form>

        {/* Quick Command Chips */}
        <div className="hidden xl:flex items-center gap-1 shrink-0">
          {QUICK_COMMANDS.slice(0, 7).map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => onExecute(cmd)}
              className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isOnline && (
            <span
              title="Offline Mode — projects auto-saved locally"
              className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"
            >
              <WifiOff className="h-2.5 w-2.5" />
              <span>Offline</span>
            </span>
          )}

          {isUnlocked && (
            <span
              title="Exports Active"
              className="hidden sm:inline-flex items-center gap-1 text-[10px] text-emerald-400"
            >
              <ShieldCheck className="h-3 w-3" />
              <span>Export Ready</span>
            </span>
          )}

          {onOpenAdminModal && (
            <button
              type="button"
              onClick={onOpenAdminModal}
              title="Admin Access"
              className="text-[10px] text-zinc-600 transition-colors hover:text-zinc-300 px-1"
            >
              Admin
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Collapse Command Log' : 'Expand Command Log'}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
