import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  FileText,
  HelpCircle,
  PenTool,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatDuration } from '../lib/api';
import { QUESTION_TYPE_LABELS } from '../types/prepex';
import { getGeorgianOptionLetter } from '../types/studyItems';
import type { StudyItemDetail } from '../types/studyItems';
import type { AuthUser, ExamAttemptResult, ExamDetail, ExamSummary } from '../types/prepex';
import { ExamSimulationRunner } from './ExamSimulationRunner';
import {
  ComprehensionExerciseRunner,
  EditingExerciseRunner,
  EssayTaskRunner,
} from './CurriculumExercises';
import { ComprehensionStudentView, EditingStudentView } from './StudyItemViews';
import { EXAM_2027_META, TRACK_LABELS, TRACK_MAX_POINTS } from '../types/curriculum';
import type {
  CompExerciseDetail,
  CurriculumTrack,
  EditingExerciseDetail,
  EssayTaskDetail,
} from '../types/curriculum';
import { SectionSceneBanner } from './PrepexScenes';

interface FocusedTaskItem {
  id: string;
  source: 'curriculum' | 'study_item';
  title: string;
  subtitle: string;
  description?: string;
  difficulty?: string;
  taskKind?: string;
  hasChoice?: boolean;
  coverUrl?: string | null;
  elementCount?: number;
  maxScore: number;
  bestScore?: number | null;
  attemptsCount?: number;
  pendingCount?: number;
}

interface FocusedTasksPayload {
  editing: FocusedTaskItem[];
  comprehension: FocusedTaskItem[];
  essay: FocusedTaskItem[];
  libraryEditing: FocusedTaskItem[];
  libraryComprehension: FocusedTaskItem[];
}

interface ExamViewProps {
  user: AuthUser | null;
  initialMode?: 'full' | 'focused' | 'legacy';
  initialTrack?: CurriculumTrack;
  onActivityRecorded: () => void;
  onOpenAuth: () => void;
  onNavigate?: (route: 'library', opts?: { libraryTab?: 'theory' }) => void;
}

