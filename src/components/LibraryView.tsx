import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Circle,
  FileEdit,
  Headphones,
  Lightbulb,
  Search,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { CHAPTER_COMPONENTS } from '../types/prepex';
import type {
  AuthUser,
  ChapterDetail,
  ComponentKey,
  WorkDetail,
  WorkSummary,
} from '../types/prepex';
import type { StudyItemDetail, StudyItemSummary, StudyItemType } from '../types/studyItems';
import { WorkCover } from './BrandAssets';
import { AdaptiveCover } from './AdaptiveCover';
import { AmbientPageOrnaments } from './EducationalMotion';
import { SectionSceneBanner } from './PrepexScenes';
import { RichTextView } from './RichTextView';
import { AudioPlayer } from './AudioPlayer';
import {
  ComprehensionStudentView,
  EditingStudentView,
  StudyTypeBadge,
  TerminologyStudentView,
} from './StudyItemViews';
import { LearningCenterView } from './LearningCenterView';
import type { CurriculumTrack } from '../types/curriculum';

interface LibraryViewProps {
  user: AuthUser | null;
  initialWorkId?: string | null;
  initialChapterId?: string | null;
  initialComponentKey?: ComponentKey | null;
  initialTab?: 'works' | 'theory' | StudyItemType;
  onActivityRecorded: () => void;
  onOpenAuth: () => void;
  onOpenSimulationTrack?: (track: CurriculumTrack) => void;
}

