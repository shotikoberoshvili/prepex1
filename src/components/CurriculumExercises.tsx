import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  Info,
  PenTool,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { EDITING_OFFICIAL_CATEGORIES, EXAM_2027_META } from '../types/curriculum';
import type {
  CompExerciseDetail,
  CompExerciseSubmitResult,
  EditingExerciseDetail,
  EditingSubmitResult,
  EssaySubmitResult,
  EssayTaskDetail,
} from '../types/curriculum';

const GE_LETTERS = ['ა', 'ბ', 'გ', 'დ'];

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function countParagraphs(text: string): number {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean).length;
}

function scoreTone(pct: number): { bg: string; text: string; bar: string } {
  if (pct >= 80) return { bg: 'bg-[#DCECE0]', text: 'text-[#214C38]', bar: 'bg-[#347653]' };
  if (pct >= 55) return { bg: 'bg-[#F5EED2]', text: 'text-[#6A5212]', bar: 'bg-[#B98F2E]' };
  return { bg: 'bg-[#F7E1DF]', text: 'text-[#7A2A24]', bar: 'bg-[#B54B43]' };
}

// ============================================================================
// 1. COMPREHENSION RUNNER (12 PTS — FULL TEXT + 1 SEQUENTIAL QUESTION AT A TIME)
// ============================================================================

interface ComprehensionRunnerProps {
  exercise: CompExerciseDetail;
  onBack: () => void;
  onCompleted: () => void;
  onOpenAuth: () => void;
}

