import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CalendarClock } from 'lucide-react';
import type { PipoMood } from './BrandAssets';
import { formatGeorgianDate } from '../lib/api';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

function useIsMobile(maxWidth = 639): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= maxWidth : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [maxWidth]);

  return isMobile;
}

/* ========================================================================= */
/* 1. SOFT BOTANICAL SPARKLES & POLLEN LAYER (light green & cream aesthetic) */
/* ========================================================================= */

const MOTES = [
  { x: 6, y: 12, r: 2.2, d: 0 },
  { x: 14, y: 34, r: 1.8, d: 0.9 },
  { x: 19, y: 8, r: 2.4, d: 1.6 },
  { x: 26, y: 24, r: 1.7, d: 0.4 },
  { x: 33, y: 42, r: 2.0, d: 2.1 },
  { x: 42, y: 14, r: 1.8, d: 1.1 },
  { x: 49, y: 28, r: 2.1, d: 2.6 },
  { x: 56, y: 9, r: 1.6, d: 0.7 },
  { x: 63, y: 36, r: 2.3, d: 1.9 },
  { x: 71, y: 15, r: 1.9, d: 0.2 },
  { x: 78, y: 44, r: 1.6, d: 2.4 },
  { x: 84, y: 19, r: 2.4, d: 1.3 },
  { x: 91, y: 31, r: 1.8, d: 0.5 },
  { x: 96, y: 11, r: 2.0, d: 2.9 },
];

const SPARKLES = [
  { x: 8, y: 22, s: 14, color: '#75B891', d: 0.2 },
  { x: 29, y: 12, s: 16, color: '#E8C27A', d: 1.5 },
  { x: 60, y: 19, s: 12, color: '#347653', d: 0.8 },
  { x: 76, y: 29, s: 16, color: '#75B891', d: 2.1 },
  { x: 89, y: 54, s: 14, color: '#E8C27A', d: 1.1 },
  { x: 16, y: 52, s: 13, color: '#4E9970', d: 2.6 },
];

export function StarFieldLayer({
  className = '',
  dense = false,
  light = true,
}: {
  className?: string;
  dense?: boolean;
  light?: boolean;
}) {
  const dotColor = light ? '#75B891' : '#F7F5EC';
  const altDotColor = light ? '#E8C27A' : '#A8DFBE';

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      aria-hidden="true"
    >
      {MOTES.map((st, idx) => (
        <span
          key={`s-${idx}`}
          className="animate-prepex-twinkle absolute rounded-full"
          style={{
            left: `${st.x}%`,
            top: `${st.y}%`,
            width: `${st.r * 2.2}px`,
            height: `${st.r * 2.2}px`,
            backgroundColor: dotColor,
            animationDelay: `${st.d}s`,
            opacity: light ? 0.34 : 0.65,
          }}
        />
      ))}

      {dense &&
        MOTES.map((st, idx) => (
          <span
            key={`s2-${idx}`}
            className="animate-prepex-twinkle absolute rounded-full"
            style={{
              left: `${(st.x + 17) % 98}%`,
              top: `${(st.y + 43) % 95}%`,
              width: `${st.r * 1.9}px`,
              height: `${st.r * 1.9}px`,
              backgroundColor: altDotColor,
              animationDelay: `${st.d + 1.2}s`,
              opacity: light ? 0.38 : 0.45,
            }}
          />
        ))}

      {SPARKLES.map((sp, idx) => (
        <svg
          key={`sp-${idx}`}
          viewBox="0 0 24 24"
          className="animate-prepex-twinkle absolute opacity-65"
          style={{
            left: `${sp.x}%`,
            top: `${sp.y}%`,
            width: `${sp.s}px`,
            height: `${sp.s}px`,
            animationDelay: `${sp.d}s`,
          }}
        >
          <path
            d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z"
            fill={light ? sp.color : '#F7F5EC'}
          />
        </svg>
      ))}
    </div>
  );
}

/* ========================================================================= */
/* 2. SUNLIT CROWN PIPO HERO STAGE (exact Pipo mascot identity preserved!)   */
/* ========================================================================= */

