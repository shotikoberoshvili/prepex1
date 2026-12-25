import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, BookOpen, Sparkles } from 'lucide-react';
import type { AppRoute } from '../types/prepex';
import type { StudyItemType } from '../types/studyItems';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export type RootSectionKey = 'editing' | 'comprehension' | 'terminology' | 'exam' | 'works';

interface RootsOfKnowledgeTreeProps {
  worksCount: number;
  chaptersCount: number;
  audioCount: number;
  examsCount: number;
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

const ENGRAVED_LETTERS = [
  { char: 'ქ', x: 650, y: 120, size: 42, c: '#DCF2E1', d: 0.2 },
  { char: 'ა', x: 760, y: 195, size: 36, c: '#F8E6AD', d: 1.1 },
  { char: 'რ', x: 695, y: 295, size: 46, c: '#A8DFBE', d: 0.6 },
  { char: 'თ', x: 780, y: 385, size: 38, c: '#DCF2E1', d: 2.0 },
  { char: 'უ', x: 660, y: 470, size: 44, c: '#BFE4CA', d: 1.5 },
  { char: 'ლ', x: 748, y: 560, size: 40, c: '#F8E6AD', d: 0.9 },
  { char: 'ი', x: 678, y: 655, size: 44, c: '#DCF2E1', d: 2.5 },
  { char: 'ც', x: 765, y: 745, size: 38, c: '#A8DFBE', d: 0.4 },
  { char: 'ო', x: 698, y: 835, size: 42, c: '#DCF2E1', d: 1.8 },
  { char: 'დ', x: 642, y: 925, size: 38, c: '#F8E6AD', d: 2.9 },
  { char: 'ნ', x: 758, y: 1005, size: 44, c: '#BFE4CA', d: 1.2 },
  { char: 'ა', x: 710, y: 1095, size: 40, c: '#DCF2E1', d: 0.7 },
];

const GREEN_SAP_PARTICLES = [
  { x: '45%', top: '8%', c: '#75B891', s: 7, d: 0 },
  { x: '52%', top: '14%', c: '#E8C27A', s: 6, d: 1.2 },
  { x: '48%', top: '26%', c: '#4E9970', s: 7, d: 2.1 },
  { x: '54%', top: '34%', c: '#75B891', s: 6, d: 0.7 },
  { x: '46%', top: '48%', c: '#A8DFBE', s: 6, d: 1.9 },
  { x: '51%', top: '58%', c: '#347653', s: 7, d: 2.8 },
  { x: '47%', top: '69%', c: '#E8C27A', s: 5, d: 0.4 },
  { x: '53%', top: '79%', c: '#75B891', s: 6, d: 1.5 },
  { x: '49%', top: '88%', c: '#4E9970', s: 6, d: 2.3 },
];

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
          <text x="53" y="92" textAnchor="middle" fill="#214C38" fontSize="13" fontWeight="700">მეტაფორა</text>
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
          <text x="56" y="96" textAnchor="middle" fill="#214C38" fontSize="13.5" fontWeight="700">შედარება</text>
          <rect x="24" y="106" width="64" height="4.5" rx="2.2" fill="#347653" opacity="0.65" />
        </g>

        <g transform="translate(268 62) rotate(10)" className="animate-prepex-float">
          <rect width="106" height="122" rx="14" fill="#EAF4E9" stroke="#347653" strokeWidth="2.2" />
          <path d="M53 26C72 34 74 56 53 72C32 56 34 34 53 26Z" fill="#75B891" />
          <circle cx="46" cy="48" r="2.2" fill="#213328" />
          <circle cx="60" cy="48" r="2.2" fill="#213328" />
          <path d="M48 56C51 59 55 59 58 56" stroke="#213328" strokeWidth="1.8" strokeLinecap="round" />
          <text x="53" y="94" textAnchor="middle" fill="#214C38" fontSize="12" fontWeight="700">გაპიროვნება</text>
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

      <g transform="translate(236 42)">
        <rect width="88" height="34" rx="14" fill="#FFFDF7" stroke="#347653" strokeWidth="2" />
        <text x="44" y="21" textAnchor="middle" fill="#214C38" fontSize="12" fontWeight="700">წარმატება!</text>
        <path d="M68 34L78 44L78 32Z" fill="#FFFDF7" />
      </g>
    </svg>
  );
}

