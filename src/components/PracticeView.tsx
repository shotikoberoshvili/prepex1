import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Brain,
  CheckCircle2,
  FileText,
  GraduationCap,
  Headphones,
  Pencil,
  RotateCcw,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getGeorgianOptionLetter } from '../types/studyItems';
import { SectionSceneBanner } from './PrepexScenes';
import { LearningCenterView } from './LearningCenterView';
import type {
  AppRoute,
  AuthUser,
  PracticeCheckResult,
  PracticeIconKey,
  PracticeModule,
  PracticeQuestionItem,
} from '../types/prepex';

interface PracticeViewProps {
  user: AuthUser | null;
  initialModuleId?: string | null;
  onNavigate: (route: AppRoute) => void;
  onActivityRecorded: () => void;
  onOpenAuth: () => void;
}

export function getPracticeIcon(key: PracticeIconKey) {
  switch (key) {
    case 'pencil':
      return Pencil;
    case 'sparkles':
      return Sparkles;
    case 'file-text':
      return FileText;
    case 'headphones':
      return Headphones;
    case 'timer':
      return Timer;
    case 'graduation':
    case 'graduation-cap':
      return GraduationCap;
    case 'brain':
      return Brain;
    case 'book':
    default:
      return BookOpen;
  }
}

export function PracticeView({
  user,
  initialModuleId,
  onNavigate,
  onActivityRecorded,
  onOpenAuth,
}: PracticeViewProps) {
  const [modules, setModules] = useState<PracticeModule[]>([]);
  const [showLegacy, setShowLegacy] = useState<boolean>(Boolean(initialModuleId));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeModule, setActiveModule] = useState<PracticeModule | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestionItem[]>([]);
  const [qLoading, setQLoading] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);

  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});
  const [resultsMap, setResultsMap] = useState<Record<string, PracticeCheckResult>>({});
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ modules: PracticeModule[] }>('/api/practice/modules')
      .then((res) => {
        setModules(res.modules);
        if (initialModuleId) {
          const found = res.modules.find((m) => m.id === initialModuleId);
          if (found && found.targetRoute === 'practice') {
            openPracticeModule(found);
          }
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'პრაქტიკული მოდულების ჩატვირთვა ვერ მოხერხდა.')
      )
      .finally(() => setLoading(false));
  }, [initialModuleId]);

  async function openPracticeModule(mod: PracticeModule) {
    if (mod.targetRoute === 'library') {
      onNavigate('library');
      return;
    }
    if (mod.targetRoute === 'exam') {
      onNavigate('exam');
      return;
    }

    setActiveModule(mod);
    setQLoading(true);
    setError(null);
    setCurrentIdx(0);
    setSelectedMap({});
    setResultsMap({});

    try {
      const res = await apiRequest<{ questions: PracticeQuestionItem[] }>(
        `/api/practice/modules/${mod.id}/questions`
      );
      setQuestions(res.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'დავალებების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setQLoading(false);
    }
  }

  function handleSelectOption(questionId: string, optionId: string) {
    if (resultsMap[questionId]) return;
    setSelectedMap((prev) => ({
      ...prev,
      [questionId]: [optionId],
    }));
  }

  async function handleCheckAnswer(questionId: string) {
    const selected = selectedMap[questionId] || [];
    if (selected.length === 0) {
      setError('გთხოვ აირჩიო ერთ-ერთი პასუხი შემოწმებამდე.');
      return;
    }
    setError(null);
    setChecking(true);
    try {
      const res = await apiRequest<PracticeCheckResult>(
        `/api/practice/questions/${questionId}/check`,
        {
          method: 'POST',
          body: JSON.stringify({ selectedOptionIds: selected }),
        }
      );
      setResultsMap((prev) => ({ ...prev, [questionId]: res }));
      if (user) {
        onActivityRecorded();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'პასუხის შემოწმება ვერ მოხერხდა.');
    } finally {
      setChecking(false);
    }
  }

  function handleResetSession() {
    setSelectedMap({});
    setResultsMap({});
    setCurrentIdx(0);
    setError(null);
  }

  // Active Interactive Practice Session
  if (activeModule) {
    const currentQ = questions[currentIdx];
    const currentResult = currentQ ? resultsMap[currentQ.id] : undefined;
    const selectedIds = currentQ ? selectedMap[currentQ.id] || [] : [];
    const answeredCount = Object.keys(resultsMap).length;
    const correctCount = Object.values(resultsMap).filter((r) => r.isCorrect).length;

    return (
      <div className="space-y-6 animate-prepex-in max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveModule(null);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
          >
            <ArrowLeft size={16} /> პრაქტიკის მოდულებზე დაბრუნება
          </button>

          {questions.length > 0 && (
            <div className="flex items-center gap-3 text-xs text-[#6E7A70] tabular-nums">
              <span>
                შესრულებულია: <strong className="text-[#214C38]">{answeredCount}</strong> / {questions.length}
              </span>
              {answeredCount > 0 && (
                <span>
                  სწორი: <strong className="text-[#266349]">{correctCount}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-1 text-[#347653] hover:underline"
              >
                <RotateCcw size={13} /> თავიდან
              </button>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-[#E1E2D7] bg-white p-4 sm:p-8 space-y-5 sm:space-y-6">
          <div className="border-b border-[#ECEEE6] pb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#347653]">
              პრაქტიკული სავარჯიშო
            </p>
            <h1 className="mt-1 font-editorial text-[clamp(1.25rem,4.8vw,1.875rem)] font-bold text-[#214C38]">
              {activeModule.title}
            </h1>
            {activeModule.description && (
              <p className="mt-1.5 text-sm text-[#6E7A70]">{activeModule.description}</p>
            )}
          </div>

          {!user && (
            <div className="rounded-2xl border border-[#E1E2D7] bg-[#FBF8F0] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4F5D52]">
              <span>სტუმრის რეჟიმშიც შეგიძლია ვარჯიში. შესვლისას პროგრესი აისახება შენს სტრეკსა და კალენდარში.</span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="font-semibold text-[#347653] hover:underline whitespace-nowrap"
              >
                შესვლა
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
              {error}
            </div>
          )}

          {qLoading ? (
            <div className="py-12 text-center text-sm text-[#778278]">დავალებები იტვირთება...</div>
          ) : questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D0D7CB] bg-[#FBF8F0] p-10 text-center space-y-3">
              <p className="text-sm text-[#5F6C62]">
                ამ მოდულში დავალებები ჯერ არ არის დამატებული.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="rounded-full bg-[#347653] px-5 py-2 text-xs font-semibold text-white hover:bg-[#214C38]"
              >
                სასწავლო მასალების ნახვა
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Question selector pills */}
              <div className="flex flex-wrap items-center gap-2">
                {questions.map((q, idx) => {
                  const res = resultsMap[q.id];
                  let cls = 'bg-[#EEF4EC] text-[#2F3B31]';
                  if (idx === currentIdx) {
                    cls = 'bg-[#214C38] text-white';
                  } else if (res?.isCorrect) {
                    cls = 'bg-[#DDEBDD] text-[#214C38]';
                  } else if (res && !res.isCorrect) {
                    cls = 'bg-[#FCEFEE] text-[#992F2B]';
                  }
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setError(null);
                      }}
                      className={`h-8 w-8 rounded-full text-xs font-semibold tabular-nums transition ${cls}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {currentQ && (
                <div className="space-y-5">
                  {currentQ.passage && (
                    <div className="rounded-2xl border border-[#E1E2D7] bg-[#FBF8F0] p-5 text-sm leading-relaxed text-[#2F3B31] whitespace-pre-wrap">
                      {currentQ.passage}
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="text-xs font-medium text-[#778278] tabular-nums">
                      დავალება {currentIdx + 1} / {questions.length}
                    </span>
                    <h2 className="text-lg font-semibold leading-snug text-[#214C38]">
                      {currentQ.prompt}
                    </h2>
                  </div>

                  <div className="space-y-2.5">
                    {currentQ.options.map((opt, oi) => {
                      const isSelected = selectedIds.includes(opt.id);
                      const isCorrectOpt = currentResult?.correctOptionIds.includes(opt.id);
                      const isWrongSelected = Boolean(currentResult && isSelected && !isCorrectOpt);

                      let style = 'border-[#E1E2D7] bg-white hover:border-[#347653]/60 hover:bg-[#F7F5EC]/60';
                      if (currentResult && isCorrectOpt) {
                        style = 'border-[#347653] bg-[#EAF5EF] text-[#1D4632]';
                      } else if (isWrongSelected) {
                        style = 'border-[#C95854] bg-[#FCEFEE] text-[#992F2B]';
                      } else if (isSelected) {
                        style = 'border-[#347653] bg-[#DDEBDD]/50 text-[#214C38]';
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(currentResult)}
                          onClick={() => handleSelectOption(currentQ.id, opt.id)}
                          className={`w-full rounded-2xl border p-4 text-left text-sm transition flex items-start gap-3 ${style} ${
                            currentResult ? 'cursor-default' : 'cursor-pointer'
                          }`}
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-semibold tabular-nums mt-0.5">
                            {getGeorgianOptionLetter(oi)}
                          </span>
                          <span className="flex-1 leading-relaxed">{opt.label}</span>
                          {currentResult && isCorrectOpt && (
                            <CheckCircle2 size={18} className="text-[#266349] shrink-0 mt-0.5" />
                          )}
                          {isWrongSelected && (
                            <XCircle size={18} className="text-[#B03A36] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Check button OR result + explanation */}
                  {!currentResult ? (
                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={checking || selectedIds.length === 0}
                        onClick={() => handleCheckAnswer(currentQ.id)}
                        className="rounded-full bg-[#347653] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#214C38] disabled:opacity-50"
                      >
                        {checking ? 'მოწმდება...' : 'პასუხის შემოწმება'}
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`rounded-2xl border p-5 space-y-2 ${
                        currentResult.isCorrect
                          ? 'border-[#B9DEC8] bg-[#EAF5EF]'
                          : 'border-[#F0C8C6] bg-[#FCEFEE]'
                      }`}
                    >
                      <div
                        className={`flex items-center gap-2 text-sm font-semibold ${
                          currentResult.isCorrect ? 'text-[#1F563D]' : 'text-[#992F2B]'
                        }`}
                      >
                        {currentResult.isCorrect ? (
                          <>
                            <CheckCircle2 size={18} /> სწორია! შესანიშნავი ნამუშევარია.
                          </>
                        ) : (
                          <>
                            <XCircle size={18} /> არასწორია — ყურადღებით გაეცანი განმარტებას.
                          </>
                        )}
                      </div>
                      {currentResult.explanation && (
                        <p className="text-sm leading-relaxed text-[#2F3B31]">
                          <strong className="font-semibold">განმარტება:</strong> {currentResult.explanation}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Prev / Next */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#ECEEE6]">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => {
                        setCurrentIdx((i) => Math.max(0, i - 1));
                        setError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E2D7] px-5 py-2 text-xs font-semibold text-[#214C38] hover:bg-[#F7F5EC] disabled:opacity-40"
                    >
                      <ArrowLeft size={14} /> წინა
                    </button>
                    <button
                      type="button"
                      disabled={currentIdx >= questions.length - 1}
                      onClick={() => {
                        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                        setError(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#214C38] px-5 py-2 text-xs font-semibold text-white hover:bg-[#347653] disabled:opacity-40"
                    >
                      შემდეგი <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Primary 2027 60-Point Learning Center (Comprehension 12 / Essay 32 / Editing 16)
  if (!showLegacy) {
    return (
      <LearningCenterView
        user={user}
        onActivityRecorded={onActivityRecorded}
        onOpenAuth={onOpenAuth}
        onOpenLegacyPractice={() => setShowLegacy(true)}
      />
    );
  }

  // Modules Grid View (Legacy interactive short drills)
  return (
    <div className="space-y-8 animate-prepex-in">
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setShowLegacy(false)}
          className="inline-flex items-center gap-2 rounded-full border border-[#D7D2C3] bg-[#FFFDF7] px-4 py-2 text-sm font-medium text-[#214C38] hover:bg-[#EAF2E8]"
        >
          <ArrowLeft size={15} />
          2027 სასწავლო ცენტრზე დაბრუნება
        </button>
      </div>
      <SectionSceneBanner
        kicker="ინტერაქტიული მომზადება"
        title="პრაქტიკა და სასწავლო მოდულები"
        description="აირჩიე მიმართულება — შეასრულე რედაქტირების, გრამატიკისა და ტექსტის გააზრების სავარჯიშოები მყისიერი განმარტებით, ან გახსენი ბიბლიოთეკა."
        theme="practice"
      >
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DDEBDD]/30 bg-[#0B1F16]/80 px-5 py-2.5 text-sm font-semibold text-[#F7F5EC] transition hover:bg-[#173D2B]"
          >
            <BookOpen size={16} /> სასწავლო მასალები
          </button>
          <button
            type="button"
            onClick={() => onNavigate('exam')}
            className="prepex-cta-3d inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            <Timer size={16} /> სრული სიმულაცია
          </button>
        </div>
      </SectionSceneBanner>

      {error && (
        <div className="rounded-xl border border-[#F2CECC] bg-[#FCEFEE] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-48 rounded-3xl bg-[#E9EFE6]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => {
            const Icon = getPracticeIcon(mod.icon);
            const isExam = mod.targetRoute === 'exam';
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => openPracticeModule(mod)}
                className={`group text-left h-full rounded-3xl border p-4 sm:p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-20px_rgba(33,76,56,0.45)] flex flex-col justify-between ${
                  isExam
                    ? 'border-[#214C38]/20 bg-gradient-to-br from-[#DDEBDD] to-[#F7F5EC]'
                    : 'border-[#E1E2D7] bg-white'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DDEBDD] text-[#347653] transition group-hover:bg-[#347653] group-hover:text-white">
                      <Icon className="h-7 w-7" />
                    </div>
                    {mod.targetRoute === 'practice' && (
                      <span className="rounded-full bg-[#F7F5EC] border border-[#E1E2D7] px-3 py-1 text-xs font-medium text-[#5F6C62] tabular-nums">
                        {mod.questionCount} დავალება
                      </span>
                    )}
                  </div>
                  <h2 className="mt-5 font-editorial text-xl font-semibold text-[#214C38]">
                    {mod.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#6E7A70]">{mod.description}</p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#347653]">
                  {mod.targetRoute === 'practice'
                    ? 'ვარჯიშის დაწყება'
                    : mod.targetRoute === 'exam'
                    ? 'სიმულაციის გახსნა'
                    : 'მასალების გახსნა'}
                  <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
