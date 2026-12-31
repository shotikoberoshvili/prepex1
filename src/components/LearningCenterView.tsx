import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileEdit,
  FileText,
  Lightbulb,
  PenTool,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  EXAM_2027_META,
  TRACK_LABELS,
  TRACK_MAX_POINTS,
  TRACK_SHORT_LABELS,
} from '../types/curriculum';
import type {
  CurriculumLesson,
  CurriculumOverview,
  CurriculumTrack,
} from '../types/curriculum';
import type { AuthUser } from '../types/prepex';
import { NationalExamCriteriaSection } from './NationalExamCriteriaSection';

type ZoneTab = 'theory' | 'examples';

const TRACK_ORDER: CurriculumTrack[] = ['comprehension', 'essay', 'editing'];

const ZONE_TABS: Array<{ key: ZoneTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'theory', label: 'თეორია', icon: BookOpen },
  { key: 'examples', label: 'მაგალითები', icon: Lightbulb },
];

const TRACK_PRACTICE_CTA: Record<CurriculumTrack, string> = {
  editing: 'ივარჯიშე რედაქტირებაში',
  comprehension: 'ივარჯიშე ტექსტის გააზრებაში',
  essay: 'ივარჯიშე თემის წერაში',
};

function getTrackIcon(track: CurriculumTrack) {
  if (track === 'comprehension') return FileText;
  if (track === 'essay') return PenTool;
  return FileEdit;
}

function getTrackSubtitle(track: CurriculumTrack): string {
  if (track === 'comprehension') return 'პუბლიცისტური და სამეცნიერო-პოპულარული ტექსტები';
  if (track === 'essay') return 'არგუმენტირებული თემა · 2-ტექსტიანი არჩევანი';
  return 'სრული ტექსტის რედაქტირება (8 + 2 + 6 სქემა)';
}

interface LearningCenterViewProps {
  user: AuthUser | null;
  initialTrack?: CurriculumTrack;
  onActivityRecorded: () => void;
  onOpenAuth: () => void;
  onOpenSimulationTrack?: (track: CurriculumTrack) => void;
}

