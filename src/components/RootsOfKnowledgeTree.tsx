import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, BookOpen, Sparkles } from 'lucide-react';
import type { AppRoute } from '../types/prepex';
import type { StudyItemType } from '../types/studyItems';

export type RootSectionKey = 'editing' | 'comprehension' | 'terminology' | 'exam' | 'works';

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
      libraryTab?: 'works' | StudyItemType;
    }
  ) => void;
}

interface RootMeta {
  key: Exclude<RootSectionKey, 'works'>;
  numberLabel: string;
  title: string;
  subtitle: string;
  description: string;
  meta: string;
  color: string;
  glow: string;
  ctaLabel: string;
  svgPath: string;
  labelPos: { x: string; y: string };
}

const BOTANICAL_MOTES = [
  { x: 8, y: 18, c: '#75B891', s: 6, dur: 7.4, d: 0.3 },
  { x: 18, y: 42, c: '#E8C27A', s: 5, dur: 8.6, d: 1.4 },
  { x: 29, y: 26, c: '#A8DFBE', s: 6, dur: 6.9, d: 0.9 },
  { x: 42, y: 58, c: '#75B891', s: 5, dur: 8.2, d: 2.1 },
  { x: 56, y: 22, c: '#4E9970', s: 5, dur: 7.8, d: 0.6 },
  { x: 67, y: 46, c: '#E8C27A', s: 6, dur: 9.0, d: 1.7 },
  { x: 78, y: 31, c: '#75B891', s: 5, dur: 7.1, d: 2.6 },
  { x: 88, y: 52, c: '#A8DFBE', s: 6, dur: 8.4, d: 1.0 },
];

/** Exact original PREPEX PIPO owl mascot SVG (zero redesign) */
function PipoExactMini({ x, y, scale = 0.72 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="0" cy="0" r="56" fill="#FFFDF7" fillOpacity="0.5" />
      <circle cx="0" cy="0" r="50" fill="#46604B" />
      <circle cx="0" cy="0" r="45" fill="#506D56" stroke="#77947C" strokeWidth="1.4" strokeOpacity="0.58" />
      <g className="animate-pipo-wing-left-wave">
        <path d="M-30 5C-40 -1 -46 8 -43 18C-40 25 -32 27 -27 20Z" fill="#37513D" stroke="#2C3E30" strokeWidth="1.5" />
      </g>
      <g className="animate-pipo-wing-right">
        <path d="M30 5C40 -1 46 8 43 18C40 25 32 27 27 20Z" fill="#37513D" stroke="#2C3E30" strokeWidth="1.5" />
      </g>
      <ellipse cx="-10" cy="35" rx="6" ry="3.2" fill="#C98A2E" />
      <ellipse cx="10" cy="35" rx="6" ry="3.2" fill="#C98A2E" />
      <path d="M-24 -17L-17 -33L-8 -23" fill="#2C3E30" />
      <path d="M24 -17L17 -33L8 -23" fill="#2C3E30" />
      <ellipse cx="0" cy="5.5" rx="30" ry="28" fill="#F4F7F4" />
      <ellipse cx="0" cy="17.5" rx="18" ry="12" fill="#FFFFFF" fillOpacity="0.68" />
      <path d="M0 -39L30 -28L0 -17L-30 -28L0 -39Z" fill="#2C3E30" />
      <path d="M-18 -24V-17C-18 -14.5 -9.5 -12 0 -12C9.5 -12 18 -14.5 18 -17V-24" fill="#26372A" />
      <g className="animate-pipo-tassel">
        <path d="M26 -27V-13" stroke="#E8C27A" strokeWidth="3" strokeLinecap="round" />
        <circle cx="26" cy="-11.5" r="3.2" fill="#E8C27A" />
      </g>
      <circle cx="-12" cy="1.5" r="10.8" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.4" />
      <circle cx="12" cy="1.5" r="10.8" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.4" />
      <line x1="-1.2" y1="1.5" x2="1.2" y2="1.5" stroke="#46604B" strokeWidth="3.4" />
      <ellipse cx="-24" cy="11" rx="4" ry="2" fill="#E8B9A0" fillOpacity="0.55" />
      <ellipse cx="24" cy="11" rx="4" ry="2" fill="#E8B9A0" fillOpacity="0.55" />
      <g className="animate-pipo-blink">
        <circle cx="-11" cy="1.5" r="4.4" fill="#1F2D22" />
        <circle cx="11" cy="1.5" r="4.4" fill="#1F2D22" />
        <circle cx="-9.4" cy="-0.2" r="1.3" fill="#FFFFFF" />
        <circle cx="12.6" cy="-0.2" r="1.3" fill="#FFFFFF" />
      </g>
      <path d="M-4.8 11.5L0 18.5L4.8 11.5L0 9.6L-4.8 11.5Z" fill="#C98A2E" />
      <path d="M-16 23.5C-10 29 10 29 16 23.5" stroke="#A5BAA8" strokeWidth="2.3" strokeLinecap="round" />
    </g>
  );
}

