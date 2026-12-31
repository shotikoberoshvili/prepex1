import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  FileEdit,
  Lock,
  PenLine,
  Play,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatGeorgianDate } from '../lib/api';
import type {
  SimAttemptResult,
  SimAttemptSession,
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

const ACTIVE_SIM_STORAGE_KEY = 'prepex_active_sim_id';

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(rem)}`;
  return `${pad(mins)}:${pad(rem)}`;
}

function getActiveSimFromUrlOrStorage(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('sim');
    if (fromUrl) return fromUrl;
    return window.sessionStorage.getItem(ACTIVE_SIM_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setActiveSimUrlAndStorage(simId: string | null) {
  try {
    const url = new URL(window.location.href);
    if (simId) {
      url.searchParams.set('sim', simId);
      window.sessionStorage.setItem(ACTIVE_SIM_STORAGE_KEY, simId);
    } else {
      url.searchParams.delete('sim');
      window.sessionStorage.removeItem(ACTIVE_SIM_STORAGE_KEY);
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // ignore storage/history restrictions
  }
}

function qIdxKey(simId: string) {
  return `prepex_sim_qidx_${simId}`;
}

function guestDraftKey(simId: string) {
  return `prepex_sim_guest_${simId}`;
}

export function ExamSimulationRunner({
  user,
  onActivityRecorded,
  onOpenAuth,
}: ExamSimulationRunnerProps) {
  const [simulations, setSimulations] = useState<SimulationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  const [activeSim, setActiveSim] = useState<SimulationDetail | null>(null);
  const [started, setStarted] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);

  // Stage inputs
  const [stage1Text, setStage1Text] = useState('');
  const [stage2Answers, setStage2Answers] = useState<Record<string, string[]>>({});
  const [stage3EssayText, setStage3EssayText] = useState('');
  const [savedDraftAt, setSavedDraftAt] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [autoSaveDirty, setAutoSaveDirty] = useState(false);

  // Shared server-authoritative countdown timer
  const [deadlineMs, setDeadlineMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stage1Sec, setStage1Sec] = useState(0);
  const [stage2Sec, setStage2Sec] = useState(0);
  const [stage3Sec, setStage3Sec] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SimAttemptResult | null>(null);
  const [resultTab, setResultTab] = useState<'editing' | 'comprehension' | 'essay'>('editing');

  const autoSubmitLock = useRef(false);
  const didTryAutoResume = useRef(false);
  const latestStateRef = useRef({
    activeSim: null as SimulationDetail | null,
    started: false,
    attemptId: null as string | null,
    stage: 1 as 1 | 2 | 3,
    stage1Text: '',
    stage2Answers: {} as Record<string, string[]>,
    stage3EssayText: '',
    stage1Sec: 0,
    stage2Sec: 0,
    stage3Sec: 0,
    deadlineMs: null as number | null,
  });

  useEffect(() => {
    latestStateRef.current = {
      activeSim,
      started,
      attemptId,
      stage,
      stage1Text,
      stage2Answers,
      stage3EssayText,
      stage1Sec,
      stage2Sec,
      stage3Sec,
      deadlineMs,
    };
  }, [
    activeSim,
    started,
    attemptId,
    stage,
    stage1Text,
    stage2Answers,
    stage3EssayText,
    stage1Sec,
    stage2Sec,
    stage3Sec,
    deadlineMs,
  ]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ simulations: SimulationSummary[] }>('/api/simulations');
      setSimulations(res.simulations);
      return res.simulations;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სიმულაციების ჩატვირთვა ვერ მოხერხდა.');
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const resumeSimulationFromSession = useCallback(
    async (sim: SimulationDetail) => {
      if (user) {
        const res = await apiRequest<{ attempt: SimAttemptSession }>(
          `/api/simulations/${sim.id}/start`,
          {
            method: 'POST',
            body: JSON.stringify({ forceNew: false }),
          }
        );
        const a = res.attempt;
        setAttemptId(a.id);
        setStage(a.currentStage);
        setStage1Text(a.stage1Text ?? '');
        setStage2Answers(a.stage2Answers || {});
        setStage3EssayText(a.stage3EssayText || '');
        setStage1Sec(a.stage1TimeSec || 0);
        setStage2Sec(a.stage2TimeSec || 0);
        setStage3Sec(a.stage3TimeSec || 0);
        setSavedDraftAt(a.stage3SavedAt || null);
        if (typeof a.remainingSec === 'number') {
          setDeadlineMs(Date.now() + a.remainingSec * 1000);
        } else if (sim.totalTimeMinutes > 0) {
          setDeadlineMs(Date.now() + sim.totalTimeMinutes * 60 * 1000);
        } else {
          setDeadlineMs(null);
        }
        try {
          const savedIdx = Number(window.sessionStorage.getItem(qIdxKey(sim.id)) || 0);
          if (Number.isFinite(savedIdx) && savedIdx >= 0 && savedIdx < sim.compQuestions.length) {
            setActiveQuestionIdx(savedIdx);
          } else {
            setActiveQuestionIdx(0);
          }
        } catch {
          setActiveQuestionIdx(0);
        }
        setNowMs(Date.now());
        setStarted(true);
        setActiveSimUrlAndStorage(sim.id);
        if (a.currentStage > 1 || (a.stage1Text && a.stage1Text.trim().length > 0)) {
          setStageNotice(`გაგრძელდა შენახული სიმულაცია — ${a.currentStage}-ლი ეტაპიდან.`);
          window.setTimeout(() => setStageNotice(null), 4000);
        }
      } else {
        try {
          const raw = window.sessionStorage.getItem(guestDraftKey(sim.id));
          if (raw) {
            const parsed = JSON.parse(raw) as {
              stage?: 1 | 2 | 3;
              stage1Text?: string;
              stage2Answers?: Record<string, string[]>;
              stage3EssayText?: string;
              stage1Sec?: number;
              stage2Sec?: number;
              stage3Sec?: number;
              deadlineMs?: number | null;
              activeQuestionIdx?: number;
            };
            setAttemptId(null);
            setStage(parsed.stage || 1);
            setStage1Text(parsed.stage1Text || '');
            setStage2Answers(parsed.stage2Answers || {});
            setStage3EssayText(parsed.stage3EssayText || '');
            setStage1Sec(parsed.stage1Sec || 0);
            setStage2Sec(parsed.stage2Sec || 0);
            setStage3Sec(parsed.stage3Sec || 0);
            setActiveQuestionIdx(parsed.activeQuestionIdx || 0);
            setDeadlineMs(
              typeof parsed.deadlineMs === 'number'
                ? parsed.deadlineMs
                : sim.totalTimeMinutes > 0
                  ? Date.now() + sim.totalTimeMinutes * 60 * 1000
                  : null
            );
            setNowMs(Date.now());
            setStarted(true);
            setActiveSimUrlAndStorage(sim.id);
            return;
          }
        } catch {
          // ignore
        }
        setStarted(false);
      }
    },
    [user]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await loadOverview();
      if (cancelled || didTryAutoResume.current) return;
      didTryAutoResume.current = true;

      const targetId = getActiveSimFromUrlOrStorage();
      if (!targetId) return;
      const match = list.find((s) => s.id === targetId);
      if (!match) {
        setActiveSimUrlAndStorage(null);
        return;
      }
      try {
        const res = await apiRequest<{ simulation: SimulationDetail }>(`/api/simulations/${targetId}`);
        if (cancelled) return;
        setActiveSim(res.simulation);
        if (match.inProgress || !user) {
          await resumeSimulationFromSession(res.simulation);
        }
      } catch {
        setActiveSimUrlAndStorage(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadOverview, resumeSimulationFromSession, user]);

  // Keep guest drafts in sessionStorage so refresh doesn't lose progress
  useEffect(() => {
    if (!activeSim || !started || result || user) return;
    try {
      window.sessionStorage.setItem(
        guestDraftKey(activeSim.id),
        JSON.stringify({
          stage,
          stage1Text,
          stage2Answers,
          stage3EssayText,
          stage1Sec,
          stage2Sec,
          stage3Sec,
          deadlineMs,
          activeQuestionIdx,
        })
      );
    } catch {
      // ignore
    }
  }, [
    activeSim,
    started,
    result,
    user,
    stage,
    stage1Text,
    stage2Answers,
    stage3EssayText,
    stage1Sec,
    stage2Sec,
    stage3Sec,
    deadlineMs,
    activeQuestionIdx,
  ]);

  // Save current comprehension question index on change
  useEffect(() => {
    if (!activeSim || !started || stage !== 2) return;
    try {
      window.sessionStorage.setItem(qIdxKey(activeSim.id), String(activeQuestionIdx));
    } catch {
      // ignore
    }
  }, [activeSim, started, stage, activeQuestionIdx]);

  // 1-second clock tick for shared countdown timer + per-stage elapsed tracking
  useEffect(() => {
    if (!activeSim || !started || result) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
      if (stage === 1) setStage1Sec((s) => s + 1);
      else if (stage === 2) setStage2Sec((s) => s + 1);
      else setStage3Sec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSim, started, result, stage]);

  const totalRemainSec = useMemo(() => {
    if (deadlineMs === null) return null;
    return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
  }, [deadlineMs, nowMs]);

  const saveDraftToServer = useCallback(
    async (showFeedback = false) => {
      const snap = latestStateRef.current;
      if (!snap.activeSim || !user || !snap.attemptId || !snap.started) return;
      if (showFeedback) setSavingDraft(true);
      try {
        const res = await apiRequest<{
          savedAt: string;
          remainingSec?: number | null;
          expired?: boolean;
        }>(`/api/simulations/${snap.activeSim.id}/save-stage`, {
          method: 'POST',
          body: JSON.stringify({
            attemptId: snap.attemptId,
            stage1Text: snap.stage1Text,
            stage1TimeSec: snap.stage1Sec,
            stage2Answers: snap.stage2Answers,
            stage2TimeSec: snap.stage2Sec,
            stage3EssayText: snap.stage3EssayText,
            stage3TimeSec: snap.stage3Sec,
          }),
        });
        setSavedDraftAt(res.savedAt);
        setAutoSaveDirty(false);
        if (typeof res.remainingSec === 'number') {
          setDeadlineMs(Date.now() + res.remainingSec * 1000);
        }
        if (showFeedback) {
          setStageNotice('ნაშრომის მონახაზი შენახულია.');
          window.setTimeout(() => setStageNotice(null), 3000);
        }
      } catch (err) {
        if (showFeedback) {
          setError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.');
        }
      } finally {
        if (showFeedback) setSavingDraft(false);
      }
    },
    [user]
  );

  // Debounced auto-save when answers/text change so refresh never loses work
  useEffect(() => {
    if (!started || result || !user || !attemptId || !autoSaveDirty) return;
    const t = window.setTimeout(() => {
      saveDraftToServer(false);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [started, result, user, attemptId, autoSaveDirty, stage1Text, stage2Answers, stage3EssayText, saveDraftToServer]);

  // Best-effort save on tab hide / page refresh
  useEffect(() => {
    if (!started || result || !user || !attemptId) return;
    const onUnload = () => {
      const snap = latestStateRef.current;
      if (!snap.activeSim || !snap.attemptId) return;
      const payload = JSON.stringify({
        attemptId: snap.attemptId,
        stage1Text: snap.stage1Text,
        stage1TimeSec: snap.stage1Sec,
        stage2Answers: snap.stage2Answers,
        stage2TimeSec: snap.stage2Sec,
        stage3EssayText: snap.stage3EssayText,
        stage3TimeSec: snap.stage3Sec,
      });
      try {
        fetch(`/api/simulations/${snap.activeSim.id}/save-stage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
          credentials: 'same-origin',
        });
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', onUnload);
    return () => window.removeEventListener('pagehide', onUnload);
  }, [started, result, user, attemptId]);

  const handleFinalSubmit = useCallback(
    async (skipConfirm = false) => {
      const snap = latestStateRef.current;
      if (!snap.activeSim || submitting) return;
      if (!skipConfirm) {
        const ok = window.confirm(
          'დარწმუნებული ხარ, რომ გსურს ნაშრომის ჩაბარება? ჩაბარების შემდეგ პასუხების შეცვლა შეუძლებელი იქნება.'
        );
        if (!ok) return;
      }
      setSubmitting(true);
      setError(null);
      try {
        const res = await apiRequest<{ result: SimAttemptResult }>(
          `/api/simulations/${snap.activeSim.id}/submit`,
          {
            method: 'POST',
            body: JSON.stringify({
              attemptId: snap.attemptId,
              stage1Text: snap.stage1Text,
              stage1TimeSec: snap.stage1Sec,
              stage2Answers: snap.stage2Answers,
              stage2TimeSec: snap.stage2Sec,
              stage3EssayText: snap.stage3EssayText,
              stage3TimeSec: snap.stage3Sec,
              totalTimeSec: snap.stage1Sec + snap.stage2Sec + snap.stage3Sec,
            }),
          }
        );
        setActiveSimUrlAndStorage(null);
        try {
          window.sessionStorage.removeItem(qIdxKey(snap.activeSim.id));
          window.sessionStorage.removeItem(guestDraftKey(snap.activeSim.id));
        } catch {
          // ignore
        }
        setResult(res.result);
        setResultTab('editing');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (user) {
          onActivityRecorded();
          loadOverview();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'გამოცდის ჩაბარება ვერ მოხერხდა.');
        autoSubmitLock.current = false;
      } finally {
        setSubmitting(false);
      }
    },
    [submitting, user, onActivityRecorded, loadOverview]
  );

  // Auto-submit when shared exam countdown reaches 0
  useEffect(() => {
    if (!activeSim || !started || result || autoSubmitLock.current) return;
    if (totalRemainSec !== null && totalRemainSec <= 0) {
      autoSubmitLock.current = true;
      setStageNotice('საერთო საგამოცდო დრო ამოიწურა — ნაშრომი ავტომატურად ჩაბარდა.');
      handleFinalSubmit(true);
    }
  }, [totalRemainSec, activeSim, started, result, handleFinalSubmit]);

  useEffect(() => {
    autoSubmitLock.current = false;
  }, [activeSim?.id, started]);

  async function openSimulation(simId: string, directResume = false) {
    setLoading(true);
    setError(null);
    setStageNotice(null);
    try {
      const res = await apiRequest<{ simulation: SimulationDetail }>(`/api/simulations/${simId}`);
      setActiveSim(res.simulation);
      setResult(null);
      if (directResume) {
        await resumeSimulationFromSession(res.simulation);
      } else {
        setStarted(false);
        setAttemptId(null);
        setStage(1);
        setActiveQuestionIdx(0);
        setStage1Text('');
        setStage2Answers({});
        setStage3EssayText('');
        setStage1Sec(0);
        setStage2Sec(0);
        setStage3Sec(0);
        setDeadlineMs(null);
        setSavedDraftAt(null);
        setAutoSaveDirty(false);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სიმულაციის გახსნა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  async function startSimulation(forceNew = false) {
    if (!activeSim) return;
    if (forceNew && !window.confirm('დარწმუნებული ხარ, რომ გსურს თავიდან დაწყება? მიმდინარე შენახული პროგრესი წაიშლება.')) {
      return;
    }
    setError(null);
    setStageNotice(null);
    setAutoSaveDirty(false);
    autoSubmitLock.current = false;

    if (user) {
      try {
        const res = await apiRequest<{ attempt: SimAttemptSession }>(
          `/api/simulations/${activeSim.id}/start`,
          {
            method: 'POST',
            body: JSON.stringify({ forceNew }),
          }
        );
        const a = res.attempt;
        setAttemptId(a.id);
        setStage(a.currentStage);
        setStage1Text(a.stage1Text ?? '');
        setStage2Answers(a.stage2Answers || {});
        setStage3EssayText(a.stage3EssayText || '');
        setStage1Sec(a.stage1TimeSec || 0);
        setStage2Sec(a.stage2TimeSec || 0);
        setStage3Sec(a.stage3TimeSec || 0);
        setSavedDraftAt(a.stage3SavedAt || null);
        if (forceNew) {
          setActiveQuestionIdx(0);
          try {
            window.sessionStorage.removeItem(qIdxKey(activeSim.id));
          } catch {
            // ignore
          }
        }
        if (typeof a.remainingSec === 'number') {
          setDeadlineMs(Date.now() + a.remainingSec * 1000);
        } else if (activeSim.totalTimeMinutes > 0) {
          setDeadlineMs(Date.now() + activeSim.totalTimeMinutes * 60 * 1000);
        } else {
          setDeadlineMs(null);
        }
        if (!forceNew && a.currentStage > 1) {
          setStageNotice(`გაგრძელდა შენი შენახული სიმულაცია — ${a.currentStage}-ლი ეტაპიდან.`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'გამოცდის დაწყება ვერ მოხერხდა.');
        return;
      }
    } else {
      setAttemptId(null);
      setStage(1);
      setActiveQuestionIdx(0);
      setStage1Text('');
      setStage2Answers({});
      setStage3EssayText('');
      setStage1Sec(0);
      setStage2Sec(0);
      setStage3Sec(0);
      setSavedDraftAt(null);
      setDeadlineMs(
        activeSim.totalTimeMinutes > 0 ? Date.now() + activeSim.totalTimeMinutes * 60 * 1000 : null
      );
      try {
        window.sessionStorage.removeItem(guestDraftKey(activeSim.id));
      } catch {
        // ignore
      }
    }

    setNowMs(Date.now());
    setStarted(true);
    setActiveSimUrlAndStorage(activeSim.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function advanceToStage(next: 2 | 3) {
    if (!activeSim) return;

    if (next === 2) {
      const msg = stage1Text.trim()
        ? 'დაასრულე 1. რედაქტირება და გადახვიდე 2. პუბლიცისტური წერილის გააზრებაზე? ამ ეტაპზე უკან დაბრუნება შეუძლებელი იქნება.'
        : 'რედაქტირების ველი ცარიელია. მაინც გსურს გადასვლა 2. პუბლიცისტური წერილის გააზრებაზე?';
      if (!window.confirm(msg)) return;
    } else {
      const unanswered = activeSim.compQuestions.filter(
        (q) => (stage2Answers[q.id] || []).length === 0
      ).length;
      if (unanswered > 0) {
        setError(`შემდეგ ნაწილზე გადასასვლელად უპასუხე ყველა კითხვას (დარჩენილია ${unanswered}).`);
        return;
      }
      if (
        !window.confirm(
          'დაასრულე 2. პუბლიცისტური წერილის გააზრება და გადახვიდე 3. ტექსტის მიხედვით თემის დაწერაზე? უკან დაბრუნება შეუძლებელი იქნება.'
        )
      ) {
        return;
      }
    }

    if (user && attemptId) {
      try {
        const res = await apiRequest<{ remainingSec?: number | null }>(
          `/api/simulations/${activeSim.id}/save-stage`,
          {
            method: 'POST',
            body: JSON.stringify({
              attemptId,
              advanceTo: next,
              stage1Text,
              stage1TimeSec: stage1Sec,
              stage2Answers,
              stage2TimeSec: stage2Sec,
            }),
          }
        );
        if (typeof res.remainingSec === 'number') {
          setDeadlineMs(Date.now() + res.remainingSec * 1000);
        }
        setAutoSaveDirty(false);
      } catch {
        // Proceed smoothly; full payload is still saved on final submit
      }
    }

    setStage(next);
    if (next === 2) setActiveQuestionIdx(0);
    setStageNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function backToCatalog() {
    setResult(null);
    setActiveSim(null);
    setStarted(false);
    setDeadlineMs(null);
    setError(null);
    setStageNotice(null);
    setActiveSimUrlAndStorage(null);
    loadOverview();
  }

  function selectCompOption(questionId: string, optionId: string) {
    setStage2Answers((prev) => ({
      ...prev,
      [questionId]: [optionId],
    }));
    setAutoSaveDirty(true);
  }

  const answeredStage2Count = useMemo(() => {
    if (!activeSim) return 0;
    return activeSim.compQuestions.filter((q) => (stage2Answers[q.id] || []).length > 0).length;
  }, [activeSim, stage2Answers]);

  // =========================================================================
  // 1. UNIFIED RESULTS VIEW
  // =========================================================================
  if (result) {
    const editingScore = result.stage1Result?.score ?? result.stage1Score ?? 0;
    const editingMax = result.stage1Result?.maxScore ?? result.stage1MaxScore ?? 16;
    const totalMax = result.totalMaxScore ?? editingMax + result.stage2MaxScore + result.essayMaxScore;
    const isGraded = result.status === 'graded' && result.essayScore !== null;

    return (
      <div className="relative space-y-6 animate-prepex-in">
        <AmbientPageOrnaments tone="focused" />
        <button
          type="button"
          onClick={backToCatalog}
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
                დახარჯული დრო: {formatClock(result.totalTimeSec)}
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

            <div
              className={`inline-flex items-center gap-2 self-start rounded-full px-4 py-1.5 text-xs font-semibold border ${
                isGraded
                  ? 'bg-[#EAF5EF] border-[#9AD0B3] text-[#1C4A36]'
                  : 'bg-[#FDF6E7] border-[#ECD6A4] text-[#8A5A16]'
              }`}
            >
              {isGraded ? 'სამივე ნაწილი შეფასებულია' : 'თემის შეფასებას ელოდება'}
            </div>
          </div>

          {/* 4-Card Unified Results Summary: 1. Editing / 2. Publicistic Comp / 3. Essay / Total */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-[#FCF7EB] border border-[#E6D1A8] p-5 space-y-1.5">
              <div className="text-xs font-semibold text-[#8A5A16] flex items-center gap-1.5">
                <FileEdit size={14} className="shrink-0" /> 1. რედაქტირება
              </div>
              <div className="font-editorial text-2xl font-bold text-[#214C38] tabular-nums">
                {editingScore} / {editingMax}
              </div>
              <div className="text-[11px] text-[#6E7A70] tabular-nums">
                {result.stage1Result
                  ? `+${result.stage1Result.rawEarned} · −${result.stage1Result.totalPenalty}`
                  : 'ავტომატური შეფასება'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#EFF6EF] border border-[#C3DEC5] p-5 space-y-1.5">
              <div className="text-xs font-semibold text-[#214C38] flex items-center gap-1.5">
                <BookOpenCheck size={14} className="shrink-0" /> 2. პუბლიცისტური წერილის გააზრება
              </div>
              <div className="font-editorial text-2xl font-bold text-[#214C38] tabular-nums">
                {result.stage2Score} / {result.stage2MaxScore}
              </div>
              <div className="text-[11px] text-[#6E7A70] tabular-nums">
                {result.stage2Percentage}% სწორი პასუხი
              </div>
            </div>

            <div className="rounded-2xl bg-[#EFF7F6] border border-[#BDD9D4] p-5 space-y-1.5">
              <div className="text-xs font-semibold text-[#1F564F] flex items-center gap-1.5">
                <PenLine size={14} className="shrink-0" /> 3. ტექსტის მიხედვით თემის დაწერა
              </div>
              <div className="font-editorial text-xl sm:text-2xl font-bold text-[#214C38] tabular-nums leading-tight">
                {isGraded ? `${result.essayScore} / ${result.essayMaxScore}` : 'მოლოდინში'}
              </div>
              <div className="text-[11px] text-[#6E7A70]">
                {isGraded
                  ? 'ადმინისტრატორის შეფასება'
                  : 'თემის შეფასებას ელოდება'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#EAF5EF] border-2 border-[#347653]/40 p-5 space-y-1.5">
              <div className="text-xs font-semibold text-[#1D4632] flex items-center gap-1.5">
                <ClipboardCheck size={14} className="shrink-0" /> საერთო შედეგი
              </div>
              <div className="font-editorial text-xl sm:text-2xl font-bold text-[#1D4632] tabular-nums leading-tight">
                {isGraded
                  ? `${result.totalScore} / ${totalMax}`
                  : 'მოლოდინში'}
              </div>
              <div className="text-[11px] text-[#2E5D40]">
                {isGraded
                  ? `საბოლოო ქულა (${totalMax}-დან)`
                  : `თემის შეფასებას ელოდება (მაქს. ${totalMax})`}
              </div>
            </div>
          </div>

          {!isGraded && (
            <div className="rounded-xl border border-[#ECD6A4] bg-[#FDF6E7] px-4 py-3 text-xs sm:text-sm text-[#6D4710]">
              თემა 0 ქულად არ ითვლება. რედაქტირების ({editingScore}/{editingMax}) და პუბლიცისტური წერილის გააზრების ({result.stage2Score}/{result.stage2MaxScore}) შედეგები უკვე შენახულია — საბოლოო ქულა {totalMax}-დან განახლდება ადმინისტრატორის შეფასებისთანავე.
            </div>
          )}

          {/* Result Navigation Tabs */}
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#EEF4EC] w-fit max-w-full">
            {[
              { id: 'editing', label: '1. რედაქტირება' },
              { id: 'comprehension', label: '2. პუბლიცისტური წერილის გააზრება' },
              { id: 'essay', label: '3. ტექსტის მიხედვით თემის დაწერა' },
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
                      სწორი გასწორება: +ქულა · არასწორი/ზედმეტი ცვლილება: −1 · გამოტოვებული შეცდომა: 0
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

            {result.editingErrors.length > 0 && (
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
                      {errItem.explanation && (
                        <p className="text-xs sm:text-sm text-[#4A574D] leading-relaxed">
                          {errItem.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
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
            {isGraded && (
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
    const summaryRow = simulations.find((s) => s.id === activeSim.id);
    const hasInProgress = Boolean(summaryRow?.inProgress);
    const totalMin =
      activeSim.totalTimeMinutes > 0
        ? activeSim.totalTimeMinutes
        : activeSim.editingTimeMinutes +
          activeSim.comprehensionTimeMinutes +
          activeSim.essayTimeMinutes;

    return (
      <div className="relative max-w-3xl mx-auto space-y-5 animate-prepex-in">
        <AmbientPageOrnaments tone="focused" />
        <button
          type="button"
          onClick={backToCatalog}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
        >
          <ArrowLeft size={16} /> ყველა სიმულაცია
        </button>

        <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden shadow-xs">
          {activeSim.compCoverUrl && (
            <AdaptiveCover
              src={activeSim.compCoverUrl}
              alt={activeSim.title}
              mode="full"
              fullMaxHeightClass="max-h-[42vh] sm:max-h-[360px]"
            />
          )}

          <div className="p-5 sm:p-8 space-y-6">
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

            {/* Shared Timer Info Banner */}
            <div className="rounded-xl bg-[#F4F8F2] border border-[#CBE0CC] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-[#214C38]">
                <Clock size={16} className="text-[#347653]" />
                საერთო საგამოცდო დრო:{' '}
                {totalMin > 0 ? `${totalMin} წუთი` : 'შეუზღუდავი'}
              </span>
              <span className="text-xs text-[#4F6155]">
                ერთიანი ტაიმერი იწყება დაწყებისას და არ ჩერდება გვერდის განახლებაზე
              </span>
            </div>

            {/* 3-Stage Roadmap */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E6D1A8] bg-[#FCF7EB] p-4 space-y-1">
                <div className="text-xs font-bold text-[#8A5A16]">ნაწილი 1</div>
                <div className="font-semibold text-sm text-[#214C38]">რედაქტირება</div>
                <div className="text-xs text-[#6E7A70] tabular-nums">მაქს. 16 ქულა</div>
              </div>
              <div className="rounded-xl border border-[#C3DEC5] bg-[#EFF6EF] p-4 space-y-1">
                <div className="text-xs font-bold text-[#214C38]">ნაწილი 2</div>
                <div className="font-semibold text-sm text-[#214C38]">პუბლიცისტური წერილის გააზრება</div>
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  {activeSim.questionCount} კითხვა · მაქს. 12 ქულა
                </div>
              </div>
              <div className="rounded-xl border border-[#BDD9D4] bg-[#EFF7F6] p-4 space-y-1">
                <div className="text-xs font-bold text-[#1F564F]">ნაწილი 3</div>
                <div className="font-semibold text-sm text-[#214C38]">ტექსტის მიხედვით თემის დაწერა</div>
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  მაქს. {activeSim.essayMaxScore} ქულა
                </div>
              </div>
            </div>

            {hasInProgress && summaryRow?.inProgress && (
              <div className="rounded-xl bg-[#EAF5EF] border border-[#9AD0B3] px-4 py-3 text-xs sm:text-sm text-[#1C4A36] flex flex-wrap items-center justify-between gap-2">
                <span>
                  გაქვს დაწყებული სიმულაცია ({summaryRow.inProgress.currentStage}-ლი ეტაპი).
                </span>
                {typeof summaryRow.inProgress.remainingSec === 'number' && (
                  <span className="font-bold tabular-nums">
                    დარჩენილი დრო: {formatClock(summaryRow.inProgress.remainingSec)}
                  </span>
                )}
              </div>
            )}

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
                {hasInProgress ? 'სიმულაციის გაგრძელება' : 'სიმულაციის დაწყება'}{' '}
                <ArrowRight size={16} />
              </button>
              {user && hasInProgress && (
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
  // 3. ACTIVE 3-STAGE EXAM SESSION WITH SHARED PERSISTENT TIMER
  // =========================================================================
  if (activeSim && started) {
    const totalQuestions = activeSim.compQuestions.length;
    const safeQIdx = Math.max(0, Math.min(totalQuestions - 1, activeQuestionIdx));
    const currentQ = activeSim.compQuestions[safeQIdx] ?? null;
    const currentSelected = currentQ ? stage2Answers[currentQ.id] || [] : [];
    const overallPct = stage === 1 ? 33 : stage === 2 ? 66 : 100;
    const isLowTime = totalRemainSec !== null && totalRemainSec < 300;

    return (
      <div className="relative space-y-5 animate-prepex-in">
        <AmbientPageOrnaments tone="focused" />

        {/* Persistent Shared Exam Timer & Progress Header */}
        <div className="sticky top-16 z-20 rounded-2xl bg-[#FBF8F0]/95 backdrop-blur border border-[#D8DACD] p-3.5 sm:p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-[#6E7A70] truncate">{activeSim.title}</div>
              <div className="font-semibold text-sm text-[#214C38]">
                {stage === 1
                  ? '1. რედაქტირება (16 ქ.)'
                  : stage === 2
                    ? '2. პუბლიცისტური წერილის გააზრება (12 ქ.)'
                    : `3. ტექსტის მიხედვით თემის დაწერა (${activeSim.essayMaxScore} ქ.)`}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {user && attemptId && (
                <span className="hidden sm:inline text-[11px] text-[#5F6C62]">
                  {savingDraft
                    ? 'ინახება...'
                    : savedDraftAt
                      ? 'პროგრესი შენახულია'
                      : autoSaveDirty
                        ? 'შესანახია...'
                        : ''}
                </span>
              )}
              {totalRemainSec !== null && (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold tabular-nums transition-colors ${
                    isLowTime
                      ? 'bg-[#FCEFEE] border-[#EABAB8] text-[#992F2B] animate-prepex-timer-warn'
                      : 'bg-white border-[#C8D9CA] text-[#1D4632]'
                  }`}
                >
                  <Clock size={15} className="shrink-0" />
                  <span>{formatClock(totalRemainSec)}</span>
                </div>
              )}
            </div>
          </div>

          {/* 3-Step Sequential Stepper */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
            {[
              { n: 1 as const, label: '1. რედაქტირება' },
              { n: 2 as const, label: '2. პუბლიცისტური გააზრება' },
              { n: 3 as const, label: '3. თემის დაწერა' },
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
              className="h-full bg-[#347653] transition-all duration-500"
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
            <AlertCircle size={16} className="shrink-0" />
            <span>{stageNotice}</span>
          </div>
        )}

        {/* STAGE 1: FULL ORIGINAL TEXT + ONE LARGE EDITING TEXTAREA (NO PER-ERROR UI) */}
        {stage === 1 && (
          <div key="stage-1" className="animate-prepex-stage space-y-5">
            <div className="rounded-2xl bg-white border border-[#E6D1A8] p-4 sm:p-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A5A16]">
                  <FileEdit size={14} /> 1. რედაქტირება (მაქს. 16 ქულა)
                </div>
                <span className="text-[11px] text-[#7A6B4A]">
                  გრამატიკა 8 · სტილისტიკა 2 · პუნქტუაცია 6
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#4A574D] leading-relaxed">
                {activeSim.editingInstruction ||
                  'ყურადღებით წაიკითხე ქვემოთ მოცემული ტექსტი და ქვედა ველში ჩაწერე მთლიანი, სრულად გასწორებული ვარიანტი.'}
              </p>

              <div className="rounded-xl border border-[#E8E0CB] bg-[#FCFBF5] p-4 sm:p-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8A5A16] mb-2">
                  საწყისი ტექსტი
                </div>
                <div className="font-editorial text-[15px] sm:text-[16px] leading-[1.9] text-[#214C38] whitespace-pre-wrap break-words select-text">
                  {activeSim.editingOriginalText}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="sim-stage1-textarea"
                  className="text-sm font-semibold text-[#214C38]"
                >
                  გასწორებული სრული ტექსტი
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        stage1Text.trim() &&
                        !window.confirm('ჩავსვა საწყისი ტექსტი და ჩავანაცვლო მიმდინარე ჩანაწერი?')
                      ) {
                        return;
                      }
                      setStage1Text(activeSim.editingOriginalText || '');
                      setAutoSaveDirty(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6D1A8] bg-[#FCF7EB] hover:bg-[#F5ECD5] px-3 py-1.5 text-xs font-medium text-[#7A5013]"
                  >
                    <Copy size={13} /> საწყისი ტექსტის ჩასმა
                  </button>
                </div>
              </div>

              <textarea
                id="sim-stage1-textarea"
                rows={12}
                value={stage1Text}
                onChange={(e) => {
                  setStage1Text(e.target.value);
                  setAutoSaveDirty(true);
                }}
                placeholder="ჩაწერე ან ჩასვი საწყისი ტექსტი და გაასწორე მასში დაშვებული ყველა შეცდომა..."
                className="w-full p-4 sm:p-5 rounded-2xl border border-[#C9D2C8] bg-[#FCFBF7] font-editorial text-[15px] sm:text-[16px] leading-[1.9] text-[#214C38] outline-none focus:border-[#347653]"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-[#6E7A70] tabular-nums">
                  {countWords(stage1Text)} სიტყვა · {stage1Text.length} სიმბოლო
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                  {user && attemptId && (
                    <button
                      type="button"
                      disabled={savingDraft}
                      onClick={() => saveDraftToServer(true)}
                      className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs font-medium text-[#214C38] inline-flex items-center gap-1.5"
                    >
                      <Save size={14} /> {savingDraft ? 'ინახება...' : 'შენახვა'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => advanceToStage(2)}
                    className="w-full sm:w-auto justify-center px-5 sm:px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    დასრულება და პუბლიცისტურ გააზრებაზე გადასვლა <ArrowRight size={16} className="shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: TEXT COMPREHENSION — STICKY PASSAGE + SEQUENTIAL SINGLE QUESTION */}
        {stage === 2 && (
          <div key="stage-2" className="animate-prepex-stage grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Reading Pane */}
            <div className="lg:col-span-6 lg:sticky lg:top-44 rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden">
              {activeSim.compCoverUrl && (
                <AdaptiveCover
                  src={activeSim.compCoverUrl}
                  alt={activeSim.compTextTitle || activeSim.title}
                  mode="full"
                  fullMaxHeightClass="max-h-[38vh] sm:max-h-[300px]"
                />
              )}
              <div className="p-5 sm:p-6 space-y-3 max-h-[65vh] overflow-y-auto">
                <div className="text-xs font-semibold text-[#347653]">
                  2. პუბლიცისტური წერილი
                </div>
                {activeSim.compTextTitle && (
                  <h2 className="font-editorial text-xl font-bold text-[#214C38]">
                    {activeSim.compTextTitle}
                  </h2>
                )}
                {activeSim.compAuthorName && (
                  <div className="text-xs text-[#6E7A70]">{activeSim.compAuthorName}</div>
                )}
                <div className="font-editorial text-[15px] leading-[1.85] text-[#28332A] whitespace-pre-wrap break-words pt-2 border-t border-[#ECEEE6]">
                  {activeSim.compMainText}
                </div>
              </div>
            </div>

            {/* Sequential Question Pane (One Question At A Time) */}
            <div className="lg:col-span-6 space-y-4">
              {/* Progress Bar + Numbered Navigation Dots */}
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#214C38]">
                    {totalQuestions > 0
                      ? `კითხვა ${safeQIdx + 1} / ${totalQuestions}`
                      : 'კითხვები არ არის დამატებული'}
                  </span>
                  <span className="tabular-nums font-medium text-[#4A574D]">
                    პასუხგაცემულია: {answeredStage2Count} / {totalQuestions}
                  </span>
                </div>

                {totalQuestions > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeSim.compQuestions.map((q, idx) => {
                      const isAnswered = (stage2Answers[q.id] || []).length > 0;
                      const isCurrent = idx === safeQIdx;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setActiveQuestionIdx(idx)}
                          className={`h-8 w-8 rounded-lg text-xs font-semibold tabular-nums border transition-colors ${
                            isCurrent
                              ? 'bg-[#347653] border-[#347653] text-white'
                              : isAnswered
                                ? 'bg-[#EAF5EF] border-[#9AD0B3] text-[#1C4A36]'
                                : 'bg-white border-[#E1E2D7] text-[#5B685E] hover:border-[#347653]/50'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {currentQ ? (
                <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#6E7A70] tabular-nums">
                      კითხვა {safeQIdx + 1} · {currentQ.points} ქულა
                    </span>
                    {currentQ.skillTag && (
                      <span className="rounded-full bg-[#EEF4EC] px-2.5 py-0.5 text-[11px] font-medium text-[#214C38]">
                        {currentQ.skillTag}
                      </span>
                    )}
                  </div>

                  <h3 className="font-semibold text-[16px] text-[#214C38] leading-snug">
                    {currentQ.prompt}
                  </h3>

                  <div className="space-y-2.5">
                    {currentQ.options.map((opt, oi) => {
                      const checked = currentSelected.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => selectCompOption(currentQ.id, opt.id)}
                          className={`w-full text-left rounded-xl border px-4 py-3.5 text-sm transition-colors flex items-start gap-3 ${
                            checked
                              ? 'border-[#347653] bg-[#EFF6F0] text-[#1D4632] font-medium'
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

                  {/* Sequential Prev / Next Navigation */}
                  <div className="pt-3 border-t border-[#ECEEE6] flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      disabled={safeQIdx === 0}
                      onClick={() => setActiveQuestionIdx((i) => Math.max(0, i - 1))}
                      className="px-4 py-2.5 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs sm:text-sm font-medium text-[#214C38] inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ArrowLeft size={15} /> წინა კითხვა
                    </button>

                    {safeQIdx < totalQuestions - 1 ? (
                      <button
                        type="button"
                        onClick={() => setActiveQuestionIdx((i) => Math.min(totalQuestions - 1, i + 1))}
                        className="px-5 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        შემდეგი კითხვა <ArrowRight size={15} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={totalQuestions > 0 && answeredStage2Count < totalQuestions}
                        onClick={() => advanceToStage(3)}
                        className="px-5 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        დასრულება და თემის დაწერაზე გადასვლა <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-[#E1E2D7] p-6 text-center text-sm text-[#6E7A70]">
                  ამ სიმულაციაში კითხვები ჯერ არ არის დამატებული.
                </div>
              )}

              {/* Bottom Stage Action Bar */}
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 flex flex-wrap items-center justify-between gap-3">
                {user && attemptId ? (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => saveDraftToServer(true)}
                    className="px-4 py-2 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs font-medium text-[#214C38] inline-flex items-center gap-1.5"
                  >
                    <Save size={14} /> {savingDraft ? 'ინახება...' : 'შენახვა'}
                  </button>
                ) : (
                  <span className="text-xs text-[#6E7A70] tabular-nums">
                    {answeredStage2Count} / {totalQuestions} შევსებული
                  </span>
                )}

                {totalQuestions > 0 && answeredStage2Count < totalQuestions ? (
                  <span className="text-xs font-medium text-[#7A6228] tabular-nums">
                    შემდეგ ნაწილზე გადასასვლელად უპასუხე ყველა კითხვას (დარჩენილია {totalQuestions - answeredStage2Count})
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => advanceToStage(3)}
                    className="px-4 py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    დასრულება და თემის დაწერაზე გადასვლა <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: LITERARY TEXT + ESSAY WRITING */}
        {stage === 3 && (
          <div key="stage-3" className="animate-prepex-stage grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Literary text reading pane */}
            <div className="lg:col-span-5 lg:sticky lg:top-44 rounded-2xl bg-white border border-[#BDD9D4] p-4 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F564F]">
                  <PenLine size={14} /> 3. მხატვრული ტექსტი და თემის პირობა
                </div>
                <span className="rounded-full bg-[#EFF7F6] border border-[#BDD9D4] px-3 py-0.5 text-xs font-bold text-[#1F564F] tabular-nums shrink-0">
                  მაქს. {activeSim.essayMaxScore} ქულა
                </span>
              </div>

              {activeSim.essayLiteraryText && activeSim.essayLiteraryText.trim().length > 0 && (
                <div className="rounded-xl bg-[#FCFBF7] border border-[#D4E7E4] p-4 sm:p-5 space-y-2">
                  {activeSim.essayLiteraryTitle && (
                    <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                      {activeSim.essayLiteraryTitle}
                    </h3>
                  )}
                  {activeSim.essayLiteraryAuthor && (
                    <div className="text-xs text-[#6E7A70]">{activeSim.essayLiteraryAuthor}</div>
                  )}
                  <div className="font-editorial text-[15px] leading-[1.85] text-[#28332A] whitespace-pre-wrap break-words pt-2 border-t border-[#E4EFEA]">
                    {activeSim.essayLiteraryText}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#214C38]">
                  {activeSim.essayTitle}
                </h2>
                <p className="text-sm text-[#2F3B31] leading-relaxed whitespace-pre-wrap">
                  {activeSim.essayPrompt}
                </p>
              </div>

              {activeSim.essayInstructions && (
                <div className="rounded-xl bg-[#F4F9F8] border border-[#D4E7E4] p-3.5 text-xs text-[#314E4A] whitespace-pre-wrap">
                  <div className="font-semibold mb-1">ინსტრუქცია</div>
                  {activeSim.essayInstructions}
                </div>
              )}

              {activeSim.essayCriteria && (
                <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-3.5 text-xs text-[#4A574D] whitespace-pre-wrap">
                  <div className="font-semibold text-[#214C38] mb-1">შეფასების კრიტერიუმები</div>
                  {activeSim.essayCriteria}
                </div>
              )}
            </div>

            {/* Essay writing textarea pane */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E7A70]">
                <span className="font-semibold text-sm text-[#214C38]">
                  3. ტექსტის მიხედვით თემის დაწერა
                </span>
                <span className="tabular-nums">
                  {countWords(stage3EssayText)} სიტყვა · {stage3EssayText.length} სიმბოლო
                  {savedDraftAt ? ' · შენახულია' : ''}
                </span>
              </div>

              <textarea
                rows={18}
                value={stage3EssayText}
                onChange={(e) => {
                  setStage3EssayText(e.target.value);
                  setAutoSaveDirty(true);
                }}
                placeholder="წაიკითხე მხატვრული ტექსტი და დაწერე შენი თემა აქ..."
                className="w-full p-4 sm:p-5 rounded-2xl border border-[#E1E2D7] bg-[#FCFBF7] font-editorial text-[15px] sm:text-[16px] leading-[1.9] text-[#214C38] outline-none focus:border-[#1F564F]"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {user && attemptId ? (
                  <button
                    type="button"
                    disabled={savingDraft}
                    onClick={() => saveDraftToServer(true)}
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
                  {submitting ? 'ბარდება...' : 'ნაშრომის ჩაბარება'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. SIMULATION CARD CATALOG
  // =========================================================================
  return (
    <div className="relative max-w-6xl mx-auto py-2 sm:py-6 space-y-6 animate-prepex-in">
      <AmbientPageOrnaments tone="focused" />

      <div className="text-center max-w-2xl mx-auto space-y-2.5 px-1">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#EEF5EF] border border-[#CDE0D0] px-4 py-1 text-xs font-semibold text-[#214C38]">
          <ClipboardCheck size={14} className="text-[#347653]" />
          <span>ეროვნული გამოცდის სრული ფორმატი — 60 ქულა</span>
        </div>
        <h1 className="font-editorial text-[clamp(1.7rem,4.5vw,2.4rem)] font-bold leading-tight text-[#214C38]">
          გამოცდის სიმულაცია
        </h1>
        <p className="text-sm sm:text-base text-[#4F5F54] leading-relaxed">
          აირჩიე სიმულაცია და გაიარე სამივე ნაწილი თანმიმდევრობით: 1. რედაქტირება (16 ქ.), 2. პუბლიცისტური წერილის გააზრება (12 ქ.) და 3. ტექსტის მიხედვით თემის დაწერა (32 ქ.).
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-96 rounded-2xl bg-[#E8EDE8] animate-pulse" />
          ))}
        </div>
      ) : simulations.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#DCE2D7] p-12 text-center space-y-2 max-w-xl mx-auto">
          <ClipboardCheck size={34} className="mx-auto text-[#A5BAA8]" />
          <h2 className="font-editorial text-xl font-bold text-[#214C38]">
            სიმულაციები ჯერ არ არის დამატებული
          </h2>
          <p className="text-sm text-[#6E7A70]">
            ადმინისტრატორის მიერ გამოქვეყნებული სრული გამოცდის ვარიანტები ავტომატურად გამოჩნდება აქ.
          </p>
        </div>
      ) : (
        <div
          className={`grid gap-5 ${
            simulations.length === 1
              ? 'grid-cols-1 max-w-md mx-auto'
              : simulations.length === 2
                ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {simulations.map((sim) => {
            const hasResume = Boolean(sim.inProgress);
            const totalMin =
              sim.totalTimeMinutes > 0
                ? sim.totalTimeMinutes
                : sim.editingTimeMinutes + sim.comprehensionTimeMinutes + sim.essayTimeMinutes;

            return (
              <article
                key={sim.id}
                className="group rounded-2xl bg-white border border-[#DCE2D7] overflow-hidden flex flex-col transition-all duration-200 hover:border-[#347653]/60 hover:shadow-[0_14px_34px_-22px_rgba(33,76,56,0.35)]"
              >
                {/* Cover Image or Illustrated Green/Cream Fallback */}
                <div className="relative">
                  {sim.compCoverUrl ? (
                    <AdaptiveCover
                      src={sim.compCoverUrl}
                      alt={sim.title}
                      mode="card"
                      className="aspect-[16/10] w-full"
                      hoverZoom
                    />
                  ) : (
                    <div className="aspect-[16/10] w-full bg-gradient-to-br from-[#214C38] via-[#2F6A4B] to-[#3E855F] p-5 flex flex-col justify-between text-[#FAF8F1]">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold">
                          <ClipboardCheck size={13} /> სრული გამოცდა
                        </span>
                        <span className="text-[11px] font-bold opacity-85 tabular-nums">60 ქულა</span>
                      </div>
                      <div className="flex items-end justify-between gap-2">
                        <span className="font-editorial text-lg font-bold leading-snug line-clamp-2 opacity-95">
                          {sim.title}
                        </span>
                      </div>
                    </div>
                  )}

                  {hasResume && sim.inProgress && (
                    <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#FDF6E7]/95 border border-[#E6CE9A] px-3 py-1 text-[11px] font-bold text-[#7A5013] shadow-xs">
                      <Play size={11} className="fill-current" />
                      ეტაპი {sim.inProgress.currentStage}/3
                      {typeof sim.inProgress.remainingSec === 'number'
                        ? ` · ${formatClock(sim.inProgress.remainingSec)}`
                        : ''}
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col gap-3.5">
                  <div className="space-y-1.5 flex-1">
                    <h2 className="font-editorial text-lg sm:text-xl font-bold text-[#214C38] leading-snug line-clamp-2">
                      {sim.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#55655A] leading-relaxed line-clamp-2">
                      {sim.description ||
                        'სრული სამნაწილიანი საგამოცდო ვარიანტი: რედაქტირება, ტექსტის გააზრება და თემა.'}
                    </p>
                  </div>

                  {/* Duration & 3-Stage Score Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#ECEEE6] text-xs text-[#4A574D] tabular-nums">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#214C38]">
                      <Clock size={14} className="text-[#347653]" />
                      {totalMin > 0 ? `${totalMin} წუთი` : 'დრო შეუზღუდავია'}
                    </span>
                    <span className="text-[11px] text-[#6A786E]">
                      16 · 12 · {sim.essayMaxScore || 32} = {28 + (sim.essayMaxScore || 32)} ქ.
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openSimulation(sim.id, hasResume)}
                    className="w-full justify-center py-3 px-4 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    <span>{hasResume ? 'სიმულაციის გაგრძელება' : 'სიმულაციის დაწყება'}</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
