import { useState } from 'react';

// [CARD-READER]: Reusable zero-crop dual-layer adaptive media frame (Ambient blurred background + Crisp uncropped subject)
export default function AdaptiveMediaFrame({
  imageUrl,
  alt = 'Card media',
  className = 'relative h-44 w-full overflow-hidden rounded-xl bg-black/40 border border-white/10',
  gradientOverlayClass = 'bg-gradient-to-t from-black/75 via-transparent to-black/15',
  fallbackContent = null,
  children,
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [useLandscapeCover, setUseLandscapeCover] = useState(false);

  const showImage = Boolean(imageUrl && !imgError);

  const handleImageLoad = (e) => {
    const img = e.currentTarget;
    if (img?.naturalWidth > 0 && img?.naturalHeight > 0) {
      const ratio = img.naturalWidth / img.naturalHeight;
      // Only use object-cover object-top for standard ~16:9 wide photos; keep portraits, posters & banners object-contain so nothing is cropped
      setUseLandscapeCover(ratio >= 1.55 && ratio <= 1.95);
    }
    setImgLoaded(true);
  };

  return (
    <div className={className}>
      {showImage ? (
        <>
          {/* Layer 1: Ambient blurred fill eliminates black letterboxing bars on vertical portraits & posters */}
          <img
            src={imageUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover blur-xl scale-110 pointer-events-none transition-opacity duration-500 ${
              imgLoaded ? 'opacity-35' : 'opacity-0'
            }`}
          />

          {/* Layer 2: Crisp subject framed cleanly without cutting off heads, faces, posters, or logos */}
          <img
            src={imageUrl}
            alt={alt}
            loading="lazy"
            onLoad={handleImageLoad}
            onError={() => setImgError(true)}
            className={`relative z-[1] h-full w-full transition-opacity duration-500 ${
              useLandscapeCover ? 'object-cover object-top' : 'object-contain'
            } ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
          />

          {gradientOverlayClass && (
            <div className={`absolute inset-0 z-[2] pointer-events-none ${gradientOverlayClass}`} />
          )}
        </>
      ) : (
        fallbackContent
      )}

      {children}
    </div>
  );
}