export function RootsOfKnowledgeTree({
  worksCount,
  chaptersCount,
  audioCount,
  examsCount,
  onNavigate,
}: RootsOfKnowledgeTreeProps) {
  const [activeRoot, setActiveRoot] = useState<RootSectionKey | null>(null);
  const journeyRef = useRef<HTMLDivElement>(null);
  const trunkSectionRef = useRef<HTMLElement>(null);
  const canopyRef = useRef<HTMLDivElement>(null);
  const bookLeftRef = useRef<HTMLDivElement>(null);
  const bookRightRef = useRef<HTMLDivElement>(null);
  const trunkGlowRef = useRef<HTMLDivElement>(null);
  const trunkSvgRef = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const trunkSection = trunkSectionRef.current;
    if (!trunkSection) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(trunkSection);
      const sapLines = q('.scroll-sap-line');
      const sapDrops = q('.scroll-sap-drop');
      const engravedLetters = q('.scroll-engrave-letter');

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: trunkSection,
          start: 'top 92%',
          end: 'bottom 25%',
          scrub: true, // exact reversible frame-by-frame scroll control
        },
      });

      // Canopy smoothly recedes upward as camera descends into the trunk
      if (canopyRef.current) {
        tl.fromTo(canopyRef.current, { y: 0 }, { y: -165, duration: 1 }, 0);
      }

      // Subtle descending camera push-in along the enormous trunk
      if (trunkSvgRef.current) {
        tl.fromTo(
          trunkSvgRef.current,
          { scale: 1, y: -18 },
          { scale: 1.07, y: 24, duration: 1 },
          0
        );
      }

      // Glow expands gently as we move deeper toward the roots
      if (trunkGlowRef.current) {
        tl.fromTo(
          trunkGlowRef.current,
          { scale: 0.9, opacity: 0.7 },
          { scale: 1.15, opacity: 1, duration: 1 },
          0
        );
      }

      // Floating book & quill parallax
      if (bookLeftRef.current) {
        tl.fromTo(bookLeftRef.current, { y: 70, rotate: -6 }, { y: -110, rotate: 4, duration: 1 }, 0);
      }
      if (bookRightRef.current) {
        tl.fromTo(bookRightRef.current, { y: -45, rotate: 8 }, { y: 120, rotate: -5, duration: 1 }, 0);
      }

      // Green sap streams flow down the bark strictly tied to scroll progress
      sapLines.forEach((line, idx) => {
        tl.fromTo(
          line,
          { attr: { 'stroke-dashoffset': 110 + idx * 14 } },
          { attr: { 'stroke-dashoffset': -85 - idx * 12 }, duration: 1 },
          0
        );
      });

      // Sap particles descend along trunk purely on scroll
      sapDrops.forEach((drop, idx) => {
        tl.fromTo(
          drop,
          { y: -30, opacity: 0.25 },
          { y: 140 + (idx % 3) * 35, opacity: 1, duration: 1 },
          0
        );
      });

      // Engraved Georgian letters progressively light up as the camera passes each one
      engravedLetters.forEach((letter, idx) => {
        const startAt = Math.min(0.75, idx * 0.055);
        tl.fromTo(
          letter,
          { opacity: 0.24 },
          { opacity: 1, duration: 0.24 },
          startAt
        );
      });
    }, trunkSection);

    return () => ctx.revert();
  }, []);

  const roots: RootMeta[] = [
    {
      key: 'editing',
      numberLabel: 'ფესვი I',
      title: 'რედაქტირება',
      subtitle: 'ენობრივი სიზუსტე',
      description:
        'ხელნაწერები, ქართული ასოები, ორთოგრაფიისა და პუნქტუაციის პრაქტიკული ანალიზი მყისიერი განმარტებებით.',
      meta: 'ხელნაწერები · შეცდომების ანალიზი',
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
      meta: 'ღია წიგნები · არგუმენტირებული ტესტები',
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
      meta: `${examsCount} ტესტი · რეალური ტაიმერი`,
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

  function scrollToElement(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <div ref={journeyRef} className="relative w-full overflow-x-clip">
      {/* ACT A: CONTINUOUS SCROLL-SCRUBBED DESCENT DOWN THE SUNLIT TREE TRUNK */}
      <section
        ref={trunkSectionRef}
        id="tree-trunk"
        aria-label="ცოდნის ხის ტანი — დაშვება ფესვებისკენ"
        className="relative w-full overflow-hidden notebook-bg"
      >
        <div
          ref={trunkGlowRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[34%] h-[40rem] w-[40rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(117,184,145,0.22)_0%,rgba(232,194,122,0.12)_50%,transparent_72%)] blur-2xl will-change-transform"
        />

        {/* Upper canopy branches gradually receding above on scroll */}
        <div
          ref={canopyRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 will-change-transform"
        >
          <svg viewBox="0 0 1440 280" preserveAspectRatio="xMidYMin slice" className="w-full h-40 sm:h-60" fill="none">
            <path d="M-20 40 C240 120, 480 145, 650 180" stroke="#6E4F38" strokeWidth="34" strokeLinecap="round" />
            <path d="M1460 32 C1200 110, 960 145, 790 180" stroke="#6E4F38" strokeWidth="34" strokeLinecap="round" />
            <ellipse cx="180" cy="40" rx="230" ry="105" fill="#75B891" opacity="0.88" />
            <ellipse cx="440" cy="18" rx="200" ry="92" fill="#A8DFBE" opacity="0.82" />
            <ellipse cx="1010" cy="22" rx="210" ry="96" fill="#5CA47B" opacity="0.86" />
            <ellipse cx="1270" cy="48" rx="230" ry="108" fill="#347653" opacity="0.82" />
          </svg>
        </div>

        {/* Scroll-driven Floating Books & Literary Symbols */}
        <div
          ref={bookLeftRef}
          aria-hidden="true"
          className="pointer-events-none hidden md:flex absolute left-[6%] lg:left-[12%] top-[24%] z-20 flex-col items-center gap-6 will-change-transform"
        >
          <svg viewBox="0 0 96 68" className="w-24 lg:w-28 drop-shadow-[0_12px_24px_rgba(33,76,56,0.16)]">
            <path d="M48 16C36 8 20 8 6 14V54C20 48 36 48 48 56V16Z" fill="#FFFDF7" stroke="#347653" strokeWidth="2.4" />
            <path d="M48 16C60 8 76 8 90 14V54C76 48 60 48 48 56V16Z" fill="#DCECE0" stroke="#347653" strokeWidth="2.4" />
            <path d="M48 16V56" stroke="#214C38" strokeWidth="2.4" />
          </svg>
          <span className="font-editorial text-5xl font-bold text-[#347653]/40">„“</span>
        </div>

        <div
          ref={bookRightRef}
          aria-hidden="true"
          className="pointer-events-none hidden md:flex absolute right-[6%] lg:right-[12%] top-[34%] z-20 flex-col items-center gap-6 will-change-transform"
        >
          <svg viewBox="0 0 80 80" className="w-20 lg:w-24 drop-shadow-[0_12px_24px_rgba(33,76,56,0.16)]">
            <path d="M16 68 L48 14 C62 12 68 20 62 34 L34 62 Z" fill="#E8C27A" stroke="#214C38" strokeWidth="2.2" />
            <path d="M16 68 L48 26" stroke="#214C38" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="font-editorial text-5xl font-bold text-[#C98A2E]/45">§</span>
        </div>

        {/* Glowing green sap particles descending along the trunk strictly on scroll */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-20" aria-hidden="true">
          {GREEN_SAP_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="scroll-sap-drop absolute rounded-full will-change-transform"
              style={{
                left: p.x,
                top: p.top,
                width: `${p.s}px`,
                height: `${p.s}px`,
                backgroundColor: p.c,
                boxShadow: `0 0 12px 3px ${p.c}`,
              }}
            />
          ))}
        </div>

        {/* Clean Cream Storybook Narrative Cards beside the Trunk */}
        <div className="pointer-events-none relative z-30 mx-auto max-w-6xl px-6 pt-32 sm:pt-44 pb-8 flex flex-col gap-28 sm:gap-40">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.45 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="paper-card max-w-sm rounded-3xl p-6"
          >
            <p className="text-xs font-bold tracking-[0.16em] text-[#347653] mb-2">
              ცოდნის ხე
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold leading-snug text-[#214C38]">
              ჩადი ტოტებიდან ფესვების სიღრმეში
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4F6256]">
              ხის ტანზე ამოტვიფრული ქართული ასოები და მანათობელი მწვანე ნაკადი ქვემოთ, სასწავლო სამყაროებისკენ მიგიძღვება.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.45 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="paper-card ml-auto max-w-sm rounded-3xl p-6 text-right"
          >
            <p className="text-xs font-bold tracking-[0.16em] text-[#C98A2E] mb-2">
              მიწისქვეშა მოგზაურობა
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl font-bold leading-snug text-[#214C38]">
              ყოველი ფესვი სწავლის ცალკე გზაა
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4F6256]">
              ნიადაგის ქვეშ გადაგეშლება ოთხი მთავარი ფესვი: რედაქტირება, გააზრება, ტერმინოლოგია და გამოცდის სიმულაცია.
            </p>
            <button
              type="button"
              onClick={() => scrollToElement('knowledge-roots')}
              className="pointer-events-auto mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#347653] hover:text-[#214C38] transition"
            >
              <span>ფესვებთან გადასვლა</span>
              <ArrowDown size={13} />
            </button>
          </motion.div>
        </div>

        {/* Enormous Warm-Brown Illustrated Trunk SVG (scroll-scrubbed camera descent) */}
        <svg
          ref={trunkSvgRef}
          viewBox="0 0 1440 1240"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 z-10 h-full w-full will-change-transform"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="warmTrunkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5E422E" />
              <stop offset="30%" stopColor="#846045" />
              <stop offset="58%" stopColor="#9A7254" />
              <stop offset="82%" stopColor="#77553D" />
              <stop offset="100%" stopColor="#543B29" />
            </linearGradient>
            <linearGradient id="greenSap" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#DCF2E1" />
              <stop offset="55%" stopColor="#75B891" />
              <stop offset="100%" stopColor="#F8E6AD" />
            </linearGradient>
          </defs>

          <path
            d="M555 0 C575 240, 588 520, 565 820 C545 1010, 495 1130, 420 1240 H1020 C945 1130, 895 1010, 875 820 C852 520, 865 240, 885 0 Z"
            fill="url(#warmTrunkGrad)"
          />

          <path d="M620 0 C635 280, 610 610, 585 960 C575 1060, 540 1150, 490 1240" stroke="#5A3F2B" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          <path d="M720 0 C705 290, 740 590, 718 930 C710 1050, 705 1140, 695 1240" stroke="#684A34" strokeWidth="5.5" strokeLinecap="round" opacity="0.45" />
          <path d="M812 0 C795 310, 822 610, 845 960 C855 1060, 892 1150, 945 1240" stroke="#D2E8D5" strokeWidth="4.5" strokeLinecap="round" opacity="0.35" />

          {/* Glowing green sap conduits driven strictly by scroll position */}
          <path
            d="M645 0 C665 250, 622 480, 650 760 C668 940, 635 1100, 605 1240"
            stroke="url(#greenSap)"
            strokeWidth="4.5"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="24 76"
            strokeDashoffset="110"
            className="scroll-sap-line"
          />
          <path
            d="M726 0 C708 220, 756 460, 732 760 C718 940, 730 1100, 725 1240"
            stroke="#A8DFBE"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="20 80"
            strokeDashoffset="124"
            className="scroll-sap-line"
          />
          <path
            d="M800 0 C782 260, 818 520, 795 790 C780 960, 812 1110, 838 1240"
            stroke="#F8E6AD"
            strokeWidth="3.2"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="22 78"
            strokeDashoffset="138"
            className="scroll-sap-line"
          />

          {/* Engraved Georgian Letters illuminating progressively on scroll */}
          {ENGRAVED_LETTERS.map((gl, idx) => (
            <text
              key={`${gl.char}-${idx}`}
              x={gl.x}
              y={gl.y}
              fill={gl.c}
              fontSize={gl.size}
              fontWeight="700"
              className="font-editorial scroll-engrave-letter"
              style={{ opacity: 0.24 }}
            >
              {gl.char}
            </text>
          ))}
        </svg>

        {/* Warm Grassy Soil Cross-Section Horizon */}
        <div className="relative z-30 w-full pt-28 sm:pt-36">
          <svg
            viewBox="0 0 1440 220"
            preserveAspectRatio="none"
            className="block w-full h-36 sm:h-52"
            fill="none"
            aria-hidden="true"
          >
            {/* Sunny grassy meadow ridge */}
            <path d="M0 95 C260 40, 480 65, 720 62 C960 58, 1200 38, 1440 92 V220 H0 Z" fill="#6AA87F" />
            {/* Warm cream-tan soil stratum */}
            <path d="M0 120 C240 82, 510 104, 720 98 C960 92, 1210 78, 1440 118 V220 H0 Z" fill="#D9CBB0" />
            {/* Soft earthy beige stratum */}
            <path d="M0 156 C280 128, 520 150, 720 144 C980 136, 1210 128, 1440 154 V220 H0 Z" fill="#E8E1CF" />
            {/* Opening into soft sage-cream root sanctuary */}
            <path d="M0 190 C310 168, 540 186, 720 182 C970 176, 1220 168, 1440 192 V220 H0 Z" fill="#EEF4EB" />

            {/* Botanical pebbles & wildflowers along surface */}
            <circle cx="215" cy="148" r="7" fill="#C2B194" />
            <circle cx="345" cy="162" r="5" fill="#B5A486" />
            <circle cx="1105" cy="150" r="8" fill="#C2B194" />
            <g transform="translate(132 48)">
              <rect x="8" y="14" width="6" height="16" rx="2" fill="#347653" />
              <circle cx="11" cy="10" r="9" fill="#FFFDF7" stroke="#347653" strokeWidth="1.6" />
              <circle cx="11" cy="10" r="3.5" fill="#E8C27A" />
            </g>
            <g transform="translate(1284 44)">
              <rect x="9" y="14" width="6" height="18" rx="2" fill="#347653" />
              <circle cx="12" cy="10" r="8" fill="#F9E7A8" stroke="#C98A2E" strokeWidth="1.4" />
            </g>

            {/* Continuing trunk core passing right through the soil */}
            <path d="M510 0 C535 80, 560 160, 580 220 H860 C880 160, 905 80, 930 0 Z" fill="#7D5A41" />
            <path d="M605 0 C618 90, 622 160, 620 220" stroke="#75B891" strokeWidth="4.5" opacity="0.82" />
            <path d="M720 0 C720 80, 722 150, 720 220" stroke="#DCF2E1" strokeWidth="4.5" opacity="0.85" />
            <path d="M830 0 C816 80, 818 160, 820 220" stroke="#F8E6AD" strokeWidth="4" opacity="0.85" />
          </svg>
        </div>
      </section>

      {/* ACT B: WARM CREAM & GREEN UNDERGROUND ROOT SANCTUARY */}
      <section
        id="knowledge-roots"
        aria-label="ცოდნის ფესვები — ინტერაქტიული ნავიგაცია"
        className="relative w-full bg-[linear-gradient(180deg,#EEF4EB_0%,#F6F4E9_55%,#FAF8F1_100%)] pb-20 sm:pb-28 px-4 sm:px-6 overflow-hidden"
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
          <div className="relative z-20 mx-auto max-w-2xl text-center pt-4 pb-2">
            <p className="text-xs font-bold tracking-[0.2em] text-[#347653]">
              ცოდნის ფესვები
            </p>
            <h2
              className="font-editorial mt-2 text-3xl sm:text-5xl font-bold text-[#214C38]"
              style={{ textWrap: 'balance' }}
            >
              აირჩიე შენი{' '}
              <span className="text-[#347653]">ფესვი</span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#4D6155] leading-relaxed">
              გადაატარე კურსორი ან დააწკაპე ნებისმიერ ფესვზე, რომ გაანათო გზა და შეხვიდე შესაბამის სასწავლო სამყაროში.
            </p>
          </div>

          {/* Interactive Branching Green SVG Root Network */}
          <div className="relative mx-auto -mt-2 hidden lg:block max-w-6xl">
            <svg
              viewBox="0 0 1440 295"
              className="w-full h-auto overflow-visible"
              fill="none"
              aria-label="ინტერაქტიული ფესვების რუკა"
            >
              <path d="M580 0 C610 50, 665 80, 720 96 C775 80, 830 50, 860 0 Z" fill="#7D5A41" />

              {/* Central deep taproot */}
              <path d="M720 40 C720 120, 720 195, 720 288" stroke="#75553E" strokeWidth="20" strokeLinecap="round" />
              <path
                d="M720 40 C720 120, 720 195, 720 288"
                stroke="#75B891"
                strokeWidth={activeRoot === 'works' ? 8 : 3.5}
                strokeOpacity={activeRoot === 'works' ? 1 : 0.65}
                strokeLinecap="round"
                className="transition-all duration-300"
              />
              <path
                d="M720 40 C720 120, 720 195, 720 288"
                stroke="#FFFDF7"
                strokeWidth="3.5"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray="16 84"
                className={activeRoot === 'works' ? 'animate-sap-flow-fast' : 'animate-sap-flow'}
              />

              {roots.map((r) => {
                const isHot = activeRoot === r.key;
                return (
                  <g
                    key={r.key}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveRoot(r.key)}
                    onMouseLeave={() => setActiveRoot(null)}
                    onClick={() => openRoot(r.key)}
                  >
                    <path d={r.svgPath} stroke="transparent" strokeWidth="48" strokeLinecap="round" />
                    <path
                      d={r.svgPath}
                      stroke="#785841"
                      strokeWidth={isHot ? 32 : 25}
                      strokeLinecap="round"
                      className="transition-all duration-300"
                    />
                    <path
                      d={r.svgPath}
                      stroke={r.color}
                      strokeWidth={isHot ? 9 : 4.5}
                      strokeOpacity={isHot ? 1 : 0.72}
                      strokeLinecap="round"
                      className="transition-all duration-300"
                    />
                    <path
                      d={r.svgPath}
                      stroke="#FFFDF7"
                      strokeWidth={isHot ? 4 : 2.5}
                      strokeOpacity={isHot ? 0.95 : 0.65}
                      strokeLinecap="round"
                      pathLength="100"
                      strokeDasharray="16 84"
                      className={isHot ? 'animate-sap-flow-fast' : 'animate-sap-flow'}
                    />
                    <circle
                      cx={r.key === 'editing' ? 112 : r.key === 'comprehension' ? 425 : r.key === 'terminology' ? 1015 : 1328}
                      cy="278"
                      r={isHot ? 15 : 10}
                      fill={r.color}
                      className="transition-all duration-300"
                    />
                    <circle
                      cx={r.key === 'editing' ? 112 : r.key === 'comprehension' ? 425 : r.key === 'terminology' ? 1015 : 1328}
                      cy="278"
                      r={isHot ? 6.5 : 4}
                      fill="#FFFDF7"
                    />
                  </g>
                );
              })}
            </svg>

            {roots.map((r) => {
              const isHot = activeRoot === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onMouseEnter={() => setActiveRoot(r.key)}
                  onMouseLeave={() => setActiveRoot(null)}
                  onFocus={() => setActiveRoot(r.key)}
                  onBlur={() => setActiveRoot(null)}
                  onClick={() => openRoot(r.key)}
                  style={{
                    left: r.labelPos.x,
                    top: r.labelPos.y,
                    borderColor: isHot ? r.color : '#CFDDC9',
                    boxShadow: isHot ? `0 12px 26px ${r.glow}` : '0 8px 18px rgba(33,76,56,0.1)',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-[#FFFDF7]/95 px-3.5 py-2 backdrop-blur-sm transition-all duration-300 hover:scale-105 text-left"
                >
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: r.color }}
                    />
                    <span className="text-xs font-bold text-[#214C38]">{r.title}</span>
                  </div>
                </button>
              );
            })}
          </div>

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

                  <div className="flex flex-1 flex-col justify-between p-6 sm:p-7 gap-5">
                    <div>
                      <p className="text-xs font-bold tracking-[0.14em]" style={{ color: r.color }}>
                        {r.subtitle}
                      </p>
                      <h3 className="font-editorial mt-1.5 text-2xl sm:text-[1.75rem] font-bold text-[#214C38]">
                        {r.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#4C5F53]">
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
                        className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer"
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
              className="paper-card w-full group flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl p-6 text-left transition-all duration-300 hover:border-[#347653]"
            >
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCECE0] border border-[#BBD4BF] text-[#214C38]">
                  <BookOpen size={22} />
                </span>
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#347653]">
                    <Sparkles size={12} />
                    ცენტრალური მთავარი ფესვი
                  </p>
                  <h3 className="font-editorial mt-0.5 text-xl sm:text-2xl font-bold text-[#214C38]">
                    სასწავლო მასალები და ნაწარმოებები
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-[#4F6256]">
                    {worksCount} ნაწარმოები · {chaptersCount} თავი · {audioCount} აუდიოტექსტი — 9-კომპონენტიანი ანალიზი ერთ სივრცეში.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#347653] px-5 py-3 text-xs sm:text-sm font-bold text-white whitespace-nowrap shrink-0 transition group-hover:bg-[#214C38]">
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
