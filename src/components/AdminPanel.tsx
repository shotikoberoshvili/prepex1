import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bot,
  BookOpen,
  ClipboardCheck,
  Headphones,
  ImagePlus,
  Mail,
  Pencil,
  Plus,
  Save,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest, formatBytes, formatGeorgianDate } from '../lib/api';
import { CHAPTER_COMPONENTS, QUESTION_TYPE_LABELS } from '../types/prepex';
import type {
  AdminExamAttemptItem,
  AdminUserItem,
  AuthUser,
  ChapterDetail,
  ComponentKey,
  ContactMessageItem,
  ExamDetail,
  ExamSummary,
  PipoCategory,
  PipoKnowledgeEntry,
  PracticeIconKey,
  PracticeModule,
  PracticeQuestionItem,
  QuestionType,
  WorkDetail,
  WorkSummary,
} from '../types/prepex';
import { RichTextView } from './RichTextView';
import { AdminMaterialsStudio } from './AdminMaterialsStudio';
import { AdminSimulationStudio } from './AdminSimulationStudio';

interface AdminPanelProps {
  user: AuthUser | null;
  onDataChanged: () => void;
  onOpenAuth: () => void;
}

type AdminTab = 'materials' | 'practice' | 'exams' | 'pipo' | 'users' | 'settings';

