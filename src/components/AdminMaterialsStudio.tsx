import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpenCheck,
  CheckCircle2,
  Copy,
  EyeOff,
  FileEdit,
  ImagePlus,
  Link2,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  COMPREHENSION_SKILL_TAGS,
  EDITING_ERROR_TYPES,
  STUDY_STATUS_LABELS,
  STUDY_TYPE_LABELS,
} from '../types/studyItems';
import type {
  StudyItemDetail,
  StudyItemStatus,
  StudyItemSummary,
  StudyItemType,
} from '../types/studyItems';
import { StudyTypeBadge } from './StudyItemViews';
import { AdaptiveCover } from './AdaptiveCover';

interface AdminMaterialsStudioProps {
  onDataChanged: () => void;
}

interface DraftEditingError {
  key: string;
  incorrectFragment: string;
  correctFragment: string;
  errorType: string;
  explanation: string;
}

interface DraftTermExample {
  key: string;
  exampleText: string;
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
  options: DraftOption[];
}

interface StudioFormState {
  id: string | null;
  itemType: StudyItemType;
  title: string;
  shortDescription: string;
  category: string;
  status: StudyItemStatus;
  coverUrl: string | null;
  // editing
  instruction: string;
  originalText: string;
  correctedText: string;
  extraNotes: string;
  errors: DraftEditingError[];
  // terminology
  shortDefinition: string;
  fullDefinition: string;
  examples: DraftTermExample[];
  relatedTermIds: string[];
  // comprehension
  textTitle: string;
  authorName: string;
  mainText: string;
  questions: DraftQuestion[];
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function createEmptyForm(itemType: StudyItemType): StudioFormState {
  return {
    id: null,
    itemType,
    title: '',
    shortDescription: '',
    category: '',
    status: 'draft',
    coverUrl: null,
    instruction:
      itemType === 'editing'
        ? 'ყურადღებით წაიკითხე ტექსტი, იპოვე ენობრივი, გრამატიკული და პუნქტუაციური შეცდომები და გაასწორე.'
        : '',
    originalText: '',
    correctedText: '',
    extraNotes: '',
    errors: [],
    shortDefinition: '',
    fullDefinition: '',
    examples: [],
    relatedTermIds: [],
    textTitle: '',
    authorName: '',
    mainText: '',
    questions: [],
  };
}

function detailToForm(detail: StudyItemDetail): StudioFormState {
  return {
    id: detail.id,
    itemType: detail.itemType,
    title: detail.title || '',
    shortDescription: detail.shortDescription || '',
    category: detail.category || '',
    status: detail.status || 'draft',
    coverUrl: detail.coverUrl || null,
    instruction: detail.instruction || '',
    originalText: detail.originalText || '',
    correctedText: detail.correctedText || '',
    extraNotes: detail.extraNotes || '',
    errors: (detail.errors || []).map((e) => ({
      key: e.id || uid(),
      incorrectFragment: e.incorrectFragment || '',
      correctFragment: e.correctFragment || '',
      errorType: e.errorType || EDITING_ERROR_TYPES[0],
      explanation: e.explanation || '',
    })),
    shortDefinition: detail.shortDefinition || '',
    fullDefinition: detail.fullDefinition || '',
    examples: (detail.examples || []).map((ex) => ({
      key: ex.id || uid(),
      exampleText: ex.exampleText || '',
      explanation: ex.explanation || '',
    })),
    relatedTermIds: (detail.relatedTerms || []).map((r) => r.id),
    textTitle: detail.textTitle || '',
    authorName: detail.authorName || '',
    mainText: detail.mainText || '',
    questions: (detail.questions || []).map((q) => ({
      key: q.id || uid(),
      prompt: q.prompt || '',
      skillTag: q.skillTag || '',
      explanation: q.explanation || '',
      options: (q.options || []).map((o) => ({
        key: o.id || uid(),
        label: o.label || '',
        isCorrect: Boolean(o.isCorrect),
      })),
    })),
  };
}

function StatusPill({ status }: { status: StudyItemStatus }) {
  if (status === 'published') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#EAF5EF] border border-[#C6E4D3] px-2.5 py-0.5 text-[11px] font-medium text-[#20543E]">
        {STUDY_STATUS_LABELS.published}
      </span>
    );
  }
  if (status === 'hidden') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#F1F1EC] border border-[#D8D8CE] px-2.5 py-0.5 text-[11px] font-medium text-[#5A6258]">
        {STUDY_STATUS_LABELS.hidden}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#FDF6E7] border border-[#ECD6A4] px-2.5 py-0.5 text-[11px] font-medium text-[#8A5A16]">
      {STUDY_STATUS_LABELS.draft}
    </span>
  );
}

function moveArrayItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const [moved] = copy.splice(idx, 1);
  copy.splice(target, 0, moved);
  return copy;
}

