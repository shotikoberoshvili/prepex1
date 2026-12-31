import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FileEdit,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getGeorgianOptionLetter } from '../types/studyItems';

interface CompExerciseDetail {
  id: string;
  title: string;
  genre: string;
  authorName: string;
  description: string;
  mainText: string;
  questionCount: number;
  maxScore: number;
  questions: Array<{
    id: string;
    skillTag: string;
    prompt: string;
    options: string[];
  }>;
}

interface CompSubmitResponse {
  score: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  results: Array<{
    questionId: string;
    skillTag: string;
    prompt: string;
    options: string[];
    selectedIndex: number | null;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
    wrongExplanation: string;
    sourceExcerpt: string;
  }>;
}

export function CurriculumCompRunner({
  exerciseId,
  onBack,
  onActivityRecorded,
}: {
  exerciseId: string;
  onBack: () => void;
  onActivityRecorded: () => void;
}) {
  const [ex, setEx] = useState<CompExerciseDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<CompSubmitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers({});
    apiRequest<CompExerciseDetail>(`/api/curriculum/comprehension/exercises/${encodeURIComponent(exerciseId)}`)
      .then((data) => setEx(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'ტექსტის ჩატვირთვა ვერ მოხერხდა.'))
      .finally(() => setLoading(false));
  }, [exerciseId]);

  async function handleSubmit() {
    if (!ex) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<CompSubmitResponse>(
        `/api/curriculum/comprehension/exercises/${encodeURIComponent(ex.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ answers }),
        }
      );
      setResult(res);
      onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შემოწმება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 animate-prepex-in max-w-5xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
      >
        <ArrowLeft size={16} /> გააზრებაზე დაბრუნება
      </button>

      {loading && (
        <div className="rounded-3xl border border-[#E1E2D7] bg-white p-10 text-center text-sm text-[#6E7A70]">
          იტვირთება...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {ex && (
        <>
          <section className="rounded-3xl border border-[#E1E2D7] bg-white p-5 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E4F0E5] border border-[#C3DEC5] px-3 py-1 text-[11px] font-semibold text-[#214C38]">
                  <BookOpenCheck size={12} /> {ex.genre}
                </span>
                {ex.authorName && (
                  <span className="text-xs font-medium text-[#6E7A70]">{ex.authorName}</span>
                )}
              </div>
              <span className="text-xs font-semibold text-[#347653] tabular-nums">
                {ex.questionCount} კითხვა · {ex.maxScore} ქულა
              </span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
              {ex.title}
            </h1>
            {ex.description && <p className="text-sm text-[#5F6C62]">{ex.description}</p>}

            <div className="rounded-2xl border border-[#E6E2D5] bg-[#FFFDF8] p-5 sm:p-6 text-[15px] leading-[1.9] text-[#26372D] whitespace-pre-wrap break-words">
              {ex.mainText}
            </div>
          </section>

          {result && (
            <section className="rounded-3xl border border-[#C3DEC5] bg-[#EAF5EF] p-5 sm:p-7 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-[0.12em] text-[#2E5D40]">
                  შედეგი
                </div>
                <div className="font-editorial text-2xl font-bold text-[#1D4632] mt-0.5 tabular-nums">
                  {result.score} / {result.maxScore} ქულა ({result.percentage}%)
                </div>
                <div className="text-xs text-[#2E5D40] mt-1">
                  სწორი: {result.correctCount} · არასწორი/გამოტოვებული: {result.wrongCount}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#96C7A9] bg-white px-4 py-2 text-xs font-semibold text-[#214C38] hover:bg-[#F3FAF5]"
              >
                <RotateCcw size={13} /> თავიდან ცდა
              </button>
            </section>
          )}

          <section className="space-y-4">
            {ex.questions.map((q, idx) => {
              const resItem = result?.results.find((r) => r.questionId === q.id);
              return (
                <div
                  key={q.id}
                  className="rounded-3xl border border-[#E1E2D7] bg-white p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#347653] text-xs font-bold text-white tabular-nums">
                      {idx + 1}
                    </span>
                    {q.skillTag && (
                      <span className="rounded-full bg-[#F5F2E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#5E6A60]">
                        {q.skillTag}
                      </span>
                    )}
                    {resItem && (
                      <span
                        className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          resItem.isCorrect
                            ? 'bg-[#E4F0E5] text-[#1E563B]'
                            : 'bg-[#FCEFEE] text-[#992F2B]'
                        }`}
                      >
                        {resItem.isCorrect ? (
                          <>
                            <CheckCircle2 size={12} /> სწორია
                          </>
                        ) : (
                          <>
                            <XCircle size={12} /> არასწორია
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  <p className="text-[15px] font-semibold text-[#1D3528]">{q.prompt}</p>

                  <div className="space-y-2">
                    {q.options.map((opt, oi) => {
                      const selected = answers[q.id] === oi;
                      const isCorrectOpt = resItem?.correctIndex === oi;
                      const isWrongSelected = resItem && selected && !resItem.isCorrect;

                      let cls = 'border-[#E1E2D7] bg-[#FAFBF9] hover:bg-[#EEF4EF] text-[#2F3B31]';
                      if (resItem) {
                        if (isCorrectOpt) cls = 'border-[#5CA178] bg-[#EAF5EF] text-[#1D4632] font-semibold';
                        else if (isWrongSelected) cls = 'border-[#D98C87] bg-[#FCEFEE] text-[#8F2B27]';
                        else cls = 'border-[#ECEEE6] bg-[#FAFAFA] text-[#6E7A70]';
                      } else if (selected) {
                        cls = 'border-[#347653] bg-[#EAF4ED] text-[#1D4632] font-semibold ring-1 ring-[#347653]';
                      }

                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={Boolean(result)}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                          className={`w-full rounded-2xl border px-4 py-3 text-left text-sm transition flex items-start gap-2.5 ${cls}`}
                        >
                          <span className="font-bold shrink-0">{getGeorgianOptionLetter(oi)})</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {resItem && (resItem.explanation || resItem.wrongExplanation || resItem.sourceExcerpt) && (
                    <div className="rounded-2xl border border-[#DCE5DC] bg-[#F7FAF7] p-4 space-y-1.5 text-xs leading-relaxed text-[#2E4234]">
                      {resItem.wrongExplanation && (
                        <p className="text-[#8F2B27] font-medium">{resItem.wrongExplanation}</p>
                      )}
                      {resItem.explanation && <p>{resItem.explanation}</p>}
                      {resItem.sourceExcerpt && (
                        <p className="italic text-[#536459]">„{resItem.sourceExcerpt}“</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {!result && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-full bg-[#347653] px-8 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
              >
                {submitting ? 'მოწმდება...' : 'შემოწმება და შედეგის ნახვა'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface EditingExerciseDetail {
  id: string;
  title: string;
  categoryFocus: string;
  difficulty: string;
  instruction: string;
  originalText: string;
  errorCount: number;
  maxScore: number;
}

interface EditingExerciseEval {
  id: string;
  category: string;
  subtype: string;
  incorrectFragment: string;
  correctFragment: string;
  points: number;
  explanation: string;
  status: 'fixed' | 'missed' | 'wrong_fix';
}

interface EditingExerciseSubmitResponse {
  score: number;
  maxScore: number;
  percentage: number;
  rawEarned: number;
  totalPenalty: number;
  totalErrors?: number;
  fixedCount?: number;
  wrongCount?: number;
  missedCount?: number;
  integrityOk: boolean;
  integrityNote: string;
  fixedErrors: EditingExerciseEval[];
  missedErrors: EditingExerciseEval[];
  wrongFixes: EditingExerciseEval[];
  unnecessaryEditItems?: Array<{ fragment: string; reason: string; penalty: number }>;
  correctedText: string;
  studentText: string;
  schemeNote: string;
}

export function CurriculumEditingRunner({
  exerciseId,
  onBack,
  onActivityRecorded,
}: {
  exerciseId: string;
  onBack: () => void;
  onActivityRecorded: () => void;
}) {
  const [ex, setEx] = useState<EditingExerciseDetail | null>(null);
  const [studentText, setStudentText] = useState('');
  const [result, setResult] = useState<EditingExerciseSubmitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setResult(null);
    apiRequest<EditingExerciseDetail>(`/api/curriculum/editing/exercises/${encodeURIComponent(exerciseId)}`)
      .then((data) => {
        setEx(data);
        setStudentText(data.originalText || '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'სავარჯიშოს ჩატვირთვა ვერ მოხერხდა.'))
      .finally(() => setLoading(false));
  }, [exerciseId]);

  async function handleSubmit() {
    if (!ex) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<EditingExerciseSubmitResponse>(
        `/api/curriculum/editing/exercises/${encodeURIComponent(ex.id)}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ editedText: studentText }),
        }
      );
      setResult(res);
      onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შემოწმება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  const allEvalItems = result
    ? [...result.fixedErrors, ...result.wrongFixes, ...result.missedErrors]
    : [];
  const totalErrors =
    result?.totalErrors ??
    (result
      ? result.fixedErrors.length + result.wrongFixes.length + result.missedErrors.length
      : 0);
  const fixedCount = result?.fixedCount ?? result?.fixedErrors.length ?? 0;
  const wrongCount =
    result?.wrongCount ??
    (result
      ? result.wrongFixes.length + (result.unnecessaryEditItems?.length ?? 0)
      : 0);
  const missedCount = result?.missedCount ?? result?.missedErrors.length ?? 0;

  return (
    <div className="space-y-6 animate-prepex-in max-w-5xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
      >
        <ArrowLeft size={16} /> რედაქტირებაზე დაბრუნება
      </button>

      {loading && (
        <div className="rounded-3xl border border-[#E1E2D7] bg-white p-10 text-center text-sm text-[#6E7A70]">
          იტვირთება...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {ex && (
        <>
          <section className="rounded-3xl border border-[#E1E2D7] bg-white p-5 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9F1E1] border border-[#E6D1A8] px-3 py-1 text-[11px] font-semibold text-[#8A5A16]">
                  <FileEdit size={12} /> რედაქტირება · {ex.maxScore} ქ.
                </span>
                {ex.categoryFocus && (
                  <span className="text-xs font-medium text-[#6E7A70]">{ex.categoryFocus}</span>
                )}
              </div>
              <span className="text-xs text-[#6E7A70] tabular-nums">
                შეცდომები: <strong className="text-[#8A5A16]">{ex.errorCount}</strong>
              </span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
              {ex.title}
            </h1>

            {ex.instruction && (
              <div className="rounded-2xl border border-[#E6D1A8] bg-[#FBF6EA] p-4 text-sm leading-relaxed text-[#5C441B]">
                {ex.instruction}
              </div>
            )}

            <div className="rounded-2xl border border-[#DDEBDD] bg-[#F4F8F4] px-4 py-3 text-xs leading-relaxed text-[#2F4A38]">
              <strong>შეფასების წესი:</strong> მოწმდება <strong>მთლიანი ტექსტი</strong>. სწორი შესწორება: <strong>+1 ქ.</strong> ·
              არასწორი ან ზედმეტი შესწორება: <strong>−1 ქ.</strong> · გამორჩენილი: <strong>0 ქ.</strong> (დამატებითი მინუსის გარეშე).
              ერთი შეცდომა ფასდება ერთხელ.
            </div>

            <div className="rounded-2xl border border-[#E6E2D5] bg-[#FAF8F1] p-4 sm:p-5 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6E7A70]">
                საწყისი ტექსტი (მხოლოდ სანახავად)
              </div>
              <p className="text-[14.5px] leading-[1.8] text-[#3B483E] whitespace-pre-wrap break-words">
                {ex.originalText}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <h2 className="font-editorial text-xl font-semibold text-[#214C38]">
                გასარედაქტირებელი სრული ტექსტი
              </h2>
              <button
                type="button"
                onClick={() => setStudentText(ex.originalText)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E2D7] px-3.5 py-1.5 text-xs font-medium text-[#5F6C62] hover:bg-[#F7F5EC]"
              >
                <RotateCcw size={13} /> საწყისი ტექსტის დაბრუნება
              </button>
            </div>

            <textarea
              rows={9}
              value={studentText}
              onChange={(e) => setStudentText(e.target.value)}
              className="w-full rounded-2xl border border-[#D8CEB6] bg-[#FFFDF8] p-4 sm:p-5 text-[15px] leading-[1.85] text-[#26372D] outline-none focus:border-[#8A5A16]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
              >
                {submitting ? 'მოწმდება...' : result ? 'ხელახლა შემოწმება' : 'შემოწმება და შედეგის ნახვა'}
              </button>
              {result && (
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setStudentText(ex.originalText);
                  }}
                  className="text-xs font-semibold text-[#6E7A70] hover:underline"
                >
                  თავიდან დაწყება
                </button>
              )}
            </div>
          </section>

          {result && (
            <div className="space-y-6 animate-prepex-in">
              <section className="rounded-3xl border border-[#C3DEC5] bg-white p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#347653]">
                      რედაქტირების შედეგი
                    </div>
                    <h3 className="font-editorial text-2xl font-bold text-[#214C38] mt-0.5">
                      {ex.title}
                    </h3>
                  </div>
                  <div className="rounded-2xl bg-[#EAF5EF] border border-[#B9DEC8] px-5 py-3 text-center tabular-nums">
                    <div className="text-3xl font-bold text-[#1D4632]">
                      {result.score} / {result.maxScore}
                    </div>
                    <div className="text-xs font-semibold text-[#2E5D40]">
                      მიღებული ქულა ({result.percentage}%)
                    </div>
                  </div>
                </div>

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

                <p className="text-xs text-[#546458]">{result.schemeNote}</p>
              </section>

              <section className="grid gap-5 md:grid-cols-2">
                <div className="rounded-3xl border border-[#E1E2D7] bg-[#FBF8F0] p-4 sm:p-6 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6E7A70]">
                    შენი რედაქტირებული ვარიანტი
                  </h3>
                  <p className="text-[15px] leading-[1.8] text-[#26372D] whitespace-pre-wrap break-words">
                    {result.studentText || 'ტექსტი ცარიელია.'}
                  </p>
                </div>
                <div className="rounded-3xl border border-[#B9DEC8] bg-[#EAF5EF] p-4 sm:p-6 space-y-2.5">
                  <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#1F563D]">
                    <CheckCircle2 size={14} /> სწორი, გასწორებული ტექსტი
                  </h3>
                  <p className="text-[15px] leading-[1.8] text-[#1D3E2D] whitespace-pre-wrap break-words">
                    {result.correctedText}
                  </p>
                </div>
              </section>

              {allEvalItems.length > 0 && (
                <section className="rounded-3xl border border-[#E1E2D7] bg-white p-5 sm:p-8 space-y-4">
                  <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                    სწორი ვარიანტები და განმარტებები ({allEvalItems.length})
                  </h3>
                  <div className="space-y-3">
                    {allEvalItems.map((it, idx) => {
                      const badge =
                        it.status === 'fixed'
                          ? { label: 'სწორად შესწორებულია (+1)', cls: 'bg-[#E4F0E5] text-[#1E563B]' }
                          : it.status === 'wrong_fix'
                            ? { label: 'არასწორი შესწორება (−1)', cls: 'bg-[#FBF0D4] text-[#7A5410]' }
                            : { label: 'გამორჩენილია (0)', cls: 'bg-[#FCEFEE] text-[#992F2B]' };
                      return (
                        <div
                          key={it.id}
                          className="rounded-2xl border border-[#ECEEE6] bg-[#FAFBF9] p-4 sm:p-5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#8A5A16] text-xs font-bold text-white tabular-nums">
                              {idx + 1}
                            </span>
                            {it.subtype && (
                              <span className="rounded-full bg-[#F9F1E1] px-2.5 py-0.5 text-[11px] font-semibold text-[#8A5A16]">
                                {it.subtype}
                              </span>
                            )}
                            <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-baseline gap-2 text-sm">
                            <span className="rounded-lg bg-[#FCEFEE] px-2.5 py-1 text-[#992F2B] line-through">
                              {it.incorrectFragment}
                            </span>
                            <ArrowRight size={14} className="text-[#778278] self-center" />
                            <span className="rounded-lg bg-[#EAF5EF] px-2.5 py-1 font-semibold text-[#1F563D]">
                              {it.correctFragment}
                            </span>
                          </div>
                          {it.explanation && (
                            <p className="text-sm leading-relaxed text-[#38463B]">{it.explanation}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {result.unnecessaryEditItems && result.unnecessaryEditItems.length > 0 && (
                <section className="rounded-3xl border border-[#E5DFCF] bg-[#FAF7EE] p-5 space-y-2">
                  <h3 className="text-sm font-bold text-[#4D4738]">
                    ზედმეტი ცვლილებები ({result.unnecessaryEditItems.length} · −1 ქ.)
                  </h3>
                  <div className="space-y-1 text-xs text-[#575243]">
                    {result.unnecessaryEditItems.map((u, ui) => (
                      <div key={ui}>
                        „{u.fragment}“ — {u.reason}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