export function ExamView({
  user,
  initialMode = 'full',
  initialTrack = 'editing',
  onActivityRecorded,
  onOpenAuth,
  onNavigate,
}: ExamViewProps) {
  const [examMode, setExamMode] = useState<'full' | 'focused' | 'legacy'>(initialMode);
  const [focusedTrack, setFocusedTrack] = useState<CurriculumTrack>(initialTrack);
  const [focusedTasks, setFocusedTasks] = useState<FocusedTasksPayload | null>(null);
  const [loadingFocused, setLoadingFocused] = useState(false);

  const [activeEditDetail, setActiveEditDetail] = useState<EditingExerciseDetail | null>(null);
  const [activeCompDetail, setActiveCompDetail] = useState<CompExerciseDetail | null>(null);
  const [activeEssayDetail, setActiveEssayDetail] = useState<EssayTaskDetail | null>(null);
  const [activeStudyItem, setActiveStudyItem] = useState<StudyItemDetail | null>(null);

  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setExamMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setFocusedTrack(initialTrack);
  }, [initialTrack]);

  const loadFocusedTasks = useCallback(async () => {
    setLoadingFocused(true);
    try {
      const data = await apiRequest<FocusedTasksPayload>('/api/simulations/focused-tasks');
      setFocusedTasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სავარჯიშოების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoadingFocused(false);
    }
  }, []);

  useEffect(() => {
    if (examMode === 'focused') {
      void loadFocusedTasks();
    }
  }, [examMode, loadFocusedTasks, user?.id]);

  async function openFocusedTask(item: FocusedTaskItem, track: CurriculumTrack) {
    setError(null);
    setLoadingFocused(true);
    try {
      if (item.source === 'study_item') {
        const res = await apiRequest<{ item: StudyItemDetail }>(
          `/api/study-items/${encodeURIComponent(item.id)}`
        );
        setActiveStudyItem(res.item);
      } else if (track === 'editing') {
        const detail = await apiRequest<EditingExerciseDetail>(
          `/api/curriculum/editing/exercises/${encodeURIComponent(item.id)}`
        );
        setActiveEditDetail(detail);
      } else if (track === 'comprehension') {
        const detail = await apiRequest<CompExerciseDetail>(
          `/api/curriculum/comprehension/exercises/${encodeURIComponent(item.id)}`
        );
        setActiveCompDetail(detail);
      } else {
        const detail = await apiRequest<EssayTaskDetail>(
          `/api/curriculum/essay/tasks/${encodeURIComponent(item.id)}`
        );
        setActiveEssayDetail(detail);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'დავალების გახსნა ვერ მოხერხდა.');
    } finally {
      setLoadingFocused(false);
    }
  }

  const [activeExam, setActiveExam] = useState<ExamDetail | null>(null);
  const [started, setStarted] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { selectedOptionIds: string[]; openText: string }>>({});
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<(ExamAttemptResult & { savedToProfile?: boolean }) | null>(null);
  const [reviewMode, setReviewMode] = useState(false);

  async function loadExams() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ exams: ExamSummary[] }>('/api/exams');
      setExams(res.exams);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'გამოცდების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadExams();
  }, []);

  // Timer tick while exam is running
  useEffect(() => {
    if (!activeExam || !started || result) return;
    const id = window.setInterval(() => {
      setSecondsElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeExam, started, result]);

  // Auto-submit if time limit expires
  useEffect(() => {
    if (!activeExam || !started || result || activeExam.timeLimitMinutes <= 0) return;
    const limitSec = activeExam.timeLimitMinutes * 60;
    if (secondsElapsed >= limitSec && !submitting) {
      handleSubmit();
    }
  }, [secondsElapsed, activeExam, started, result, submitting]);

  async function selectExam(examId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ exam: ExamDetail }>(`/api/exams/${examId}`);
      setActiveExam(res.exam);
      setStarted(false);
      setCurrentIdx(0);
      setAnswers({});
      setSecondsElapsed(0);
      setResult(null);
      setReviewMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'გამოცდის ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  function toggleOption(questionId: string, optionId: string, isMultiple: boolean) {
    setAnswers((prev) => {
      const cur = prev[questionId] || { selectedOptionIds: [], openText: '' };
      if (!isMultiple) {
        return { ...prev, [questionId]: { ...cur, selectedOptionIds: [optionId] } };
      }
      const exists = cur.selectedOptionIds.includes(optionId);
      const next = exists
        ? cur.selectedOptionIds.filter((x) => x !== optionId)
        : [...cur.selectedOptionIds, optionId];
      return { ...prev, [questionId]: { ...cur, selectedOptionIds: next } };
    });
  }

  function setOpenText(questionId: string, text: string) {
    setAnswers((prev) => {
      const cur = prev[questionId] || { selectedOptionIds: [], openText: '' };
      return { ...prev, [questionId]: { ...cur, openText: text } };
    });
  }

  async function handleSubmit() {
    if (!activeExam || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ result: ExamAttemptResult & { savedToProfile?: boolean } }>(
        `/api/exams/${activeExam.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers,
            timeSpentSec: secondsElapsed,
          }),
        }
      );
      setResult(res.result);
      setReviewMode(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (user) onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შედეგების დათვლა ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  // Active focused practice runners
  if (activeEditDetail) {
    return (
      <EditingExerciseRunner
        exercise={activeEditDetail}
        onBack={() => setActiveEditDetail(null)}
        onCompleted={() => {
          void loadFocusedTasks();
          onActivityRecorded();
        }}
        onOpenAuth={onOpenAuth}
      />
    );
  }
  if (activeCompDetail) {
    return (
      <ComprehensionExerciseRunner
        exercise={activeCompDetail}
        onBack={() => setActiveCompDetail(null)}
        onCompleted={() => {
          void loadFocusedTasks();
          onActivityRecorded();
        }}
        onOpenAuth={onOpenAuth}
      />
    );
  }
  if (activeEssayDetail) {
    return (
      <EssayTaskRunner
        task={activeEssayDetail}
        onBack={() => setActiveEssayDetail(null)}
        onCompleted={() => {
          void loadFocusedTasks();
          onActivityRecorded();
        }}
        onOpenAuth={onOpenAuth}
      />
    );
  }
  if (activeStudyItem) {
    if (activeStudyItem.itemType === 'editing') {
      return (
        <EditingStudentView
          item={activeStudyItem}
          onBack={() => setActiveStudyItem(null)}
          onActivityRecorded={() => {
            void loadFocusedTasks();
            onActivityRecorded();
          }}
        />
      );
    }
    return (
      <ComprehensionStudentView
        item={activeStudyItem}
        onBack={() => setActiveStudyItem(null)}
        onActivityRecorded={() => {
          void loadFocusedTasks();
          onActivityRecorded();
        }}
      />
    );
  }

  // =========================================================================
  // RESULTS & EXPLANATIONS SCREEN
  // =========================================================================
  if (result) {
    return (
      <div className="space-y-6 animate-prepex-in">
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setActiveExam(null);
            loadExams();
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
        >
          <ArrowLeft size={16} /> ყველა გამოცდა
        </button>

        <section className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="text-xs font-medium text-[#347653] mb-1">სიმულაციის შედეგი</div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
                {result.examTitle}
              </h1>
              <p className="text-xs text-[#778278] mt-2 max-w-xl leading-relaxed">
                {result.disclaimer}
              </p>
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="mt-3 text-xs font-medium text-[#347653] underline underline-offset-2"
                >
                  შედი ანგარიშში, რომ მომავალი შედეგები პროფილში შეინახოს
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-[#F7F5EC] border border-[#DCE4D9] px-7 py-5 text-center shrink-0 tabular-nums">
              <div className="text-4xl font-bold text-[#214C38]">{result.percentage}%</div>
              <div className="text-sm font-medium text-[#347653] mt-1">
                {result.score} / {result.maxScore} ქულა
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-[#ECEEE6] tabular-nums">
            <div>
              <div className="text-xs text-[#6E7A70]">სწორი პასუხი</div>
              <div className="text-xl font-bold text-[#266349] mt-0.5">{result.correctCount}</div>
            </div>
            <div>
              <div className="text-xs text-[#6E7A70]">არასწორი პასუხი</div>
              <div className="text-xl font-bold text-[#B03A36] mt-0.5">{result.incorrectCount}</div>
            </div>
            <div>
              <div className="text-xs text-[#6E7A70]">თვითშემოწმებაზე</div>
              <div className="text-xl font-bold text-[#B87318] mt-0.5">{result.pendingCount}</div>
            </div>
            <div>
              <div className="text-xs text-[#6E7A70]">დახარჯული დრო</div>
              <div className="text-xl font-bold text-[#214C38] mt-0.5">
                {formatDuration(result.timeSpentSec)}
              </div>
            </div>
          </div>
        </section>

        {/* Per-Question Detailed Explanations */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-base sm:text-lg text-[#214C38]">პასუხების განხილვა და განმარტებები</h2>
            <button
              type="button"
              onClick={() => activeExam && selectExam(activeExam.id)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:underline underline-offset-2"
            >
              <RotateCcw size={15} /> თავიდან გავლა
            </button>
          </div>

          {result.answers?.map((ans, idx) => {
            const isOk = ans.isCorrect === true;
            const isPending = ans.isCorrect === null;
            return (
              <div
                key={ans.questionId}
                className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="text-xs text-[#6E7A70] tabular-nums">
                    დავალება {idx + 1} · {QUESTION_TYPE_LABELS[ans.type]} · {ans.earnedPoints} /{' '}
                    {ans.points} ქულა
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      isOk ? 'text-[#266349]' : isPending ? 'text-[#B87318]' : 'text-[#B03A36]'
                    }`}
                  >
                    {isOk ? (
                      <>
                        <CheckCircle2 size={15} /> სწორია
                      </>
                    ) : isPending ? (
                      <>
                        <HelpCircle size={15} /> შეადარე ნიმუშს
                      </>
                    ) : (
                      <>
                        <XCircle size={15} /> არასწორია
                      </>
                    )}
                  </div>
                </div>

                {ans.passage && (
                  <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-4 text-sm text-[#2F3B31] leading-relaxed font-editorial">
                    {ans.passage}
                  </div>
                )}

                <h3 className="font-semibold text-[#214C38] text-base leading-snug">{ans.prompt}</h3>

                {ans.type === 'open_ended' ? (
                  <div className="space-y-3 text-sm">
                    <div className="rounded-xl bg-[#F8FAF8] border border-[#E1E2D7] p-4">
                      <div className="text-xs font-medium text-[#6E7A70] mb-1">შენი პასუხი</div>
                      <p className="text-[#214C38] whitespace-pre-wrap">
                        {ans.openText || '— პასუხი არ არის ჩაწერილი'}
                      </p>
                    </div>
                    {ans.sampleAnswer && (
                      <div className="rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] p-4">
                        <div className="text-xs font-medium text-[#20543E] mb-1">ნიმუშ-პასუხი</div>
                        <p className="text-[#18382A]">{ans.sampleAnswer}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {ans.options.map((opt, oi) => {
                      const picked = ans.selectedOptionIds.includes(opt.id);
                      const correct = Boolean(opt.isCorrect);
                      let cls = 'border-[#E1E2D7] bg-white text-[#2F3B31]';
                      if (correct) cls = 'border-[#9AD0B3] bg-[#EAF5EF] text-[#1C4A36] font-medium';
                      else if (picked && !correct) cls = 'border-[#EABAB8] bg-[#FCEFEE] text-[#8F2B27]';

                      return (
                        <div
                          key={opt.id}
                          className={`rounded-xl border px-3.5 py-2.5 text-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 ${cls}`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-bold">
                              {getGeorgianOptionLetter(oi)}
                            </span>
                            <span className="min-w-0 break-words leading-relaxed">{opt.label}</span>
                          </div>
                          <span className="text-xs whitespace-nowrap shrink-0">
                            {correct && picked
                              ? 'სწორი · არჩეული'
                              : correct
                              ? 'სწორი პასუხი'
                              : picked
                              ? 'შენი პასუხი'
                              : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {ans.explanation && (
                  <div className="rounded-xl bg-[#F7F5EC] border border-[#DCE4D9] p-4 text-sm text-[#28332A] leading-relaxed">
                    <div className="text-xs font-semibold text-[#347653] mb-1">განმარტება</div>
                    {ans.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // =========================================================================
  // PRE-EXAM INSTRUCTIONS SCREEN
  // =========================================================================
  if (activeExam && !started) {
    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-prepex-in">
        <button
          type="button"
          onClick={() => setActiveExam(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
        >
          <ArrowLeft size={16} /> ყველა გამოცდა
        </button>

        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 sm:p-8 space-y-5">
          <div className="text-xs font-medium text-[#347653] tabular-nums">
            {activeExam.questionCount} დავალება · {activeExam.totalPoints} ქულა
            {activeExam.timeLimitMinutes > 0 ? ` · ${activeExam.timeLimitMinutes} წუთი` : ' · დროის ლიმიტის გარეშე'}
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
            {activeExam.title}
          </h1>
          <p className="text-[15px] text-[#4A574D] leading-relaxed">
            {activeExam.instructions || activeExam.description}
          </p>

          <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-4 text-xs text-[#5F6C62] leading-relaxed">
            გაითვალისწინე: PREPEX-ის შეფასება სიმულაციურია და არ წარმოადგენს ოფიციალურ ეროვნული გამოცდის ქულას.
          </div>

          <button
            type="button"
            disabled={activeExam.questionCount === 0}
            onClick={() => {
              setStarted(true);
              setSecondsElapsed(0);
            }}
            className="w-full py-3 px-6 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            {activeExam.questionCount === 0 ? 'დავალებები ჯერ არ არის დამატებული' : 'გამოცდის დაწყება'}
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE EXAM SESSION
  // =========================================================================
  if (activeExam && started) {
    const q = activeExam.questions[currentIdx];
    const limitSec = activeExam.timeLimitMinutes > 0 ? activeExam.timeLimitMinutes * 60 : 0;
    const remainingSec = limitSec > 0 ? Math.max(0, limitSec - secondsElapsed) : 0;
    const answeredCount = activeExam.questions.filter((item) => {
      const a = answers[item.id];
      return a && (a.selectedOptionIds.length > 0 || a.openText.trim().length > 0);
    }).length;

    const currentAnswer = (q && answers[q.id]) || { selectedOptionIds: [], openText: '' };

    return (
      <div className="space-y-5 animate-prepex-in">
        {/* Session Header Bar */}
        <div className="rounded-2xl bg-white border border-[#E1E2D7] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-semibold text-[#214C38] truncate">{activeExam.title}</h1>
            <div className="text-xs text-[#6E7A70] tabular-nums mt-0.5">
              დავალება {currentIdx + 1} / {activeExam.questions.length} · პასუხი გაცემულია:{' '}
              {answeredCount}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {limitSec > 0 && (
              <div
                className={`inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums ${
                  remainingSec < 120 ? 'text-[#B03A36]' : 'text-[#214C38]'
                }`}
              >
                <Clock size={16} />
                {formatDuration(remainingSec)}
              </div>
            )}
            <button
              type="button"
              onClick={() => setReviewMode((r) => !r)}
              className="px-3.5 py-2 rounded-xl bg-[#EEF4EC] hover:bg-[#DDEBDD] text-xs font-medium text-[#214C38] whitespace-nowrap"
            >
              {reviewMode ? 'კითხვაზე დაბრუნება' : 'პასუხების შემოწმება'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
            {error}
          </div>
        )}

        {reviewMode ? (
          <div className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-5">
            <h2 className="font-semibold text-lg text-[#214C38]">პასუხების გადამოწმება დასრულებამდე</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {activeExam.questions.map((item, idx) => {
                const a = answers[item.id];
                const isDone = Boolean(a && (a.selectedOptionIds.length > 0 || a.openText.trim().length > 0));
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setReviewMode(false);
                    }}
                    className={`rounded-xl border px-3 py-3 text-center text-xs font-medium tabular-nums transition-colors ${
                      isDone
                        ? 'bg-[#EAF5EF] border-[#9AD0B3] text-[#1C4A36]'
                        : 'bg-[#F8FAF8] border-[#E1E2D7] text-[#5F6C62]'
                    }`}
                  >
                    №{idx + 1} · {isDone ? 'შევსებული' : 'ცარიელი'}
                  </button>
                );
              })}
            </div>
            <div className="pt-4 border-t border-[#ECEEE6] flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-[#6E7A70] tabular-nums">
                შევსებულია {answeredCount} / {activeExam.questions.length} დავალება
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium transition-colors"
              >
                {submitting ? 'ითვლება...' : 'გამოცდის დასრულება'}
              </button>
            </div>
          </div>
        ) : (
          q && (
            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E7A70] tabular-nums">
                <span>
                  {QUESTION_TYPE_LABELS[q.type]} · {q.points} ქულა
                </span>
                <span>დავალება {currentIdx + 1}</span>
              </div>

              {q.passage && (
                <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-5 text-[15px] text-[#28332A] leading-[1.75] font-editorial">
                  {q.passage}
                </div>
              )}

              <h2 className="text-lg sm:text-xl font-semibold text-[#214C38] leading-snug">
                {q.prompt}
              </h2>

              {q.type === 'open_ended' ? (
                <textarea
                  rows={5}
                  value={currentAnswer.openText}
                  onChange={(e) => setOpenText(q.id, e.target.value)}
                  placeholder="ჩაწერე შენი პასუხი აქ..."
                  className="w-full p-4 rounded-xl border border-[#E1E2D7] focus:border-[#347653] outline-none text-[15px] leading-relaxed"
                />
              ) : (
                <div className="space-y-2.5">
                  {q.type === 'multiple_choice' && (
                    <p className="text-xs text-[#6E7A70] mb-1">შეგიძლია რამდენიმე პასუხის მონიშვნა.</p>
                  )}
                  {q.options.map((opt, oi) => {
                    const checked = currentAnswer.selectedOptionIds.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(q.id, opt.id, q.type === 'multiple_choice')}
                        className={`w-full text-left rounded-xl border px-4 py-3.5 text-[15px] transition-colors flex items-center gap-3 ${
                          checked
                            ? 'border-[#347653] bg-[#F2F6F2] text-[#214C38] font-medium'
                            : 'border-[#E1E2D7] bg-white text-[#2F3B31] hover:border-[#A5BAA8]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 shrink-0 border flex items-center justify-center text-xs font-bold ${
                            q.type === 'multiple_choice' ? 'rounded-md' : 'rounded-full'
                          } ${
                            checked
                              ? 'border-[#347653] bg-[#347653] text-white'
                              : 'border-[#B8C4BA] bg-white text-[#214C38]'
                          }`}
                        >
                          {getGeorgianOptionLetter(oi)}
                        </span>
                        <span className="leading-snug">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Question Number Strip */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {activeExam.questions.map((item, idx) => {
                  const a = answers[item.id];
                  const done = Boolean(a && (a.selectedOptionIds.length > 0 || a.openText.trim().length > 0));
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-9 h-9 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                        idx === currentIdx
                          ? 'bg-[#347653] text-white'
                          : done
                          ? 'bg-[#DDEBDD] text-[#214C38]'
                          : 'bg-[#F7F5EC] text-[#6E7A70] hover:bg-[#DDEBDD]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Navigation Footer */}
              <div className="pt-5 border-t border-[#ECEEE6] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2.5 rounded-xl border border-[#E1E2D7] bg-white text-sm font-medium text-[#2F3B31] hover:bg-[#F7F5EC] inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <ArrowLeft size={15} /> წინა
                </button>

                {currentIdx < activeExam.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(activeExam.questions.length - 1, i + 1))}
                    className="px-5 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center gap-1.5"
                  >
                    შემდეგი <ArrowRight size={15} />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmit}
                    className="px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium"
                  >
                    {submitting ? 'ითვლება...' : 'გამოცდის დასრულება'}
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </div>
    );
  }

  // =========================================================================
  // EXAMS LIST (3-PART FULL SIMULATIONS + OPTIONAL STANDALONE TESTS)
  // =========================================================================
  return (
    <div className="space-y-6 animate-prepex-in">
      <SectionSceneBanner
        kicker="2027 · ეროვნული გამოცდის ფორმატი · 60 ქულა"
        title="სიმულაცია და პრაქტიკა"
        description="ერთიანი პრაქტიკული სივრცე: გაიარე სრული 3-ნაწილიანი გამოცდა (16+12+32 = 60 ქ., 3 სთ 30 წთ) ან ივარჯიშე ცალკეულ მიმართულებაში."
        theme="exam"
      >
        <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-xl bg-[#0B1F16]/85 border border-[#DDEBDD]/20 p-1 gap-1">
          <button
            type="button"
            onClick={() => setExamMode('full')}
            className={`flex-1 sm:flex-none px-3 py-2 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition-colors ${
              examMode === 'full'
                ? 'bg-[#347653] text-white'
                : 'text-[#DDEBDD]/80 hover:text-white'
            }`}
          >
            სრული სიმულაცია (60 ქ.)
          </button>
          <button
            type="button"
            onClick={() => setExamMode('focused')}
            className={`flex-1 sm:flex-none px-3 py-2 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition-colors ${
              examMode === 'focused'
                ? 'bg-[#347653] text-white'
                : 'text-[#DDEBDD]/80 hover:text-white'
            }`}
          >
            მიმართულების ვარჯიში
          </button>
          <button
            type="button"
            onClick={() => setExamMode('legacy')}
            className={`flex-1 sm:flex-none px-3 py-2 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition-colors ${
              examMode === 'legacy'
                ? 'bg-[#347653] text-white'
                : 'text-[#DDEBDD]/80 hover:text-white'
            }`}
          >
            მოკლე ტესტები ({exams.length})
          </button>
        </div>
      </SectionSceneBanner>

      {examMode === 'full' && (
        <section className="rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold text-[#1D3528]">
              2027 წლის გამოცდის სტრუქტურა — სულ {EXAM_2027_META.totalPoints} ქულა
            </h2>
            <span className="rounded-full bg-[#DCECE0] px-3.5 py-1 text-xs font-bold text-[#214C38]">
              ხანგრძლივობა: {EXAM_2027_META.durationLabel}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#DCE5DC] bg-[#F4F8F4] p-4">
              <div className="text-xs font-bold text-[#347653]">I ნაწილი</div>
              <div className="mt-1 font-semibold text-[#1D3528]">ტექსტის რედაქტირება</div>
              <div className="mt-1 text-2xl font-bold text-[#214C38]">{EXAM_2027_META.editingPoints} ქ.</div>
              <div className="mt-1 text-[11px] text-[#4E6155]">8 გრამ. · 2 სტილ. · 6 პუნქტ. · შეცდომაზე −1</div>
            </div>
            <div className="rounded-2xl border border-[#DCE5DC] bg-[#F4F8F4] p-4">
              <div className="text-xs font-bold text-[#347653]">II ნაწილი</div>
              <div className="mt-1 font-semibold text-[#1D3528]">წაკითხულის გააზრება</div>
              <div className="mt-1 text-2xl font-bold text-[#214C38]">{EXAM_2027_META.comprehensionPoints} ქ.</div>
              <div className="mt-1 text-[11px] text-[#4E6155]">12 კითხვა · მინუს ქულების გარეშე</div>
            </div>
            <div className="rounded-2xl border border-[#DCE5DC] bg-[#F4F8F4] p-4">
              <div className="text-xs font-bold text-[#347653]">III ნაწილი</div>
              <div className="mt-1 font-semibold text-[#1D3528]">წერითი დავალება (თემა)</div>
              <div className="mt-1 text-2xl font-bold text-[#214C38]">{EXAM_2027_META.essayPoints} ქ.</div>
              <div className="mt-1 text-[11px] text-[#4E6155]">ადმინისტრატორის შეფასება</div>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#5F5A4B]">
            თემა არ იღებს ავტომატურ გამოგონილ ქულას — ჩაბარების შემდეგ იგზავნება ადმინისტრატორთან შესაფასებლად და შეფასებამდე არ ითვლება 0 ქულად.
          </p>
        </section>
      )}

      {examMode === 'full' ? (
        <ExamSimulationRunner
          user={user}
          onActivityRecorded={onActivityRecorded}
          onOpenAuth={onOpenAuth}
        />
      ) : examMode === 'focused' ? (
        <section className="space-y-6 animate-prepex-in">
          <div className="rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'editing', label: 'რედაქტირება (16 ქ.)', icon: FileEdit },
                { id: 'comprehension', label: 'ტექსტის გააზრება (12 ქ.)', icon: FileText },
                { id: 'essay', label: 'თემის წერა (32 ქ.)', icon: PenTool },
              ] as const).map((t) => {
                const Icon = t.icon;
                const active = focusedTrack === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFocusedTrack(t.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      active
                        ? 'bg-[#347653] text-white shadow-xs'
                        : 'bg-[#F4F2EA] text-[#35463C] hover:bg-[#E4EFE6]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('library', { libraryTab: 'theory' })}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#347653] hover:text-[#214C38]"
              >
                <BookOpen className="h-4 w-4" />
                თეორია და წესები
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
              {error}
            </div>
          )}

          {loadingFocused && !focusedTasks ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="h-36 rounded-2xl bg-[#E8EDE8] animate-pulse" />
              <div className="h-36 rounded-2xl bg-[#E8EDE8] animate-pulse" />
            </div>
          ) : (() => {
            const primaryList: FocusedTaskItem[] =
              focusedTrack === 'editing'
                ? focusedTasks?.editing || []
                : focusedTrack === 'comprehension'
                  ? focusedTasks?.comprehension || []
                  : focusedTasks?.essay || [];

            const libraryList: FocusedTaskItem[] =
              focusedTrack === 'editing'
                ? focusedTasks?.libraryEditing || []
                : focusedTrack === 'comprehension'
                  ? focusedTasks?.libraryComprehension || []
                  : [];

            return (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-editorial text-xl font-bold text-[#1D3528]">
                      {TRACK_LABELS[focusedTrack]} — სავარჯიშოები ({primaryList.length})
                    </h2>
                    <span className="rounded-full bg-[#DCECE0] px-3 py-1 text-xs font-bold text-[#214C38]">
                      მაქს. {TRACK_MAX_POINTS[focusedTrack]} ქ.
                    </span>
                  </div>

                  {primaryList.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D3D9CE] bg-[#FAF8F1] p-8 text-center text-sm text-[#5B685E]">
                      ამ მიმართულებაში დავალებები ჯერ არ არის დამატებული.
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {primaryList.map((task) => (
                        <div
                          key={`${task.source}:${task.id}`}
                          className="rounded-2xl border border-[#DFDAC9] bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#347653] transition"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="rounded-full bg-[#EEF5EF] px-2.5 py-0.5 font-semibold text-[#214C38]">
                                {task.difficulty || task.taskKind === 'full' ? (task.difficulty || 'სრული თემა') : 'სავარჯიშო'}
                              </span>
                              <span className="font-semibold text-[#56665C] tabular-nums">
                                {task.maxScore} ქ.
                                {typeof task.elementCount === 'number' ? ` · ${task.elementCount} ელ.` : ''}
                              </span>
                            </div>
                            <h3 className="font-editorial text-lg font-bold text-[#1D3528]">
                              {task.title}
                            </h3>
                            <p className="text-xs leading-relaxed text-[#526358]">
                              {task.description || task.subtitle}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECEEE6]">
                            <span className="text-xs text-[#5E6E63] tabular-nums">
                              {task.pendingCount && task.pendingCount > 0
                                ? `შეფასების მოლოდინში: ${task.pendingCount}`
                                : task.bestScore !== null && task.bestScore !== undefined
                                  ? `საუკეთესო: ${task.bestScore}/${task.maxScore}`
                                  : task.attemptsCount
                                    ? `მცდელობები: ${task.attemptsCount}`
                                    : 'ჯერ არ არის შესრულებული'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openFocusedTask(task, focusedTrack)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#347653] px-4 py-2 text-xs font-semibold text-white hover:bg-[#214C38] transition"
                            >
                              დაწყება <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {libraryList.length > 0 && (
                  <div className="space-y-3 pt-2 border-t border-[#E3E1D4]">
                    <h3 className="font-editorial text-lg font-bold text-[#1D3528]">
                      ბიბლიოთეკიდან შენახული მასალები ({libraryList.length})
                    </h3>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {libraryList.map((task) => (
                        <div
                          key={`lib:${task.id}`}
                          className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-4 flex flex-col justify-between gap-3 hover:border-[#347653] transition"
                        >
                          <div className="space-y-1">
                            <span className="text-[11px] font-semibold text-[#347653]">
                              {task.subtitle}
                            </span>
                            <h4 className="font-editorial text-base font-bold text-[#1D3528]">
                              {task.title}
                            </h4>
                            <p className="text-xs text-[#647369] tabular-nums">
                              {task.elementCount ?? 0} {focusedTrack === 'editing' ? 'შეცდომა' : 'კითხვა'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openFocusedTask(task, focusedTrack)}
                            className="self-start inline-flex items-center gap-1.5 rounded-full bg-[#EAF4ED] px-4 py-1.5 text-xs font-semibold text-[#214C38] hover:bg-[#347653] hover:text-white transition"
                          >
                            შესრულება <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      ) : (
      <>
      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-2xl bg-[#E8EDE8] animate-pulse" />
          <div className="h-44 rounded-2xl bg-[#E8EDE8] animate-pulse" />
        </div>
      ) : exams.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center">
          <ClipboardCheck size={30} className="mx-auto mb-3 text-[#A5BAA8]" />
          <p className="font-medium text-[#214C38]">გამოქვეყნებული გამოცდები ჯერ არ არის</p>
          <p className="text-sm text-[#6E7A70] mt-1">
            ადმინისტრატორს შეუძლია გამოცდის შექმნა მართვის პანელიდან.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {exams.map((ex) => (
            <div
              key={ex.id}
              className="rounded-2xl bg-white border border-[#E1E2D7] p-6 flex flex-col justify-between gap-5 hover:border-[#347653] transition-colors"
            >
              <div>
                <div className="text-xs text-[#6E7A70] tabular-nums mb-2">
                  {ex.questionCount} დავალება · {ex.totalPoints} ქულა
                  {ex.timeLimitMinutes > 0 ? ` · ${ex.timeLimitMinutes} წუთი` : ' · დროის ლიმიტის გარეშე'}
                </div>
                <h2 className="font-editorial text-xl font-semibold text-[#214C38] mb-2">
                  {ex.title}
                </h2>
                <p className="text-sm text-[#5F6C62] leading-relaxed">
                  {ex.description || ex.instructions}
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectExam(ex.id)}
                className="self-start px-5 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                გახსნა <ArrowRight size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
      </>
      )}
    </div>
  );
}
