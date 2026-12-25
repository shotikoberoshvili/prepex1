import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Send, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AppRoute, AuthUser, ComponentKey, PipoAction, PipoMessage } from '../types/prepex';
import { PipoAvatar } from './BrandAssets';

interface PipoWidgetProps {
  user: AuthUser | null;
  onNavigate: (
    route: AppRoute,
    opts?: { workId?: string; chapterId?: string; componentKey?: ComponentKey }
  ) => void;
}

const QUICK_PROMPTS = [
  'სასწავლო მასალები',
  'გამოცდის სიმულაცია',
  'აუდიომასალები',
  'ჩემი პროფილი',
  'სტრეკი',
  'დახმარება',
];

function getGuestSessionKey(): string {
  try {
    const existingLocal = window.localStorage.getItem('prepex_pipo_guest');
    if (existingLocal) return existingLocal;
    const existingSession = window.sessionStorage.getItem('prepex_pipo_guest');
    if (existingSession) {
      window.localStorage.setItem('prepex_pipo_guest', existingSession);
      return existingSession;
    }
    const created = `g_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
    window.localStorage.setItem('prepex_pipo_guest', created);
    return created;
  } catch {
    return 'guest_default';
  }
}

export function PipoWidget({ user, onNavigate }: PipoWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<PipoMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pipoMood, setPipoMood] = useState<'idle' | 'happy' | 'think'>('idle');
  const [sessionKey] = useState<string>(() => getGuestSessionKey());
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoadingHistory(true);
    setError(null);
    apiRequest<{ conversationId: string | null; messages: PipoMessage[] }>(
      `/api/pipo/history?sessionKey=${encodeURIComponent(sessionKey)}`
    )
      .then((res) => setMessages(Array.isArray(res.messages) ? res.messages : []))
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'საუბრის ისტორიის ჩატვირთვა ვერ მოხერხდა.');
      })
      .finally(() => setLoadingHistory(false));
  }, [open, user?.id, sessionKey]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setInput('');
    setSending(true);

    const optimisticUser: PipoMessage = {
      id: `tmp-${Date.now()}`,
      conversationId: 'tmp',
      role: 'user',
      content: trimmed,
      intent: null,
      actions: [],
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await apiRequest<{
        userMessage: PipoMessage;
        assistantMessage: PipoMessage;
      }>('/api/pipo/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, sessionKey }),
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.userMessage,
        res.assistantMessage,
      ]);
      setPipoMood('happy');
      window.setTimeout(() => setPipoMood('idle'), 1400);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setInput(trimmed);
      setError(err instanceof Error ? err.message : 'PIPO-სთან დაკავშირება ვერ მოხერხდა.');
      setPipoMood('idle');
    } finally {
      setSending(false);
    }
  }

  async function clearChat() {
    setError(null);
    try {
      await apiRequest('/api/pipo/clear', {
        method: 'POST',
        body: JSON.stringify({ sessionKey }),
      });
      setMessages([]);
    } catch {
      setError('ისტორიის გასუფთავება ვერ მოხერხდა.');
    }
  }

  function handleActionClick(act: PipoAction) {
    onNavigate(act.route, {
      workId: act.workId,
      chapterId: act.chapterId,
      componentKey: act.componentKey,
    });
    if (window.innerWidth < 640) {
      setOpen(false);
    }
  }

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end max-w-[calc(100vw-1.5rem)]">
      {open && (
        <div
          className="mb-3 w-[calc(100vw-1.5rem)] sm:w-[390px] h-[min(560px,calc(100vh-6.25rem))] supports-[height:100dvh]:h-[min(560px,calc(100dvh-6.25rem))] rounded-2xl bg-white border border-[#D8E1D8] shadow-2xl flex flex-col overflow-hidden animate-prepex-in"
          role="dialog"
          aria-label="PIPO AI ასისტენტი"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#46604B] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <PipoAvatar
                size={36}
                mood={sending ? 'think' : pipoMood}
                className="shrink-0 ring-2 ring-white/25 rounded-full"
              />
              <div className="min-w-0">
                <div className="font-semibold text-sm leading-tight">PIPO</div>
                <div className="text-[11px] text-white/80 truncate">
                  PREPEX-ის AI ასისტენტი
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearChat}
                  className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center transition-colors"
                  title="საუბრის გასუფთავება"
                  aria-label="საუბრის გასუფთავება"
                >
                  <Trash2 size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center transition-colors"
                title="დახურვა"
                aria-label="დახურვა"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#F8FAF8]">
            {loadingHistory ? (
              <div className="text-xs text-[#6A766C] text-center py-6">იტვირთება...</div>
            ) : messages.length === 0 ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5">
                  <PipoAvatar size={28} className="shrink-0 mt-0.5" />
                  <div className="rounded-2xl rounded-tl-md bg-white border border-[#E0E5E0] px-4 py-3 text-sm text-[#242F26] leading-relaxed shadow-xs">
                    გამარჯობა{user ? `, ${user.firstName}` : ''}! მე ვარ PIPO — PREPEX-ის AI ასისტენტი. მკითხე ნებისმიერი რამ სასწავლო მასალებზე, ლიტერატურულ ხერხებზე, გამოცდის სიმულაციაზე ან პლატფორმის ფუნქციებზე.
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-medium text-[#6A766C] mb-2 px-1">
                    სწრაფი კითხვები
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => sendMessage(qp)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#D8E1D8] text-xs font-medium text-[#2C3E30] hover:bg-[#46604B] hover:text-white hover:border-[#46604B] transition-colors"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'assistant' && <PipoAvatar size={26} className="shrink-0 mt-0.5" />}
                  <div className={`max-w-[84%] min-w-0 space-y-2 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                        m.role === 'user'
                          ? 'bg-[#46604B] text-white rounded-2xl rounded-tr-md'
                          : 'bg-white text-[#1F2A21] border border-[#E0E5E0] rounded-2xl rounded-tl-md'
                      }`}
                    >
                      {m.content}
                    </div>
                    {m.role === 'assistant' && m.actions && m.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.actions.map((act, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleActionClick(act)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF3EE] border border-[#CFD9CF] text-[11.5px] font-medium text-[#2C3E30] hover:bg-[#46604B] hover:text-white transition-colors"
                          >
                            {act.label}
                            <ArrowUpRight size={12} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-start gap-2.5">
                <PipoAvatar size={26} mood="think" className="shrink-0 mt-0.5" />
                <div className="rounded-2xl rounded-tl-md bg-white border border-[#E0E5E0] px-4 py-2.5 text-xs text-[#6A766C]">
                  PIPO ფიქრობს...
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-3.5 py-2.5 text-xs text-[#992F2B]">
                {error}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Quick prompts compact strip when conversation has started */}
          {messages.length > 0 && (
            <div className="px-3 py-2 bg-white border-t border-[#EDF0ED] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={sending}
                  onClick={() => sendMessage(qp)}
                  className="px-2.5 py-1 rounded-lg bg-[#F4F7F4] text-[11px] font-medium text-[#3A473C] hover:bg-[#E5ECE6] whitespace-nowrap shrink-0 transition-colors"
                >
                  {qp}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white border-t border-[#E0E5E0] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="მისწერე PIPO-ს..."
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm rounded-xl border border-[#DCE2DC] focus:border-[#46604B] outline-none bg-[#F8FAF8] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="w-10 h-10 rounded-xl bg-[#46604B] hover:bg-[#384E3C] text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-45"
              aria-label="გაგზავნა"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`h-12 sm:h-14 pl-1.5 pr-3 sm:pl-2 sm:pr-4 rounded-full bg-[#46604B] hover:bg-[#384E3C] text-white shadow-lg flex items-center gap-2 sm:gap-2.5 prepex-btn-glow ${
          !open ? 'animate-prepex-float' : ''
        }`}
        aria-label={open ? 'PIPO-ს დახურვა' : 'PIPO ასისტენტის გახსნა'}
      >
        {open ? (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 flex items-center justify-center">
            <X size={19} />
          </div>
        ) : (
          <PipoAvatar size={36} mood={sending ? 'think' : pipoMood} className="rounded-full ring-2 ring-white/25 sm:w-10 sm:h-10" />
        )}
        <span className="font-semibold text-xs sm:text-sm whitespace-nowrap pr-1">
          {open ? 'დახურვა' : 'PIPO'}
        </span>
      </button>
    </div>
  );
}
