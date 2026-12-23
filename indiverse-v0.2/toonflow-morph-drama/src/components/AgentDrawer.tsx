import { useState } from 'react';
import { Bot, Check, Loader2, Send, Sparkles, X } from 'lucide-react';
import type { AgentAction, AgentMessage, ToonflowProject } from '../types/toonflow';

interface AgentDrawerProps {
  open: boolean;
  project: ToonflowProject;
  messages: AgentMessage[];
  onClose: () => void;
  onAddMessage: (msg: AgentMessage) => void;
  onMarkActionApplied: (messageId: string, label: string) => void;
  onApplyAction: (action: AgentAction) => void;
}

const QUICK_PROMPTS = [
  'Break the current scene into 3 connected storyboard shots',
  'Extract main characters and a night courtyard location',
  'Create a suspense dialogue audio cue and matching shot node',
];

export function AgentDrawer({
  open,
  project,
  messages,
  onClose,
  onAddMessage,
  onMarkActionApplied,
  onApplyAction,
}: AgentDrawerProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: AgentMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    onAddMessage(userMsg);
    setInput('');
    setLoading(true);
    setErrorMsg(null);

    try {
      const resp = await fetch('/api/ai/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: [...messages, userMsg].map((m) => ({ role: m.role, text: m.text })),
          projectContext: {
            name: project.name,
            style: project.style,
            aspectRatio: project.aspectRatio,
            assets: project.assets.map((a) => `${a.name} (${a.category})`),
            nodeCount: project.nodes.length,
            episodeCount: project.episodes.length,
            storyExcerpt: project.sourceStory,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Agent request failed');
      }

      const assistantMsg: AgentMessage = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant',
        text: data.reply || 'Updated production plan ready.',
        timestamp: new Date().toISOString(),
        actions: Array.isArray(data.actions) ? data.actions : [],
        appliedActionLabels: [],
      };
      onAddMessage(assistantMsg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Agent');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-xs md:static md:inset-auto md:z-auto md:block md:h-full md:w-[360px] md:shrink-0 md:bg-transparent md:backdrop-blur-none"
    >
      <aside
        aria-label="Toonflow AI Agent"
        onClick={(e) => e.stopPropagation()}
        className="pb-safe flex h-[82dvh] w-full flex-col rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl md:h-full md:rounded-none md:border-l md:border-t-0 md:shadow-none dark:border-slate-800 dark:bg-[#161922]"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300 md:hidden dark:bg-slate-700" />
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Toonflow Agent
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Canvas &amp; Storyboard Director
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Agent"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 md:min-h-0 md:min-w-0 md:p-1.5 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
                Ask me to plan shots, build connected node graphs on your canvas, or extract characters and locations from your story.
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Quick Director Prompts
                </p>
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendPrompt(q)}
                    className="block min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-xs text-slate-700 transition-colors hover:border-blue-500 hover:text-blue-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:border-blue-400"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-200'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>
            </div>

            {msg.role === 'assistant' && msg.actions && msg.actions.length > 0 && (
              <div className="mt-2 w-full space-y-1.5">
                {msg.actions.map((action) => {
                  const applied = msg.appliedActionLabels?.includes(action.label);
                  return (
                    <button
                      key={action.label}
                      type="button"
                      disabled={applied}
                      onClick={() => {
                        onApplyAction(action);
                        onMarkActionApplied(msg.id, action.label);
                      }}
                      className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        applied
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                          : 'border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300 dark:hover:bg-blue-950/60'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {applied ? (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">{action.label}</span>
                      </span>
                      <span className="shrink-0 text-[11px]">
                        {applied ? 'Applied' : 'Apply'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Planning nodes and shots...</span>
          </div>
        )}

        {errorMsg && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-600 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="border-t border-slate-200 p-3 dark:border-slate-800"
      >
        <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 focus-within:border-blue-500 dark:border-slate-700 dark:bg-slate-900">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder="Ask Toonflow Agent to add nodes or plan shots..."
            className="flex-1 resize-none bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:opacity-45 md:h-8 md:w-8"
          >
            <Send className="h-4 w-4 md:h-3.5 md:w-3.5" />
          </button>
        </div>
      </form>
      </aside>
    </div>
  );
}
