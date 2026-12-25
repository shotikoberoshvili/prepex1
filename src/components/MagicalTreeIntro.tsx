import React, { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, Play, Sparkles } from 'lucide-react';
import { PrepexLogo } from './BrandAssets';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

interface MagicalTreeIntroProps {
  firstName?: string | null;
  lastOpenedLabel?: string | null;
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
  'პიპო ტოტზე მოკალათდა — განაგრძე ფესვებისკენ',
];

const POLLEN_POSITIONS = [
  { x: 16, y: 64, s: 6, c: '#F0D58C', dx: 18, dy: -46 },
  { x: 26, y: 40, s: 7, c: '#A8DFBE', dx: -14, dy: -38 },
  { x: 34, y: 72, s: 5, c: '#75B891', dx: 22, dy: -52 },
  { x: 44, y: 30, s: 6, c: '#F0D58C', dx: -18, dy: -30 },
  { x: 54, y: 56, s: 7, c: '#DDEBDD', dx: 14, dy: -44 },
  { x: 66, y: 68, s: 7, c: '#F0D58C', dx: -16, dy: -48 },
  { x: 74, y: 38, s: 6, c: '#75B891', dx: 20, dy: -36 },
  { x: 84, y: 54, s: 7, c: '#A8DFBE', dx: -12, dy: -42 },
];

const DRIFTING_LEAVES = [
  { x: 18, y: 14, rot: -20, fill: '#347653', dx: 95, dy: 160, dr: 65 },
  { x: 42, y: 8, rot: 14, fill: '#75B891', dx: -70, dy: 190, dr: -58 },
  { x: 66, y: 15, rot: -35, fill: '#A8DFBE', dx: 82, dy: 150, dr: 74 },
  { x: 84, y: 10, rot: 22, fill: '#E8C27A', dx: -85, dy: 175, dr: -68 },
  { x: 30, y: 20, rot: 8, fill: '#4E9970', dx: 64, dy: 135, dr: 52 },
];

/**
 * Exact original PREPEX PIPO owl mascot SVG group (zero redesign).
 * All sub-parts expose refs/classes controlled purely by scroll position
 * — NO CSS infinite loops, NO autoplay.
 */
