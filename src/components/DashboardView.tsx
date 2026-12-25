import React, { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowUpRight,
  ClipboardCheck,
  Flame,
  TrendingUp,
} from 'lucide-react';
import type { AppRoute, AuthUser, ComponentKey, DashboardData } from '../types/prepex';
import type { StudyItemType } from '../types/studyItems';
import { formatGeorgianDate } from '../lib/api';
import { ActivityCalendar } from './ActivityCalendar';
import {
  KineticManifestoScene,
  MagicalCityAirshipScene,
  ObservatoryPortholeScene,
} from './PrepexScenes';
import { UnifiedMagicalTree } from './UnifiedMagicalTree';
import { RootsOfKnowledgeTree } from './RootsOfKnowledgeTree';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface DashboardViewProps {
  user: AuthUser | null;
  data: DashboardData | null;
  loading: boolean;
  onNavigate: (
    route: AppRoute,
    opts?: {
      workId?: string;
      chapterId?: string;
      componentKey?: ComponentKey;
      practiceModuleId?: string;
      libraryTab?: 'works' | StudyItemType;
    }
  ) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export function DashboardView({
  user,
  data,
  loading,
  onNavigate,
  onOpenAuth,
}: DashboardViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeRoot, setActiveRoot] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Recompute pinned ScrollTrigger bounds after async dashboard data hydrates below the tree
  useEffect(() => {
    if (loading) return;
    const id = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(id);
  }, [loading, data?.worksCount, data?.lastOpened?.chapterId]);

  const d = data;
  const hasExamDate = Boolean(d?.examDate && /^\d{4}-\d{2}-\d{2}$/.test(d.examDate));
  const targetMs = hasExamDate
    ? new Date(`${d!.examDate}T09:00:00+04:00`).getTime()
    : nowMs;
  const remainingMs = Math.max(0, targetMs - nowMs);
  const cDays = Math.floor(remainingMs / 86400000);
  const cHours = Math.floor((remainingMs % 86400000) / 3600000);
  const cMins = Math.floor((remainingMs % 3600000) / 60000);
  const cSecs = Math.floor((remainingMs % 60000) / 1000);

  const lastOpenedLabel = d?.lastOpened
    ? `${d.lastOpened.workTitle} · ${d.lastOpened.chapterTitle}`
    : null;

  return (
    <div className="relative w-full overflow-x-clip notebook-bg text-[#213328]">
      {/* ===================================================================== */}
      {/* SCENE 1: ONE SINGLE CONTINUOUS MAGICAL TREE (hollow -> roots)         */}
      {/* Branches, hollow, Pipo, trunk, soil & roots share one exact world!    */}
      {/* ===================================================================== */}
      <UnifiedMagicalTree
        firstName={user?.firstName ?? null}
        lastOpenedLabel={lastOpenedLabel}
        activeRoot={activeRoot}
        onActiveRootChange={setActiveRoot}
        onNavigate={onNavigate}
        onStartLearning={() =>
          user ? onNavigate('library', { libraryTab: 'works' }) : onOpenAuth('register')
        }
        onOpenExam={() => onNavigate('exam')}
        onResumeLast={
          d?.lastOpened
            ? () =>
                onNavigate('library', {
                  workId: d.lastOpened!.workId,
                  chapterId: d.lastOpened!.chapterId,
                  componentKey: d.lastOpened!.componentKey,
                })
            : null
        }
      />

      {/* ===================================================================== */}
      {/* SCENE 2: DETAILED UNDERGROUND ROOT LEARNING WORLDS (seamless floor)   */}
      {/* ===================================================================== */}
      <RootsOfKnowledgeTree
        worksCount={d?.worksCount ?? 0}
        chaptersCount={d?.chaptersCount ?? 0}
        audioCount={d?.audioCount ?? 0}
        examsCount={d?.examsCount ?? 0}
        activeRoot={activeRoot}
        onActiveRootChange={setActiveRoot}
        onNavigate={onNavigate}
      />

      {/* ===================================================================== */}
      {/* SCENE 3: BOTANICAL OBSERVATORY PORTHOLE (live exam countdown)         */}
      {/* ===================================================================== */}
      <ObservatoryPortholeScene
        hasExamDate={hasExamDate}
        examTitle={d?.examTitle || 'ეროვნული გამოცდები — ქართული ენა და ლიტერატურა'}
        examDate={d?.examDate || ''}
        cDays={cDays}
        cHours={cHours}
        cMins={cMins}
        cSecs={cSecs}
        worksCount={d?.worksCount ?? 0}
        chaptersCount={d?.chaptersCount ?? 0}
        audioCount={d?.audioCount ?? 0}
        onOpenExam={() => onNavigate('exam')}
      />

      {/* ===================================================================== */}
      {/* SCENE 4: KINETIC NOTEBOOK MANIFESTO INTERLUDE                         */}
      {/* ===================================================================== */}
      <KineticManifestoScene />

      {/* ===================================================================== */}
      {/* SCENE 5: SUNLIT EDUCATIONAL CITY & SCROLL-DRIVEN BOOK-AIRSHIP         */}
      {/* ===================================================================== */}
      <MagicalCityAirshipScene />

      {/* ===================================================================== */}
      {/* SCENE 6: PERSONAL PROGRESS & ACTIVITY CALENDAR (solid cream cards)    */}
      {/* ===================================================================== */}
      <section className="relative w-full notebook-bg px-4 py-16 sm:px-6 sm:py-20 border-t border-[#D6E1D5]">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold tracking-[0.18em] text-[#347653]">
                შენი პროგრესი
              </p>
              <h2 className="font-editorial text-[clamp(1.35rem,4.5vw,2.25rem)] font-bold text-[#214C38] leading-snug">
                ყოველდღიური სტრეკი და აქტივობა
              </h2>
            </div>

            <button
              type="button"
              onClick={() => (user ? onNavigate('profile') : onOpenAuth('login'))}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#347653] hover:text-[#214C38] transition whitespace-nowrap"
            >
              {user ? 'პროფილის გახსნა' : 'შედი ანგარიშში'}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2.5 sm:gap-4 tabular-nums">
                <div className="paper-card rounded-2xl p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#596D61] mb-1 sm:mb-1.5">
                    <span>სტრეკი</span>
                    <Flame className="h-4 w-4 text-[#C98A2E] shrink-0" />
                  </div>
                  <div className="font-editorial text-[clamp(1.2rem,4.2vw,1.875rem)] font-bold text-[#214C38] leading-tight">
                    {d?.currentStreak ?? 0} დღე
                  </div>
                </div>
                <div className="paper-card rounded-2xl p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#596D61] mb-1 sm:mb-1.5">
                    <span>დღეს</span>
                    <TrendingUp className="h-4 w-4 text-[#347653] shrink-0" />
                  </div>
                  <div className="font-editorial text-[clamp(1.2rem,4.2vw,1.875rem)] font-bold text-[#214C38] leading-tight">
                    {d?.todayActions ?? 0}
                  </div>
                </div>
                <div className="paper-card rounded-2xl p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#596D61] mb-1 sm:mb-1.5">
                    <span>გამოცდები</span>
                    <ClipboardCheck className="h-4 w-4 text-[#347653] shrink-0" />
                  </div>
                  <div className="font-editorial text-[clamp(1.2rem,4.2vw,1.875rem)] font-bold text-[#214C38] leading-tight">
                    {user ? d?.attemptsCount ?? 0 : d?.examsCount ?? 0}
                  </div>
                </div>
              </div>

              <div className="paper-card rounded-3xl p-6 sm:p-7">
                <h3 className="font-editorial text-lg font-bold text-[#214C38] mb-4">
                  ბოლო სასწავლო აქტივობები
                </h3>

                {!user ? (
                  <div className="rounded-2xl border border-[#C6D8C3] bg-[#EEF5EC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-sm text-[#355342] leading-relaxed">
                      შედი ანგარიშში, რომ შეინახო სტრეკი, კალენდარი, წაკითხული თავები და გამოცდის შედეგები.
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="prepex-cta-3d rounded-xl px-5 py-2.5 text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      შესვლა
                    </button>
                  </div>
                ) : d?.recentActivities?.length ? (
                  <div className="divide-y divide-[#E4EBE2]">
                    {d.recentActivities.slice(0, 6).map((act) => (
                      <div
                        key={act.date}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5"
                      >
                        <span className="text-sm text-[#2B3F33]">
                          {act.actionsSummary.slice(0, 2).join(' · ') || 'სასწავლო აქტივობა'}
                        </span>
                        <span className="text-xs text-[#647569] tabular-nums whitespace-nowrap shrink-0">
                          {formatGeorgianDate(act.date)} · {act.actionCount} აქტივობა
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#596D61]">
                    ჯერ სასწავლო აქტივობა არ დაფიქსირებულა. გახსენი თავი ან შეასრულე ტესტი.
                  </p>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <ActivityCalendar
                days={d?.calendarDays ?? []}
                currentStreak={d?.currentStreak ?? 0}
                bestStreak={d?.bestStreak ?? 0}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