export function LearningCenterView({
  user,
  initialTrack = 'comprehension',
  onActivityRecorded,
  onOpenAuth,
  onOpenSimulationTrack,
}: LearningCenterViewProps) {
  const [overview, setOverview] = useState<CurriculumOverview | null>(null);
  const [activeTrack, setActiveTrack] = useState<CurriculumTrack>(initialTrack);
  const [activeZone, setActiveZone] = useState<ZoneTab>('theory');

  const [lessons, setLessons] = useState<CurriculumLesson[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [miniSelected, setMiniSelected] = useState<number | null>(null);
  const [miniFeedback, setMiniFeedback] = useState<{
    isCorrect: boolean | null;
    explanation: string;
    savedToProfile: boolean;
  } | null>(null);
  const [completingLesson, setCompletingLesson] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiRequest<CurriculumOverview>('/api/curriculum/overview');
      setOverview(data);
    } catch {
      // non-fatal; individual views report errors
    }
  }, []);

  const loadTrackData = useCallback(async (track: CurriculumTrack) => {
    setLoading(true);
    setError(null);
    try {
      const lessonRes = await apiRequest<{ lessons: CurriculumLesson[] }>(
        `/api/curriculum/${track}/lessons`
      );
      setLessons(lessonRes.lessons);
      setSelectedLessonId((prev) =>
        prev && lessonRes.lessons.some((l) => l.id === prev)
          ? prev
          : lessonRes.lessons[0]?.id || null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'სასწავლო მასალის ჩატვირთვა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, user?.id]);

  useEffect(() => {
    loadTrackData(activeTrack);
    setMiniSelected(null);
    setMiniFeedback(null);
  }, [activeTrack, loadTrackData]);

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === selectedLessonId) || lessons[0] || null,
    [lessons, selectedLessonId]
  );

  const groupedLessons = useMemo(() => {
    const groups = new Map<string, CurriculumLesson[]>();
    for (const l of lessons) {
      const list = groups.get(l.category) || [];
      list.push(l);
      groups.set(l.category, list);
    }
    return Array.from(groups.entries());
  }, [lessons]);

  const handleSelectLesson = (id: string) => {
    setSelectedLessonId(id);
    setMiniSelected(null);
    setMiniFeedback(null);
  };

  async function handleCompleteLesson(lesson: CurriculumLesson, chosenIdx?: number) {
    setCompletingLesson(true);
    try {
      const res = await apiRequest<{
        isCorrect: boolean | null;
        explanation: string;
        savedToProfile: boolean;
      }>(`/api/curriculum/lessons/${encodeURIComponent(lesson.id)}/complete`, {
        method: 'POST',
        body: JSON.stringify(
          typeof chosenIdx === 'number' ? { selectedIndex: chosenIdx } : {}
        ),
      });
      setMiniFeedback({
        isCorrect: res.isCorrect,
        explanation: res.explanation,
        savedToProfile: res.savedToProfile,
      });
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, completed: true } : l))
      );
      loadOverview();
      onActivityRecorded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ვერ მოხერხდა გაკვეთილის შენახვა.');
    } finally {
      setCompletingLesson(false);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Official NAEC-aligned Exam Criteria & Rules */}
      <NationalExamCriteriaSection />

      {/* 2027 60-Point Interactive Curriculum Lessons (preserved) */}
      <section className="paper-card rounded-3xl border border-[#DCE5DC] bg-[#FFFDF7] p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#DCECE0] px-3.5 py-1 text-xs font-bold text-[#214C38]">
              <Award className="h-3.5 w-3.5" />
              ინტერაქტიული თეორია და მაგალითები
            </div>
            <h2 className="mt-3 font-editorial text-2xl sm:text-3xl font-bold leading-tight text-[#1D3528]">
              საგამოცდო გაკვეთილები მიმართულებების მიხედვით
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4C5E53]">
              თეორიული გაკვეთილები, ძლიერი და სუსტი მაგალითები და მინი-შეკითხვები სამივე საგამოცდო მიმართულებისთვის.
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2">
            <div className="rounded-2xl border border-[#C6DBC9] bg-[#EEF5EF] px-5 py-3.5 text-center sm:text-right">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#347653]">
                საგამოცდო მაქსიმუმი
              </div>
              <div className="text-3xl font-bold text-[#1D3528]">
                {overview ? `${overview.totalProjectedScore} / ` : ''}
                {EXAM_2027_META.totalPoints}
                <span className="text-base font-medium text-[#4D6356]"> ქ.</span>
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs text-[#4A6052]">
                <Clock className="h-3.5 w-3.5" />
                {EXAM_2027_META.durationLabel}
              </div>
            </div>

            {onOpenSimulationTrack && (
              <button
                type="button"
                onClick={() => onOpenSimulationTrack(activeTrack)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#347653] px-4 py-2 text-xs font-semibold text-white hover:bg-[#285E42] transition"
              >
                {TRACK_PRACTICE_CTA[activeTrack]}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* 3 Direction Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          {TRACK_ORDER.map((track) => {
            const Icon = getTrackIcon(track);
            const st = overview?.tracks[track];
            const selected = activeTrack === track;
            const maxPts = TRACK_MAX_POINTS[track];
            const lessonPct =
              st && st.lessonsTotal > 0
                ? Math.round((st.lessonsCompleted / st.lessonsTotal) * 100)
                : 0;

            return (
              <button
                key={track}
                type="button"
                onClick={() => setActiveTrack(track)}
                className={`group rounded-2xl border p-5 text-left transition ${
                  selected
                    ? 'border-[#347653] bg-[#EAF4ED] shadow-sm ring-1 ring-[#347653]'
                    : 'border-[#DFDAD0] bg-white hover:border-[#8DB69D] hover:bg-[#F7FAF7]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      selected ? 'bg-[#347653] text-white' : 'bg-[#EEF5EF] text-[#214C38]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[#FAF6EC] border border-[#E5DEC9] px-3 py-1 text-xs font-bold text-[#214C38]">
                    {maxPts} ქულა
                  </span>
                </div>

                <h2 className="mt-3 font-editorial text-xl font-bold text-[#1D3528]">
                  {TRACK_LABELS[track]}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#526358]">
                  {getTrackSubtitle(track)}
                </p>

                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#45574C]">
                    <span>
                      გაკვეთილები: <strong>{st?.lessonsCompleted ?? 0}/{st?.lessonsTotal ?? 0}</strong>
                    </span>
                    <span>
                      ქულა: <strong>{st?.projectedExamScore ?? 0}/{maxPts}</strong>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3E7E1]">
                    <div
                      className="h-full rounded-full bg-[#347653] transition-all"
                      style={{ width: `${lessonPct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Track Switcher + 5 Zones */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-3">
          {/* Sub-tabs for the 5 zones */}
          <div className="flex flex-wrap items-center gap-1.5">
            {ZONE_TABS.map((z) => {
              const Icon = z.icon;
              const active = activeZone === z.key;
              return (
                <button
                  key={z.key}
                  type="button"
                  onClick={() => setActiveZone(z.key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-[#347653] text-white shadow-sm'
                      : 'text-[#3B4C41] hover:bg-[#EEF4EF]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {z.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="px-2 text-xs font-semibold text-[#347653]">
              მიმართულება: {TRACK_SHORT_LABELS[activeTrack]} ({TRACK_MAX_POINTS[activeTrack]} ქ.)
            </span>
            {onOpenSimulationTrack && (
              <button
                type="button"
                onClick={() => onOpenSimulationTrack(activeTrack)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAF4ED] border border-[#BED7C5] px-3.5 py-2 text-xs font-bold text-[#214C38] hover:bg-[#347653] hover:text-white transition"
              >
                {TRACK_PRACTICE_CTA[activeTrack]}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-[#E5B8B4] bg-[#FBEFED] px-5 py-3 text-sm text-[#7A2A24]">
            {error}
          </div>
        )}

        {/* 1. THEORY ZONE */}
        {activeZone === 'theory' && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Sidebar list */}
            <aside className="lg:col-span-4 space-y-4">
              {loading && lessons.length === 0 ? (
                <div className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 text-sm text-[#5C6B61]">
                  გაკვეთილები იტვირთება...
                </div>
              ) : (
                groupedLessons.map(([cat, items]) => (
                  <div key={cat} className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-4 space-y-2">
                    <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-[#347653]">
                      {cat}
                    </h3>
                    <div className="space-y-1">
                      {items.map((lesson) => {
                        const active = activeLesson?.id === lesson.id;
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => handleSelectLesson(lesson.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                              active
                                ? 'bg-[#E6F1E9] font-semibold text-[#1D3528]'
                                : 'text-[#394A3F] hover:bg-[#F4F2EA]'
                            }`}
                          >
                            <span className="line-clamp-2">{lesson.title}</span>
                            {lesson.completed ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#347653]" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#8B978F]" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </aside>

            {/* Lesson Reader */}
            <div className="lg:col-span-8">
              {activeLesson ? (
                <article className="paper-card rounded-3xl border border-[#DFDAC9] bg-[#FFFDF7] p-6 sm:p-8 space-y-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E2D4] pb-4">
                    <div>
                      <span className="rounded-full bg-[#DCECE0] px-3 py-0.5 text-xs font-semibold text-[#214C38]">
                        {activeLesson.category}
                      </span>
                      <h2 className="mt-2 font-editorial text-2xl sm:text-3xl font-bold text-[#1D3528]">
                        {activeLesson.title}
                      </h2>
                    </div>
                    {activeLesson.completed && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF4ED] px-3.5 py-1.5 text-xs font-bold text-[#214C38]">
                        <CheckCircle2 className="h-4 w-4" />
                        დასრულებულია
                      </span>
                    )}
                  </div>

                  {/* Part 1: Explanation */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-[#347653]">
                      1. განმარტება და წესი
                    </h3>
                    <p className="text-[16px] leading-[1.85] text-[#26352C] whitespace-pre-line">
                      {activeLesson.explanation}
                    </p>
                  </div>

                  {/* Part 2: Strong vs weak example */}
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-[#347653]">
                      2. მაგალითი: {activeLesson.exampleTitle}
                    </h3>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl border border-[#BED7C5] bg-[#F2F8F3] p-4 space-y-1.5">
                        <div className="text-xs font-bold text-[#214C38]">სწორი / ძლიერი ვერსია</div>
                        <p className="text-[14.5px] leading-relaxed text-[#1F3427]">
                          {activeLesson.exampleText}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E8C5C2] bg-[#FCF5F4] p-4 space-y-1.5">
                        <div className="text-xs font-bold text-[#7A2A24]">არასწორი / სუსტი ვერსია</div>
                        <p className="text-[14.5px] leading-relaxed text-[#4F2623]">
                          {activeLesson.exampleWeakText}
                        </p>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#F6F3E9] px-4 py-3 text-sm leading-relaxed text-[#39423B]">
                      <span className="font-bold text-[#1D3528]">ანალიზი: </span>
                      {activeLesson.exampleAnalysis}
                    </div>
                  </div>

                  {/* Part 3: Mini-exercise */}
                  <div className="rounded-2xl border border-[#C9DEC9] bg-[#F4F8F4] p-5 space-y-4">
                    <h3 className="text-sm font-bold uppercase tracking-wide text-[#214C38]">
                      3. მინი-სავარჯიშო თვითშემოწმებისთვის
                    </h3>
                    <p className="text-[15.5px] font-medium text-[#1D3528]">
                      {activeLesson.miniExercise.prompt}
                    </p>

                    {activeLesson.miniExercise.options && activeLesson.miniExercise.options.length > 0 ? (
                      <div className="space-y-2.5">
                        {activeLesson.miniExercise.options.map((opt, idx) => {
                          const selected = miniSelected === idx;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setMiniSelected(idx);
                                setMiniFeedback(null);
                              }}
                              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                                selected
                                  ? 'border-[#347653] bg-[#E2F0E6] font-medium text-[#1B3A29]'
                                  : 'border-[#D5DFD7] bg-white text-[#29382E] hover:border-[#8AB49A]'
                              }`}
                            >
                              <span className="font-bold text-[#347653]">
                                {['ა', 'ბ', 'გ', 'დ'][idx]})
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}

                        <div className="pt-1 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={miniSelected === null || completingLesson}
                            onClick={() => handleCompleteLesson(activeLesson, miniSelected ?? undefined)}
                            className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#285E42] disabled:opacity-45"
                          >
                            შემოწმება და გაკვეთილის დასრულება
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {activeLesson.miniExercise.writingHint && (
                          <p className="text-sm text-[#42574A]">{activeLesson.miniExercise.writingHint}</p>
                        )}
                        <button
                          type="button"
                          disabled={completingLesson}
                          onClick={() => handleCompleteLesson(activeLesson)}
                          className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#285E42]"
                        >
                          გაკვეთილის დასრულებულად მონიშვნა
                        </button>
                      </div>
                    )}

                    {miniFeedback && (
                      <div
                        className={`rounded-xl border px-4 py-3 text-sm ${
                          miniFeedback.isCorrect === false
                            ? 'border-[#E6C0BC] bg-[#FCF3F2] text-[#7A2A24]'
                            : 'border-[#BED7C5] bg-white text-[#1E4530]'
                        }`}
                      >
                        <div className="font-bold">
                          {miniFeedback.isCorrect === true
                            ? 'სწორია! გაკვეთილი დასრულებულია.'
                            : miniFeedback.isCorrect === false
                              ? 'ეს პასუხი არ არის ზუსტი — გადაიკითხე ახსნა.'
                              : 'გაკვეთილი მოინიშნა დასრულებულად!'}
                        </div>
                        {miniFeedback.explanation && (
                          <p className="mt-1 text-[#32463A]">{miniFeedback.explanation}</p>
                        )}
                        {!miniFeedback.savedToProfile && (
                          <p className="mt-1 text-xs text-[#5B685E]">
                            პროგრესის მუდმივად შესანახად შედი ანგარიშში.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ) : (
                <div className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-8 text-center text-[#5C6B61]">
                  აირჩიე გაკვეთილი მარცხენა სიიდან.
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. EXAMPLES ZONE */}
        {activeZone === 'examples' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-5">
              <h2 className="font-editorial text-2xl font-bold text-[#1D3528]">
                {TRACK_LABELS[activeTrack]} — სანიმუშო შედარებები
              </h2>
              <p className="mt-1 text-sm text-[#546459]">
                შეადარე ძლიერი და სუსტი გადაწყვეტილებები, რომ უკეთ დაინახო საგამოცდო კრიტერიუმები.
              </p>
            </div>

            <div className="grid gap-4">
              {lessons.map((l) => (
                <div
                  key={l.id}
                  className="paper-card rounded-2xl border border-[#DFDAC9] bg-[#FFFDF7] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-lg font-bold text-[#1D3528]">
                      {l.exampleTitle}
                    </h3>
                    <span className="rounded-full bg-[#EEF5EF] px-3 py-0.5 text-xs font-semibold text-[#214C38]">
                      {l.category}
                    </span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-[#C3DBC9] bg-[#F2F8F3] p-4">
                      <div className="text-xs font-bold text-[#214C38] mb-1">სწორი / ძლიერი</div>
                      <p className="text-sm leading-relaxed text-[#203628]">{l.exampleText}</p>
                    </div>
                    <div className="rounded-xl border border-[#E8C5C2] bg-[#FCF5F4] p-4">
                      <div className="text-xs font-bold text-[#7A2A24] mb-1">არასწორი / სუსტი</div>
                      <p className="text-sm leading-relaxed text-[#4F2623]">{l.exampleWeakText}</p>
                    </div>
                  </div>
                  <p className="text-sm text-[#435348] bg-[#F7F4EB] rounded-xl px-4 py-2.5">
                    <span className="font-semibold text-[#1D3528]">რატომ? </span>
                    {l.exampleAnalysis}
                  </p>
                </div>
              ))}
            </div>

            {/* Contextual CTA to unified simulation practice */}
            {onOpenSimulationTrack && (
              <div className="rounded-3xl border border-[#C6DBC9] bg-[#EEF5EF] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-editorial text-xl font-bold text-[#1D3528]">
                    მზად ხარ პრაქტიკისთვის?
                  </h3>
                  <p className="text-sm text-[#43584B] mt-1">
                    ყველა სავარჯიშო, რედაქტირება, გააზრება და თემის წერა თავმოყრილია „გამოცდის სიმულაციის“ განყოფილებაში.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSimulationTrack(activeTrack)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#347653] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#285E42] transition"
                >
                  {TRACK_PRACTICE_CTA[activeTrack]}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
