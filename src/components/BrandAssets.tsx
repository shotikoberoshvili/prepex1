import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

export function PrepexLogo({ size = 34 }: { size?: number }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-lg bg-[#46604B] text-white flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        <BookOpen size={Math.round(size * 0.55)} />
      </div>
    );
  }

  return (
    <img
      src="/assets/aistudio/logo_prepex_261cab99.png"
      alt="PREPEX ლოგო"
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      className="object-contain shrink-0"
      onError={() => setImgFailed(true)}
    />
  );
}

export type PipoMood = 'idle' | 'wave' | 'happy' | 'think';

/**
 * Custom forest-sage owl scholar mascot for PIPO AI assistant.
 * Visual identity preserved 100%, brought to life with subtle blinking and tassel sway.
 */
export function PipoAvatar({
  size = 36,
  className = '',
  mood = 'idle',
}: {
  size?: number;
  className?: string;
  mood?: PipoMood;
}) {
  const headCls = mood === 'think' ? 'animate-pipo-think' : '';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${headCls}`}
      aria-label="PIPO ასისტენტი"
    >
      <circle cx="32" cy="32" r="30" fill="#46604B" />
      <circle
        cx="32"
        cy="32"
        r="26.5"
        fill="#506D56"
        stroke="#77947C"
        strokeWidth="1"
        strokeOpacity="0.45"
      />
      {/* Scholar ears / cap hint */}
      <path d="M19 22L23 14L28 19" fill="#2C3E30" />
      <path d="M45 22L41 14L36 19" fill="#2C3E30" />
      {/* Owl body/head */}
      <ellipse cx="32" cy="35" rx="17" ry="16" fill="#F4F7F4" />
      {/* Cap brim on top */}
      <path d="M32 10L48 16L32 22L16 16L32 10Z" fill="#2C3E30" />
      {/* Swaying golden tassel */}
      <g className="animate-pipo-tassel">
        <path d="M46 16.5V24" stroke="#E8C27A" strokeWidth="2" strokeLinecap="round" />
        <circle cx="46" cy="24.5" r="1.8" fill="#E8C27A" />
      </g>
      {/* Glasses */}
      <circle cx="25.5" cy="33" r="6" fill="#FFFFFF" stroke="#46604B" strokeWidth="2" />
      <circle cx="38.5" cy="33" r="6" fill="#FFFFFF" stroke="#46604B" strokeWidth="2" />
      <line x1="31.5" y1="33" x2="32.5" y2="33" stroke="#46604B" strokeWidth="2" />
      {/* Blinking eyes */}
      <g className="animate-pipo-blink">
        <circle cx="26" cy="33" r="2.5" fill="#1F2D22" />
        <circle cx="38" cy="33" r="2.5" fill="#1F2D22" />
        <circle cx="26.9" cy="32.1" r="0.8" fill="#FFFFFF" />
        <circle cx="38.9" cy="32.1" r="0.8" fill="#FFFFFF" />
      </g>
      {/* Beak */}
      <path d="M29.5 38.5L32 42.5L34.5 38.5L32 37.5L29.5 38.5Z" fill="#C98A2E" />
      {/* Warm smile curve under belly */}
      <path
        d={
          mood === 'happy'
            ? 'M22 46.5C26 50.5 38 50.5 42 46.5'
            : 'M23 47C26 49.5 38 49.5 41 47'
        }
        stroke="#A5BAA8"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Animated 2D character stage version of PIPO for the Hero centerpiece.
 * Same exact owl scholar identity, palette, cap, glasses, and beak — plus waving wings,
 * gentle breathing, blinking, golden tassel sway, and playful hop reaction on interaction.
 */
export function PipoScholarCharacter({
  size = 220,
  mood = 'idle',
  onClick,
}: {
  size?: number;
  mood?: PipoMood;
  onClick?: () => void;
}) {
  const wrapperAnim =
    mood === 'happy'
      ? 'animate-pipo-hop'
      : mood === 'think'
        ? 'animate-pipo-think'
        : 'animate-pipo-breathe';

  const leftWingCls =
    mood === 'wave' || mood === 'happy'
      ? 'animate-pipo-wing-left-wave'
      : 'animate-pipo-wing-left';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="პიპო — დააწკაპე რეაქციისთვის"
      className="group relative inline-flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#347653] transition-transform duration-300 hover:scale-[1.03]"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`drop-shadow-[0_24px_38px_rgba(33,76,56,0.34)] ${wrapperAnim}`}
      >
        {/* Outer soft medallion glow ring (exact brand sage colors) */}
        <circle cx="60" cy="60" r="54" fill="#46604B" />
        <circle
          cx="60"
          cy="60"
          r="48.5"
          fill="#506D56"
          stroke="#77947C"
          strokeWidth="1.4"
          strokeOpacity="0.55"
        />

        {/* Animated wings / hands behind body */}
        <g className={leftWingCls}>
          <path
            d="M28 66C18 61 13 69 16 80C18 87 26 89 31 82Z"
            fill="#37513D"
            stroke="#2C3E30"
            strokeWidth="1.5"
          />
          <path d="M21 72C20 76 22 80 25 81" stroke="#77947C" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.6" />
        </g>
        <g className="animate-pipo-wing-right">
          <path
            d="M92 66C102 61 107 69 104 80C102 87 94 89 89 82Z"
            fill="#37513D"
            stroke="#2C3E30"
            strokeWidth="1.5"
          />
          <path d="M99 72C100 76 98 80 95 81" stroke="#77947C" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.6" />
        </g>

        {/* Little feet perched softly */}
        <ellipse cx="49" cy="95.5" rx="6" ry="3.2" fill="#C98A2E" />
        <ellipse cx="71" cy="95.5" rx="6" ry="3.2" fill="#C98A2E" />

        {/* Scholar ears */}
        <path d="M35 42L42 26L52 36" fill="#2C3E30" />
        <path d="M85 42L78 26L68 36" fill="#2C3E30" />

        {/* Main cream owl body / head */}
        <ellipse cx="60" cy="66" rx="32" ry="30" fill="#F4F7F4" />
        {/* Belly subtle crest */}
        <ellipse cx="60" cy="79" rx="19" ry="13" fill="#FFFFFF" fillOpacity="0.65" />

        {/* Graduation cap */}
        <path d="M60 19L91 30.5L60 42L29 30.5L60 19Z" fill="#2C3E30" />
        <path d="M41 35V42C41 44.5 50 47 60 47C70 47 79 44.5 79 42V35" fill="#26372A" />

        {/* Swaying golden tassel */}
        <g className="animate-pipo-tassel">
          <path d="M87 31.5V46" stroke="#E8C27A" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="87" cy="47.5" r="3.4" fill="#E8C27A" />
        </g>

        {/* Round scholar glasses */}
        <circle cx="47.5" cy="61.5" r="11.5" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
        <circle cx="72.5" cy="61.5" r="11.5" fill="#FFFFFF" stroke="#46604B" strokeWidth="3.5" />
        <line x1="59" y1="61.5" x2="61" y2="61.5" stroke="#46604B" strokeWidth="3.5" />

        {/* Subtle happy cheek blush */}
        <ellipse
          cx="35"
          cy="71"
          rx="4.2"
          ry="2.2"
          fill="#E8B9A0"
          fillOpacity={mood === 'happy' || mood === 'wave' ? 0.65 : 0.35}
        />
        <ellipse
          cx="85"
          cy="71"
          rx="4.2"
          ry="2.2"
          fill="#E8B9A0"
          fillOpacity={mood === 'happy' || mood === 'wave' ? 0.65 : 0.35}
        />

        {/* Blinking eyes */}
        <g className="animate-pipo-blink">
          <circle cx="48.5" cy="61.5" r="4.8" fill="#1F2D22" />
          <circle cx="71.5" cy="61.5" r="4.8" fill="#1F2D22" />
          <circle cx="50.3" cy="59.7" r="1.5" fill="#FFFFFF" />
          <circle cx="73.3" cy="59.7" r="1.5" fill="#FFFFFF" />
        </g>

        {/* Beak */}
        <path d="M55 72L60 79.5L65 72L60 70L55 72Z" fill="#C98A2E" />

        {/* Smile / belly feathers curve */}
        <path
          d={
            mood === 'happy'
              ? 'M42 84.5C48 90.5 72 90.5 78 84.5'
              : 'M44 85.5C49 89.5 71 89.5 76 85.5'
          }
          stroke="#A5BAA8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

interface WorkCoverProps {
  title: string;
  author: string;
  coverUrl: string | null;
  className?: string;
}

export function WorkCover({ title, author, coverUrl, className = '' }: WorkCoverProps) {
  const [imgErr, setImgErr] = useState(false);

  if (coverUrl && !imgErr) {
    return (
      <div className={`relative overflow-hidden bg-[#E8EDE8] ${className}`}>
        <img
          src={coverUrl}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          onError={() => setImgErr(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#347653] via-[#2A6043] to-[#214C38] p-6 flex flex-col justify-between text-white ${className}`}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full border border-white/10 transition-transform duration-700 group-hover:scale-110"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-4 -top-4 w-24 h-24 rounded-full border border-white/10 transition-transform duration-700 group-hover:scale-125"
        aria-hidden="true"
      />
      <div className="relative text-xs text-white/75 tracking-wide truncate">
        {author || 'ქართული ლიტერატურა'}
      </div>
      <div className="relative">
        <div className="h-px w-8 bg-white/35 mb-3" aria-hidden="true" />
        <p className="font-editorial text-xl font-semibold leading-snug line-clamp-3">
          {title}
        </p>
      </div>
    </div>
  );
}
