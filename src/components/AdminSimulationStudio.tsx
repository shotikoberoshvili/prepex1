import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  EyeOff,
  FileEdit,
  ImagePlus,
  PenLine,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, formatDuration, formatGeorgianDate } from '../lib/api';
import { AdaptiveCover } from './AdaptiveCover';
import {
  SIM_ATTEMPT_STATUS_LABELS,
  SIM_ERROR_TYPES,
  SIM_SKILL_TAGS,
  SIMULATION_STATUS_LABELS,
} from '../types/simulations';
import type {
  SimAttemptResult,
  SimAttemptSummary,
  SimulationDetail,
  SimulationStatus,
  SimulationSummary,
} from '../types/simulations';

interface AdminSimulationStudioProps {
  initialMode?: 'manage' | 'attempts';
  onDataChanged: () => void;
}

interface DraftError {
  key: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType: string;
  category: 'grammar' | 'style' | 'punctuation';
  points: number;
  alternativesText: string;
  explanation: string;
}

interface DraftOption {
  key: string;
  label: string;
  isCorrect: boolean;
}

interface DraftQuestion {
  key: string;
  prompt: string;
  skillTag: string;
  explanation: string;
  sourceExcerpt: string;
  points: number;
  options: DraftOption[];
}

interface FocusedEssaySubmission {
  id: string;
  userName: string;
  userEmail: string;
  exerciseTitle: string;
  selectedOption: string;
  selectedTextTitle: string;
  essayText: string;
  wordCount: number;
  paragraphCount: number;
  status: string;
  score: number | null;
  maxScore: number;
  adminComment: string;
  createdAt: string;
}

interface SimFormState {
  id: string | null;
  title: string;
  description: string;
  instructions: string;
  status: SimulationStatus;
  totalTimeMinutes: number;
  editingTimeMinutes: number;
  comprehensionTimeMinutes: number;
  essayTimeMinutes: number;
  editingInstruction: string;
  editingOriginalText: string;
  editingCorrectedText: string;
  editingExtraNotes: string;
  editingErrors: DraftError[];
  compTextTitle: string;
  compAuthorName: string;
  compMainText: string;
  compCoverUrl: string | null;
  compQuestions: DraftQuestion[];
  essayTitle: string;
  essayPrompt: string;
  essayLiteraryTitle: string;
  essayLiteraryAuthor: string;
  essayLiteraryText: string;
  essayInstructions: string;
  essayCriteria: string;
  essayMaxScore: number;
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function createEmptySim(): SimFormState {
  return {
    id: null,
    title: '',
    description: '',
    instructions:
      'სიმულაცია მოიცავს სამ თანმიმდევრულ ეტაპს: ტექსტის რედაქტირება, ტექსტის გააზრება და თემის წერა.',
    status: 'draft',
    totalTimeMinutes: 210,
    editingTimeMinutes: 30,
    comprehensionTimeMinutes: 60,
    essayTimeMinutes: 120,
    editingInstruction:
      'ყურადღებით წაიკითხე ტექსტი და გაასწორე მასში დაშვებული ყველა შეცდომა.',
    editingOriginalText: '',
    editingCorrectedText: '',
    editingExtraNotes: '',
    editingErrors: [],
    compTextTitle: '',
    compAuthorName: '',
    compMainText: '',
    compCoverUrl: null,
    compQuestions: [],
    essayTitle: '',
    essayPrompt: '',
    essayLiteraryTitle: '',
    essayLiteraryAuthor: '',
    essayLiteraryText: '',
    essayInstructions: '',
    essayCriteria: '',
    essayMaxScore: 32,
  };
}

function detailToForm(d: SimulationDetail): SimFormState {
  return {
    id: d.id,
    title: d.title || '',
    description: d.description || '',
    instructions: d.instructions || '',
    status: d.status || 'draft',
    totalTimeMinutes: Number(d.totalTimeMinutes ?? 0),
    editingTimeMinutes: Number(d.editingTimeMinutes ?? 0),
    comprehensionTimeMinutes: Number(d.comprehensionTimeMinutes ?? 0),
    essayTimeMinutes: Number(d.essayTimeMinutes ?? 0),
    editingInstruction: d.editingInstruction || '',
    editingOriginalText: d.editingOriginalText || '',
    editingCorrectedText: d.editingCorrectedText || '',
    editingExtraNotes: d.editingExtraNotes || '',
    editingErrors: (d.editingErrors || []).map((e) => ({
      key: e.id || uid(),
      incorrectFragment: e.incorrectFragment || '',
      correctFragment: e.correctFragment || '',
      errorType: e.errorType || SIM_ERROR_TYPES[0],
      category: e.category || 'grammar',
      points: Number(e.points ?? 1) || 1,
      alternativesText: Array.isArray(e.alternatives) ? e.alternatives.join(' | ') : '',
      explanation: e.explanation || '',
    })),
    compTextTitle: d.compTextTitle || '',
    compAuthorName: d.compAuthorName || '',
    compMainText: d.compMainText || '',
    compCoverUrl: d.compCoverUrl || null,
    compQuestions: (d.compQuestions || []).map((q) => ({
      key: q.id || uid(),
      prompt: q.prompt || '',
      skillTag: q.skillTag || '',
      explanation: q.explanation || '',
      sourceExcerpt: q.sourceExcerpt || '',
      points: Number(q.points ?? 1) || 1,
      options: (q.options || []).map((o) => ({
        key: o.id || uid(),
        label: o.label || '',
        isCorrect: Boolean(o.isCorrect),
      })),
    })),
    essayTitle: d.essayTitle || '',
    essayPrompt: d.essayPrompt || '',
    essayLiteraryTitle: d.essayLiteraryTitle || '',
    essayLiteraryAuthor: d.essayLiteraryAuthor || '',
    essayLiteraryText: d.essayLiteraryText || '',
    essayInstructions: d.essayInstructions || '',
    essayCriteria: d.essayCriteria || '',
    essayMaxScore: Number(d.essayMaxScore ?? 32) || 32,
  };
}

function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [m] = copy.splice(idx, 1);
  copy.splice(target, 0, m);
  return copy;
}

