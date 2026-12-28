import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  Lock,
  PenLine,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatDuration, formatGeorgianDate } from '../lib/api';
import { SIM_ATTEMPT_STATUS_LABELS } from '../types/simulations';
import type {
  SimAttemptResult,
  SimAttemptSummary,
  SimulationDetail,
  SimulationSummary,
} from '../types/simulations';
import { getGeorgianOptionLetter } from '../types/studyItems';
import type { AuthUser } from '../types/prepex';
import { AdaptiveCover } from './AdaptiveCover';
import { AmbientPageOrnaments } from './EducationalMotion';

interface ExamSimulationRunnerProps {
  user: AuthUser | null;
  onActivityRecorded: () => void;
  onOpenAuth: () => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function ExamSimulationRunner({
  user,
  onActivityRecorded,
  onOpenAuth,
}: ExamSimulationRunnerProps) {
  const [simulations, setSimulations] = useState<SimulationSummary[]>([]);
  const [myAttempts, setMyAttempts] = useState<SimAttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  const [activeSim, setActiveSim] = useState<SimulationDetail | null>(null);
  const [started, setStarted] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [stage, setStage] = useState<1 | 2 | 3>(1);

  // Stage inputs
  const [stage1Text, setStage1Text] = useState('');
  const [stage2Answers, setStage2Answers] = useState<Record<string, string[]>>({});
  const [stage3EssayText, setStage3EssayText] = useState('');
  const [savedDraftAt, setSavedDraftAt] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  // Timers (seconds spent per stage)
  const [stage1Sec, setStage1Sec] = useState(0);
  const [stage2Sec, setStage2Sec] = useState(0);
  const [stage3Sec, setStage3Sec] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SimAttemptResult | null>(null);
  const [resultTab, setResultTab] = useState<'editing' | 'comprehension' | 'essay'>('editing');

  const autoAdvanceLock = useRef(false);

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ simulations: SimulationSummary[] }>('/api/simulations');
      setSimulations(res.simulations);
      if (user) {
        const myRes = await apiRequest<{ attempts: SimAttemptSummary[] }>(
          '/api/simulations/my-attempts'
        );
        setMyAttempts(myRes.attempts);
      } else {
        setMyAttempts([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სიმულაციების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [user?.id]);

  // Warn user before leaving an active simulation
  useEffect(() => {
    if (!started || result) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [started, result]);

  // Timer tick per active stage
  useEffect(() => {
    if (!activeSim || !started || result) return;
    const id = window.setInterval(() => {
      if (stage === 1) setStage1Sec((s) => s + 1);
      else if (stage === 2) setStage2Sec((s) => s + 1);
      else setStage3Sec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSim, started, result, stage]);

  // Per-stage timer expiration & auto-advance
  useEffect(() => {
    if (!activeSim || !started || result || autoAdvanceLock.current) return;

    const totalLimitSec = activeSim.totalTimeMinutes > 0 ? activeSim.totalTimeMinutes * 60 : 0;
    const totalElapsed = stage1Sec + stage2Sec + stage3Sec;

    if (totalLimitSec > 0 && totalElapsed >= totalLimitSec) {
      autoAdvanceLock.current = true;
      setStageNotice('საერთო საგამოცდო დრო ამოიწურა — ნაშრომი ავტომატურად ჩაბარდა.');
      handleFinalSubmit(true);
      return;
    }

    if (stage === 1 && activeSim.editingTimeMinutes > 0 && stage1Sec >= activeSim.editingTimeMinutes * 60) {
      autoAdvanceLock.current = true;
      advanceToStage(2, 'I ნაწილის დრო ამოიწურა — ავტომატურად გადახვედით ტექსტის გააზრებაზე.');
    } else if (
      stage === 2 &&
      activeSim.comprehensionTimeMinutes > 0 &&
      stage2Sec >= activeSim.comprehensionTimeMinutes * 60
    ) {
      autoAdvanceLock.current = true;
      advanceToStage(3, 'II ნაწილის დრო ამოიწურა — ავტომატურად გადახვედით თემის წერაზე.');
    } else if (
      stage === 3 &&
      activeSim.essayTimeMinutes > 0 &&
      stage3Sec >= activeSim.essayTimeMinutes * 60
    ) {
      autoAdvanceLock.current = true;
      setStageNotice('თემის წერის დრო ამოიწურა — გამოცდა ავტომატურად ჩაბარდა.');
      handleFinalSubmit(true);
    }
  }, [stage1Sec, stage2Sec, stage3Sec, stage, activeSim, started, result]);

  useEffect(() => {
    autoAdvanceLock.current = false;
  }, [stage, started, activeSim?.id]);

  async function openSimulation(simId: string) {
    setLoading(true);
    setError(null);
    setStageNotice(null);
    try {
      const res = await apiRequest<{ simulation: SimulationDetail }>(`/api/simulations/${simId}`);
      setActiveSim(res.simulation);
      setStarted(false);
      setAttemptId(null);
      setStage(1);
      setStage1Text(res.simulation.editingOriginalText || '');
      setStage2Answers({});
      setStage3EssayText('');
      setStage1Sec(0);
      setStage2Sec(0);
      setStage3Sec(0);
      setSavedDraftAt(null);
      setResult(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სიმულაციის გახსნა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  async function startSimulation(forceNew = false) {
    if (!activeSim) return;
    setError(null);
    setStageNotice(null);
    if (user) {
      try {
        const res = await apiRequest<{
          attempt: {
            id: string;
            currentStage: 1 | 2 | 3;
            stage1Text: string;
            stage1TimeSec: number;
            stage2Answers: Record<string, string[]>;
            stage2TimeSec: number;
            stage3EssayText: string;
            stage3TimeSec: number;
            stage3SavedAt: string | null;
          };
        }>(`/api/simulations/${activeSim.id}/start`, {
          method: 'POST',
          body: JSON.stringify({ forceNew }),
        });
        setAttemptId(res.attempt.id);
        setStage(res.attempt.currentStage);
        setStage1Text(res.attempt.stage1Text || activeSim.editingOriginalText || '');
        setStage2Answers(res.attempt.stage2Answers || {});
        setStage3EssayText(res.attempt.stage3EssayText || '');
        setStage1Sec(res.attempt.stage1TimeSec || 0);
        setStage2Sec(res.attempt.stage2TimeSec || 0);
        setStage3Sec(res.attempt.stage3TimeSec || 0);
        setSavedDraftAt(res.attempt.stage3SavedAt || null);
        if (res.attempt.currentStage > 1 && !forceNew) {
          setStageNotice(
            `გაგრძელდა შენი შენახული სიმულაცია — ${res.attempt.currentStage}-ლი ეტაპიდან.`
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'გამოცდის დაწყება ვერ მოხერხდა.');
        return;
      }
    } else {
      setAttemptId(null);
      setStage(1);
      setStage1Text(activeSim.editingOriginalText || '');
      setStage2Answers({});
      setStage3EssayText('');
      setStage1Sec(0);
      setStage2Sec(0);
      setStage3Sec(0);
      setSavedDraftAt(null);
    }
    setStarted(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function saveCurrentStageDraft(showFeedback = true) {
    if (!activeSim || !user || !attemptId) return;
    setSavingDraft(true);
    try {
      const res = await apiRequest<{ savedAt: string }>(
        `/api/simulations/${activeSim.id}/save-stage`,
        {
          method: 'POST',
          body: JSON.stringify({
            attemptId,
            stage1Text,
            stage1TimeSec: stage1Sec,
            stage2Answers,
            stage2TimeSec: stage2Sec,
            stage3EssayText,
            stage3TimeSec: stage3Sec,
          }),
        }
      );
      setSavedDraftAt(res.savedAt);
      if (showFeedback) {
        setStageNotice('ნაშრომის მონახაზი შენახულია.');
        window.setTimeout(() => setStageNotice(null), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.');
    } finally {
      setSavingDraft(false);
    }
  }

  async function advanceToStage(next: 2 | 3, autoMessage?: string) {
    if (!activeSim) return;
    if (!autoMessage) {
      const msg =
        next === 2
          ? 'დაასრულე I ნაწილი (ტექსტის რედაქტირება) და გადახვიდე ტექსტის გააზრებაზე? უკან დაბრუნება შეუძლებელი იქნება.'
          : 'დაასრულე II ნაწილი (ტექსტის გააზრება) და გადახვიდე თემის წერაზე? უკან დაბრუნება შეუძლებელი იქნება.';
      if (!window.confirm(msg)) return;
    }

    if (user && attemptId) {
      try {
        await apiRequest(`/api/simulations/${activeSim.id}/save-stage`, {
          method: 'POST',
          body: JSON.stringify({
            attemptId,
            advanceTo: next,
            stage1Text,
            stage1TimeSec: stage1Sec,
            stage2Answers,
            stage2TimeSec: stage2Sec,
          }),
        });
      } catch {
        // Proceed smoothly even if transient network drop; full payload is sent on submit
      }
    }

    setStage(next);
    setStageNotice(autoMessage || null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleFinalSubmit(skipConfirm = false) {
    if (!activeSim || submitting) return;
    if (!skipConfirm) {
      const ok = window.confirm(
        'დაასრულო და ჩააბარო მთელი გამოცდა? ჩაბარების შემდეგ ნაშრომის შეცვლა შეუძლებელი იქნება.'
      );
      if (!ok) return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ result: SimAttemptResult }>(
        `/api/simulations/${activeSim.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            attemptId,
            stage1Text,
            stage1TimeSec: stage1Sec,
            stage2Answers,
            stage2TimeSec: stage2Sec,
            stage3EssayText,
            stage3TimeSec: stage3Sec,
            totalTimeSec: stage1Sec + stage2Sec + stage3Sec,
          }),
        }
      );
      setResult(res.result);
      setResultTab('editing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (user) {
        onActivityRecorded();
        loadOverview();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'გამოცდის ჩაბარება ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  }

  async function openPastAttempt(id: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ result: SimAttemptResult }>(
        `/api/simulations/attempts/${id}`
      );
      setResult(res.result);
      setResultTab('essay');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შედეგის გახსნა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  function selectCompOption(questionId: string, optionId: string) {
    setStage2Answers((prev) => ({
      ...prev,
      [questionId]: [optionId],
    }));
  }

  const answeredStage2Count = useMemo(() => {
    if (!activeSim) return 0;
    return activeSim.compQuestions.filter((q) => (stage2Answers[q.id] || []).length > 0).length;
  }, [activeSim, stage2Answers]);

  // =========================================================================
  // 1. UNIFIED RESULTS VIEW
  // =========================================================================
  if (result) {
    return (
      <div className="relative space-y-6 animate-prepex-in">
        <AmbientPageOrnaments tone="focused" />
        <button
          type="button"
          onClick={() => {
            setResult(null);
            setActiveSim(null);
            setStarted(false);
            loadOverview();
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
        >
          <ArrowLeft size={16} /> ყველა სიმულაცია
        </button>

        <section className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#347653] uppercase tracking-wider">
                სრული სიმულაციის შედეგები
              </div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
                {result.simulationTitle}
              </h1>
              <p className="text-xs text-[#6E7A70]">
                დახარჯული დრო: {formatDuration(result.totalTimeSec)}
                {result.submittedAt ? ` · ჩაბარებულია: ${formatGeorgianDate(result.submittedAt)}` : ''}
              </p>
              {!result.savedToProfile && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="mt-2 inline-flex text-xs font-medium text-[#8A5A16] bg-[#FDF6E7] border border-[#ECD6A4] px-3 py-1.5 rounded-lg"
                >
                  სტუმრის რეჟიმში თემა არ ინახება შესაფასებლად — შედი ანგარიშში მომავალი ნაშრომების შესანახად.
                </button>
              )}
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-full px-4 py-1.5 text-xs font-semibold border bg-[#F7F5EC] border-[#DCE4D9] text-[#214C38]">
              {result.status === 'graded'
                ? 'თემა შეფასებულია ადმინისტრატორის მიერ'
                : 'თემა ელოდება ადმინისტრატორის შეფასებას'}
            </div>
          </div>

          {/* Combined 60-Point Status Strip */}
          {typeof result.totalScore === 'number' && typeof result.totalMaxScore === 'number' && (
            <div className="rounded-2xl border border-[#C3DEC5] bg-[#EAF5EF] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#2E5D40]">
                  {result.isFinalTotal ? 'საბოლოო საერთო ქულა' : 'მიმდინარე ავტომატური ქულა (თემის გარეშე)'}
                </div>
                <div className="text-xs text-[#3C5646] mt-0.5">
                  {result.isFinalTotal
                    ? 'სამივე ნაწილი შეფასებულია.'
                    : 'თემა 0 ქულად არ ითვლება — საბოლოო ქულა განახლდება ადმინისტრატორის შეფასების შემდეგ.'}
                </div>
              </div>
              <div className="font-editorial text-3xl font-bold text-[#1D4632] tabular-nums">
                {result.totalScore} / {result.isFinalTotal ? result.totalMaxScore : (result.stage1MaxScore ?? 16) + result.stage2MaxScore} ქ.
              </div>
            </div>
          )}

          {/* 3-Part Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#FCF7EB] border border-[#E6D1A8] p-5 space-y-1">
              <div className="text-xs font-semibold text-[#8A5A16] flex items-center gap-1.5">
                <FileEdit size={14} /> I ნაწილი — რედაქტირება
              </div>
              <div className="font-editorial text-2xl font-bold text-[#214C38] tabular-nums">
                {result.stage1Result
                  ? `${result.stage1Result.score} / ${result.stage1Result.maxScore} ქულა`
                  : typeof result.stage1Score === 'number'
                    ? `${result.stage1Score} / ${result.stage1MaxScore ?? 16} ქულა`
                    : `${result.editingErrors.length} შეცდომის განხილვა`}
              </div>
              <div className="text-xs text-[#6E7A70]">
                {result.stage1Result
                  ? `მიღებული +${result.stage1Result.rawEarned} · დაკლებული −${result.stage1Result.totalPenalty}`
                  : 'შეადარე შენი ტექსტი გასწორებულ ნიმუშს.'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#EFF6EF] border border-[#C3DEC5] p-5 space-y-1">
              <div className="text-xs font-semibold text-[#214C38] flex items-center gap-1.5">
                <BookOpenCheck size={14} /> II ნაწილი — ტექსტის გააზრება
              </div>
              <div className="font-editorial text-2xl font-bold text-[#214C38] tabular-nums">
                {result.stage2Score} / {result.stage2MaxScore} ქულა ({result.stage2Percentage}%)
              </div>
              <div className="text-xs text-[#6E7A70]">ავტომატურად შეფასებული შედეგი.</div>
            </div>

            <div className="rounded-2xl bg-[#EFF7F6] border border-[#BDD9D4] p-5 space-y-1">
              <div className="text-xs font-semibold text-[#1F564F] flex items-center gap-1.5">
                <PenLine size={14} /> III ნაწილი — თემა
              </div>
              <div className="font-editorial text-2xl font-bold text-[#214C38] tabular-nums">
                {result.essayScore !== null
                  ? `${result.essayScore} / ${result.essayMaxScore} ქულა`
                  : `მოლოდინში (მაქს. ${result.essayMaxScore})`}
              </div>
              <div className="text-xs text-[#6E7A70]">
                {result.status === 'graded'
                  ? 'ადმინისტრატორმა შეაფასა და დატოვა კომენტარი.'
                  : 'შეფასდება ადმინისტრატორის მიერ (არ ითვლება 0-ად).'}
              </div>
            </div>
          </div>

          {/* Result Navigation Tabs */}
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#EEF4EC] w-fit max-w-full">
            {[
              { id: 'editing', label: 'I. რედაქტირების განხილვა' },
              { id: 'comprehension', label: 'II. გააზრების პასუხები' },
              { id: 'essay', label: 'III. ჩაბარებული თემა' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setResultTab(t.id as 'editing' | 'comprehension' | 'essay')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  resultTab === t.id
                    ? 'bg-white text-[#214C38] shadow-xs'
                    : 'text-[#4A574D] hover:text-[#214C38]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        {resultTab === 'editing' && (
          <div className="space-y-5">
            {result.stage1Result && (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-editorial text-xl font-bold text-[#214C38]">
                      რედაქტირების შეფასება (8 + 2 + 6 სქემა)
                    </h2>
                    <p className="text-xs text-[#5B685E] mt-0.5">
                      სწორი გასწორება: +ქულა · არასწორი/ზედმეტი ცვლილება: −1 · გამოტოვებული შეცდომა: 0 (დამატებითი მინუსის გარეშე)
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] px-4 py-2 text-center tabular-nums">
                    <div className="text-2xl font-bold text-[#1D4632]">
                      {result.stage1Result.score} / {result.stage1Result.maxScore}
                    </div>
                    <div className="text-[11px] font-semibold text-[#2E5D40]">
                      +{result.stage1Result.rawEarned} · −{result.stage1Result.totalPenalty}
                    </div>
                  </div>
                </div>

                {!result.stage1Result.integrityOk && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#E6CE9A] bg-[#FBF4E1] px-4 py-2.5 text-xs text-[#6A5212]">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <span>{result.stage1Result.integrityNote}</span>
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-3">
                  {result.stage1Result.categoryScores.map((cat) => {
                    const pct = cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0;
                    return (
                      <div key={cat.key} className="rounded-xl border border-[#E2DDD0] bg-[#FAF8F1] p-3.5 space-y-1.5">
                        <div className="text-xs font-semibold text-[#4D5D52]">{cat.label}</div>
                        <div className="flex items-baseline justify-between gap-2 tabular-nums">
                          <span className="text-lg font-bold text-[#1D3528]">
                            {cat.score} / {cat.maxScore} ქ.
                          </span>
                          <span className="text-[11px] text-[#5B685E]">
                            {cat.fixedCount}/{cat.totalCount}
                            {cat.penaltyPoints > 0 ? ` · −${cat.penaltyPoints}` : ''}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E5E1D6] overflow-hidden">
                          <div className="h-full rounded-full bg-[#347653]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {result.stage1Result.fixedErrors.length > 0 && (
                    <div className="rounded-xl border border-[#C3DBC9] bg-[#F2F8F3] p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-[#214C38]">
                        სწორად გასწორებული ({result.stage1Result.fixedErrors.length})
                      </div>
                      {result.stage1Result.fixedErrors.map((e) => (
                        <div key={e.id} className="text-xs text-[#1E3F2E] flex flex-wrap items-center gap-1.5">
                          <span className="line-through text-[#6A766E]">{e.incorrectFragment}</span>
                          <span>→</span>
                          <span className="font-semibold">{e.correctFragment}</span>
                          <span className="ml-auto font-bold">+{e.points}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {result.stage1Result.missedErrors.length > 0 && (
                    <div className="rounded-xl border border-[#E8C5C2] bg-[#FCF5F4] p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-[#7A2A24]">
                        გამოტოვებული ({result.stage1Result.missedErrors.length} · 0 ქ.)
                      </div>
                      {result.stage1Result.missedErrors.map((e) => (
                        <div key={e.id} className="text-xs text-[#5E2622] flex flex-wrap items-center gap-1.5">
                          <span className="line-through">{e.incorrectFragment}</span>
                          <span>→</span>
                          <span className="font-semibold text-[#214C38]">{e.correctFragment}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {result.stage1Result.wrongFixes.length > 0 && (
                    <div className="rounded-xl border border-[#E6CE9A] bg-[#FBF6E8] p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-[#6A5212]">
                        არასწორი ჩასწორება ({result.stage1Result.wrongFixes.length} · −1 ქ.)
                      </div>
                      {result.stage1Result.wrongFixes.map((e) => (
                        <div key={e.id} className="text-xs text-[#5D4915] flex flex-wrap items-center gap-1.5">
                          <span className="line-through">{e.incorrectFragment}</span>
                          <span>→</span>
                          <span className="font-semibold text-[#214C38]">{e.correctFragment}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {result.stage1Result.unnecessaryEdits.length > 0 && (
                    <div className="rounded-xl border border-[#E5DFCF] bg-[#FAF7EE] p-3.5 space-y-1.5">
                      <div className="text-xs font-bold text-[#4D4738]">
                        ზედმეტი ცვლილებები ({result.stage1Result.unnecessaryEdits.length} · −1 ქ.)
                      </div>
                      {result.stage1Result.unnecessaryEdits.map((u, ui) => (
                        <div key={ui} className="text-xs text-[#575243]">
                          „{u.fragment}“ — {u.reason}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-2.5">
                <h2 className="font-semibold text-sm text-[#4A574D]">შენი რედაქტირებული ტექსტი</h2>
                <p className="font-editorial text-[15px] leading-[1.85] text-[#263229] whitespace-pre-wrap break-words">
                  {result.stage1StudentText || '— ტექსტი არ არის შეტანილი'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4FAF6] border border-[#C6E4D3] p-4 sm:p-6 space-y-2.5">
                <h2 className="font-semibold text-sm text-[#20543E]">სწორი, გასწორებული ტექსტი</h2>
                <p className="font-editorial text-[15px] leading-[1.85] text-[#18382A] whitespace-pre-wrap break-words">
                  {result.editingCorrectedText || '—'}
                </p>
              </div>
            </div>

            {result.editingExtraNotes && (
              <div className="rounded-2xl bg-[#FBF8F0] border border-[#E1E2D7] p-5 text-sm text-[#364238]">
                <div className="text-xs font-semibold text-[#8A5A16] mb-1">დამატებითი შენიშვნა</div>
                {result.editingExtraNotes}
              </div>
            )}

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4">
              <h2 className="font-editorial text-xl font-bold text-[#214C38]">
                შეცდომების დეტალური განმარტება ({result.editingErrors.length})
              </h2>
              <div className="space-y-3">
                {result.editingErrors.map((errItem, idx) => (
                  <div
                    key={errItem.id}
                    className="rounded-xl border border-[#E1E2D7] bg-[#FAF9F5] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#214C38]">#{idx + 1}</span>
                      {errItem.errorType && (
                        <span className="rounded-full bg-[#F9F1E1] border border-[#E6D1A8] px-2.5 py-0.5 text-[11px] font-medium text-[#8A5A16]">
                          {errItem.errorType}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="line-through text-[#992F2B] bg-[#FCEFEE] px-2 py-0.5 rounded">
                        {errItem.incorrectFragment}
                      </span>
                      <ArrowRight size={14} className="text-[#6E7A70]" />
                      <span className="font-medium text-[#20543E] bg-[#EAF5EF] px-2 py-0.5 rounded">
                        {errItem.correctFragment}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#4A574D] leading-relaxed">
                      {errItem.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {resultTab === 'comprehension' && (
          <div className="space-y-4">
            {result.stage2Results.map((ans, idx) => (
              <div
                key={ans.questionId}
                className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#6E7A70] tabular-nums">
                      კითხვა {idx + 1} · {ans.earnedPoints} / {ans.points} ქულა
                    </span>
                    {ans.skillTag && (
                      <span className="rounded-full bg-[#EEF4EC] px-2.5 py-0.5 text-[11px] text-[#214C38]">
                        {ans.skillTag}
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      ans.isCorrect ? 'text-[#266349]' : 'text-[#B03A36]'
                    }`}
                  >
                    {ans.isCorrect ? (
                      <>
                        <CheckCircle2 size={15} /> სწორია
                      </>
                    ) : (
                      <>
                        <XCircle size={15} /> არასწორია
                      </>
                    )}
                  </span>
                </div>

                <h3 className="font-semibold text-base text-[#214C38]">{ans.prompt}</h3>

                <div className="space-y-2">
                  {ans.options.map((opt, oi) => {
                    const picked = ans.selectedOptionIds.includes(opt.id);
                    const correct = Boolean(opt.isCorrect);
                    let cls = 'border-[#E1E2D7] bg-white text-[#2F3B31]';
                    if (correct) cls = 'border-[#9AD0B3] bg-[#EAF5EF] text-[#1C4A36] font-medium';
                    else if (picked) cls = 'border-[#EABAB8] bg-[#FCEFEE] text-[#8F2B27]';

                    return (
                      <div
                        key={opt.id}
                        className={`rounded-xl border px-3 sm:px-4 py-2.5 text-sm flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 ${cls}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-bold">
                            {getGeorgianOptionLetter(oi)}
                          </span>
                          <span className="min-w-0 break-words leading-relaxed">{opt.label}</span>
                        </div>
                        <span className="text-xs shrink-0">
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

                {ans.explanation && (
                  <div className="rounded-xl bg-[#F7F5EC] border border-[#DCE4D9] p-4 text-sm text-[#28332A]">
                    <div className="text-xs font-semibold text-[#347653] mb-1">განმარტება</div>
                    {ans.explanation}
                  </div>
                )}

                {ans.sourceExcerpt && (
                  <div className="rounded-xl border-l-4 border-[#347653] bg-[#F2F6F0] px-4 py-2.5 text-sm italic text-[#23392B]">
                    <span className="not-italic font-semibold text-[#214C38]">ტექსტის მონაკვეთი: </span>
                    „{ans.sourceExcerpt}“
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {resultTab === 'essay' && (
          <div className="space-y-5">
            {result.status === 'graded' && (
              <div className="rounded-2xl bg-[#EAF5EF] border border-[#9AD0B3] p-4 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-[#1C4A36] flex items-center gap-2">
                    <CheckCircle2 size={18} /> ადმინისტრატორის შეფასება
                  </div>
                  <div className="font-editorial text-2xl font-bold text-[#1C4A36] tabular-nums">
                    {result.essayScore} / {result.essayMaxScore} ქულა
                  </div>
                </div>
                {result.essayCriteriaScores && Object.keys(result.essayCriteriaScores).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {Object.entries(result.essayCriteriaScores).map(([key, val]) => (
                      <span
                        key={key}
                        className="rounded-full bg-white border border-[#B9DEC8] px-3 py-1 text-xs font-semibold text-[#1C4A36] tabular-nums"
                      >
                        {key}: {val} ქ.
                      </span>
                    ))}
                  </div>
                )}
                {result.essayAdminComment && (
                  <p className="text-sm text-[#18382A] whitespace-pre-wrap leading-relaxed">
                    {result.essayAdminComment}
                  </p>
                )}
              </div>
            )}

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#1F564F]">თემის სათაური</div>
                <h2 className="font-editorial text-xl font-bold text-[#214C38]">
                  {result.essayTitle}
                </h2>
                <p className="text-sm text-[#5F6C62] leading-relaxed">{result.essayPrompt}</p>
              </div>

              <div className="rounded-xl bg-[#FAF9F5] border border-[#E1E2D7] p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6E7A70]">
                  <span className="font-semibold text-[#214C38]">შენი ნაშრომი</span>
                  <span>{countWords(result.stage3EssayText)} სიტყვა</span>
                </div>
                <p className="font-editorial text-[15px] leading-[1.85] text-[#214C38] whitespace-pre-wrap">
                  {result.stage3EssayText || '— თემა არ არის დაწერილი'}
                </p>
              </div>

              {result.essayCriteria && (
                <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-4 text-xs sm:text-sm text-[#4A574D] whitespace-pre-wrap">
                  <div className="font-semibold text-[#214C38] mb-1">შეფასების კრიტერიუმები</div>
                  {result.essayCriteria}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. PRE-EXAM BRIEFING
  // =========================================================================
  if (activeSim && !started) {
    return (
      <div className="relative max-w-3xl mx-auto space-y-5 animate-prepex-in">
        <AmbientPageOrnaments tone="focused" />
        <button
          type="button"
          onClick={() => setActiveSim(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
        >
          <ArrowLeft size={16} /> ყველა სიმულაცია
        </button>

        <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden">
          {activeSim.compCoverUrl && (
            <AdaptiveCover
              src={activeSim.compCoverUrl}
              alt={activeSim.title}
              mode="full"
              fullMaxHeightClass="max-h-[42vh] sm:max-h-[380px]"
            />
          )}

          <div className="p-4 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#347653]">
                <ClipboardCheck size={14} /> სრული სამნაწილიანი საგამოცდო სიმულაცია
              </div>
              <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#214C38]">
                {activeSim.title}
              </h1>
              <p className="text-sm text-[#4A574D] leading-relaxed">
                {activeSim.instructions || activeSim.description}
              </p>
            </div>

            {/* Strict 3-Stage Roadmap */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E6D1A8] bg-[#FCF7EB] p-4 space-y-1">
                <div className="text-xs font-bold text-[#8A5A16]">I ეტაპი</div>
                <div className="font-semibold text-sm text-[#214C38]">ტექსტის რედაქტირება</div>
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  {activeSim.editingTimeMinutes > 0
                    ? `${activeSim.editingTimeMinutes} წუთი`
                    : 'საერთო დროის ფარგლებში'}
                </div>
              </div>
              <div className="rounded-xl border border-[#C3DEC5] bg-[#EFF6EF] p-4 space-y-1">
                <div className="text-xs font-bold text-[#214C38]">II ეტაპი</div>
                <div className="font-semibold text-sm text-[#214C38]">ტექსტის გააზრება</div>
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  {activeSim.questionCount} კითხვა ·{' '}
                  {activeSim.comprehensionTimeMinutes > 0
                    ? `${activeSim.comprehensionTimeMinutes} წუთი`
                    : 'საერთო დრო'}
                </div>
              </div>
              <div className="rounded-xl border border-[#BDD9D4] bg-[#EFF7F6] p-4 space-y-1">
                <div className="text-xs font-bold text-[#1F564F]">III ეტაპი</div>
                <div className="font-semibold text-sm text-[#214C38]">თემის წერა</div>
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  მაქს. {activeSim.essayMaxScore} ქულა ·{' '}
                  {activeSim.essayTimeMinutes > 0
                    ? `${activeSim.essayTimeMinutes} წუთი`
                    : 'საერთო დრო'}
                </div>
              </div>
            </div>

            {!user && (
              <div className="rounded-xl bg-[#FDF6E7] border border-[#ECD6A4] p-4 text-xs text-[#6D4710] flex flex-wrap items-center justify-between gap-2">
                <span>
                  ავტორიზაციის გარეშე თემის ნაშრომი არ შეინახება ადმინისტრატორის შეფასებისთვის.
                </span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="font-semibold underline underline-offset-2"
                >
                  შესვლა
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startSimulation(false)}
                className="flex-1 py-3 px-6 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                გამოცდის დაწყება <ArrowRight size={16} />
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => startSimulation(true)}
                  className="py-3 px-4 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs font-medium text-[#4A574D] inline-flex items-center gap-1.5"
                >
                  <RotateCcw size={14} /> თავიდან დაწყება
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. ACTIVE STRICTLY SEQUENTIAL 3-PART SESSION
  // =========================================================================
  if (activeSim && started) {
    const stageLimitMin =
      stage === 1
        ? activeSim.editingTimeMinutes
        : stage === 2
          ? activeSim.comprehensionTimeMinutes
          : activeSim.essayTimeMinutes;
    const stageElapsed = stage === 1 ? stage1Sec : stage === 2 ? stage2Sec : stage3Sec;
    const stageRemainSec = stageLimitMin > 0 ? Math.max(0, stageLimitMin * 60 - stageElapsed) : null;

    const totalLimitMin = activeSim.totalTimeMinutes;
    const totalElapsed = stage1Sec + stage2Sec + stage3Sec;
    const totalRemainSec = totalLimitMin > 0 ? Math.max(0, totalLimitMin * 60 - totalElapsed) : null;

    const overallPct = stage === 1 ? 33 : stage === 2 ? 66 : 100;

    return (
      <div className="relative space-y-5 animate-prepex-in">
        <AmbientPageOrnaments tone="focused" />
        {/* Persistent Progress & Timer Header */}
        <div className="sticky top-16 z-20 rounded-2xl bg-[#FBF8F0]/95 backdrop-blur border border-[#D8DACD] p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[#6E7A70] truncate">{activeSim.title}</div>
              <div className="font-semibold text-sm text-[#214C38]">
                {stage === 1
                  ? 'I ეტაპი: ტექსტის რედაქტირება'
                  : stage === 2
                    ? 'II ეტაპი: ტექსტის გააზრება'
                    : 'III ეტაპი: თემის წერა'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              {stageRemainSec !== null && (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors ${
                    stageRemainSec < 120
                      ? 'bg-[#FCEFEE] border-[#EABAB8] text-[#992F2B] animate-prepex-timer-warn'
                      : 'bg-white border-[#E1E2D7] text-[#214C38]'
                  }`}
                >
                  <Clock size={15} />
                  <span>ეტაპი: {formatDuration(stageRemainSec)}</span>
                </div>
              )}
              {totalRemainSec !== null && (
                <div className="text-xs text-[#5F6C62] font-medium">
                  სულ დარჩა: {formatDuration(totalRemainSec)}
                </div>
              )}
            </div>
          </div>

          {/* 3-Step Locked Stepper */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {[
              { n: 1 as const, label: 'I. რედაქტირება' },
              { n: 2 as const, label: 'II. გააზრება' },
              { n: 3 as const, label: 'III. თემა' },
            ].map((s) => {
              const isDone = stage > s.n;
              const isActive = stage === s.n;
              return (
                <div
                  key={s.n}
                  className={`rounded-xl px-1.5 sm:px-3 py-2 text-[10px] sm:text-xs font-medium flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors min-w-0 ${
                    isDone
                      ? 'bg-[#EAF5EF] border-[#9AD0B3] text-[#1C4A36]'
                      : isActive
                        ? 'bg-[#347653] border-[#347653] text-white'
                        : 'bg-white border-[#E1E2D7] text-[#8B958C]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 size={12} className="shrink-0" />
                  ) : !isActive ? (
                    <Lock size={11} className="shrink-0" />
                  ) : null}
                  <span className="truncate">{s.label}</span>
                </div>
              );
            })}
          </div>

          <div className="h-1.5 w-full rounded-full bg-[#E6ECE2] overflow-hidden">
            <div
              className="h-full bg-[#347653] animate-prepex-sheen transition-all duration-500"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
            {error}
          </div>
        )}
        {stageNotice && (
          <div className="rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] px-4 py-3 text-sm text-[#20543E] flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{stageNotice}</span>
          </div>
        )}

        {/* STAGE 1: FULL TEXT EDITING */}
        {stage === 1 && (
          <div key="stage-1" className="animate-prepex-stage rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A5A16]">
                <FileEdit size={14} /> I ნაწილი — ტექსტის რედაქტირება
              </div>
              <p className="text-sm text-[#4A574D] leading-relaxed">
                {activeSim.editingInstruction ||
                  'ყურადღებით წაიკითხე ტექსტი და გაასწორე მასში დაშვებული ყველა შეცდომა უშუალოდ ტექსტის ველში.'}
              </p>
            </div>

            <textarea
              rows={12}
              value={stage1Text}
              onChange={(e) => setStage1Text(e.target.value)}
              className="w-full p-5 rounded-2xl border border-[#E6D1A8] bg-[#FCF9F0] font-editorial text-[16px] leading-[1.9] text-[#214C38] outline-none focus:border-[#8A5A16]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E7A70]">
                <span>{countWords(stage1Text)} სიტყვა</span>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('დავაბრუნო საწყისი გასარედაქტირებელი ტექსტი?')) {
                      setStage1Text(activeSim.editingOriginalText || '');
                    }
                  }}
                  className="text-[#8A5A16] hover:underline inline-flex items-center gap-1"
                >
                  <RotateCcw size={12} /> საწყის ტექსტზე დაბრუნება
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                {user && attemptId && (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => saveCurrentStageDraft(true)}
                    className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs font-medium text-[#214C38] inline-flex items-center gap-1.5"
                  >
                    <Save size={14} /> {savingDraft ? 'ინახება...' : 'შენახვა'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => advanceToStage(2)}
                  className="w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  დასრულება და გააზრებაზე გადასვლა <ArrowRight size={16} className="shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: TEXT COMPREHENSION (SPLIT STICKY READING PANE) */}
        {stage === 2 && (
          <div key="stage-2" className="animate-prepex-stage grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Reading Pane */}
            <div className="lg:col-span-6 lg:sticky lg:top-52 rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden">
              {activeSim.compCoverUrl && (
                <AdaptiveCover
                  src={activeSim.compCoverUrl}
                  alt={activeSim.compTextTitle || activeSim.title}
                  mode="full"
                  fullMaxHeightClass="max-h-[45vh] sm:max-h-[340px]"
                />
              )}
              <div className="p-6 space-y-3 max-h-[65vh] overflow-y-auto">
                <div className="text-xs font-semibold text-[#347653]">
                  II ნაწილი — საკითხავი ტექსტი
                </div>
                {activeSim.compTextTitle && (
                  <h2 className="font-editorial text-xl font-bold text-[#214C38]">
                    {activeSim.compTextTitle}
                  </h2>
                )}
                {activeSim.compAuthorName && (
                  <div className="text-xs text-[#6E7A70]">{activeSim.compAuthorName}</div>
                )}
                <div className="font-editorial text-[15px] leading-[1.85] text-[#28332A] whitespace-pre-wrap pt-2 border-t border-[#ECEEE6]">
                  {activeSim.compMainText}
                </div>
              </div>
            </div>

            {/* Questions Pane */}
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 flex items-center justify-between text-xs text-[#4A574D]">
                <span className="font-semibold text-[#214C38]">
                  ტექსტის გააზრების კითხვები
                </span>
                <span className="tabular-nums font-medium">
                  პასუხი გაცემულია: {answeredStage2Count} / {activeSim.compQuestions.length}
                </span>
              </div>

              {activeSim.compQuestions.map((q, qIdx) => {
                const selected = stage2Answers[q.id] || [];
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#6E7A70] tabular-nums">
                        კითხვა {qIdx + 1} · {q.points} ქულა
                      </span>
                      {q.skillTag && (
                        <span className="rounded-full bg-[#EEF4EC] px-2.5 py-0.5 text-[11px] font-medium text-[#214C38]">
                          {q.skillTag}
                        </span>
                      )}
                    </div>
                    <h3 className="font-semibold text-[15px] text-[#214C38] leading-snug">
                      {q.prompt}
                    </h3>
                    <div className="space-y-2">
                      {q.options.map((opt, oi) => {
                        const checked = selected.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => selectCompOption(q.id, opt.id)}
                            className={`w-full text-left rounded-xl border px-4 py-3 text-sm transition-colors flex items-start gap-3 ${
                              checked
                                ? 'border-[#347653] bg-[#F2F6F2] text-[#214C38] font-medium'
                                : 'border-[#E1E2D7] bg-white text-[#2F3B31] hover:border-[#A5BAA8]'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 shrink-0 rounded-full border flex items-center justify-center text-xs font-bold mt-0.5 ${
                                checked
                                  ? 'border-[#347653] bg-[#347653] text-white'
                                  : 'border-[#B8C4BA] bg-white text-[#214C38]'
                              }`}
                            >
                              {getGeorgianOptionLetter(oi)}
                            </span>
                            <span className="leading-snug flex-1 break-words">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 flex flex-wrap items-center justify-between gap-3">
                {user && attemptId ? (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => saveCurrentStageDraft(true)}
                    className="px-4 py-2.5 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs font-medium text-[#214C38] inline-flex items-center gap-1.5"
                  >
                    <Save size={14} /> შენახვა
                  </button>
                ) : (
                  <span className="text-xs text-[#6E7A70] tabular-nums">
                    {answeredStage2Count} / {activeSim.compQuestions.length} შევსებული
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => advanceToStage(3)}
                  className="w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  დასრულება და თემაზე გადასვლა <ArrowRight size={16} className="shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: ESSAY WRITING */}
        {stage === 3 && (
          <div key="stage-3" className="animate-prepex-stage space-y-5">
            <div className="rounded-2xl bg-white border border-[#BDD9D4] p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F564F]">
                    <PenLine size={14} /> III ნაწილი — თემის წერა
                  </div>
                  <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#214C38]">
                    {activeSim.essayTitle}
                  </h2>
                </div>
                <span className="rounded-full bg-[#EFF7F6] border border-[#BDD9D4] px-3.5 py-1 text-xs font-bold text-[#1F564F] tabular-nums shrink-0">
                  მაქს. {activeSim.essayMaxScore} ქულა
                </span>
              </div>

              <p className="text-[15px] text-[#2F3B31] leading-relaxed whitespace-pre-wrap">
                {activeSim.essayPrompt}
              </p>

              {activeSim.essayInstructions && (
                <div className="rounded-xl bg-[#F4F9F8] border border-[#D4E7E4] p-4 text-xs sm:text-sm text-[#314E4A] whitespace-pre-wrap">
                  <div className="font-semibold mb-1">ინსტრუქცია</div>
                  {activeSim.essayInstructions}
                </div>
              )}

              {activeSim.essayCriteria && (
                <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-4 text-xs text-[#4A574D] whitespace-pre-wrap">
                  <div className="font-semibold text-[#214C38] mb-1">შეფასების კრიტერიუმები</div>
                  {activeSim.essayCriteria}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E7A70]">
                <span className="font-semibold text-[#214C38]">შენი ნაშრომი</span>
                <span className="tabular-nums">
                  {countWords(stage3EssayText)} სიტყვა · {stage3EssayText.length} სიმბოლო
                  {savedDraftAt ? ` · შენახულია` : ''}
                </span>
              </div>

              <textarea
                rows={16}
                value={stage3EssayText}
                onChange={(e) => setStage3EssayText(e.target.value)}
                placeholder="დაიწყე შენი არგუმენტირებული თემის წერა აქ..."
                className="w-full p-5 rounded-2xl border border-[#E1E2D7] bg-[#FCFBF7] font-editorial text-[16px] leading-[1.9] text-[#214C38] outline-none focus:border-[#1F564F]"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {user && attemptId ? (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => saveCurrentStageDraft(true)}
                    className="px-4 py-2.5 rounded-xl border border-[#BDD9D4] bg-[#EFF7F6] hover:bg-[#E1F1EF] text-xs font-semibold text-[#1F564F] inline-flex items-center gap-1.5"
                  >
                    <Save size={14} /> {savingDraft ? 'ინახება...' : 'ნაშრომის შენახვა'}
                  </button>
                ) : (
                  <span className="text-xs text-[#8A5A16]">
                    სტუმრის რეჟიმი — თემა არ გადაეგზავნება ადმინისტრატორს შესაფასებლად.
                  </span>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleFinalSubmit(false)}
                  className="w-full sm:w-auto justify-center px-7 py-3 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <CheckCircle2 size={16} />
                  {submitting ? 'ბარდება...' : 'გამოცდის ჩაბარება'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. SIMULATIONS LIST & MY ATTEMPTS
  // =========================================================================
  return (
    <div className="relative space-y-8 animate-prepex-in">
      <AmbientPageOrnaments tone="focused" />
      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="h-56 rounded-2xl bg-[#E8EDE8] animate-pulse" />
          <div className="h-56 rounded-2xl bg-[#E8EDE8] animate-pulse" />
        </div>
      ) : simulations.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center space-y-2">
          <ClipboardCheck size={30} className="mx-auto text-[#A5BAA8]" />
          <p className="font-medium text-[#214C38]">გამოქვეყნებული სრული სიმულაცია ჯერ არ არის</p>
          <p className="text-sm text-[#6E7A70]">
            ადმინისტრატორს შეუძლია შექმნას სამნაწილიანი სიმულაცია მართვის პანელიდან.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {simulations.map((sim, idx) => (
            <div
              key={sim.id}
              className="group prepex-card-hover animate-prepex-in rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden flex flex-col justify-between hover:border-[#347653]"
              style={{ animationDelay: `${Math.min(idx, 6) * 60}ms` }}
            >
              <div>
                {sim.compCoverUrl && (
                  <AdaptiveCover
                    src={sim.compCoverUrl}
                    alt={sim.title}
                    mode="card"
                    hoverZoom
                    className="aspect-[16/9] w-full"
                  />
                )}
                <div className="p-4 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                    <span className="rounded-full bg-[#FCF7EB] border border-[#E6D1A8] px-2.5 py-0.5 text-[#8A5A16]">
                      I. რედაქტირება
                    </span>
                    <span className="rounded-full bg-[#EFF6EF] border border-[#C3DEC5] px-2.5 py-0.5 text-[#214C38]">
                      II. გააზრება ({sim.questionCount})
                    </span>
                    <span className="rounded-full bg-[#EFF7F6] border border-[#BDD9D4] px-2.5 py-0.5 text-[#1F564F]">
                      III. თემა ({sim.essayMaxScore} ქ.)
                    </span>
                  </div>
                  <h2 className="font-editorial text-xl font-bold text-[#214C38]">{sim.title}</h2>
                  <p className="text-sm text-[#5F6C62] leading-relaxed">{sim.description}</p>
                </div>
              </div>

              <div className="px-4 pb-4 sm:px-6 sm:pb-6 pt-2 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#6E7A70] inline-flex items-center gap-1.5 tabular-nums">
                  <Clock size={13} />
                  {sim.totalTimeMinutes > 0
                    ? `სულ ${sim.totalTimeMinutes} წუთი`
                    : 'დროის ლიმიტის გარეშე'}
                </div>
                <button
                  type="button"
                  onClick={() => openSimulation(sim.id)}
                  className="px-5 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  დაწყება <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Authenticated student's past simulation attempts */}
      {user && myAttempts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-editorial text-xl font-bold text-[#214C38]">
            ჩემი ჩაბარებული სიმულაციები
          </h2>
          <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F7F5EC] border-b border-[#E1E2D7] text-xs text-[#4A574D]">
                  <th className="py-3 px-4 font-semibold">სიმულაცია</th>
                  <th className="py-3 px-4 font-semibold">II. გააზრება</th>
                  <th className="py-3 px-4 font-semibold">III. თემა</th>
                  <th className="py-3 px-4 font-semibold">სტატუსი</th>
                  <th className="py-3 px-4 font-semibold">თარიღი</th>
                  <th className="py-3 px-4 font-semibold text-right">მოქმედება</th>
                </tr>
              </thead>
              <tbody>
                {myAttempts.map((a) => (
                  <tr key={a.id} className="border-b last:border-b-0 border-[#ECEEE6]">
                    <td className="py-3 px-4 font-medium text-[#214C38]">{a.simulationTitle}</td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {a.stage2Score} / {a.stage2MaxScore}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {a.essayScore !== null
                        ? `${a.essayScore} / ${a.essayMaxScore}`
                        : `— / ${a.essayMaxScore}`}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                          a.status === 'graded'
                            ? 'bg-[#EAF5EF] border-[#C6E4D3] text-[#20543E]'
                            : 'bg-[#FDF6E7] border-[#ECD6A4] text-[#8A5A16]'
                        }`}
                      >
                        {SIM_ATTEMPT_STATUS_LABELS[a.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#778278] tabular-nums whitespace-nowrap">
                      {a.submittedAt ? formatGeorgianDate(a.submittedAt) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openPastAttempt(a.id)}
                        className="text-xs font-semibold text-[#347653] hover:underline whitespace-nowrap"
                      >
                        შედეგის ნახვა
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
