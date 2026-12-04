import { AlertTriangle, ArrowRight, ArrowUp, MessageCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { useCurrentUser } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { useAccess } from '../../hooks/useAccess';
import { ApiError } from '../../services/authApi';
import { assistantApi, type ChatLink, type ChatMessage, type ChatModule } from '../../services/assistantApi';
import { trackedColumns } from '../../utils/completeness';
import { cn } from '../../utils/format';

interface Entry extends ChatMessage {
  links?: ChatLink[];
}

/** Minimal, safe formatting for replies: **bold**, _italic_, "- " bullets and "1. " lists. No HTML. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
      : part.startsWith('_') && part.endsWith('_') && part.length > 2 ? <em key={i} className="text-slate-500">{part.slice(1, -1)}</em>
      : <Fragment key={i}>{part}</Fragment>,
  );
}
function Formatted({ text }: { text: string }) {
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const bullet = line.match(/^\s*(?:[-•]|(\d+)\.)\s+(.*)$/);
        if (bullet) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="shrink-0 text-slate-400">{bullet[1] ? `${bullet[1]}.` : '•'}</span>
              <span>{inline(bullet[2]!)}</span>
            </div>
          );
        }
        return <p key={i}>{inline(line)}</p>;
      })}
    </div>
  );
}

/**
 * Floating assistant: a round button in the bottom-right corner of every signed-in page.
 * Answers only from the workstreams the user can open (enforced again on the server).
 */
export function AssistantBubble({ pageTitle }: { pageTitle: string }) {
  const user = useCurrentUser();
  const { data } = useData();
  const { modules } = useAccess();
  const { pathname } = useLocation();

  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // null = not checked yet. False when the server has no AI provider configured.
  const [ready, setReady] = useState<boolean | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open && ready === null) assistantApi.status().then((s) => setReady(s.ready)).catch(() => setReady(true));
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open, ready]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries, busy]);

  // The workstream for the current page, if any — used for suggestions.
  const pageModule = modules.find((m) => pathname === m.path || pathname === `/dashboard/${m.key}`);

  const suggestions = useMemo(() => {
    const first = pageModule ?? modules[0];
    if (!first) return [];
    const nameCol = first.columns.find((c) => c.key === first.nameKey)?.label ?? 'name';
    const sample = data[first.key]?.find((r) => r[first.nameKey])?.[first.nameKey];
    return [
      `Give me a summary of ${first.title}`,
      `Which ${first.title} records have missing data?`,
      ...(sample ? [`Tell me about ${sample}`] : [`List the ${first.title} records by ${nameCol}`]),
      'Show the 5 latest updated records',
    ];
  }, [pageModule, modules, data]);

  const context = (): ChatModule[] =>
    modules.map((m) => ({
      key: m.key,
      title: m.title,
      idKey: m.idKey,
      nameKey: m.nameKey,
      columns: m.columns.map((c) => ({ key: c.key, label: c.label })),
      tracked: trackedColumns(m).map((c) => c.key),
      identifierKeys: m.completeness?.identifierKeys ?? [],
    }));

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    const history: Entry[] = [...entries, { role: 'user', content: question }];
    setEntries(history);
    setInput('');
    setError(null);
    setBusy(true);
    try {
      const res = await assistantApi.ask(
        history.map(({ role, content }) => ({ role, content })),
        { path: pathname, title: pageTitle },
        context(),
      );
      setEntries((e) => [...e, { role: 'assistant', content: res.reply, links: res.links }]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) setReady(false); // the notice explains it
      else setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setEntries((e) => e.slice(0, -1)); // let them retry the same question
      setInput(question);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label="ALIGN Assistant"
          onKeyDown={(e) => e.key === 'Escape' && close()}
          className="animate-pop-in fixed right-4 bottom-24 z-40 flex h-[min(620px,calc(100vh-8rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-brand-950/20 sm:right-6"
        >
          <header className="flex items-center gap-3 bg-linear-to-br from-brand-700 to-brand-950 px-4 py-3.5 text-white">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15"><Sparkles className="size-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-semibold">
                ALIGN Assistant
              </p>
              <p className="truncate text-[11px] text-brand-200">Ask anything about the workstreams you can open</p>
            </div>
            {entries.length > 0 && (
              <button onClick={() => { setEntries([]); setError(null); }} className="rounded-lg p-1.5 text-brand-100 hover:bg-white/10" aria-label="Start a new conversation" title="New conversation">
                <RotateCcw className="size-4" />
              </button>
            )}
            <button onClick={close} className="rounded-lg p-1.5 text-brand-100 hover:bg-white/10" aria-label="Close assistant">
              <X className="size-5" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm leading-relaxed" aria-live="polite">
            {ready === false && (
              <div role="status" className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>The assistant isn’t connected yet. An admin needs to add the AAVA settings to <code>backend/.env</code> and restart the server.</span>
              </div>
            )}

            {entries.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-slate-800">
                  Hi {user.name.split(' ')[0]}! I can answer questions about {modules.length ? modules.map((m) => m.title).join(', ') : 'your workstreams'}: look up a record, compare values, find gaps or summarise a workstream. What would you like to know?
                </div>
                <p className="pt-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Try asking</p>
                <div className="flex flex-col items-start gap-2">
                  {suggestions.map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-xl border border-slate-200 px-3 py-2 text-left text-[13px] text-slate-700 transition-colors hover:border-brand-200 hover:bg-brand-50">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {entries.map((e, i) =>
              e.role === 'user' ? (
                <div key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2.5 whitespace-pre-wrap text-white">{e.content}</div>
              ) : (
                <div key={i} className="max-w-[92%] space-y-2">
                  <div className="rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-slate-800"><Formatted text={e.content} /></div>
                  {!!e.links?.length && (
                    <div className="flex flex-wrap gap-1.5">
                      {e.links.map((l) => (
                        <Link key={l.to} to={l.to} className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100">
                          {l.label} <ArrowRight className="size-3.5" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}

            {busy && (
              <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3" role="status" aria-label="Assistant is thinking">
                {[0, 150, 300].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${d}ms` }} />)}
              </div>
            )}
            {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); void send(input); }}
            className="flex items-end gap-2 border-t border-slate-100 p-3"
          >
            <label htmlFor="assistant-input" className="sr-only">Message the assistant</label>
            <textarea
              id="assistant-input"
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask a question…"
              className="input max-h-28 min-h-10 resize-none py-2.5"
            />
            <button
              type="submit"
              disabled={!input.trim() || busy || ready === false}
              aria-label="Send"
              className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-40"
            >
              <ArrowUp className="size-4" />
            </button>
          </form>
        </section>
      )}

      <button
        ref={buttonRef}
        onClick={() => (open ? close() : setOpen(true))}
        aria-label={open ? 'Close assistant' : 'Open assistant'}
        aria-expanded={open}
        className={cn(
          'fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full text-white shadow-lg shadow-brand-900/30 transition hover:scale-105 sm:right-6 sm:bottom-6',
          'bg-linear-to-br from-brand-500 to-brand-700',
        )}
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>
    </>
  );
}
