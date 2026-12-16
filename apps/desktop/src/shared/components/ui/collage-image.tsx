import { memo, useEffect, useRef, useState } from 'react';
import { useImagesRevision } from '@/shared/images/image-revision';
import { getImageSrc } from '@/shared/images/image-source';

interface CollageImageProps {
  images: string[];
  defaultSrc: string;
  className?: string;
}

// ─── Shared IntersectionObserver ────────────────────────────────────────────
// One observer for the entire app instead of one per card.
const ioCallbacks = new Map<Element, (inView: boolean) => void>();
let sharedIO: IntersectionObserver | null = null;

function getSharedIO(): IntersectionObserver {
  if (!sharedIO) {
    sharedIO = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const callback = ioCallbacks.get(entry.target);
          if (callback) {
            callback(entry.isIntersecting);
          }
        }
      },
      { rootMargin: '300px', threshold: 0 }, // preload before visible
    );
  }
  return sharedIO;
}

function useInView(ref: React.RefObject<HTMLDivElement | null>): boolean {
  const [inView, setInView] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: <ref.crrent is not neccessary>
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = getSharedIO();
    ioCallbacks.set(el, setInView);
    io.observe(el);
    return () => {
      ioCallbacks.delete(el);
      io.unobserve(el);
    };
  }, []); // ref is stable
  return inView;
}

const COLLAGE_SLOTS = [
  { id: 'slot-0', index: 0 },
  { id: 'slot-1', index: 1 },
  { id: 'slot-2', index: 2 },
  { id: 'slot-3', index: 3 },
] as const;

function CollageImage({ images, defaultSrc, className = '' }: CollageImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef);
  useImagesRevision();

  return (
    <div
      ref={containerRef}
      className={`grid h-full w-full grid-cols-2 grid-rows-2 overflow-hidden ${className}`}
    >
      {COLLAGE_SLOTS.map((slot) => (
        <img
          key={slot.id}
          src={
            isInView
              ? (getImageSrc(images[slot.index], { tmdbSize: 'w500' }) ?? defaultSrc)
              : undefined
          }
          alt=""
          className="h-full w-full object-cover"
        />
      ))}
    </div>
  );
}

// Custom equality: avoid re-renders when parent passes a new array with identical values.
export default memo(
  CollageImage,
  (prev, next) =>
    prev.defaultSrc === next.defaultSrc &&
    prev.className === next.className &&
    prev.images.length === next.images.length &&
    prev.images.every((img, i) => img === next.images[i]),
);
