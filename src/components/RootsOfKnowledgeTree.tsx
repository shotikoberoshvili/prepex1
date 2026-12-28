import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  ClipboardCheck,
  FileEdit,
  FileText,
  PenTool,
} from 'lucide-react';
import type { AppRoute } from '../types/prepex';
import type { StudyItemType } from '../types/studyItems';
import type { CurriculumTrack } from '../types/curriculum';

export type RootSectionKey = 'editing' | 'comprehension' | 'essay' | 'exam' | 'works' | 'terminology';

interface RootsOfKnowledgeTreeProps {
  worksCount: number;
  chaptersCount: number;
  audioCount: number;
  examsCount: number;
  activeRoot?: string | null;
  onActiveRootChange?: (key: string | null) => void;
  onNavigate: (
    route: AppRoute,
    opts?: {
      libraryTab?: 'works' | 'theory' | StudyItemType;
      examMode?: 'full' | 'focused' | 'legacy';
      examTrack?: CurriculumTrack;
    }
  ) => void;
}

const GENTLE_LEAVES = [
  { x: 9, y: 20, s: 12, r: -18, dur: 11, d: 0.2, c: '#75B891' },
  { x: 24, y: 68, s: 9, r: 24, dur: 13, d: 1.5, c: '#A8D5B4' },
  { x: 48, y: 14, s: 10, r: -12, dur: 12, d: 0.8, c: '#DCECE0' },
  { x: 76, y: 24, s: 11, r: 20, dur: 14, d: 2.1, c: '#75B891' },
  { x: 90, y: 62, s: 9, r: -22, dur: 12.5, d: 1.0, c: '#E8C27A' },
];

