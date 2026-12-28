import React, { useEffect, useState } from 'react';

interface AdaptiveCoverProps {
  src: string;
  alt: string;
  /**
   * "card": Uniform 16:10 grid card with object-cover and smart portrait-aware object-position.
   * "full": Shows the entire image without cropping using adaptive sizing + soft ambient halo backdrop.
   */
  mode?: 'card' | 'full';
  className?: string;
  imgClassName?: string;
  /** Optional custom fallback rendered if image fails to load */
  fallback?: React.ReactNode;
  /** Allow subtle hover zoom when nested inside a Tailwind `.group` card */
  hoverZoom?: boolean;
  /** Maximum height class for full mode (responsive default keeps tall portraits comfortable) */
  fullMaxHeightClass?: string;
}

/**
 * Automatically adapts a single uploaded cover photo (portrait, square, or landscape)
 * to both uniform card grids and uncropped full cover frames with zero manual cropping.
 */
export function AdaptiveCover({
  src,
  alt,
  mode = 'card',
  className = '',
  imgClassName = '',
  fallback = null,
  hoverZoom = false,
  fullMaxHeightClass = 'max-h-[65vh] sm:max-h-[540px]',
}: AdaptiveCoverProps) {
  const [imgErr, setImgErr] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);

  useEffect(() => {
    setImgErr(false);
    setAspectRatio(null);
  }, [src]);

  function handleLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setAspectRatio(img.naturalWidth / img.naturalHeight);
    }
  }

  if (imgErr) {
    return fallback ? <>{fallback}</> : null;
  }

  // Smart focal point so tall portraits & squares never slice off faces/upper subjects in cards
  const cardObjectPosition =
    aspectRatio === null
      ? '50% 30%'
      : aspectRatio < 0.85
        ? '50% 18%'
        : aspectRatio <= 1.25
          ? '50% 25%'
          : '50% 50%';

  if (mode === 'full') {
    const needsAmbientBackdrop = aspectRatio !== null && aspectRatio < 1.35;

    return (
      <div
        className={`relative w-full overflow-hidden bg-[#F2EFE4] flex items-center justify-center ${className}`}
      >
        {/* Soft ambient halo from the same photo eliminates flat blank sidebars for square/portrait uploads */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-300 ${
            needsAmbientBackdrop ? 'opacity-40' : 'opacity-20'
          }`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FAF8F1]/15 via-transparent to-[#214C38]/[0.06]"
        />
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={() => setImgErr(true)}
          className={`relative z-10 block h-auto w-full object-contain object-center ${fullMaxHeightClass} ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#F4F2E8] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
        onError={() => setImgErr(true)}
        style={{ objectPosition: cardObjectPosition }}
        className={`h-full w-full object-cover ${
          hoverZoom ? 'transition-transform duration-500 ease-out group-hover:scale-[1.04]' : ''
        } ${imgClassName}`}
      />
    </div>
  );
}