export function AdminPanel({ user, onDataChanged, onOpenAuth }: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('materials');
  const [materialsSubTab, setMaterialsSubTab] = useState<'items' | 'works'>('items');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Materials state
  const [works, setWorks] = useState<WorkSummary[]>([]);
  const [selectedWork, setSelectedWork] = useState<WorkDetail | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<ChapterDetail | null>(null);
  const [activeCompKey, setActiveCompKey] = useState<ComponentKey>('short_summary');
  const [compTitle, setCompTitle] = useState('');
  const [compContent, setCompContent] = useState('');
  const [previewRich, setPreviewRich] = useState(false);

  const [newWorkTitle, setNewWorkTitle] = useState('');
  const [newWorkAuthor, setNewWorkAuthor] = useState('');
  const [newWorkDesc, setNewWorkDesc] = useState('');
  const [editWorkTitle, setEditWorkTitle] = useState('');
  const [editWorkAuthor, setEditWorkAuthor] = useState('');
  const [editWorkDesc, setEditWorkDesc] = useState('');
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [renamingChapterId, setRenamingChapterId] = useState<string | null>(null);
  const [renameChapterValue, setRenameChapterValue] = useState('');
  const [uploading, setUploading] = useState(false);

  // Exams state
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [selectedExam, setSelectedExam] = useState<ExamDetail | null>(null);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamDesc, setNewExamDesc] = useState('');
  const [newExamInst, setNewExamInst] = useState('');
  const [newExamTime, setNewExamTime] = useState(30);

  // Question form
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [qType, setQType] = useState<QuestionType>('single_choice');
  const [qPrompt, setQPrompt] = useState('');
  const [qPassage, setQPassage] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qPoints, setQPoints] = useState(1);
  const [qKeywords, setQKeywords] = useState('');
  const [qSample, setQSample] = useState('');
  const [qOptions, setQOptions] = useState<Array<{ label: string; isCorrect: boolean }>>([
    { label: '', isCorrect: true },
    { label: '', isCorrect: false },
    { label: '', isCorrect: false },
    { label: '', isCorrect: false },
  ]);

  // PIPO state
  const [pipoStyle, setPipoStyle] = useState('');
  const [pipoInstructions, setPipoInstructions] = useState('');
  const [pipoCategories, setPipoCategories] = useState<PipoCategory[]>([]);
  const [pipoEntries, setPipoEntries] = useState<PipoKnowledgeEntry[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState<'conversation' | 'prepex' | 'study'>('study');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryCatId, setEntryCatId] = useState('');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryPatterns, setEntryPatterns] = useState('');
  const [entryAnswer, setEntryAnswer] = useState('');
  const [entryKeywords, setEntryKeywords] = useState('');

  // Users & Settings state
  const [adminUsers, setAdminUsers] = useState<AdminUserItem[]>([]);
  const [examDate, setExamDate] = useState('');
  const [examTitleSetting, setExamTitleSetting] = useState('');
  const [contactMessages, setContactMessages] = useState<ContactMessageItem[]>([]);

  // Exam results sub-tab
  const [examSubTab, setExamSubTab] = useState<'simulations' | 'sim_attempts' | 'manage' | 'results'>('simulations');
  const [adminAttempts, setAdminAttempts] = useState<AdminExamAttemptItem[]>([]);

  // Practice state
  const [practiceModules, setPracticeModules] = useState<PracticeModule[]>([]);
  const [selectedPracticeMod, setSelectedPracticeMod] = useState<PracticeModule | null>(null);
  const [practiceQuestions, setPracticeQuestions] = useState<PracticeQuestionItem[]>([]);
  const [pmEditId, setPmEditId] = useState<string | null>(null);
  const [pmTitle, setPmTitle] = useState('');
  const [pmDesc, setPmDesc] = useState('');
  const [pmIcon, setPmIcon] = useState<PracticeIconKey>('pencil');
  const [pmRoute, setPmRoute] = useState<'practice' | 'library' | 'exam'>('practice');
  const [pmPublished, setPmPublished] = useState(true);

  const [pqEditId, setPqEditId] = useState<string | null>(null);
  const [pqPrompt, setPqPrompt] = useState('');
  const [pqPassage, setPqPassage] = useState('');
  const [pqExplanation, setPqExplanation] = useState('');
  const [pqPublished, setPqPublished] = useState(true);
  const [pqOptions, setPqOptions] = useState<Array<{ label: string; isCorrect: boolean }>>([
    { label: '', isCorrect: true },
    { label: '', isCorrect: false },
    { label: '', isCorrect: false },
    { label: '', isCorrect: false },
  ]);

  function flash(msg: string) {
    setError(null);
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  }

  async function loadWorks() {
    const res = await apiRequest<{ works: WorkSummary[] }>('/api/works?all=1');
    setWorks(res.works);
  }

  async function loadWorkDetail(workId: string) {
    const res = await apiRequest<{ work: WorkDetail }>(`/api/works/${workId}`);
    setSelectedWork(res.work);
    setEditWorkTitle(res.work.title);
    setEditWorkAuthor(res.work.author);
    setEditWorkDesc(res.work.description);
  }

  async function loadChapterDetail(chapterId: string, keepKey?: ComponentKey) {
    const res = await apiRequest<{ chapter: ChapterDetail }>(`/api/chapters/${chapterId}`);
    setSelectedChapter(res.chapter);
    const key = keepKey || activeCompKey;
    setActiveCompKey(key);
    const mat = res.chapter.materials.find((m) => m.componentKey === key);
    setCompTitle(mat?.title || CHAPTER_COMPONENTS.find((c) => c.key === key)?.label || '');
    setCompContent(mat?.content || '');
  }

  async function loadExams() {
    const res = await apiRequest<{ exams: ExamSummary[] }>('/api/exams?all=1');
    setExams(res.exams);
  }

  async function loadExamDetail(examId: string) {
    const res = await apiRequest<{ exam: ExamDetail }>(`/api/exams/${examId}?admin=1`);
    setSelectedExam(res.exam);
  }

  async function loadPipoAdmin() {
    const res = await apiRequest<{
      style: string;
      instructions: string;
      categories: PipoCategory[];
      entries: PipoKnowledgeEntry[];
    }>('/api/admin/pipo');
    setPipoStyle(res.style);
    setPipoInstructions(res.instructions);
    setPipoCategories(res.categories);
    setPipoEntries(res.entries);
    if (!entryCatId && res.categories[0]) setEntryCatId(res.categories[0].id);
  }

  async function loadAdminUsers() {
    const res = await apiRequest<{ users: AdminUserItem[] }>('/api/admin/users');
    setAdminUsers(res.users);
  }

  async function loadSettings() {
    const res = await apiRequest<{ examDate: string; examTitle: string }>('/api/settings');
    setExamDate(res.examDate);
    setExamTitleSetting(res.examTitle);
  }

  async function loadPracticeModules() {
    const res = await apiRequest<{ modules: PracticeModule[] }>('/api/practice/modules?all=1');
    setPracticeModules(res.modules);
  }

  async function loadPracticeQuestions(moduleId: string) {
    const res = await apiRequest<{ questions: PracticeQuestionItem[] }>(
      `/api/practice/modules/${moduleId}/questions?admin=1`
    );
    setPracticeQuestions(res.questions);
  }

  async function loadAdminAttempts() {
    const res = await apiRequest<{ attempts: AdminExamAttemptItem[] }>('/api/admin/exam-attempts');
    setAdminAttempts(res.attempts);
  }

  async function loadContactMessages() {
    const res = await apiRequest<{ messages: ContactMessageItem[] }>('/api/admin/contact-messages');
    setContactMessages(res.messages);
  }

  useEffect(() => {
    if (user?.role !== 'admin') return;
    setError(null);
    Promise.all([
      loadWorks(),
      loadExams(),
      loadPipoAdmin(),
      loadAdminUsers(),
      loadSettings(),
      loadPracticeModules(),
      loadAdminAttempts(),
      loadContactMessages(),
    ]).catch((err) =>
      setError(err instanceof Error ? err.message : 'მონაცემების ჩატვირთვა ვერ მოხერხდა.')
    );
  }, [user?.id, user?.role]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto rounded-2xl bg-white border border-[#E1E2D7] p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FCEFEE] text-[#B03A36] flex items-center justify-center mx-auto">
          <ShieldAlert size={22} />
        </div>
        <h1 className="font-editorial text-2xl font-bold text-[#214C38]">წვდომა შეზღუდულია</h1>
        <p className="text-sm text-[#5F6C62] leading-relaxed">
          ადმინისტრატორის პანელი დაცულია სერვერის მხარეს. მასზე წვდომა აქვს მხოლოდ ავტორიზებულ ადმინისტრატორს.
        </p>
        {!user && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium"
          >
            შესვლა ადმინის ანგარიშით
          </button>
        )}
      </div>
    );
  }

  // Formatting toolbar insert helper for the 9 components editor
  function insertSnippet(snippet: string) {
    setCompContent((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  }

  // Material CRUD handlers
  async function handleCreateWork(e: React.FormEvent) {
    e.preventDefault();
    if (!newWorkTitle.trim()) return;
    try {
      const res = await apiRequest<{ id: string }>('/api/admin/works', {
        method: 'POST',
        body: JSON.stringify({
          title: newWorkTitle,
          author: newWorkAuthor,
          description: newWorkDesc,
        }),
      });
      setNewWorkTitle('');
      setNewWorkAuthor('');
      setNewWorkDesc('');
      await loadWorks();
      await loadWorkDetail(res.id);
      setSelectedChapter(null);
      onDataChanged();
      flash('ნაწარმოები დაემატა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleUpdateWork(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWork) return;
    try {
      await apiRequest(`/api/admin/works/${selectedWork.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editWorkTitle,
          author: editWorkAuthor,
          description: editWorkDesc,
          isPublished: selectedWork.isPublished,
        }),
      });
      await loadWorks();
      await loadWorkDetail(selectedWork.id);
      onDataChanged();
      flash('ნაწარმოები განახლდა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleDeleteWork(workId: string) {
    if (!window.confirm('წაიშალოს ნაწარმოები თავებთან და აუდიოფაილებთან ერთად?')) return;
    try {
      await apiRequest(`/api/admin/works/${workId}`, { method: 'DELETE' });
      if (selectedWork?.id === workId) {
        setSelectedWork(null);
        setSelectedChapter(null);
      }
      await loadWorks();
      onDataChanged();
      flash('ნაწარმოები წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function moveWork(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= works.length) return;
    const reordered = [...works];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(target, 0, item);
    setWorks(reordered);
    await apiRequest('/api/admin/works/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: reordered.map((w) => w.id) }),
    });
    onDataChanged();
  }

  async function handleCoverUpload(file: File) {
    if (!selectedWork) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('cover', file);
      await apiRequest(`/api/admin/works/${selectedWork.id}/cover`, {
        method: 'POST',
        body: fd,
      });
      await loadWorkDetail(selectedWork.id);
      await loadWorks();
      onDataChanged();
      flash('ქავერის ფოტო აიტვირთა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ფოტოს ატვირთვა ვერ მოხერხდა.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteWorkCover() {
    if (!selectedWork || !selectedWork.coverUrl) return;
    if (!window.confirm('წაიშალოს ნაწარმოების ქავერის ფოტო?')) return;
    setUploading(true);
    setError(null);
    try {
      await apiRequest(`/api/admin/works/${selectedWork.id}/cover`, {
        method: 'DELETE',
      });
      await loadWorkDetail(selectedWork.id);
      await loadWorks();
      onDataChanged();
      flash('ქავერის ფოტო წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ქავერის წაშლა ვერ მოხერხდა.');
    } finally {
      setUploading(false);
    }
  }

  async function handleAddChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWork || !newChapterTitle.trim()) return;
    try {
      const res = await apiRequest<{ id: string }>(`/api/admin/works/${selectedWork.id}/chapters`, {
        method: 'POST',
        body: JSON.stringify({ title: newChapterTitle }),
      });
      setNewChapterTitle('');
      await loadWorkDetail(selectedWork.id);
      await loadChapterDetail(res.id, 'short_summary');
      onDataChanged();
      flash('ახალი თავი დაემატა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleRenameChapter(chapterId: string) {
    if (!selectedWork || !renameChapterValue.trim()) return;
    try {
      await apiRequest(`/api/admin/chapters/${chapterId}`, {
        method: 'PUT',
        body: JSON.stringify({ title: renameChapterValue }),
      });
      setRenamingChapterId(null);
      await loadWorkDetail(selectedWork.id);
      if (selectedChapter?.id === chapterId) await loadChapterDetail(chapterId, activeCompKey);
      flash('თავის სათაური შეიცვალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleDeleteChapter(chapterId: string) {
    if (!selectedWork || !window.confirm('წაიშალოს ეს თავი და მისი მასალები?')) return;
    try {
      await apiRequest(`/api/admin/chapters/${chapterId}`, { method: 'DELETE' });
      if (selectedChapter?.id === chapterId) setSelectedChapter(null);
      await loadWorkDetail(selectedWork.id);
      onDataChanged();
      flash('თავი წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function moveChapter(idx: number, dir: -1 | 1) {
    if (!selectedWork) return;
    const target = idx + dir;
    if (target < 0 || target >= selectedWork.chapters.length) return;
    const reordered = [...selectedWork.chapters];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(target, 0, item);
    setSelectedWork({ ...selectedWork, chapters: reordered });
    await apiRequest(`/api/admin/works/${selectedWork.id}/chapters/reorder`, {
      method: 'POST',
      body: JSON.stringify({ orderedIds: reordered.map((c) => c.id) }),
    });
  }

  async function handleSaveMaterial() {
    if (!selectedChapter) return;
    try {
      await apiRequest(`/api/admin/chapters/${selectedChapter.id}/materials/${activeCompKey}`, {
        method: 'PUT',
        body: JSON.stringify({ title: compTitle, content: compContent }),
      });
      await loadChapterDetail(selectedChapter.id, activeCompKey);
      if (selectedWork) await loadWorkDetail(selectedWork.id);
      onDataChanged();
      flash('კომპონენტი შეინახა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.');
    }
  }

  async function handleAudioUpload(file: File) {
    if (!selectedChapter) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('audio', file);
      await apiRequest(`/api/admin/chapters/${selectedChapter.id}/audio`, {
        method: 'POST',
        body: fd,
      });
      await loadChapterDetail(selectedChapter.id, activeCompKey);
      if (selectedWork) await loadWorkDetail(selectedWork.id);
      onDataChanged();
      flash('MP3 აუდიო აიტვირთა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MP3 ატვირთვა ვერ მოხერხდა.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAudio() {
    if (!selectedChapter || !window.confirm('წაიშალოს ამ თავის MP3 ფაილი?')) return;
    try {
      await apiRequest(`/api/admin/chapters/${selectedChapter.id}/audio`, { method: 'DELETE' });
      await loadChapterDetail(selectedChapter.id, activeCompKey);
      if (selectedWork) await loadWorkDetail(selectedWork.id);
      onDataChanged();
      flash('აუდიოფაილი წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  // Exam CRUD handlers
  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    if (!newExamTitle.trim()) return;
    try {
      const res = await apiRequest<{ id: string }>('/api/admin/exams', {
        method: 'POST',
        body: JSON.stringify({
          title: newExamTitle,
          description: newExamDesc,
          instructions: newExamInst,
          timeLimitMinutes: newExamTime,
          isPublished: true,
        }),
      });
      setNewExamTitle('');
      setNewExamDesc('');
      setNewExamInst('');
      await loadExams();
      await loadExamDetail(res.id);
      onDataChanged();
      flash('გამოცდა შეიქმნა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function toggleExamPublish(ex: ExamSummary) {
    try {
      await apiRequest(`/api/admin/exams/${ex.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: ex.title,
          description: ex.description,
          instructions: ex.instructions,
          timeLimitMinutes: ex.timeLimitMinutes,
          isPublished: !ex.isPublished,
        }),
      });
      await loadExams();
      if (selectedExam?.id === ex.id) await loadExamDetail(ex.id);
      onDataChanged();
      flash(ex.isPublished ? 'გამოცდა დაიმალა.' : 'გამოცდა გამოქვეყნდა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleDeleteExam(examId: string) {
    if (!window.confirm('წაიშალოს გამოცდა და მისი ყველა დავალება?')) return;
    try {
      await apiRequest(`/api/admin/exams/${examId}`, { method: 'DELETE' });
      if (selectedExam?.id === examId) setSelectedExam(null);
      await loadExams();
      onDataChanged();
      flash('გამოცდა წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  function resetQuestionForm() {
    setEditingQId(null);
    setQType('single_choice');
    setQPrompt('');
    setQPassage('');
    setQExplanation('');
    setQPoints(1);
    setQKeywords('');
    setQSample('');
    setQOptions([
      { label: '', isCorrect: true },
      { label: '', isCorrect: false },
      { label: '', isCorrect: false },
      { label: '', isCorrect: false },
    ]);
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedExam || !qPrompt.trim()) return;
    const payload = {
      type: qType,
      prompt: qPrompt,
      passage: qPassage,
      explanation: qExplanation,
      points: qPoints,
      rubricKeywords: qKeywords,
      sampleAnswer: qSample,
      options: qType === 'open_ended' ? [] : qOptions.filter((o) => o.label.trim()),
    };
    try {
      if (editingQId) {
        await apiRequest(`/api/admin/questions/${editingQId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/api/admin/exams/${selectedExam.id}/questions`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      resetQuestionForm();
      await loadExamDetail(selectedExam.id);
      await loadExams();
      onDataChanged();
      flash(editingQId ? 'დავალება განახლდა.' : 'დავალება დაემატა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleDeleteQuestion(qId: string) {
    if (!selectedExam || !window.confirm('წაიშალოს დავალება?')) return;
    await apiRequest(`/api/admin/questions/${qId}`, { method: 'DELETE' });
    await loadExamDetail(selectedExam.id);
    await loadExams();
    flash('დავალება წაიშალა.');
  }

  // PIPO Admin handlers
  async function handleSavePipoConfig(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/admin/pipo/config', {
      method: 'PUT',
      body: JSON.stringify({ style: pipoStyle, instructions: pipoInstructions }),
    });
    flash('PIPO-ს სტილი და ინსტრუქციები შეინახა.');
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await apiRequest('/api/admin/pipo/categories', {
      method: 'POST',
      body: JSON.stringify({ name: newCatName, sourceType: newCatType }),
    });
    setNewCatName('');
    await loadPipoAdmin();
    flash('კატეგორია შეიქმნა.');
  }

  async function handleSaveKnowledge(e: React.FormEvent) {
    e.preventDefault();
    if (!entryTitle.trim() || !entryAnswer.trim() || !entryCatId) return;
    const payload = {
      categoryId: entryCatId,
      title: entryTitle,
      questionPatterns: entryPatterns,
      answer: entryAnswer,
      keywords: entryKeywords,
      isActive: true,
    };
    if (editingEntryId) {
      await apiRequest(`/api/admin/pipo/knowledge/${editingEntryId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest('/api/admin/pipo/knowledge', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    setEditingEntryId(null);
    setEntryTitle('');
    setEntryPatterns('');
    setEntryAnswer('');
    setEntryKeywords('');
    await loadPipoAdmin();
    flash('PIPO-ს ცოდნის ბაზა განახლდა.');
  }

  async function handleDeleteKnowledge(id: string) {
    if (!window.confirm('წაიშალოს ჩანაწერი?')) return;
    await apiRequest(`/api/admin/pipo/knowledge/${id}`, { method: 'DELETE' });
    await loadPipoAdmin();
    flash('ჩანაწერი წაიშალა.');
  }

  async function toggleUserStatus(u: AdminUserItem) {
    const next = u.status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/users/${u.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      await loadAdminUsers();
      flash('სტატუსი განახლდა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function toggleUserRole(u: AdminUserItem) {
    const nextRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await apiRequest(`/api/admin/users/${u.id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: nextRole }),
      });
      await loadAdminUsers();
      flash('მომხმარებლის როლი განახლდა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  // Practice Admin handlers
  function resetPracticeModForm() {
    setPmEditId(null);
    setPmTitle('');
    setPmDesc('');
    setPmIcon('pencil');
    setPmRoute('practice');
    setPmPublished(true);
  }

  async function handleSavePracticeMod(e: React.FormEvent) {
    e.preventDefault();
    if (!pmTitle.trim()) return;
    try {
      const payload = {
        title: pmTitle,
        description: pmDesc,
        icon: pmIcon,
        targetRoute: pmRoute,
        isPublished: pmPublished,
      };
      if (pmEditId) {
        await apiRequest(`/api/admin/practice/modules/${pmEditId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/admin/practice/modules', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      resetPracticeModForm();
      await loadPracticeModules();
      onDataChanged();
      flash(pmEditId ? 'მოდული განახლდა.' : 'მოდული დაემატა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function movePracticeMod(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= practiceModules.length) return;
    const reordered = [...practiceModules];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(target, 0, item);
    setPracticeModules(reordered);
    await apiRequest('/api/admin/practice/modules/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds: reordered.map((m) => m.id) }),
    });
    onDataChanged();
  }

  async function handleDeletePracticeMod(id: string) {
    if (!window.confirm('წაიშალოს მოდული და მისი ყველა დავალება?')) return;
    await apiRequest(`/api/admin/practice/modules/${id}`, { method: 'DELETE' });
    if (selectedPracticeMod?.id === id) {
      setSelectedPracticeMod(null);
      setPracticeQuestions([]);
    }
    await loadPracticeModules();
    onDataChanged();
    flash('მოდული წაიშალა.');
  }

  function resetPracticeQForm() {
    setPqEditId(null);
    setPqPrompt('');
    setPqPassage('');
    setPqExplanation('');
    setPqPublished(true);
    setPqOptions([
      { label: '', isCorrect: true },
      { label: '', isCorrect: false },
      { label: '', isCorrect: false },
      { label: '', isCorrect: false },
    ]);
  }

  async function handleSavePracticeQ(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPracticeMod || !pqPrompt.trim()) return;
    const payload = {
      prompt: pqPrompt,
      passage: pqPassage,
      explanation: pqExplanation,
      isPublished: pqPublished,
      options: pqOptions.filter((o) => o.label.trim()),
    };
    try {
      if (pqEditId) {
        await apiRequest(`/api/admin/practice/questions/${pqEditId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/api/admin/practice/modules/${selectedPracticeMod.id}/questions`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      resetPracticeQForm();
      await loadPracticeQuestions(selectedPracticeMod.id);
      await loadPracticeModules();
      flash(pqEditId ? 'დავალება განახლდა.' : 'დავალება დაემატა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შეცდომა.');
    }
  }

  async function handleDeletePracticeQ(id: string) {
    if (!selectedPracticeMod || !window.confirm('წაიშალოს დავალება?')) return;
    await apiRequest(`/api/admin/practice/questions/${id}`, { method: 'DELETE' });
    await loadPracticeQuestions(selectedPracticeMod.id);
    await loadPracticeModules();
    flash('დავალება წაიშალა.');
  }

  async function handleToggleContactStatus(msg: ContactMessageItem) {
    const next = msg.status === 'new' ? 'read' : 'new';
    await apiRequest(`/api/admin/contact-messages/${msg.id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status: next }),
    });
    await loadContactMessages();
  }

  async function handleDeleteContactMsg(id: string) {
    if (!window.confirm('წაიშალოს ეს შეტყობინება?')) return;
    await apiRequest(`/api/admin/contact-messages/${id}`, { method: 'DELETE' });
    await loadContactMessages();
    flash('შეტყობინება წაიშალა.');
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ examDate, examTitle: examTitleSetting }),
    });
    onDataChanged();
    flash('გამოცდის თარიღი და პარამეტრები განახლდა.');
  }

  async function handleClearExamDate() {
    setExamDate('');
    await apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ examDate: '', examTitle: examTitleSetting }),
    });
    onDataChanged();
    flash('გამოცდის თარიღი გასუფთავდა — მთავარზე გამოჩნდება შეტყობინება.');
  }

  return (
    <div className="space-y-6 animate-prepex-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-bold text-[#214C38]">
            ადმინისტრატორის პანელი
          </h1>
          <p className="text-sm text-[#6E7A70] mt-1">
            მართე ნაწარმოებები, თავები, აუდიოჩანაწერები, გამოცდები, PIPO AI და მომხმარებლები.
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#E6ECE2] overflow-x-auto no-scrollbar">
        {[
          { id: 'materials', label: 'სასწავლო მასალები', icon: BookOpen },
          { id: 'practice', label: 'პრაქტიკა', icon: Pencil },
          { id: 'exams', label: 'გამოცდები', icon: ClipboardCheck },
          { id: 'pipo', label: 'PIPO AI', icon: Bot },
          { id: 'users', label: 'მომხმარებლები', icon: Users },
          { id: 'settings', label: 'პარამეტრები და წერილები', icon: Settings },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as AdminTab)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              tab === id ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#4A574D] hover:text-[#214C38]'
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-[#EAF5EF] border border-[#C6E4D3] px-4 py-3 text-sm text-[#20543E]">
          {notice}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: STUDY MATERIALS (TASKS/TERMS + WORKS/CHAPTERS/MP3)         */}
      {/* ================================================================= */}
      {tab === 'materials' && (
        <div className="space-y-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E1E2D7]">
            <button
              type="button"
              onClick={() => setMaterialsSubTab('items')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                materialsSubTab === 'items'
                  ? 'bg-[#347653] text-white'
                  : 'text-[#4A574D] hover:text-[#214C38]'
              }`}
            >
              დავალებები და ტერმინოლოგია
            </button>
            <button
              type="button"
              onClick={() => setMaterialsSubTab('works')}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                materialsSubTab === 'works'
                  ? 'bg-[#347653] text-white'
                  : 'text-[#4A574D] hover:text-[#214C38]'
              }`}
            >
              ნაწარმოებები (თავები და MP3)
            </button>
          </div>

          {materialsSubTab === 'items' ? (
            <AdminMaterialsStudio onDataChanged={onDataChanged} />
          ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Works Column */}
          <div className="lg:col-span-4 space-y-4">
            <form
              onSubmit={handleCreateWork}
              className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
            >
              <h2 className="font-semibold text-sm text-[#214C38] flex items-center gap-1.5">
                <Plus size={15} className="text-[#347653]" /> ახალი ნაწარმოები
              </h2>
              <input
                type="text"
                required
                value={newWorkTitle}
                onChange={(e) => setNewWorkTitle(e.target.value)}
                placeholder="სათაური (მაგ: ვეფხისტყაოსანი)"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
              />
              <input
                type="text"
                value={newWorkAuthor}
                onChange={(e) => setNewWorkAuthor(e.target.value)}
                placeholder="ავტორი"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
              />
              <textarea
                rows={2}
                value={newWorkDesc}
                onChange={(e) => setNewWorkDesc(e.target.value)}
                placeholder="მოკლე აღწერა"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs font-medium"
              >
                ნაწარმოების დამატება
              </button>
            </form>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-2">
              <div className="text-xs font-medium text-[#6E7A70] px-1">
                ნაწარმოებები ({works.length})
              </div>
              {works.map((w, idx) => (
                <div
                  key={w.id}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                    selectedWork?.id === w.id
                      ? 'border-[#347653] bg-[#F7F5EC]'
                      : 'border-[#E1E2D7] bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      loadWorkDetail(w.id);
                      setSelectedChapter(null);
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="font-medium text-sm text-[#214C38] truncate">{w.title}</div>
                    <div className="text-xs text-[#778278] tabular-nums">
                      {w.author || '—'} · {w.chapterCount} თავი
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveWork(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                      title="ზემოთ"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWork(idx, 1)}
                      disabled={idx === works.length - 1}
                      className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                      title="ქვემოთ"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWork(w.id)}
                      className="p-1 text-[#B03A36] hover:bg-[#FCEFEE] rounded"
                      title="წაშლა"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Work Detail, Chapters & 9-Component Editor */}
          <div className="lg:col-span-8 space-y-5">
            {!selectedWork ? (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center text-sm text-[#6E7A70]">
                აირჩიე ნაწარმოები მარცხნიდან თავების, ქავერის, 9 კომპონენტისა და MP3 აუდიოს სამართავად.
              </div>
            ) : (
              <>
                {/* Work Metadata & Cover Photo */}
                <form
                  onSubmit={handleUpdateWork}
                  className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-base text-[#214C38]">
                      ნაწარმოების რედაქტირება
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-[#EEF4EC] hover:bg-[#DDEBDD] text-xs font-medium text-[#214C38] inline-flex items-center gap-1.5">
                        <ImagePlus size={14} />
                        {uploading ? 'იტვირთება...' : selectedWork.coverUrl ? 'ქავერის შეცვლა' : 'ქავერის ატვირთვა'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleCoverUpload(f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {selectedWork.coverUrl && (
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={handleDeleteWorkCover}
                          className="px-3 py-2 rounded-xl bg-[#FCEFEE] hover:bg-[#F7DFDC] text-xs font-medium text-[#992F2B] inline-flex items-center gap-1"
                        >
                          <Trash2 size={13} /> ქავერის წაშლა
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={editWorkTitle}
                      onChange={(e) => setEditWorkTitle(e.target.value)}
                      className="px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                    />
                    <input
                      type="text"
                      value={editWorkAuthor}
                      onChange={(e) => setEditWorkAuthor(e.target.value)}
                      placeholder="ავტორი"
                      className="px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={editWorkDesc}
                    onChange={(e) => setEditWorkDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#347653] text-white text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Save size={14} /> შენახვა
                    </button>
                  </div>
                </form>

                {/* Chapters Management */}
                <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-base text-[#214C38]">
                      თავები ({selectedWork.chapters.length})
                    </h3>
                    <form onSubmit={handleAddChapter} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newChapterTitle}
                        onChange={(e) => setNewChapterTitle(e.target.value)}
                        placeholder="მაგ: თავი III"
                        className="px-3 py-1.5 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653] w-44"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-[#347653] text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Plus size={14} /> თავის დამატება
                      </button>
                    </form>
                  </div>

                  <div className="space-y-2">
                    {selectedWork.chapters.map((ch, idx) => (
                      <div
                        key={ch.id}
                        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                          selectedChapter?.id === ch.id
                            ? 'border-[#347653] bg-[#F7F5EC]'
                            : 'border-[#E1E2D7]'
                        }`}
                      >
                        {renamingChapterId === ch.id ? (
                          <div className="flex items-center gap-2 flex-1">
                            <input
                              type="text"
                              value={renameChapterValue}
                              onChange={(e) => setRenameChapterValue(e.target.value)}
                              className="px-2.5 py-1 text-sm rounded-lg border border-[#347653] outline-none flex-1"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameChapter(ch.id)}
                              className="px-3 py-1 rounded-lg bg-[#347653] text-white text-xs"
                            >
                              შენახვა
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingChapterId(null)}
                              className="px-2 py-1 text-xs text-[#6E7A70]"
                            >
                              გაუქმება
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => loadChapterDetail(ch.id)}
                            className="text-left flex-1 min-w-0"
                          >
                            <div className="font-medium text-sm text-[#214C38] truncate">
                              {ch.title}
                            </div>
                            <div className="text-xs text-[#778278] tabular-nums">
                              შევსებული: {ch.filledComponents} / 9
                              {ch.hasAudio ? ' · MP3 ატვირთულია' : ''}
                            </div>
                          </button>
                        )}

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingChapterId(ch.id);
                              setRenameChapterValue(ch.title);
                            }}
                            className="px-2 py-1 text-xs text-[#347653] hover:bg-[#DDEBDD] rounded"
                          >
                            სახელი
                          </button>
                          <button
                            type="button"
                            onClick={() => moveChapter(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-[#6E7A70] disabled:opacity-30"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveChapter(idx, 1)}
                            disabled={idx === selectedWork.chapters.length - 1}
                            className="p-1 text-[#6E7A70] disabled:opacity-30"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteChapter(ch.id)}
                            className="p-1 text-[#B03A36] hover:bg-[#FCEFEE] rounded"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Selected Chapter 9-Component & MP3 Editor */}
                {selectedChapter && (
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECEEE6]">
                      <div>
                        <div className="text-xs text-[#347653] font-medium">
                          {selectedChapter.workTitle}
                        </div>
                        <h3 className="font-editorial text-xl font-bold text-[#214C38]">
                          {selectedChapter.title}
                        </h3>
                      </div>

                      {/* MP3 Upload / Replace / Delete */}
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedChapter.audio && (
                          <span className="text-xs text-[#266349] inline-flex items-center gap-1 tabular-nums">
                            <Headphones size={13} /> {selectedChapter.audio.originalName} (
                            {formatBytes(selectedChapter.audio.sizeBytes)})
                          </span>
                        )}
                        <label className="cursor-pointer px-3.5 py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs font-medium inline-flex items-center gap-1.5">
                          <Headphones size={14} />
                          {selectedChapter.audio ? 'MP3-ის შეცვლა' : 'MP3-ის ატვირთვა'}
                          <input
                            type="file"
                            accept=".mp3,audio/mpeg"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleAudioUpload(f);
                            }}
                          />
                        </label>
                        {selectedChapter.audio && (
                          <button
                            type="button"
                            onClick={handleDeleteAudio}
                            className="px-2.5 py-2 rounded-xl border border-[#EABAB8] text-[#B03A36] text-xs hover:bg-[#FCEFEE]"
                          >
                            წაშლა
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 9 Component Switcher */}
                    <div className="flex flex-wrap gap-1.5">
                      {CHAPTER_COMPONENTS.map((comp) => (
                        <button
                          key={comp.key}
                          type="button"
                          onClick={() => {
                            setActiveCompKey(comp.key);
                            const mat = selectedChapter.materials.find(
                              (m) => m.componentKey === comp.key
                            );
                            setCompTitle(mat?.title || comp.label);
                            setCompContent(mat?.content || '');
                            setPreviewRich(false);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            activeCompKey === comp.key
                              ? 'bg-[#347653] text-white'
                              : 'bg-[#EEF4EC] text-[#2F3B31] hover:bg-[#DDEBDD]'
                          }`}
                        >
                          {comp.order}. {comp.shortLabel}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-3">
                      <input
                        type="text"
                        value={compTitle}
                        onChange={(e) => setCompTitle(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm font-medium rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />

                      {/* Formatting Toolbar */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => insertSnippet('## სათაური')}
                            className="px-2.5 py-1 rounded bg-[#EEF4EC] hover:bg-[#DDEBDD]"
                          >
                            სათაური
                          </button>
                          <button
                            type="button"
                            onClick={() => insertSnippet('**მუქი ტექსტი**')}
                            className="px-2.5 py-1 rounded bg-[#EEF4EC] hover:bg-[#DDEBDD] font-semibold"
                          >
                            მუქი
                          </button>
                          <button
                            type="button"
                            onClick={() => insertSnippet('- პუნქტი 1\n- პუნქტი 2')}
                            className="px-2.5 py-1 rounded bg-[#EEF4EC] hover:bg-[#DDEBDD]"
                          >
                            სია
                          </button>
                          <button
                            type="button"
                            onClick={() => insertSnippet('> ციტატა ან შენიშვნა')}
                            className="px-2.5 py-1 rounded bg-[#EEF4EC] hover:bg-[#DDEBDD]"
                          >
                            ციტატა
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              insertSnippet(
                                '| სიტყვა | განმარტება |\n| --- | --- |\n| ნიმუში | მნიშვნელობა |'
                              )
                            }
                            className="px-2.5 py-1 rounded bg-[#EEF4EC] hover:bg-[#DDEBDD]"
                          >
                            ცხრილი
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPreviewRich((p) => !p)}
                          className="text-xs font-medium text-[#347653] underline underline-offset-2"
                        >
                          {previewRich ? 'რედაქტორზე დაბრუნება' : 'წინასწარი ნახვა'}
                        </button>
                      </div>

                      {previewRich ? (
                        <div className="min-h-[220px] rounded-xl border border-[#E1E2D7] p-5 bg-[#FAFBF9]">
                          <RichTextView content={compContent || 'ცარიელი კომპონენტი.'} />
                        </div>
                      ) : (
                        <textarea
                          rows={10}
                          value={compContent}
                          onChange={(e) => setCompContent(e.target.value)}
                          placeholder="ჩაწერე ტექსტი... შეგიძლია გამოიყენო ზემოთ მოცემული ფორმატირების ღილაკები."
                          className="w-full p-4 rounded-xl border border-[#E1E2D7] focus:border-[#347653] outline-none text-sm leading-relaxed"
                        />
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleSaveMaterial}
                          className="px-5 py-2.5 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center gap-2"
                        >
                          <Save size={15} /> კომპონენტის შენახვა
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1B: PRACTICE MODULES & INTERACTIVE QUESTIONS                  */}
      {/* ================================================================= */}
      {tab === 'practice' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleSavePracticeMod}
              className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm text-[#214C38] flex items-center gap-1.5">
                  <Plus size={15} className="text-[#347653]" />
                  {pmEditId ? 'მოდულის რედაქტირება' : 'ახალი პრაქტიკის მოდული'}
                </h2>
                {pmEditId && (
                  <button
                    type="button"
                    onClick={resetPracticeModForm}
                    className="text-xs text-[#6E7A70] underline"
                  >
                    გაუქმება
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={pmTitle}
                onChange={(e) => setPmTitle(e.target.value)}
                placeholder="სათაური (მაგ: რედაქტირება)"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
              <textarea
                rows={2}
                value={pmDesc}
                onChange={(e) => setPmDesc(e.target.value)}
                placeholder="მოკლე აღწერა"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={pmIcon}
                  onChange={(e) => setPmIcon(e.target.value as PracticeIconKey)}
                  className="px-3 py-2 text-xs rounded-xl border border-[#E1E2D7] bg-white"
                >
                  <option value="book">წიგნი (Book)</option>
                  <option value="pencil">ფანქარი (Edit)</option>
                  <option value="sparkles">ნაპერწკალი (Grammar)</option>
                  <option value="file-text">ტექსტი (Reading)</option>
                  <option value="headphones">ყურსასმენი (Audio)</option>
                  <option value="timer">ტაიმერი (Exam)</option>
                  <option value="graduation-cap">აკადემიური</option>
                  <option value="brain">ანალიზი</option>
                </select>
                <select
                  value={pmRoute}
                  onChange={(e) => setPmRoute(e.target.value as 'practice' | 'library' | 'exam')}
                  className="px-3 py-2 text-xs rounded-xl border border-[#E1E2D7] bg-white"
                >
                  <option value="practice">სავარჯიშო (პრაქტიკა)</option>
                  <option value="library">ბიბლიოთეკა</option>
                  <option value="exam">გამოცდის სიმულაცია</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#4A574D]">
                <input
                  type="checkbox"
                  checked={pmPublished}
                  onChange={(e) => setPmPublished(e.target.checked)}
                  className="accent-[#347653]"
                />
                გამოქვეყნებულია (ჩანს მთავარსა და პრაქტიკაში)
              </label>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#347653] text-white text-xs font-medium"
              >
                {pmEditId ? 'განახლება' : 'მოდულის დამატება'}
              </button>
            </form>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-2">
              <div className="text-xs font-medium text-[#6E7A70] px-1">
                მოდულები ({practiceModules.length})
              </div>
              {practiceModules.map((m, idx) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 space-y-2 ${
                    selectedPracticeMod?.id === m.id
                      ? 'border-[#347653] bg-[#F7F5EC]'
                      : 'border-[#E1E2D7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPracticeMod(m);
                        resetPracticeQForm();
                        loadPracticeQuestions(m.id);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="font-medium text-sm text-[#214C38] truncate">{m.title}</div>
                      <div className="text-[11px] text-[#778278] tabular-nums">
                        {m.targetRoute === 'practice'
                          ? `${m.questionCount} დავალება`
                          : m.targetRoute === 'library'
                          ? 'გადადის ბიბლიოთეკაში'
                          : 'გადადის გამოცდაში'}{' '}
                        · {m.isPublished ? 'გამოქვეყნებული' : 'დამალული'}
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => movePracticeMod(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-[#6E7A70] disabled:opacity-30"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePracticeMod(idx, 1)}
                        disabled={idx === practiceModules.length - 1}
                        className="p-1 text-[#6E7A70] disabled:opacity-30"
                      >
                        <ArrowDown size={13} />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setPmEditId(m.id);
                        setPmTitle(m.title);
                        setPmDesc(m.description);
                        setPmIcon(m.icon);
                        setPmRoute(m.targetRoute);
                        setPmPublished(m.isPublished);
                      }}
                      className="text-[#347653] hover:underline"
                    >
                      რედაქტირება
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePracticeMod(m.id)}
                      className="text-[#B03A36] hover:underline"
                    >
                      წაშლა
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {!selectedPracticeMod ? (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center text-sm text-[#6E7A70]">
                აირჩიე მოდული მარცხნიდან პრაქტიკული დავალებების სამართავად.
              </div>
            ) : selectedPracticeMod.targetRoute !== 'practice' ? (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-10 text-center text-sm text-[#6E7A70]">
                მოდული „{selectedPracticeMod.title}“ მითითებულია როგორც{' '}
                {selectedPracticeMod.targetRoute === 'library'
                  ? 'ბიბლიოთეკის ბმული'
                  : 'გამოცდის სიმულაციის ბმული'}
                . დავალებების დასამატებლად შეცვალე ტიპი „სავარჯიშო (პრაქტიკა)“-ზე.
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleSavePracticeQ}
                  className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-base text-[#214C38]">
                      {pqEditId ? 'დავალების რედაქტირება' : 'ახალი დავალება'} —{' '}
                      {selectedPracticeMod.title}
                    </h3>
                    {pqEditId && (
                      <button
                        type="button"
                        onClick={resetPracticeQForm}
                        className="text-xs text-[#6E7A70] underline"
                      >
                        გაუქმება
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={pqPassage}
                    onChange={(e) => setPqPassage(e.target.value)}
                    placeholder="საყრდენი ტექსტი (არასავალდებულო)"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                  />
                  <textarea
                    rows={2}
                    required
                    value={pqPrompt}
                    onChange={(e) => setPqPrompt(e.target.value)}
                    placeholder="კითხვის / დავალების ტექსტი"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                  />
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#6E7A70]">
                      პასუხის ვარიანტები (მონიშნე სწორი)
                    </div>
                    {pqOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="pq-correct"
                          checked={opt.isCorrect}
                          onChange={() =>
                            setPqOptions((prev) =>
                              prev.map((o, i) => ({ ...o, isCorrect: i === idx }))
                            )
                          }
                          className="accent-[#347653]"
                        />
                        <input
                          type="text"
                          value={opt.label}
                          onChange={(e) =>
                            setPqOptions((prev) =>
                              prev.map((o, i) => (i === idx ? { ...o, label: e.target.value } : o))
                            )
                          }
                          placeholder={`ვარიანტი ${idx + 1}`}
                          className="flex-1 px-3 py-1.5 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                        />
                      </div>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    value={pqExplanation}
                    onChange={(e) => setPqExplanation(e.target.value)}
                    placeholder="განმარტება (გამოჩნდება პასუხის შემოწმების შემდეგ)"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#347653] text-white text-sm font-medium"
                  >
                    {pqEditId ? 'განახლება' : 'დავალების დამატება'}
                  </button>
                </form>

                <div className="space-y-2.5">
                  {practiceQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-white border border-[#E1E2D7] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-[#6E7A70] tabular-nums mb-1">
                          №{idx + 1} · {q.options.length} ვარიანტი
                        </div>
                        <div className="text-sm font-medium text-[#214C38]">{q.prompt}</div>
                        {q.explanation && (
                          <div className="text-xs text-[#6E7A70] mt-1 line-clamp-2">
                            განმარტება: {q.explanation}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPqEditId(q.id);
                            setPqPrompt(q.prompt);
                            setPqPassage(q.passage);
                            setPqExplanation(q.explanation || '');
                            setPqPublished(q.isPublished);
                            setPqOptions(
                              q.options.length > 0
                                ? q.options.map((o) => ({
                                    label: o.label,
                                    isCorrect: Boolean(o.isCorrect),
                                  }))
                                : [
                                    { label: '', isCorrect: true },
                                    { label: '', isCorrect: false },
                                    { label: '', isCorrect: false },
                                    { label: '', isCorrect: false },
                                  ]
                            );
                          }}
                          className="text-[#347653] hover:underline"
                        >
                          რედაქტირება
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePracticeQ(q.id)}
                          className="text-[#B03A36] hover:underline"
                        >
                          წაშლა
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: EXAMS & QUESTIONS + RESULTS                                */}
      {/* ================================================================= */}
      {tab === 'exams' && (
        <div className="space-y-4">
          <div className="flex flex-wrap rounded-xl bg-[#EEF4EC] p-1 gap-1 w-fit">
            <button
              type="button"
              onClick={() => setExamSubTab('simulations')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                examSubTab === 'simulations' ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#4A574D]'
              }`}
            >
              სრული სიმულაციები (3 ნაწილი)
            </button>
            <button
              type="button"
              onClick={() => setExamSubTab('sim_attempts')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                examSubTab === 'sim_attempts' ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#4A574D]'
              }`}
            >
              მოსწავლეთა ნაშრომები და თემები
            </button>
            <button
              type="button"
              onClick={() => setExamSubTab('manage')}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                examSubTab === 'manage' ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#4A574D]'
              }`}
            >
              მოკლე ტესტები
            </button>
            <button
              type="button"
              onClick={() => {
                setExamSubTab('results');
                loadAdminAttempts();
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium ${
                examSubTab === 'results' ? 'bg-white text-[#214C38] shadow-xs' : 'text-[#4A574D]'
              }`}
            >
              მოკლე ტესტების შედეგები ({adminAttempts.length})
            </button>
          </div>

          {examSubTab === 'simulations' ? (
            <AdminSimulationStudio initialMode="manage" onDataChanged={onDataChanged} />
          ) : examSubTab === 'sim_attempts' ? (
            <AdminSimulationStudio initialMode="attempts" onDataChanged={onDataChanged} />
          ) : examSubTab === 'results' ? (
            <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F5EC] border-b border-[#E1E2D7] text-xs text-[#4A574D]">
                    <th className="py-3 px-4 font-semibold">მოსწავლე</th>
                    <th className="py-3 px-4 font-semibold">გამოცდა</th>
                    <th className="py-3 px-4 font-semibold">ქულა</th>
                    <th className="py-3 px-4 font-semibold">პროცენტი</th>
                    <th className="py-3 px-4 font-semibold">თარიღი</th>
                  </tr>
                </thead>
                <tbody>
                  {adminAttempts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-4 text-center text-sm text-[#778278]">
                        ჯერ დასრულებული გამოცდა არ არის.
                      </td>
                    </tr>
                  ) : (
                    adminAttempts.map((a) => (
                      <tr key={a.id} className="border-b last:border-b-0 border-[#ECEEE6]">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#214C38]">{a.userName}</div>
                          <div className="text-xs text-[#778278]">{a.userEmail}</div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#2F3B31]">{a.examTitle}</td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          {a.score} / {a.maxScore}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold tabular-nums text-[#266349]">
                          {a.percentage}%
                        </td>
                        <td className="py-3 px-4 text-xs text-[#778278] tabular-nums whitespace-nowrap">
                          {formatGeorgianDate(a.completedAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 space-y-4">
                <form
                  onSubmit={handleCreateExam}
              className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
            >
              <h2 className="font-semibold text-sm text-[#214C38] flex items-center gap-1.5">
                <Plus size={15} className="text-[#347653]" /> ახალი გამოცდა
              </h2>
              <input
                type="text"
                required
                value={newExamTitle}
                onChange={(e) => setNewExamTitle(e.target.value)}
                placeholder="გამოცდის სათაური"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
              <textarea
                rows={2}
                value={newExamDesc}
                onChange={(e) => setNewExamDesc(e.target.value)}
                placeholder="აღწერა"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
              <textarea
                rows={2}
                value={newExamInst}
                onChange={(e) => setNewExamInst(e.target.value)}
                placeholder="ინსტრუქცია"
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
              <div className="flex items-center justify-between text-xs text-[#4A574D]">
                <span>დროის ლიმიტი (წუთი, 0 = უსაზღვრო)</span>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={newExamTime}
                  onChange={(e) => setNewExamTime(Number(e.target.value) || 0)}
                  className="w-20 px-2 py-1 rounded-lg border border-[#E1E2D7] tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#347653] text-white text-xs font-medium"
              >
                გამოცდის შექმნა
              </button>
            </form>

            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-2">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className={`rounded-xl border p-3 space-y-2 ${
                    selectedExam?.id === ex.id ? 'border-[#347653] bg-[#F7F5EC]' : 'border-[#E1E2D7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      loadExamDetail(ex.id);
                      resetQuestionForm();
                    }}
                    className="text-left w-full"
                  >
                    <div className="font-medium text-sm text-[#214C38]">{ex.title}</div>
                    <div className="text-xs text-[#778278] tabular-nums mt-0.5">
                      {ex.questionCount} კითხვა · {ex.totalPoints} ქულა ·{' '}
                      {ex.isPublished ? 'გამოქვეყნებული' : 'დამალული'}
                    </div>
                  </button>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleExamPublish(ex)}
                      className="text-[#347653] hover:underline"
                    >
                      {ex.isPublished ? 'დამალვა' : 'გამოქვეყნება'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExam(ex.id)}
                      className="text-[#B03A36] hover:underline"
                    >
                      წაშლა
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-5">
            {!selectedExam ? (
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center text-sm text-[#6E7A70]">
                აირჩიე გამოცდა მარცხნიდან დავალებების დასამატებლად და განმარტებების სამართავად.
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleSaveQuestion}
                  className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-base text-[#214C38]">
                      {editingQId ? 'დავალების რედაქტირება' : 'ახალი დავალება'} — {selectedExam.title}
                    </h3>
                    {editingQId && (
                      <button
                        type="button"
                        onClick={resetQuestionForm}
                        className="text-xs text-[#6E7A70] underline"
                      >
                        გაუქმება
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={qType}
                      onChange={(e) => setQType(e.target.value as QuestionType)}
                      className="px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none bg-white"
                    >
                      {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((qt) => (
                        <option key={qt} value={qt}>
                          {QUESTION_TYPE_LABELS[qt]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step={0.5}
                      min={0.5}
                      value={qPoints}
                      onChange={(e) => setQPoints(Number(e.target.value) || 1)}
                      placeholder="ქულა"
                      className="px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none tabular-nums"
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={qPassage}
                    onChange={(e) => setQPassage(e.target.value)}
                    placeholder="საყრდენი ტექსტი (არასავალდებულო — ტექსტის გააზრებისთვის)"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                  />

                  <textarea
                    rows={2}
                    required
                    value={qPrompt}
                    onChange={(e) => setQPrompt(e.target.value)}
                    placeholder="კითხვის ტექსტი"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                  />

                  {qType === 'open_ended' ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={qKeywords}
                        onChange={(e) => setQKeywords(e.target.value)}
                        placeholder="შეფასების საკვანძო სიტყვები მძიმით (არასავალდებულო)"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                      />
                      <textarea
                        rows={2}
                        value={qSample}
                        onChange={(e) => setQSample(e.target.value)}
                        placeholder="ნიმუშ-პასუხი"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-[#6E7A70]">
                        პასუხის ვარიანტები (მონიშნე სწორი)
                      </div>
                      {qOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={opt.isCorrect}
                            onChange={(e) => {
                              setQOptions((prev) =>
                                prev.map((o, i) => {
                                  if (qType === 'multiple_choice') {
                                    return i === idx ? { ...o, isCorrect: e.target.checked } : o;
                                  }
                                  return { ...o, isCorrect: i === idx };
                                })
                              );
                            }}
                            className="accent-[#347653] w-4 h-4 shrink-0"
                          />
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              setQOptions((prev) =>
                                prev.map((o, i) => (i === idx ? { ...o, label: e.target.value } : o))
                              )
                            }
                            placeholder={`ვარიანტი ${idx + 1}`}
                            className="flex-1 px-3 py-1.5 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    placeholder="სწორი პასუხის განმარტება (გამოჩნდება გამოცდის დასრულების შემდეგ)"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                  />

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#347653] text-white text-sm font-medium"
                  >
                    {editingQId ? 'განახლება' : 'დავალების დამატება'}
                  </button>
                </form>

                {/* Questions List */}
                <div className="space-y-2.5">
                  {selectedExam.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-white border border-[#E1E2D7] p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-[#6E7A70] tabular-nums mb-1">
                          №{idx + 1} · {QUESTION_TYPE_LABELS[q.type]} · {q.points} ქულა
                        </div>
                        <div className="text-sm font-medium text-[#214C38]">{q.prompt}</div>
                        {q.explanation && (
                          <div className="text-xs text-[#6E7A70] mt-1 line-clamp-2">
                            განმარტება: {q.explanation}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQId(q.id);
                            setQType(q.type);
                            setQPrompt(q.prompt);
                            setQPassage(q.passage);
                            setQExplanation(q.explanation || '');
                            setQPoints(q.points);
                            setQKeywords(q.rubricKeywords || '');
                            setQSample(q.sampleAnswer || '');
                            setQOptions(
                              q.options.length > 0
                                ? q.options.map((o) => ({
                                    label: o.label,
                                    isCorrect: Boolean(o.isCorrect),
                                  }))
                                : [
                                    { label: '', isCorrect: true },
                                    { label: '', isCorrect: false },
                                    { label: '', isCorrect: false },
                                    { label: '', isCorrect: false },
                                  ]
                            );
                          }}
                          className="text-[#347653] hover:underline"
                        >
                          რედაქტირება
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="text-[#B03A36] hover:underline"
                        >
                          წაშლა
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: PIPO AI ADMIN                                              */}
      {/* ================================================================= */}
      {tab === 'pipo' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSavePipoConfig}
            className="rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-4"
          >
            <h2 className="font-semibold text-base text-[#214C38]">PIPO-ს სტილი და ინსტრუქციები</h2>
            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">საუბრის სტილი</label>
              <input
                type="text"
                value={pipoStyle}
                onChange={(e) => setPipoStyle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">
                სისტემური ინსტრუქცია
              </label>
              <textarea
                rows={4}
                value={pipoInstructions}
                onChange={(e) => setPipoInstructions(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#347653] text-white text-sm font-medium"
            >
              შენახვა
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <form
                onSubmit={handleAddCategory}
                className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
              >
                <h3 className="font-semibold text-sm text-[#214C38]">ახალი კატეგორია</h3>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="კატეგორიის სახელი"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                />
                <select
                  value={newCatType}
                  onChange={(e) =>
                    setNewCatType(e.target.value as 'conversation' | 'prepex' | 'study')
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] bg-white"
                >
                  <option value="conversation">A. საუბრის ცოდნის ბაზა</option>
                  <option value="prepex">B. PREPEX-ის ცოდნის ბაზა</option>
                  <option value="study">C. სასწავლო ცოდნის ბაზა</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#EEF4EC] hover:bg-[#DDEBDD] text-[#214C38] text-xs font-medium"
                >
                  კატეგორიის შექმნა
                </button>
              </form>

              <form
                onSubmit={handleSaveKnowledge}
                className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3"
              >
                <h3 className="font-semibold text-sm text-[#214C38]">
                  {editingEntryId ? 'ჩანაწერის რედაქტირება' : 'კითხვა-პასუხის დამატება'}
                </h3>
                <select
                  value={entryCatId}
                  onChange={(e) => setEntryCatId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] bg-white"
                >
                  {pipoCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  placeholder="თემა / სათაური"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                />
                <input
                  type="text"
                  value={entryPatterns}
                  onChange={(e) => setEntryPatterns(e.target.value)}
                  placeholder="კითხვის ფორმულირებები (მძიმით)"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                />
                <input
                  type="text"
                  value={entryKeywords}
                  onChange={(e) => setEntryKeywords(e.target.value)}
                  placeholder="საკვანძო სიტყვები"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                />
                <textarea
                  rows={4}
                  required
                  value={entryAnswer}
                  onChange={(e) => setEntryAnswer(e.target.value)}
                  placeholder="პასუხი"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-[#347653] text-white text-xs font-medium"
                  >
                    {editingEntryId ? 'განახლება' : 'დამატება'}
                  </button>
                  {editingEntryId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntryId(null);
                        setEntryTitle('');
                        setEntryPatterns('');
                        setEntryAnswer('');
                        setEntryKeywords('');
                      }}
                      className="px-3 py-2 rounded-xl bg-[#EEF4EC] text-xs"
                    >
                      გაუქმება
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              {pipoEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-[#347653] font-medium">{entry.categoryName}</div>
                      <div className="font-semibold text-sm text-[#214C38]">{entry.title}</div>
                    </div>
                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEntryId(entry.id);
                          setEntryCatId(entry.categoryId);
                          setEntryTitle(entry.title);
                          setEntryPatterns(entry.questionPatterns);
                          setEntryAnswer(entry.answer);
                          setEntryKeywords(entry.keywords);
                        }}
                        className="text-[#347653] hover:underline"
                      >
                        რედაქტირება
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteKnowledge(entry.id)}
                        className="text-[#B03A36] hover:underline"
                      >
                        წაშლა
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#4A574D] whitespace-pre-wrap leading-relaxed">
                    {entry.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: USERS MANAGEMENT                                           */}
      {/* ================================================================= */}
      {tab === 'users' && (
        <div className="rounded-2xl bg-white border border-[#E1E2D7] overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F7F5EC] border-b border-[#E1E2D7] text-xs text-[#4A574D]">
                <th className="py-3 px-4 font-semibold">მომხმარებელი</th>
                <th className="py-3 px-4 font-semibold">როლი</th>
                <th className="py-3 px-4 font-semibold">სტატუსი</th>
                <th className="py-3 px-4 font-semibold">აქტივობა</th>
                <th className="py-3 px-4 font-semibold">რეგისტრაცია</th>
                <th className="py-3 px-4 font-semibold">მოქმედება</th>
              </tr>
            </thead>
            <tbody>
              {adminUsers.map((u) => (
                <tr key={u.id} className="border-b last:border-b-0 border-[#ECEEE6]">
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#214C38]">
                      {u.firstName} {u.lastName}
                    </div>
                    <div className="text-xs text-[#778278]">{u.email}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {u.role === 'admin' ? 'ადმინისტრატორი' : 'აბიტურიენტი'}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium">
                    <span className={u.status === 'active' ? 'text-[#266349]' : 'text-[#B03A36]'}>
                      {u.status === 'active' ? 'აქტიური' : 'შეჩერებული'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#5F6C62] tabular-nums">
                    {u.attemptsCount} გამოცდა · {u.completedComponents} კომპ. · {u.activeDaysCount} დღე
                  </td>
                  <td className="py-3 px-4 text-xs text-[#778278] tabular-nums whitespace-nowrap">
                    {formatGeorgianDate(u.createdAt)}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {u.id !== user.id && (
                      <div className="flex items-center gap-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u)}
                          className="text-[#347653] hover:underline"
                        >
                          {u.status === 'active' ? 'შეჩერება' : 'გააქტიურება'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleUserRole(u)}
                          className="text-[#214C38] hover:underline"
                        >
                          {u.role === 'admin' ? 'როლის მოხსნა' : 'ადმინად დანიშვნა'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: EXAM DATE, SETTINGS & CONTACT MESSAGES                     */}
      {/* ================================================================= */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-5 rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-4"
          >
            <h2 className="font-semibold text-base text-[#214C38]">გამოცდის უკუთვლის პარამეტრები</h2>
            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">
                გამოცდის დასახელება
              </label>
              <input
                type="text"
                required
                value={examTitleSetting}
                onChange={(e) => setExamTitleSetting(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4A574D] mb-1">
                გამოცდის თარიღი (არასავალდებულო)
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#347653] text-white text-sm font-medium inline-flex items-center gap-2"
              >
                <Save size={15} /> შენახვა
              </button>
              <button
                type="button"
                onClick={handleClearExamDate}
                className="px-4 py-2.5 rounded-xl border border-[#E1E2D7] text-xs font-medium text-[#5F6C62] hover:bg-[#F7F5EC]"
              >
                თარიღის გასუფთავება
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E1E2D7] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base text-[#214C38] flex items-center gap-2">
                <Mail size={16} className="text-[#347653]" /> კონტაქტის შეტყობინებები ({contactMessages.length})
              </h2>
            </div>

            {contactMessages.length === 0 ? (
              <p className="text-sm text-[#778278] py-4">ჯერ შემოსული შეტყობინება არ არის.</p>
            ) : (
              <div className="space-y-3">
                {contactMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-4 space-y-2 ${
                      msg.status === 'new'
                        ? 'border-[#347653]/40 bg-[#F7F5EC]'
                        : 'border-[#E1E2D7] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm text-[#214C38]">
                          {msg.name}{' '}
                          <span className="font-normal text-xs text-[#6E7A70]">({msg.email})</span>
                        </div>
                        {msg.subject && (
                          <div className="text-xs font-medium text-[#347653] mt-0.5">
                            თემა: {msg.subject}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#778278] tabular-nums">
                          {formatGeorgianDate(msg.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleContactStatus(msg)}
                          className="text-[#347653] hover:underline"
                        >
                          {msg.status === 'new' ? 'წაკითხული' : 'ახალი'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteContactMsg(msg.id)}
                          className="text-[#B03A36] hover:underline"
                        >
                          წაშლა
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-[#2F3B31] whitespace-pre-wrap leading-relaxed">
                      {msg.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