export function PipoCosmosHeroStage({
  mood = 'idle',
  onTapPipo,
}: {
  mood?: PipoMood;
  onTapPipo?: () => void;
}) {
  return (
    <div className="relative mx-auto w-full max-w-[980px] aspect-[16/7.2] min-h-[200px] sm:min-h-[300px] flex items-center justify-center select-none overflow-hidden sm:overflow-visible">
      <svg
        viewBox="0 0 980 420"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sunlitHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#A8DFBE" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#DCECE0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FAF8F1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sagePlanetGrad" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#BCE4C6" />
            <stop offset="55%" stopColor="#4E9970" />
            <stop offset="100%" stopColor="#265C40" />
          </radialGradient>
          <linearGradient id="creamTrail" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#E8C27A" stopOpacity="0" />
            <stop offset="55%" stopColor="#75B891" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#347653" stopOpacity="0.6" />
          </linearGradient>
        </defs>

        <ellipse cx="490" cy="215" rx="330" ry="155" fill="url(#sunlitHalo)" />

        <ellipse
          cx="490"
          cy="215"
          rx="360"
          ry="118"
          transform="rotate(-9 490 215)"
          stroke="#347653"
          strokeOpacity="0.18"
          strokeWidth="1.5"
          strokeDasharray="6 8"
        />
        <ellipse
          cx="490"
          cy="215"
          rx="275"
          ry="92"
          transform="rotate(7 490 215)"
          stroke="#C98A2E"
          strokeOpacity="0.24"
          strokeWidth="1.4"
        />

        {/* LEFT: Cream Paper Plane */}
        <g className="animate-prepex-float" transform="translate(115 92) rotate(-14)">
          <path
            d="M0 32L66 8L46 60L33 38L0 32Z"
            fill="#FFFDF7"
            stroke="#214C38"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M66 8L33 38" stroke="#347653" strokeWidth="2.2" />
          <path d="M33 38L41 56L46 43" fill="#DCECE0" stroke="#214C38" strokeWidth="1.8" />
          <path d="M-40 50C-22 44 -10 40 2 35" stroke="#C98A2E" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 6" />
        </g>

        {/* RIGHT: Ringed Literary Globe in Sage & Gold */}
        <g className="animate-prepex-float-alt" transform="translate(795 142)">
          <ellipse
            cx="0"
            cy="0"
            rx="84"
            ry="20"
            transform="rotate(-16)"
            stroke="#75B891"
            strokeWidth="5"
            strokeOpacity="0.7"
          />
          <circle cx="0" cy="0" r="38" fill="url(#sagePlanetGrad)" stroke="#214C38" strokeWidth="2.5" />
          <path d="M-80 22C-40 14 40 -8 80 -22" stroke="#E8C27A" strokeWidth="4.5" strokeLinecap="round" />
          <text x="-6" y="8" fill="#FFFDF7" fontFamily="Noto Serif Georgian, Georgia, serif" fontSize="26" fontWeight="700">
            ქ
          </text>
        </g>

        {/* Floating Open Book */}
        <g className="animate-prepex-drift" transform="translate(158 265) rotate(-12)">
          <path d="M44 16C34 9 18 9 4 14V52C18 47 34 47 44 54V16Z" fill="#FFFDF7" stroke="#347653" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M44 16C54 9 70 9 84 14V52C70 47 54 47 44 54V16Z" fill="#DCECE0" stroke="#347653" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M13 24H34M13 32H31M13 40H26" stroke="#347653" strokeWidth="2" strokeLinecap="round" />
          <path d="M54 24H75M54 32H72M54 40H67" stroke="#347653" strokeWidth="2" strokeLinecap="round" />
          <path d="M44 16V54" stroke="#214C38" strokeWidth="2.4" />
        </g>

        {/* Floating Ruled Notebook & Golden Pen */}
        <g className="animate-prepex-drift-rev" transform="translate(755 268) rotate(11)">
          <rect x="0" y="0" width="48" height="60" rx="7" fill="#FFFDF7" stroke="#347653" strokeWidth="2.4" />
          <rect x="0" y="0" width="11" height="60" rx="3" fill="#347653" />
          <path d="M18 17H40M18 27H38M18 37H33M18 47H28" stroke="#75B891" strokeWidth="2.2" strokeLinecap="round" />
          <g transform="translate(56 2) rotate(14)">
            <rect x="0" y="0" width="9" height="46" rx="4" fill="#E8C27A" stroke="#214C38" strokeWidth="2" />
            <path d="M0 44L4.5 56L9 44Z" fill="#FFFDF7" stroke="#214C38" strokeWidth="1.8" />
          </g>
        </g>

        {/* Floating Georgian alphabet glyphs */}
        <text x="275" y="102" fill="#347653" fillOpacity="0.52" fontFamily="Noto Serif Georgian, Georgia, serif" fontSize="34" fontWeight="700" className="animate-prepex-letter">ა</text>
        <text x="688" y="88" fill="#C98A2E" fillOpacity="0.56" fontFamily="Noto Serif Georgian, Georgia, serif" fontSize="30" fontWeight="700" className="animate-prepex-letter" style={{ animationDelay: '1.2s' }}>გ</text>
        <text x="292" y="346" fill="#4E9970" fillOpacity="0.46" fontFamily="Noto Serif Georgian, Georgia, serif" fontSize="28" fontWeight="700" className="animate-prepex-letter" style={{ animationDelay: '2.1s' }}>წ</text>
        <text x="660" y="330" fill="#347653" fillOpacity="0.5" fontFamily="Noto Serif Georgian, Georgia, serif" fontSize="32" fontWeight="700" className="animate-prepex-letter" style={{ animationDelay: '0.8s' }}>მ</text>

        <path d="M270 250C335 236 392 226 438 222" stroke="url(#creamTrail)" strokeWidth="10" strokeLinecap="round" />
      </svg>

      {/* CENTERPIECE: Exact Original PIPO Mascot soaring dynamically */}
      <button
        type="button"
        onClick={onTapPipo}
        aria-label="PIPO — დააწკაპე რეაქციისთვის"
        className={`relative z-10 inline-flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#347653] transition-transform duration-300 hover:scale-105 ${
          mood === 'happy' ? 'animate-pipo-hop' : 'animate-prepex-pipo-soar'
        }`}
      >
        <svg
          width="248"
          height="248"
          viewBox="0 0 140 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-[min(46vw,180px)] h-[min(46vw,180px)] sm:w-[225px] sm:h-[225px] md:w-[252px] md:h-[252px] drop-shadow-[0_24px_38px_rgba(33,76,56,0.28)]"
        >
          <path d="M42 86C24 88 12 97 4 111C18 109 30 105 46 99Z" fill="#E8C27A" fillOpacity="0.92" className="animate-prepex-flag" />
          <path d="M44 92C27 97 18 107 12 119C26 115 37 110 50 103Z" fill="#C98A2E" fillOpacity="0.82" className="animate-prepex-flag" />
          <circle cx="72" cy="70" r="60" stroke="#347653" strokeWidth="1.8" strokeOpacity="0.3" strokeDasharray="5 7" />

          <circle cx="72" cy="70" r="52" fill="#46604B" />
          <circle cx="72" cy="70" r="46.8" fill="#506D56" stroke="#77947C" strokeWidth="1.5" strokeOpacity="0.58" />

          <g className={mood === 'wave' || mood === 'happy' ? 'animate-pipo-wing-left-wave' : 'animate-pipo-wing-left'}>
            <path d="M41 75C30 69 24 78 27 89C30 96 38 98 44 91Z" fill="#37513D" stroke="#2C3E30" strokeWidth="1.6" />
            <path d="M33 81C32 85 34 89 37 90" stroke="#77947C" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.6" />
          </g>
          <g className="animate-pipo-wing-right">
            <path d="M103 75C114 68 122 72 120 84C118 92 108 96 101 90Z" fill="#37513D" stroke="#2C3E30" strokeWidth="1.6" />
            <path d="M112 79C113 83 111 87 108 88" stroke="#77947C" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.6" />
            <path d="M116 74C122 61 131 53 136 47C134 57 128 66 119 76Z" fill="#FFFDF7" stroke="#214C38" strokeWidth="1.3" />
            <path d="M116 74L133 50" stroke="#E8C27A" strokeWidth="1.4" strokeLinecap="round" />
          </g>

          <ellipse cx="61" cy="105" rx="6" ry="3.2" fill="#C98A2E" />
          <ellipse cx="83" cy="105" rx="6" ry="3.2" fill="#C98A2E" />

          <path d="M47 52L54 36L64 46" fill="#2C3E30" />
          <path d="M97 52L90 36L80 46" fill="#2C3E30" />

          <ellipse cx="72" cy="75.5" rx="31" ry="29" fill="#F4F7F4" />
          <ellipse cx="72" cy="88" rx="18.5" ry="12.5" fill="#FFFFFF" fillOpacity="0.68" />

          <path d="M72 29L103 40.5L72 52L41 40.5L72 29Z" fill="#2C3E30" />
          <path d="M53 45V52C53 54.5 62 57 72 57C82 57 91 54.5 91 52V45" fill="#26372A" />

          <g className="animate-pipo-tassel">
            <path d="M99 41.5V56" stroke="#E8C27A" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="99" cy="57.5" r="3.4" fill="#E8C27A" />
          </g>

          <circle cx="59.5" cy="71.5" r="11.2" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
          <circle cx="84.5" cy="71.5" r="11.2" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
          <line x1="70.7" y1="71.5" x2="73.3" y2="71.5" stroke="#46604B" strokeWidth="3.5" />

          <ellipse cx="47" cy="81" rx="4.2" ry="2.2" fill="#E8B9A0" fillOpacity={mood === 'happy' || mood === 'wave' ? 0.65 : 0.35} />
          <ellipse cx="97" cy="81" rx="4.2" ry="2.2" fill="#E8B9A0" fillOpacity={mood === 'happy' || mood === 'wave' ? 0.65 : 0.35} />

          <g className="animate-pipo-blink">
            <circle cx="60.5" cy="71.5" r="4.6" fill="#1F2D22" />
            <circle cx="83.5" cy="71.5" r="4.6" fill="#1F2D22" />
            <circle cx="62.2" cy="69.8" r="1.4" fill="#FFFFFF" />
            <circle cx="85.2" cy="69.8" r="1.4" fill="#FFFFFF" />
          </g>

          <path d="M67 82L72 89.2L77 82L72 80L67 82Z" fill="#C98A2E" />
          <path
            d={mood === 'happy' ? 'M54 94C60 100 84 100 90 94' : 'M56 95C61 99 83 99 88 95'}
            stroke="#A5BAA8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

/* ========================================================================= */
/* 3. BOTANICAL OBSERVATORY PORTHOLE SCENE (live exam countdown!)            */
/* ========================================================================= */

interface ObservatoryPortholeSceneProps {
  hasExamDate: boolean;
  examTitle: string;
  examDate: string;
  cDays: number;
  cHours: number;
  cMins: number;
  cSecs: number;
  worksCount: number;
  chaptersCount: number;
  audioCount: number;
  onOpenExam: () => void;
}

export function ObservatoryPortholeScene({
  hasExamDate,
  examTitle,
  examDate,
  cDays,
  cHours,
  cMins,
  cSecs,
  worksCount,
  chaptersCount,
  audioCount,
  onOpenExam,
}: ObservatoryPortholeSceneProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const windowScale = useTransform(scrollYProgress, [0, 0.45, 1], [0.88, 1.0, 1.04]);
  const globeRotate = useTransform(scrollYProgress, [0, 1], [-18, 28]);
  const wallParallaxY = useTransform(scrollYProgress, [0, 1], [24, -24]);

  return (
    <section
      ref={sectionRef}
      className="relative w-full min-h-[76vh] sm:min-h-[84vh] overflow-hidden bg-gradient-to-b from-[#E5F0E3] via-[#DCECE0] to-[#EAF3E8] flex flex-col justify-between border-y border-[#CBDBC8]"
    >
      <motion.svg
        style={{ y: wallParallaxY }}
        viewBox="0 0 1440 760"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
        aria-hidden="true"
      >
        <rect x="0" y="0" width="1440" height="760" fill="#E6F1E4" />
        {/* Delicate vertical ruled notebook seams on wall */}
        <rect x="140" y="0" width="2" height="760" fill="#347653" fillOpacity="0.08" />
        <rect x="1300" y="0" width="2" height="760" fill="#347653" fillOpacity="0.08" />

        {/* Left bookshelf & warm sage pipes */}
        <g>
          <path d="M0 110H150C178 110 198 130 198 158V390" stroke="#75B891" strokeWidth="22" strokeLinecap="round" opacity="0.55" />
          <path d="M0 165H122C140 165 154 179 154 197V430" stroke="#347653" strokeWidth="14" strokeLinecap="round" opacity="0.35" />
          <rect x="155" y="210" width="150" height="16" rx="4" fill="#8C664A" />
          <rect x="172" y="156" width="22" height="54" rx="3" fill="#E8C27A" />
          <rect x="198" y="168" width="18" height="42" rx="3" fill="#FFFDF7" stroke="#347653" strokeWidth="1.5" />
          <rect x="220" y="148" width="24" height="62" rx="3" fill="#347653" />
          <rect x="249" y="172" width="38" height="38" rx="4" fill="#75B891" />
          {/* Wooden console showing PREPEX */}
          <path d="M0 535H340L390 760H0V535Z" fill="#CFE2D1" />
          <path d="M40 430L275 412L292 595L58 612Z" fill="#FFFDF7" stroke="#347653" strokeWidth="4" />
          <path d="M62 452L254 438L268 575L76 588Z" fill="#EEF6EC" />
          <text
            x="92"
            y="526"
            transform="rotate(-4 160 520)"
            fill="#214C38"
            fontFamily="Noto Serif Georgian, Georgia, serif"
            fontSize="40"
            fontWeight="700"
            letterSpacing="2"
          >
            PREPEX
          </text>
          <circle cx="105" cy="656" r="10" fill="#E8C27A" />
          <circle cx="142" cy="656" r="10" fill="#347653" />
          <circle cx="179" cy="656" r="10" fill="#75B891" />
        </g>

        {/* Right shelf & potted plant */}
        <g>
          <path d="M1085 370H1440V468H1085C1068 468 1054 454 1054 437V401C1054 384 1068 370 1085 370Z" fill="#CFE2D1" />
          <rect x="1085" y="370" width="355" height="14" fill="#347653" opacity="0.6" />
          <g transform="translate(1205 245)">
            <path d="M18 82H82L74 128H26L18 82Z" fill="#C98A2E" />
            <rect x="13" y="74" width="74" height="12" rx="4" fill="#E8C27A" />
            <rect x="38" y="16" width="24" height="60" rx="12" fill="#4E9970" stroke="#214C38" strokeWidth="2.4" />
            <path d="M38 48H24C19 48 16 44 16 39V28C16 23 20 20 24 20C28 20 31 23 31 28V36H38" fill="#4E9970" stroke="#214C38" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M62 56H76C81 56 84 52 84 47V34C84 29 80 26 76 26C72 26 69 29 69 34V43H62" fill="#4E9970" stroke="#214C38" strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx="50" cy="14" r="6" fill="#E8C27A" />
          </g>
          <path d="M1115 468C1110 560 1165 650 1150 760" stroke="#75B891" strokeWidth="14" strokeLinecap="round" opacity="0.5" />
          <path d="M1165 468C1170 570 1240 655 1225 760" stroke="#347653" strokeOpacity="0.25" strokeWidth="10" strokeLinecap="round" />
          <path d="M1225 468C1245 555 1300 630 1320 760" stroke="#E8C27A" strokeOpacity="0.55" strokeWidth="8" strokeLinecap="round" />
        </g>

        <rect x="0" y="705" width="1440" height="55" fill="#CFE2D1" />
      </motion.svg>

      <div className="relative z-10 h-8 sm:h-10" />

      {/* Center Circular Window Framing Knowledge Globe */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1160px] flex-col items-center justify-center px-3 sm:px-4 py-5 sm:py-6">
        <motion.div style={{ scale: windowScale }} className="relative flex items-center justify-center">
          <div className="relative flex h-[min(82vw,300px)] w-[min(82vw,300px)] sm:h-[390px] sm:w-[390px] md:h-[440px] md:w-[440px] items-center justify-center rounded-full bg-gradient-to-br from-[#3E8560] via-[#347653] to-[#214C38] p-4 sm:p-7 shadow-[0_28px_70px_-20px_rgba(33,76,56,0.35)]">
            <svg viewBox="0 0 480 480" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const cx = 240 + Math.cos(rad) * 224;
                const cy = 240 + Math.sin(rad) * 224;
                return (
                  <g key={deg}>
                    <circle cx={cx} cy={cy} r="6.5" fill="#E8C27A" stroke="#214C38" strokeWidth="1.8" />
                  </g>
                );
              })}
            </svg>

            {/* Warm sunlit cream-mint window glass */}
            <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_50%_38%,#FFFDF7_0%,#EBF4EC_58%,#D2E6D6_100%)] ring-8 ring-[#FFFDF7]">
              <StarFieldLayer dense light />

              <motion.svg
                style={{ rotate: globeRotate }}
                viewBox="0 0 360 360"
                className="absolute inset-0 h-full w-full"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="dayKnowledgeOrb" cx="38%" cy="32%" r="65%">
                    <stop offset="0%" stopColor="#BCE4C6" />
                    <stop offset="48%" stopColor="#4E9970" />
                    <stop offset="100%" stopColor="#265C40" />
                  </radialGradient>
                </defs>
                <circle cx="180" cy="156" r="102" fill="#75B891" fillOpacity="0.18" className="animate-prepex-glow" />
                <ellipse cx="180" cy="156" rx="112" ry="30" transform="rotate(-18 180 156)" stroke="#347653" strokeWidth="4" strokeOpacity="0.45" />
                <circle cx="180" cy="156" r="56" fill="url(#dayKnowledgeOrb)" />
                <path d="M148 140C160 128 178 130 185 144C191 157 175 170 163 164C152 158 138 150 148 140Z" fill="#FFFDF7" fillOpacity="0.35" />
                <path d="M192 162C204 152 222 158 220 174C217 186 202 192 194 182C187 173 185 168 192 162Z" fill="#E8C27A" fillOpacity="0.65" />
                <path d="M74 190C128 174 232 142 286 122" stroke="#C98A2E" strokeWidth="5" strokeLinecap="round" />
                <text x="166" y="168" fill="#FFFDF7" fontFamily="Noto Serif Georgian, Georgia, serif" fontSize="42" fontWeight="700">
                  ა
                </text>
              </motion.svg>

              <svg
                viewBox="0 0 360 360"
                className="pointer-events-none absolute inset-0 h-full w-full animate-prepex-quill-reach"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M150 360V288C150 274 162 266 174 268C178 260 186 254 194 258C202 256 212 264 210 278L206 360H150Z"
                  fill="#F4F7F4"
                  stroke="#214C38"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <rect x="144" y="314" width="68" height="22" rx="6" fill="#46604B" stroke="#2C3E30" strokeWidth="3" />
                <line x1="156" y1="325" x2="200" y2="325" stroke="#E8C27A" strokeWidth="3" strokeLinecap="round" />
                <path d="M180 232L184 244L196 248L184 252L180 264L176 252L164 248L176 244L180 232Z" fill="#C98A2E" />
              </svg>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Solid Cream Live Exam Countdown Panel */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6">
        <div className="paper-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-[#347653]">
                <CalendarClock className="h-4 w-4 shrink-0" />
                <span>გამოცდამდე დარჩენილი დრო</span>
              </div>
              <h2 className="font-editorial text-[clamp(1.15rem,4.5vw,1.5rem)] font-bold leading-snug text-[#214C38] break-words">
                {examTitle || 'ეროვნული გამოცდები — ქართული ენა და ლიტერატურა'}
              </h2>
              <p className="text-xs text-[#55695D] tabular-nums leading-relaxed">
                {hasExamDate
                  ? `თარიღი: ${formatGeorgianDate(examDate)} · ${worksCount} ნაწარმოები · ${chaptersCount} თავი · ${audioCount} აუდიო`
                  : `${worksCount} ნაწარმოები · ${chaptersCount} თავი · ${audioCount} აუდიო`}
              </p>
            </div>

            {hasExamDate ? (
              <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3 w-full lg:w-auto shrink-0">
                {[
                  { val: cDays, label: 'დღე' },
                  { val: cHours, label: 'საათი' },
                  { val: cMins, label: 'წუთი' },
                  { val: cSecs, label: 'წამი' },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="flex sm:min-w-[74px] flex-col items-center rounded-xl sm:rounded-2xl border border-[#CFDEC9] bg-[#EEF5EC] px-1.5 py-2 sm:px-3 sm:py-2.5"
                  >
                    <span className="font-editorial text-[clamp(1.2rem,5vw,1.875rem)] font-bold tabular-nums text-[#214C38] leading-tight">
                      {String(unit.val).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-medium text-[#4D6557]">{unit.label}</span>
                  </div>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenExam}
                className="prepex-cta-3d self-start lg:self-center rounded-xl px-6 py-3 text-sm font-bold whitespace-nowrap"
              >
                სიმულაციის გახსნა
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* 4. KINETIC NOTEBOOK MANIFESTO SCENE (warm ruled accent + GSAP scrub)      */
/* ========================================================================= */

const PAPER_CLOUDS = [
  { left: '6%', top: '16%', w: 66, color: '#75B891', d: '0s' },
  { left: '82%', top: '18%', w: 72, color: '#DCECE0', d: '1.1s' },
  { left: '14%', top: '72%', w: 58, color: '#E8C27A', d: '2.2s' },
  { left: '84%', top: '66%', w: 64, color: '#75B891', d: '0.6s' },
  { left: '46%', top: '12%', w: 48, color: '#B8DEC0', d: '1.7s' },
];

export function KineticManifestoScene() {
  const containerRef = useRef<HTMLElement | null>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const words = el.querySelectorAll('.manifesto-word');
      gsap.fromTo(
        words,
        { opacity: 0.25, y: 12 },
        {
          opacity: 1,
          y: 0,
          stagger: 0.14,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 72%',
            end: 'bottom 42%',
            scrub: 0.1,
          },
        }
      );

      const clouds = el.querySelectorAll('.pixel-cloud-item');
      const driftX = isMobile ? 16 : 48;
      const driftY = isMobile ? 12 : 24;
      clouds.forEach((cloud, i) => {
        gsap.to(cloud, {
          x: i % 2 === 0 ? driftX : -driftX,
          y: i % 2 === 0 ? -driftY : driftY,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.1,
          },
        });
      });
    }, el);

    return () => ctx.revert();
  }, [isMobile]);

  return (
    <section
      ref={containerRef}
      className="notebook-bg-accent relative w-full min-h-[56vh] sm:min-h-[76vh] overflow-hidden flex items-center justify-center px-4 py-16 sm:py-24 sm:px-6 border-b border-[#D5E1D4]"
    >
      <StarFieldLayer className="opacity-50" light />

      {PAPER_CLOUDS.map((pc, idx) => (
        <svg
          key={idx}
          viewBox="0 0 80 34"
          className="pixel-cloud-item pointer-events-none absolute opacity-60 sm:opacity-65 animate-prepex-pixel"
          style={{
            left: pc.left,
            top: pc.top,
            width: isMobile ? `${Math.round(pc.w * 0.65)}px` : `${pc.w}px`,
            animationDelay: pc.d,
          }}
          aria-hidden="true"
        >
          <rect x="16" y="0" width="32" height="12" fill={pc.color} fillOpacity="0.85" />
          <rect x="0" y="10" width="64" height="14" fill={pc.color} />
          <rect x="26" y="22" width="54" height="12" fill="#FFFDF7" fillOpacity="0.85" />
        </svg>
      ))}

      <div className="relative z-10 max-w-4xl text-center space-y-2 sm:space-y-3 px-1">
        <p className="font-editorial text-[clamp(1.6rem,7vw,4rem)] font-bold leading-[1.22] tracking-tight text-[#213328]" style={{ textWrap: 'balance' }}>
          <span className="manifesto-word inline-block mr-[0.26em]">ყოველ</span>
          <span className="manifesto-word inline-block mr-[0.26em]">ახალ</span>
          <span className="manifesto-word inline-block">ნაბიჯზე</span>
        </p>
        <p className="font-editorial text-[clamp(1.6rem,7vw,4rem)] font-bold leading-[1.22] tracking-tight">
          <span className="manifesto-word inline-block mr-[0.26em] text-[#347653]">ცოდნას</span>
          <span className="manifesto-word inline-block text-[#C98A2E]">აგროვებ</span>
        </p>
        <p className="font-editorial text-[clamp(1.6rem,7vw,4rem)] font-bold leading-[1.22] tracking-tight text-[#214C38]">
          <span className="manifesto-word inline-block mr-[0.26em]">და</span>
          <span className="manifesto-word inline-block mr-[0.26em]">არა</span>
          <span className="manifesto-word inline-block mr-[0.26em] text-[#4B8E67]">მხოლოდ</span>
          <span className="manifesto-word inline-block">ქულას.</span>
        </p>
      </div>
    </section>
  );
}