export function RootsOfKnowledgeTree({
  worksCount,
  chaptersCount,
  audioCount,
  examsCount,
  activeRoot: controlledRoot,
  onActiveRootChange,
  onNavigate,
}: RootsOfKnowledgeTreeProps) {
  const [internalRoot, setInternalRoot] = useState<string | null>(null);
  const activeRoot = controlledRoot !== undefined ? controlledRoot : internalRoot;
  const setActiveRoot = (key: string | null) => {
    setInternalRoot(key);
    onActiveRootChange?.(key);
  };

  const pathways = [
    {
      key: 'editing' as const,
      icon: FileEdit,
      badge: '16 ქულა',
      title: 'რედაქტირება',
      subtitle: 'გრამატიკა · სტილისტიკა · პუნქტუაცია',
      description:
        'სრული ტექსტის გასწორება ერთიანი შეფასების სისტემით: 8 + 2 + 6 სქემა, მინუს ქულები მხოლოდ არასწორ ან ზედმეტ ცვლილებებზე.',
      ctaLabel: 'რედაქტირებაში ვარჯიში',
      accent: '#347653',
      onOpen: () => onNavigate('exam', { examMode: 'focused', examTrack: 'editing' }),
    },
    {
      key: 'comprehension' as const,
      icon: FileText,
      badge: '12 ქულა',
      title: 'ტექსტის გააზრება',
      subtitle: 'საკითხავი ტექსტები და ანალიზი',
      description:
        'კითხვები რიგ-რიგობით, 4 პასუხის ვარიანტით, მინუს ქულების გარეშე და ტექსტის დასაყრდენი მონაკვეთების ჩვენებით.',
      ctaLabel: 'გააზრებაში ვარჯიში',
      accent: '#2D6849',
      onOpen: () => onNavigate('exam', { examMode: 'focused', examTrack: 'comprehension' }),
    },
    {
      key: 'essay' as const,
      icon: PenTool,
      badge: '32 ქულა',
      title: 'თემის წერა',
      subtitle: 'არგუმენტირებული ნაშრომი',
      description:
        'დაწერე თემა შერჩეულ მხატვრულ ტექსტზე და ჩააბარე ადმინისტრატორს რეალური კრიტერიუმული შეფასებისთვის.',
      ctaLabel: 'თემის წერის დაწყება',
      accent: '#1F564F',
      onOpen: () => onNavigate('exam', { examMode: 'focused', examTrack: 'essay' }),
    },
    {
      key: 'exam' as const,
      icon: ClipboardCheck,
      badge: '60 ქულა',
      title: 'სრული სიმულაცია',
      subtitle: `3 სთ 30 წთ · ${examsCount} მოკლე ტესტიც`,
      description:
        'გაიარე სამივე საგამოცდო ეტაპი თანმიმდევრულად რეალური დროითა და ერთიანი შედეგების ისტორიით.',
      ctaLabel: 'სიმულაციის გახსნა',
      accent: '#B57B26',
      onOpen: () => onNavigate('exam', { examMode: 'full' }),
    },
  ];

  return (
    <div className="relative w-full overflow-x-clip">
      <section
        id="knowledge-roots"
        aria-label="სწავლის მიმართულებები"
        className="relative -mt-px w-full bg-[linear-gradient(180deg,#FAF8F1_0%,#F3F6EE_52%,#FAF8F1_100%)] pt-14 pb-20 sm:pb-24 px-4 sm:px-6 overflow-hidden"
      >
        {/* Minimal horizontal sage breeze contour */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 w-full opacity-55"
        >
          <path
            d="M0 90 C360 30, 720 140, 1080 65 C1240 32, 1360 55, 1440 72"
            fill="none"
            stroke="#347653"
            strokeOpacity="0.14"
            strokeWidth="1.5"
          />
          <path
            d="M0 140 C420 95, 860 180, 1260 115 C1350 100, 1400 110, 1440 120"
            fill="none"
            stroke="#75B891"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
        </svg>

        {/* Quiet slow-drifting botanical leaves */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {GENTLE_LEAVES.map((lf, idx) => (
            <motion.span
              key={idx}
              className="absolute block rounded-full opacity-35"
              style={{
                left: `${lf.x}%`,
                top: `${lf.y}%`,
                width: `${lf.s * 1.4}px`,
                height: `${lf.s * 0.7}px`,
                backgroundColor: lf.c,
                transform: `rotate(${lf.r}deg)`,
              }}
              animate={{
                y: [0, 8, 0],
                x: [0, 5, 0],
                rotate: [lf.r, lf.r + 8, lf.r],
              }}
              transition={{
                duration: lf.dur,
                delay: lf.d,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>

        <div className="relative z-10 mx-auto max-w-6xl space-y-10">
          {/* Calm minimalist heading */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-2xl text-center space-y-2.5"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#347653]">
              2027 წლის საგამოცდო ფორმატი
            </p>
            <h2 className="font-editorial text-[clamp(1.7rem,4.5vw,2.6rem)] font-bold text-[#214C38]">
              სწავლის მიმართულებები
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-[#4E6155]">
              აირჩიე კონკრეტული უნარის ვარჯიში, გაიარე სრული სიმულაცია ან დაუბრუნდი თეორიასა და ნაწარმოებების ბიბლიოთეკას.
            </p>
          </motion.div>

          {/* 4 Calm Cream-and-Sage Pathway Cards */}
          <div className="grid gap-5 md:grid-cols-2">
            {pathways.map((p, idx) => {
              const Icon = p.icon;
              const isHot = activeRoot === p.key;
              return (
                <motion.article
                  key={p.key}
                  id={`root-${p.key}`}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  onMouseEnter={() => setActiveRoot(p.key)}
                  onMouseLeave={() => setActiveRoot(null)}
                  className="group relative flex flex-col justify-between gap-5 rounded-3xl border bg-[#FFFDF7] p-6 sm:p-7 transition-all duration-200"
                  style={{
                    borderColor: isHot ? p.accent : '#DDE5DC',
                    boxShadow: isHot
                      ? '0 18px 36px -22px rgba(33, 76, 56, 0.22)'
                      : '0 8px 24px -20px rgba(33, 76, 56, 0.14)',
                    transform: isHot ? 'translateY(-2px)' : undefined,
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#DCE5DC] bg-[#F2F7F3]"
                        style={{ color: p.accent }}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="rounded-full border border-[#DDE5DC] bg-[#F7F5EC] px-3 py-1 text-xs font-semibold text-[#214C38]">
                        {p.badge}
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold tracking-wide text-[#5B6D62]">
                        {p.subtitle}
                      </p>
                      <h3 className="font-editorial mt-1 text-2xl font-bold text-[#214C38]">
                        {p.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4C5E53]">
                        {p.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EAECE4] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={p.onOpen}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isHot ? p.accent : '#EAF3EC',
                        color: isHot ? '#FFFFFF' : '#214C38',
                      }}
                    >
                      <span>{p.ctaLabel}</span>
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {/* Minimalist Study Materials & Library Strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          >
            <button
              type="button"
              onClick={() => onNavigate('library', { libraryTab: 'works' })}
              className="group w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-[#DCE5DC] bg-[#FFFDF7] p-5 sm:p-6 text-left transition-all hover:border-[#347653]"
            >
              <div className="flex items-start gap-4 min-w-0">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF3EC] border border-[#C9DEC9] text-[#214C38]">
                  <BookOpen size={22} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[#214C38]">
                    სასწავლო მასალები და ბიბლიოთეკა
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-[#4F6256] leading-relaxed">
                    {worksCount} ნაწარმოები · {chaptersCount} თავი · {audioCount} აუდიოტექსტი · თეორია და წესები
                  </p>
                </div>
              </div>
              <span className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#347653] px-5 py-3 text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 transition group-hover:bg-[#214C38]">
                მასალების გახსნა
                <ArrowUpRight size={15} />
              </span>
            </button>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
