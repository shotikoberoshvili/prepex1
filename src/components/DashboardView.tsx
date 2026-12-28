import React, { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { AppRoute, AuthUser, ComponentKey, DashboardData } from '../types/prepex';
import type { StudyItemType } from '../types/studyItems';
import type { CurriculumTrack } from '../types/curriculum';
import {
  KineticManifestoScene,
  MagicalCityAirshipScene,
  ObservatoryPortholeScene,
} from './PrepexScenes';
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
      libraryTab?: 'works' | 'theory' | StudyItemType;
      examMode?: 'full' | 'focused' | 'legacy';
      examTrack?: CurriculumTrack;
    }
  ) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export function DashboardView({
  data,
  loading,
  onNavigate,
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

  return (
    <div className="relative w-full overflow-x-clip notebook-bg text-[#213328]">
      {/* ===================================================================== */}
      {/* SCENE 1: KINETIC NOTEBOOK MANIFESTO (moved to top of home page)       */}
      {/* ===================================================================== */}
      <KineticManifestoScene />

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
      {/* SCENE 5: SUNLIT EDUCATIONAL CITY & SCROLL-DRIVEN BOOK-AIRSHIP         */}
      {/* ===================================================================== */}
      <MagicalCityAirshipScene />
    </div>
  );
}