function StatusBadge({ status }: { status: SimulationStatus }) {
  if (status === 'published') {
    return (
      <span className="inline-flex rounded-full bg-[#EAF5EF] border border-[#C6E4D3] px-2.5 py-0.5 text-[11px] font-medium text-[#20543E]">
        {SIMULATION_STATUS_LABELS.published}
      </span>
    );
  }
  if (status === 'hidden') {
    return (
      <span className="inline-flex rounded-full bg-[#F1F1EC] border border-[#D8D8CE] px-2.5 py-0.5 text-[11px] font-medium text-[#5A6258]">
        {SIMULATION_STATUS_LABELS.hidden}
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-[#FDF6E7] border border-[#ECD6A4] px-2.5 py-0.5 text-[11px] font-medium text-[#8A5A16]">
      {SIMULATION_STATUS_LABELS.draft}
    </span>
  );
}

export function AdminSimulationStudio({
  initialMode = 'manage',
  onDataChanged,
}: AdminSimulationStudioProps) {
  const [mode, setMode] = useState<'manage' | 'attempts' | 'focusedEssays'>(initialMode);
  const [simulations, setSimulations] = useState<SimulationSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | SimulationStatus>('all');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [form, setForm] = useState<SimFormState | null>(null);
  const [sectionTab, setSectionTab] = useState<'general' | 'editing' | 'comprehension' | 'essay'>(
    'general'
  );
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [pendingCoverPreview, setPendingCoverPreview] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Student attempts & essay grading
  const [attempts, setAttempts] = useState<SimAttemptSummary[]>([]);
  const [attemptFilter, setAttemptFilter] = useState<'all' | 'submitted' | 'graded'>('all');
  const [activeAttempt, setActiveAttempt] = useState<SimAttemptResult | null>(null);
  const [gradeScore, setGradeScore] = useState('');
  const [gradeComment, setGradeComment] = useState('');
  const [gradeCriteria, setGradeCriteria] = useState<Record<string, string>>({});
  const [grading, setGrading] = useState(false);

  // Focused practice essay submissions
  const [focusedEssays, setFocusedEssays] = useState<FocusedEssaySubmission[]>([]);
  const [activeFocusedEssay, setActiveFocusedEssay] = useState<FocusedEssaySubmission | null>(null);
  const [focusedScore, setFocusedScore] = useState('');
  const [focusedComment, setFocusedComment] = useState('');
  const [gradingFocused, setGradingFocused] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  function flash(msg: string) {
    setError(null);
    setNotice(msg);
    window.setTimeout(() => setNotice((p) => (p === msg ? null : p)), 3500);
  }

  function clearPendingCover() {
    if (pendingCoverPreview) URL.revokeObjectURL(pendingCoverPreview);
    setPendingCoverFile(null);
    setPendingCoverPreview(null);
  }

  useEffect(() => {
    return () => {
      if (pendingCoverPreview) URL.revokeObjectURL(pendingCoverPreview);
    };
  }, [pendingCoverPreview]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  async function loadSimulations() {
    setLoadingList(true);
    try {
      const res = await apiRequest<{ simulations: SimulationSummary[] }>('/api/simulations?all=1');
      setSimulations(res.simulations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სიმულაციების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoadingList(false);
    }
  }

  async function loadAttempts() {
    try {
      const res = await apiRequest<{ attempts: SimAttemptSummary[] }>(
        '/api/admin/simulation-attempts'
      );
      setAttempts(res.attempts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ნაშრომების ჩატვირთვა ვერ მოხერხდა.');
    }
  }

  useEffect(() => {
    loadSimulations();
    loadAttempts();
  }, []);

  const filteredSimulations = useMemo(() => {
    if (statusFilter === 'all') return simulations;
    return simulations.filter((s) => s.status === statusFilter);
  }, [simulations, statusFilter]);

  const filteredAttempts = useMemo(() => {
    if (attemptFilter === 'all') return attempts;
    return attempts.filter((a) => a.status === attemptFilter);
  }, [attempts, attemptFilter]);

  function confirmDiscard(): boolean {
    if (!isDirty) return true;
    return window.confirm('გაქვს შეუნახავი ცვლილებები. ნამდვილად გინდა სხვაზე გადასვლა?');
  }

  function updateForm(fn: (prev: SimFormState) => SimFormState) {
    setForm((prev) => (prev ? fn(prev) : prev));
    setIsDirty(true);
  }

  function handleNewSim() {
    if (!confirmDiscard()) return;
    clearPendingCover();
    setForm(createEmptySim());
    setSectionTab('general');
    setIsDirty(true);
    setError(null);
  }

  async function handleSelectSim(id: string) {
    if (form?.id === id) return;
    if (!confirmDiscard()) return;
    clearPendingCover();
    setLoadingDetail(true);
    setError(null);
    try {
      const res = await apiRequest<{ simulation: SimulationDetail }>(
        `/api/simulations/${id}?admin=1`
      );
      setForm(detailToForm(res.simulation));
      setSectionTab('general');
      setIsDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სიმულაციის გახსნა ვერ მოხერხდა.');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function uploadCover(simId: string, file: File): Promise<string> {
    const fd = new FormData();
    fd.append('cover', file);
    const res = await apiRequest<{ coverUrl: string }>(`/api/admin/simulations/${simId}/cover`, {
      method: 'POST',
      body: fd,
    });
    return res.coverUrl;
  }

  async function handlePickCover(file: File) {
    if (!form) return;
    if (form.id) {
      setUploadingCover(true);
      setError(null);
      try {
        const coverUrl = await uploadCover(form.id, file);
        setForm((p) => (p ? { ...p, compCoverUrl: coverUrl } : p));
        await loadSimulations();
        onDataChanged();
        flash('ქავერის ფოტო განახლდა.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ფოტოს ატვირთვა ვერ მოხერხდა.');
      } finally {
        setUploadingCover(false);
      }
    } else {
      clearPendingCover();
      setPendingCoverFile(file);
      setPendingCoverPreview(URL.createObjectURL(file));
      setIsDirty(true);
    }
  }

  async function handleDeleteCover() {
    if (!form) return;
    if (!form.id) {
      clearPendingCover();
      return;
    }
    if (!form.compCoverUrl || !window.confirm('წაიშალოს ქავერის ფოტო?')) return;
    setUploadingCover(true);
    try {
      await apiRequest(`/api/admin/simulations/${form.id}/cover`, { method: 'DELETE' });
      setForm((p) => (p ? { ...p, compCoverUrl: null } : p));
      await loadSimulations();
      onDataChanged();
      flash('ქავერის ფოტო წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ფოტოს წაშლა ვერ მოხერხდა.');
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleSave(targetStatus?: SimulationStatus) {
    if (!form) return;
    if (!form.title.trim()) {
      setError('შეიყვანე სიმულაციის სათაური.');
      setSectionTab('general');
      return;
    }
    const statusToSave: SimulationStatus = targetStatus ?? form.status;
    setSaving(true);
    setError(null);

    const payload = {
      title: form.title.trim(),
      description: form.description,
      instructions: form.instructions,
      status: statusToSave,
      totalTimeMinutes: form.totalTimeMinutes,
      editingTimeMinutes: form.editingTimeMinutes,
      comprehensionTimeMinutes: form.comprehensionTimeMinutes,
      essayTimeMinutes: form.essayTimeMinutes,
      editingInstruction: form.editingInstruction,
      editingOriginalText: form.editingOriginalText,
      editingCorrectedText: form.editingCorrectedText,
      editingExtraNotes: form.editingExtraNotes,
      editingErrors: form.editingErrors.map((e) => ({
        incorrectFragment: e.incorrectFragment,
        correctFragment: e.correctFragment,
        errorType: e.errorType,
        category: e.category,
        points: e.points,
        alternatives: e.alternativesText
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean),
        explanation: e.explanation,
      })),
      compTextTitle: form.compTextTitle,
      compAuthorName: form.compAuthorName,
      compMainText: form.compMainText,
      compQuestions: form.compQuestions.map((q) => ({
        prompt: q.prompt,
        skillTag: q.skillTag,
        explanation: q.explanation,
        sourceExcerpt: q.sourceExcerpt,
        points: q.points,
        options: q.options.map((o) => ({ label: o.label, isCorrect: o.isCorrect })),
      })),
      essayTitle: form.essayTitle,
      essayPrompt: form.essayPrompt,
      essayLiteraryTitle: form.essayLiteraryTitle,
      essayLiteraryAuthor: form.essayLiteraryAuthor,
      essayLiteraryText: form.essayLiteraryText,
      essayInstructions: form.essayInstructions,
      essayCriteria: form.essayCriteria,
      essayMaxScore: form.essayMaxScore,
    };

    try {
      let saved: SimulationDetail;
      if (form.id) {
        const res = await apiRequest<{ simulation: SimulationDetail }>(
          `/api/admin/simulations/${form.id}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        saved = res.simulation;
      } else {
        const res = await apiRequest<{ id: string; simulation: SimulationDetail }>(
          '/api/admin/simulations',
          { method: 'POST', body: JSON.stringify(payload) }
        );
        saved = res.simulation;
        if (pendingCoverFile) {
          try {
            const coverUrl = await uploadCover(res.id, pendingCoverFile);
            saved = { ...saved, compCoverUrl: coverUrl };
          } catch {
            // Non-blocking notice
          }
          clearPendingCover();
        }
      }

      setForm(detailToForm(saved));
      setIsDirty(false);
      await loadSimulations();
      onDataChanged();
      if (targetStatus === 'published') flash('სიმულაცია გამოქვეყნებულია.');
      else if (targetStatus === 'hidden') flash('სიმულაცია დროებით დამალულია.');
      else flash('მონახაზი შენახულია.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSim(id: string) {
    const target = simulations.find((s) => s.id === id);
    if (!window.confirm(`ნამდვილად წაიშალოს „${target?.title || 'სიმულაცია'}“?`)) return;
    try {
      await apiRequest(`/api/admin/simulations/${id}`, { method: 'DELETE' });
      if (form?.id === id) {
        clearPendingCover();
        setForm(null);
        setIsDirty(false);
      }
      await loadSimulations();
      await loadAttempts();
      onDataChanged();
      flash('სიმულაცია წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'წაშლა ვერ მოხერხდა.');
    }
  }

  async function openAttemptForGrading(attemptId: string) {
    setError(null);
    try {
      const res = await apiRequest<{ result: SimAttemptResult }>(
        `/api/admin/simulation-attempts/${attemptId}`
      );
      setActiveAttempt(res.result);
      setGradeScore(res.result.essayScore !== null ? String(res.result.essayScore) : '');
      setGradeComment(res.result.essayAdminComment || '');
      const cs: Record<string, string> = {};
      if (res.result.essayCriteriaScores) {
        for (const [k, v] of Object.entries(res.result.essayCriteriaScores)) {
          cs[k] = String(v);
        }
      }
      setGradeCriteria(cs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ნაშრომის გახსნა ვერ მოხერხდა.');
    }
  }

  async function loadFocusedEssays() {
    try {
      const res = await apiRequest<{ submissions: FocusedEssaySubmission[] }>(
        '/api/admin/essay-submissions'
      );
      setFocusedEssays(res.submissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'თემების ჩატვირთვა ვერ მოხერხდა.');
    }
  }

  async function handleGradeFocusedEssay(e: React.FormEvent) {
    e.preventDefault();
    if (!activeFocusedEssay) return;
    const scoreNum = Number(focusedScore);
    if (focusedScore.trim() === '' || !Number.isFinite(scoreNum)) {
      setError('მიუთითე ქულა.');
      return;
    }
    setGradingFocused(true);
    setError(null);
    try {
      await apiRequest(`/api/admin/essay-submissions/${encodeURIComponent(activeFocusedEssay.id)}/grade`, {
        method: 'PUT',
        body: JSON.stringify({
          score: scoreNum,
          adminComment: focusedComment,
        }),
      });
      await loadFocusedEssays();
      setActiveFocusedEssay(null);
      flash('თემის შეფასება შენახულია.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეფასების შენახვა ვერ მოხერხდა.');
    } finally {
      setGradingFocused(false);
    }
  }

  async function handleSaveGrade(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAttempt?.id) return;
    const scoreNum = Number(gradeScore);
    if (gradeScore.trim() === '' || !Number.isFinite(scoreNum)) {
      setError('შეიყვანე თემის ქულა.');
      return;
    }
    setGrading(true);
    setError(null);
    try {
      const criteriaPayload: Record<string, number> = {};
      for (const [k, v] of Object.entries(gradeCriteria)) {
        if (v.trim() !== '' && Number.isFinite(Number(v))) {
          criteriaPayload[k] = Number(v);
        }
      }
      const res = await apiRequest<{ result: SimAttemptResult }>(
        `/api/admin/simulation-attempts/${activeAttempt.id}/grade`,
        {
          method: 'PUT',
          body: JSON.stringify({
            essayScore: scoreNum,
            essayAdminComment: gradeComment,
            essayCriteriaScores: Object.keys(criteriaPayload).length > 0 ? criteriaPayload : undefined,
          }),
        }
      );
      setActiveAttempt(res.result);
      await loadAttempts();
      flash('შეფასება და კომენტარი შენახულია.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეფასების შენახვა ვერ მოხერხდა.');
    } finally {
      setGrading(false);
    }
  }

  const coverPreview = pendingCoverPreview || form?.compCoverUrl || null;
  const pendingCount = attempts.filter((a) => a.status === 'submitted').length;

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B] flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X size={15} />
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] px-4 py-3 text-sm text-[#20543E] flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setMode('manage')}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors ${
            mode === 'manage'
              ? 'bg-[#214C38] border-[#214C38] text-white'
              : 'bg-white border-[#E1E2D7] text-[#4A574D] hover:text-[#214C38]'
          }`}
        >
          სიმულაციების რედაქტორი ({simulations.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('attempts');
            setActiveAttempt(null);
            loadAttempts();
          }}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
            mode === 'attempts'
              ? 'bg-[#214C38] border-[#214C38] text-white'
              : 'bg-white border-[#E1E2D7] text-[#4A574D] hover:text-[#214C38]'
          }`}
        >
          ნაშრომები და შეფასება ({attempts.length})
          {pendingCount > 0 && (
            <span className="rounded-full bg-[#E8A534] text-white px-1.5 py-0.5 text-[10px] font-bold">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('focusedEssays');
            setActiveFocusedEssay(null);
            void loadFocusedEssays();
          }}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
            mode === 'focusedEssays'
              ? 'bg-[#214C38] border-[#214C38] text-white'
              : 'bg-white border-[#E1E2D7] text-[#4A574D] hover:text-[#214C38]'
          }`}
        >
          თემების შეფასება ({focusedEssays.length})
        </button>
      </div>

      {/* FOCUSED PRACTICE ESSAY SUBMISSIONS */}
      {mode === 'focusedEssays' ? (
        activeFocusedEssay ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveFocusedEssay(null)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
            >
              <ArrowLeft size={16} /> ყველა თემა
            </button>
            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-4">
              <div>
                <h2 className="font-editorial text-2xl font-bold text-[#214C38]">
                  {activeFocusedEssay.userName} — {activeFocusedEssay.exerciseTitle}
                </h2>
                <p className="text-xs text-[#6E7A70] mt-1">
                  {activeFocusedEssay.userEmail} · ტექსტი {activeFocusedEssay.selectedOption}: {activeFocusedEssay.selectedTextTitle} · {activeFocusedEssay.wordCount} სიტყვა
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF9F5] border border-[#E1E2D7] p-5 text-[15px] leading-[1.85] text-[#214C38] whitespace-pre-wrap">
                {activeFocusedEssay.essayText || '—'}
              </div>
              <form onSubmit={handleGradeFocusedEssay} className="rounded-xl bg-[#F4F9F8] border border-[#BDD9D4] p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4A574D] mb-1">
                      ქულა (0 – {activeFocusedEssay.maxScore})
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={activeFocusedEssay.maxScore}
                      required
                      value={focusedScore}
                      onChange={(e) => setFocusedScore(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#BDD9D4] bg-white tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-[#4A574D] mb-1">
                      კომენტარი მოსწავლისთვის
                    </label>
                    <textarea
                      rows={3}
                      value={focusedComment}
                      onChange={(e) => setFocusedComment(e.target.value)}
                      className="w-full p-3 text-sm rounded-xl border border-[#BDD9D4] bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={gradingFocused}
                    className="px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Save size={15} /> {gradingFocused ? 'ინახება...' : 'შეფასების შენახვა'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F7F5EC] border-b border-[#E1E2D7] text-xs text-[#4A574D]">
                  <th className="py-3 px-4 font-semibold">მოსწავლე</th>
                  <th className="py-3 px-4 font-semibold">დავალება</th>
                  <th className="py-3 px-4 font-semibold">ქულა</th>
                  <th className="py-3 px-4 font-semibold">სტატუსი</th>
                  <th className="py-3 px-4 font-semibold text-right">მოქმედება</th>
                </tr>
              </thead>
              <tbody>
                {focusedEssays.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-sm text-[#778278]">
                      პრაქტიკული თემები ჯერ არ ჩაბარებულა.
                    </td>
                  </tr>
                ) : (
                  focusedEssays.map((s) => (
                    <tr key={s.id} className="border-b last:border-b-0 border-[#ECEEE6]">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#214C38]">{s.userName}</div>
                        <div className="text-xs text-[#778278]">{s.userEmail}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#2F3B31]">{s.exerciseTitle}</td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        {s.score !== null ? `${s.score} / ${s.maxScore}` : `— / ${s.maxScore}`}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${s.status === 'graded' ? 'bg-[#EAF5EF] text-[#20543E]' : 'bg-[#FDF6E7] text-[#8A5A16]'}`}>
                          {s.status === 'graded' ? 'შეფასებულია' : 'შესაფასებელია'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFocusedEssay(s);
                            setFocusedScore(s.score !== null ? String(s.score) : '');
                            setFocusedComment(s.adminComment || '');
                          }}
                          className="text-xs font-semibold text-[#347653] hover:underline"
                        >
                          {s.status === 'graded' ? 'ნახვა / შეცვლა' : 'შეფასება'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )
      ) : mode === 'attempts' ? (
        activeAttempt ? (
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => setActiveAttempt(null)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38]"
            >
              <ArrowLeft size={16} /> ყველა ნაშრომი
            </button>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl font-bold text-[#214C38]">
                    {activeAttempt.userName || 'მოსწავლე'}
                  </h2>
                  <div className="text-xs text-[#6E7A70] mt-0.5">
                    {activeAttempt.userEmail} · {activeAttempt.simulationTitle} · დრო:{' '}
                    {formatDuration(activeAttempt.totalTimeSec)}
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                    activeAttempt.status === 'graded'
                      ? 'bg-[#EAF5EF] border-[#C6E4D3] text-[#20543E]'
                      : 'bg-[#FDF6E7] border-[#ECD6A4] text-[#8A5A16]'
                  }`}
                >
                  {SIM_ATTEMPT_STATUS_LABELS[activeAttempt.status]}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm pt-2 border-t border-[#ECEEE6]">
                <div className="rounded-xl bg-[#FCF7EB] border border-[#E6D1A8] p-3.5">
                  <div className="text-xs text-[#8A5A16]">I. რედაქტირება</div>
                  <div className="font-bold text-[#214C38] tabular-nums mt-0.5">
                    {activeAttempt.stage1Result?.score ?? activeAttempt.stage1Score ?? 0} /{' '}
                    {activeAttempt.stage1Result?.maxScore ?? activeAttempt.stage1MaxScore ?? 16} ქ.
                  </div>
                </div>
                <div className="rounded-xl bg-[#F5F9F5] border border-[#C3DEC5] p-3.5">
                  <div className="text-xs text-[#347653]">II. ტექსტის გააზრება</div>
                  <div className="font-bold text-[#214C38] tabular-nums mt-0.5">
                    {activeAttempt.stage2Score} / {activeAttempt.stage2MaxScore} ქ. (
                    {activeAttempt.stage2Percentage}%)
                  </div>
                </div>
                <div className="rounded-xl bg-[#EFF7F6] border border-[#BDD9D4] p-3.5">
                  <div className="text-xs text-[#1F564F]">III. თემის ქულა</div>
                  <div className="font-bold text-[#1F564F] tabular-nums mt-0.5">
                    {activeAttempt.essayScore !== null
                      ? `${activeAttempt.essayScore} / ${activeAttempt.essayMaxScore} ქ.`
                      : `შესაფასებელია (მაქს. ${activeAttempt.essayMaxScore})`}
                  </div>
                </div>
                <div className="rounded-xl bg-[#EAF5EF] border border-[#9AD0B3] p-3.5">
                  <div className="text-xs text-[#1D4632]">საერთო შედეგი</div>
                  <div className="font-bold text-[#1D4632] tabular-nums mt-0.5">
                    {activeAttempt.status === 'graded' && activeAttempt.essayScore !== null
                      ? `${activeAttempt.totalScore} / ${activeAttempt.totalMaxScore} ქ.`
                      : 'თემის შეფასებას ელოდება'}
                  </div>
                </div>
              </div>
            </div>

            {/* Stage 1 Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-2">
                <div className="text-xs font-semibold text-[#8A5A16]">
                  I. მოსწავლის რედაქტირებული ტექსტი
                </div>
                <p className="font-editorial text-sm leading-[1.85] text-[#214C38] whitespace-pre-wrap">
                  {activeAttempt.stage1StudentText || '— ცარიელია'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4FAF6] border border-[#C6E4D3] p-5 space-y-2">
                <div className="text-xs font-semibold text-[#20543E]">I. სწორი ნიმუში</div>
                <p className="font-editorial text-sm leading-[1.85] text-[#18382A] whitespace-pre-wrap">
                  {activeAttempt.editingCorrectedText || '—'}
                </p>
              </div>
            </div>

            {/* Stage 3 Essay + Grading Form */}
            <div className="rounded-2xl bg-white border border-[#BDD9D4] p-6 space-y-5">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#1F564F]">III. მოსწავლის თემა</div>
                <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                  {activeAttempt.essayTitle}
                </h3>
                <p className="text-xs text-[#6E7A70]">{activeAttempt.essayPrompt}</p>
              </div>

              <div className="rounded-xl bg-[#FAF9F5] border border-[#E1E2D7] p-5 font-editorial text-[15px] leading-[1.9] text-[#214C38] whitespace-pre-wrap">
                {activeAttempt.stage3EssayText || '— მოსწავლეს თემა არ დაუწერია'}
              </div>

              {activeAttempt.essayCriteria && (
                <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-4 text-xs text-[#4A574D] whitespace-pre-wrap">
                  <div className="font-semibold text-[#214C38] mb-1">შეფასების კრიტერიუმები</div>
                  {activeAttempt.essayCriteria}
                </div>
              )}

              <form
                onSubmit={handleSaveGrade}
                className="rounded-xl bg-[#F4F9F8] border border-[#BDD9D4] p-5 space-y-4"
              >
                <div className="font-semibold text-sm text-[#1F564F]">
                  თემის შეფასება და უკუკავშირი
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4A574D] mb-1">
                      ქულა (0 – {activeAttempt.essayMaxScore})
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      max={activeAttempt.essayMaxScore}
                      required
                      value={gradeScore}
                      onChange={(e) => setGradeScore(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#BDD9D4] bg-white outline-none focus:border-[#1F564F] tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-[#4A574D] mb-1">
                      ინდივიდუალური კომენტარი მოსწავლისთვის
                    </label>
                    <textarea
                      rows={3}
                      value={gradeComment}
                      onChange={(e) => setGradeComment(e.target.value)}
                      placeholder="შეაქე ძლიერი მხარეები და მიუთითე რა შეიძლება გაუმჯობესდეს..."
                      className="w-full p-3 text-sm rounded-xl border border-[#BDD9D4] bg-white outline-none focus:border-[#1F564F]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { key: 'ანალიზი', label: 'ანალიზი' },
                    { key: 'არგუმენტაცია', label: 'არგუმენტაცია' },
                    { key: 'სტრუქტურა', label: 'სტრუქტურა' },
                    { key: 'ენობრივი ხარისხი', label: 'ენობრივი ხარისხი' },
                  ].map((crit) => (
                    <div key={crit.key}>
                      <label className="block text-[11px] text-[#4A574D] mb-0.5">{crit.label}</label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={gradeCriteria[crit.key] || ''}
                        onChange={(e) =>
                          setGradeCriteria((prev) => ({ ...prev, [crit.key]: e.target.value }))
                        }
                        placeholder="—"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#BDD9D4] bg-white tabular-nums"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={grading}
                    className="px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Save size={15} /> {grading ? 'ინახება...' : 'შეფასების შენახვა'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'ყველა'],
                  ['submitted', 'შესაფასებელია'],
                  ['graded', 'შეფასებულია'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAttemptFilter(val)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    attemptFilter === val
                      ? 'bg-[#DDEBDD] text-[#214C38]'
                      : 'bg-white border border-[#E1E2D7] text-[#5F6C62]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F5EC] border-b border-[#E1E2D7] text-xs text-[#4A574D]">
                    <th className="py-3 px-4 font-semibold">მოსწავლე</th>
                    <th className="py-3 px-4 font-semibold">სიმულაცია</th>
                    <th className="py-3 px-4 font-semibold">I. რედ.</th>
                    <th className="py-3 px-4 font-semibold">II. გააზრება</th>
                    <th className="py-3 px-4 font-semibold">III. თემა</th>
                    <th className="py-3 px-4 font-semibold">სულ</th>
                    <th className="py-3 px-4 font-semibold">სტატუსი</th>
                    <th className="py-3 px-4 font-semibold">თარიღი</th>
                    <th className="py-3 px-4 font-semibold text-right">მოქმედება</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAttempts.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 px-4 text-center text-sm text-[#778278]">
                        ჩაბარებული ნაშრომები ჯერ არ არის.
                      </td>
                    </tr>
                  ) : (
                    filteredAttempts.map((a) => (
                      <tr key={a.id} className="border-b last:border-b-0 border-[#ECEEE6]">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#214C38]">{a.userName}</div>
                          <div className="text-xs text-[#778278]">{a.userEmail}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#2F3B31]">{a.simulationTitle}</td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          {a.stage1Score ?? 0} / {a.stage1MaxScore ?? 16}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          {a.stage2Score} / {a.stage2MaxScore}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          {a.essayScore !== null
                            ? `${a.essayScore} / ${a.essayMaxScore}`
                            : `— / ${a.essayMaxScore}`}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold tabular-nums text-[#214C38]">
                          {a.isFinalTotal
                            ? `${a.totalScore} / ${a.totalMaxScore}`
                            : 'მოლოდინში'}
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
                            onClick={() => openAttemptForGrading(a.id)}
                            className="text-xs font-semibold text-[#347653] hover:underline whitespace-nowrap"
                          >
                            {a.status === 'graded' ? 'ნახვა / შეცვლა' : 'შეფასება'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        /* ================================================================= */
        /* MODE B: 3-PART SIMULATION BUILDER                                 */
        /* ================================================================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT SIDEBAR */}
          <div className="lg:col-span-4 space-y-3">
            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-3">
              <button
                type="button"
                onClick={handleNewSim}
                className="w-full py-2.5 px-4 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Plus size={16} /> ახალი სიმულაცია
              </button>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | SimulationStatus)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#E1E2D7] outline-none bg-white text-[#214C38]"
              >
                <option value="all">ყველა სტატუსი</option>
                <option value="published">{SIMULATION_STATUS_LABELS.published}</option>
                <option value="draft">{SIMULATION_STATUS_LABELS.draft}</option>
                <option value="hidden">{SIMULATION_STATUS_LABELS.hidden}</option>
              </select>
            </div>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-3 space-y-2">
              {loadingList ? (
                <div className="py-8 text-center text-xs text-[#6E7A70]">იტვირთება...</div>
              ) : filteredSimulations.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#6E7A70]">
                  სიმულაციები ვერ მოიძებნა.
                </div>
              ) : (
                filteredSimulations.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-xl border p-3 flex items-start justify-between gap-2 transition-colors ${
                      form?.id === s.id
                        ? 'border-[#347653] bg-[#F4F7F2]'
                        : 'border-[#E1E2D7] bg-white hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectSim(s.id)}
                      className="flex-1 min-w-0 text-left space-y-1.5"
                    >
                      <div className="font-semibold text-xs text-[#214C38] line-clamp-2">
                        {s.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={s.status} />
                        <span className="text-[11px] text-[#778278] tabular-nums">
                          {s.totalTimeMinutes} წთ.
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6E7A70] tabular-nums">
                        {s.errorCount} შეცდ. · {s.questionCount} კითხვ. · თემა {s.essayMaxScore} ქ.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSim(s.id)}
                      className="p-1.5 text-[#B03A36] hover:bg-[#FCEFEE] rounded-lg shrink-0"
                      title="წაშლა"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* RIGHT EDITOR */}
          <div className="lg:col-span-8 space-y-4">
            {loadingDetail ? (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-16 text-center text-sm text-[#6E7A70]">
                სიმულაცია იტვირთება...
              </div>
            ) : !form ? (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center space-y-3">
                <ClipboardCheck size={32} className="mx-auto text-[#A5BAA8]" />
                <div className="font-editorial text-xl font-bold text-[#214C38]">
                  აირჩიე ან შექმენი სამნაწილიანი სიმულაცია
                </div>
                <p className="text-sm text-[#6E7A70] max-w-md mx-auto">
                  ერთიან გამოცდაში შეავსებ სამივე ნაწილს: I. რედაქტირება, II. ტექსტის გააზრება და III. თემა.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Shared hidden file input for simulation card & reading cover */}
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePickCover(f);
                    e.target.value = '';
                  }}
                />

                {/* Header & 4-Tab Section Bar */}
                <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={form.status} />
                      {isDirty && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E0] border border-[#E8C986] px-2.5 py-0.5 text-[11px] font-medium text-[#8A5A16]">
                          <AlertTriangle size={11} /> შეუნახავი ცვლილებები
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#EEF4EC]">
                    {[
                      { id: 'general', label: 'ზოგადი და დრო', icon: ClipboardCheck },
                      { id: 'editing', label: `1. რედაქტირება (${form.editingErrors.length})`, icon: FileEdit },
                      { id: 'comprehension', label: `2. პუბლიცისტური გააზრება (${form.compQuestions.length})`, icon: BookOpenCheck },
                      { id: 'essay', label: '3. თემის დაწერა', icon: PenLine },
                    ].map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          setSectionTab(id as 'general' | 'editing' | 'comprehension' | 'essay')
                        }
                        className={`px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                          sectionTab === id
                            ? 'bg-white text-[#214C38] shadow-xs'
                            : 'text-[#4A574D] hover:text-[#214C38]'
                        }`}
                      >
                        <Icon size={13} />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* GENERAL TAB */}
                {sectionTab === 'general' && (
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        სიმულაციის სათაური *
                      </label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => updateForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="მაგ: ეროვნული გამოცდის სრული სიმულაცია — ვარიანტი II"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        მოკლე აღწერა
                      </label>
                      <textarea
                        rows={2}
                        value={form.description}
                        onChange={(e) => updateForm((p) => ({ ...p, description: e.target.value }))}
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        საგამოცდო ინსტრუქცია (დაწყებამდე საჩვენებელი)
                      </label>
                      <textarea
                        rows={3}
                        value={form.instructions}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, instructions: e.target.value }))
                        }
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#ECEEE6]">
                      <div>
                        <label className="block text-[11px] font-medium text-[#8A5A16] mb-1">
                          I. რედაქტირება (წთ.)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={form.editingTimeMinutes}
                          onChange={(e) =>
                            updateForm((p) => ({
                              ...p,
                              editingTimeMinutes: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#214C38] mb-1">
                          II. გააზრება (წთ.)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={form.comprehensionTimeMinutes}
                          onChange={(e) =>
                            updateForm((p) => ({
                              ...p,
                              comprehensionTimeMinutes: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#1F564F] mb-1">
                          III. თემა (წთ.)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={form.essayTimeMinutes}
                          onChange={(e) =>
                            updateForm((p) => ({
                              ...p,
                              essayTimeMinutes: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#214C38] mb-1">
                          საერთო ტაიმერი (წთ.)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={600}
                          value={form.totalTimeMinutes}
                          onChange={(e) =>
                            updateForm((p) => ({
                              ...p,
                              totalTimeMinutes: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#347653]/50 bg-[#F4F8F2] tabular-nums font-semibold text-[#214C38]"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-[#5F6C62]">
                      „საერთო ტაიმერი“ განსაზღვრავს სამივე ეტაპის ერთიან უკუთვლას, რომელიც გვერდის განახლებისას არ ნულდება.
                    </p>

                    <div className="pt-3 border-t border-[#ECEEE6] space-y-2">
                      <label className="block text-xs font-medium text-[#4A574D]">
                        სიმულაციის ბარათის ქავერ-ფოტო
                      </label>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                        <div className="w-full sm:w-48 aspect-[16/10] rounded-xl overflow-hidden border border-[#E1E2D7] bg-[#F4F5EF] flex items-center justify-center shrink-0">
                          {coverPreview ? (
                            <AdaptiveCover
                              src={coverPreview}
                              alt="ქავერი"
                              mode="card"
                              className="w-full h-full"
                            />
                          ) : (
                            <ImagePlus size={22} className="text-[#9AA49A]" />
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={uploadingCover}
                            onClick={() => coverInputRef.current?.click()}
                            className="py-2 px-3.5 rounded-xl bg-[#EEF4EC] hover:bg-[#E1ECE0] text-xs font-medium text-[#214C38]"
                          >
                            {uploadingCover
                              ? 'იტვირთება...'
                              : coverPreview
                                ? 'ფოტოს შეცვლა'
                                : 'ქავერის ატვირთვა'}
                          </button>
                          {coverPreview && (
                            <button
                              type="button"
                              onClick={handleDeleteCover}
                              className="py-2 px-3.5 rounded-xl bg-[#FCEFEE] hover:bg-[#F6DCDA] text-xs font-medium text-[#992F2B]"
                            >
                              წაშლა
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* PART I: EDITING */}
                {sectionTab === 'editing' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          დავალების პირობა
                        </label>
                        <input
                          type="text"
                          value={form.editingInstruction}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, editingInstruction: e.target.value }))
                          }
                          className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#8A5A16]"
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-[#4A574D] mb-1">
                            გასარედაქტირებელი ტექსტი
                          </label>
                          <textarea
                            rows={8}
                            value={form.editingOriginalText}
                            onChange={(e) =>
                              updateForm((p) => ({ ...p, editingOriginalText: e.target.value }))
                            }
                            className="w-full p-3.5 text-sm leading-relaxed rounded-xl border border-[#E6D1A8] bg-[#FCF9F0] outline-none focus:border-[#8A5A16]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#4A574D] mb-1">
                            სწორი, გასწორებული ტექსტი
                          </label>
                          <textarea
                            rows={8}
                            value={form.editingCorrectedText}
                            onChange={(e) =>
                              updateForm((p) => ({ ...p, editingCorrectedText: e.target.value }))
                            }
                            className="w-full p-3.5 text-sm leading-relaxed rounded-xl border border-[#C6E4D3] bg-[#F4FAF6] outline-none focus:border-[#347653]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          დამატებითი შენიშვნები
                        </label>
                        <textarea
                          rows={2}
                          value={form.editingExtraNotes}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, editingExtraNotes: e.target.value }))
                          }
                          className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#214C38]">
                          შეცდომების ჩამონათვალი ({form.editingErrors.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            updateForm((p) => ({
                              ...p,
                              editingErrors: [
                                ...p.editingErrors,
                                {
                                  key: uid(),
                                  incorrectFragment: '',
                                  correctFragment: '',
                                  errorType: SIM_ERROR_TYPES[0],
                                  category: 'grammar',
                                  points: 1,
                                  alternativesText: '',
                                  explanation: '',
                                },
                              ],
                            }))
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#347653] text-white text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Plus size={13} /> შეცდომის დამატება
                        </button>
                      </div>

                      {form.editingErrors.map((errItem, idx) => (
                        <div
                          key={errItem.key}
                          className="rounded-xl border border-[#E1E2D7] bg-[#FAF9F5] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#214C38]">#{idx + 1}</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    editingErrors: moveItem(p.editingErrors, idx, -1),
                                  }))
                                }
                                className="p-1 text-[#6E7A70] disabled:opacity-30"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === form.editingErrors.length - 1}
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    editingErrors: moveItem(p.editingErrors, idx, 1),
                                  }))
                                }
                                className="p-1 text-[#6E7A70] disabled:opacity-30"
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateForm((p) => {
                                    const copy = [...p.editingErrors];
                                    copy.splice(idx + 1, 0, { ...errItem, key: uid() });
                                    return { ...p, editingErrors: copy };
                                  })
                                }
                                className="p-1 text-[#347653]"
                              >
                                <Copy size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    editingErrors: p.editingErrors.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="p-1 text-[#B03A36]"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={errItem.incorrectFragment}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  editingErrors: p.editingErrors.map((x, i) =>
                                    i === idx ? { ...x, incorrectFragment: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="არასწორი"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E6C5C3] bg-white"
                            />
                            <input
                              type="text"
                              value={errItem.correctFragment}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  editingErrors: p.editingErrors.map((x, i) =>
                                    i === idx ? { ...x, correctFragment: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="სწორი"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#C6E4D3] bg-white"
                            />
                            <select
                              value={errItem.errorType}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  editingErrors: p.editingErrors.map((x, i) =>
                                    i === idx ? { ...x, errorType: e.target.value } : x
                                  ),
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                            >
                              {SIM_ERROR_TYPES.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <select
                              value={errItem.category}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  editingErrors: p.editingErrors.map((x, i) =>
                                    i === idx
                                      ? {
                                          ...x,
                                          category: e.target.value as 'grammar' | 'style' | 'punctuation',
                                        }
                                      : x
                                  ),
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                            >
                              <option value="grammar">გრამატიკა/მორფ./ორთოგ.</option>
                              <option value="style">სტილისტიკა</option>
                              <option value="punctuation">პუნქტუაცია</option>
                            </select>
                            <input
                              type="number"
                              min={0.5}
                              max={5}
                              step={0.5}
                              value={errItem.points}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  editingErrors: p.editingErrors.map((x, i) =>
                                    i === idx ? { ...x, points: Number(e.target.value) || 1 } : x
                                  ),
                                }))
                              }
                              title="ქულა"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white tabular-nums"
                            />
                            <input
                              type="text"
                              value={errItem.alternativesText}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  editingErrors: p.editingErrors.map((x, i) =>
                                    i === idx ? { ...x, alternativesText: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="ალტერნატივები (| გამყოფით)"
                              className="sm:col-span-2 px-2.5 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={errItem.explanation}
                            onChange={(e) =>
                              updateForm((p) => ({
                                ...p,
                                editingErrors: p.editingErrors.map((x, i) =>
                                  i === idx ? { ...x, explanation: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder="დეტალური განმარტება..."
                            className="w-full p-2 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* PART II: TEXT COMPREHENSION */}
                {sectionTab === 'comprehension' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                        <div className="sm:col-span-7 space-y-3">
                          <input
                            type="text"
                            value={form.compTextTitle}
                            onChange={(e) =>
                              updateForm((p) => ({ ...p, compTextTitle: e.target.value }))
                            }
                            placeholder="ტექსტის სათაური"
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7]"
                          />
                          <input
                            type="text"
                            value={form.compAuthorName}
                            onChange={(e) =>
                              updateForm((p) => ({ ...p, compAuthorName: e.target.value }))
                            }
                            placeholder="ავტორი (არასავალდებულო)"
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7]"
                          />
                        </div>
                        <div className="sm:col-span-5 space-y-2">
                          <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E1E2D7] bg-[#F4F5EF] flex items-center justify-center">
                            {coverPreview ? (
                              <AdaptiveCover
                                src={coverPreview}
                                alt="ქავერი"
                                mode="card"
                                className="w-full h-full"
                              />
                            ) : (
                              <ImagePlus size={20} className="text-[#9AA49A]" />
                            )}
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={uploadingCover}
                              onClick={() => coverInputRef.current?.click()}
                              className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#EEF4EC] text-[11px] font-medium text-[#214C38]"
                            >
                              {uploadingCover
                                ? 'იტვირთება...'
                                : coverPreview
                                  ? 'ფოტოს შეცვლა'
                                  : 'ქავერის ატვირთვა'}
                            </button>
                            {coverPreview && (
                              <button
                                type="button"
                                onClick={handleDeleteCover}
                                className="py-1.5 px-2.5 rounded-lg bg-[#FCEFEE] text-[11px] font-medium text-[#992F2B]"
                              >
                                წაშლა
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <textarea
                        rows={10}
                        value={form.compMainText}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, compMainText: e.target.value }))
                        }
                        placeholder="ტექსტის სრული შინაარსი..."
                        className="w-full p-4 text-sm leading-relaxed rounded-xl border border-[#E1E2D7] bg-[#FCFBF7]"
                      />
                    </div>

                    <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-sm text-[#214C38]">
                          კითხვები ({form.compQuestions.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            updateForm((p) => ({
                              ...p,
                              compQuestions: [
                                ...p.compQuestions,
                                {
                                  key: uid(),
                                  prompt: '',
                                  skillTag: SIM_SKILL_TAGS[0],
                                  explanation: '',
                                  sourceExcerpt: '',
                                  points: 1,
                                  options: [
                                    { key: uid(), label: '', isCorrect: true },
                                    { key: uid(), label: '', isCorrect: false },
                                    { key: uid(), label: '', isCorrect: false },
                                    { key: uid(), label: '', isCorrect: false },
                                  ],
                                },
                              ],
                            }))
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#347653] text-white text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Plus size={13} /> კითხვის დამატება
                        </button>
                      </div>

                      {form.compQuestions.map((q, qIdx) => (
                        <div
                          key={q.key}
                          className="rounded-xl border border-[#C3DEC5] bg-[#F5F9F5] p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#214C38]">
                              კითხვა #{qIdx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={qIdx === 0}
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    compQuestions: moveItem(p.compQuestions, qIdx, -1),
                                  }))
                                }
                                className="p-1 text-[#6E7A70] disabled:opacity-30"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={qIdx === form.compQuestions.length - 1}
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    compQuestions: moveItem(p.compQuestions, qIdx, 1),
                                  }))
                                }
                                className="p-1 text-[#6E7A70] disabled:opacity-30"
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateForm((p) => {
                                    const copy = [...p.compQuestions];
                                    copy.splice(qIdx + 1, 0, {
                                      ...q,
                                      key: uid(),
                                      options: q.options.map((o) => ({ ...o, key: uid() })),
                                    });
                                    return { ...p, compQuestions: copy };
                                  })
                                }
                                className="p-1 text-[#347653]"
                              >
                                <Copy size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateForm((p) => ({
                                    ...p,
                                    compQuestions: p.compQuestions.filter((_, i) => i !== qIdx),
                                  }))
                                }
                                className="p-1 text-[#B03A36]"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={q.prompt}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  compQuestions: p.compQuestions.map((x, i) =>
                                    i === qIdx ? { ...x, prompt: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="კითხვა..."
                              className="sm:col-span-7 px-3 py-1.5 text-sm rounded-lg border border-[#E1E2D7] bg-white"
                            />
                            <select
                              value={q.skillTag}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  compQuestions: p.compQuestions.map((x, i) =>
                                    i === qIdx ? { ...x, skillTag: e.target.value } : x
                                  ),
                                }))
                              }
                              className="sm:col-span-3 px-2 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                            >
                              <option value="">უნარი...</option>
                              {SIM_SKILL_TAGS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={0.5}
                              step={0.5}
                              value={q.points}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  compQuestions: p.compQuestions.map((x, i) =>
                                    i === qIdx ? { ...x, points: Number(e.target.value) || 1 } : x
                                  ),
                                }))
                              }
                              className="sm:col-span-2 px-2 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white tabular-nums"
                              title="ქულა"
                            />
                          </div>

                          <div className="space-y-1.5">
                            {q.options.map((opt, oIdx) => (
                              <div key={opt.key} className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={opt.isCorrect}
                                  onChange={(e) =>
                                    updateForm((p) => ({
                                      ...p,
                                      compQuestions: p.compQuestions.map((x, i) =>
                                        i === qIdx
                                          ? {
                                              ...x,
                                              options: x.options.map((o, oi) =>
                                                oi === oIdx
                                                  ? { ...o, isCorrect: e.target.checked }
                                                  : o
                                              ),
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  className="accent-[#347653]"
                                />
                                <input
                                  type="text"
                                  value={opt.label}
                                  onChange={(e) =>
                                    updateForm((p) => ({
                                      ...p,
                                      compQuestions: p.compQuestions.map((x, i) =>
                                        i === qIdx
                                          ? {
                                              ...x,
                                              options: x.options.map((o, oi) =>
                                                oi === oIdx ? { ...o, label: e.target.value } : o
                                              ),
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  placeholder={`ვარიანტი ${oIdx + 1}`}
                                  className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={q.options.length <= 2}
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      compQuestions: p.compQuestions.map((x, i) =>
                                        i === qIdx
                                          ? {
                                              ...x,
                                              options: x.options.filter((_, oi) => oi !== oIdx),
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  className="p-1 text-[#B03A36] disabled:opacity-30"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateForm((p) => ({
                                  ...p,
                                  compQuestions: p.compQuestions.map((x, i) =>
                                    i === qIdx
                                      ? {
                                          ...x,
                                          options: [
                                            ...x.options,
                                            { key: uid(), label: '', isCorrect: false },
                                          ],
                                        }
                                      : x
                                  ),
                                }))
                              }
                              className="text-[11px] font-semibold text-[#347653]"
                            >
                              + ვარიანტის დამატება
                            </button>
                          </div>

                          <textarea
                            rows={2}
                            value={q.explanation}
                            onChange={(e) =>
                              updateForm((p) => ({
                                ...p,
                                compQuestions: p.compQuestions.map((x, i) =>
                                  i === qIdx ? { ...x, explanation: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder="სწორი პასუხის განმარტება..."
                            className="w-full p-2 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                          />
                          <input
                            type="text"
                            value={q.sourceExcerpt}
                            onChange={(e) =>
                              updateForm((p) => ({
                                ...p,
                                compQuestions: p.compQuestions.map((x, i) =>
                                  i === qIdx ? { ...x, sourceExcerpt: e.target.value } : x
                                ),
                              }))
                            }
                            placeholder="ტექსტის დასაყრდენი მონაკვეთი (ციტატა)..."
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#E1E2D7] bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* PART III: ESSAY */}
                {sectionTab === 'essay' && (
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          თემის სათაური
                        </label>
                        <input
                          type="text"
                          value={form.essayTitle}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, essayTitle: e.target.value }))
                          }
                          className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          მაქსიმალური ქულა
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={form.essayMaxScore}
                          onChange={(e) =>
                            updateForm((p) => ({
                              ...p,
                              essayMaxScore: Number(e.target.value) || 1,
                            }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#D4E7E4] bg-[#F4F9F8] p-4 space-y-3">
                      <div className="text-xs font-semibold text-[#1F564F]">
                        მხატვრული ტექსტი (3. ტექსტის მიხედვით თემის დაწერა)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#4A574D] mb-1">
                            ტექსტის სათაური (არასავალდებულო)
                          </label>
                          <input
                            type="text"
                            value={form.essayLiteraryTitle}
                            onChange={(e) =>
                              updateForm((p) => ({ ...p, essayLiteraryTitle: e.target.value }))
                            }
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#4A574D] mb-1">
                            ავტორი (არასავალდებულო)
                          </label>
                          <input
                            type="text"
                            value={form.essayLiteraryAuthor}
                            onChange={(e) =>
                              updateForm((p) => ({ ...p, essayLiteraryAuthor: e.target.value }))
                            }
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] bg-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          მხატვრული ტექსტი
                        </label>
                        <textarea
                          rows={8}
                          value={form.essayLiteraryText}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, essayLiteraryText: e.target.value }))
                          }
                          placeholder="ჩასვი მხატვრული ტექსტი, რომლის მიხედვითაც მოსწავლემ უნდა დაწეროს თემა..."
                          className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7] bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        თემის პირობა
                      </label>
                      <textarea
                        rows={4}
                        value={form.essayPrompt}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, essayPrompt: e.target.value }))
                        }
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        დამატებითი ინსტრუქციები
                      </label>
                      <textarea
                        rows={3}
                        value={form.essayInstructions}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, essayInstructions: e.target.value }))
                        }
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        შეფასების კრიტერიუმები
                      </label>
                      <textarea
                        rows={5}
                        value={form.essayCriteria}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, essayCriteria: e.target.value }))
                        }
                        placeholder="მაგ: • თემის გააზრება — 6 ქულა..."
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7]"
                      />
                    </div>
                  </div>
                )}

                {/* Sticky Save Bar */}
                <div className="sticky bottom-3 z-10 rounded-2xl bg-[#FBF8F0]/95 backdrop-blur border border-[#D8DACD] shadow-sm p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave('draft')}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-[#F1F1EC] border border-[#D6D8CB] text-xs font-medium text-[#214C38] inline-flex items-center gap-1.5"
                    >
                      <Save size={14} /> მონახაზად შენახვა
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave('published')}
                      className="px-4 py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-xs font-medium text-white inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 size={14} /> {saving ? 'ინახება...' : 'გამოქვეყნება'}
                    </button>
                    {form.id && form.status === 'published' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSave('hidden')}
                        className="px-3.5 py-2 rounded-xl bg-[#ECEEE7] hover:bg-[#DFE3D8] text-xs font-medium text-[#4A574D] inline-flex items-center gap-1.5"
                      >
                        <EyeOff size={14} /> დამალვა
                      </button>
                    )}
                  </div>

                  {form.id && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDeleteSim(form.id!)}
                      className="px-3.5 py-2 rounded-xl bg-[#FCEFEE] hover:bg-[#F6DCDA] text-xs font-medium text-[#992F2B] inline-flex items-center gap-1.5"
                    >
                      <Trash2 size={14} /> წაშლა
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
