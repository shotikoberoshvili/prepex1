import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, Play, Sparkles } from 'lucide-react';
import type { AppRoute } from '../types/prepex';
import type { StudyItemType } from '../types/studyItems';
import { PrepexLogo } from './BrandAssets';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface UnifiedMagicalTreeProps {
  firstName?: string | null;
  lastOpenedLabel?: string | null;
  activeRoot: string | null;
  onActiveRootChange: (key: string | null) => void;
  onNavigate: (route: AppRoute, opts?: { libraryTab?: 'works' | StudyItemType }) => void;
  onStartLearning: () => void;
  onOpenExam: () => void;
  onResumeLast?: (() => void) | null;
}

const STAGE_CAPTIONS = [
  'ჯადოსნური ხის ფუღურო — გადასქროლე ქვემოთ',
  'ვიღაც იყურება ფუღუროდან...',
  'პიპო ათვალიერებს ტყეს',
  'პიპო გამოდის ფუღუროდან',
  'პიპო ადის ტოტზე',
  'განაგრძე სქროლი ხის ტანზე ფესვებამდე',
  'ჩავდივართ ცოდნის ხის ტანზე...',
  'ნიადაგის ქვეშ — ცოდნის ფესვები!',
  'აირჩიე ფესვი ან განაგრძე ქვემოთ',
];

const ENGRAVED_LETTERS = [
  { char: 'ქ', x: 642, y: 740, size: 42, c: '#DCF2E1' },
  { char: 'ა', x: 768, y: 840, size: 38, c: '#F8E6AD' },
  { char: 'რ', x: 676, y: 945, size: 46, c: '#A8DFBE' },
  { char: 'თ', x: 786, y: 1055, size: 38, c: '#DCF2E1' },
  { char: 'უ', x: 640, y: 1165, size: 44, c: '#BFE4CA' },
  { char: 'ლ', x: 762, y: 1270, size: 42, c: '#F8E6AD' },
  { char: 'ი', x: 668, y: 1375, size: 46, c: '#DCF2E1' },
  { char: 'ც', x: 774, y: 1475, size: 38, c: '#A8DFBE' },
  { char: 'ო', x: 650, y: 1565, size: 44, c: '#DCF2E1' },
  { char: 'დ', x: 762, y: 1645, size: 38, c: '#F8E6AD' },
  { char: 'ნ', x: 688, y: 1720, size: 44, c: '#BFE4CA' },
  { char: 'ა', x: 758, y: 1795, size: 40, c: '#DCF2E1' },
];

const ROOT_NODES: Array<{
  key: 'editing' | 'comprehension' | 'terminology' | 'exam' | 'works';
  label: string;
  color: string;
  path: string;
  tipX: number;
  tipY: number;
  pillX: number;
  pillY: number;
}> = [
  {
    key: 'editing',
    label: 'რედაქტირება',
    color: '#347653',
    path: 'M590 1985 C520 2075, 365 2105, 225 2165 C155 2195, 118 2245, 108 2325',
    tipX: 108,
    tipY: 2325,
    pillX: 215,
    pillY: 2235,
  },
  {
    key: 'comprehension',
    label: 'ტექსტის გააზრება',
    color: '#4B8E67',
    path: 'M655 1995 C615 2105, 535 2155, 455 2225 C418 2258, 405 2295, 398 2345',
    tipX: 398,
    tipY: 2345,
    pillX: 468,
    pillY: 2265,
  },
  {
    key: 'works',
    label: 'ნაწარმოებები',
    color: '#214C38',
    path: 'M720 1995 C718 2100, 722 2220, 720 2360',
    tipX: 720,
    tipY: 2360,
    pillX: 720,
    pillY: 2290,
  },
  {
    key: 'terminology',
    label: 'ტერმინოლოგია',
    color: '#2B6847',
    path: 'M785 1995 C825 2105, 905 2155, 985 2225 C1022 2258, 1035 2295, 1042 2345',
    tipX: 1042,
    tipY: 2345,
    pillX: 972,
    pillY: 2265,
  },
  {
    key: 'exam',
    label: 'გამოცდის სიმულაცია',
    color: '#C98A2E',
    path: 'M850 1985 C920 2075, 1075 2105, 1215 2165 C1285 2195, 1322 2245, 1332 2325',
    tipX: 1332,
    tipY: 2325,
    pillX: 1225,
    pillY: 2235,
  },
];

/**
 * Exact original PREPEX PIPO owl scholar mascot SVG (zero redesign).
 * All sub-parts are driven strictly by GSAP ScrollTrigger scrub: true.
 */
