import React, { useEffect, useState } from 'react';

interface AdaptiveCoverProps {
  src: string;
  alt: string;
  /**
   * "card": Uniform grid card frame showing 100% of the uploaded image without cropping (object-contain)
   * with a soft color-matched ambient backdrop for non-matching aspect ratios.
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
 * Automatically adapts any uploaded cover photo (portrait, square, landscape, or wide)
 * to both uniform card grids and full cover frames with zero cropping or distortion.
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

  if (mode === 'full') {
    const needsAmbientBackdrop = aspectRatio !== null && (aspectRatio < 1.35 || aspectRatio > 2.2);

    return (
      <div
        className={`relative w-full overflow-hidden bg-[#F2EFE4] flex items-center justify-center ${className}`}
      >
        <img
          src={src}
          alt=""
          aria-hidden="true"
          decoding="async"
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
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={() => setImgErr(true)}
          className={`relative z-10 block h-auto w-full max-w-full object-contain object-center ${fullMaxHeightClass} ${imgClassName}`}
        />
      </div>
    );
  }

  // Card mode: show 100% of the cover image without cropping while keeping uniform grid card heights
  const needsAmbientBackdrop = aspectRatio === null || aspectRatio < 1.38 || aspectRatio > 1.85;

  return (
    <div
      className={`relative overflow-hidden bg-[#F4F2E8] flex items-center justify-center ${className}`}
    >
      {/* Soft color-matched ambient halo fills outer space naturally when ratio differs from card frame */}
      <img
        src={src}
        alt=""
        aria-hidden="true"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-300 ${
          needsAmbientBackdrop ? 'opacity-45' : 'opacity-20'
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#F4F2E8]/25"
      />
      <img
        src={src}
        alt={alt}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
        onError={() => setImgErr(true)}
        className={`relative z-10 h-full w-full object-contain object-center ${
          hoverZoom ? 'transition-transform duration-500 ease-out group-hover:scale-[1.015]' : ''
        } ${imgClassName}`}
      />
    </div>
  );
}