/* ========================================================================= */
/* 5. SUNLIT EDUCATIONAL CITY & FLYING BOOK-AIRSHIP (piloted by exact Pipo!) */
/* ========================================================================= */

export function MagicalCityAirshipScene() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const isMobile = useIsMobile();
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // Spring-damped scroll progress for silky, effortless flight gliding
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 65,
    damping: 22,
    mass: 0.6,
    restDelta: 0.001,
  });

  const airshipX = useTransform(
    smoothProgress,
    [0.05, 0.92],
    isMobile ? ['26vw', '-26vw'] : ['42vw', '-40vw']
  );
  const airshipY = useTransform(
    smoothProgress,
    [0.05, 0.48, 0.92],
    isMobile ? ['14px', '-12px', '10px'] : ['24px', '-22px', '14px']
  );
  // Subtle aerodynamic pitch (propeller/nose points left: +deg climbs, -deg gently glides down)
  const airshipRotate = useTransform(
    smoothProgress,
    [0.05, 0.48, 0.92],
    [2.2, 0, -2.0]
  );
  const hillsFarY = useTransform(smoothProgress, [0, 1], [22, -14]);
  const cityFrontY = useTransform(smoothProgress, [0, 1], [10, -8]);

  return (
    <section
      ref={sectionRef}
      className="relative w-full min-h-[76vh] sm:min-h-[88vh] overflow-hidden bg-gradient-to-b from-[#FAF8F1] via-[#E8F3E6] to-[#B7D8BF] flex flex-col justify-end"
    >
      <StarFieldLayer dense light />

      {/* Warm morning sun & soft cream clouds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[12%] top-[12%] h-40 w-40 rounded-full bg-[#F9E7A8]/65 blur-2xl"
      />

      {/* Rolling pastel sage forested hills */}
      <motion.svg
        style={{ y: hillsFarY }}
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMax slice"
        className="pointer-events-none absolute inset-x-0 bottom-[10%] w-full h-[65%]"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="dayHillFar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#B6D8BE" />
            <stop offset="100%" stopColor="#8CC19A" />
          </linearGradient>
          <linearGradient id="dayHillMid" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#7AB58D" />
            <stop offset="100%" stopColor="#4F926A" />
          </linearGradient>
        </defs>
        <path d="M-40 520V310C120 140 290 130 460 280C620 100 840 90 1010 270C1180 125 1320 135 1480 285V520H-40Z" fill="url(#dayHillFar)" />
        {[185, 215, 240, 740, 770, 810, 1210, 1245].map((x, idx) => (
          <path
            key={x}
            d={`M${x} ${idx < 3 ? 200 : idx < 6 ? 175 : 196}L${x - 10} ${idx < 3 ? 232 : idx < 6 ? 207 : 228}H${x + 10}Z`}
            fill="#347653"
            opacity="0.55"
          />
        ))}
        <path d="M-40 520V370C190 230 420 250 610 360C820 210 1090 220 1480 355V520H-40Z" fill="url(#dayHillMid)" />
      </motion.svg>

      {/* Scroll-driven FLYING WINGED BOOK-AIRSHIP piloted by exact original PIPO! */}
      <motion.div
        style={
          prefersReducedMotion
            ? { x: 0, y: 0, rotate: 0 }
            : { x: airshipX, y: airshipY, rotate: airshipRotate }
        }
        className="pointer-events-none absolute top-[9%] sm:top-[13%] left-1/2 -translate-x-1/2 z-20 w-[min(64vw,245px)] sm:w-[320px] md:w-[375px] lg:w-[405px] will-change-transform"
        aria-hidden="true"
      >
        <div className="animate-prepex-airship-bob">
          <svg viewBox="0 0 540 270" className="w-full h-auto overflow-visible drop-shadow-[0_18px_30px_rgba(33,76,56,0.22)]" fill="none">
            <defs>
              <linearGradient id="dayShipHull" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#265C40" />
                <stop offset="50%" stopColor="#347653" />
                <stop offset="100%" stopColor="#214C38" />
              </linearGradient>
              <linearGradient id="dayShipWing" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFDF7" />
                <stop offset="100%" stopColor="#BCE4C6" />
              </linearGradient>
            </defs>

            <g className="animate-prepex-wing-flap">
              <path
                d="M295 148C335 76 410 42 478 36C456 80 448 112 456 146C404 128 352 134 295 148Z"
                fill="url(#dayShipWing)"
                stroke="#214C38"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path d="M320 132L445 58M338 138L438 96M354 142L432 128" stroke="#347653" strokeWidth="2.4" strokeOpacity="0.6" />
            </g>

            <path d="M126 168H372C398 168 416 148 416 122H334L306 148H154L126 168Z" fill="url(#dayShipHull)" stroke="#214C38" strokeWidth="3.2" strokeLinejoin="round" />
            <rect x="148" y="168" width="232" height="22" rx="10" fill="#E8C27A" stroke="#214C38" strokeWidth="2.8" />
            <circle cx="215" cy="176" r="32" fill="#214C38" stroke="#FFFDF7" strokeWidth="4" />
            <circle cx="215" cy="176" r="10" fill="#E8C27A" />
            <line x1="215" y1="144" x2="215" y2="208" stroke="#FFFDF7" strokeWidth="3" />
            <line x1="183" y1="176" x2="247" y2="176" stroke="#FFFDF7" strokeWidth="3" />

            <line x1="378" y1="122" x2="378" y2="48" stroke="#214C38" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M378 52L434 68L378 86Z" fill="#E8C27A" stroke="#214C38" strokeWidth="2.4" strokeLinejoin="round" className="animate-prepex-flag" />

            <line x1="158" y1="190" x2="158" y2="210" stroke="#C98A2E" strokeWidth="2.5" />
            <circle cx="158" cy="218" r="9" fill="#FFFDF7" stroke="#C98A2E" strokeWidth="2.5" />

            <g transform="translate(108 156)">
              <g className="animate-prepex-propeller">
                {[0, 72, 144, 216, 288].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <rect x="-7" y="-76" width="14" height="66" rx="7" fill="#FFFDF7" stroke="#214C38" strokeWidth="2.4" />
                    <rect x="-3" y="-64" width="6" height="40" rx="3" fill="#75B891" fillOpacity="0.65" />
                  </g>
                ))}
              </g>
              <circle cx="0" cy="0" r="14" fill="#E8C27A" stroke="#214C38" strokeWidth="2.8" />
              <circle cx="0" cy="0" r="5" fill="#214C38" />
            </g>

            {/* PILOT: Exact original PIPO mascot */}
            <g transform="translate(222 70)">
              <circle cx="42" cy="48" r="34" fill="#46604B" />
              <circle cx="42" cy="48" r="30.5" fill="#506D56" stroke="#77947C" strokeWidth="1.2" strokeOpacity="0.55" />
              <path d="M27 36L32 25L38 32" fill="#2C3E30" />
              <path d="M57 36L52 25L46 32" fill="#2C3E30" />
              <ellipse cx="42" cy="51" rx="20" ry="18.5" fill="#F4F7F4" />
              <path d="M42 20L64 28L42 36L20 28L42 20Z" fill="#2C3E30" />
              <g className="animate-pipo-tassel">
                <path d="M61 29V40" stroke="#E8C27A" strokeWidth="2.6" strokeLinecap="round" />
                <circle cx="61" cy="41" r="2.6" fill="#E8C27A" />
              </g>
              <circle cx="34" cy="48.5" r="7.5" fill="#FFFFFF" stroke="#46604B" strokeWidth="2.5" />
              <circle cx="50" cy="48.5" r="7.5" fill="#FFFFFF" stroke="#46604B" strokeWidth="2.5" />
              <line x1="41.5" y1="48.5" x2="42.5" y2="48.5" stroke="#46604B" strokeWidth="2.5" />
              <g className="animate-pipo-blink">
                <circle cx="32.5" cy="48.5" r="3" fill="#1F2D22" />
                <circle cx="48.5" cy="48.5" r="3" fill="#1F2D22" />
                <circle cx="33.5" cy="47.5" r="1" fill="#FFFFFF" />
                <circle cx="49.5" cy="47.5" r="1" fill="#FFFFFF" />
              </g>
              <path d="M39 56L42 61L45 56L42 54.5L39 56Z" fill="#C98A2E" />
            </g>

            <g transform="translate(308 112)">
              <rect x="0" y="20" width="44" height="14" rx="3" fill="#E8C27A" stroke="#214C38" strokeWidth="2" />
              <rect x="6" y="8" width="38" height="12" rx="3" fill="#FFFDF7" stroke="#214C38" strokeWidth="2" />
              <rect x="2" y="-4" width="36" height="12" rx="3" fill="#75B891" stroke="#214C38" strokeWidth="2" />
            </g>
          </svg>
        </div>
      </motion.div>

      {/* Sunlit Green & Cream Educational City Skyline */}
      <motion.div style={{ y: cityFrontY }} className="relative z-10 w-full mt-48 sm:mt-64">
        <svg
          viewBox="0 0 1440 360"
          preserveAspectRatio="xMidYMax slice"
          className="block w-full h-[250px] sm:h-[340px] lg:h-[390px]"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="dayRiverGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F966D" />
              <stop offset="50%" stopColor="#75B891" />
              <stop offset="100%" stopColor="#3B7E58" />
            </linearGradient>
          </defs>

          <rect x="30" y="128" width="110" height="232" fill="#3C7D59" />
          <rect x="195" y="170" width="120" height="190" fill="#2F6A49" />
          <path d="M510 170C510 118 548 92 590 92C632 92 670 118 670 170V360H510V170Z" fill="#347653" />
          <rect x="586" y="64" width="8" height="32" fill="#E8C27A" />
          <circle cx="590" cy="60" r="6" fill="#FFFDF7" />
          <rect x="698" y="88" width="136" height="272" fill="#468A65" />
          <path d="M698 88L766 48L834 88H698Z" fill="#2B6143" />
          <rect x="860" y="140" width="125" height="220" fill="#347653" />
          <rect x="1030" y="112" width="118" height="248" fill="#3E825D" />
          <path d="M1198 205L1278 148L1358 205V360H1198V205Z" fill="#4E9970" />
          <rect x="1252" y="138" width="22" height="32" fill="#2F6A49" />
          <circle cx="1376" cy="242" r="32" fill="#347653" />
          <rect x="1371" y="268" width="10" height="92" fill="#5D412E" />

          {[
            [52, 152], [86, 152], [52, 198], [86, 198], [52, 244], [86, 244],
            [222, 194], [258, 194], [222, 240],
            [545, 192], [582, 192], [619, 192], [545, 242], [619, 242],
            [726, 122], [776, 122], [726, 174], [776, 174], [726, 226], [776, 226],
            [890, 170], [932, 170], [890, 220], [932, 220],
            [1058, 144], [1102, 144], [1058, 194], [1102, 194], [1058, 244],
            [1236, 232], [1290, 232], [1262, 286],
          ].map(([wx, wy], i) => (
            <rect
              key={`${wx}-${wy}`}
              x={wx}
              y={wy}
              width="24"
              height="32"
              rx="4"
              fill={i % 3 === 0 ? '#F9E7A8' : '#FFFDF7'}
              className="animate-prepex-window"
              style={{ animationDelay: `${(i % 7) * 0.45}s` }}
            />
          ))}

          <path d="M120 340C160 282 230 282 270 340H120Z" fill="#214C38" />
          <path d="M295 340C335 282 405 282 445 340H295Z" fill="#214C38" />
          <rect x="0" y="328" width="1440" height="32" fill="url(#dayRiverGrad)" />
          <rect x="0" y="352" width="1440" height="8" fill="#214C38" />

          {[330, 470, 995, 1170].map((lx) => (
            <g key={lx}>
              <line x1={lx} y1="262" x2={lx} y2="330" stroke="#214C38" strokeWidth="5" />
              <circle cx={lx} cy="256" r="8" fill="#F9E7A8" />
            </g>
          ))}

          {/* Rooftop student silhouette waving up at PIPO */}
          <g transform="translate(744 38)">
            <circle cx="14" cy="10" r="8" fill="#FFFDF7" />
            <path d="M4 46L8 20H20L24 46H4Z" fill="#214C38" />
            <line x1="20" y1="24" x2="31" y2="12" stroke="#FFFDF7" strokeWidth="4" strokeLinecap="round" />
          </g>
        </svg>

        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 10 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="absolute -top-[18%] sm:-top-[8%] inset-x-3 mx-auto sm:inset-x-auto sm:mx-0 sm:left-[52.5%] sm:-translate-x-1/2 z-20 max-w-[min(90vw,300px)] sm:max-w-[328px]"
        >
          <div className="relative rounded-3xl bg-[#FFFDF7] px-4 py-3 sm:px-5 sm:py-3.5 text-center shadow-[0_14px_30px_rgba(33,76,56,0.18)] border-2 border-[#347653]">
            <p className="font-editorial text-[clamp(0.8rem,3.2vw,0.94rem)] font-bold leading-snug text-[#214C38]">
              ხომ გითხარი, მაინც ჩააბარებ ეროვნულებს-მეთქი!
            </p>
            <span
              aria-hidden="true"
              className="absolute -bottom-3 left-1/2 -translate-x-1/2 h-5 w-5 rotate-45 bg-[#FFFDF7] border-r-2 border-b-2 border-[#347653]"
            />
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}