export function AdminMaterialsStudio({ onDataChanged }: AdminMaterialsStudioProps) {
  const [items, setItems] = useState<StudyItemSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | StudyItemType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudyItemStatus>('all');
  const [termLinkSearch, setTermLinkSearch] = useState('');

  // Editor state
  const [showTypeChooser, setShowTypeChooser] = useState(false);
  const [form, setForm] = useState<StudioFormState | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [pendingCoverFile, setPendingCoverFile] = useState<File | null>(null);
  const [pendingCoverPreview, setPendingCoverPreview] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function flash(msg: string) {
    setError(null);
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  }

  function clearPendingCover() {
    if (pendingCoverPreview) {
      URL.revokeObjectURL(pendingCoverPreview);
    }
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

  async function loadItems() {
    setLoadingList(true);
    try {
      const res = await apiRequest<{ items: StudyItemSummary[] }>('/api/study-items?all=1');
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'მასალების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    loadItems();
  }, []);

  const existingCategories = useMemo(() => {
    return Array.from(new Set(items.map((i) => i.category.trim()).filter(Boolean))).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.itemType !== typeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.shortDescription} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, searchQ, typeFilter, statusFilter]);

  const otherTerminologyItems = useMemo(() => {
    if (!form || form.itemType !== 'terminology') return [];
    const q = termLinkSearch.trim().toLowerCase();
    return items.filter((i) => {
      if (i.itemType !== 'terminology') return false;
      if (form.id && i.id === form.id) return false;
      if (q && !`${i.title} ${i.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, form, termLinkSearch]);

  function confirmDiscardIfDirty(): boolean {
    if (!isDirty) return true;
    return window.confirm('გაქვს შეუნახავი ცვლილებები. ნამდვილად გინდა სხვა ჩანაწერზე გადასვლა?');
  }

  function updateForm(updater: (prev: StudioFormState) => StudioFormState) {
    setForm((prev) => {
      if (!prev) return prev;
      return updater(prev);
    });
    setIsDirty(true);
  }

  function handleStartNewChooser() {
    if (!confirmDiscardIfDirty()) return;
    clearPendingCover();
    setShowTypeChooser(true);
    setForm(null);
    setIsDirty(false);
    setError(null);
  }

  function handleCreateDraftOfType(type: StudyItemType) {
    clearPendingCover();
    setShowTypeChooser(false);
    setForm(createEmptyForm(type));
    setIsDirty(true);
    setError(null);
  }

  async function handleSelectItem(id: string) {
    if (form?.id === id) return;
    if (!confirmDiscardIfDirty()) return;
    clearPendingCover();
    setShowTypeChooser(false);
    setLoadingDetail(true);
    setError(null);
    try {
      const res = await apiRequest<{ item: StudyItemDetail }>(`/api/study-items/${id}?admin=1`);
      setForm(detailToForm(res.item));
      setIsDirty(false);
      setTermLinkSearch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'მასალის გახსნა ვერ მოხერხდა.');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function uploadCoverToItem(itemId: string, file: File): Promise<string> {
    const fd = new FormData();
    fd.append('cover', file);
    const res = await apiRequest<{ coverUrl: string }>(`/api/admin/study-items/${itemId}/cover`, {
      method: 'POST',
      body: fd,
    });
    return res.coverUrl;
  }

  async function handlePickCoverFile(file: File) {
    if (!form) return;
    if (form.id) {
      setUploadingCover(true);
      setError(null);
      try {
        const coverUrl = await uploadCoverToItem(form.id, file);
        setForm((prev) => (prev ? { ...prev, coverUrl } : prev));
        await loadItems();
        onDataChanged();
        flash('ქავერის ფოტო განახლდა.');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ქავერის ატვირთვა ვერ მოხერხდა.');
      } finally {
        setUploadingCover(false);
      }
    } else {
      clearPendingCover();
      const preview = URL.createObjectURL(file);
      setPendingCoverFile(file);
      setPendingCoverPreview(preview);
      setIsDirty(true);
    }
  }

  async function handleDeleteCover() {
    if (!form) return;
    if (!form.id) {
      clearPendingCover();
      return;
    }
    if (!form.coverUrl) return;
    if (!window.confirm('წაიშალოს ქავერის ფოტო?')) return;
    setUploadingCover(true);
    setError(null);
    try {
      await apiRequest(`/api/admin/study-items/${form.id}/cover`, { method: 'DELETE' });
      setForm((prev) => (prev ? { ...prev, coverUrl: null } : prev));
      await loadItems();
      onDataChanged();
      flash('ქავერის ფოტო წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ქავერის წაშლა ვერ მოხერხდა.');
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleSave(targetStatus?: StudyItemStatus) {
    if (!form) return;
    if (!form.title.trim()) {
      setError('გთხოვ შეიყვანო სათაური შენახვამდე.');
      return;
    }

    const statusToSave: StudyItemStatus = targetStatus ?? form.status;
    setSaving(true);
    setError(null);

    const payload: Record<string, unknown> = {
      itemType: form.itemType,
      title: form.title.trim(),
      shortDescription: form.shortDescription,
      category: form.category.trim(),
      status: statusToSave,
    };

    if (form.itemType === 'editing') {
      payload.instruction = form.instruction;
      payload.originalText = form.originalText;
      payload.correctedText = form.correctedText;
      payload.extraNotes = form.extraNotes;
      payload.errors = form.errors.map((e) => ({
        incorrectFragment: e.incorrectFragment,
        correctFragment: e.correctFragment,
        errorType: e.errorType,
        explanation: e.explanation,
      }));
    } else if (form.itemType === 'terminology') {
      payload.shortDefinition = form.shortDefinition;
      payload.fullDefinition = form.fullDefinition;
      payload.examples = form.examples.map((ex) => ({
        exampleText: ex.exampleText,
        explanation: ex.explanation,
      }));
      payload.relatedTermIds = form.relatedTermIds;
    } else if (form.itemType === 'comprehension') {
      payload.textTitle = form.textTitle;
      payload.authorName = form.authorName;
      payload.mainText = form.mainText;
      payload.questions = form.questions.map((q) => ({
        prompt: q.prompt,
        skillTag: q.skillTag,
        explanation: q.explanation,
        options: q.options.map((o) => ({
          label: o.label,
          isCorrect: o.isCorrect,
        })),
      }));
    }

    try {
      let savedDetail: StudyItemDetail;
      if (form.id) {
        const res = await apiRequest<{ item: StudyItemDetail }>(
          `/api/admin/study-items/${form.id}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          }
        );
        savedDetail = res.item;
      } else {
        const res = await apiRequest<{ id: string; item: StudyItemDetail }>(
          '/api/admin/study-items',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        );
        savedDetail = res.item;

        if (pendingCoverFile) {
          try {
            const coverUrl = await uploadCoverToItem(res.id, pendingCoverFile);
            savedDetail = { ...savedDetail, coverUrl };
          } catch (coverErr) {
            setError(
              coverErr instanceof Error
                ? `მასალა შეინახა, მაგრამ ქავერი ვერ აიტვირთა: ${coverErr.message}`
                : 'მასალა შეინახა, მაგრამ ქავერი ვერ აიტვირთა.'
            );
          }
          clearPendingCover();
        }
      }

      setForm(detailToForm(savedDetail));
      setIsDirty(false);
      await loadItems();
      onDataChanged();

      if (targetStatus === 'published') flash('მასალა გამოქვეყნებულია.');
      else if (targetStatus === 'hidden') flash('მასალა დროებით დამალულია.');
      else if (targetStatus === 'draft') flash('მონახაზი შენახულია.');
      else flash('ცვლილებები შენახულია.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteItem(id: string) {
    const target = items.find((i) => i.id === id);
    const label = target ? `„${target.title}“` : 'ეს მასალა';
    if (!window.confirm(`ნამდვილად წაიშალოს ${label}?`)) return;
    try {
      await apiRequest(`/api/admin/study-items/${id}`, { method: 'DELETE' });
      if (form?.id === id) {
        clearPendingCover();
        setForm(null);
        setIsDirty(false);
      }
      await loadItems();
      onDataChanged();
      flash('მასალა წაიშალა.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'წაშლა ვერ მოხერხდა.');
    }
  }

  // Element helpers for each type
  function addEditingError() {
    updateForm((prev) => ({
      ...prev,
      errors: [
        ...prev.errors,
        {
          key: uid(),
          incorrectFragment: '',
          correctFragment: '',
          errorType: EDITING_ERROR_TYPES[0],
          explanation: '',
        },
      ],
    }));
  }

  function duplicateEditingError(idx: number) {
    updateForm((prev) => {
      const src = prev.errors[idx];
      if (!src) return prev;
      const copy = [...prev.errors];
      copy.splice(idx + 1, 0, { ...src, key: uid() });
      return { ...prev, errors: copy };
    });
  }

  function addTermExample() {
    updateForm((prev) => ({
      ...prev,
      examples: [...prev.examples, { key: uid(), exampleText: '', explanation: '' }],
    }));
  }

  function duplicateTermExample(idx: number) {
    updateForm((prev) => {
      const src = prev.examples[idx];
      if (!src) return prev;
      const copy = [...prev.examples];
      copy.splice(idx + 1, 0, { ...src, key: uid() });
      return { ...prev, examples: copy };
    });
  }

  function toggleRelatedTerm(termId: string) {
    updateForm((prev) => {
      const exists = prev.relatedTermIds.includes(termId);
      return {
        ...prev,
        relatedTermIds: exists
          ? prev.relatedTermIds.filter((id) => id !== termId)
          : [...prev.relatedTermIds, termId],
      };
    });
  }

  function addQuestion() {
    updateForm((prev) => ({
      ...prev,
      questions: [
        ...prev.questions,
        {
          key: uid(),
          prompt: '',
          skillTag: COMPREHENSION_SKILL_TAGS[0],
          explanation: '',
          options: [
            { key: uid(), label: '', isCorrect: true },
            { key: uid(), label: '', isCorrect: false },
            { key: uid(), label: '', isCorrect: false },
            { key: uid(), label: '', isCorrect: false },
          ],
        },
      ],
    }));
  }

  function duplicateQuestion(idx: number) {
    updateForm((prev) => {
      const src = prev.questions[idx];
      if (!src) return prev;
      const copy = [...prev.questions];
      copy.splice(idx + 1, 0, {
        ...src,
        key: uid(),
        options: src.options.map((o) => ({ ...o, key: uid() })),
      });
      return { ...prev, questions: copy };
    });
  }

  function elementLabel(item: StudyItemSummary): string {
    if (item.itemType === 'editing') return `${item.elementCount} შეცდომა`;
    if (item.itemType === 'terminology') {
      const relPart = item.relatedCount ? ` · ${item.relatedCount} კავშირი` : '';
      return `${item.elementCount} მაგალითი${relPart}`;
    }
    return `${item.elementCount} კითხვა`;
  }

  const activeCoverPreview = pendingCoverPreview || form?.coverUrl || null;

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B] flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="p-0.5">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT SIDEBAR: LIST & FILTERS */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl bg-white border border-[#E1E2D7] p-4 space-y-3">
            <button
              type="button"
              onClick={handleStartNewChooser}
              className="w-full py-2.5 px-4 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Plus size={16} /> ახალი მასალა
            </button>

            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B867C]"
              />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="ძებნა სათაურით ან კატეგორიით..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653] bg-[#FAF9F5]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | StudyItemType)}
                className="px-2.5 py-2 text-xs rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653] bg-white text-[#214C38]"
              >
                <option value="all">ყველა ტიპი</option>
                <option value="editing">{STUDY_TYPE_LABELS.editing}</option>
                <option value="terminology">{STUDY_TYPE_LABELS.terminology}</option>
                <option value="comprehension">{STUDY_TYPE_LABELS.comprehension}</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | StudyItemStatus)}
                className="px-2.5 py-2 text-xs rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653] bg-white text-[#214C38]"
              >
                <option value="all">ყველა სტატუსი</option>
                <option value="published">{STUDY_STATUS_LABELS.published}</option>
                <option value="draft">{STUDY_STATUS_LABELS.draft}</option>
                <option value="hidden">{STUDY_STATUS_LABELS.hidden}</option>
              </select>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E1E2D7] p-3 space-y-2 max-h-[720px] overflow-y-auto">
            <div className="flex items-center justify-between px-1.5 pb-1 text-xs font-medium text-[#6E7A70]">
              <span>სასწავლო მასალები</span>
              <span className="tabular-nums">{filteredItems.length}</span>
            </div>

            {loadingList ? (
              <div className="py-10 text-center text-xs text-[#6E7A70]">იტვირთება...</div>
            ) : filteredItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#6E7A70]">
                ამ ფილტრით მასალა ვერ მოიძებნა.
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = form?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 transition-colors flex gap-2.5 items-start ${
                      isSelected
                        ? 'border-[#347653] bg-[#F4F7F2]'
                        : 'border-[#E1E2D7] bg-white hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      className="flex-1 min-w-0 text-left flex gap-2.5 items-start"
                    >
                      <div className="w-14 h-10 rounded-lg overflow-hidden shrink-0 bg-[#EEF1EA] border border-[#E1E2D7] flex items-center justify-center">
                        {item.coverUrl ? (
                          <AdaptiveCover
                            src={item.coverUrl}
                            alt={item.title}
                            mode="card"
                            className="w-full h-full"
                          />
                        ) : item.itemType === 'editing' ? (
                          <FileEdit size={15} className="text-[#8A5A16]" />
                        ) : item.itemType === 'terminology' ? (
                          <Sparkles size={15} className="text-[#1F564F]" />
                        ) : (
                          <BookOpenCheck size={15} className="text-[#214C38]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="font-semibold text-xs text-[#214C38] line-clamp-1">
                          {item.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <StudyTypeBadge type={item.itemType} />
                          <StatusPill status={item.status} />
                        </div>
                        <div className="text-[11px] text-[#778278] truncate">
                          {item.category || 'კატეგორიის გარეშე'} · {elementLabel(item)}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      className="p-1.5 text-[#B03A36] hover:bg-[#FCEFEE] rounded-lg shrink-0"
                      title="წაშლა"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANEL: TYPE CHOOSER OR DYNAMIC EDITOR */}
        <div className="lg:col-span-8 space-y-4">
          {loadingDetail ? (
            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-16 text-center text-sm text-[#6E7A70]">
              ჩანაწერი იტვირთება...
            </div>
          ) : showTypeChooser || !form ? (
            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-6 sm:p-8 space-y-6">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold text-[#214C38]">
                  აირჩიე მასალის ტიპი
                </h2>
                <p className="text-sm text-[#6E7A70]">
                  თითოეულ ტიპს აქვს საკუთარი ფორმა და მოსწავლისთვის განკუთვნილი ინტერფეისი.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => handleCreateDraftOfType('editing')}
                  className="group text-left rounded-2xl border border-[#E6D1A8] bg-[#FCF7EB] hover:bg-[#F9F0DA] p-5 space-y-3 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-white border border-[#E6D1A8] text-[#8A5A16] flex items-center justify-center">
                    <FileEdit size={20} />
                  </div>
                  <div className="font-editorial text-lg font-bold text-[#214C38]">
                    რედაქტირება
                  </div>
                  <p className="text-xs text-[#5E685F] leading-relaxed">
                    გასარედაქტირებელი ტექსტი, სწორი ვარიანტი და შეუზღუდავი რაოდენობის შეცდომების დეტალური განმარტება.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateDraftOfType('terminology')}
                  className="group text-left rounded-2xl border border-[#BDD9D4] bg-[#EFF7F6] hover:bg-[#E4F2F0] p-5 space-y-3 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-white border border-[#BDD9D4] text-[#1F564F] flex items-center justify-center">
                    <Sparkles size={20} />
                  </div>
                  <div className="font-editorial text-lg font-bold text-[#214C38]">
                    ტერმინოლოგია
                  </div>
                  <p className="text-xs text-[#5E685F] leading-relaxed">
                    სასწავლო ბარათი განმარტებით, შეუზღუდავი მაგალითებითა და დაკავშირებულ ტერმინებზე გადასასვლელი ბმულებით.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleCreateDraftOfType('comprehension')}
                  className="group text-left rounded-2xl border border-[#C3DEC5] bg-[#EFF6EF] hover:bg-[#E3EFE4] p-5 space-y-3 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-white border border-[#C3DEC5] text-[#214C38] flex items-center justify-center">
                    <BookOpenCheck size={20} />
                  </div>
                  <div className="font-editorial text-lg font-bold text-[#214C38]">
                    ტექსტის გააზრება
                  </div>
                  <p className="text-xs text-[#5E685F] leading-relaxed">
                    სამუშაო ტექსტი და შეუზღუდავი კითხვები სავარაუდო პასუხებით, სწორი პასუხის მონიშვნით და ახსნით.
                  </p>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Editor Header */}
              <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#ECEDE5]">
                  <div className="flex flex-wrap items-center gap-2">
                    <StudyTypeBadge type={form.itemType} />
                    <StatusPill status={form.status} />
                    {isDirty && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E0] border border-[#E8C986] px-2.5 py-0.5 text-[11px] font-medium text-[#8A5A16]">
                        <AlertTriangle size={11} /> შეუნახავი ცვლილებები
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleStartNewChooser}
                    className="text-xs font-medium text-[#347653] hover:text-[#214C38] underline underline-offset-2"
                  >
                    + სხვა ტიპის დამატება
                  </button>
                </div>

                {/* Common Fields + Cover Manager */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-7 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        სათაური *
                      </label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => updateForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder={
                          form.itemType === 'terminology'
                            ? 'მაგ: მეტაფორა'
                            : 'შეიყვანე დავალების სათაური'
                        }
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          კატეგორია
                        </label>
                        <input
                          type="text"
                          list="prepex-study-categories"
                          value={form.category}
                          onChange={(e) => updateForm((p) => ({ ...p, category: e.target.value }))}
                          placeholder="მაგ: მხატვრული ხერხები"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                        />
                        <datalist id="prepex-study-categories">
                          {existingCategories.map((c) => (
                            <option key={c} value={c} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          სტატუსი
                        </label>
                        <select
                          value={form.status}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, status: e.target.value as StudyItemStatus }))
                          }
                          className="w-full px-3 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653] bg-white"
                        >
                          <option value="draft">{STUDY_STATUS_LABELS.draft}</option>
                          <option value="published">{STUDY_STATUS_LABELS.published}</option>
                          <option value="hidden">{STUDY_STATUS_LABELS.hidden}</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        მოკლე აღწერა (ბარათისთვის)
                      </label>
                      <textarea
                        rows={2}
                        value={form.shortDescription}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, shortDescription: e.target.value }))
                        }
                        placeholder="რას ისწავლის მოსწავლე ამ მასალიდან..."
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>
                  </div>

                  {/* Cover Photo Manager */}
                  <div className="md:col-span-5 space-y-2.5">
                    <label className="block text-xs font-medium text-[#4A574D]">
                      ქავერის ფოტო (JPG, PNG, WEBP, GIF, AVIF)
                    </label>
                    <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-[#E1E2D7] bg-[#F4F5EF] flex items-center justify-center relative">
                      {activeCoverPreview ? (
                        <AdaptiveCover
                          src={activeCoverPreview}
                          alt="ქავერის წინასწარი ნახვა"
                          mode="card"
                          className="w-full h-full"
                        />
                      ) : (
                        <div className="text-center text-xs text-[#778278] px-4 space-y-1">
                          <ImagePlus size={22} className="mx-auto text-[#9AA49A]" />
                          <div>ფოტო არ არის არჩეული</div>
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] leading-snug text-[#6E7A70]">
                      ერთი ატვირთული ფოტო ავტომატურად მოერგება როგორც ქარდს (ცენტრირებით), ისე ტესტირების გვერდის სრულ ქავერს.
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePickCoverFile(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={uploadingCover}
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#EEF4EC] hover:bg-[#DDEBDD] text-xs font-medium text-[#214C38] inline-flex items-center justify-center gap-1.5"
                      >
                        <ImagePlus size={14} />
                        {uploadingCover
                          ? 'იტვირთება...'
                          : activeCoverPreview
                            ? 'ფოტოს შეცვლა'
                            : 'ქავერის ატვირთვა'}
                      </button>
                      {activeCoverPreview && (
                        <button
                          type="button"
                          disabled={uploadingCover}
                          onClick={handleDeleteCover}
                          className="px-3 py-2 rounded-xl bg-[#FCEFEE] hover:bg-[#F7DFDC] text-xs font-medium text-[#992F2B] inline-flex items-center gap-1"
                        >
                          <Trash2 size={13} /> წაშლა
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* TYPE 1: EDITING FORM                                      */}
              {/* ========================================================= */}
              {form.itemType === 'editing' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                      ტექსტის რედაქტირების პარამეტრები
                    </h3>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        მოკლე ინსტრუქცია მოსწავლისთვის
                      </label>
                      <input
                        type="text"
                        value={form.instruction}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, instruction: e.target.value }))
                        }
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          გასარედაქტირებელი ტექსტი (შეცდომებით)
                        </label>
                        <textarea
                          rows={7}
                          value={form.originalText}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, originalText: e.target.value }))
                          }
                          placeholder="ჩასვი ტექსტი, რომელიც მოსწავლემ უნდა გაასწოროს..."
                          className="w-full p-3.5 text-sm leading-relaxed rounded-xl border border-[#E6D1A8] bg-[#FCF9F0] outline-none focus:border-[#8A5A16]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          სწორი, გასწორებული ტექსტი
                        </label>
                        <textarea
                          rows={7}
                          value={form.correctedText}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, correctedText: e.target.value }))
                          }
                          placeholder="ჩასვი საბოლოო, გამართული ტექსტი..."
                          className="w-full p-3.5 text-sm leading-relaxed rounded-xl border border-[#C6E4D3] bg-[#F4FAF6] outline-none focus:border-[#347653]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        დამატებითი შენიშვნები (არასავალდებულო)
                      </label>
                      <textarea
                        rows={2}
                        value={form.extraNotes}
                        onChange={(e) => updateForm((p) => ({ ...p, extraNotes: e.target.value }))}
                        placeholder="რჩევა ან შემაჯამებელი კომენტარი შემოწმების შემდეგ საჩვენებლად..."
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>
                  </div>

                  {/* Unlimited Errors */}
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                          შეცდომების დეტალური განმარტება ({form.errors.length})
                        </h3>
                        <p className="text-xs text-[#6E7A70]">
                          შეგიძლია დაამატო ნებისმიერი რაოდენობის შეცდომა, დაალაგო ან გააკოპირო.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addEditingError}
                        className="px-3.5 py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Plus size={14} /> შეცდომის დამატება
                      </button>
                    </div>

                    {form.errors.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#D6D8CB] p-6 text-center text-xs text-[#6E7A70]">
                        ჯერ არცერთი შეცდომა არ არის დამატებული. დააჭირე „შეცდომის დამატებას“.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {form.errors.map((errItem, idx) => (
                          <div
                            key={errItem.key}
                            className="rounded-xl border border-[#E1E2D7] bg-[#FAF9F5] p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#214C38]">
                                შეცდომა #{idx + 1}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      errors: moveArrayItem(p.errors, idx, -1),
                                    }))
                                  }
                                  className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                                  title="ზემოთ"
                                >
                                  <ArrowUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === form.errors.length - 1}
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      errors: moveArrayItem(p.errors, idx, 1),
                                    }))
                                  }
                                  className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                                  title="ქვემოთ"
                                >
                                  <ArrowDown size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateEditingError(idx)}
                                  className="p-1 text-[#347653] hover:bg-[#E4F0E5] rounded"
                                  title="დუბლირება"
                                >
                                  <Copy size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      errors: p.errors.filter((_, i) => i !== idx),
                                    }))
                                  }
                                  className="p-1 text-[#B03A36] hover:bg-[#FCEFEE] rounded"
                                  title="წაშლა"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <input
                                type="text"
                                value={errItem.incorrectFragment}
                                onChange={(e) =>
                                  updateForm((p) => ({
                                    ...p,
                                    errors: p.errors.map((x, i) =>
                                      i === idx ? { ...x, incorrectFragment: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="არასწორი ფრაგმენტი"
                                className="px-3 py-2 text-xs rounded-lg border border-[#E6C5C3] bg-white outline-none focus:border-[#992F2B]"
                              />
                              <input
                                type="text"
                                value={errItem.correctFragment}
                                onChange={(e) =>
                                  updateForm((p) => ({
                                    ...p,
                                    errors: p.errors.map((x, i) =>
                                      i === idx ? { ...x, correctFragment: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="სწორი ფრაგმენტი"
                                className="px-3 py-2 text-xs rounded-lg border border-[#C6E4D3] bg-white outline-none focus:border-[#347653]"
                              />
                              <select
                                value={errItem.errorType}
                                onChange={(e) =>
                                  updateForm((p) => ({
                                    ...p,
                                    errors: p.errors.map((x, i) =>
                                      i === idx ? { ...x, errorType: e.target.value } : x
                                    ),
                                  }))
                                }
                                className="px-3 py-2 text-xs rounded-lg border border-[#E1E2D7] bg-white outline-none focus:border-[#347653]"
                              >
                                {EDITING_ERROR_TYPES.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <textarea
                              rows={2}
                              value={errItem.explanation}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  errors: p.errors.map((x, i) =>
                                    i === idx ? { ...x, explanation: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="რატომ არის შეცდომა და რომელი წესით სწორდება..."
                              className="w-full p-2.5 text-xs rounded-lg border border-[#E1E2D7] bg-white outline-none focus:border-[#347653]"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TYPE 2: TERMINOLOGY STUDY CARD FORM                       */}
              {/* ========================================================= */}
              {form.itemType === 'terminology' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                      ტერმინის განმარტება
                    </h3>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        მოკლე განმარტება
                      </label>
                      <textarea
                        rows={2}
                        value={form.shortDefinition}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, shortDefinition: e.target.value }))
                        }
                        placeholder="ლაკონიური, ადვილად დასამახსოვრებელი ფორმულირება..."
                        className="w-full p-3 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        ვრცელი განმარტება და თავისებურებები
                      </label>
                      <textarea
                        rows={5}
                        value={form.fullDefinition}
                        onChange={(e) =>
                          updateForm((p) => ({ ...p, fullDefinition: e.target.value }))
                        }
                        placeholder="სრული აკადემიური განმარტება, ფუნქცია, გამოყენების კონტექსტი..."
                        className="w-full p-3.5 text-sm leading-relaxed rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                      />
                    </div>
                  </div>

                  {/* Unlimited Examples */}
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                          მაგალითები ({form.examples.length})
                        </h3>
                        <p className="text-xs text-[#6E7A70]">
                          დაამატე შეუზღუდავი რაოდენობის ლიტერატურული ან ენობრივი მაგალითი განმარტებით.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addTermExample}
                        className="px-3.5 py-2 rounded-xl bg-[#1F564F] hover:bg-[#173F3A] text-white text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Plus size={14} /> მაგალითის დამატება
                      </button>
                    </div>

                    {form.examples.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#D6D8CB] p-6 text-center text-xs text-[#6E7A70]">
                        ჯერ არცერთი მაგალითი არ არის დამატებული.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {form.examples.map((ex, idx) => (
                          <div
                            key={ex.key}
                            className="rounded-xl border border-[#BDD9D4] bg-[#F4F9F8] p-4 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-[#1F564F]">
                                მაგალითი #{idx + 1}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      examples: moveArrayItem(p.examples, idx, -1),
                                    }))
                                  }
                                  className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                                >
                                  <ArrowUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === form.examples.length - 1}
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      examples: moveArrayItem(p.examples, idx, 1),
                                    }))
                                  }
                                  className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                                >
                                  <ArrowDown size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateTermExample(idx)}
                                  className="p-1 text-[#1F564F] hover:bg-[#DDF0EC] rounded"
                                  title="დუბლირება"
                                >
                                  <Copy size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      examples: p.examples.filter((_, i) => i !== idx),
                                    }))
                                  }
                                  className="p-1 text-[#B03A36] hover:bg-[#FCEFEE] rounded"
                                  title="წაშლა"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={ex.exampleText}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  examples: p.examples.map((x, i) =>
                                    i === idx ? { ...x, exampleText: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="ციტატა ან მაგალითი (მაგ: „მზე იღიმის“)"
                              className="w-full px-3 py-2 text-sm rounded-lg border border-[#BDD9D4] bg-white outline-none focus:border-[#1F564F]"
                            />
                            <textarea
                              rows={2}
                              value={ex.explanation}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  examples: p.examples.map((x, i) =>
                                    i === idx ? { ...x, explanation: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="მაგალითის განმარტება..."
                              className="w-full p-2.5 text-xs rounded-lg border border-[#E1E2D7] bg-white outline-none focus:border-[#1F564F]"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Related Terms Linker */}
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-editorial text-lg font-bold text-[#214C38] flex items-center gap-2">
                          <Link2 size={17} className="text-[#1F564F]" />
                          დაკავშირებული ტერმინები ({form.relatedTermIds.length})
                        </h3>
                        <p className="text-xs text-[#6E7A70]">
                          მონიშნული ტერმინები მოსწავლეს ბარათის ბოლოში დაწკაპებად ბმულებად გამოუჩნდება.
                        </p>
                      </div>
                      <div className="relative w-full sm:w-56">
                        <Search
                          size={13}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7B867C]"
                        />
                        <input
                          type="text"
                          value={termLinkSearch}
                          onChange={(e) => setTermLinkSearch(e.target.value)}
                          placeholder="ტერმინის ძებნა..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E1E2D7] outline-none focus:border-[#1F564F]"
                        />
                      </div>
                    </div>

                    {otherTerminologyItems.length === 0 ? (
                      <div className="text-xs text-[#6E7A70] py-3">
                        სხვა ტერმინოლოგიური ბარათი ჯერ არ მოიძებნა.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                        {otherTerminologyItems.map((t) => {
                          const checked = form.relatedTermIds.includes(t.id);
                          return (
                            <label
                              key={t.id}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#1F564F] bg-[#E5F2F0] text-[#1F564F]'
                                  : 'border-[#E1E2D7] bg-[#FAF9F5] text-[#214C38] hover:bg-[#F1F3EE]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRelatedTerm(t.id)}
                                className="accent-[#1F564F]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold truncate">{t.title}</div>
                                <div className="text-[11px] opacity-75 truncate">
                                  {t.category || STUDY_STATUS_LABELS[t.status]}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* TYPE 3: TEXT COMPREHENSION FORM                           */}
              {/* ========================================================= */}
              {form.itemType === 'comprehension' && (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                      საკითხავი ტექსტი
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          ტექსტის სათაური
                        </label>
                        <input
                          type="text"
                          value={form.textTitle}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, textTitle: e.target.value }))
                          }
                          placeholder="მაგ: წიგნთან დიალოგი"
                          className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4A574D] mb-1">
                          ავტორი (არასავალდებულო)
                        </label>
                        <input
                          type="text"
                          value={form.authorName}
                          onChange={(e) =>
                            updateForm((p) => ({ ...p, authorName: e.target.value }))
                          }
                          placeholder="ავტორის სახელი"
                          className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E1E2D7] outline-none focus:border-[#347653]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4A574D] mb-1">
                        ტექსტის სრული შინაარსი
                      </label>
                      <textarea
                        rows={10}
                        value={form.mainText}
                        onChange={(e) => updateForm((p) => ({ ...p, mainText: e.target.value }))}
                        placeholder="ჩასვი ტექსტი, რომელიც მოსწავლემ უნდა წაიკითხოს და გაიაზროს..."
                        className="w-full p-4 text-sm leading-relaxed rounded-xl border border-[#E1E2D7] bg-[#FCFBF7] outline-none focus:border-[#347653]"
                      />
                    </div>
                  </div>

                  {/* Unlimited Questions */}
                  <div className="rounded-2xl bg-white border border-[#E1E2D7] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-editorial text-lg font-bold text-[#214C38]">
                          კითხვები ({form.questions.length})
                        </h3>
                        <p className="text-xs text-[#6E7A70]">
                          შეუზღუდავი კითხვები და პასუხის ვარიანტები. მონიშნე ერთი ან რამდენიმე სწორი პასუხი.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addQuestion}
                        className="px-3.5 py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Plus size={14} /> კითხვის დამატება
                      </button>
                    </div>

                    {form.questions.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#D6D8CB] p-6 text-center text-xs text-[#6E7A70]">
                        ჯერ არცერთი კითხვა არ არის დამატებული.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {form.questions.map((q, qIdx) => (
                          <div
                            key={q.key}
                            className="rounded-xl border border-[#C3DEC5] bg-[#F5F9F5] p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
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
                                      questions: moveArrayItem(p.questions, qIdx, -1),
                                    }))
                                  }
                                  className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                                >
                                  <ArrowUp size={14} />
                                </button>
                                <button
                                  type="button"
                                  disabled={qIdx === form.questions.length - 1}
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      questions: moveArrayItem(p.questions, qIdx, 1),
                                    }))
                                  }
                                  className="p-1 text-[#6E7A70] hover:text-[#214C38] disabled:opacity-30"
                                >
                                  <ArrowDown size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateQuestion(qIdx)}
                                  className="p-1 text-[#347653] hover:bg-[#DDEBDD] rounded"
                                  title="დუბლირება"
                                >
                                  <Copy size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      questions: p.questions.filter((_, i) => i !== qIdx),
                                    }))
                                  }
                                  className="p-1 text-[#B03A36] hover:bg-[#FCEFEE] rounded"
                                  title="წაშლა"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <input
                                type="text"
                                value={q.prompt}
                                onChange={(e) =>
                                  updateForm((p) => ({
                                    ...p,
                                    questions: p.questions.map((x, i) =>
                                      i === qIdx ? { ...x, prompt: e.target.value } : x
                                    ),
                                  }))
                                }
                                placeholder="კითხვის ფორმულირება..."
                                className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-[#E1E2D7] bg-white outline-none focus:border-[#347653]"
                              />
                              <select
                                value={q.skillTag}
                                onChange={(e) =>
                                  updateForm((p) => ({
                                    ...p,
                                    questions: p.questions.map((x, i) =>
                                      i === qIdx ? { ...x, skillTag: e.target.value } : x
                                    ),
                                  }))
                                }
                                className="px-3 py-2 text-xs rounded-lg border border-[#E1E2D7] bg-white outline-none focus:border-[#347653]"
                              >
                                <option value="">უნარი / თემა (არასავალდებულო)</option>
                                {COMPREHENSION_SKILL_TAGS.map((tag) => (
                                  <option key={tag} value={tag}>
                                    {tag}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Unlimited Answer Options */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[11px] font-medium text-[#4A574D]">
                                <span>პასუხის ვარიანტები (მონიშნე სწორი)</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateForm((p) => ({
                                      ...p,
                                      questions: p.questions.map((x, i) =>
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
                                  className="text-[#347653] hover:text-[#214C38] font-semibold inline-flex items-center gap-1"
                                >
                                  <Plus size={12} /> ვარიანტის დამატება
                                </button>
                              </div>

                              {q.options.map((opt, oIdx) => (
                                <div key={opt.key} className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={opt.isCorrect}
                                    onChange={(e) =>
                                      updateForm((p) => ({
                                        ...p,
                                        questions: p.questions.map((x, i) =>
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
                                    className="w-4 h-4 accent-[#347653] shrink-0"
                                    title="სწორი პასუხი"
                                  />
                                  <input
                                    type="text"
                                    value={opt.label}
                                    onChange={(e) =>
                                      updateForm((p) => ({
                                        ...p,
                                        questions: p.questions.map((x, i) =>
                                          i === qIdx
                                            ? {
                                                ...x,
                                                options: x.options.map((o, oi) =>
                                                  oi === oIdx
                                                    ? { ...o, label: e.target.value }
                                                    : o
                                                ),
                                              }
                                            : x
                                        ),
                                      }))
                                    }
                                    placeholder={`ვარიანტი ${oIdx + 1}`}
                                    className={`flex-1 px-3 py-1.5 text-xs rounded-lg border bg-white outline-none focus:border-[#347653] ${
                                      opt.isCorrect ? 'border-[#347653]' : 'border-[#E1E2D7]'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    disabled={q.options.length <= 2}
                                    onClick={() =>
                                      updateForm((p) => ({
                                        ...p,
                                        questions: p.questions.map((x, i) =>
                                          i === qIdx
                                            ? {
                                                ...x,
                                                options: x.options.filter((_, oi) => oi !== oIdx),
                                              }
                                            : x
                                        ),
                                      }))
                                    }
                                    className="p-1.5 text-[#B03A36] hover:bg-[#FCEFEE] rounded disabled:opacity-30"
                                    title="ვარიანტის წაშლა"
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              ))}
                            </div>

                            <textarea
                              rows={2}
                              value={q.explanation}
                              onChange={(e) =>
                                updateForm((p) => ({
                                  ...p,
                                  questions: p.questions.map((x, i) =>
                                    i === qIdx ? { ...x, explanation: e.target.value } : x
                                  ),
                                }))
                              }
                              placeholder="სწორი პასუხის განმარტება (დასრულების შემდეგ გამოჩნდება)..."
                              className="w-full p-2.5 text-xs rounded-lg border border-[#E1E2D7] bg-white outline-none focus:border-[#347653]"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SAVE / PUBLISH / HIDE / DELETE BAR */}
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
                      <EyeOff size={14} /> დროებით დამალვა
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {form.id && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDeleteItem(form.id!)}
                      className="px-3.5 py-2 rounded-xl bg-[#FCEFEE] hover:bg-[#F6DCDA] text-xs font-medium text-[#992F2B] inline-flex items-center gap-1.5"
                    >
                      <Trash2 size={14} /> წაშლა
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
