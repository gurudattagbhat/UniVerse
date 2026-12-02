import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Sparkles,
  Cpu,
  CheckCircle2,
  RefreshCw,
  HelpCircle,
  History,
  Trash2,
  ChevronDown,
  ChevronUp,
  Clock,
  Terminal,
  Maximize2,
  Minimize2,
  Plus,
  MessageSquare,
} from 'lucide-react';
import { api } from '../api';
import DataVisualiser from './DataVisualiser';

const LIVE_STAGES = [
  'Intent & Context Analysis',
  'Schema & Relationship Mapping',
  'Autonomous Query Planning',
  'Read-Only Execution & Validation',
  'Insight Synthesis & Visualization',
];

function renderInlineFormatting(text) {
  // Parse **bold** and `code` tokens safely into React elements
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 font-mono text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAnswer({ content }) {
  if (!content) return null;
  const lines = content.split('\n');

  return (
    <div className="space-y-1.5 text-sm text-slate-200 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }

        // Headings
        if (line.startsWith('### ') || line.startsWith('## ')) {
          const clean = line.replace(/^#{2,3}\s+/, '');
          return (
            <h4 key={idx} className="text-sm font-bold text-white pt-1">
              {renderInlineFormatting(clean)}
            </h4>
          );
        }

        // Bullet list items (- or * )
        if (/^[-*•]\s+/.test(line)) {
          const itemText = line.replace(/^[-*•]\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-2 shrink-0" />
              <span className="flex-1">{renderInlineFormatting(itemText)}</span>
            </div>
          );
        }

        // Numbered list items (1. , 2. )
        const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold text-cyan-400 mt-0.5 shrink-0">
                {numMatch[1]}.
              </span>
              <span className="flex-1">{renderInlineFormatting(numMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
}

function AgentStepsTrace({ steps = [], totalDuration }) {
  const [expanded, setExpanded] = useState(false);
  if (!steps.length) return null;

  return (
    <div className="mt-2.5 rounded-xl border border-indigo-500/20 bg-indigo-500/[0.06] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-2 text-xs text-indigo-200 hover:bg-indigo-500/10 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 font-medium">
          <Terminal className="w-3.5 h-3.5 text-indigo-400" />
          <span>Agent Execution Trace ({steps.length} stages)</span>
          {totalDuration && (
            <span className="text-[11px] font-mono text-slate-400">• {totalDuration} ms</span>
          )}
        </span>
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-3 pb-3 pt-1 space-y-2 border-t border-indigo-500/15"
          >
            {steps.map((step, i) => (
              <div key={i} className="flex items-start gap-2.5 text-xs">
                {step.status === 'adapted' ? (
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                ) : step.status === 'needs_clarification' ? (
                  <HelpCircle className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{step.stage}</span>
                    <span className="font-mono text-[10px] text-slate-400">{step.duration_ms} ms</span>
                  </div>
                  <p className="text-slate-400 text-[11px] mt-0.5">{step.detail}</p>
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function createSessionId() {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function AgentWorkspace({ initialPrompt, onPromptConsumed }) {
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(
    () => localStorage.getItem('universe_active_session') || createSessionId()
  );
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [suggestions, setSuggestions] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const messagesContainerRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('universe_active_session', activeSessionId);
  }, [activeSessionId]);

  const loadSessions = async (restoreActive = false) => {
    try {
      const res = await api.getSessions();
      const list = res.sessions || [];
      setSessions(list);
      if (restoreActive && list.length > 0) {
        const savedId = localStorage.getItem('universe_active_session');
        const targetId = list.some((s) => s.id === savedId) ? savedId : list[0].id;
        setActiveSessionId(targetId);
        const hist = await api.getHistory(targetId);
        setMessages([...(hist.history || [])].reverse());
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  useEffect(() => {
    api
      .getSuggestions()
      .then((res) => setSuggestions(res.suggestions || []))
      .catch(() => {});

    loadSessions(!initialPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (initialPrompt) {
      const freshId = createSessionId();
      setActiveSessionId(freshId);
      setMessages([]);
      handleSend(initialPrompt, freshId);
      onPromptConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  useEffect(() => {
    if (messagesContainerRef.current && messages.length > 0) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, loading]);

  useEffect(() => {
    if (!loading) return;
    setActiveStageIdx(0);
    const interval = setInterval(() => {
      setActiveStageIdx((prev) => (prev < LIVE_STAGES.length - 1 ? prev + 1 : prev));
    }, 550);
    return () => clearInterval(interval);
  }, [loading]);

  const handleNewChat = () => {
    const freshId = createSessionId();
    setActiveSessionId(freshId);
    setMessages([]);
    setShowHistory(false);
  };

  const handleSelectSession = async (sessionId) => {
    setActiveSessionId(sessionId);
    setShowHistory(false);
    try {
      const res = await api.getHistory(sessionId);
      setMessages([...(res.history || [])].reverse());
    } catch {
      setMessages([]);
    }
  };

  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation();
    try {
      await api.deleteSession(sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          await handleSelectSession(remaining[0].id);
        } else {
          handleNewChat();
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSend = async (customText, overrideSessionId) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    const targetSessionId = overrideSessionId || activeSessionId;
    if (!customText) setInput('');
    setLoading(true);

    const tempId = Date.now();
    setMessages((prev) => [
      ...prev,
      { id: tempId, question: text, pending: true },
    ]);

    try {
      const res = await api.queryAgent(text, targetSessionId);
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...res, pending: false } : m))
      );
      loadSessions(false);
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                pending: false,
                status: 'error',
                answer: `Unable to process request: ${err.message}`,
              }
            : m
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await api.clearHistory();
      setSessions([]);
      handleNewChat();
    } catch {
      // ignore
    }
  };

  return (
    <div className={isFullscreen ? '' : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'}>
      {/* Main Conversational Workspace */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col bg-[#090C10]/98 backdrop-blur-xl overflow-hidden'
            : 'lg:col-span-8 xl:col-span-9 flex flex-col rounded-2xl border border-white/10 bg-slate-900/70 backdrop-blur-md shadow-xl overflow-hidden min-h-[70vh] max-h-[82vh]'
        }
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-400/30">
              <Cpu className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">UniVerse AI Query Workspace</h2>
              <p className="text-[11px] text-slate-400">
                Natural language to read-only SQLite • Conversational follow-ups enabled
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-xs font-semibold text-white shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Chat</span>
            </button>
            {!isFullscreen && (
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>Chats</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              title={isFullscreen ? 'Exit Full Screen (Esc)' : 'Full Screen'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 hover:text-cyan-300 hover:border-cyan-500/30 hover:bg-white/5 transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Exit Full Screen</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Full Screen</span>
                </>
              )}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                title="Clear session history"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 text-xs text-slate-400 hover:text-rose-300 hover:border-rose-500/30 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Message Stream */}
        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 scroll-smooth"
        >
          {messages.length === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="py-8 text-center max-w-2xl mx-auto"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-indigo-500/25 to-emerald-500/20 border border-indigo-400/30 flex items-center justify-center mb-4">
                <Sparkles className="w-7 h-7 text-indigo-300" />
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-white">
                Ask anything about the University Database
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 mt-2">
                UniVerse AI autonomously inspects tables, writes safe read-only queries, validates
                results, and selects the best interactive chart.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {suggestions.slice(0, 6).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSend(s)}
                    className="p-3 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-indigo-500/10 hover:border-indigo-400/30 text-xs text-slate-200 transition-all cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {messages.map((item) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3"
            >
              {/* User Question Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-cyan-600 to-blue-600 px-4 py-2.5 text-sm text-white shadow-md">
                  {item.question}
                </div>
              </div>

              {/* Agent Response */}
              {item.pending ? (
                <div className="rounded-2xl border border-indigo-500/25 bg-slate-950/70 p-4 space-y-2.5 max-w-xl">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>UniVerse AI is investigating the database...</span>
                  </div>
                  <div className="space-y-1.5">
                    {LIVE_STAGES.map((stage, idx) => (
                      <div key={stage} className="flex items-center gap-2 text-xs">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            idx < activeStageIdx
                              ? 'bg-emerald-400'
                              : idx === activeStageIdx
                              ? 'bg-indigo-400 animate-pulse'
                              : 'bg-slate-700'
                          }`}
                        />
                        <span
                          className={
                            idx <= activeStageIdx ? 'text-slate-200' : 'text-slate-500'
                          }
                        >
                          {stage}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-slate-950/60 p-4 sm:p-5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>UniVerse AI</span>
                  </div>
                  <FormattedAnswer content={item.answer} />

                  <AgentStepsTrace
                    steps={item.agent_steps}
                    totalDuration={item.total_duration_ms}
                  />

                  <DataVisualiser
                    sqlQuery={item.sql_query}
                    columns={item.columns}
                    rows={item.rows}
                    chartConfig={item.chart_config}
                  />
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 sm:p-4 border-t border-white/10 bg-slate-950/70"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or follow-up (e.g. 'What about MCA?' or 'Show students with pending fees')..."
              className="flex-1 rounded-xl border border-white/10 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Panel: Chat History & Smart Prompts */}
      {!isFullscreen && (
      <div
        className={`lg:col-span-4 xl:col-span-3 space-y-4 ${
          showHistory ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 backdrop-blur-md p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">Chat History ({sessions.length})</h3>
            </div>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 text-[11px] font-semibold cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>New</span>
            </button>
          </div>
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">
              Start a conversation and your chat sessions will be saved here.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {sessions.map((s) => {
                const isActive = s.id === activeSessionId;
                return (
                  <div
                    key={s.id}
                    onClick={() => handleSelectSession(s.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') handleSelectSession(s.id);
                    }}
                    className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-white'
                        : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05] text-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <MessageSquare
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          isActive ? 'text-cyan-400' : 'text-slate-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-medium line-clamp-2 break-words">{s.title}</p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {s.message_count} message{s.message_count !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, s.id)}
                      title="Delete chat"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/70 backdrop-blur-md p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Smart Prompts</h3>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleSend(s)}
                className="w-full text-left p-2.5 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-cyan-500/10 hover:border-cyan-400/30 text-xs text-slate-300 transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