function PipoExactRig({
  prefix,
}: {
  prefix: 'in' | 'out';
}) {
  return (
    <g>
      <circle
        className={`pipo-aura-${prefix}`}
        cx="0"
        cy="0"
        r="58"
        fill="#FFFDF7"
        fillOpacity="0.22"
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

      {/* Left wing pivoted near shoulder */}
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

      {/* Right wing pivoted near shoulder */}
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

      {/* Feet */}
      <ellipse cx="-11" cy="36" rx="6.2" ry="3.4" fill="#C98A2E" />
      <ellipse cx="11" cy="36" rx="6.2" ry="3.4" fill="#C98A2E" />

      {/* Ear tufts */}
      <path d="M-25 -18L-18 -34L-8 -24" fill="#2C3E30" />
      <path d="M25 -18L18 -34L8 -24" fill="#2C3E30" />

      {/* Cream belly & face */}
      <ellipse cx="0" cy="5.5" rx="31" ry="29" fill="#F4F7F4" />
      <ellipse cx="0" cy="18" rx="18.5" ry="12.5" fill="#FFFFFF" fillOpacity="0.68" />

      {/* Graduation mortarboard cap */}
      <path d="M0 -41L31 -29.5L0 -18L-31 -29.5L0 -41Z" fill="#2C3E30" />
      <path d="M-19 -25V-18C-19 -15.5 -10 -13 0 -13C10 -13 19 -15.5 19 -18V-25" fill="#26372A" />

      {/* Tassel pivoted at cap corner */}
      <g className={`pipo-tassel-${prefix}`}>
        <path d="M27 -28.5V-14" stroke="#E8C27A" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="27" cy="-12.5" r="3.4" fill="#E8C27A" />
      </g>

      {/* Iconic round scholar glasses */}
      <circle cx="-12.5" cy="1.5" r="11.2" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
      <circle cx="12.5" cy="1.5" r="11.2" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
      <line x1="-1.3" y1="1.5" x2="1.3" y2="1.5" stroke="#46604B" strokeWidth="3.5" />

      {/* Cheeks */}
      <ellipse cx="-25" cy="11" rx="4.2" ry="2.2" fill="#E8B9A0" fillOpacity="0.52" />
      <ellipse cx="25" cy="11" rx="4.2" ry="2.2" fill="#E8B9A0" fillOpacity="0.52" />

      {/* Scroll-controlled pupils + eyelids for natural blink */}
      <g className={`pipo-pupils-${prefix}`}>
        <g className={`pipo-blink-${prefix}`}>
          <circle cx="-11.5" cy="1.5" r="4.6" fill="#1F2D22" />
          <circle cx="11.5" cy="1.5" r="4.6" fill="#1F2D22" />
          <circle cx="-9.8" cy="-0.2" r="1.4" fill="#FFFFFF" />
          <circle cx="13.2" cy="-0.2" r="1.4" fill="#FFFFFF" />
        </g>
      </g>

      {/* Beak & smile */}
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
 * 100% SCROLL-CONTROLLED MAGICAL TREE HOLLOW OPENING.
 * Bound strictly to scroll position via GSAP ScrollTrigger (pin: true, scrub: true).
 *
 * - Initial state (scroll = 0): Pipo is completely hidden inside the hollow.
 * - Scroll down: eyes -> looks left/right -> blinks -> fully emerges -> climbs branch -> settles & greets in Georgian.
 * - Scroll up: reverses every single movement seamlessly back inside the hollow.
 * - Scroll stop: freezes Pipo and every element at the exact current frame.
 */
export function MagicalTreeIntro({
  firstName,
  lastOpenedLabel,
  onStartLearning,
  onOpenExam,
  onResumeLast,
}: MagicalTreeIntroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const pipoInWrapRef = useRef<SVGGElement>(null);
  const pipoOutWrapRef = useRef<SVGGElement>(null);
  const branchRef = useRef<SVGGElement>(null);
  const canopyLeftRef = useRef<SVGGElement>(null);
  const canopyRightRef = useRef<SVGGElement>(null);
  const raysRef = useRef<SVGGElement>(null);
  const vineRef = useRef<SVGGElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const welcomePanelRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  const [captionIdx, setCaptionIdx] = useState(0);
  const [actionsInteractive, setActionsInteractive] = useState(false);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const camera = cameraRef.current;
    const pipoInWrap = pipoInWrapRef.current;
    const pipoOutWrap = pipoOutWrapRef.current;
    if (!section || !camera || !pipoInWrap || !pipoOutWrap) return;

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
      const pollenEls = q('.scroll-pollen');
      const leafEls = q('.scroll-leaf');

      // Single authoritative scroll-scrubbed pose state
      const pose = {
        px: 405,
        py: 562, // completely below hollow lower clip rim (512)
        pScale: 0.72,
        pRot: 0,
        outside: 0, // 0 = clipped inside hollow, 1 = fully outside in daylight
        pupilX: 0,
        blinkY: 1,
        wingL: 0,
        wingR: 0,
        tassel: -4,
        aura: 0.14,
        branchY: 0,
        branchRot: 0,
        camScale: 1.92,
        camX: 20, // percent
        camY: -3, // percent
        canopyX: 0,
        rayX: 0,
        vineRot: 0,
        leafProg: 0,
        bubbleOpacity: 0,
        bubbleY: 22,
        bubbleScale: 0.84,
        welcomeOpacity: 0,
        welcomeY: 32,
        cueOpacity: 1,
        prog: 0,
      };

      let lastIdx = -1;
      let lastInteractive = false;

      const applyPose = () => {
        // Camera zoom & pan (origin anchored on wooden hollow: 28% 54%)
        camera.style.transform = `translate3d(${pose.camX.toFixed(2)}%, ${pose.camY.toFixed(2)}%, 0) scale(${pose.camScale.toFixed(4)})`;

        // Exact pixel-identical SVG transform for Pipo (no browser transformOrigin quirks)
        const pipoTf = `translate(${pose.px.toFixed(2)} ${pose.py.toFixed(2)}) rotate(${pose.pRot.toFixed(2)}) scale(${pose.pScale.toFixed(4)})`;
        const isOut = pose.outside >= 0.5;
        pipoInWrap.setAttribute('transform', pipoTf);
        pipoInWrap.style.opacity = isOut ? '0' : '1';
        pipoOutWrap.setAttribute('transform', pipoTf);
        pipoOutWrap.style.opacity = isOut ? '1' : '0';

        // Wings (shoulder pivots: left -31, 5; right 31, 5)
        const wLTf = `rotate(${pose.wingL.toFixed(2)} -31 5)`;
        const wRTf = `rotate(${pose.wingR.toFixed(2)} 31 5)`;
        wingLIn.forEach((el) => el.setAttribute('transform', wLTf));
        wingLOut.forEach((el) => el.setAttribute('transform', wLTf));
        wingRIn.forEach((el) => el.setAttribute('transform', wRTf));
        wingROut.forEach((el) => el.setAttribute('transform', wRTf));

        // Tassel pivot at mortarboard corner (27, -28.5)
        const tasTf = `rotate(${pose.tassel.toFixed(2)} 27 -28.5)`;
        tasselIn.forEach((el) => el.setAttribute('transform', tasTf));
        tasselOut.forEach((el) => el.setAttribute('transform', tasTf));

        // Pupils look left & right strictly with scroll
        const pupTf = `translate(${pose.pupilX.toFixed(2)} 0)`;
        pupilsIn.forEach((el) => el.setAttribute('transform', pupTf));
        pupilsOut.forEach((el) => el.setAttribute('transform', pupTf));

        // Natural blink scrubbed across eye line (y = 1.5)
        const by = Math.max(0.08, Math.min(1, pose.blinkY));
        const blinkTf = `translate(0 ${(1.5 * (1 - by)).toFixed(2)}) scale(1 ${by.toFixed(3)})`;
        blinkIn.forEach((el) => el.setAttribute('transform', blinkTf));
        blinkOut.forEach((el) => el.setAttribute('transform', blinkTf));

        // Subtle warm halo as Pipo steps into sunlight
        const auraVal = pose.aura.toFixed(2);
        auraIn.forEach((el) => el.setAttribute('fill-opacity', auraVal));
        auraOut.forEach((el) => el.setAttribute('fill-opacity', auraVal));

        // Branch soft bounce when Pipo lands
        if (branchRef.current) {
          branchRef.current.setAttribute(
            'transform',
            `translate(0 ${pose.branchY.toFixed(2)}) rotate(${pose.branchRot.toFixed(2)} 485 440)`
          );
        }

        // Scroll-coupled subtle canopy, sunbeam, and vine parallax (freezes when stopped)
        if (canopyLeftRef.current) {
          canopyLeftRef.current.setAttribute('transform', `translate(${(-pose.canopyX).toFixed(2)} 0)`);
        }
        if (canopyRightRef.current) {
          canopyRightRef.current.setAttribute('transform', `translate(${pose.canopyX.toFixed(2)} 0)`);
        }
        if (raysRef.current) {
          raysRef.current.setAttribute('transform', `translate(${pose.rayX.toFixed(2)} 0)`);
        }
        if (vineRef.current) {
          vineRef.current.setAttribute('transform', `rotate(${pose.vineRot.toFixed(2)} 1005 78)`);
        }

        // Scroll-driven pollen & drifting leaves (no infinite loops!)
        pollenEls.forEach((el, idx) => {
          const p = POLLEN_POSITIONS[idx];
          if (!p) return;
          (el as HTMLElement).style.transform = `translate3d(${(p.dx * pose.leafProg).toFixed(1)}px, ${(p.dy * pose.leafProg).toFixed(1)}px, 0)`;
        });
        leafEls.forEach((el, idx) => {
          const lf = DRIFTING_LEAVES[idx];
          if (!lf) return;
          (el as HTMLElement).style.transform = `translate3d(${(lf.dx * pose.leafProg).toFixed(1)}px, ${(lf.dy * pose.leafProg).toFixed(1)}px, 0) rotate(${(lf.rot + lf.dr * pose.leafProg).toFixed(1)}deg)`;
        });

        // Speech bubble & welcome controls
        if (bubbleRef.current) {
          bubbleRef.current.style.opacity = pose.bubbleOpacity.toFixed(3);
          bubbleRef.current.style.transform = `translate3d(0, ${pose.bubbleY.toFixed(1)}px, 0) scale(${pose.bubbleScale.toFixed(3)})`;
        }
        if (welcomePanelRef.current) {
          welcomePanelRef.current.style.opacity = pose.welcomeOpacity.toFixed(3);
          welcomePanelRef.current.style.transform = `translate3d(0, ${pose.welcomeY.toFixed(1)}px, 0)`;
        }
        if (cueRef.current) {
          cueRef.current.style.opacity = pose.cueOpacity.toFixed(3);
        }
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${pose.prog.toFixed(4)})`;
        }

        // Only update React state when discrete stage caption index or button interactivity flips
        const nextIdx =
          pose.prog < 0.1
            ? 0
            : pose.prog < 0.25
              ? 1
              : pose.prog < 0.44
                ? 2
                : pose.prog < 0.62
                  ? 3
                  : pose.prog < 0.8
                    ? 4
                    : 5;
        if (nextIdx !== lastIdx) {
          lastIdx = nextIdx;
          setCaptionIdx(nextIdx);
        }
        const canInteract = pose.welcomeOpacity > 0.45;
        if (canInteract !== lastInteractive) {
          lastInteractive = canInteract;
          setActionsInteractive(canInteract);
        }
      };

      // Paint exact initial state immediately before any scrolling occurs
      applyPose();

      // Master reversible GSAP timeline (total duration = 100 normalized units)
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate: applyPose,
        scrollTrigger: {
          trigger: section,
          start: 'top 64px', // aligns cleanly right under sticky h-16 navbar
          end: '+=3600',
          pin: true,
          scrub: true, // exact frame freeze when user stops scrolling!
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      // Global ambient progress across entire pinned scroll (freezes instantly when user stops)
      tl.to(pose, { prog: 1, leafProg: 1, canopyX: 18, rayX: -24, vineRot: 3.5, duration: 100 }, 0);

      // Beat 1 (0 -> 8): Quiet initial hold — Pipo remains COMPLETELY hidden inside the hollow
      tl.to(pose, { cueOpacity: 0.72, duration: 8 }, 0);

      // Beat 2 (8 -> 24): Pipo slowly raises eyes above the curved bark sill & blinks
      tl.to(
        pose,
        {
          py: 500,
          pScale: 0.76,
          camScale: 1.82,
          camX: 18.5,
          camY: -2.2,
          aura: 0.18,
          tassel: 3,
          duration: 14,
          ease: 'power1.out',
        },
        8
      );
      tl.to(pose, { blinkY: 0.08, duration: 1.6 }, 19);
      tl.to(pose, { blinkY: 1, duration: 1.6 }, 20.6);

      // Beat 3 (24 -> 44): Head emerges inside hollow, looks left then right curiously & blinks
      tl.to(
        pose,
        {
          py: 446,
          pScale: 0.82,
          camScale: 1.62,
          camX: 14.5,
          camY: -1.4,
          aura: 0.25,
          duration: 12,
          ease: 'power1.inOut',
        },
        24
      );
      // Look left
      tl.to(pose, { pupilX: -2.3, pRot: -6, tassel: 8, duration: 4.5, ease: 'sine.inOut' }, 29);
      // Look right
      tl.to(pose, { pupilX: 2.3, pRot: 6, tassel: -7, duration: 5.5, ease: 'sine.inOut' }, 33.5);
      // Blink & center ready to step out (exactly x:405, y:446, scale:0.82, rot:0!)
      tl.to(pose, { blinkY: 0.08, duration: 1.3 }, 39.2);
      tl.to(pose, { blinkY: 1, duration: 1.3 }, 40.5);
      tl.to(pose, { pupilX: 0, pRot: 0, tassel: -2, duration: 5, ease: 'sine.inOut' }, 39);

      // Exact mathematically seamless doorway handoff at t = 44 (fits 100% inside clip & above sill)
      tl.set(pose, { outside: 1 }, 44);

      // Beat 4 (44 -> 62): Full Pipo visibly emerges COMPLETELY OUT of the hollow into daylight
      tl.to(
        pose,
        {
          px: 418,
          py: 400,
          pScale: 0.9,
          pRot: -4,
          wingL: -22,
          wingR: 16,
          tassel: 9,
          aura: 0.34,
          camScale: 1.4,
          camX: 9.5,
          camY: -0.2,
          duration: 10,
          ease: 'power1.out',
        },
        44
      );
      tl.to(
        pose,
        {
          px: 432,
          py: 412,
          pScale: 0.92,
          pRot: 5,
          wingL: -8,
          wingR: 6,
          tassel: -4,
          duration: 8,
          ease: 'power1.inOut',
        },
        54
      );

      // Beat 5 (62 -> 80): Climbs/arcs cleanly onto the nearby tree branch & settles with branch dip
      tl.to(
        pose,
        {
          px: 515,
          py: 342,
          pScale: 0.96,
          pRot: 11,
          wingL: -28,
          wingR: 26,
          tassel: -12,
          camScale: 1.2,
          camX: 4,
          camY: 0.5,
          duration: 8,
          ease: 'power1.out',
        },
        62
      );
      tl.to(
        pose,
        {
          px: 592,
          py: 326,
          pScale: 1.0,
          pRot: -5,
          wingL: -18,
          wingR: 18,
          tassel: 10,
          camScale: 1.08,
          camX: 1,
          camY: 0,
          duration: 5.5,
          ease: 'sine.inOut',
        },
        70
      );
      tl.to(
        pose,
        {
          px: 650,
          py: 366,
          pScale: 1.02,
          pRot: 0,
          wingL: 0,
          wingR: 0,
          tassel: -3,
          aura: 0.44,
          camScale: 1.02,
          camX: 0,
          camY: 0,
          duration: 4.5,
          ease: 'power2.in',
        },
        75.5
      );
      // Soft wooden branch dip right after Pipo's feet touch the branch (zero overlap)
      tl.to(pose, { branchY: 9, branchRot: 0.7, py: 375, duration: 2.0, ease: 'power1.out' }, 80.0);
      tl.to(pose, { branchY: 0, branchRot: 0, py: 366, duration: 2.8, ease: 'power1.inOut' }, 82.0);

      // Beat 6 (80 -> 96): Pipo sits comfortably waving, Georgian greeting & PREPEX intro appear
      tl.to(pose, { wingL: -24, tassel: 6, duration: 4.5, ease: 'sine.inOut' }, 81);
      tl.to(pose, { wingL: -8, tassel: -3, duration: 4, ease: 'sine.inOut' }, 85.5);
      tl.to(pose, { wingL: -22, tassel: 4, duration: 4, ease: 'sine.inOut' }, 89.5);
      tl.to(pose, { blinkY: 0.08, duration: 1.2 }, 87);
      tl.to(pose, { blinkY: 1, duration: 1.2 }, 88.2);
      tl.to(
        pose,
        {
          bubbleOpacity: 1,
          bubbleY: 0,
          bubbleScale: 1,
          cueOpacity: 0,
          duration: 6,
          ease: 'power2.out',
        },
        81.5
      );
      tl.to(
        pose,
        {
          welcomeOpacity: 1,
          welcomeY: 0,
          duration: 7,
          ease: 'power2.out',
        },
        85
      );

      // Final gentle hold (96 -> 100) before releasing directly into the trunk descent!
      tl.to(pose, { wingL: -18, duration: 4 }, 96);
    }, section);

    return () => ctx.revert();
  }, []);

  function scrollToTrunk() {
    const el = document.getElementById('tree-trunk');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <section
      ref={sectionRef}
      id="magical-hollow-scene"
      aria-label="PREPEX — სქროლზე მართვადი ცოდნის ხე და პიპო"
      className="relative h-[calc(100vh-4rem)] min-h-[540px] w-full overflow-hidden bg-[#EEF6EB] text-[#213328] select-none"
    >
      {/* Subtle ruled school notebook paper wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 notebook-bg opacity-35 mix-blend-multiply"
      />

      {/* Full-screen scroll-controlled forest camera stage */}
      <div
        ref={cameraRef}
        className="absolute inset-0 origin-[28%_54%] will-change-transform"
      >
        <svg
          viewBox="0 0 1440 820"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="scForestSky" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E6F2E4" />
              <stop offset="48%" stopColor="#F5F3E6" />
              <stop offset="100%" stopColor="#E0ECE0" />
            </linearGradient>

            <radialGradient id="scSunGlow" cx="72%" cy="18%" r="48%">
              <stop offset="0%" stopColor="#FFF8D8" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#F4E4B4" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#E6F2E4" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="scMorningRay" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#FFF7D1" stopOpacity="0.65" />
              <stop offset="65%" stopColor="#FFFDF7" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#DCECE0" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="scHillFar" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#C8E0CC" />
              <stop offset="100%" stopColor="#A6CBB0" />
            </linearGradient>
            <linearGradient id="scHillMid" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#94C5A1" />
              <stop offset="100%" stopColor="#65A179" />
            </linearGradient>

            <linearGradient id="scBark" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5D412E" />
              <stop offset="38%" stopColor="#846045" />
              <stop offset="76%" stopColor="#9A7254" />
              <stop offset="100%" stopColor="#684A34" />
            </linearGradient>

            <radialGradient id="scCozyHollow" cx="50%" cy="62%" r="60%">
              <stop offset="0%" stopColor="#462F1F" />
              <stop offset="65%" stopColor="#2C1D13" />
              <stop offset="100%" stopColor="#1A100A" />
            </radialGradient>

            <radialGradient id="scLeafLight" cx="40%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#B8E0C0" />
              <stop offset="68%" stopColor="#75B891" />
              <stop offset="100%" stopColor="#4A8E68" />
            </radialGradient>
            <radialGradient id="scLeafMid" cx="45%" cy="26%" r="72%">
              <stop offset="0%" stopColor="#86C79A" />
              <stop offset="65%" stopColor="#4B8E67" />
              <stop offset="100%" stopColor="#2D6A49" />
            </radialGradient>
            <radialGradient id="scLeafDeep" cx="45%" cy="30%" r="74%">
              <stop offset="0%" stopColor="#5CA47B" />
              <stop offset="65%" stopColor="#347653" />
              <stop offset="100%" stopColor="#214C38" />
            </radialGradient>

            {/* Exact clip doorway inside the wooden tree hollow */}
            <clipPath id="scTreeHollowClip">
              <ellipse cx="405" cy="442" rx="54" ry="70" />
            </clipPath>
          </defs>

          {/* 1. Sunlit Sky + Morning Sun + Soft Clouds */}
          <rect width="1440" height="820" fill="url(#scForestSky)" />
          <rect width="1440" height="820" fill="url(#scSunGlow)" />

          <circle cx="1040" cy="158" r="88" fill="#FFF8D6" fillOpacity="0.58" />
          <circle cx="1040" cy="158" r="48" fill="#F9E7A8" />

          <g fill="#FFFDF7" opacity="0.72">
            <ellipse cx="760" cy="175" rx="72" ry="24" />
            <ellipse cx="805" cy="162" rx="50" ry="26" />
            <ellipse cx="1250" cy="240" rx="80" ry="24" />
            <ellipse cx="1290" cy="224" rx="48" ry="24" />
          </g>

          {/* 2. Scroll-linked Volumetric Sunbeams */}
          <g ref={raysRef} opacity="0.65">
            <polygon points="880,0 1030,0 760,820 550,820" fill="url(#scMorningRay)" />
            <polygon points="1050,0 1180,0 1040,820 840,820" fill="url(#scMorningRay)" />
            <polygon points="690,0 790,0 440,820 260,820" fill="url(#scMorningRay)" opacity="0.75" />
          </g>

          {/* 3. Rolling Pastel Sage Forest Hills */}
          <path
            d="M0 820V535C180 420 390 455 590 520C820 420 1040 410 1240 495C1340 455 1400 475 1440 490V820H0Z"
            fill="url(#scHillFar)"
          />
          {[760, 845, 945, 1080, 1190, 1295, 1370].map((tx, idx) => (
            <g key={tx} opacity={0.55 + (idx % 2) * 0.16}>
              <rect x={tx - 6} y={375 + (idx % 2) * 35} width="12" height="215" fill="#7C634F" />
              <ellipse
                cx={tx}
                cy={355 + (idx % 2) * 35}
                rx={44 + (idx % 2) * 14}
                ry={52}
                fill={idx % 2 === 0 ? '#75B891' : '#589B73'}
              />
            </g>
          ))}
          <path
            d="M0 820V630C220 560 490 610 740 655C1010 595 1240 590 1440 635V820H0Z"
            fill="url(#scHillMid)"
          />

          {/* 4. Great Ancient Magical Tree (Trunk + Branches + Prominent Hollow) */}
          <g>
            <path
              d="M95 820C140 725 190 665 245 590C240 410 218 190 165 0H545C505 170 495 360 515 565C560 660 645 735 725 820H95Z"
              fill="url(#scBark)"
              stroke="#4B3424"
              strokeWidth="3.5"
            />
            <path d="M275 80C295 240 280 420 265 620" stroke="#5E422E" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
            <path d="M322 140C336 270 322 410 310 590" stroke="#B48C6B" strokeWidth="4.5" strokeLinecap="round" opacity="0.45" />
            <path d="M474 120C468 250 472 390 488 570" stroke="#D2E8D5" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
            <ellipse cx="228" cy="706" rx="46" ry="18" fill="#68A97F" opacity="0.85" />
            <ellipse cx="598" cy="738" rx="54" ry="20" fill="#75B891" opacity="0.88" />

            <path d="M245 255C150 220 68 188 -20 120" stroke="#6E4E37" strokeWidth="36" strokeLinecap="round" />
            <path d="M478 215C650 155 835 125 1130 62" stroke="#78563E" strokeWidth="34" strokeLinecap="round" />
            <path d="M660 158C760 122 865 112 965 148" stroke="#856146" strokeWidth="16" strokeLinecap="round" />

            {/* Cozy Wooden Tree Hollow back recess & bark rim */}
            <ellipse cx="405" cy="442" rx="66" ry="84" fill="#4A3222" />
            <ellipse cx="405" cy="442" rx="58" ry="76" fill="#9E7657" />
            <ellipse cx="405" cy="442" rx="54" ry="70" fill="url(#scCozyHollow)" />
            <path
              d="M346 410C340 448 346 490 368 518M462 400C470 445 462 490 438 520"
              stroke="#B78E6B"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M356 382C374 364 436 364 454 382C440 388 424 382 405 390C386 382 370 388 356 382Z"
              fill="#6AA87F"
            />

            {/* Main Foreground Perch Branch (scroll-linked gentle dip when Pipo lands) */}
            <g ref={branchRef}>
              <path
                d="M475 436C600 412 735 415 880 392C970 378 1060 358 1140 330"
                stroke="#6C4E37"
                strokeWidth="30"
                strokeLinecap="round"
              />
              <path
                d="M490 424C615 400 742 403 880 380C962 366 1046 348 1126 322"
                stroke="#A8D5B4"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.7"
              />
              <path d="M825 398C850 370 875 352 908 340" stroke="#78563E" strokeWidth="7" strokeLinecap="round" />
              <circle cx="912" cy="336" r="10" fill="#FFFDF7" stroke="#75B891" strokeWidth="2" />
              <circle cx="912" cy="336" r="4" fill="#E8C27A" />
              <circle cx="928" cy="350" r="8" fill="#DCECE0" stroke="#347653" strokeWidth="1.6" />
              <ellipse cx="872" cy="366" rx="18" ry="9" transform="rotate(-24 872 366)" fill="#529B71" />
              <ellipse cx="972" cy="362" rx="22" ry="11" transform="rotate(14 972 362)" fill="#347653" />
              <ellipse cx="1062" cy="338" rx="26" ry="12" transform="rotate(-12 1062 338)" fill="#75B891" />
            </g>

            {/* Hanging botanical vine */}
            <g ref={vineRef}>
              <path d="M1005 78C1014 148 996 200 1004 268" stroke="#3F825C" strokeWidth="3.5" />
              <ellipse cx="994" cy="182" rx="12" ry="6" transform="rotate(-30 994 182)" fill="#75B891" />
              <ellipse cx="1014" cy="222" rx="11" ry="5.5" transform="rotate(28 1014 222)" fill="#529B71" />
              <circle cx="1004" cy="272" r="9" fill="#FFFDF7" stroke="#347653" strokeWidth="2" />
              <circle cx="1004" cy="272" r="3.8" fill="#E8C27A" />
            </g>

            {/* PIPO INSIDE THE HOLLOW (clipped while inside doorway, seamlessly swaps at t=44) */}
            <g clipPath="url(#scTreeHollowClip)">
              <g ref={pipoInWrapRef} transform="translate(405 562) rotate(0) scale(0.72)">
                <PipoExactRig prefix="in" />
              </g>
            </g>

            {/* Lower lip bark ridge so Pipo visibly rises behind the wooden sill */}
            <path
              d="M352 476C378 518 432 518 458 476C456 510 434 524 405 524C376 524 354 510 352 476Z"
              fill="#6E4F38"
              stroke="#4B3424"
              strokeWidth="2"
            />

            {/* PIPO OUTSIDE THE HOLLOW (unclipped once stepping out onto branch) */}
            <g ref={pipoOutWrapRef} transform="translate(405 446) rotate(0) scale(0.82)" style={{ opacity: 0 }}>
              <PipoExactRig prefix="out" />
            </g>
          </g>

          {/* 5. Lush Green & Sage Tree Canopy Clusters (scroll parallax) */}
          <g ref={canopyLeftRef}>
            <ellipse cx="145" cy="90" rx="195" ry="125" fill="url(#scLeafDeep)" />
            <ellipse cx="370" cy="40" rx="220" ry="118" fill="url(#scLeafMid)" />
            <ellipse cx="590" cy="65" rx="190" ry="104" fill="url(#scLeafLight)" />
          </g>
          <g ref={canopyRightRef}>
            <ellipse cx="820" cy="42" rx="205" ry="108" fill="url(#scLeafMid)" />
            <ellipse cx="1055" cy="52" rx="195" ry="102" fill="url(#scLeafLight)" opacity="0.94" />
            <ellipse cx="1295" cy="100" rx="210" ry="128" fill="url(#scLeafDeep)" />
          </g>

          {/* Foreground Botanical Details */}
          <g>
            <g transform="translate(148 730)">
              <path d="M12 64C6 34 10 14 24 0" stroke="#2D6A49" strokeWidth="6" strokeLinecap="round" />
              <circle cx="24" cy="4" r="9" fill="#FFFDF7" stroke="#347653" strokeWidth="1.8" />
              <circle cx="24" cy="4" r="4" fill="#E8C27A" />
            </g>
            <g transform="translate(1160 695)">
              <path d="M22 125C16 74 20 34 38 0" stroke="#347653" strokeWidth="7" strokeLinecap="round" />
              <path d="M22 125C4 86 -6 46 8 18" stroke="#5CA47B" strokeWidth="5" strokeLinecap="round" />
              <circle cx="38" cy="4" r="8" fill="#FFFDF7" stroke="#347653" strokeWidth="2" />
              <circle cx="38" cy="4" r="3.5" fill="#E8C27A" />
            </g>
          </g>
        </svg>

        {/* Scroll-linked pollen motes & leaves (freeze completely when stopped) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {POLLEN_POSITIONS.map((p, idx) => (
            <span
              key={idx}
              className="scroll-pollen absolute rounded-full will-change-transform"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: `${p.s}px`,
                height: `${p.s}px`,
                backgroundColor: p.c,
                boxShadow: `0 0 10px 2px ${p.c}`,
              }}
            />
          ))}

          {DRIFTING_LEAVES.map((lf, idx) => (
            <svg
              key={idx}
              viewBox="0 0 32 18"
              className="scroll-leaf absolute w-6 h-4 opacity-80 will-change-transform"
              style={{
                left: `${lf.x}%`,
                top: `${lf.y}%`,
                transform: `rotate(${lf.rot}deg)`,
              }}
            >
              <path d="M2 9C10 1 22 1 30 9C22 17 10 17 2 9Z" fill={lf.fill} />
            </svg>
          ))}
        </div>
      </div>

      {/* Subtle Scroll Progress Hairline at bottom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-1 bg-[#DCECE0]/60"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-[#347653]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* Quiet Scroll-Controlled Stage Cue (no bounce/infinite animation) */}
      <div
        ref={cueRef}
        className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-[#C6D8C3] bg-[#FFFDF7]/92 px-4 py-1.5 text-xs font-semibold text-[#214C38] backdrop-blur-sm shadow-sm whitespace-nowrap">
          <span>{STAGE_CAPTIONS[captionIdx]}</span>
          <ArrowDown size={13} className="text-[#347653]" />
        </div>
      </div>

      {/* Georgian Speech Bubble (scroll-scrubbed fade/scale once Pipo sits on branch) */}
      <div
        ref={bubbleRef}
        style={{ opacity: 0, transform: 'translate3d(0, 22px, 0) scale(0.84)' }}
        className="pointer-events-none absolute left-1/2 top-[12%] sm:top-[16%] z-30 -translate-x-1/2 sm:translate-x-0 sm:left-[48%] md:left-[50%] max-w-[290px] sm:max-w-[335px] px-4 sm:px-0 will-change-transform"
      >
        <div className="relative rounded-3xl bg-[#FFFDF7] px-6 py-4 text-center shadow-[0_18px_40px_rgba(33,76,56,0.22)] border-2 border-[#347653]/75">
          <p className="font-editorial text-sm sm:text-base font-bold leading-snug text-[#1D4632]">
            „მოგესალმები! მზად ხარ ცოდნის სამყაროში სამოგზაუროდ?“
          </p>
          <span
            aria-hidden="true"
            className="hidden sm:block absolute -left-2.5 bottom-6 h-5 w-5 rotate-45 bg-[#FFFDF7] border-l-2 border-b-2 border-[#347653]/75"
          />
          <span
            aria-hidden="true"
            className="sm:hidden absolute -bottom-2.5 left-1/2 -translate-x-1/2 h-5 w-5 rotate-45 bg-[#FFFDF7] border-r-2 border-b-2 border-[#347653]/75"
          />
        </div>
      </div>

      {/* PREPEX Logo, Headline & Actions (scroll-scrubbed into view once Pipo settles) */}
      <div
        ref={welcomePanelRef}
        style={{ opacity: 0, transform: 'translate3d(0, 32px, 0)' }}
        className={`absolute inset-x-0 bottom-6 sm:bottom-9 z-30 mx-auto flex max-w-4xl flex-col items-center px-4 text-center will-change-transform ${
          actionsInteractive ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div className="mb-2.5 inline-flex items-center gap-2.5 rounded-2xl border border-[#C6D8C3] bg-[#FFFDF7]/94 px-4 py-1.5 backdrop-blur-md shadow-sm">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white p-0.5 border border-[#DCE6DA]">
            <PrepexLogo size={24} />
          </span>
          <span className="font-editorial text-base font-bold tracking-wider text-[#214C38]">
            {firstName ? `${firstName} · PREPEX` : 'PREPEX'}
          </span>
        </div>

        <h1
          className="font-editorial text-3xl sm:text-5xl font-bold leading-tight text-[#1E3B2B] drop-shadow-[0_2px_14px_rgba(255,253,247,0.92)]"
          style={{ textWrap: 'balance' }}
        >
          ჩამოდი <span className="text-[#347653]">ცოდნის ხის</span> ფესვებამდე
        </h1>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStartLearning}
            className="prepex-cta-3d inline-flex items-center gap-2 rounded-xl px-7 py-3 text-sm sm:text-base font-bold whitespace-nowrap"
          >
            <Sparkles size={16} />
            დაიწყე სწავლა
          </button>
          <button
            type="button"
            onClick={onOpenExam}
            className="prepex-cta-3d-light rounded-xl border border-[#C6D8C3] px-6 py-3 text-sm sm:text-base font-bold whitespace-nowrap"
          >
            გამოცდის სიმულაცია
          </button>
          {onResumeLast && lastOpenedLabel && (
            <button
              type="button"
              onClick={onResumeLast}
              className="paper-card inline-flex items-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold text-[#214C38] hover:border-[#347653] transition"
            >
              <Play size={13} fill="currentColor" className="text-[#347653]" />
              <span className="truncate max-w-[200px] sm:max-w-[260px]">{lastOpenedLabel}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={scrollToTrunk}
          className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#214C38]/90 hover:text-[#214C38] transition"
        >
          <span>განაგრძე სქროლი ხის ტანისა და ფესვებისკენ</span>
          <ArrowDown size={13} />
        </button>
      </div>
    </section>
  );
}
