import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FileEdit,
  Link2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type {
  ComprehensionSubmitResult,
  EditingCheckResult,
  StudyItemDetail,
  StudyItemType,
} from '../types/studyItems';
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
          <div className="h-52 sm:h-64 w-full bg-[#F7F5EC] overflow-hidden">
            <img
              src={item.coverUrl}
              alt={item.title}
              className="h-full w-full object-cover object-center"
            />
          </div>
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
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {/* Interactive editing workspace */}
      <section className="rounded-3xl border border-[#E1E2D7] bg-white p-4 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#214C38]">
              გასარედაქტირებელი ტექსტი
            </h2>
            <p className="text-xs text-[#6E7A70] mt-0.5">
              ჩაასწორე შეცდომები პირდაპირ ქვემოთ მოცემულ ველში და დასრულების შემდეგ შეადარე სწორ ვარიანტს.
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
          rows={7}
          value={studentText}
          onChange={(e) => setStudentText(e.target.value)}
          className="w-full rounded-2xl border border-[#D8CEB6] bg-[#FFFDF8] p-5 text-[15px] leading-[1.85] text-[#26372D] outline-none focus:border-[#8A5A16]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={checking}
            onClick={handleCheck}
            className="rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
          >
            {checking ? 'იხსნება...' : result ? 'განმარტებების განახლება' : 'დასრულება და სწორი ვარიანტის ნახვა'}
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

      {/* Revealed corrected text + per-error detailed explanations */}
      {result && (
        <div className="space-y-6 animate-prepex-in">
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
                შეცდომების დეტალური განმარტება ({result.errors.length})
              </h3>
              <div className="space-y-3">
                {result.errors.map((err, idx) => (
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
                ))}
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
      )}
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
          <div className="h-56 sm:h-72 w-full bg-[#EBF3F1] overflow-hidden">
            <img
              src={item.coverUrl}
              alt={item.title}
              className="h-full w-full object-cover object-center"
            />
          </div>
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
// 3. TEXT COMPREHENSION STUDENT VIEW (Split reading pane + sequential questions)
// ============================================================================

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
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ComprehensionSubmitResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function selectOption(qId: string, optId: string) {
    if (result) return;
    setAnswers((prev) => ({ ...prev, [qId]: [optId] }));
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
      setResult(res);
      onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეფასება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-6 animate-prepex-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
        >
          <ArrowLeft size={16} /> სასწავლო მასალებზე დაბრუნება
        </button>

        <div className="flex items-center gap-2 text-xs text-[#6E7A70] tabular-nums">
          <StudyTypeBadge type="comprehension" />
          <span>
            ნაპასუხებია: <strong className="text-[#214C38]">{answeredCount}</strong> / {questions.length}
          </span>
        </div>
      </div>

      {/* Independent Reading Pane + Sequential Questions Split */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Reading Passage Column (sticky on desktop!) */}
        <article className="lg:col-span-6 lg:sticky lg:top-20 rounded-3xl border border-[#E1E2D7] bg-white overflow-hidden lg:max-h-[calc(100dvh-6.5rem)] flex flex-col">
          {item.coverUrl && (
            <div className="h-48 w-full bg-[#F7F5EC] overflow-hidden shrink-0">
              <img
                src={item.coverUrl}
                alt={item.title}
                className="h-full w-full object-cover object-center"
              />
            </div>
          )}
          <div className="p-4 sm:p-8 overflow-y-auto space-y-4">
            <div className="space-y-1 border-b border-[#ECEEE6] pb-4">
              {item.category && (
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#347653]">
                  {item.category}
                </div>
              )}
              <h1 className="font-editorial text-[clamp(1.3rem,4.8vw,1.875rem)] leading-tight font-bold text-[#214C38] break-words">
                {item.textTitle || item.title}
              </h1>
              {item.authorName && (
                <p className="text-sm font-medium text-[#6E7A70]">{item.authorName}</p>
              )}
            </div>
            <div className="text-[15px] leading-[1.9] text-[#28362D] whitespace-pre-wrap">
              {item.mainText || 'ტექსტი ჯერ არ არის შევსებული.'}
            </div>
          </div>
        </article>

        {/* Questions Column */}
        <section className="lg:col-span-6 space-y-4">
          {result && (
            <div className="rounded-3xl border border-[#B9DEC8] bg-[#EAF5EF] p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1F563D]">
                  შედეგი
                </div>
                <div className="font-editorial text-3xl font-bold text-[#1D4632] tabular-nums mt-0.5">
                  {result.score} / {result.total} ({result.percentage}%)
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#B9DEC8] px-4 py-2 text-xs font-semibold text-[#1F563D] hover:bg-[#F7F5EC]"
              >
                <RotateCcw size={14} /> თავიდან გავლა
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
              {error}
            </div>
          )}

          {questions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D0D7CB] bg-[#FBF8F0] p-10 text-center text-sm text-[#5F6C62]">
              ამ ტექსტზე კითხვები ჯერ არ არის დამატებული.
            </div>
          ) : (
            <>
              {questions.map((q, idx) => {
                const qRes = result?.results.find((r) => r.questionId === q.id);
                const picked = answers[q.id] || [];

                return (
                  <div
                    key={q.id}
                    className="rounded-3xl border border-[#E1E2D7] bg-white p-4 sm:p-6 space-y-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#214C38] tabular-nums">
                          კითხვა {idx + 1}
                        </span>
                        {q.skillTag && (
                          <span className="rounded-full bg-[#EEF4EC] px-2.5 py-0.5 text-[11px] font-medium text-[#347653]">
                            {q.skillTag}
                          </span>
                        )}
                      </div>
                      <h2 className="text-[15px] font-semibold leading-snug text-[#214C38]">
                        {q.prompt}
                      </h2>
                    </div>

                    <div className="space-y-2">
                      {q.options.map((opt, oi) => {
                        const isSelected = picked.includes(opt.id);
                        const isCorrectOpt = qRes?.correctOptionIds.includes(opt.id);
                        const isWrongSelected = Boolean(qRes && isSelected && !isCorrectOpt);

                        let style =
                          'border-[#E1E2D7] bg-white hover:border-[#347653]/60 hover:bg-[#F7F5EC]/60';
                        if (qRes && isCorrectOpt) {
                          style = 'border-[#347653] bg-[#EAF5EF] text-[#1D4632]';
                        } else if (isWrongSelected) {
                          style = 'border-[#C95854] bg-[#FCEFEE] text-[#992F2B]';
                        } else if (isSelected) {
                          style = 'border-[#347653] bg-[#DDEBDD]/55 text-[#214C38]';
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(result)}
                            onClick={() => selectOption(q.id, opt.id)}
                            className={`w-full rounded-2xl border p-3.5 text-left text-sm transition flex items-start gap-2.5 ${style}`}
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-semibold tabular-nums">
                              {String.fromCharCode(65 + oi)}
                            </span>
                            <span className="flex-1 leading-relaxed">{opt.label}</span>
                            {qRes && isCorrectOpt && (
                              <CheckCircle2 size={17} className="text-[#266349] shrink-0 mt-0.5" />
                            )}
                            {isWrongSelected && (
                              <XCircle size={17} className="text-[#B03A36] shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {qRes && qRes.explanation && (
                      <div className="rounded-2xl border border-[#ECEEE6] bg-[#FBF8F0] p-4 text-xs sm:text-sm leading-relaxed text-[#38463B]">
                        <strong className="font-semibold text-[#214C38]">განმარტება:</strong>{' '}
                        {qRes.explanation}
                      </div>
                    )}
                  </div>
                );
              })}

              {!result && (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="w-full sm:w-auto rounded-full bg-[#347653] px-8 py-3.5 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
                  >
                    {submitting ? 'მოწმდება...' : 'დავალების დასრულება'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