export function LibraryView({
  user,
  initialWorkId,
  initialChapterId,
  initialComponentKey,
  initialTab = 'works',
  onActivityRecorded,
  onOpenAuth,
  onOpenSimulationTrack,
}: LibraryViewProps) {
  const [sectionTab, setSectionTab] = useState<'works' | 'theory' | StudyItemType>(initialTab);
  const [works, setWorks] = useState<WorkSummary[]>([]);
  const [studyItems, setStudyItems] = useState<StudyItemSummary[]>([]);
  const [studyCategories, setStudyCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedWork, setSelectedWork] = useState<WorkDetail | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<ChapterDetail | null>(null);
  const [selectedStudyItem, setSelectedStudyItem] = useState<StudyItemDetail | null>(null);
  const [activeKey, setActiveKey] = useState<ComponentKey>(initialComponentKey || 'short_summary');
  const [markingComplete, setMarkingComplete] = useState(false);

  async function loadStudyItems(type?: StudyItemType) {
    try {
      const qs = type ? `?type=${encodeURIComponent(type)}` : '';
      const res = await apiRequest<{ items: StudyItemSummary[]; categories: string[] }>(
        `/api/study-items${qs}`
      );
      setStudyItems(res.items);
      setStudyCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სასწავლო მასალების ჩატვირთვა ვერ მოხერხდა.');
    }
  }

  async function openStudyItem(id: string) {
    setLoading(true);
    setError(null);
    setSelectedWork(null);
    setSelectedChapter(null);
    try {
      const res = await apiRequest<{ item: StudyItemDetail }>(`/api/study-items/${id}`);
      setSelectedStudyItem(res.item);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'მასალის გახსნა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  async function loadWorks() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ works: WorkSummary[] }>('/api/works');
      setWorks(res.works);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'მასალების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  async function openWork(workId: string) {
    setLoading(true);
    setError(null);
    setSelectedChapter(null);
    try {
      const res = await apiRequest<{ work: WorkDetail }>(`/api/works/${workId}`);
      setSelectedWork(res.work);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ნაწარმოების ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  async function openChapter(chapterId: string, componentKey?: ComponentKey) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ chapter: ChapterDetail }>(`/api/chapters/${chapterId}`);
      setSelectedChapter(res.chapter);
      if (componentKey) {
        setActiveKey(componentKey);
      } else {
        setActiveKey('short_summary');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'თავის ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorks();
    loadStudyItems();
  }, []);

  useEffect(() => {
    setSelectedCategory('');
    if (sectionTab !== 'works' && sectionTab !== 'theory') {
      loadStudyItems(sectionTab);
    }
  }, [sectionTab]);

  useEffect(() => {
    setSectionTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialChapterId) {
      openChapter(initialChapterId, initialComponentKey || 'short_summary');
    } else if (initialWorkId) {
      openWork(initialWorkId);
    }
  }, [initialWorkId, initialChapterId, initialComponentKey]);

  async function markComponentCompleted(componentKey: ComponentKey) {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!selectedChapter) return;
    setMarkingComplete(true);
    try {
      await apiRequest(`/api/chapters/${selectedChapter.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ componentKey }),
      });
      setSelectedChapter((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          materials: prev.materials.map((m) =>
            m.componentKey === componentKey ? { ...m, completed: true } : m
          ),
        };
      });
      onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'პროგრესის შენახვა ვერ მოხერხდა.');
    } finally {
      setMarkingComplete(false);
    }
  }

  const filteredWorks = works.filter((w) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      w.title.toLowerCase().includes(q) ||
      w.author.toLowerCase().includes(q) ||
      w.description.toLowerCase().includes(q)
    );
  });

  const filteredStudyItems = studyItems.filter((item) => {
    if (sectionTab !== 'works' && item.itemType !== sectionTab) return false;
    if (selectedCategory && item.category !== selectedCategory) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.shortDescription.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  // =========================================================================
  // VIEW 0: DISTINCT STUDENT VIEWS FOR EDITING / TERMINOLOGY / COMPREHENSION
  // =========================================================================
  if (selectedStudyItem) {
    const closeItem = () => {
      setSelectedStudyItem(null);
      if (sectionTab !== 'works' && sectionTab !== 'theory') loadStudyItems(sectionTab);
    };
    if (selectedStudyItem.itemType === 'editing') {
      return (
        <EditingStudentView
          item={selectedStudyItem}
          onBack={closeItem}
          onActivityRecorded={onActivityRecorded}
        />
      );
    }
    if (selectedStudyItem.itemType === 'terminology') {
      return (
        <TerminologyStudentView
          item={selectedStudyItem}
          onBack={closeItem}
          onOpenTerm={openStudyItem}
        />
      );
    }
    return (
      <ComprehensionStudentView
        item={selectedStudyItem}
        onBack={closeItem}
        onActivityRecorded={onActivityRecorded}
      />
    );
  }

  // =========================================================================
  // VIEW 3: CHAPTER READER (9 INDEPENDENT COMPONENTS + AUDIO PLAYER)
  // =========================================================================
  if (selectedChapter) {
    const activeMaterial =
      selectedChapter.materials.find((m) => m.componentKey === activeKey) ||
      selectedChapter.materials[0];
    const activeMeta = CHAPTER_COMPONENTS.find((c) => c.key === activeMaterial?.componentKey);
    const completedCount = selectedChapter.materials.filter((m) => m.completed).length;

    return (
      <div className="space-y-6 animate-prepex-in">
        {/* Breadcrumb & back */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openWork(selectedChapter.workId)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38] transition-colors"
          >
            <ArrowLeft size={16} />
            {selectedChapter.workTitle}
          </button>

          <div className="text-xs text-[#6E7A70] tabular-nums">
            თავი · {completedCount} / 9 შესწავლილი
          </div>
        </div>

        {/* Chapter Header */}
        <div className="rounded-2xl bg-white border border-[#E1E2D7] px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-[#6E7A70] mb-1">
              {selectedChapter.workAuthor ? `${selectedChapter.workAuthor} · ` : ''}
              {selectedChapter.workTitle}
            </div>
            <h1 className="font-editorial text-[clamp(1.25rem,4.5vw,1.75rem)] font-bold text-[#214C38] break-words">
              {selectedChapter.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedChapter.prevChapter && (
              <button
                type="button"
                onClick={() => openChapter(selectedChapter.prevChapter!.id, activeKey)}
                className="px-3.5 py-2 rounded-xl border border-[#E1E2D7] bg-white hover:bg-[#F7F5EC] text-xs font-medium text-[#2F3B31] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowLeft size={14} /> წინა თავი
              </button>
            )}
            {selectedChapter.nextChapter && (
              <button
                type="button"
                onClick={() => openChapter(selectedChapter.nextChapter!.id, activeKey)}
                className="px-3.5 py-2 rounded-xl bg-[#347653] hover:bg-[#214C38] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                შემდეგი თავი <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
            {error}
          </div>
        )}

        {/* 2-zone Reader Layout: 9 Component Tabs + Content Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop vertical menu / Mobile horizontal scroll tabs */}
          <nav
            className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-white border border-[#E1E2D7] p-2 lg:p-3 overflow-x-auto no-scrollbar"
            aria-label="თავის სასწავლო კომპონენტები"
          >
            <div className="flex lg:flex-col gap-1 min-w-max lg:min-w-0">
              {CHAPTER_COMPONENTS.map((comp) => {
                const mat = selectedChapter.materials.find((m) => m.componentKey === comp.key);
                const isActive = comp.key === activeKey;
                const isCompleted = Boolean(mat?.completed);
                const isAudio = comp.key === 'audio_text' && Boolean(selectedChapter.audio);

                return (
                  <button
                    key={comp.key}
                    type="button"
                    onClick={() => setActiveKey(comp.key)}
                    className={`text-left px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2.5 whitespace-nowrap lg:whitespace-normal ${
                      isActive
                        ? 'bg-[#347653] text-white font-medium'
                        : 'text-[#313D33] hover:bg-[#EEF4EC]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-xs tabular-nums shrink-0 ${
                          isActive ? 'text-white/75' : 'text-[#778278]'
                        }`}
                      >
                        {comp.order}.
                      </span>
                      <span className="truncate lg:whitespace-normal leading-snug">
                        {comp.shortLabel}
                      </span>
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      {isAudio && (
                        <Headphones size={13} className={isActive ? 'text-white/90' : 'text-[#347653]'} />
                      )}
                      {isCompleted && (
                        <CheckCircle2
                          size={14}
                          className={isActive ? 'text-[#CBE8D6]' : 'text-[#266349]'}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Content Panel */}
          <article className="lg:col-span-8 xl:col-span-9 rounded-2xl bg-white border border-[#E1E2D7] p-4 sm:p-8 min-h-[360px] sm:min-h-[420px]">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-6 border-b border-[#ECEEE6]">
              <div>
                <div className="text-xs font-medium text-[#347653] tabular-nums mb-1">
                  კომპონენტი {activeMeta?.order} / 9
                </div>
                <h2 className="font-editorial text-2xl font-semibold text-[#214C38]">
                  {activeMaterial?.title || activeMeta?.label}
                </h2>
                {activeMeta?.description && (
                  <p className="text-sm text-[#6E7A70] mt-1">{activeMeta.description}</p>
                )}
              </div>

              <button
                type="button"
                disabled={markingComplete || Boolean(activeMaterial?.completed)}
                onClick={() => activeMaterial && markComponentCompleted(activeMaterial.componentKey)}
                className={`px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeMaterial?.completed
                    ? 'bg-[#EAF5EF] text-[#20543E] border border-[#C6E4D3]'
                    : 'bg-[#EEF4EC] text-[#214C38] hover:bg-[#347653] hover:text-white'
                }`}
              >
                {activeMaterial?.completed ? (
                  <>
                    <CheckCircle2 size={15} /> შესწავლილია
                  </>
                ) : (
                  <>
                    <Circle size={15} />
                    {markingComplete ? 'ინახება...' : 'მონიშნე შესწავლილად'}
                  </>
                )}
              </button>
            </div>

            {/* MP3 Audio Player on Audio tab */}
            {activeKey === 'audio_text' && (
              selectedChapter.audio ? (
                <AudioPlayer audio={selectedChapter.audio} isAuthenticated={Boolean(user)} />
              ) : (
                <div className="rounded-xl bg-[#FBF8F0] border border-[#E1E2D7] p-5 mb-6 text-sm text-[#6E7A70] flex items-center gap-3">
                  <Headphones size={18} className="text-[#347653] shrink-0" />
                  <span>ამ თავისთვის MP3 აუდიოფაილი ჯერ არ არის ატვირთული.</span>
                </div>
              )
            )}

            {/* Rich Formatted Material Body */}
            {activeMaterial?.content && activeMaterial.content.trim() ? (
              <RichTextView content={activeMaterial.content} />
            ) : (
              <div className="py-12 text-center text-sm text-[#6E7A70]">
                <BookOpen size={28} className="mx-auto mb-3 text-[#A5BAA8]" />
                <p>ამ კომპონენტის მასალა ჯერ არ არის შევსებული.</p>
                <p className="text-xs text-[#778278] mt-1">
                  ადმინისტრატორს შეუძლია მისი დამატება მართვის პანელიდან.
                </p>
              </div>
            )}

            {/* Bottom Prev/Next Chapter Footer */}
            <div className="mt-10 pt-5 border-t border-[#ECEEE6] flex flex-wrap items-center justify-between gap-3">
              {selectedChapter.prevChapter ? (
                <button
                  type="button"
                  onClick={() => openChapter(selectedChapter.prevChapter!.id, activeKey)}
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#347653] hover:text-[#214C38]"
                >
                  <ArrowLeft size={16} />
                  {selectedChapter.prevChapter.title}
                </button>
              ) : (
                <div />
              )}

              {selectedChapter.nextChapter && (
                <button
                  type="button"
                  onClick={() => openChapter(selectedChapter.nextChapter!.id, activeKey)}
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#347653] hover:text-[#214C38]"
                >
                  {selectedChapter.nextChapter.title}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: WORK DETAIL & CHAPTERS LIST
  // =========================================================================
  if (selectedWork) {
    return (
      <div className="space-y-6 animate-prepex-in">
        <button
          type="button"
          onClick={() => {
            setSelectedWork(null);
            loadWorks();
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653] hover:text-[#214C38] transition-colors"
        >
          <ArrowLeft size={16} />
          ყველა ნაწარმოები
        </button>

        <section className="rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <WorkCover
            title={selectedWork.title}
            author={selectedWork.author}
            coverUrl={selectedWork.coverUrl}
            className="md:col-span-4 min-h-[220px] md:h-full"
          />
          <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-center">
            <div className="text-xs font-medium text-[#347653] mb-2">
              {selectedWork.author || 'ქართული ლიტერატურა'} · {selectedWork.chapterCount} თავი ·{' '}
              {selectedWork.audioCount} აუდიო
            </div>
            <h1 className="font-editorial text-3xl font-bold text-[#214C38] mb-3">
              {selectedWork.title}
            </h1>
            <p className="text-[15px] text-[#4A574D] leading-relaxed max-w-2xl">
              {selectedWork.description || 'ნაწარმოების სასწავლო მასალები და თავების ანალიზი.'}
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold text-lg text-[#214C38]">თავების ჩამონათვალი</h2>

          {selectedWork.chapters.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E1E2D7] p-10 text-center text-sm text-[#6E7A70]">
              ამ ნაწარმოებს ჯერ არ აქვს დამატებული თავები.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {selectedWork.chapters.map((ch, idx) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => openChapter(ch.id)}
                  className="text-left rounded-2xl bg-white border border-[#E1E2D7] p-5 hover:border-[#347653] transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#778278] mb-2 tabular-nums">
                      <span>თავი {idx + 1}</span>
                      {ch.hasAudio && (
                        <span className="inline-flex items-center gap-1 text-[#347653] font-medium">
                          <Headphones size={13} /> MP3
                        </span>
                      )}
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#214C38]">
                      {ch.title}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#6E7A70] pt-3 border-t border-[#ECEEE6] tabular-nums">
                    <span>შევსებულია: {ch.filledComponents} / 9</span>
                    {user ? (
                      <span className="text-[#266349] font-medium">
                        {ch.completedComponents} / 9 შესწავლილი
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#347653]">
                        გახსნა <ArrowRight size={13} />
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: UNIFIED STUDY MATERIALS HUB (Works + Editing + Terminology + Reading)
  // =========================================================================
  const tabDefs: Array<{
    id: 'works' | 'theory' | StudyItemType;
    label: string;
    icon: React.ComponentType<{ size?: number }>;
  }> = [
    { id: 'works', label: 'ნაწარმოებები', icon: BookOpen },
    { id: 'theory', label: 'თეორია და წესები', icon: Lightbulb },
    { id: 'editing', label: 'რედაქტირება', icon: FileEdit },
    { id: 'terminology', label: 'ტერმინოლოგია', icon: Sparkles },
    { id: 'comprehension', label: 'ტექსტის გააზრება', icon: BookOpenCheck },
  ];

  return (
    <div className="relative space-y-6 animate-prepex-in">
      <AmbientPageOrnaments />
      <SectionSceneBanner
        kicker="სასწავლო ბიბლიოთეკა"
        title="სასწავლო მასალები"
        description="ნაწარმოებები, რედაქტირების დავალებები, ტერმინოლოგიის სასწავლო ბარათები და ტექსტის გააზრება — ერთ სუფთა სივრცეში."
        theme="library"
      >
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A8DFBE]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              sectionTab === 'works'
                ? 'ძებნა ნაწარმოებით ან ავტორით...'
                : sectionTab === 'terminology'
                ? 'ძებნა ტერმინით ან კატეგორიით...'
                : 'ძებნა სათაურით ან კატეგორიით...'
            }
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#DDEBDD]/25 bg-[#0B1F16]/85 text-[#F7F5EC] placeholder:text-[#A8DFBE]/60 focus:border-[#E8C27A] outline-none"
          />
        </div>
      </SectionSceneBanner>

      {/* Distinct Section Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#E9EFE6] overflow-x-auto no-scrollbar max-w-full">
          {tabDefs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSectionTab(id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition ${
                sectionTab === id
                  ? 'bg-white text-[#214C38] shadow-xs'
                  : 'text-[#4F5D52] hover:text-[#214C38]'
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        {sectionTab !== 'works' && sectionTab !== 'theory' && studyCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedCategory === ''
                  ? 'bg-[#214C38] text-white'
                  : 'bg-white border border-[#E1E2D7] text-[#5F6C62] hover:bg-[#DDEBDD]'
              }`}
            >
              ყველა
            </button>
            {studyCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-[#214C38] text-white'
                    : 'bg-white border border-[#E1E2D7] text-[#5F6C62] hover:bg-[#DDEBDD]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-[#FCEFEE] border border-[#F2CECC] px-4 py-3 text-sm text-[#992F2B]">
          {error}
        </div>
      )}

      {sectionTab === 'theory' ? (
        <LearningCenterView
          user={user}
          onActivityRecorded={onActivityRecorded}
          onOpenAuth={onOpenAuth}
          onOpenSimulationTrack={onOpenSimulationTrack}
        />
      ) : sectionTab === 'works' ? (
        loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="h-72 rounded-2xl bg-[#E8EDE8] animate-pulse" />
            <div className="h-72 rounded-2xl bg-[#E8EDE8] animate-pulse" />
            <div className="h-72 rounded-2xl bg-[#E8EDE8] animate-pulse" />
          </div>
        ) : filteredWorks.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center">
            <BookOpen size={30} className="mx-auto mb-3 text-[#A5BAA8]" />
            <p className="text-[#214C38] font-medium">ნაწარმოებები ვერ მოიძებნა</p>
            <p className="text-sm text-[#6E7A70] mt-1">
              {search ? 'სცადე სხვა საძიებო სიტყვა.' : 'ადმინისტრატორს შეუძლია ნაწარმოებების დამატება მართვის პანელიდან.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredWorks.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                onClick={() => openWork(w.id)}
                className="group prepex-card-hover animate-prepex-in text-left rounded-2xl bg-white border border-[#E1E2D7] overflow-hidden hover:border-[#347653] flex flex-col"
                style={{ animationDelay: `${Math.min(idx, 8) * 55}ms` }}
              >
                <WorkCover
                  title={w.title}
                  author={w.author}
                  coverUrl={w.coverUrl}
                  className="aspect-[16/10] w-full"
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#6E7A70] mb-1 tabular-nums">
                      {w.author || 'ქართული ლიტერატურა'} · {w.chapterCount} თავი
                      {w.audioCount > 0 ? ` · ${w.audioCount} აუდიო` : ''}
                    </div>
                    <h2 className="font-editorial text-xl font-semibold text-[#214C38] group-hover:text-[#347653] transition-colors">
                      {w.title}
                    </h2>
                    {w.description && (
                      <p className="text-sm text-[#5F6C62] mt-2 line-clamp-2 leading-relaxed">
                        {w.description}
                      </p>
                    )}
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-medium text-[#347653]">
                    გახსნა <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )
      ) : filteredStudyItems.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E1E2D7] p-12 text-center space-y-2">
          <p className="text-[#214C38] font-medium">ამ განყოფილებაში მასალა ვერ მოიძებნა</p>
          <p className="text-sm text-[#6E7A70]">
            {search || selectedCategory
              ? 'სცადე ძიების ან კატეგორიის შეცვლა.'
              : 'ადმინისტრატორს შეუძლია ახალი დავალების დამატება მართვის პანელიდან.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStudyItems.map((item, idx) => {
            const isEdit = item.itemType === 'editing';
            const isTerm = item.itemType === 'terminology';
            const borderHover = isEdit
              ? 'hover:border-[#C29140]'
              : isTerm
              ? 'hover:border-[#1F564F]'
              : 'hover:border-[#347653]';
            const placeholderBg = isEdit
              ? 'from-[#F9F1E1] to-[#F3E5C8] text-[#8A5A16]'
              : isTerm
              ? 'from-[#E5F2F0] to-[#D1E8E3] text-[#1F564F]'
              : 'from-[#DDEBDD] to-[#CBE0CC] text-[#214C38]';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openStudyItem(item.id)}
                className={`group prepex-card-hover animate-prepex-in text-left rounded-3xl bg-white border border-[#E1E2D7] overflow-hidden ${borderHover} flex flex-col`}
                style={{ animationDelay: `${Math.min(idx, 8) * 55}ms` }}
              >
                {item.coverUrl ? (
                  <AdaptiveCover
                    src={item.coverUrl}
                    alt={item.title}
                    mode="card"
                    hoverZoom
                    className="aspect-[16/10] w-full"
                    fallback={
                      <div
                        className={`aspect-[16/10] w-full bg-gradient-to-br ${placeholderBg} flex flex-col items-center justify-center p-5 text-center`}
                      >
                        {isEdit ? (
                          <FileEdit size={30} className="opacity-70 mb-2" />
                        ) : isTerm ? (
                          <Sparkles size={30} className="opacity-70 mb-2" />
                        ) : (
                          <BookOpenCheck size={30} className="opacity-70 mb-2" />
                        )}
                        <span className="font-editorial text-lg font-bold line-clamp-2">
                          {item.title}
                        </span>
                      </div>
                    }
                  />
                ) : (
                  <div
                    className={`aspect-[16/10] w-full bg-gradient-to-br ${placeholderBg} flex flex-col items-center justify-center p-5 text-center`}
                  >
                    {isEdit ? (
                      <FileEdit size={30} className="opacity-70 mb-2" />
                    ) : isTerm ? (
                      <Sparkles size={30} className="opacity-70 mb-2" />
                    ) : (
                      <BookOpenCheck size={30} className="opacity-70 mb-2" />
                    )}
                    <span className="font-editorial text-lg font-bold line-clamp-2">
                      {item.title}
                    </span>
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StudyTypeBadge type={item.itemType} />
                      {item.category && (
                        <span className="text-[11px] font-medium text-[#778278] truncate max-w-[140px]">
                          {item.category}
                        </span>
                      )}
                    </div>
                    <h2 className="font-editorial text-xl font-semibold text-[#214C38] leading-snug">
                      {item.title}
                    </h2>
                    {item.shortDescription && (
                      <p className="text-sm text-[#5F6C62] line-clamp-2 leading-relaxed">
                        {item.shortDescription}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-3 border-t border-[#ECEEE6] tabular-nums">
                    <span className="text-[#6E7A70]">
                      {isEdit
                        ? `${item.elementCount} შეცდომის განმარტება`
                        : isTerm
                        ? `${item.elementCount} მაგალითი · ${item.relatedCount ?? 0} მონათესავე`
                        : `${item.elementCount} კითხვა`}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#347653]">
                      გახსნა <ArrowRight size={14} />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
