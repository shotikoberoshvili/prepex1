import React, { useEffect, useRef, useState } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lightweight requestAnimationFrame-throttled vertical scroll offset for parallax depth.
 */
export function useParallaxScroll(): number {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      setScrollY(Math.min(window.scrollY || 0, 1200));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return scrollY;
}

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  variant?: 'up' | 'fade' | 'scale';
}

/**
 * Soft IntersectionObserver reveal — elements gently settle into place as the user scrolls.
 */
export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
  variant = 'up',
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  const hiddenStyle =
    variant === 'fade'
      ? 'opacity-0'
      : variant === 'scale'
        ? 'opacity-0 scale-[0.97] translate-y-4'
        : 'opacity-0 translate-y-7';

  return (
    <div
      ref={ref}
      className={`transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
        visible ? 'opacity-100 translate-y-0 scale-100' : hiddenStyle
      } ${className}`}
      style={delayMs ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Hand-crafted 2D SVG Open Book illustration (lightweight, crisp at any DPR).
 */
export function OpenBookIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 68" fill="none" className={className} aria-hidden="true">
      <path
        d="M48 18C38 11 22 11 8 16V56C22 51 38 51 48 58V18Z"
        fill="#FFFFFF"
        stroke="#347653"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M48 18C58 11 74 11 88 16V56C74 51 58 51 48 58V18Z"
        fill="#FBF8F0"
        stroke="#347653"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M18 27H38M18 35H36M18 43H31" stroke="#A5BAA8" strokeWidth="2" strokeLinecap="round" />
      <path d="M58 27H78M58 35H75M58 43H70" stroke="#A5BAA8" strokeWidth="2" strokeLinecap="round" />
      <path d="M48 18V58" stroke="#214C38" strokeWidth="2.2" />
    </svg>
  );
}

/**
 * Hand-crafted 2D SVG Feather Quill illustration.
 */
export function QuillIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M52 10C38 11 24 22 17 42L12 52L22 47C42 40 53 26 52 10Z"
        fill="#DDEBDD"
        stroke="#214C38"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M12 52L46 18" stroke="#214C38" strokeWidth="2" strokeLinecap="round" />
      <path d="M31 27L35 31M38 20L42 24" stroke="#347653" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="11" cy="54" r="2.2" fill="#C98A2E" />
    </svg>
  );
}

/**
 * Hand-crafted 2D SVG Floating Page / Manuscript sheet.
 */
export function FloatingPageIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 54 68" fill="none" className={className} aria-hidden="true">
      <rect
        x="4"
        y="4"
        width="46"
        height="60"
        rx="8"
        fill="#FFFFFF"
        stroke="#C7D6C8"
        strokeWidth="2"
      />
      <path d="M14 20H40M14 30H38M14 40H32M14 50H27" stroke="#A5BAA8" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="38" cy="50" r="4.5" fill="#E8C27A" fillOpacity="0.65" />
    </svg>
  );
}

/**
 * Layered parallax backdrop for the Hero section — creates depth with
 * slow-drifting Georgian letters, 2D books, pages, quill, and ambient glow orbs.
 */
export function HeroUniverseBackdrop({ scrollY }: { scrollY: number }) {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Ambient soft glow orbs — deepest parallax layer */}
      <div
        className="animate-prepex-glow absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#DDEBDD]/70 blur-3xl"
        style={{ transform: `translate3d(0, ${scrollY * 0.08}px, 0)` }}
      />
      <div
        className="animate-prepex-glow absolute top-12 -right-20 h-96 w-96 rounded-full bg-[#E8C27A]/18 blur-3xl"
        style={{ transform: `translate3d(0, ${scrollY * -0.06}px, 0)`, animationDelay: '1.8s' }}
      />

      {/* Drifting Georgian alphabet letters — midground parallax */}
      <span
        className="font-editorial animate-prepex-letter absolute left-[4%] top-[16%] text-5xl sm:text-6xl font-bold text-[#347653]/20 hidden md:block"
        style={{ transform: `translate3d(0, ${scrollY * -0.14}px, 0)` }}
      >
        ა
      </span>
      <span
        className="font-editorial animate-prepex-letter absolute left-[43%] top-[10%] text-4xl font-bold text-[#214C38]/15 hidden lg:block"
        style={{ transform: `translate3d(0, ${scrollY * 0.12}px, 0)`, animationDelay: '1.2s' }}
      >
        გ
      </span>
      <span
        className="font-editorial animate-prepex-letter absolute right-[6%] bottom-[16%] text-5xl font-bold text-[#C98A2E]/22 hidden md:block"
        style={{ transform: `translate3d(0, ${scrollY * -0.18}px, 0)`, animationDelay: '2.4s' }}
      >
        წ
      </span>
      <span
        className="font-editorial animate-prepex-letter absolute left-[18%] bottom-[10%] text-4xl font-bold text-[#347653]/16 hidden lg:block"
        style={{ transform: `translate3d(0, ${scrollY * 0.1}px, 0)`, animationDelay: '0.7s' }}
      >
        ბ
      </span>

      {/* Floating 2D open book & manuscript layers */}
      <div
        className="absolute left-[46%] bottom-[8%] opacity-65 hidden lg:block"
        style={{ transform: `translate3d(0, ${scrollY * -0.11}px, 0)` }}
      >
        <FloatingPageIllustration className="w-12 h-16 animate-prepex-drift" />
      </div>
      <div
        className="absolute right-[3%] top-[12%] opacity-70 hidden xl:block"
        style={{ transform: `translate3d(0, ${scrollY * 0.13}px, 0)` }}
      >
        <QuillIllustration className="w-14 h-14 animate-prepex-drift-rev" />
      </div>
      <div
        className="absolute left-[2%] bottom-[22%] opacity-55 hidden xl:block"
        style={{ transform: `translate3d(0, ${scrollY * -0.09}px, 0)` }}
      >
        <OpenBookIllustration className="w-20 h-14 animate-prepex-float" />
      </div>
    </div>
  );
}

/**
 * Ultra-subtle unifying floating ornaments for inner sections (Library, Terminology, Exams).
 * Very low opacity and pointer-events-none so reading clarity is always 100% preserved.
 */
export function AmbientPageOrnaments({ tone = 'default' }: { tone?: 'default' | 'focused' }) {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div
        className={`animate-prepex-glow absolute -top-32 right-[10%] h-72 w-72 rounded-full blur-3xl ${
          tone === 'focused' ? 'bg-[#DDEBDD]/35' : 'bg-[#DDEBDD]/55'
        }`}
      />
      <div
        className={`animate-prepex-glow absolute bottom-10 -left-24 h-80 w-80 rounded-full blur-3xl ${
          tone === 'focused' ? 'bg-[#E8E6D7]/30' : 'bg-[#E8C27A]/12'
        }`}
        style={{ animationDelay: '2.6s' }}
      />
      {tone !== 'focused' && (
        <>
          <span className="font-editorial animate-prepex-letter absolute right-[4%] top-[28%] text-6xl font-bold text-[#347653]/[0.07] hidden xl:block">
            ქ
          </span>
          <span
            className="font-editorial animate-prepex-letter absolute left-[3%] bottom-[22%] text-6xl font-bold text-[#214C38]/[0.06] hidden xl:block"
            style={{ animationDelay: '2s' }}
          >
            მ
          </span>
        </>
      )}
    </div>
  );
}