/** Cheerful cream & green storybook illustrated dioramas for each root destination */
function RootDiorama({ type }: { type: Exclude<RootSectionKey, 'works'> }) {
  if (type === 'editing') {
    return (
      <svg viewBox="0 0 420 220" className="h-full w-full" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="edBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EEF6EC" />
            <stop offset="100%" stopColor="#F8F4E6" />
          </linearGradient>
        </defs>
        <rect width="420" height="220" fill="url(#edBg)" />
        {/* Delicate ruled lines motif in background */}
        <g stroke="#347653" strokeOpacity="0.09" strokeWidth="1">
          {[32, 60, 88, 116, 144, 172, 200].map((ly) => (
            <line key={ly} x1="0" y1={ly} x2="420" y2={ly} />
          ))}
        </g>

        {/* Left floating manuscript sheet */}
        <g className="animate-prepex-float">
          <rect x="42" y="42" width="108" height="130" rx="10" transform="rotate(-7 42 42)" fill="#FFFDF7" stroke="#347653" strokeWidth="2" />
          <g transform="rotate(-7 42 42)">
            <rect x="58" y="64" width="66" height="6" rx="3" fill="#214C38" opacity="0.24" />
            <rect x="58" y="80" width="54" height="6" rx="3" fill="#C9645C" opacity="0.65" className="animate-correction-line" />
            <rect x="58" y="96" width="74" height="6" rx="3" fill="#347653" opacity="0.72" className="animate-correction-line" />
            <rect x="58" y="112" width="48" height="6" rx="3" fill="#214C38" opacity="0.22" />
            <rect x="58" y="128" width="68" height="6" rx="3" fill="#E8C27A" opacity="0.85" />
            <circle cx="126" cy="83" r="6" fill="#C9645C" />
            <path d="M123 83H129" stroke="#FFF" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="126" cy="99" r="6" fill="#347653" />
            <path d="M123 99L125.2 101.2L129.5 96.8" stroke="#FFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>

        {/* Center open notebook */}
        <g transform="translate(132 104)">
          <ellipse cx="78" cy="78" rx="76" ry="14" fill="#347653" fillOpacity="0.1" />
          <path d="M78 12C58 0 28 0 4 10V72C28 62 58 62 78 76V12Z" fill="#FFFDF7" stroke="#347653" strokeWidth="2.2" />
          <path d="M78 12C98 0 128 0 152 10V72C128 62 98 62 78 76V12Z" fill="#E8F2E7" stroke="#347653" strokeWidth="2.2" />
          <path d="M78 12V76" stroke="#214C38" strokeWidth="2.2" />
          <path d="M22 26H62M22 38H58M22 50H60" stroke="#347653" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
          <path d="M94 26H134M94 38H126M94 50H136" stroke="#214C38" strokeWidth="2.4" strokeLinecap="round" opacity="0.45" />
          <path d="M78 -14L81 -5L90 -2L81 1L78 10L75 1L66 -2L75 -5Z" fill="#E8C27A" className="animate-prepex-twinkle" />
        </g>

        {/* Animated fountain pen & green pencil */}
        <g transform="translate(278 36)" className="animate-pen-write">
          <path d="M12 108L64 26L84 38L32 120L6 130L12 108Z" fill="#E8C27A" stroke="#214C38" strokeWidth="2.2" />
          <path d="M64 26L74 10L94 22L84 38Z" fill="#347653" stroke="#214C38" strokeWidth="2" />
          <path d="M6 130L20 116" stroke="#214C38" strokeWidth="2.2" strokeLinecap="round" />
        </g>
        <g transform="translate(332 118) rotate(22)" className="animate-prepex-float-alt">
          <rect x="0" y="0" width="12" height="58" rx="3" fill="#75B891" stroke="#214C38" strokeWidth="1.8" />
          <polygon points="0,58 12,58 6,74" fill="#FFFDF7" stroke="#214C38" strokeWidth="1.6" />
        </g>

        <text x="196" y="64" fill="#347653" fontSize="34" fontWeight="700" className="font-editorial animate-prepex-float">ა</text>
        <text x="242" y="92" fill="#4E9970" fontSize="28" fontWeight="700" className="font-editorial animate-prepex-float-alt">წ</text>
        <text x="148" y="84" fill="#C98A2E" fontSize="26" fontWeight="700" className="font-editorial animate-prepex-float">შ</text>
      </svg>
    );
  }

  if (type === 'comprehension') {
    return (
      <svg viewBox="0 0 420 220" className="h-full w-full" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="cpBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5F3E6" />
            <stop offset="100%" stopColor="#E4F0E5" />
          </linearGradient>
        </defs>
        <rect width="420" height="220" fill="url(#cpBg)" />
        <circle cx="334" cy="48" r="34" fill="#F9E7A8" fillOpacity="0.45" className="animate-prepex-glow" />
        <circle cx="334" cy="48" r="18" fill="#E8C27A" />

        {/* Open literary book */}
        <g transform="translate(106 96)">
          <ellipse cx="104" cy="84" rx="108" ry="16" fill="#347653" fillOpacity="0.1" />
          <path d="M104 16C74 2 34 4 4 18V82C34 68 74 68 104 84V16Z" fill="#FFFDF7" stroke="#347653" strokeWidth="2.4" />
          <path d="M104 16C134 2 174 4 204 18V82C174 68 134 68 104 84V16Z" fill="#EDF4EC" stroke="#347653" strokeWidth="2.4" />
          <path d="M104 16V84" stroke="#214C38" strokeWidth="2.4" />
          <rect x="24" y="30" width="58" height="7" rx="3.5" fill="#75B891" opacity="0.82" className="animate-correction-line" />
          <rect x="24" y="46" width="64" height="5" rx="2.5" fill="#214C38" opacity="0.24" />
          <rect x="24" y="60" width="48" height="5" rx="2.5" fill="#347653" opacity="0.58" />
          <rect x="124" y="30" width="60" height="5" rx="2.5" fill="#214C38" opacity="0.24" />
          <rect x="124" y="45" width="54" height="7" rx="3.5" fill="#E8C27A" opacity="0.9" className="animate-correction-line" />
          <rect x="124" y="60" width="62" height="5" rx="2.5" fill="#214C38" opacity="0.22" />
        </g>

        {/* Floating story pages */}
        <g transform="translate(52 38) rotate(-14)" className="animate-prepex-float">
          <rect width="58" height="70" rx="6" fill="#DCECE0" stroke="#347653" strokeWidth="1.8" />
          <path d="M12 20H46M12 32H40M12 44H46M12 56H32" stroke="#214C38" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
        </g>
        <g transform="translate(200 22) rotate(8)" className="animate-prepex-float-alt">
          <rect width="54" height="64" rx="6" fill="#FFFDF7" stroke="#75B891" strokeWidth="1.8" />
          <path d="M12 18H42M12 30H36M12 42H42" stroke="#347653" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        </g>

        {/* Magnifying lens */}
        <g transform="translate(284 74)" className="animate-prepex-float">
          <circle cx="0" cy="0" r="22" fill="#DCECE0" fillOpacity="0.65" stroke="#214C38" strokeWidth="3" />
          <line x1="16" y1="16" x2="34" y2="34" stroke="#347653" strokeWidth="4.5" strokeLinecap="round" />
        </g>

        <text x="132" y="76" fill="#214C38" fontSize="30" fontWeight="700" className="font-editorial animate-prepex-twinkle">გ</text>
        <text x="272" y="138" fill="#347653" fontSize="24" fontWeight="700" className="font-editorial animate-prepex-float">მ</text>
        <text x="64" y="166" fill="#C98A2E" fontSize="26" fontWeight="700" className="font-editorial animate-prepex-float-alt">ქ</text>
      </svg>
    );
  }

  if (type === 'terminology') {
    return (
      <svg viewBox="0 0 420 220" className="h-full w-full" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="tmBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E6F2E7" />
            <stop offset="100%" stopColor="#FAF7EC" />
          </linearGradient>
        </defs>
        <rect width="420" height="220" fill="url(#tmBg)" />

        {/* Fanned cream & sage terminology cards */}
        <g transform="translate(52 60) rotate(-11)" className="animate-prepex-float">
          <rect width="106" height="122" rx="14" fill="#FFFDF7" stroke="#75B891" strokeWidth="2.2" />
          <circle cx="53" cy="46" r="17" fill="#E8C27A" />
          <circle cx="62" cy="42" r="14" fill="#FFFDF7" />
          <text x="53" y="92" textAnchor="middle" fill="#214C38" fontSize="14" fontWeight="700">მეტაფორა</text>
          <rect x="24" y="102" width="58" height="4" rx="2" fill="#75B891" />
        </g>

        <g transform="translate(156 32)" className="animate-prepex-float-alt">
          <rect width="112" height="132" rx="14" fill="#FFFDF7" stroke="#347653" strokeWidth="2.4" />
          <line x1="56" y1="30" x2="56" y2="66" stroke="#214C38" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="28" y1="42" x2="84" y2="42" stroke="#347653" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M22 56C22 64 38 64 38 56Z" fill="#75B891" />
          <path d="M74 56C74 64 90 64 90 56Z" fill="#E8C27A" />
          <line x1="30" y1="42" x2="22" y2="56" stroke="#347653" strokeWidth="1.6" />
          <line x1="30" y1="42" x2="38" y2="56" stroke="#347653" strokeWidth="1.6" />
          <line x1="82" y1="42" x2="74" y2="56" stroke="#347653" strokeWidth="1.6" />
          <line x1="82" y1="42" x2="90" y2="56" stroke="#347653" strokeWidth="1.6" />
          <text x="56" y="96" textAnchor="middle" fill="#214C38" fontSize="14.5" fontWeight="700">შედარება</text>
          <rect x="24" y="106" width="64" height="4.5" rx="2.2" fill="#347653" opacity="0.65" />
        </g>

        <g transform="translate(268 62) rotate(10)" className="animate-prepex-float">
          <rect width="106" height="122" rx="14" fill="#EAF4E9" stroke="#347653" strokeWidth="2.2" />
          <path d="M53 26C72 34 74 56 53 72C32 56 34 34 53 26Z" fill="#75B891" />
          <circle cx="46" cy="48" r="2.2" fill="#213328" />
          <circle cx="60" cy="48" r="2.2" fill="#213328" />
          <path d="M48 56C51 59 55 59 58 56" stroke="#213328" strokeWidth="1.8" strokeLinecap="round" />
          <text x="53" y="94" textAnchor="middle" fill="#214C38" fontSize="13.5" fontWeight="700">გაპიროვნება</text>
          <rect x="22" y="104" width="62" height="4" rx="2" fill="#E8C27A" />
        </g>

        <text x="28" y="42" fill="#347653" fontSize="24" fontWeight="700" className="font-editorial animate-prepex-twinkle">ტ</text>
        <text x="380" y="44" fill="#C98A2E" fontSize="24" fontWeight="700" className="font-editorial animate-prepex-twinkle">ე</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 420 220" className="h-full w-full" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="exBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FAF6E8" />
          <stop offset="100%" stopColor="#E6F1E6" />
        </linearGradient>
      </defs>
      <rect width="420" height="220" fill="url(#exBg)" />

      {/* Exam Clock with animated hands */}
      <g transform="translate(82 64)">
        <circle cx="0" cy="0" r="36" fill="#DCECE0" fillOpacity="0.6" />
        <circle cx="0" cy="0" r="29" fill="#FFFDF7" stroke="#347653" strokeWidth="4" />
        <circle cx="0" cy="-21" r="2" fill="#214C38" />
        <circle cx="21" cy="0" r="2" fill="#214C38" />
        <circle cx="0" cy="21" r="2" fill="#214C38" />
        <circle cx="-21" cy="0" r="2" fill="#214C38" />
        <line x1="0" y1="0" x2="0" y2="-13" stroke="#214C38" strokeWidth="3.2" strokeLinecap="round" className="animate-clock-hour" />
        <line x1="0" y1="0" x2="0" y2="-20" stroke="#347653" strokeWidth="2.2" strokeLinecap="round" className="animate-clock-minute" />
        <circle cx="0" cy="0" r="3" fill="#C98A2E" />
      </g>

      {/* Illustrated Wooden Exam Desk */}
      <g transform="translate(36 138)">
        <rect x="18" y="20" width="16" height="58" rx="4" fill="#6D4E38" />
        <rect x="218" y="20" width="16" height="58" rx="4" fill="#6D4E38" />
        <rect x="0" y="0" width="252" height="24" rx="7" fill="#8C664A" stroke="#5A3F2B" strokeWidth="2" />

        <g transform="translate(28 -16)">
          <rect x="0" y="4" width="76" height="14" rx="2" fill="#DCECE0" stroke="#347653" strokeWidth="1.6" />
          <rect x="6" y="-4" width="72" height="12" rx="2" fill="#FFFDF7" stroke="#347653" strokeWidth="1.6" />
          <rect x="18" y="-1" width="38" height="3" rx="1.5" fill="#347653" opacity="0.6" />
        </g>

        <g transform="translate(128 -28)">
          <rect x="0" y="14" width="66" height="14" rx="3" fill="#347653" stroke="#214C38" strokeWidth="1.6" />
          <rect x="6" y="0" width="58" height="14" rx="3" fill="#75B891" stroke="#214C38" strokeWidth="1.6" />
        </g>

        <g transform="translate(206 -22)">
          <rect x="0" y="6" width="22" height="20" rx="4" fill="#E8C27A" stroke="#5A3F2B" strokeWidth="1.6" />
          <line x1="7" y1="6" x2="3" y2="-10" stroke="#347653" strokeWidth="3" strokeLinecap="round" />
          <line x1="14" y1="6" x2="18" y2="-12" stroke="#214C38" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>

      {/* EXACT ORIGINAL PIPO guiding beside the exam desk */}
      <g className="animate-prepex-float">
        <PipoExactMini x={332} y={114} scale={0.96} />
      </g>

      <g transform="translate(230 40)">
        <rect width="98" height="36" rx="14" fill="#FFFDF7" stroke="#347653" strokeWidth="2" />
        <text x="49" y="23" textAnchor="middle" fill="#214C38" fontSize="13.5" fontWeight="700">წარმატება!</text>
        <path d="M74 36L84 46L84 34Z" fill="#FFFDF7" />
      </g>
    </svg>
  );
}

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

  const roots: RootMeta[] = [
    {
      key: 'editing',
      numberLabel: 'ფესვი I',
      title: 'რედაქტირება',
      subtitle: 'ენობრივი სიზუსტე',
      description:
        'ხელნაწერები, ქართული ასოები, ორთოგრაფიისა და პუნქტუაციის პრაქტიკული ანალიზი მყისიერი განმარტებებით.',
      meta: '16 ქ. · ხელნაწერები · შეცდომების ანალიზი',
      color: '#347653',
      glow: 'rgba(52, 118, 83, 0.32)',
      ctaLabel: 'რედაქტირებაში შესვლა',
      svgPath: 'M620 40 C585 110, 420 135, 250 175 C165 196, 125 225, 112 278',
      labelPos: { x: '19%', y: '56%' },
    },
    {
      key: 'comprehension',
      numberLabel: 'ფესვი II',
      title: 'ტექსტის გააზრება',
      subtitle: 'ლიტერატურული სამყარო',
      description:
        'გახსნილი წიგნები, მანათობელი მონაკვეთები და სიღრმისეული წაკითხვის სავარჯიშოები დეტალური ახსნით.',
      meta: '12 ქ. · ღია წიგნები · არგუმენტირებული ტესტები',
      color: '#4B8E67',
      glow: 'rgba(75, 142, 103, 0.32)',
      ctaLabel: 'გააზრებაში შესვლა',
      svgPath: 'M675 40 C650 120, 560 155, 485 200 C445 225, 430 248, 425 278',
      labelPos: { x: '37%', y: '68%' },
    },
    {
      key: 'terminology',
      numberLabel: 'ფესვი III',
      title: 'ტერმინოლოგია',
      subtitle: 'ცოდნის ბიბლიოთეკა',
      description:
        'მეტაფორა, შედარება, გაპიროვნება და ლიტერატურული ცნებების ინტერაქტიული ბარათები ცოცხალი მაგალითებით.',
      meta: 'ტროპები · ლიტერატურული ბარათები',
      color: '#2B6847',
      glow: 'rgba(43, 104, 71, 0.32)',
      ctaLabel: 'ტერმინების გახსნა',
      svgPath: 'M765 40 C790 120, 880 155, 955 200 C995 225, 1010 248, 1015 278',
      labelPos: { x: '63%', y: '68%' },
    },
    {
      key: 'exam',
      numberLabel: 'ფესვი IV',
      title: 'გამოცდის სიმულაცია',
      subtitle: 'საგამოცდო სივრცე',
      description:
        'საგამოცდო მაგიდა, რეალური ტაიმერი და პიპო, რომელიც ეროვნული გამოცდის სამივე ეტაპზე გაგიძღვება.',
      meta: `60/60 ქ. (16+12+32) · ${examsCount} ტესტი`,
      color: '#C98A2E',
      glow: 'rgba(201, 138, 46, 0.32)',
      ctaLabel: 'გამოცდის დაწყება',
      svgPath: 'M820 40 C855 110, 1020 135, 1190 175 C1275 196, 1315 225, 1328 278',
      labelPos: { x: '81%', y: '56%' },
    },
  ];

  function openRoot(key: RootSectionKey) {
    if (key === 'exam') {
      onNavigate('exam');
      return;
    }
    if (key === 'works') {
      onNavigate('library', { libraryTab: 'works' });
      return;
    }
    onNavigate('library', { libraryTab: key });
  }

  return (
    <div className="relative w-full overflow-x-clip">
      {/* Seamless continuation on the exact #EEF4EB underground root sanctuary floor */}
      <section
        id="knowledge-roots"
        aria-label="ცოდნის ფესვები — ინტერაქტიული სამყაროები"
        className="relative -mt-px w-full bg-[linear-gradient(180deg,#EEF4EB_0%,#F6F4E9_55%,#FAF8F1_100%)] pt-8 pb-20 sm:pb-28 px-4 sm:px-6 overflow-hidden"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {BOTANICAL_MOTES.map((sp, idx) => (
            <span
              key={idx}
              className="animate-forest-firefly absolute rounded-full opacity-55"
              style={{
                left: `${sp.x}%`,
                top: `${sp.y}%`,
                width: `${sp.s}px`,
                height: `${sp.s}px`,
                backgroundColor: sp.c,
                animationDuration: `${sp.dur}s`,
                animationDelay: `${sp.d}s`,
              }}
            />
          ))}
        </div>

        <div className="relative z-10 mx-auto max-w-7xl">
          {/* 4 Solid Cream Educational Cards with Custom Illustrated Root Dioramas */}
          <div className="relative z-20 mt-8 lg:mt-4 grid gap-6 md:grid-cols-2">
            {roots.map((r, idx) => {
              const isHot = activeRoot === r.key;
              return (
                <motion.article
                  key={r.key}
                  id={`root-${r.key}`}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.65, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  onMouseEnter={() => setActiveRoot(r.key)}
                  onMouseLeave={() => setActiveRoot(null)}
                  className="paper-card group relative flex flex-col overflow-hidden rounded-3xl transition-all duration-300"
                  style={{
                    borderColor: isHot ? r.color : '#DAE3D9',
                    boxShadow: isHot
                      ? `0 22px 48px -18px ${r.glow}, 0 0 0 1px ${r.color}`
                      : '0 18px 42px -28px rgba(33, 76, 56, 0.22)',
                    transform: isHot ? 'translateY(-4px)' : undefined,
                  }}
                >
                  <div
                    className="h-1.5 w-full transition-opacity duration-300"
                    style={{
                      background: `linear-gradient(90deg, transparent 0%, ${r.color} 50%, transparent 100%)`,
                      opacity: isHot ? 1 : 0.45,
                    }}
                  />

                  <div className="relative aspect-[420/220] w-full overflow-hidden border-b border-[#E3EAE1]">
                    <RootDiorama type={r.key} />
                    <div
                      className="pointer-events-none absolute top-3.5 left-4 inline-flex items-center gap-1.5 rounded-xl border border-[#CFDEC9] bg-[#FFFDF7]/92 px-3 py-1 text-[11px] font-bold shadow-xs"
                      style={{ color: r.color }}
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                      {r.numberLabel}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-7 gap-4 sm:gap-5">
                    <div>
                      <p className="text-xs font-bold tracking-[0.14em]" style={{ color: r.color }}>
                        {r.subtitle}
                      </p>
                      <h3 className="font-editorial mt-1.5 text-[clamp(1.25rem,4.5vw,1.75rem)] font-bold text-[#214C38]">
                        {r.title}
                      </h3>
                      <p className="mt-2 sm:mt-2.5 text-sm leading-relaxed text-[#4C5F53]">
                        {r.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E6ECE4]">
                      <span className="text-xs text-[#647569]">{r.meta}</span>
                      <button
                        type="button"
                        onClick={() => openRoot(r.key)}
                        onFocus={() => setActiveRoot(r.key)}
                        onBlur={() => setActiveRoot(null)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer"
                        style={{
                          backgroundColor: isHot ? r.color : '#EAF3E8',
                          color: isHot ? '#FFFFFF' : '#214C38',
                        }}
                      >
                        <span>{r.ctaLabel}</span>
                        <ArrowUpRight size={15} />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {/* Central Deep Taproot — Works & Audio Library */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={() => setActiveRoot('works')}
            onMouseLeave={() => setActiveRoot(null)}
            className="relative z-20 mx-auto mt-8 max-w-3xl"
          >
            <button
              type="button"
              onClick={() => openRoot('works')}
              onFocus={() => setActiveRoot('works')}
              onBlur={() => setActiveRoot(null)}
              className="paper-card w-full group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl p-4 sm:p-6 text-left transition-all duration-300 hover:border-[#347653]"
            >
              <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                <span className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCECE0] border border-[#BBD4BF] text-[#214C38]">
                  <BookOpen size={22} />
                </span>
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#347653]">
                    <Sparkles size={12} />
                    ცენტრალური მთავარი ფესვი
                  </p>
                  <h3 className="font-editorial mt-0.5 text-[clamp(1.15rem,4.2vw,1.5rem)] font-bold text-[#214C38]">
                    სასწავლო მასალები და ნაწარმოებები
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-[#4F6256] leading-relaxed">
                    {worksCount} ნაწარმოები · {chaptersCount} თავი · {audioCount} აუდიოტექსტი — 9-კომპონენტიანი ანალიზი ერთ სივრცეში.
                  </p>
                </div>
              </div>
              <span className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#347653] px-5 py-3 text-xs sm:text-sm font-bold text-white whitespace-nowrap shrink-0 transition group-hover:bg-[#214C38]">
                ბიბლიოთეკის გახსნა
                <ArrowUpRight size={15} />
              </span>
            </button>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