function PipoExactRig({ prefix }: { prefix: 'in' | 'out' }) {
  return (
    <g>
      <circle
        className={`pipo-aura-${prefix}`}
        cx="0"
        cy="0"
        r="58"
        fill="#FFFDF7"
        fillOpacity="0.18"
      />
      <circle cx="0" cy="0" r="52" fill="#46604B" />
      <circle
        cx="0"
        cy="0"
        r="46.8"
        fill="#506D56"
        stroke="#77947C"
        strokeWidth="1.5"
        strokeOpacity="0.58"
      />

      <g className={`pipo-wing-l-${prefix}`}>
        <path
          d="M-31 5C-42 -1 -48 8 -45 19C-42 26 -34 28 -28 21Z"
          fill="#37513D"
          stroke="#2C3E30"
          strokeWidth="1.6"
        />
        <path
          d="M-39 11C-40 15 -38 19 -35 20"
          stroke="#77947C"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeOpacity="0.6"
        />
      </g>

      <g className={`pipo-wing-r-${prefix}`}>
        <path
          d="M31 5C42 -1 48 8 45 19C42 26 34 28 28 21Z"
          fill="#37513D"
          stroke="#2C3E30"
          strokeWidth="1.6"
        />
        <path
          d="M39 11C40 15 38 19 35 20"
          stroke="#77947C"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeOpacity="0.6"
        />
      </g>

      <ellipse cx="-11" cy="36" rx="6.2" ry="3.4" fill="#C98A2E" />
      <ellipse cx="11" cy="36" rx="6.2" ry="3.4" fill="#C98A2E" />

      <path d="M-25 -18L-18 -34L-8 -24" fill="#2C3E30" />
      <path d="M25 -18L18 -34L8 -24" fill="#2C3E30" />

      <ellipse cx="0" cy="5.5" rx="31" ry="29" fill="#F4F7F4" />
      <ellipse cx="0" cy="18" rx="18.5" ry="12.5" fill="#FFFFFF" fillOpacity="0.68" />

      <path d="M0 -41L31 -29.5L0 -18L-31 -29.5L0 -41Z" fill="#2C3E30" />
      <path d="M-19 -25V-18C-19 -15.5 -10 -13 0 -13C10 -13 19 -15.5 19 -18V-25" fill="#26372A" />

      <g className={`pipo-tassel-${prefix}`}>
        <path d="M27 -28.5V-14" stroke="#E8C27A" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="27" cy="-12.5" r="3.4" fill="#E8C27A" />
      </g>

      <circle cx="-12.5" cy="1.5" r="11.2" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
      <circle cx="12.5" cy="1.5" r="11.2" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
      <line x1="-1.3" y1="1.5" x2="1.3" y2="1.5" stroke="#46604B" strokeWidth="3.5" />

      <ellipse cx="-25" cy="11" rx="4.2" ry="2.2" fill="#E8B9A0" fillOpacity="0.52" />
      <ellipse cx="25" cy="11" rx="4.2" ry="2.2" fill="#E8B9A0" fillOpacity="0.52" />

      <g className={`pipo-pupils-${prefix}`}>
        <g className={`pipo-blink-${prefix}`}>
          <circle cx="-11.5" cy="1.5" r="4.6" fill="#1F2D22" />
          <circle cx="11.5" cy="1.5" r="4.6" fill="#1F2D22" />
          <circle cx="-9.8" cy="-0.2" r="1.4" fill="#FFFFFF" />
          <circle cx="13.2" cy="-0.2" r="1.4" fill="#FFFFFF" />
        </g>
      </g>

      <path d="M-5 12L0 19.2L5 12L0 10L-5 12Z" fill="#C98A2E" />
      <path
        d="M-17 24.5C-11.5 29.8 11.5 29.8 17 24.5"
        stroke="#A5BAA8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * ONE SINGLE, CONTINUOUS, GEOMETRICALLY CONNECTED MAGICAL TREE
 * World coordinate system: 1440 x 2450
 *   - y = 0..820     : Sunlit canopy, hollow (635, 442), perch branch & Pipo (925, 366)
 *   - y = 620..1760  : Exact same trunk curving down with engraved Georgian letters & sap conduits
 *   - y = 1760..1995 : Grassy meadow & warm cream-tan soil strata
 *   - y = 1995..2450 : 5 continuous interactive underground roots growing out of the exact same trunk base
 *
 * One single camera pans and zooms via SVG viewBox bound to GSAP ScrollTrigger (pin: true, scrub: true).
 * Zero scene cuts, zero mismatched trunks, zero autoplay, zero infinite loops.
 */
export function UnifiedMagicalTree({
  firstName,
  lastOpenedLabel,
  activeRoot,
  onActiveRootChange,
  onNavigate,
  onStartLearning,
  onOpenExam,
  onResumeLast,
}: UnifiedMagicalTreeProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pipoInWrapRef = useRef<SVGGElement>(null);
  const pipoOutWrapRef = useRef<SVGGElement>(null);
  const branchRef = useRef<SVGGElement>(null);
  const canopyLeftRef = useRef<SVGGElement>(null);
  const canopyRightRef = useRef<SVGGElement>(null);
  const raysRef = useRef<SVGGElement>(null);
  const vineRef = useRef<SVGGElement>(null);
  const bookLeftRef = useRef<SVGGElement>(null);
  const bookRightRef = useRef<SVGGElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const welcomePanelRef = useRef<HTMLDivElement>(null);
  const trunkCard1Ref = useRef<HTMLDivElement>(null);
  const trunkCard2Ref = useRef<HTMLDivElement>(null);
  const rootHeaderRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const [captionIdx, setCaptionIdx] = useState(0);
  const [welcomeInteractive, setWelcomeInteractive] = useState(false);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const camera = cameraRef.current;
    const svg = svgRef.current;
    const pipoInWrap = pipoInWrapRef.current;
    const pipoOutWrap = pipoOutWrapRef.current;
    if (!section || !camera || !svg || !pipoInWrap || !pipoOutWrap) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(section);
      const wingLIn = q('.pipo-wing-l-in');
      const wingRIn = q('.pipo-wing-r-in');
      const wingLOut = q('.pipo-wing-l-out');
      const wingROut = q('.pipo-wing-r-out');
      const tasselIn = q('.pipo-tassel-in');
      const tasselOut = q('.pipo-tassel-out');
      const pupilsIn = q('.pipo-pupils-in');
      const pupilsOut = q('.pipo-pupils-out');
      const blinkIn = q('.pipo-blink-in');
      const blinkOut = q('.pipo-blink-out');
      const auraIn = q('.pipo-aura-in');
      const auraOut = q('.pipo-aura-out');
      const sapLines = q('.uni-sap-line');
      const engravedLetters = q('.uni-engrave-letter');
      const trunkDrops = q('.uni-sap-drop');
      const rootPills = q('.uni-root-pill');

      // Single unified world-space camera & character pose state
      const pose = {
        // Native SVG camera viewBox (starts tightly centered on hollow 635, 442!)
        vx: 270,
        vy: 235,
        vw: 730,
        vh: 416,

        // Pipo character inside/outside the exact same hollow (635, 442)
        px: 635,
        py: 562, // completely below hollow bottom rim (512)
        pScale: 0.72,
        pRot: 0,
        outside: 0,
        pupilX: 0,
        blinkY: 1,
        wingL: 0,
        wingR: 0,
        tassel: -4,
        aura: 0.14,

        // Branch dip (pivoted at trunk shoulder 865, 432)
        branchY: 0,
        branchRot: 0,

        // Subtle canopy / sunbeam / book parallax
        canopyX: 0,
        rayX: 0,
        vineRot: 0,
        bookShift: 0,

        // Overlays
        bubbleOpacity: 0,
        bubbleY: 18,
        bubbleScale: 0.85,
        welcomeOpacity: 0,
        welcomeY: 28,
        card1Opacity: 0,
        card1X: -28,
        card2Opacity: 0,
        card2X: 28,
        rootUiOpacity: 0,
        rootUiY: 18,
        cueOpacity: 1,
        prog: 0,
      };

      let lastIdx = -1;
      let lastWelcomeInt = false;
      let lastOut: boolean | null = null;
      let lastCamTf = '';
      let lastWingL = '';
      let lastWingR = '';
      let lastTassel = '';
      let lastPupil = '';
      let lastBlink = '';
      let lastAura = '';
      let lastBranch = '';
      let lastCanopyL = '';
      let lastCanopyR = '';
      let lastRays = '';
      let lastVine = '';
      let lastBookL = '';
      let lastBookR = '';
      let stageW = section.clientWidth || window.innerWidth;
      let stageH = section.clientHeight || window.innerHeight - 64;

      const updateStageSize = () => {
        stageW = section.clientWidth || window.innerWidth;
        stageH = section.clientHeight || Math.max(460, window.innerHeight - 64);
        lastCamTf = '';
      };

      const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

      const applyPose = () => {
        // 1. GPU-composited camera transform (zero SVG viewBox re-rasterization!)
        const coverScale = Math.max(stageW / pose.vw, stageH / pose.vh);
        let scale = coverScale;
        let focusX = pose.vx + pose.vw * 0.5;
        let focusY = pose.vy + pose.vh * 0.5;

        if (stageW < 768) {
          // Keep hollow (635) + branch-perched Pipo (925) framed on narrow portrait screens
          const peepIn = clamp01((pose.prog - 0.24) / 0.16);
          const peepOut = 1 - clamp01((pose.prog - 0.56) / 0.08);
          const peepBlend = peepIn * peepOut;

          if (peepBlend > 0.001) {
            const targetFocusX = stageW < 420 ? 790 : 775;
            focusX = focusX + (targetFocusX - focusX) * peepBlend;
            const spanFitScale = stageW / 490;
            if (spanFitScale < coverScale) {
              scale = coverScale + (spanFitScale - coverScale) * peepBlend;
            }
          }

          // Fit the entire connected trunk + all 5 underground roots cleanly on mobile Act 5
          const rootBlend = clamp01((pose.prog - 0.85) / 0.11);
          if (rootBlend > 0.001) {
            const fitRootsScale = Math.min(stageW / 1380, stageH / 760);
            const targetRootScale = Math.min(coverScale, fitRootsScale);
            scale = scale + (targetRootScale - scale) * rootBlend;
            focusX = focusX + (720 - focusX) * rootBlend;
            const targetRootFocusY = pose.vy + pose.vh * 0.5 + (stageW < 640 ? 90 : 40);
            focusY = focusY + (targetRootFocusY - focusY) * rootBlend;
          }
        }

        const tx = stageW * 0.5 - focusX * scale;
        const ty = stageH * 0.5 - focusY * scale;
        const camTf = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
        if (camTf !== lastCamTf) {
          lastCamTf = camTf;
          camera.style.transform = camTf;
        }

        // 2. Only update the currently visible Pipo rig
        const isOut = pose.outside >= 0.5;
        const activeWrap = isOut ? pipoOutWrap : pipoInWrap;
        const activeWingsL = isOut ? wingLOut : wingLIn;
        const activeWingsR = isOut ? wingROut : wingRIn;
        const activeTassels = isOut ? tasselOut : tasselIn;
        const activePupils = isOut ? pupilsOut : pupilsIn;
        const activeBlinks = isOut ? blinkOut : blinkIn;
        const activeAuras = isOut ? auraOut : auraIn;

        activeWrap.setAttribute(
          'transform',
          `translate(${pose.px.toFixed(1)} ${pose.py.toFixed(1)}) rotate(${pose.pRot.toFixed(1)}) scale(${pose.pScale.toFixed(3)})`
        );

        if (isOut !== lastOut) {
          lastOut = isOut;
          pipoInWrap.style.opacity = isOut ? '0' : '1';
          pipoOutWrap.style.opacity = isOut ? '1' : '0';
          lastWingL = '';
          lastWingR = '';
          lastTassel = '';
          lastPupil = '';
          lastBlink = '';
          lastAura = '';
        }

        const wLTf = `rotate(${pose.wingL.toFixed(1)} -31 5)`;
        if (wLTf !== lastWingL) {
          lastWingL = wLTf;
          for (let i = 0; i < activeWingsL.length; i++) activeWingsL[i].setAttribute('transform', wLTf);
        }
        const wRTf = `rotate(${pose.wingR.toFixed(1)} 31 5)`;
        if (wRTf !== lastWingR) {
          lastWingR = wRTf;
          for (let i = 0; i < activeWingsR.length; i++) activeWingsR[i].setAttribute('transform', wRTf);
        }
        const tasTf = `rotate(${pose.tassel.toFixed(1)} 27 -28.5)`;
        if (tasTf !== lastTassel) {
          lastTassel = tasTf;
          for (let i = 0; i < activeTassels.length; i++) activeTassels[i].setAttribute('transform', tasTf);
        }
        const pupTf = `translate(${pose.pupilX.toFixed(2)} 0)`;
        if (pupTf !== lastPupil) {
          lastPupil = pupTf;
          for (let i = 0; i < activePupils.length; i++) activePupils[i].setAttribute('transform', pupTf);
        }
        const by = Math.max(0.08, Math.min(1, pose.blinkY));
        const blinkTf = `translate(0 ${(1.5 * (1 - by)).toFixed(2)}) scale(1 ${by.toFixed(2)})`;
        if (blinkTf !== lastBlink) {
          lastBlink = blinkTf;
          for (let i = 0; i < activeBlinks.length; i++) activeBlinks[i].setAttribute('transform', blinkTf);
        }
        const auraVal = pose.aura.toFixed(2);
        if (auraVal !== lastAura) {
          lastAura = auraVal;
          for (let i = 0; i < activeAuras.length; i++) activeAuras[i].setAttribute('fill-opacity', auraVal);
        }

        // 3. Branch bounce & canopy/sunbeam/book parallax (cached to avoid redundant writes)
        const branchTf = `translate(0 ${pose.branchY.toFixed(1)}) rotate(${pose.branchRot.toFixed(2)} 865 432)`;
        if (branchRef.current && branchTf !== lastBranch) {
          lastBranch = branchTf;
          branchRef.current.setAttribute('transform', branchTf);
        }
        const cLTf = `translate(${(-pose.canopyX).toFixed(1)} 0)`;
        if (canopyLeftRef.current && cLTf !== lastCanopyL) {
          lastCanopyL = cLTf;
          canopyLeftRef.current.setAttribute('transform', cLTf);
        }
        const cRTf = `translate(${pose.canopyX.toFixed(1)} 0)`;
        if (canopyRightRef.current && cRTf !== lastCanopyR) {
          lastCanopyR = cRTf;
          canopyRightRef.current.setAttribute('transform', cRTf);
        }
        const rayTf = `translate(${pose.rayX.toFixed(1)} 0)`;
        if (raysRef.current && rayTf !== lastRays) {
          lastRays = rayTf;
          raysRef.current.setAttribute('transform', rayTf);
        }
        const vineTf = `rotate(${pose.vineRot.toFixed(1)} 1045 86)`;
        if (vineRef.current && vineTf !== lastVine) {
          lastVine = vineTf;
          vineRef.current.setAttribute('transform', vineTf);
        }
        const bLTf = `translate(310 ${(980 - pose.bookShift).toFixed(1)})`;
        if (bookLeftRef.current && bLTf !== lastBookL) {
          lastBookL = bLTf;
          bookLeftRef.current.setAttribute('transform', bLTf);
        }
        const bRTf = `translate(1070 ${(1180 + pose.bookShift * 0.8).toFixed(1)})`;
        if (bookRightRef.current && bRTf !== lastBookR) {
          lastBookR = bRTf;
          bookRightRef.current.setAttribute('transform', bRTf);
        }

        // 4. HTML overlays
        if (bubbleRef.current) {
          bubbleRef.current.style.opacity = pose.bubbleOpacity.toFixed(2);
          bubbleRef.current.style.visibility = pose.bubbleOpacity > 0.02 ? 'visible' : 'hidden';
          bubbleRef.current.style.transform = `translate3d(0, ${pose.bubbleY.toFixed(1)}px, 0) scale(${pose.bubbleScale.toFixed(3)})`;
        }
        if (welcomePanelRef.current) {
          welcomePanelRef.current.style.opacity = pose.welcomeOpacity.toFixed(2);
          welcomePanelRef.current.style.visibility = pose.welcomeOpacity > 0.02 ? 'visible' : 'hidden';
          welcomePanelRef.current.style.transform = `translate3d(0, ${pose.welcomeY.toFixed(1)}px, 0)`;
        }
        if (trunkCard1Ref.current) {
          trunkCard1Ref.current.style.opacity = pose.card1Opacity.toFixed(2);
          trunkCard1Ref.current.style.visibility = pose.card1Opacity > 0.02 ? 'visible' : 'hidden';
          trunkCard1Ref.current.style.transform = `translate3d(${pose.card1X.toFixed(1)}px, 0, 0)`;
        }
        if (trunkCard2Ref.current) {
          trunkCard2Ref.current.style.opacity = pose.card2Opacity.toFixed(2);
          trunkCard2Ref.current.style.visibility = pose.card2Opacity > 0.02 ? 'visible' : 'hidden';
          trunkCard2Ref.current.style.transform = `translate3d(${pose.card2X.toFixed(1)}px, 0, 0)`;
        }
        if (rootHeaderRef.current) {
          rootHeaderRef.current.style.opacity = pose.rootUiOpacity.toFixed(2);
          rootHeaderRef.current.style.visibility = pose.rootUiOpacity > 0.02 ? 'visible' : 'hidden';
          rootHeaderRef.current.style.transform = `translate3d(0, ${pose.rootUiY.toFixed(1)}px, 0)`;
        }
        if (cueRef.current) {
          cueRef.current.style.opacity = pose.cueOpacity.toFixed(2);
        }
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${pose.prog.toFixed(3)})`;
        }

        // 5. Discrete caption index & button interactivity
        const nextIdx =
          pose.prog < 0.04
            ? 0
            : pose.prog < 0.14
              ? 1
              : pose.prog < 0.24
                ? 2
                : pose.prog < 0.35
                  ? 3
                  : pose.prog < 0.48
                    ? 4
                    : pose.prog < 0.61
                      ? 5
                      : pose.prog < 0.8
                        ? 6
                        : pose.prog < 0.92
                          ? 7
                          : 8;
        if (nextIdx !== lastIdx) {
          lastIdx = nextIdx;
          setCaptionIdx(nextIdx);
        }
        const canWelcome = pose.welcomeOpacity > 0.4;
        if (canWelcome !== lastWelcomeInt) {
          lastWelcomeInt = canWelcome;
          setWelcomeInteractive(canWelcome);
        }
      };

      // Paint exact resting initial frame (Pipo completely hidden inside hollow!)
      applyPose();

      // Master continuous ScrollTrigger timeline across ONE single tree (100 normalized units)
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate: applyPose,
        scrollTrigger: {
          trigger: section,
          start: 'top 64px',
          end: () => (window.innerWidth < 640 ? '+=950' : '+=1250'), // light, effortless scroll distance across hollow -> branch -> trunk -> roots
          pin: true,
          scrub: true, // exact 1:1 lock to scroll — zero delay, instant freeze & smooth reversal
          invalidateOnRefresh: true,
          onRefresh: () => {
            updateStageSize();
            applyPose();
          },
        },
      });

      // Global subtle parallax & hairline progress
      tl.to(pose, { prog: 1, canopyX: 20, rayX: -26, vineRot: 3.5, duration: 100 }, 0);
      tl.to(pose, { cueOpacity: 0.78, duration: 3 }, 0);

      // ------------------------------------------------------------------
      // ACT 1 (2 -> 24): Pipo peeks eyes -> looks left/right -> blinks
      // ------------------------------------------------------------------
      tl.to(
        pose,
        {
          py: 500,
          pScale: 0.76,
          vx: 240,
          vy: 205,
          vw: 810,
          vh: 461,
          aura: 0.18,
          tassel: 4,
          duration: 10,
          ease: 'power2.out',
        },
        2
      );
      tl.to(pose, { blinkY: 0.08, duration: 1.0 }, 9.5);
      tl.to(pose, { blinkY: 1, duration: 1.0 }, 10.5);

      tl.to(
        pose,
        {
          py: 446,
          pScale: 0.82,
          vx: 195,
          vy: 165,
          vw: 940,
          vh: 535,
          aura: 0.25,
          duration: 6,
          ease: 'power2.out',
        },
        12
      );
      tl.to(pose, { pupilX: -2.4, pRot: -6.5, tassel: 9, duration: 3.5, ease: 'power1.inOut' }, 14);
      tl.to(pose, { pupilX: 2.4, pRot: 6.5, tassel: -8, duration: 3.5, ease: 'power1.inOut' }, 17.5);
      tl.to(pose, { blinkY: 0.08, duration: 0.9 }, 20.8);
      tl.to(pose, { blinkY: 1, duration: 0.9 }, 21.7);
      // Center upright exactly for invisible doorway handoff at t = 24
      tl.to(pose, { pupilX: 0, pRot: 0, tassel: -2, duration: 3, ease: 'power1.inOut' }, 21);

      // Seamless doorway handoff (clipped -> unclipped at exact coordinate 635, 446, 0.82)
      tl.set(pose, { outside: 1 }, 24);

      // ------------------------------------------------------------------
      // ACT 2 (24 -> 47): Pipo emerges completely OUT & climbs branch (925, 366)
      // ------------------------------------------------------------------
      tl.to(
        pose,
        {
          px: 662,
          py: 396,
          pScale: 0.9,
          pRot: -5,
          wingL: -24,
          wingR: 18,
          tassel: 10,
          aura: 0.34,
          vx: 120,
          vy: 90,
          vw: 1180,
          vh: 672,
          duration: 6,
          ease: 'power2.out',
        },
        24
      );
      tl.to(
        pose,
        {
          px: 696,
          py: 412,
          pScale: 0.92,
          pRot: 6,
          wingL: -8,
          wingR: 6,
          tassel: -5,
          duration: 5,
          ease: 'power1.inOut',
        },
        30
      );
      tl.to(
        pose,
        {
          px: 778,
          py: 334,
          pScale: 0.96,
          pRot: 11,
          wingL: -30,
          wingR: 26,
          tassel: -12,
          vx: 40,
          vy: 30,
          vw: 1360,
          vh: 774,
          duration: 5,
          ease: 'power2.out',
        },
        35
      );
      tl.to(
        pose,
        {
          px: 862,
          py: 318,
          pScale: 1.0,
          pRot: -5,
          wingL: -18,
          wingR: 18,
          tassel: 10,
          vx: 0,
          vy: 0,
          vw: 1440,
          vh: 820,
          duration: 4,
          ease: 'sine.inOut',
        },
        40
      );
      tl.to(
        pose,
        {
          px: 925,
          py: 366,
          pScale: 1.02,
          pRot: 0,
          wingL: 0,
          wingR: 0,
          tassel: -3,
          aura: 0.44,
          duration: 3,
          ease: 'power2.in',
        },
        44
      );
      // Springy wooden branch dip upon landing (zero overlap!)
      tl.to(pose, { branchY: 8.5, branchRot: 0.65, py: 374.5, duration: 1.4, ease: 'power1.out' }, 47);
      tl.to(pose, { branchY: 0, branchRot: 0, py: 366, duration: 2.0, ease: 'power2.out' }, 48.4);

      // ------------------------------------------------------------------
      // ACT 3 (47 -> 60): Georgian Greeting & Full Tree Reveal
      // ------------------------------------------------------------------
      tl.to(pose, { wingL: -26, tassel: 6, duration: 3.5, ease: 'power1.inOut' }, 48.5);
      tl.to(pose, { wingL: -8, tassel: -3, duration: 3.5, ease: 'power1.inOut' }, 52);
      tl.to(pose, { wingL: -22, tassel: 4, duration: 3.5, ease: 'power1.inOut' }, 55.5);
      tl.to(pose, { blinkY: 0.08, duration: 0.8 }, 53.5);
      tl.to(pose, { blinkY: 1, duration: 0.8 }, 54.3);

      tl.to(pose, { bubbleOpacity: 1, bubbleY: 0, bubbleScale: 1, cueOpacity: 0, duration: 4.5, ease: 'power2.out' }, 47.5);
      tl.to(pose, { welcomeOpacity: 1, welcomeY: 0, duration: 5, ease: 'power2.out' }, 49.5);

      // Gently fade greeting overlays out as the continuous camera begins descending
      tl.to(pose, { bubbleOpacity: 0, bubbleY: -22, duration: 3.5, ease: 'power1.in' }, 57.5);
      tl.to(pose, { welcomeOpacity: 0, welcomeY: 20, duration: 3.5, ease: 'power1.in' }, 57.5);

      // ------------------------------------------------------------------
      // ACT 4 (60 -> 88): CONTINUOUS CAMERA DESCENT DOWN THE EXACT SAME TRUNK
      // ------------------------------------------------------------------
      // First push gently closer to the trunk as we glide below the hollow & branches
      tl.to(
        pose,
        {
          vx: 100,
          vy: 560,
          vw: 1240,
          vh: 706,
          bookShift: 90,
          duration: 13,
          ease: 'power1.inOut',
        },
        60
      );
      // Then continue smoothly down through the engraved trunk & meadow soil line
      tl.to(
        pose,
        {
          vx: 40,
          vy: 1180,
          vw: 1360,
          vh: 774,
          bookShift: 185,
          duration: 15,
          ease: 'power1.inOut',
        },
        73
      );

      // Narrative storybook cards beside the descending trunk
      tl.to(pose, { card1Opacity: 1, card1X: 0, duration: 4.5, ease: 'power2.out' }, 64);
      tl.to(pose, { card1Opacity: 0, card1X: -24, duration: 4, ease: 'power1.in' }, 72);
      tl.to(pose, { card2Opacity: 1, card2X: 0, duration: 4.5, ease: 'power2.out' }, 75);
      tl.to(pose, { card2Opacity: 0, card2X: 24, duration: 4, ease: 'power1.in' }, 83);

      // Sap conduits flow straight down the exact same trunk strictly tied to scroll!
      sapLines.forEach((line, idx) => {
        tl.fromTo(
          line,
          { attr: { 'stroke-dashoffset': 110 + idx * 12 } },
          { attr: { 'stroke-dashoffset': -120 - idx * 10 }, duration: 40 },
          58
        );
      });

      trunkDrops.forEach((drop, idx) => {
        tl.fromTo(
          drop,
          { attr: { transform: 'translate(0 -40)' }, opacity: 0.25 },
          { attr: { transform: `translate(0 ${180 + (idx % 3) * 40})` }, opacity: 0.95, duration: 28 },
          60
        );
      });

      // Engraved Georgian letters light up progressively as camera passes each row
      engravedLetters.forEach((el, idx) => {
        tl.fromTo(
          el,
          { opacity: 0.2 },
          { opacity: 1, duration: 4.5 },
          59 + idx * 2.1
        );
      });

      // ------------------------------------------------------------------
      // ACT 5 (88 -> 100): PASS THROUGH SOIL INTO THE CONNECTED ROOTS!
      // ------------------------------------------------------------------
      tl.to(
        pose,
        {
          vx: 0,
          vy: 1630,
          vw: 1440,
          vh: 820,
          duration: 12,
          ease: 'power2.out',
        },
        88
      );
      tl.to(pose, { rootUiOpacity: 1, rootUiY: 0, duration: 6, ease: 'power2.out' }, 92);
      tl.fromTo(
        rootPills,
        { opacity: 0, attr: { transform: 'translate(0 16)' } },
        { opacity: 1, attr: { transform: 'translate(0 0)' }, stagger: 0.6, duration: 5, ease: 'power2.out' },
        92
      );
    }, section);

    const handleResize = () => {
      ScrollTrigger.refresh();
    };
    window.addEventListener('orientationchange', handleResize);
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('orientationchange', handleResize);
      window.removeEventListener('resize', handleResize);
      ctx.revert();
    };
  }, []);

  function openRoot(key: 'editing' | 'comprehension' | 'terminology' | 'exam' | 'works') {
    if (key === 'exam') {
      onNavigate('exam');
      return;
    }
    onNavigate('library', { libraryTab: key });
  }

  function scrollToCards() {
    const el = document.getElementById('knowledge-roots');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section
      ref={sectionRef}
      id="unified-magical-tree"
      aria-label="PREPEX — ერთი უწყვეტი ცოდნის ხე და პიპო"
      className="relative h-[calc(100vh-4rem)] supports-[height:100dvh]:h-[calc(100dvh-4rem)] min-h-[460px] sm:min-h-[540px] w-full overflow-hidden bg-[#EEF6EB] text-[#213328] select-none"
    >
      {/* Subtle ruled school notebook paper wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 notebook-bg opacity-18"
      />

      {/* ================================================================= */}
      {/* ONE SINGLE CONTINUOUS ILLUSTRATED TREE WORLD (1440 x 2450)        */}
      {/* Branches, Hollow, Trunk, Soil Strata & Roots are 100% connected!  */}
      {/* GPU-composited camera wrapper avoids costly per-frame SVG reflow. */}
      {/* ================================================================= */}
      <div
        ref={cameraRef}
        className="absolute left-0 top-0 h-[2450px] w-[1440px] origin-top-left will-change-transform"
        style={{ backfaceVisibility: 'hidden' }}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 1440 2450"
          width="1440"
          height="2450"
          className="h-[2450px] w-[1440px] block"
          fill="none"
          aria-label="ჯადოსნური ცოდნის ხე ფუღუროდან ფესვებამდე"
        >
        <defs>
          {/* Sky -> sunlit meadow -> soft underground sanctuary gradient */}
          <linearGradient id="oneSkyToGround" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E5F1E3" />
            <stop offset="30%" stopColor="#F5F3E6" />
            <stop offset="68%" stopColor="#E2EEE0" />
            <stop offset="76%" stopColor="#DCECE0" />
            <stop offset="100%" stopColor="#EEF4EB" />
          </linearGradient>

          <radialGradient id="oneSunGlow" cx="74%" cy="8%" r="28%">
            <stop offset="0%" stopColor="#FFF8D6" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#F4E4B4" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#E5F1E3" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="oneMorningRay" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#FFF7D1" stopOpacity="0.6" />
            <stop offset="65%" stopColor="#FFFDF7" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#DCECE0" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="oneHillFar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#C8E0CC" />
            <stop offset="100%" stopColor="#A6CBB0" />
          </linearGradient>
          <linearGradient id="oneHillMid" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#94C5A1" />
            <stop offset="100%" stopColor="#6AA87F" />
          </linearGradient>

          {/* SINGLE UNIFIED BARK GRADIENT SHARED BY BRANCHES, TRUNK, AND ROOTS */}
          <linearGradient id="oneBark" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5B3F2C" />
            <stop offset="32%" stopColor="#846045" />
            <stop offset="66%" stopColor="#9A7254" />
            <stop offset="100%" stopColor="#654732" />
          </linearGradient>

          <radialGradient id="oneHollowDepth" cx="50%" cy="62%" r="60%">
            <stop offset="0%" stopColor="#462F1F" />
            <stop offset="65%" stopColor="#2C1D13" />
            <stop offset="100%" stopColor="#1A100A" />
          </radialGradient>

          <linearGradient id="oneSapGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#DCF2E1" />
            <stop offset="52%" stopColor="#75B891" />
            <stop offset="100%" stopColor="#F8E6AD" />
          </linearGradient>

          <radialGradient id="oneLeafLight" cx="40%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#B8E0C0" />
            <stop offset="68%" stopColor="#75B891" />
            <stop offset="100%" stopColor="#4A8E68" />
          </radialGradient>
          <radialGradient id="oneLeafMid" cx="45%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#86C79A" />
            <stop offset="65%" stopColor="#4B8E67" />
            <stop offset="100%" stopColor="#2D6A49" />
          </radialGradient>
          <radialGradient id="oneLeafDeep" cx="45%" cy="30%" r="74%">
            <stop offset="0%" stopColor="#5CA47B" />
            <stop offset="65%" stopColor="#347653" />
            <stop offset="100%" stopColor="#214C38" />
          </radialGradient>

          <linearGradient id="oneSoilSanctuary" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E4ECDF" />
            <stop offset="48%" stopColor="#EBF2E7" />
            <stop offset="100%" stopColor="#EEF4EB" />
          </linearGradient>

          {/* Exact clip doorway inside the cozy wooden hollow */}
          <clipPath id="oneHollowClip">
            <ellipse cx="635" cy="442" rx="54" ry="70" />
          </clipPath>
        </defs>

        {/* 1. CONTINUOUS BACKGROUND SKY -> MEADOW -> UNDERGROUND */}
        <rect x="0" y="0" width="1440" height="1860" fill="url(#oneSkyToGround)" />
        <rect x="0" y="0" width="1440" height="900" fill="url(#oneSunGlow)" />
        <rect x="0" y="1860" width="1440" height="590" fill="url(#oneSoilSanctuary)" />

        {/* Subtle ruled lines in underground earth backdrop echoing notebook theme */}
        <g stroke="#347653" strokeOpacity="0.06" strokeWidth="1.5">
          {[1960, 2040, 2120, 2200, 2280, 2360].map((ly) => (
            <line key={ly} x1="0" y1={ly} x2="1440" y2={ly} />
          ))}
        </g>

        {/* Morning sun & soft clouds */}
        <circle cx="1090" cy="158" r="88" fill="#FFF8D6" fillOpacity="0.58" />
        <circle cx="1090" cy="158" r="46" fill="#F9E7A8" />
        <g fill="#FFFDF7" opacity="0.72">
          <ellipse cx="290" cy="210" rx="74" ry="24" />
          <ellipse cx="338" cy="196" rx="50" ry="26" />
          <ellipse cx="1220" cy="265" rx="78" ry="22" />
          <ellipse cx="1265" cy="250" rx="46" ry="22" />
        </g>

        {/* Volumetric morning sunbeams */}
        <g ref={raysRef} opacity="0.62">
          <polygon points="910,0 1070,0 740,1780 510,1780" fill="url(#oneMorningRay)" />
          <polygon points="1080,0 1230,0 1020,1780 820,1780" fill="url(#oneMorningRay)" />
          <polygon points="360,0 490,0 240,1780 80,1780" fill="url(#oneMorningRay)" opacity="0.65" />
        </g>

        {/* Distant rolling sage forest hills fading down behind the trunk toward the meadow */}
        <path
          d="M0 1790 V1390 C220 1290 430 1320 620 1380 C840 1290 1080 1295 1440 1390 V1790 H0 Z"
          fill="url(#oneHillFar)"
          opacity="0.72"
        />
        {[120, 215, 325, 1130, 1245, 1345].map((tx, idx) => (
          <g key={tx} opacity={0.5 + (idx % 2) * 0.14}>
            <rect x={tx - 6} y={1285 + (idx % 2) * 28} width="12" height="190" fill="#7C634F" />
            <ellipse
              cx={tx}
              cy={1268 + (idx % 2) * 28}
              rx={46 + (idx % 2) * 14}
              ry={52}
              fill={idx % 2 === 0 ? '#75B891' : '#589B73'}
            />
          </g>
        ))}
        <path
          d="M0 1835 V1585 C260 1515 510 1545 720 1575 C950 1530 1210 1515 1440 1585 V1835 H0 Z"
          fill="url(#oneHillMid)"
          opacity="0.78"
        />

        {/* 2. ONE SINGLE CONTINUOUS ANCIENT TREE (BRANCHES + HOLLOW + TRUNK + ROOTS!) */}
        <g>
          {/* Upper crown left & secondary right branches emerging from the trunk */}
          <path d="M535 265 C395 215, 245 180, 90 115" stroke="#6E4E37" strokeWidth="36" strokeLinecap="round" />
          <path d="M540 265 C395 215, 245 180, 90 115" stroke="#4A3323" strokeWidth="2.5" strokeLinecap="round" opacity="0.3" />
          <path d="M880 215 C1015 162, 1165 130, 1330 82" stroke="#78563E" strokeWidth="34" strokeLinecap="round" />
          <path d="M1060 154 C1135 124, 1210 118, 1280 148" stroke="#856146" strokeWidth="16" strokeLinecap="round" />

          {/* Hanging botanical vine */}
          <g ref={vineRef}>
            <path d="M1045 86 C1054 152, 1036 202, 1044 268" stroke="#3F825C" strokeWidth="3.5" />
            <ellipse cx="1034" cy="182" rx="12" ry="6" transform="rotate(-30 1034 182)" fill="#75B891" />
            <ellipse cx="1054" cy="222" rx="11" ry="5.5" transform="rotate(28 1054 222)" fill="#529B71" />
            <circle cx="1044" cy="272" r="9" fill="#FFFDF7" stroke="#347653" strokeWidth="2" />
            <circle cx="1044" cy="272" r="3.8" fill="#E8C27A" />
          </g>

          {/* Back soil meadow ridge behind the flaring trunk base */}
          <path d="M0 1810 C280 1750, 500 1780, 720 1775 C960 1770, 1200 1748, 1440 1810 V1925 H0 Z" fill="#6AA87F" />

          {/* Main UNBROKEN Trunk & Buttress Flare from y = 0 all the way into y = 2005! */}
          <path
            d="M495 0 H905 C885 200, 875 380, 882 590 C892 840, 868 1120, 895 1420 C915 1620, 965 1780, 1035 1900 C1065 1955, 1035 1995, 960 2008 C880 2020, 815 2005, 720 2008 C625 2005, 560 2020, 480 2008 C405 1995, 375 1955, 405 1900 C475 1780, 525 1620, 545 1420 C572 1120, 548 840, 558 590 C565 380, 555 200, 495 0 Z"
            fill="url(#oneBark)"
            stroke="#4A3323"
            strokeWidth="3.8"
          />

          {/* CONTINUOUS hand-drawn bark grain flowing straight from canopy to root flare */}
          <path d="M565 65 C590 360, 565 760, 595 1190 C612 1460, 565 1740, 475 1985" stroke="#5A3F2B" strokeWidth="6" strokeLinecap="round" opacity="0.52" />
          <path d="M720 80 C705 420, 742 820, 718 1260 C705 1520, 722 1780, 720 1995" stroke="#B48C6B" strokeWidth="4.8" strokeLinecap="round" opacity="0.4" />
          <path d="M838 110 C826 420, 858 840, 834 1280 C824 1520, 875 1760, 962 1985" stroke="#D2E8D5" strokeWidth="4" strokeLinecap="round" opacity="0.32" />

          {/* Flowing green-gold sap conduits connecting branch -> trunk -> roots! */}
          <path
            d="M652 540 C665 820, 622 1140, 646 1460 C662 1680, 625 1860, 590 1985"
            stroke="url(#oneSapGrad)"
            strokeWidth="4.5"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="24 76"
            strokeDashoffset="110"
            className="uni-sap-line"
          />
          <path
            d="M726 480 C710 780, 756 1120, 730 1480 C718 1700, 724 1855, 720 1995"
            stroke="#A8DFBE"
            strokeWidth="3.8"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="20 80"
            strokeDashoffset="122"
            className="uni-sap-line"
          />
          <path
            d="M798 440 C782 780, 822 1140, 796 1490 C780 1700, 822 1860, 850 1985"
            stroke="#F8E6AD"
            strokeWidth="3.4"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="22 78"
            strokeDashoffset="134"
            className="uni-sap-line"
          />

          {/* Scroll-driven glowing sap droplets inside trunk */}
          {[
            { x: 642, y: 780, c: '#75B891' },
            { x: 748, y: 920, c: '#F8E6AD' },
            { x: 695, y: 1120, c: '#A8DFBE' },
            { x: 778, y: 1290, c: '#75B891' },
            { x: 658, y: 1490, c: '#F8E6AD' },
            { x: 742, y: 1650, c: '#A8DFBE' },
          ].map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r="6.5" fill={d.c} className="uni-sap-drop" opacity="0.25" />
          ))}

          {/* Engraved Georgian Letters illuminating sequentially as camera descends the trunk */}
          {ENGRAVED_LETTERS.map((gl, idx) => (
            <text
              key={`${gl.char}-${idx}`}
              x={gl.x}
              y={gl.y}
              fill={gl.c}
              fontSize={gl.size}
              fontWeight="700"
              className="font-editorial uni-engrave-letter"
              style={{ opacity: 0.2 }}
            >
              {gl.char}
            </text>
          ))}

          {/* Floating literary books & quill flanking the exact same trunk */}
          <g ref={bookLeftRef} transform="translate(310 980)">
            <path d="M48 16 C36 8 20 8 6 14 V54 C20 48 36 48 48 56 V16 Z" fill="#FFFDF7" stroke="#347653" strokeWidth="2.4" />
            <path d="M48 16 C60 8 76 8 90 14 V54 C76 48 60 48 48 56 V16 Z" fill="#DCECE0" stroke="#347653" strokeWidth="2.4" />
            <path d="M48 16 V56" stroke="#214C38" strokeWidth="2.4" />
            <text x="20" y="108" fill="#347653" fillOpacity="0.45" fontSize="54" fontWeight="700" className="font-editorial">„“</text>
          </g>
          <g ref={bookRightRef} transform="translate(1070 1180)">
            <path d="M16 68 L48 14 C62 12 68 20 62 34 L34 62 Z" fill="#E8C27A" stroke="#214C38" strokeWidth="2.2" />
            <path d="M16 68 L48 26" stroke="#214C38" strokeWidth="2" strokeLinecap="round" />
            <text x="16" y="128" fill="#C98A2E" fillOpacity="0.48" fontSize="56" fontWeight="700" className="font-editorial">§</text>
          </g>

          {/* Warm cream-tan soil strata hugging the EXACT flaring trunk base */}
          <path d="M0 1852 C240 1812, 415 1838, 495 1834 C465 1882, 430 1922, 415 1965 H0 Z" fill="#D9CBB0" />
          <path d="M945 1834 C1025 1838, 1200 1812, 1440 1852 V1965 H1025 C1010 1922, 975 1882, 945 1834 Z" fill="#D9CBB0" />
          <path d="M0 1906 C280 1875, 420 1898, 445 1896 C430 1940, 412 1972, 422 2005 H0 Z" fill="#E8E1CF" />
          <path d="M995 1896 C1020 1898, 1160 1875, 1440 1906 V2005 H1018 C1028 1972, 1010 1940, 995 1896 Z" fill="#E8E1CF" />

          {/* Tiny meadow wildflowers resting cleanly on the grass ridge */}
          <g transform="translate(178 1764)">
            <rect x="8" y="16" width="5" height="18" rx="2" fill="#347653" />
            <circle cx="10.5" cy="12" r="9" fill="#FFFDF7" stroke="#347653" strokeWidth="1.6" />
            <circle cx="10.5" cy="12" r="3.5" fill="#E8C27A" />
          </g>
          <g transform="translate(1248 1760)">
            <rect x="9" y="16" width="5" height="20" rx="2" fill="#347653" />
            <circle cx="11.5" cy="12" r="8.5" fill="#F9E7A8" stroke="#C98A2E" strokeWidth="1.5" />
          </g>

          {/* 5 CONTINUOUS UNDERGROUND ROOTS GROWING RIGHT OUT OF THE EXACT SAME TRUNK */}
          {ROOT_NODES.map((r) => {
            const isHot = activeRoot === r.key;
            return (
              <g
                key={r.key}
                className="cursor-pointer"
                onMouseEnter={() => onActiveRootChange(r.key)}
                onMouseLeave={() => onActiveRootChange(null)}
                onClick={() => openRoot(r.key)}
              >
                <path d={r.path} stroke="transparent" strokeWidth="52" strokeLinecap="round" />
                {/* Bark root outline matching trunk */}
                <path
                  d={r.path}
                  stroke="#4A3323"
                  strokeWidth={isHot ? 36 : 29}
                  strokeLinecap="round"
                  className="transition-all duration-200"
                />
                {/* Identical warm bark fill */}
                <path
                  d={r.path}
                  stroke="#7D5A41"
                  strokeWidth={isHot ? 29 : 22}
                  strokeLinecap="round"
                  className="transition-all duration-200"
                />
                {/* Glowing green/gold sap vein */}
                <path
                  d={r.path}
                  stroke={r.color}
                  strokeWidth={isHot ? 8 : 4.5}
                  strokeOpacity={isHot ? 1 : 0.78}
                  strokeLinecap="round"
                  className="transition-all duration-200"
                />
                <circle cx={r.tipX} cy={r.tipY} r={isHot ? 15 : 10} fill={r.color} className="transition-all duration-200" />
                <circle cx={r.tipX} cy={r.tipY} r={isHot ? 6.5 : 4} fill="#FFFDF7" />

                {/* Interactive Georgian pill label anchored on the root */}
                <g className="uni-root-pill" style={{ opacity: 0 }}>
                  <rect
                    x={r.pillX - 88}
                    y={r.pillY - 19}
                    width="176"
                    height="38"
                    rx="14"
                    fill="#FFFDF7"
                    stroke={isHot ? r.color : '#C6D8C3'}
                    strokeWidth={isHot ? 2.6 : 1.8}
                  />
                  <circle cx={r.pillX - 66} cy={r.pillY} r="5.5" fill={r.color} />
                  <text
                    x={r.pillX + 8}
                    y={r.pillY + 4.5}
                    textAnchor="middle"
                    fill="#214C38"
                    fontSize="13.5"
                    fontWeight="700"
                  >
                    {r.label}
                  </text>
                </g>
              </g>
            );
          })}

          {/* ============================================================== */}
          {/* COZY WOODEN TREE HOLLOW ON THE EXACT SAME TRUNK (635, 442)     */}
          {/* ============================================================== */}
          <ellipse cx="635" cy="442" rx="66" ry="84" fill="#4A3222" />
          <ellipse cx="635" cy="442" rx="58" ry="76" fill="#9E7657" />
          <ellipse cx="635" cy="442" rx="54" ry="70" fill="url(#oneHollowDepth)" />
          <path
            d="M576 410 C570 448 576 490 598 518 M692 400 C700 445 692 490 668 520"
            stroke="#B78E6B"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M586 382 C604 364 666 364 684 382 C670 388 654 382 635 390 C616 382 600 388 586 382 Z"
            fill="#6AA87F"
          />

          {/* Main Foreground Perch Branch growing right out of trunk shoulder (865, 432) */}
          <g ref={branchRef}>
            <path
              d="M865 432 C970 412 1085 408 1225 368"
              stroke="#4A3323"
              strokeWidth="35"
              strokeLinecap="round"
            />
            <path
              d="M865 432 C970 412 1085 408 1225 368"
              stroke="#6C4E37"
              strokeWidth="29"
              strokeLinecap="round"
            />
            <path
              d="M880 420 C980 400 1090 396 1215 358"
              stroke="#A8D5B4"
              strokeWidth="4.5"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path d="M1070 400 C1098 370 1126 352 1158 340" stroke="#78563E" strokeWidth="7" strokeLinecap="round" />
            <circle cx="1162" cy="336" r="10" fill="#FFFDF7" stroke="#75B891" strokeWidth="2" />
            <circle cx="1162" cy="336" r="4" fill="#E8C27A" />
            <circle cx="1178" cy="350" r="8" fill="#DCECE0" stroke="#347653" strokeWidth="1.6" />
            <ellipse cx="1122" cy="366" rx="18" ry="9" transform="rotate(-24 1122 366)" fill="#529B71" />
            <ellipse cx="1202" cy="378" rx="22" ry="11" transform="rotate(14 1202 378)" fill="#347653" />
          </g>

          {/* PIPO INSIDE THE HOLLOW (clipped until t = 24) */}
          <g clipPath="url(#oneHollowClip)">
            <g ref={pipoInWrapRef} transform="translate(635 562) rotate(0) scale(0.72)">
              <PipoExactRig prefix="in" />
            </g>
          </g>

          {/* Wooden lower lip sill so Pipo visibly peers over the rim */}
          <path
            d="M582 476 C608 518 662 518 688 476 C686 510 664 524 635 524 C606 524 584 510 582 476 Z"
            fill="#6E4F38"
            stroke="#4A3323"
            strokeWidth="2.2"
          />

          {/* PIPO OUTSIDE THE HOLLOW (seamless swap at t = 24) */}
          <g ref={pipoOutWrapRef} transform="translate(635 446) rotate(0) scale(0.82)" style={{ opacity: 0 }}>
            <PipoExactRig prefix="out" />
          </g>
        </g>

        {/* 3. LUSH GREEN & SAGE CANOPY CLUSTERS CROWNING THE EXACT SAME TRUNK */}
        <g ref={canopyLeftRef}>
          <ellipse cx="185" cy="96" rx="215" ry="126" fill="url(#oneLeafDeep)" />
          <ellipse cx="445" cy="40" rx="225" ry="118" fill="url(#oneLeafMid)" />
          <ellipse cx="645" cy="65" rx="185" ry="104" fill="url(#oneLeafLight)" />
        </g>
        <g ref={canopyRightRef}>
          <ellipse cx="865" cy="42" rx="205" ry="108" fill="url(#oneLeafMid)" />
          <ellipse cx="1095" cy="54" rx="195" ry="102" fill="url(#oneLeafLight)" opacity="0.95" />
          <ellipse cx="1315" cy="100" rx="215" ry="128" fill="url(#oneLeafDeep)" />
        </g>
        </svg>
      </div>

      {/* Scroll Progress Hairline */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-[#DCECE0]/60">
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-[#347653]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Pure Georgian Stage Cue (no bounce/infinite loops) */}
      <div
        ref={cueRef}
        className="pointer-events-none absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 w-full max-w-[calc(100vw-1.5rem)] flex justify-center"
      >
        <div className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full border border-[#C6D8C3] bg-[#FFFDF7]/94 px-3.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold text-[#214C38] backdrop-blur-sm shadow-sm text-center whitespace-normal sm:whitespace-nowrap leading-tight">
          <span>{STAGE_CAPTIONS[captionIdx]}</span>
          <ArrowDown size={13} className="text-[#347653] shrink-0" />
        </div>
      </div>

      {/* ACT 3: Georgian Greeting Speech Bubble positioned beside Pipo on branch */}
      <div
        ref={bubbleRef}
        style={{ opacity: 0, transform: 'translate3d(0, 18px, 0) scale(0.85)' }}
        className="pointer-events-none absolute inset-x-3 mx-auto top-[6%] sm:inset-x-auto sm:mx-0 sm:right-[34%] sm:top-[17%] z-30 max-w-[min(92vw,310px)] sm:max-w-[320px] px-1 sm:px-2"
      >
        <div className="relative rounded-3xl bg-[#FFFDF7] px-4 py-2.5 sm:px-5 sm:py-3.5 text-center shadow-[0_18px_38px_rgba(33,76,56,0.2)] border-2 border-[#347653]/75">
          <p className="font-editorial text-[clamp(0.82rem,3.4vw,1rem)] font-bold leading-snug text-[#1D4632]">
            „მოგესალმები! მზად ხარ ცოდნის სამყაროში სამოგზაუროდ?“
          </p>
          <span
            aria-hidden="true"
            className="hidden sm:block absolute -right-2.5 bottom-6 h-4 w-4 rotate-45 bg-[#FFFDF7] border-r-2 border-t-2 border-[#347653]/75"
          />
        </div>
      </div>

      {/* ACT 3: PREPEX Logo, Headline & Actions over the sunlit full-tree frame */}
      <div
        ref={welcomePanelRef}
        style={{ opacity: 0, transform: 'translate3d(0, 28px, 0)' }}
        className={`absolute inset-x-0 bottom-5 sm:bottom-9 z-30 mx-auto flex max-w-4xl flex-col items-center px-3 sm:px-4 text-center ${
          welcomeInteractive ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div className="mb-2 sm:mb-2.5 inline-flex items-center gap-2 rounded-2xl border border-[#C6D8C3] bg-[#FFFDF7]/94 px-3.5 py-1 sm:px-4 sm:py-1.5 backdrop-blur-md shadow-sm">
          <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-white p-0.5 border border-[#DCE6DA]">
            <PrepexLogo size={22} />
          </span>
          <span className="font-editorial text-sm sm:text-base font-bold tracking-wider text-[#214C38]">
            {firstName ? `${firstName} · PREPEX` : 'PREPEX'}
          </span>
        </div>

        <h1
          className="font-editorial text-[clamp(1.45rem,5.5vw,3rem)] font-bold leading-tight text-[#1E3B2B] drop-shadow-[0_2px_14px_rgba(255,253,247,0.95)]"
          style={{ textWrap: 'balance' }}
        >
          ჩამოდი <span className="text-[#347653]">ცოდნის ხის</span> ფესვებამდე
        </h1>

        <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3 w-full max-w-md sm:max-w-none">
          <button
            type="button"
            onClick={onStartLearning}
            className="prepex-cta-3d inline-flex items-center justify-center gap-2 rounded-xl px-5 sm:px-7 py-2.5 sm:py-3 text-xs sm:text-base font-bold whitespace-nowrap"
          >
            <Sparkles size={15} />
            დაიწყე სწავლა
          </button>
          <button
            type="button"
            onClick={onOpenExam}
            className="prepex-cta-3d-light rounded-xl border border-[#C6D8C3] px-4 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-base font-bold whitespace-nowrap"
          >
            გამოცდის სიმულაცია
          </button>
          {onResumeLast && lastOpenedLabel && (
            <button
              type="button"
              onClick={onResumeLast}
              className="paper-card inline-flex items-center justify-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-[#214C38] hover:border-[#347653] transition max-w-full"
            >
              <Play size={13} fill="currentColor" className="text-[#347653] shrink-0" />
              <span className="truncate max-w-[190px] sm:max-w-[250px]">{lastOpenedLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* ACT 4: Subtle narrative cream cards passing beside the EXACT SAME descending trunk (visible on ALL screens) */}
      <div
        ref={trunkCard1Ref}
        style={{ opacity: 0, transform: 'translate3d(-28px, 0, 0)' }}
        className="pointer-events-none absolute left-3 right-3 bottom-16 mx-auto max-w-[330px] sm:bottom-auto sm:left-6 sm:right-auto sm:mx-0 lg:left-12 sm:top-[28%] z-30 paper-card sm:max-w-xs rounded-2xl sm:rounded-3xl p-4 sm:p-5 text-left"
      >
        <p className="text-[11px] sm:text-xs font-bold tracking-[0.15em] text-[#347653] mb-1">ცოდნის ხე</p>
        <h2 className="font-editorial text-[clamp(1rem,4vw,1.25rem)] font-bold leading-snug text-[#214C38]">
          იგივე ხის ტანი, ფუღუროდან სიღრმეში
        </h2>
        <p className="mt-1.5 text-[11px] sm:text-xs leading-relaxed text-[#4F6256]">
          ქართული ასოები და მანათობელი მწვანე ნაკადი პირდაპირ მიწისქვეშა ფესვებამდე მიგიძღვება.
        </p>
      </div>

      <div
        ref={trunkCard2Ref}
        style={{ opacity: 0, transform: 'translate3d(28px, 0, 0)' }}
        className="pointer-events-none absolute left-3 right-3 bottom-16 mx-auto max-w-[330px] sm:bottom-auto sm:left-auto sm:right-6 sm:mx-0 lg:right-12 sm:top-[42%] z-30 paper-card sm:max-w-xs rounded-2xl sm:rounded-3xl p-4 sm:p-5 text-left sm:text-right"
      >
        <p className="text-[11px] sm:text-xs font-bold tracking-[0.15em] text-[#C98A2E] mb-1">მიწისქვეშა გზა</p>
        <h3 className="font-editorial text-[clamp(1rem,4vw,1.25rem)] font-bold leading-snug text-[#214C38]">
          ყოველი ფესვი სწავლის ცალკე სამყაროა
        </h3>
        <p className="mt-1.5 text-[11px] sm:text-xs leading-relaxed text-[#4F6256]">
          ნიადაგის ქვეშ გადაგეშლება ოთხი მთავარი ფესვი და ცენტრალური ბიბლიოთეკის მთავარი ფესვი.
        </p>
      </div>

      {/* ACT 5: Quiet Underground Sanctuary Heading anchored above the connected roots */}
      <div
        ref={rootHeaderRef}
        style={{ opacity: 0, transform: 'translate3d(0, 18px, 0)' }}
        className="pointer-events-none absolute inset-x-0 top-4 sm:top-9 bottom-12 sm:bottom-auto z-30 mx-auto flex max-w-2xl flex-col items-center justify-between sm:justify-start px-3 sm:px-4 text-center"
      >
        <div>
          <p className="text-[11px] sm:text-xs font-bold tracking-[0.2em] text-[#347653]">ცოდნის ფესვები</p>
          <h2
            className="font-editorial mt-1 sm:mt-1.5 text-[clamp(1.35rem,5vw,2.25rem)] font-bold text-[#214C38]"
            style={{ textWrap: 'balance' }}
          >
            აირჩიე შენი <span className="text-[#347653]">ფესვი</span>
          </h2>
          <button
            type="button"
            onClick={scrollToCards}
            className="pointer-events-auto mt-2 sm:mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#BBD4BF] bg-[#FFFDF7]/92 px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-[#214C38] hover:border-[#347653] transition shadow-xs"
          >
            <span>დეტალური სამყაროების ნახვა</span>
            <ArrowDown size={12} />
          </button>
        </div>

        {/* Crisp, readable & thumb-friendly interactive root pills on mobile screens (SVG labels stay visible above) */}
        <div className="md:hidden pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 w-full max-w-sm pb-1">
          {ROOT_NODES.map((r) => {
            const isHot = activeRoot === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => openRoot(r.key)}
                onFocus={() => onActiveRootChange(r.key)}
                onBlur={() => onActiveRootChange(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFDF7]/95 border px-2.5 py-1.5 text-[11px] font-bold text-[#214C38] shadow-xs transition active:scale-[0.98]"
                style={{ borderColor: isHot ? r.color : '#C6D8C3' }}
              >
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