export function ComprehensionExerciseRunner({
  exercise,
  onBack,
  onCompleted,
  onOpenAuth,
}: ComprehensionRunnerProps) {
  const [step, setStep] = useState<'reading' | 'quiz' | 'result'>('reading');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showTextInQuiz, setShowTextInQuiz] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompExerciseSubmitResult | null>(null);

  const currentQ = exercise.questions[currentIdx];
  const currentSelected = currentQ ? answers[currentQ.id] : undefined;
  const totalQ = exercise.questions.length;
  const answeredCount = Object.keys(answers).length;

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<CompExerciseSubmitResult>(
        `/api/curriculum/comprehension/exercises/${encodeURIComponent(exercise.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ answers }),
        }
      );
      setResult(res);
      setStep('result');
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შემოწმება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setAnswers({});
    setResult(null);
    setCurrentIdx(0);
    setStep('reading');
    setError(null);
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[#D7D2C3] bg-[#FFFDF7] px-4 py-2 text-sm font-medium text-[#214C38] transition hover:bg-[#EAF2E8]"
        >
          <ArrowLeft className="h-4 w-4" />
          სავარჯიშოებზე დაბრუნება
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="rounded-full bg-[#DCECE0] px-3.5 py-1.5 font-semibold text-[#214C38]">
            {exercise.genre}
          </span>
          <span className="rounded-full bg-[#FFFDF7] border border-[#D7D2C3] px-3.5 py-1.5 font-semibold text-[#213328]">
            მაქსიმუმი: {exercise.maxScore} ქულა
          </span>
        </div>
      </div>

      {/* Stage 1: Full text reading */}
      {step === 'reading' && (
        <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="border-b border-[#E7E2D4] pb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#347653]">
              წაკითხულის გააზრება · {totalQ} კითხვა · თითო სწორი პასუხი = 1 ქულა
            </p>
            <h2 className="mt-1.5 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
              {exercise.title}
            </h2>
            <p className="mt-1 text-sm text-[#5C6B61]">{exercise.authorName}</p>
          </div>

          <div className="mx-auto max-w-3xl space-y-4 text-[17px] leading-[1.85] text-[#26352C] whitespace-pre-line">
            {exercise.mainText}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E7E2D4] pt-5">
            <p className="text-sm text-[#5C6B61]">
              მინუს ქულები არ მოქმედებს. კითხვები გაიხსნება რიგ-რიგობით, თითო-თითოდ.
            </p>
            <button
              type="button"
              onClick={() => setStep('quiz')}
              className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#285E42]"
            >
              კითხვების დაწყება
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Stage 2: One question at a time */}
      {step === 'quiz' && currentQ && (
        <div className="space-y-5">
          {/* Progress header */}
          <div className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-[#1D3528]">
                  კითხვა {currentIdx + 1} / {totalQ}
                </span>
                <span className="rounded-full bg-[#DCECE0] px-3 py-0.5 text-xs font-semibold text-[#214C38]">
                  {currentQ.skillTag}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTextInQuiz((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C6D9CB] bg-[#F2F7F3] px-3.5 py-1.5 text-xs font-semibold text-[#214C38] hover:bg-[#DCECE0]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {showTextInQuiz ? 'ტექსტის დამალვა' : 'ტექსტის ნახვა'}
              </button>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8E5DA]">
              <div
                className="h-full rounded-full bg-[#347653] transition-all duration-300"
                style={{ width: `${Math.round(((currentIdx + 1) / totalQ) * 100)}%` }}
              />
            </div>
          </div>

          {showTextInQuiz && (
            <div className="rounded-2xl border border-[#C9DEC9] bg-[#F4F8F4] p-5 max-h-80 overflow-y-auto text-[15px] leading-relaxed text-[#24362B] whitespace-pre-line">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#347653]">
                {exercise.title}
              </p>
              {exercise.mainText}
            </div>
          )}

          {/* Question card */}
          <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 space-y-5 shadow-sm">
            <h3 className="text-xl sm:text-2xl font-semibold leading-snug text-[#1D3528]">
              {currentQ.prompt}
            </h3>

            <div className="grid gap-3">
              {currentQ.options.map((opt, idx) => {
                const selected = currentSelected === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }))}
                    className={`flex w-full items-start gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition ${
                      selected
                        ? 'border-[#347653] bg-[#E6F1E9] text-[#183827] ring-1 ring-[#347653]'
                        : 'border-[#DDD8CA] bg-white text-[#26352C] hover:border-[#8AB49A] hover:bg-[#F7FAF7]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        selected ? 'bg-[#347653] text-white' : 'bg-[#F0EDE4] text-[#4C5C52]'
                      }`}
                    >
                      {GE_LETTERS[idx]}
                    </span>
                    <span className="text-[15.5px] leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="rounded-xl border border-[#E5B8B4] bg-[#FBEFED] px-4 py-3 text-sm text-[#7A2A24]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E2D4] pt-4">
              <button
                type="button"
                onClick={() => (currentIdx === 0 ? setStep('reading') : setCurrentIdx((i) => i - 1))}
                className="inline-flex items-center gap-2 rounded-full border border-[#D7D2C3] px-4 py-2.5 text-sm font-medium text-[#37473D] hover:bg-[#F2EFE6]"
              >
                <ArrowLeft className="h-4 w-4" />
                {currentIdx === 0 ? 'ტექსტთან დაბრუნება' : 'წინა კითხვა'}
              </button>

              {currentIdx < totalQ - 1 ? (
                <button
                  type="button"
                  disabled={currentSelected === undefined}
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#285E42] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  შემდეგი კითხვა
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={currentSelected === undefined || submitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-full bg-[#214C38] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193B2B] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FileCheck2 className="h-4 w-4" />
                  {submitting ? 'მოწმდება...' : `დასრულება და შემოწმება (${answeredCount}/${totalQ})`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stage 3: Full /12 results with source excerpts & wrong-option explanations */}
      {step === 'result' && result && (
        <div className="space-y-6">
          <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#347653]">
                  შედეგი · წაკითხულის გააზრება
                </p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
                  {result.exerciseTitle}
                </h2>
              </div>
              <div className={`rounded-2xl px-6 py-4 text-center ${scoreTone(result.percentage).bg}`}>
                <div className={`text-3xl font-bold ${scoreTone(result.percentage).text}`}>
                  {result.score} / {result.maxScore}
                </div>
                <div className="text-xs font-semibold text-[#3C4E43] mt-0.5">
                  ქულა ({result.percentage}%)
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-[#EEF5F0] p-4">
                <div className="text-xs text-[#4C6154]">სწორი პასუხი</div>
                <div className="mt-1 text-xl font-bold text-[#214C38]">{result.correctCount}</div>
              </div>
              <div className="rounded-2xl bg-[#FBF0EE] p-4">
                <div className="text-xs text-[#7D4A45]">არასწორი / გამოტოვებული</div>
                <div className="mt-1 text-xl font-bold text-[#7A2A24]">{result.wrongCount}</div>
              </div>
              <div className="rounded-2xl bg-[#F5F2E8] p-4">
                <div className="text-xs text-[#5E5847]">სუსტი საკითხები</div>
                <div className="mt-1 text-sm font-semibold text-[#2A332D]">
                  {result.weakTopics.length > 0 ? result.weakTopics.join(', ') : 'ყველა საკითხი მყარია!'}
                </div>
              </div>
            </div>

            {!result.savedToProfile && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4E2D7] bg-[#F3F8F4] px-4 py-3 text-sm text-[#2A4234]">
                <span>პროგრესის შესანახად შედი შენს ანგარიშში.</span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-full bg-[#347653] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#285E42]"
                >
                  შესვლა
                </button>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-full border border-[#347653] bg-white px-5 py-2.5 text-sm font-semibold text-[#214C38] hover:bg-[#EDF5EF]"
              >
                <RotateCcw className="h-4 w-4" />
                თავიდან გავლა
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#285E42]"
              >
                სხვა სავარჯიშოების ნახვა
              </button>
            </div>
          </div>

          {/* Per-question detailed review */}
          <div className="space-y-4">
            <h3 className="font-editorial text-xl font-bold text-[#1D3528]">
              დეტალური განხილვა და ტექსტის დასაყრდენი მონაკვეთები
            </h3>
            {result.results.map((item, i) => (
              <div
                key={item.questionId}
                className={`rounded-2xl border bg-[#FFFDF7] p-5 space-y-3 ${
                  item.isCorrect ? 'border-[#BED7C5]' : 'border-[#E6C0BC]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {item.isCorrect ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#347653]" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B54B43]" />
                    )}
                    <div>
                      <span className="text-xs font-semibold text-[#5C6B61]">
                        კითხვა {i + 1} · {item.skillTag}
                      </span>
                      <h4 className="font-semibold text-[#1D3528]">{item.prompt}</h4>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      item.isCorrect
                        ? 'bg-[#DCECE0] text-[#214C38]'
                        : 'bg-[#F7E1DF] text-[#7A2A24]'
                    }`}
                  >
                    {item.isCorrect ? '+1 ქულა' : '0 ქულა'}
                  </span>
                </div>

                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <div className="rounded-xl bg-[#F4F2EA] p-3">
                    <span className="text-xs text-[#646055]">შენი პასუხი:</span>
                    <p className="mt-0.5 font-medium text-[#223027]">
                      {item.selectedIndex !== null
                        ? `${GE_LETTERS[item.selectedIndex]}) ${item.options[item.selectedIndex]}`
                        : 'არ არის არჩეული'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#EAF3EC] p-3">
                    <span className="text-xs text-[#2D6245]">სწორი პასუხი:</span>
                    <p className="mt-0.5 font-semibold text-[#1B422E]">
                      {GE_LETTERS[item.correctIndex]}) {item.options[item.correctIndex]}
                    </p>
                  </div>
                </div>

                {!item.isCorrect && item.wrongExplanation && (
                  <div className="rounded-xl border border-[#ECCBC7] bg-[#FCF3F2] px-4 py-2.5 text-sm text-[#6E2A25]">
                    <span className="font-semibold">რატომ იყო შენი არჩევანი არასწორი: </span>
                    {item.wrongExplanation}
                  </div>
                )}

                <div className="rounded-xl bg-[#F7FAF7] px-4 py-2.5 text-sm text-[#2A3F32]">
                  <span className="font-semibold">ახსნა: </span>
                  {item.explanation}
                </div>

                <div className="rounded-xl border-l-4 border-[#347653] bg-[#F2F6F0] px-4 py-2.5 text-sm italic text-[#23392B]">
                  <span className="not-italic font-semibold text-[#214C38]">ტექსტის მონაკვეთი: </span>
                  „{item.sourceExcerpt}“
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. EDITING RUNNER (16 PTS — FULL CONNECTED TEXT REWRITE + DIFF ANALYSIS)
// ============================================================================

interface EditingRunnerProps {
  exercise: EditingExerciseDetail;
  onBack: () => void;
  onCompleted: () => void;
  onOpenAuth: () => void;
}

export function EditingExerciseRunner({
  exercise,
  onBack,
  onCompleted,
  onOpenAuth,
}: EditingRunnerProps) {
  const [editedText, setEditedText] = useState(exercise.originalText);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EditingSubmitResult | null>(null);

  const origWordCount = useMemo(() => countWords(exercise.originalText), [exercise.originalText]);
  const currWordCount = useMemo(() => countWords(editedText), [editedText]);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<EditingSubmitResult>(
        `/api/curriculum/editing/exercises/${encodeURIComponent(exercise.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ editedText }),
        }
      );
      setResult(res);
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შემოწმება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[#D7D2C3] bg-[#FFFDF7] px-4 py-2 text-sm font-medium text-[#214C38] hover:bg-[#EAF2E8]"
        >
          <ArrowLeft className="h-4 w-4" />
          სავარჯიშოებზე დაბრუნება
        </button>
        <span className="rounded-full bg-[#DCECE0] px-3.5 py-1.5 text-sm font-semibold text-[#214C38]">
          {exercise.difficulty}
        </span>
      </div>

      {!result ? (
        <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 space-y-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#347653]">
              ტექსტის რედაქტირება · სრული ტექსტის გასწორება
            </p>
            <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
              {exercise.title}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#435348]">{exercise.instruction}</p>
          </div>

          {/* 2026 official category breakdown + honest 2027 note */}
          <div className="rounded-2xl border border-[#D4E2D7] bg-[#F2F7F3] p-4 space-y-2.5">
            <div className="grid gap-2.5 sm:grid-cols-3">
              {EDITING_OFFICIAL_CATEGORIES.map((c) => (
                <div key={c.key} className="rounded-xl bg-white px-3.5 py-2.5 border border-[#DDE7DE]">
                  <div className="text-xs text-[#536559]">{c.shortLabel}</div>
                  <div className="text-base font-bold text-[#214C38]">{c.maxScore} ქულა</div>
                </div>
              ))}
            </div>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-[#44594C]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#347653]" />
              <span>{EXAM_2027_META.editingSchemeNote}</span>
            </p>
          </div>

          {/* Original reference */}
          <div className="rounded-2xl border border-[#E5DFCF] bg-[#F8F5EC] p-4">
            <div className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#6A6351]">
              საწყისი ტექსტი (მითითებისთვის)
            </div>
            <p className="text-[15.5px] leading-[1.8] text-[#2F3B33] whitespace-pre-line">
              {exercise.originalText}
            </p>
          </div>

          {/* Editable full-text area */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="editing-full-textarea" className="text-sm font-bold text-[#1D3528]">
                შენი შესწორებული სრული ტექსტი
              </label>
              <div className="flex items-center gap-3 text-xs text-[#5B685E]">
                <span>
                  სიტყვები: <strong>{currWordCount}</strong> / {origWordCount}
                </span>
                <button
                  type="button"
                  onClick={() => setEditedText(exercise.originalText)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D4CFC1] bg-white px-3 py-1 font-medium text-[#37473D] hover:bg-[#F1EEE5]"
                >
                  <RotateCcw className="h-3 w-3" />
                  საწყისი ტექსტის აღდგენა
                </button>
              </div>
            </div>
            <textarea
              id="editing-full-textarea"
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              rows={10}
              className="w-full rounded-2xl border border-[#C9C3B2] bg-white p-4 sm:p-5 text-[16px] leading-[1.85] text-[#1E2E24] focus:border-[#347653] focus:outline-none focus:ring-2 focus:ring-[#347653]/20"
              placeholder="გადაწერე მთლიანი ტექსტი შესწორებებით..."
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#E5B8B4] bg-[#FBEFED] px-4 py-3 text-sm text-[#7A2A24]">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting || currWordCount === 0}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#285E42] disabled:opacity-50"
            >
              <FileCheck2 className="h-4 w-4" />
              {submitting ? 'მოწმდება...' : 'შესწორებული ტექსტის შემოწმება'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Score summary */}
          <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#347653]">
                  რედაქტირების შედეგი
                </p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
                  {result.exerciseTitle}
                </h2>
              </div>
              <div className={`rounded-2xl px-6 py-4 text-center ${scoreTone(result.percentage).bg}`}>
                <div className={`text-3xl font-bold ${scoreTone(result.percentage).text}`}>
                  {result.score} / {result.maxScore}
                </div>
                <div className="text-xs font-semibold text-[#3C4E43] mt-0.5">
                  ქულა ({result.percentage}%)
                </div>
              </div>
            </div>

            {!result.integrityOk && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-[#E6CE9A] bg-[#FBF4E1] px-4 py-3 text-sm text-[#6A5212]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{result.integrityNote}</span>
              </div>
            )}

            {/* Category score breakdown */}
            <div className="grid gap-3 md:grid-cols-3">
              {result.categoryScores.map((cat) => {
                const pct = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
                return (
                  <div key={cat.key} className="rounded-2xl border border-[#E2DDD0] bg-[#FAF8F1] p-4 space-y-2">
                    <div className="text-xs font-semibold text-[#4D5D52]">{cat.label}</div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-xl font-bold text-[#1D3528]">
                        {cat.score} / {cat.maxScore} ქ.
                      </span>
                      <span className="text-xs text-[#5B685E]">
                        {cat.fixedCount}/{cat.totalCount} გასწორებული
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E5E1D6] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${scoreTone(pct).bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {!result.savedToProfile && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4E2D7] bg-[#F3F8F4] px-4 py-3 text-sm text-[#2A4234]">
                <span>შედეგისა და პროგრესის შესანახად შედი ანგარიშში.</span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-full bg-[#347653] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#285E42]"
                >
                  შესვლა
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center gap-2 rounded-full border border-[#347653] bg-white px-5 py-2.5 text-sm font-semibold text-[#214C38] hover:bg-[#EDF5EF]"
              >
                <RotateCcw className="h-4 w-4" />
                ტექსტის ხელახლა რედაქტირება
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#285E42]"
              >
                სხვა ტექსტების ნახვა
              </button>
            </div>
          </div>

          {/* Side-by-side comparison */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E2DDD0] bg-[#FFFDF7] p-5 space-y-2">
              <h3 className="text-sm font-bold text-[#445249]">შენი გადაწერილი ტექსტი</h3>
              <p className="text-[15px] leading-[1.85] text-[#27362D] whitespace-pre-line">
                {result.studentText}
              </p>
            </div>
            <div className="rounded-2xl border border-[#BED7C5] bg-[#F3F8F4] p-5 space-y-2">
              <h3 className="text-sm font-bold text-[#214C38]">სანიმუშო გასწორებული ტექსტი</h3>
              <p className="text-[15px] leading-[1.85] text-[#1D3528] whitespace-pre-line">
                {result.correctedText}
              </p>
            </div>
          </div>

          {/* Detailed buckets */}
          {result.missedErrors.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-editorial text-xl font-bold text-[#7A2A24]">
                გამორჩენილი შეცდომები ({result.missedErrors.length})
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {result.missedErrors.map((err) => (
                  <div key={err.id} className="rounded-2xl border border-[#E8C5C2] bg-[#FCF5F4] p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#7A2A24]">{err.subtype}</span>
                      <span className="text-xs font-semibold text-[#7A2A24]">+{err.points} ქ.</span>
                    </div>
                    <p className="text-sm text-[#2A332D]">
                      <span className="line-through text-[#993B33]">{err.incorrectFragment}</span>
                      <span className="mx-2 text-[#6E6A5E]">→</span>
                      <span className="font-semibold text-[#214C38]">{err.correctFragment}</span>
                    </p>
                    <p className="text-xs leading-relaxed text-[#4C554F]">{err.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.wrongFixes.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-editorial text-xl font-bold text-[#6A5212]">
                არასწორი ან არასრული შესწორებები ({result.wrongFixes.length})
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {result.wrongFixes.map((err) => (
                  <div key={err.id} className="rounded-2xl border border-[#E6CE9A] bg-[#FBF6E8] p-4 space-y-1.5">
                    <div className="text-xs font-bold text-[#6A5212]">{err.subtype}</div>
                    <p className="text-sm text-[#2A332D]">
                      <span className="line-through text-[#8D6E1B]">{err.incorrectFragment}</span>
                      <span className="mx-2 text-[#6E6A5E]">→</span>
                      <span className="font-semibold text-[#214C38]">{err.correctFragment}</span>
                    </p>
                    <p className="text-xs leading-relaxed text-[#4C554F]">{err.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.unnecessaryEdits.length > 0 && (
            <div className="rounded-2xl border border-[#E5DFCF] bg-[#FAF7EE] p-5 space-y-2">
              <h3 className="font-semibold text-[#4D4738]">
                ზედმეტი ცვლილებები (უცვლელი სიტყვები, რომლებიც შეიცვალა)
              </h3>
              <ul className="list-disc pl-5 text-sm text-[#575243] space-y-1">
                {result.unnecessaryEdits.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          {result.fixedErrors.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                სწორად გასწორებული ({result.fixedErrors.length})
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {result.fixedErrors.map((err) => (
                  <div key={err.id} className="rounded-2xl border border-[#C3DBC9] bg-[#F2F8F3] p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#214C38]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {err.subtype}
                      </span>
                      <span className="text-xs font-bold text-[#214C38]">+{err.points} ქ.</span>
                    </div>
                    <p className="text-sm text-[#213328]">
                      <span className="line-through text-[#6A766E]">{err.incorrectFragment}</span>
                      <span className="mx-2 text-[#6A766E]">→</span>
                      <span className="font-semibold text-[#1E4A33]">{err.correctFragment}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-[#59695F] px-1">{result.schemeNote}</p>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. ESSAY RUNNER (32 PTS 2-TEXT CHOICE + INTRO/ANALYSIS/ACTUALITY DRILLS)
// ============================================================================

interface EssayRunnerProps {
  task: EssayTaskDetail;
  onBack: () => void;
  onCompleted: () => void;
  onOpenAuth: () => void;
}

export function EssayTaskRunner({
  task,
  onBack,
  onCompleted,
  onOpenAuth,
}: EssayRunnerProps) {
  const [selectedOption, setSelectedOption] = useState<'A' | 'B'>('A');
  const [essayText, setEssayText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EssaySubmitResult | null>(null);

  const activeOpt = selectedOption === 'B' && task.optionB ? task.optionB : task.optionA;
  const wordCount = useMemo(() => countWords(essayText), [essayText]);
  const paragraphCount = useMemo(() => countParagraphs(essayText), [essayText]);

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<EssaySubmitResult>(
        `/api/curriculum/essay/tasks/${encodeURIComponent(task.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ selectedOption, essayText }),
        }
      );
      setResult(res);
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეფასება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-full border border-[#D7D2C3] bg-[#FFFDF7] px-4 py-2 text-sm font-medium text-[#214C38] hover:bg-[#EAF2E8]"
        >
          <ArrowLeft className="h-4 w-4" />
          დავალებებზე დაბრუნება
        </button>
        <span className="rounded-full bg-[#DCECE0] px-3.5 py-1.5 text-sm font-semibold text-[#214C38]">
          {task.taskKind === 'full' ? 'სრული თემა · 32 ქულა (სასწავლო რუბრიკა)' : `უნარის სავარჯიშო · ${task.maxScore} ქულა`}
        </span>
      </div>

      {!result ? (
        <div className="space-y-5">
          {/* Task header & transparent Prepex rubric disclaimer */}
          <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 space-y-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#347653]">
                {task.taskKind === 'full' ? '2027 · ორტექსტიანი არჩევანი' : 'წერითი უნარის მიზნობრივი ტრენინგი'}
              </p>
              <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
                {task.title}
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[#46564B]">{task.description}</p>
            </div>

            {/* 2-text choice selector */}
            {task.optionB ? (
              <div className="space-y-2.5">
                <div className="text-sm font-bold text-[#1D3528]">
                  აირჩიე ერთი მხატვრული ტექსტი (აუცილებელია მხოლოდ ერთის არჩევა):
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {[task.optionA, task.optionB].map((opt) => {
                    const active = selectedOption === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSelectedOption(opt.key)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-[#347653] bg-[#EAF4ED] ring-1 ring-[#347653]'
                            : 'border-[#DDD8CA] bg-white hover:border-[#8AB49A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              active ? 'bg-[#347653] text-white' : 'bg-[#F0ECE2] text-[#4C594F]'
                            }`}
                          >
                            ტექსტი {opt.key}
                          </span>
                          <span className="text-xs text-[#5B685E]">{opt.genre}</span>
                        </div>
                        <h3 className="mt-2 font-editorial text-lg font-bold text-[#1D3528]">
                          {opt.title}
                        </h3>
                        <p className="text-xs font-medium text-[#4D6356]">{opt.author}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Active text & prompt */}
            <div className="rounded-2xl border border-[#DFD8C6] bg-[#FAF6EC] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#5E5745]">
                  არჩეული ნაწარმოები: {activeOpt.title} — {activeOpt.author}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {activeOpt.themes.slice(0, 4).map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3C4F43] border border-[#DFDAD0]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <p className="text-[15.5px] leading-[1.8] text-[#2B372F]">{activeOpt.excerpt}</p>
              <div className="rounded-xl bg-white border border-[#D8E5DA] p-4 text-[15px] leading-relaxed font-medium text-[#1D3528]">
                <span className="text-[#347653] font-bold">დავალების პირობა: </span>
                {activeOpt.prompt}
              </div>
            </div>

            {/* Structure guide */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {task.structureGuide.map((s) => (
                <div key={s.part} className="rounded-2xl border border-[#DFDAD0] bg-[#F7FAF7] p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#347653]">
                    {s.part}
                  </div>
                  <div className="mt-0.5 font-semibold text-sm text-[#1D3528]">{s.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#4D5E53]">{s.tip}</p>
                </div>
              ))}
            </div>

            {/* Transparent Prepex rubric note */}
            <div className="flex items-start gap-2 rounded-2xl border border-[#E6CE9A] bg-[#FBF6E8] px-4 py-3 text-xs leading-relaxed text-[#644D12]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{EXAM_2027_META.essayRubricNote}</span>
            </div>

            {/* Essay editor */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="essay-textarea" className="text-sm font-bold text-[#1D3528]">
                  შენი ნაშრომი
                </label>
                <div className="flex items-center gap-4 text-xs text-[#546358]">
                  <span>სიტყვები: <strong>{wordCount}</strong></span>
                  <span>აბზაცები: <strong>{paragraphCount}</strong></span>
                </div>
              </div>
              <textarea
                id="essay-textarea"
                value={essayText}
                onChange={(e) => setEssayText(e.target.value)}
                rows={task.taskKind === 'full' ? 14 : 7}
                placeholder={
                  task.taskKind === 'full'
                    ? 'დაყავი ნაშრომი აბზაცებად (I. შესავალი, II. მხატვრული ტექსტის ანალიზი, III. აქტუალობა, IV. დასკვნა)...'
                    : 'დაწერე ამ კონკრეტული ნაწილის გამართული ვერსია...'
                }
                className="w-full rounded-2xl border border-[#C9C3B2] bg-white p-4 sm:p-5 text-[16px] leading-[1.85] text-[#1E2E24] focus:border-[#347653] focus:outline-none focus:ring-2 focus:ring-[#347653]/20"
              />
              <p className="text-xs text-[#617066]">
                რჩევა: შეფასება ეფუძნება ანალიზის სიღრმეს, არგუმენტაციას, სტრუქტურასა და ენობრივ ხარისხს — მხოლოდ სიტყვების რაოდენობა მაღალ ქულას არ იძლევა.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-[#E5B8B4] bg-[#FBEFED] px-4 py-3 text-sm text-[#7A2A24]">
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={submitting || wordCount === 0}
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#285E42] disabled:opacity-50"
              >
                <PenTool className="h-4 w-4" />
                {submitting ? 'ფასდება...' : 'ნაშრომის შეფასება'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Score header */}
          <div className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#347653]">
                  შეფასება · ტექსტი {result.selectedOption}: {result.selectedTextTitle}
                </p>
                <h2 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
                  {result.taskTitle}
                </h2>
                <p className="mt-1 text-xs text-[#59685E]">
                  {result.wordCount} სიტყვა · {result.paragraphCount} აბზაცი
                </p>
              </div>
              <div className={`rounded-2xl px-6 py-4 text-center ${scoreTone(result.percentage).bg}`}>
                <div className={`text-3xl font-bold ${scoreTone(result.percentage).text}`}>
                  {result.score} / {result.maxScore}
                </div>
                <div className="text-xs font-semibold text-[#3C4E43] mt-0.5">
                  Prepex-ის ქულა ({result.percentage}%)
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-2xl border border-[#E6CE9A] bg-[#FBF6E8] px-4 py-3 text-xs leading-relaxed text-[#644D12]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{result.rubricNote}</span>
            </div>

            {/* Criteria bars */}
            <div className="grid gap-3 md:grid-cols-2">
              {result.criteria.map((c) => {
                const pct = c.maxScore > 0 ? Math.round((c.score / c.maxScore) * 100) : 0;
                return (
                  <div key={c.key} className="rounded-2xl border border-[#E2DDD0] bg-[#FAF8F1] p-4 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#1D3528]">{c.label}</span>
                      <span className="text-sm font-bold text-[#214C38] shrink-0">
                        {c.score} / {c.maxScore}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E1D6]">
                      <div
                        className={`h-full rounded-full ${scoreTone(pct).bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-[#4B5A50]">{c.feedback}</p>
                  </div>
                );
              })}
            </div>

            {!result.savedToProfile && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4E2D7] bg-[#F3F8F4] px-4 py-3 text-sm text-[#2A4234]">
                <span>ნაშრომის შედეგის შესანახად შედი ანგარიშში.</span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-full bg-[#347653] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#285E42]"
                >
                  შესვლა
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center gap-2 rounded-full border border-[#347653] bg-white px-5 py-2.5 text-sm font-semibold text-[#214C38] hover:bg-[#EDF5EF]"
              >
                <RotateCcw className="h-4 w-4" />
                ნაშრომის გაუმჯობესება
              </button>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#285E42]"
              >
                სხვა დავალებებზე გადასვლა
              </button>
            </div>
          </div>

          {/* Strengths / Weaknesses */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#C3DBC9] bg-[#F2F8F3] p-5 space-y-2">
              <h3 className="flex items-center gap-2 font-bold text-[#214C38]">
                <CheckCircle2 className="h-4 w-4" />
                ძლიერი მხარეები
              </h3>
              <ul className="space-y-1.5 text-sm text-[#253D2F]">
                {result.strengths.map((s, idx) => (
                  <li key={idx}>• {s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[#E8C5C2] bg-[#FCF5F4] p-5 space-y-2">
              <h3 className="flex items-center gap-2 font-bold text-[#7A2A24]">
                <AlertTriangle className="h-4 w-4" />
                გასაუმჯობესებელი მხარეები
              </h3>
              <ul className="space-y-1.5 text-sm text-[#572A27]">
                {result.weaknesses.length > 0 ? (
                  result.weaknesses.map((w, idx) => <li key={idx}>• {w}</li>)
                ) : (
                  <li>• არსებითი სუსტი მხარე არ გამოკვეთილა — გადაამოწმე სტილისტური დეტალები.</li>
                )}
              </ul>
            </div>
          </div>

          {result.issueFlags.length > 0 && (
            <div className="rounded-2xl border border-[#E6CE9A] bg-[#FBF6E8] p-5 space-y-2.5">
              <h3 className="font-bold text-[#6A5212]">კონკრეტული შენიშვნები ტექსტში</h3>
              <div className="space-y-2">
                {result.issueFlags.map((flag, idx) => (
                  <div key={idx} className="rounded-xl bg-white px-4 py-2.5 border border-[#EADBB6] text-sm">
                    <span className="font-semibold text-[#6A5212]">[{flag.category}] </span>
                    <span className="italic text-[#2B332E]">„{flag.excerpt}“</span>
                    <span className="text-[#4F564F]"> — {flag.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-5 space-y-2">
              <h3 className="font-bold text-[#1D3528]">ენობრივი შენიშვნები</h3>
              <ul className="space-y-1.5 text-sm text-[#3F4E44]">
                {result.languageNotes.map((n, idx) => (
                  <li key={idx}>• {n}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-[#C9DEC9] bg-[#F5F9F5] p-5 space-y-2">
              <h3 className="flex items-center gap-2 font-bold text-[#214C38]">
                <Sparkles className="h-4 w-4" />
                როგორ გააუმჯობესო ნაშრომი
              </h3>
              <ul className="space-y-1.5 text-sm text-[#2A3F32]">
                {result.recommendations.map((r, idx) => (
                  <li key={idx}>• {r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
