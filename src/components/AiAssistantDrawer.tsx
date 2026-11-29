import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  CheckCircle2,
  Send,
  Trash2,
  X,
  AlertCircle,
  Zap,
} from 'lucide-react';

export type AiSpeedMode = 'fast' | 'deep';

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: { name: string; summary: string; ok: boolean }[];
  error?: boolean;
  hasSnapshot?: boolean;
  elapsedMs?: number;
}

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  messages: AiChatMessage[];
  busy: boolean;
  streamingText?: string;
  speedMode: AiSpeedMode;
  onChangeSpeedMode: (mode: AiSpeedMode) => void;
  includeSnapshot: boolean;
  onToggleSnapshot: () => void;
  onSend: (prompt: string) => void;
  onClearChat: () => void;
}

const STARTER_PROMPTS = [
  'Design a realistic brick house with clay tile roof, windows, patio, pool, oak trees & grass lawn',
  'Build a 4-legged walnut table with brushed steel legs',
  'Create a steel plate with a central circular cutout',
  'Measure total volume and bounding box of all 3D solids',
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  messages,
  busy,
  streamingText,
  speedMode,
  onChangeSpeedMode,
  includeSnapshot,
  onToggleSnapshot,
  onSend,
  onClearChat,
}) => {
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy, streamingText]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || busy) return;
    setDraft('');
    onSend(trimmed);
  };

  return (
    <aside className="z-30 flex w-80 sm:w-96 shrink-0 flex-col border-l border-zinc-800 bg-[#18181b] shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded border border-cyan-500/40 bg-cyan-500/15 text-cyan-400">
            <Bot className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="font-display text-xs font-semibold text-zinc-100">
              HelixCAD AI Copilot
            </h2>
            <p className="text-[10px] text-zinc-400">
              Streaming · Full 2D/3D CAD &amp; Exterior Control
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              onChangeSpeedMode(speedMode === 'fast' ? 'deep' : 'fast')
            }
            title={
              speedMode === 'fast'
                ? 'Ultra-Fast mode (instant response)'
                : 'Deep Engineering mode'
            }
            className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
              speedMode === 'fast'
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-300'
            }`}
          >
            <Zap className="h-2.5 w-2.5" />
            <span>{speedMode === 'fast' ? 'Ultra' : 'Deep'}</span>
          </button>
          <button
            type="button"
            onClick={onClearChat}
            title="Clear conversation"
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close AI Copilot"
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="space-y-3 pt-2">
            <p className="text-xs leading-relaxed text-zinc-400">
              Ask me to design complete photorealistic buildings &amp; yards, create 3D assemblies, run Boolean cuts, inspect volumes, or export files.
            </p>
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-zinc-500">
                Try asking:
              </div>
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onSend(p)}
                  className="block w-full rounded border border-zinc-800 bg-zinc-900/70 px-2.5 py-2 text-left text-xs text-zinc-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col gap-1.5 ${
                m.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-md px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-100'
                    : m.error
                    ? 'border border-rose-500/40 bg-rose-500/10 text-rose-200'
                    : 'border border-zinc-800 bg-zinc-900/80 text-zinc-200'
                }`}
              >
                {m.hasSnapshot && (
                  <div className="mb-1 flex items-center gap-1 text-[10px] text-cyan-300">
                    <Camera className="h-3 w-3" />
                    <span>Viewport view attached</span>
                  </div>
                )}

                {m.error && (
                  <div className="mb-1 flex items-center gap-1.5 font-semibold text-rose-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Error</span>
                  </div>
                )}

                <div className="whitespace-pre-wrap break-words">{m.text}</div>

                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-zinc-800 pt-2">
                    {m.actions.map((act, i) => (
                      <div
                        key={`${m.id}-act-${i}`}
                        className="flex items-start gap-1.5 font-mono text-[10px] text-zinc-400"
                      >
                        <CheckCircle2
                          className={`mt-0.5 h-3 w-3 shrink-0 ${
                            act.ok ? 'text-cyan-400' : 'text-rose-400'
                          }`}
                        />
                        <span>
                          <span className="text-zinc-300">{act.name}</span>:{' '}
                          {act.summary}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {typeof m.elapsedMs === 'number' && m.role === 'assistant' && !m.error && (
                  <div className="mt-1.5 text-right font-mono text-[9px] text-zinc-500">
                    {(m.elapsedMs / 1000).toFixed(2)}s
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {busy && (
          <div className="max-w-[92%] rounded-md border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-xs text-zinc-300">
            {streamingText ? (
              <div className="whitespace-pre-wrap break-words">{streamingText}</div>
            ) : (
              <span className="text-zinc-400">Building &amp; streaming response...</span>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Footer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-zinc-800 bg-zinc-900/50 p-2.5 space-y-2"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onToggleSnapshot}
            className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
              includeSnapshot
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Attach live 3D/2D viewport screenshot with your prompt"
          >
            <Camera className="h-3 w-3" />
            <span>{includeSnapshot ? 'Viewport Vision: On' : 'Attach Viewport'}</span>
          </button>
          <span className="font-mono text-[10px] text-zinc-500">
            Undoable (Ctrl+Z)
          </span>
        </div>

        <div className="flex items-end gap-1.5">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask HelixCAD AI to build, edit, measure, or export..."
            className="flex-1 resize-none rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-cyan-500 text-zinc-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-600"
            title="Send to AI Copilot"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </aside>
  );
};
