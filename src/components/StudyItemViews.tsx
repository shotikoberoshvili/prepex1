import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  FileEdit,
  Link2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getGeorgianOptionLetter } from '../types/studyItems';
import type {
  ComprehensionSubmitResult,
  EditingCheckResult,
  StudyItemDetail,
  StudyItemType,
} from '../types/studyItems';
import { AdaptiveCover } from './AdaptiveCover';
import { RichTextView } from './RichTextView';

export function StudyTypeBadge({ type }: { type: StudyItemType }) {
  if (type === 'editing') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9F1E1] border border-[#E6D1A8] px-3 py-1 text-[11px] font-semibold text-[#8A5A16]">
        <FileEdit size={12} /> რედაქტირება
      </span>
    );
  }
  if (type === 'terminology') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F2F0] border border-[#BDD9D4] px-3 py-1 text-[11px] font-semibold text-[#1F564F]">
        <Sparkles size={12} /> ტერმინოლოგია
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E4F0E5] border border-[#C3DEC5] px-3 py-1 text-[11px] font-semibold text-[#214C38]">
      <BookOpenCheck size={12} /> ტექსტის გააზრება
    </span>
  );
}

// ============================================================================
// 1. EDITING STUDENT VIEW (Independent text editing + per-error explanations)
// ============================================================================

