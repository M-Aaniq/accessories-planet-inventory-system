import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image, X } from 'lucide-react';
import { getAccessoryImageUrl } from '../utils/images';

interface AccessoryThumbnailProps {
  name: string;
  imagePath?: string | null;
  imageSrc?: string;
  className?: string;
}

export const AccessoryThumbnail: React.FC<AccessoryThumbnailProps> = ({
  name,
  imagePath,
  imageSrc,
  className = 'h-16 w-16',
}) => {
  const [isEnlarged, setIsEnlarged] = useState(false);
  const imageUrl = imageSrc || getAccessoryImageUrl(imagePath);

  useEffect(() => {
    if (!isEnlarged) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsEnlarged(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isEnlarged]);

  return (
    <>
      <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-brand-cyan/20 bg-brand-darkest ${className}`}>
        {imageUrl ? (
          <button
            type="button"
            aria-label={`View enlarged image of ${name}`}
            onClick={event => {
              event.stopPropagation();
              setIsEnlarged(true);
            }}
            className="h-full w-full cursor-zoom-in p-0"
          >
            <img src={imageUrl} alt={name} loading="lazy" className="h-full w-full object-cover" />
          </button>
        ) : (
          <Image aria-hidden="true" size={24} className="text-brand-silver/50" />
        )}
      </div>
      {isEnlarged && imageUrl && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${name} image`}
          onClick={() => setIsEnlarged(false)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-6"
        >
          <button
            type="button"
            aria-label="Close enlarged image"
            onClick={() => setIsEnlarged(false)}
            className="absolute right-4 top-4 rounded-full bg-black/60 p-2 text-white hover:bg-black/80"
          >
            <X size={24} />
          </button>
          <img
            src={imageUrl}
            alt={name}
            onClick={event => event.stopPropagation()}
            className="max-h-[calc(100dvh-3rem)] max-w-[calc(100vw-3rem)] rounded-lg object-contain"
          />
        </div>,
        document.body
      )}
    </>
  );
};