/* ========================================================================= */
/* 6. UNIFIED INNER SECTION FOREST-GREEN BANNER OVER PREPEX ARTWORK          */
/* ========================================================================= */

export type BannerTheme = 'library' | 'practice' | 'exam' | 'profile' | 'about' | 'contact';

const PREPEX_BANNER_COVER_URL = '/assets/aistudio/image_25962b16.png';

export function SectionSceneBanner({
  kicker,
  title,
  description,
  theme = 'library',
  children,
}: {
  kicker: string;
  title: string;
  description: string;
  theme?: BannerTheme;
  children?: React.ReactNode;
}) {
  const glyphMap: Record<BannerTheme, string> = {
    library: 'ლ',
    practice: 'პ',
    exam: 'გ',
    profile: 'მ',
    about: 'ა',
    contact: 'კ',
  };

  return (
    <section className="relative overflow-hidden rounded-[1.5rem] sm:rounded-[2rem] bg-[#24593E] min-h-[200px] sm:min-h-[280px] lg:min-h-[380px] flex items-center px-5 py-6 sm:px-10 sm:py-10 text-white shadow-[0_20px_48px_-26px_rgba(33,76,56,0.45)] border border-[#2C6447]/30">
      {/* Full-bleed Prepex illustration matched cleanly to banner proportions */}
      <img
        src={PREPEX_BANNER_COVER_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
        loading="eager"
      />
      {/* Directional translucent forest-green wash keeping left text crisp and artwork vividly visible */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1A4932]/76 via-[#285F43]/56 to-[#337250]/48"
      />

      <StarFieldLayer light={false} className="opacity-50" />

      {/* Soft cream-green botanical horizon silhouette */}
      <svg
        viewBox="0 0 1200 140"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 sm:h-16 w-full opacity-15"
        fill="none"
        aria-hidden="true"
      >
        <path d="M0 140V84C220 18 460 30 680 78C900 22 1080 34 1200 68V140H0Z" fill="#FAF8F1" />
      </svg>

      <span
        aria-hidden="true"
        className="pointer-events-none font-editorial absolute right-4 bottom-2 sm:right-32 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 text-[4.5rem] sm:text-[7.5rem] leading-none font-bold text-[#FAF8F1]/[0.11] select-none"
      >
        {glyphMap[theme]}
      </span>

      <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
        <div className="max-w-2xl space-y-2 sm:space-y-2.5 min-w-0">
          <div className="flex items-start justify-between gap-3 sm:block">
            <div className="space-y-1.5 sm:space-y-2.5 min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold tracking-[0.16em] text-[#F9E7A8] drop-shadow-[0_1px_2px_rgba(12,35,24,0.35)]">
                {kicker}
              </p>
              <h1
                className="font-editorial text-[clamp(1.4rem,5.2vw,2.25rem)] font-bold leading-tight text-[#FFFDF7] break-words drop-shadow-[0_1px_4px_rgba(12,35,24,0.3)]"
                style={{ textWrap: 'balance' }}
              >
                {title}
              </h1>
            </div>
            {/* Compact PIPO cameo visible on mobile so mascot presence stays consistent */}
            <div className="flex sm:hidden shrink-0 items-center justify-center">
              <div className="animate-prepex-float relative flex h-12 w-12 items-center justify-center rounded-full bg-[#FFFDF7]/20 ring-1 ring-[#FFFDF7]/35">
                <svg width="40" height="40" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                  <circle cx="32" cy="32" r="29" fill="#46604B" />
                  <circle cx="32" cy="32" r="25.5" fill="#506D56" stroke="#77947C" strokeWidth="1" strokeOpacity="0.45" />
                  <path d="M19 22L23 14L28 19" fill="#2C3E30" />
                  <path d="M45 22L41 14L36 19" fill="#2C3E30" />
                  <ellipse cx="32" cy="35" rx="17" ry="16" fill="#F4F7F4" />
                  <path d="M32 10L48 16L32 22L16 16L32 10Z" fill="#2C3E30" />
                  <g className="animate-pipo-tassel">
                    <path d="M46 16.5V24" stroke="#E8C27A" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="46" cy="24.5" r="1.8" fill="#E8C27A" />
                  </g>
                  <circle cx="25.5" cy="33" r="6" fill="#FFFFFF" stroke="#46604B" strokeWidth="2" />
                  <circle cx="38.5" cy="33" r="6" fill="#FFFFFF" stroke="#46604B" strokeWidth="2" />
                  <line x1="31.5" y1="33" x2="32.5" y2="33" stroke="#46604B" strokeWidth="2" />
                  <g className="animate-pipo-blink">
                    <circle cx="26" cy="33" r="2.5" fill="#1F2D22" />
                    <circle cx="38" cy="33" r="2.5" fill="#1F2D22" />
                    <circle cx="26.9" cy="32.1" r="0.8" fill="#FFFFFF" />
                    <circle cx="38.9" cy="32.1" r="0.8" fill="#FFFFFF" />
                  </g>
                  <path d="M29.5 38.5L32 42.5L34.5 38.5L32 37.5L29.5 38.5Z" fill="#C98A2E" />
                  <path d="M23 47C26 49.5 38 49.5 41 47" stroke="#A5BAA8" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
          <p className="text-[clamp(0.84rem,3vw,1rem)] leading-relaxed text-[#EDF6EE] drop-shadow-[0_1px_2px_rgba(12,35,24,0.25)]">
            {description}
          </p>
          {children && <div className="pt-2 sm:pt-3">{children}</div>}
        </div>

        {/* Exact original PIPO cameo on tablet & desktop */}
        <div className="hidden sm:flex shrink-0 items-center justify-center">
          <div className="animate-prepex-float relative flex h-24 w-24 items-center justify-center rounded-full bg-[#FFFDF7]/20 ring-1 ring-[#FFFDF7]/35">
            <svg width="78" height="78" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <circle cx="32" cy="32" r="29" fill="#46604B" />
              <circle cx="32" cy="32" r="25.5" fill="#506D56" stroke="#77947C" strokeWidth="1" strokeOpacity="0.45" />
              <path d="M19 22L23 14L28 19" fill="#2C3E30" />
              <path d="M45 22L41 14L36 19" fill="#2C3E30" />
              <ellipse cx="32" cy="35" rx="17" ry="16" fill="#F4F7F4" />
              <path d="M32 10L48 16L32 22L16 16L32 10Z" fill="#2C3E30" />
              <g className="animate-pipo-tassel">
                <path d="M46 16.5V24" stroke="#E8C27A" strokeWidth="2" strokeLinecap="round" />
                <circle cx="46" cy="24.5" r="1.8" fill="#E8C27A" />
              </g>
              <circle cx="25.5" cy="33" r="6" fill="#FFFFFF" stroke="#46604B" strokeWidth="2" />
              <circle cx="38.5" cy="33" r="6" fill="#FFFFFF" stroke="#46604B" strokeWidth="2" />
              <line x1="31.5" y1="33" x2="32.5" y2="33" stroke="#46604B" strokeWidth="2" />
              <g className="animate-pipo-blink">
                <circle cx="26" cy="33" r="2.5" fill="#1F2D22" />
                <circle cx="38" cy="33" r="2.5" fill="#1F2D22" />
                <circle cx="26.9" cy="32.1" r="0.8" fill="#FFFFFF" />
                <circle cx="38.9" cy="32.1" r="0.8" fill="#FFFFFF" />
              </g>
              <path d="M29.5 38.5L32 42.5L34.5 38.5L32 37.5L29.5 38.5Z" fill="#C98A2E" />
              <path d="M23 47C26 49.5 38 49.5 41 47" stroke="#A5BAA8" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