export function EditingStudentView({
  item,
  onBack,
  onActivityRecorded,
}: {
  item: StudyItemDetail;
  onBack: () => void;
  onActivityRecorded: () => void;
}) {
  const [studentText, setStudentText] = useState(item.originalText || '');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<EditingCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCheck() {
    setChecking(true);
    setError(null);
    try {
      const res = await apiRequest<EditingCheckResult>(`/api/study-items/${item.id}/editing-check`, {
        method: 'POST',
        body: JSON.stringify({ studentText }),
      });
      setResult(res);
      onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შემოწმება ვერ მოხერხდა.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-6 animate-prepex-in max-w-5xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
      >
        <ArrowLeft size={16} /> სასწავლო მასალებზე დაბრუნება
      </button>

      <section className="rounded-3xl border border-[#E1E2D7] bg-white overflow-hidden">
        {item.coverUrl && (
          <AdaptiveCover
            src={item.coverUrl}
            alt={item.title}
            mode="full"
            fullMaxHeightClass="max-h-[60vh] sm:max-h-[480px]"
          />
        )}
        <div className="p-4 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StudyTypeBadge type="editing" />
              {item.category && (
                <span className="text-xs font-medium text-[#6E7A70]">{item.category}</span>
              )}
            </div>
            <span className="text-xs text-[#6E7A70] tabular-nums">
              შეცდომების რაოდენობა: <strong className="text-[#8A5A16]">{item.elementCount}</strong>
            </span>
          </div>

          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
            {item.title}
          </h1>

          {item.instruction && (
            <div className="rounded-2xl border border-[#E6D1A8] bg-[#FBF6EA] p-4 text-sm leading-relaxed text-[#5C441B]">
              <strong className="font-semibold block mb-1">ინსტრუქცია:</strong>
              {item.instruction}
            </div>
          )}

          <div className="rounded-2xl border border-[#DDEBDD] bg-[#F4F8F4] px-4 py-3 text-xs leading-relaxed text-[#2F4A38]">
            <strong>შეფასების წესი:</strong> სისტემა ამოწმებს <strong>მთლიან ტექსტს</strong> — არა მხოლოდ შენს მიერ შეცვლილ სიტყვებს.
            სწორად შესწორებული შეცდომა: <strong>+1 ქ.</strong> · არასწორი ან ზედმეტი შესწორება: <strong>−1 ქ.</strong> · გამორჩენილი შეცდომა: <strong>0 ქ.</strong> (დამატებითი მინუსის გარეშე). თითოეული შეცდომა ფასდება მხოლოდ ერთხელ.
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {/* Interactive full-text editing workspace */}
      <section className="rounded-3xl border border-[#E1E2D7] bg-white p-4 sm:p-8 space-y-5">
        {item.originalText && (
          <div className="rounded-2xl border border-[#E6E2D5] bg-[#FAF8F1] p-4 sm:p-5 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6E7A70]">
              საწყისი ტექსტი (მხოლოდ სანახავად)
            </div>
            <p className="text-[14.5px] leading-[1.8] text-[#3B483E] whitespace-pre-wrap break-words">
              {item.originalText}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#214C38]">
              გასარედაქტირებელი სრული ტექსტი
            </h2>
            <p className="text-xs text-[#6E7A70] mt-0.5">
              ჩაასწორე შეცდომები პირდაპირ სრულ ტექსტში და დასრულების შემდეგ შეამოწმე შედეგი.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStudentText(item.originalText || '')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E2D7] px-3.5 py-1.5 text-xs font-medium text-[#5F6C62] hover:bg-[#F7F5EC]"
          >
            <RotateCcw size={13} /> საწყისი ტექსტის დაბრუნება
          </button>
        </div>

        <textarea
          rows={8}
          value={studentText}
          onChange={(e) => setStudentText(e.target.value)}
          className="w-full rounded-2xl border border-[#D8CEB6] bg-[#FFFDF8] p-4 sm:p-5 text-[15px] leading-[1.85] text-[#26372D] outline-none focus:border-[#8A5A16]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
          >
            {checking ? 'მოწმდება...' : result ? 'ხელახლა შემოწმება' : 'შემოწმება და შედეგის ნახვა'}
          </button>
          {result && (
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setStudentText(item.originalText || '');
              }}
              className="text-xs font-semibold text-[#6E7A70] hover:underline"
            >
              დავალების თავიდან დაწყება
            </button>
          )}
        </div>
      </section>

      {/* Revealed unified grading breakdown + corrected text + per-error detailed explanations */}
      {result && (() => {
        const statusById = new Map<string, 'fixed' | 'wrong_fix' | 'missed'>();
        for (const e of result.fixedErrors ?? []) statusById.set(e.id, 'fixed');
        for (const e of result.wrongFixes ?? []) statusById.set(e.id, 'wrong_fix');
        for (const e of result.missedErrors ?? []) statusById.set(e.id, 'missed');

        const totalErrors =
          result.totalErrors ??
          (result.fixedErrors?.length ?? 0) +
            (result.wrongFixes?.length ?? 0) +
            (result.missedErrors?.length ?? 0);
        const fixedCount = result.fixedCount ?? result.fixedErrors?.length ?? 0;
        const wrongCount =
          result.wrongCount ??
          (result.wrongFixes?.length ?? 0) + (result.unnecessaryEdits?.length ?? 0);
        const missedCount = result.missedCount ?? result.missedErrors?.length ?? 0;

        return (
          <div className="space-y-6 animate-prepex-in">
            {typeof result.score === 'number' && typeof result.maxScore === 'number' && (
              <section className="rounded-3xl border border-[#C3DEC5] bg-white p-5 sm:p-7 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#347653]">
                      რედაქტირების შედეგი
                    </div>
                    <h3 className="font-editorial text-2xl font-bold text-[#214C38] mt-0.5">
                      {item.title}
                    </h3>
                  </div>
                  <div className="rounded-2xl bg-[#EAF5EF] border border-[#B9DEC8] px-5 py-3 text-center tabular-nums">
                    <div className="text-3xl font-bold text-[#1D4632]">
                      {result.score} / {result.maxScore}
                    </div>
                    <div className="text-xs font-semibold text-[#2E5D40]">
                      მიღებული ქულა ({result.percentage ?? 0}%)
                    </div>
                  </div>
                </div>

                {/* Clear 4-metric KPI row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                  <div className="rounded-2xl border border-[#E2DDD0] bg-[#FAF8F1] p-3.5 text-center">
                    <div className="text-[11px] font-semibold text-[#5E6A60]">შეცდომები სულ</div>
                    <div className="text-xl font-bold text-[#1F3528] mt-0.5">{totalErrors}</div>
                  </div>
                  <div className="rounded-2xl border border-[#C3DBC9] bg-[#F2F8F3] p-3.5 text-center">
                    <div className="text-[11px] font-semibold text-[#214C38]">სწორად შესწორებული</div>
                    <div className="text-xl font-bold text-[#1E563B] mt-0.5">{fixedCount}</div>
                  </div>
                  <div className="rounded-2xl border border-[#E6CE9A] bg-[#FBF6E8] p-3.5 text-center">
                    <div className="text-[11px] font-semibold text-[#6A5212]">არასწორი შესწორება</div>
                    <div className="text-xl font-bold text-[#8A5A16] mt-0.5">{wrongCount}</div>
                  </div>
                  <div className="rounded-2xl border border-[#E8C5C2] bg-[#FCF5F4] p-3.5 text-center">
                    <div className="text-[11px] font-semibold text-[#7A2A24]">გამორჩენილი</div>
                    <div className="text-xl font-bold text-[#992F2B] mt-0.5">{missedCount}</div>
                  </div>
                </div>

                {result.integrityOk === false && result.integrityNote && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#E6CE9A] bg-[#FBF4E1] px-4 py-3 text-sm text-[#6A5212]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{result.integrityNote}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-[#EAF4ED] px-3 py-1 text-[#214C38]">
                    დარიცხული: +{result.rawEarned ?? 0} ქ.
                  </span>
                  <span className="rounded-full bg-[#FCEFEE] px-3 py-1 text-[#8F2B27]">
                    დაკლებული (არასწორი/ზედმეტი): −{result.totalPenalty ?? 0} ქ.
                  </span>
                  <span className="rounded-full bg-[#F5F2E8] px-3 py-1 text-[#4E5A50]">
                    გამორჩენილი: 0 ქ. (დამატებითი მინუსის გარეშე)
                  </span>
                  <span className="rounded-full bg-[#EAF0F4] px-3 py-1 text-[#2A4A5B]">
                    საბოლოო ქულა: {result.score} / {result.maxScore}
                  </span>
                </div>

                {result.categoryScores && result.categoryScores.length > 0 && (
                  <div className="grid gap-3 md:grid-cols-3">
                    {result.categoryScores.map((cat) => {
                      const pct = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
                      return (
                        <div key={cat.key} className="rounded-2xl border border-[#E2DDD0] bg-[#FAF8F1] p-4 space-y-2">
                          <div className="text-xs font-semibold text-[#4D5D52]">{cat.label}</div>
                          <div className="flex items-baseline justify-between gap-2 tabular-nums">
                            <span className="text-xl font-bold text-[#1D3528]">
                              {cat.score} / {cat.maxScore} ქ.
                            </span>
                            <span className="text-xs text-[#5B685E]">
                              {cat.fixedCount}/{cat.totalCount}
                              {cat.penaltyPoints > 0 ? ` · −${cat.penaltyPoints}` : ''}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#E5E1D6] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#347653]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Buckets: Fixed / Wrong / Unnecessary / Missed */}
                {((result.missedErrors?.length ?? 0) > 0 ||
                  (result.wrongFixes?.length ?? 0) > 0 ||
                  (result.unnecessaryEdits?.length ?? 0) > 0 ||
                  (result.fixedErrors?.length ?? 0) > 0) && (
                  <div className="grid gap-3 md:grid-cols-2 pt-2 border-t border-[#ECEEE6]">
                    {result.fixedErrors && result.fixedErrors.length > 0 && (
                      <div className="rounded-2xl border border-[#C3DBC9] bg-[#F2F8F3] p-4 space-y-2">
                        <div className="text-xs font-bold text-[#214C38]">
                          სწორად შესწორებული ადგილები ({result.fixedErrors.length})
                        </div>
                        <div className="space-y-1.5">
                          {result.fixedErrors.map((e) => (
                            <div key={e.id} className="text-xs text-[#1E3F2E] flex flex-wrap items-center gap-1.5">
                              <span className="line-through text-[#6A766E]">{e.incorrectFragment}</span>
                              <span>→</span>
                              <span className="font-semibold">{e.correctFragment}</span>
                              <span className="ml-auto font-bold">+{e.points}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.wrongFixes && result.wrongFixes.length > 0 && (
                      <div className="rounded-2xl border border-[#E6CE9A] bg-[#FBF6E8] p-4 space-y-2">
                        <div className="text-xs font-bold text-[#6A5212]">
                          არასწორი შესწორებები ({result.wrongFixes.length} · −1 ქ.)
                        </div>
                        <div className="space-y-1.5">
                          {result.wrongFixes.map((e) => (
                            <div key={e.id} className="text-xs text-[#5D4915] flex flex-wrap items-center gap-1.5">
                              <span className="line-through">{e.incorrectFragment}</span>
                              <span>→</span>
                              <span className="font-semibold text-[#214C38]">{e.correctFragment}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.missedErrors && result.missedErrors.length > 0 && (
                      <div className="rounded-2xl border border-[#E8C5C2] bg-[#FCF5F4] p-4 space-y-2">
                        <div className="text-xs font-bold text-[#7A2A24]">
                          გამორჩენილი შეცდომები ({result.missedErrors.length} · 0 ქ.)
                        </div>
                        <div className="space-y-1.5">
                          {result.missedErrors.map((e) => (
                            <div key={e.id} className="text-xs text-[#5E2622] flex flex-wrap items-center gap-1.5">
                              <span className="line-through">{e.incorrectFragment}</span>
                              <span>→</span>
                              <span className="font-semibold text-[#214C38]">{e.correctFragment}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.unnecessaryEdits && result.unnecessaryEdits.length > 0 && (
                      <div className="rounded-2xl border border-[#E5DFCF] bg-[#FAF7EE] p-4 space-y-2">
                        <div className="text-xs font-bold text-[#4D4738]">
                          ზედმეტი ცვლილებები ({result.unnecessaryEdits.length} · −1 ქ.)
                        </div>
                        <div className="space-y-1">
                          {result.unnecessaryEdits.map((u, ui) => (
                            <div key={ui} className="text-xs text-[#575243]">
                              „{u.fragment}“ — {u.reason}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            <section className="grid gap-5 md:grid-cols-2">
              <div className="rounded-3xl border border-[#E1E2D7] bg-[#FBF8F0] p-4 sm:p-6 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E7A70]">
                  შენი რედაქტირებული ვარიანტი
                </h3>
                <p className="text-[15px] leading-[1.8] text-[#26372D] whitespace-pre-wrap break-words">
                  {studentText || 'ტექსტი ცარიელია.'}
                </p>
              </div>
              <div className="rounded-3xl border border-[#B9DEC8] bg-[#EAF5EF] p-4 sm:p-6 space-y-2.5">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1F563D]">
                  <CheckCircle2 size={14} /> სწორი, გასწორებული ტექსტი
                </h3>
                <p className="text-[15px] leading-[1.8] text-[#1D3E2D] whitespace-pre-wrap break-words">
                  {result.correctedText || 'სწორი ვარიანტი ჯერ არ არის მითითებული.'}
                </p>
              </div>
            </section>

            {result.errors.length > 0 && (
              <section className="rounded-3xl border border-[#E1E2D7] bg-white p-4 sm:p-8 space-y-4">
                <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                  სწორი ვარიანტები და განმარტებები ({result.errors.length})
                </h3>
                <div className="space-y-3">
                  {result.errors.map((err, idx) => {
                    const st = statusById.get(err.id);
                    const badge =
                      st === 'fixed'
                        ? { label: 'სწორად შესწორებულია (+1)', cls: 'bg-[#E4F0E5] text-[#1E563B]' }
                        : st === 'wrong_fix'
                          ? { label: 'არასწორი შესწორება (−1)', cls: 'bg-[#FBF0D4] text-[#7A5410]' }
                          : st === 'missed'
                            ? { label: 'გამორჩენილია (0)', cls: 'bg-[#FCEFEE] text-[#992F2B]' }
                            : null;
                    return (
                      <div
                        key={err.id}
                        className="rounded-2xl border border-[#ECEEE6] bg-[#FAFBF9] p-5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#8A5A16] text-xs font-bold text-white tabular-nums">
                            {idx + 1}
                          </span>
                          {err.errorType && (
                            <span className="rounded-full bg-[#F9F1E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5A16]">
                              {err.errorType}
                            </span>
                          )}
                          {badge && (
                            <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-2 text-sm">
                          {err.incorrectFragment && (
                            <span className="rounded-lg bg-[#FCEFEE] px-2.5 py-1 text-[#992F2B] line-through">
                              {err.incorrectFragment}
                            </span>
                          )}
                          {err.incorrectFragment && err.correctFragment && (
                            <ArrowRight size={14} className="text-[#778278] self-center" />
                          )}
                          {err.correctFragment && (
                            <span className="rounded-lg bg-[#EAF5EF] px-2.5 py-1 font-semibold text-[#1F563D]">
                              {err.correctFragment}
                            </span>
                          )}
                        </div>
                        {err.explanation && (
                          <p className="text-sm leading-relaxed text-[#38463B]">{err.explanation}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {result.extraNotes && (
              <section className="rounded-2xl border border-[#DDEBDD] bg-[#F7F5EC] p-5 text-sm leading-relaxed text-[#2F3B31]">
                <strong className="font-semibold text-[#214C38] block mb-1">
                  დამატებითი შენიშვნები:
                </strong>
                <span className="whitespace-pre-wrap">{result.extraNotes}</span>
              </section>
            )}
          </div>
        );
      })()}
    </div>
  );
}

// ============================================================================
// 2. TERMINOLOGY STUDENT VIEW (Informational Study Card — NOT a quiz!)
// ============================================================================

export function TerminologyStudentView({
  item,
  onBack,
  onOpenTerm,
}: {
  item: StudyItemDetail;
  onBack: () => void;
  onOpenTerm: (id: string) => void;
}) {
  const examples = item.examples || [];
  const related = item.relatedTerms || [];

  return (
    <div className="space-y-6 animate-prepex-in max-w-4xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
      >
        <ArrowLeft size={16} /> ტერმინოლოგიის ბიბლიოთეკაზე დაბრუნება
      </button>

      <article className="rounded-[2rem] border border-[#CFE0DC] bg-white overflow-hidden shadow-xs">
        {item.coverUrl && (
          <AdaptiveCover
            src={item.coverUrl}
            alt={item.title}
            mode="full"
            fullMaxHeightClass="max-h-[60vh] sm:max-h-[480px]"
          />
        )}

        <div className="p-4 sm:p-10 space-y-6 sm:space-y-8">
          <header className="space-y-4 border-b border-[#E5EEEC] pb-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <StudyTypeBadge type="terminology" />
              {item.category && (
                <span className="rounded-full bg-[#F7F5EC] border border-[#E1E2D7] px-3 py-1 text-[11px] font-medium text-[#4F5D52]">
                  {item.category}
                </span>
              )}
            </div>
            <h1 className="font-editorial text-[clamp(1.65rem,6vw,3rem)] leading-tight font-bold text-[#1B423D] break-words">
              {item.title}
            </h1>
            {item.shortDefinition && (
              <div className="rounded-2xl border border-[#C6DFDA] bg-[#EFF7F5] p-5 text-base font-medium leading-relaxed text-[#1F4A44]">
                {item.shortDefinition}
              </div>
            )}
          </header>

          {item.fullDefinition && (
            <section className="space-y-3">
              <h2 className="font-editorial text-xl font-bold text-[#1B423D]">
                ვრცელი განმარტება
              </h2>
              <div className="text-[15px] leading-[1.85] text-[#2B3A35]">
                <RichTextView content={item.fullDefinition} />
              </div>
            </section>
          )}

          {examples.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-editorial text-xl font-bold text-[#1B423D]">
                მაგალითები და განმარტება ({examples.length})
              </h2>
              <div className="grid gap-4">
                {examples.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="rounded-2xl border border-[#DCEAE7] bg-[#F8FCFB] p-5 space-y-2"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1F564F] text-xs font-semibold text-white tabular-nums mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="space-y-1.5 min-w-0">
                        <p className="font-editorial text-lg font-semibold text-[#1B423D]">
                          {ex.exampleText}
                        </p>
                        {ex.explanation && (
                          <p className="text-sm leading-relaxed text-[#425550]">{ex.explanation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {related.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-[#E5EEEC]">
              <h2 className="inline-flex items-center gap-2 font-editorial text-lg font-bold text-[#1B423D]">
                <Link2 size={18} className="text-[#1F564F]" /> მონათესავე ტერმინები
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {related.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onOpenTerm(rel.id)}
                    className="group text-left rounded-2xl border border-[#DCEAE7] bg-white p-4 hover:border-[#1F564F] hover:bg-[#EFF7F5] transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-editorial text-base font-bold text-[#1B423D] group-hover:text-[#1F564F] truncate">
                        {rel.title}
                      </div>
                      {rel.shortDescription && (
                        <p className="text-xs text-[#5B6E69] line-clamp-1 mt-0.5">
                          {rel.shortDescription}
                        </p>
                      )}
                    </div>
                    <ArrowRight size={16} className="text-[#1F564F] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </article>
    </div>
  );
}

// ============================================================================
// 3. TEXT COMPREHENSION STUDENT VIEW
//    Single-column vertical flow:
//    1) Full adaptive cover photo -> 2) Full comfortable text ->
//    3) One sequential question at a time (ა, ბ, გ, დ) ->
//    4) Full results summary + step-by-step mistake review
// ============================================================================

interface StoredCompDraft {
  answers: Record<string, string[]>;
  currentIdx: number;
}

function readCompDraft(itemId: string): StoredCompDraft | null {
  try {
    const raw = sessionStorage.getItem(`prepex_comp_draft_${itemId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCompDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      answers:
        parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      currentIdx:
        typeof parsed.currentIdx === 'number' && parsed.currentIdx >= 0
          ? parsed.currentIdx
          : 0,
    };
  } catch {
    return null;
  }
}

function writeCompDraft(itemId: string, draft: StoredCompDraft) {
  try {
    sessionStorage.setItem(`prepex_comp_draft_${itemId}`, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

function clearCompDraft(itemId: string) {
  try {
    sessionStorage.removeItem(`prepex_comp_draft_${itemId}`);
  } catch {
    // ignore
  }
}

export function ComprehensionStudentView({
  item,
  onBack,
  onActivityRecorded,
}: {
  item: StudyItemDetail;
  onBack: () => void;
  onActivityRecorded: () => void;
}) {
  const questions = item.questions || [];
  const [answers, setAnswers] = useState<Record<string, string[]>>(() => {
    const draft = readCompDraft(item.id);
    if (!draft) return {};
    const validIds = new Set(questions.map((q) => q.id));
    const filtered: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(draft.answers)) {
      if (validIds.has(k) && Array.isArray(v) && v.length > 0) {
        filtered[k] = v;
      }
    }
    return filtered;
  });
  const [currentIdx, setCurrentIdx] = useState<number>(() => {
    const draft = readCompDraft(item.id);
    if (!draft || questions.length === 0) return 0;
    return Math.min(draft.currentIdx, Math.max(0, questions.length - 1));
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ComprehensionSubmitResult | null>(null);
  const [viewMode, setViewMode] = useState<'quiz' | 'results' | 'mistakes'>('quiz');
  const [mistakeIdx, setMistakeIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const textSectionRef = useRef<HTMLElement | null>(null);
  const questionStageRef = useRef<HTMLElement | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);

  // Persist sequential progress across refreshes until completion/restart
  useEffect(() => {
    if (result) return;
    writeCompDraft(item.id, { answers, currentIdx });
  }, [item.id, answers, currentIdx, result]);

  const currentQuestion = questions[currentIdx] ?? null;
  const currentSelectedIds = currentQuestion ? answers[currentQuestion.id] || [] : [];
  const hasCurrentAnswer = currentSelectedIds.length > 0;
  const isLastQuestion = questions.length > 0 && currentIdx === questions.length - 1;
  const answeredCount = useMemo(
    () => questions.filter((q) => (answers[q.id] || []).length > 0).length,
    [questions, answers]
  );

  const wrongResults = useMemo(
    () => (result ? result.results.filter((r) => !r.isCorrect) : []),
    [result]
  );

  function selectOption(qId: string, optId: string) {
    if (result) return;
    setAnswers((prev) => ({ ...prev, [qId]: [optId] }));
    setError(null);
  }

  function scrollToQuestionStage() {
    questionStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function scrollToTextTop() {
    textSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleNextOrFinish() {
    if (!currentQuestion || !hasCurrentAnswer) return;
    if (isLastQuestion) {
      void handleSubmit();
      return;
    }
    setCurrentIdx((prev) => Math.min(prev + 1, questions.length - 1));
    window.requestAnimationFrame(() => {
      questionStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<ComprehensionSubmitResult>(
        `/api/study-items/${item.id}/comprehension-submit`,
        {
          method: 'POST',
          body: JSON.stringify({ answers }),
        }
      );
      clearCompDraft(item.id);
      setResult(res);
      setViewMode('results');
      setMistakeIdx(0);
      onActivityRecorded();
      window.requestAnimationFrame(() => {
        resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეფასება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleRestart() {
    clearCompDraft(item.id);
    setAnswers({});
    setCurrentIdx(0);
    setResult(null);
    setViewMode('quiz');
    setMistakeIdx(0);
    setError(null);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function openMistakesReview() {
    setMistakeIdx(0);
    setViewMode('mistakes');
    window.requestAnimationFrame(() => {
      resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const progressPct =
    questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-prepex-in">
      {/* Top Navigation & Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38] transition"
        >
          <ArrowLeft size={16} /> სასწავლო მასალებზე დაბრუნება
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F6C62] tabular-nums">
          <StudyTypeBadge type="comprehension" />
          {viewMode === 'quiz' && questions.length > 0 && (
            <span className="rounded-full border border-[#D7E3D5] bg-white px-3 py-1 font-semibold text-[#214C38]">
              კითხვა {currentIdx + 1} / {questions.length}
            </span>
          )}
          {viewMode === 'results' && result && (
            <span className="rounded-full border border-[#B9DEC8] bg-[#EAF5EF] px-3 py-1 font-semibold text-[#1D4632]">
              შედეგი: {result.percentage}%
            </span>
          )}
          {viewMode === 'mistakes' && wrongResults.length > 0 && (
            <span className="rounded-full border border-[#EABAB8] bg-[#FCEFEE] px-3 py-1 font-semibold text-[#992F2B]">
              შეცდომა {mistakeIdx + 1} / {wrongResults.length}
            </span>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 1. FULL-WIDTH ADAPTIVE COVER PHOTO (never cropped)                    */}
      {/* 2. FULL COMFORTABLE READING TEXT (no fixed height, no inner scroll)   */}
      {/* ===================================================================== */}
      <article
        ref={textSectionRef}
        className="scroll-mt-20 rounded-3xl border border-[#E1E2D7] bg-white overflow-hidden shadow-xs"
      >
        {item.coverUrl && (
          <AdaptiveCover
            src={item.coverUrl}
            alt={item.textTitle || item.title}
            mode="full"
            fullMaxHeightClass="max-h-[68vh] sm:max-h-[560px]"
          />
        )}

        <div className="p-5 sm:p-8 md:p-10 space-y-6">
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#ECEEE6] pb-5">
            <div className="space-y-1.5 min-w-0">
              {item.category && (
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#347653]">
                  {item.category}
                </div>
              )}
              <h1 className="font-editorial text-[clamp(1.4rem,4.8vw,2.15rem)] leading-tight font-bold text-[#214C38] break-words">
                {item.textTitle || item.title}
              </h1>
              {item.authorName && (
                <p className="text-sm font-medium text-[#6E7A70]">{item.authorName}</p>
              )}
            </div>

            {viewMode === 'quiz' && questions.length > 0 && (
              <button
                type="button"
                onClick={scrollToQuestionStage}
                className="shrink-0 self-start sm:self-end inline-flex items-center gap-1.5 rounded-full border border-[#C9DEC7] bg-[#F2F7F1] px-4 py-2 text-xs font-semibold text-[#214C38] hover:bg-[#DDEBDD] transition"
              >
                <span>კითხვაზე გადასვლა</span>
                <ArrowDown size={14} />
              </button>
            )}
          </header>

          <div className="font-editorial text-[15.5px] sm:text-[17px] leading-[1.95] text-[#243429] whitespace-pre-wrap break-words">
            {item.mainText || 'ტექსტი ჯერ არ არის შევსებული.'}
          </div>
        </div>
      </article>

      {error && (
        <div className="rounded-2xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. SEQUENTIAL SINGLE-QUESTION MODE                                    */}
      {/* ===================================================================== */}
      {viewMode === 'quiz' && (
        <section
          ref={questionStageRef}
          id="comp-question-stage"
          className="scroll-mt-20 space-y-4"
        >
          {questions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D0D7CB] bg-[#FBF8F0] p-10 text-center text-sm text-[#5F6C62]">
              ამ ტექსტზე კითხვები ჯერ არ არის დამატებული.
            </div>
          ) : (
            currentQuestion && (
              <div
                key={currentQuestion.id}
                className="animate-prepex-stage rounded-3xl border border-[#E1E2D7] bg-white p-5 sm:p-8 shadow-xs space-y-6"
              >
                {/* Progress Header */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#214C38] text-sm tabular-nums">
                        კითხვა {currentIdx + 1} / {questions.length}
                      </span>
                    </div>
                    <span className="text-[#6E7A70] tabular-nums">
                      ნაპასუხებია: <strong className="text-[#214C38]">{answeredCount}</strong> / {questions.length}
                    </span>
                  </div>

                  <div className="h-2 w-full rounded-full bg-[#E8EFE6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#347653] transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Question Prompt */}
                <h2 className="font-editorial text-lg sm:text-[21px] font-semibold leading-snug text-[#214C38] break-words">
                  {currentQuestion.prompt}
                </h2>

                {/* Four Options with Georgian Letters: ა, ბ, გ, დ */}
                <div className="space-y-3" role="radiogroup" aria-label={currentQuestion.prompt}>
                  {currentQuestion.options.map((opt, oi) => {
                    const isSelected = currentSelectedIds.includes(opt.id);
                    const letter = getGeorgianOptionLetter(oi);

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => selectOption(currentQuestion.id, opt.id)}
                        className={`w-full rounded-2xl border p-4 sm:p-4.5 text-left text-sm sm:text-[15px] transition-all flex items-start gap-3.5 ${
                          isSelected
                            ? 'border-[#347653] bg-[#E5F2E5] text-[#1C422E] shadow-xs'
                            : 'border-[#E1E2D7] bg-[#FFFEFB] text-[#28362D] hover:border-[#347653]/65 hover:bg-[#F5F8F2]'
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors mt-0.5 ${
                            isSelected
                              ? 'bg-[#347653] text-white border border-[#347653]'
                              : 'bg-white text-[#214C38] border border-[#C6D2C5]'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="flex-1 leading-relaxed break-words">{opt.label}</span>
                        {isSelected && (
                          <CheckCircle2 size={18} className="text-[#347653] shrink-0 mt-1" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Action Footer */}
                <div className="pt-4 border-t border-[#ECEEE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E7A70]">
                    <button
                      type="button"
                      onClick={scrollToTextTop}
                      className="inline-flex items-center gap-1 font-medium text-[#347653] hover:text-[#214C38] transition"
                    >
                      <ArrowUp size={13} /> ტექსტთან დაბრუნება
                    </button>
                    {!hasCurrentAnswer && (
                      <span>გაგრძელებისთვის აირჩიე ერთი პასუხი.</span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!hasCurrentAnswer || submitting}
                    onClick={handleNextOrFinish}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      'ითვლება შედეგი...'
                    ) : isLastQuestion ? (
                      <>
                        <CheckCircle2 size={16} />
                        ტესტის დასრულება
                      </>
                    ) : (
                      <>
                        შემდეგი კითხვა
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 4. FINAL RESULTS SCREEN (strictly real server-computed values)        */}
      {/* ===================================================================== */}
      <div ref={resultsTopRef} className="scroll-mt-20">
        {viewMode === 'results' && result && (() => {
          const correctCount = result.score;
          const wrongCount = Math.max(0, result.total - result.score);

          return (
            <section className="space-y-6 animate-prepex-in">
              {/* Summary Card */}
              <div className="rounded-3xl border border-[#C3DEC5] bg-white p-6 sm:p-9 shadow-xs space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECEEE6] pb-5">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#347653]">
                      ტესტი დასრულებულია
                    </div>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
                      საბოლოო შედეგი
                    </h2>
                  </div>

                  <div className="inline-flex items-baseline gap-1.5 self-start sm:self-center rounded-2xl bg-[#EAF5EF] border border-[#B9DEC8] px-5 py-3">
                    <span className="font-editorial text-3xl sm:text-4xl font-bold text-[#1D4632] tabular-nums">
                      {result.percentage}%
                    </span>
                  </div>
                </div>

                {/* Real Metrics Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
                  <div className="rounded-2xl border border-[#C3DEC5] bg-[#EFF6EF] p-4 space-y-1">
                    <div className="text-xs font-medium text-[#2E5D40]">სწორი პასუხი</div>
                    <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#1D4632]">
                      {correctCount}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#F0C8C6] bg-[#FCEFEE] p-4 space-y-1">
                    <div className="text-xs font-medium text-[#8F2B27]">არასწორი პასუხი</div>
                    <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#992F2B]">
                      {wrongCount}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#E1E2D7] bg-[#FBF8F0] p-4 space-y-1">
                    <div className="text-xs font-medium text-[#5F6C62]">საბოლოო ქულა</div>
                    <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
                      {result.score} / {result.total}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#D4E4D1] bg-[#F4F9F3] p-4 space-y-1">
                    <div className="text-xs font-medium text-[#347653]">პროცენტი</div>
                    <div className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
                      {result.percentage}%
                    </div>
                  </div>
                </div>

                {/* Visual Percentage Bar */}
                <div className="space-y-1.5">
                  <div className="h-2.5 w-full rounded-full bg-[#ECEEE6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#347653] transition-all duration-700"
                      style={{ width: `${result.percentage}%` }}
                    />
                  </div>
                </div>

                {/* Required Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {wrongCount > 0 && (
                    <button
                      type="button"
                      onClick={openMistakesReview}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#992F2B] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7D2421]"
                    >
                      <Eye size={16} />
                      შეცდომების ნახვა ({wrongCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[#347653] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38]"
                  >
                    <RotateCcw size={15} />
                    ტესტის თავიდან გავლა
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[#D4DFD2] bg-[#FAF9F3] px-6 py-3 text-sm font-semibold text-[#214C38] transition hover:bg-[#EEF4EC]"
                  >
                    <ArrowLeft size={15} />
                    სასწავლო მასალებზე დაბრუნება
                  </button>
                </div>
              </div>

              {/* Per-Question Full Breakdown */}
              <div className="space-y-4">
                <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                  ყველა კითხვის განხილვა ({result.results.length})
                </h3>

                {result.results.map((qRes, idx) => {
                  const selectedIdx = qRes.options.findIndex((o) =>
                    qRes.selectedOptionIds.includes(o.id)
                  );
                  const correctIdx = qRes.options.findIndex((o) =>
                    qRes.correctOptionIds.includes(o.id)
                  );
                  const selectedOpt = selectedIdx >= 0 ? qRes.options[selectedIdx] : null;
                  const correctOpt = correctIdx >= 0 ? qRes.options[correctIdx] : null;

                  return (
                    <div
                      key={qRes.questionId}
                      className={`rounded-3xl border bg-white p-5 sm:p-6 space-y-4 ${
                        qRes.isCorrect ? 'border-[#C3DEC5]' : 'border-[#EABAB8]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#214C38] tabular-nums">
                            კითხვა {idx + 1}
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${
                            qRes.isCorrect
                              ? 'bg-[#EAF5EF] text-[#1D4632]'
                              : 'bg-[#FCEFEE] text-[#992F2B]'
                          }`}
                        >
                          {qRes.isCorrect ? (
                            <>
                              <CheckCircle2 size={14} /> სწორია
                            </>
                          ) : (
                            <>
                              <XCircle size={14} /> არასწორია
                            </>
                          )}
                        </span>
                      </div>

                      <h4 className="font-editorial text-base sm:text-lg font-semibold leading-snug text-[#214C38]">
                        {qRes.prompt}
                      </h4>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {/* Student's answer */}
                        <div
                          className={`rounded-2xl border p-3.5 text-sm space-y-1.5 ${
                            qRes.isCorrect
                              ? 'border-[#B9DEC8] bg-[#EAF5EF] text-[#1D4632]'
                              : 'border-[#EABAB8] bg-[#FCEFEE] text-[#8F2B27]'
                          }`}
                        >
                          <div className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                            შენი პასუხი
                          </div>
                          {selectedOpt ? (
                            <div className="flex items-start gap-2.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/80 text-xs font-bold">
                                {getGeorgianOptionLetter(selectedIdx)}
                              </span>
                              <span className="leading-relaxed break-words">{selectedOpt.label}</span>
                            </div>
                          ) : (
                            <span className="text-xs italic">პასუხი არ არის არჩეული</span>
                          )}
                        </div>

                        {/* Correct answer */}
                        <div className="rounded-2xl border border-[#B9DEC8] bg-[#EAF5EF] p-3.5 text-sm text-[#1D4632] space-y-1.5">
                          <div className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
                            სწორი პასუხი
                          </div>
                          {correctOpt ? (
                            <div className="flex items-start gap-2.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#347653] text-white text-xs font-bold">
                                {getGeorgianOptionLetter(correctIdx)}
                              </span>
                              <span className="leading-relaxed font-medium break-words">
                                {correctOpt.label}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs italic">—</span>
                          )}
                        </div>
                      </div>

                      {qRes.explanation && (
                        <div className="rounded-2xl border border-[#E6DFC9] bg-[#FBF8F0] p-4 text-sm leading-relaxed text-[#38463B]">
                          <strong className="font-semibold text-[#214C38]">განმარტება:</strong>{' '}
                          {qRes.explanation}
                        </div>
                      )}

                      {qRes.sourceExcerpt && (
                        <div className="rounded-2xl border-l-4 border-[#347653] bg-[#F2F6F0] px-4 py-3 text-sm italic text-[#23392B]">
                          <span className="not-italic font-semibold text-[#214C38]">ტექსტის მონაკვეთი: </span>
                          „{qRes.sourceExcerpt}“
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* =================================================================== */}
        {/* 5. DEDICATED STEP-BY-STEP MISTAKE REVIEW MODE                       */}
        {/* =================================================================== */}
        {viewMode === 'mistakes' && result && wrongResults.length > 0 && (() => {
          const safeIdx = Math.min(mistakeIdx, wrongResults.length - 1);
          const mistake = wrongResults[safeIdx];
          const originalNumber =
            result.results.findIndex((r) => r.questionId === mistake.questionId) + 1;

          return (
            <section className="space-y-5 animate-prepex-stage" key={mistake.questionId}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setViewMode('results')}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
                >
                  <ArrowLeft size={16} /> სრულ შედეგებზე დაბრუნება
                </button>
                <span className="text-xs font-semibold text-[#992F2B] tabular-nums">
                  შეცდომა {safeIdx + 1} / {wrongResults.length}
                </span>
              </div>

              <div className="rounded-3xl border border-[#EABAB8] bg-white p-5 sm:p-8 shadow-xs space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#FCEFEE] border border-[#EABAB8] px-3 py-1 font-semibold text-[#992F2B] tabular-nums">
                        კითხვა #{originalNumber}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#F6DFDD] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#B03A36] transition-all duration-300"
                      style={{
                        width: `${Math.round(((safeIdx + 1) / wrongResults.length) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <h2 className="font-editorial text-lg sm:text-[21px] font-semibold leading-snug text-[#214C38]">
                  {mistake.prompt}
                </h2>

                <div className="space-y-2.5">
                  {mistake.options.map((opt, oi) => {
                    const isPicked = mistake.selectedOptionIds.includes(opt.id);
                    const isCorrectOpt = mistake.correctOptionIds.includes(opt.id);
                    const letter = getGeorgianOptionLetter(oi);

                    let cls = 'border-[#E1E2D7] bg-white text-[#4A574D]';
                    let badgeCls = 'border-[#CBD5CA] bg-white text-[#4A574D]';
                    if (isCorrectOpt) {
                      cls = 'border-[#347653] bg-[#EAF5EF] text-[#1D4632] font-medium';
                      badgeCls = 'border-[#347653] bg-[#347653] text-white';
                    } else if (isPicked) {
                      cls = 'border-[#C95854] bg-[#FCEFEE] text-[#992F2B]';
                      badgeCls = 'border-[#C95854] bg-[#C95854] text-white';
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`rounded-2xl border p-4 text-sm flex items-start gap-3 ${cls}`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold mt-0.5 ${badgeCls}`}
                        >
                          {letter}
                        </span>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="leading-relaxed break-words">{opt.label}</div>
                          {isCorrectOpt && (
                            <div className="text-[11px] font-semibold text-[#1F563D]">
                              სწორი პასუხი
                            </div>
                          )}
                          {isPicked && !isCorrectOpt && (
                            <div className="text-[11px] font-semibold text-[#992F2B]">
                              შენი მონიშნული პასუხი
                            </div>
                          )}
                        </div>
                        {isCorrectOpt && (
                          <CheckCircle2 size={18} className="text-[#266349] shrink-0 mt-1" />
                        )}
                        {isPicked && !isCorrectOpt && (
                          <XCircle size={18} className="text-[#B03A36] shrink-0 mt-1" />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-[#E6DFC9] bg-[#FBF8F0] p-5 space-y-1.5 text-sm leading-relaxed text-[#38463B]">
                  <div className="font-semibold text-[#214C38]">სწორი პასუხის განმარტება</div>
                  <p>
                    {mistake.explanation ||
                      'ამ კითხვისთვის დამატებითი განმარტება მითითებული არ არის.'}
                  </p>
                </div>

                {mistake.sourceExcerpt && (
                  <div className="rounded-2xl border-l-4 border-[#347653] bg-[#F2F6F0] px-4 py-3 text-sm italic text-[#23392B]">
                    <span className="not-italic font-semibold text-[#214C38]">ტექსტის მონაკვეთი: </span>
                    „{mistake.sourceExcerpt}“
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#ECEEE6]">
                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={() => setMistakeIdx((prev) => Math.max(0, prev - 1))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DFD2] bg-white px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#214C38] hover:bg-[#F4F7F2] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft size={15} /> წინა შეცდომა
                  </button>

                  {safeIdx < wrongResults.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setMistakeIdx((prev) => Math.min(wrongResults.length - 1, prev + 1))
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#347653] px-6 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#214C38]"
                    >
                      შემდეგი შეცდომა <ArrowRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#347653] px-6 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#214C38]"
                    >
                      <RotateCcw size={14} /> ტესტის თავიდან გავლა
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        })()}
      </div>
    </div>
  );
}
