'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Lang } from '@/lib/types';

export interface StorySlide {
  id: string;
  image: string;
  targetStoreSlug?: string;
  targetProductId?: string;
  targetCategory?: string;
  href: string;
}

export interface StoryItem {
  id: string;
  label: string;
  image: string;
  hasPercentBadge?: boolean;
  slides: StorySlide[];
}

export function StoriesViewer({
  stories,
  initialIndex,
  onClose,
  onViewed,
  onAction,
}: {
  stories: StoryItem[];
  initialIndex: number | null;
  lang: Lang;
  onClose: () => void;
  onViewed?: (id: string) => void;
  onAction: (slide: StorySlide) => void;
}) {
  const [catIndex, setCatIndex] = useState(initialIndex ?? 0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  // 3D Cube horizontal rotation state (-90..90 deg)
  const [cubeAngle, setCubeAngle] = useState(0);
  const [cubeAnimating, setCubeAnimating] = useState(false);
  const [cubeDir, setCubeDir] = useState<'next' | 'prev' | null>(null);
  const [dragY, setDragY] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390
  );

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const gestureLock = useRef<'x' | 'y' | null>(null);
  const cubeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushedStoryRef = useRef(false);
  const ignoringStoryPopRef = useRef(false);
  const handlingStoryPopRef = useRef(false);

  const isOpen = initialIndex !== null && initialIndex >= 0 && initialIndex < stories.length;
  const currentCat = isOpen ? stories[catIndex] : null;
  const currentSlides = currentCat?.slides || [];
  const currentSlide = currentSlides[slideIndex] || currentSlides[0] || null;

  useEffect(() => {
    const updateWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    if (isOpen && !pushedStoryRef.current) {
      window.history.pushState({ qalaStory: true }, '');
      pushedStoryRef.current = true;
    } else if (!isOpen && pushedStoryRef.current) {
      if (handlingStoryPopRef.current) {
        handlingStoryPopRef.current = false;
      } else {
        pushedStoryRef.current = false;
        ignoringStoryPopRef.current = true;
        window.history.back();
      }
    }
  }, [isOpen]);

  useEffect(() => {
    const onPop = () => {
      if (ignoringStoryPopRef.current) {
        ignoringStoryPopRef.current = false;
        return;
      }
      if (isOpen) {
        handlingStoryPopRef.current = true;
        pushedStoryRef.current = false;
        onClose();
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && currentCat && onViewed) {
      onViewed(currentCat.id);
    }
  }, [isOpen, currentCat, onViewed]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
    };
  }, []);

  const rotateToCategory = useCallback(
    (direction: 'next' | 'prev') => {
      if (cubeAnimating) return;
      const targetIdx = direction === 'next' ? catIndex + 1 : catIndex - 1;
      if (targetIdx < 0 || targetIdx >= stories.length) {
        if (direction === 'next') onClose();
        return;
      }

      setCubeDir(direction);
      setCubeAnimating(true);
      setCubeAngle(direction === 'next' ? -90 : 90);

      if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
      cubeTimerRef.current = setTimeout(() => {
        setCatIndex(targetIdx);
        setSlideIndex(0);
        setProgress(0);
        setCubeAnimating(false);
        setCubeDir(null);
        setCubeAngle(0);
      }, 340);
    },
    [cubeAnimating, catIndex, stories.length, onClose]
  );

  // 10-second auto-advance per slide (50ms * 200 = 10s)
  useEffect(() => {
    if (!isOpen || paused || cubeAnimating) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (slideIndex < currentSlides.length - 1) {
            setSlideIndex((s) => s + 1);
            return 0;
          } else if (catIndex < stories.length - 1) {
            rotateToCategory('next');
            return 100;
          } else {
            onClose();
            return 100;
          }
        }
        return prev + 0.5;
      });
    }, 50);
    return () => clearInterval(interval);
  }, [
    isOpen,
    paused,
    cubeAnimating,
    slideIndex,
    currentSlides.length,
    catIndex,
    stories.length,
    rotateToCategory,
    onClose,
  ]);

  if (!isOpen || !currentCat || !currentSlide || typeof document === 'undefined') {
    return null;
  }

  const goPrev = () => {
    if (cubeAnimating) return;
    if (slideIndex > 0) {
      setSlideIndex((s) => s - 1);
      setProgress(0);
    } else if (catIndex > 0) {
      rotateToCategory('prev');
    } else {
      setProgress(0);
    }
  };

  const goNext = () => {
    if (cubeAnimating) return;
    if (slideIndex < currentSlides.length - 1) {
      setSlideIndex((s) => s + 1);
      setProgress(0);
    } else {
      rotateToCategory('next');
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (cubeAnimating) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    gestureLock.current = null;
    setPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null || cubeAnimating) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;

    if (!gestureLock.current) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        gestureLock.current = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      } else {
        return;
      }
    }

    if (gestureLock.current === 'x') {
      // Prevent dragging past first/last category
      if ((dx > 0 && catIndex === 0) || (dx < 0 && catIndex === stories.length - 1)) {
        setCubeAngle((dx / viewportWidth) * 28);
        setCubeDir(null);
      } else {
        const clamped = Math.max(-90, Math.min(90, (dx / viewportWidth) * 90));
        setCubeDir(dx < 0 ? 'next' : 'prev');
        setCubeAngle(clamped);
      }
    } else if (gestureLock.current === 'y' && dy > 0) {
      setDragY(dy);
    }
  };

  const handleTouchEnd = () => {
    setPaused(false);
    if (gestureLock.current === 'x') {
      if (cubeAngle <= -24 && catIndex < stories.length - 1) {
        rotateToCategory('next');
      } else if (cubeAngle >= 24 && catIndex > 0) {
        rotateToCategory('prev');
      } else {
        setCubeAnimating(true);
        setCubeAngle(0);
        if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
        cubeTimerRef.current = setTimeout(() => {
          setCubeAnimating(false);
          setCubeDir(null);
        }, 260);
      }
    } else if (gestureLock.current === 'y') {
      if (dragY > 110) {
        setDragY(0);
        onClose();
      } else {
        setDragY(0);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
    gestureLock.current = null;
  };

  const halfW = viewportWidth / 2;
  const nextCat = catIndex < stories.length - 1 ? stories[catIndex + 1] : null;
  const prevCat = catIndex > 0 ? stories[catIndex - 1] : null;

  const renderFace = (
    cat: StoryItem,
    slideIdx: number,
    isCurrent: boolean,
    faceTransform: string
  ) => {
    const slide = cat.slides[slideIdx] || cat.slides[0];
    if (!slide) return null;
    return (
      <div
        key={`${cat.id}-${isCurrent ? 'cur' : 'adj'}`}
        style={{
          transform: faceTransform,
          backfaceVisibility: 'hidden',
        }}
        className="absolute inset-0 w-full h-full overflow-hidden bg-[#111111]"
      >
        <img
          src={slide.image}
          alt={cat.label}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#000000]/45 to-transparent pointer-events-none" />

        {/* Progress bars ONLY for this category's slides */}
        <div className="relative z-20 px-3.5 pt-[max(14px,env(safe-area-inset-top))] space-y-2.5">
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${cat.slides.length}, minmax(0, 1fr))` }}
          >
            {cat.slides.map((sl, idx) => {
              const fill = isCurrent
                ? idx < slideIndex
                  ? 100
                  : idx === slideIndex
                  ? progress
                  : 0
                : 0;
              return (
                <div
                  key={sl.id}
                  className="h-[2.5px] rounded-full bg-[#FFFFFF]/35 overflow-hidden"
                >
                  <div
                    className="h-full bg-[#FFFFFF] rounded-full transition-[width] duration-75 linear"
                    style={{ width: `${fill}%` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -mr-1 text-[#FFFFFF] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] hover:opacity-75 cursor-pointer"
              aria-label="Close stories"
            >
              <X size={24} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Tap Zones (only on active face) */}
        {isCurrent && (
          <div className="absolute inset-0 z-10 flex">
            <button
              type="button"
              onClick={goPrev}
              onMouseDown={() => setPaused(true)}
              onMouseUp={() => setPaused(false)}
              className="w-[25%] h-full cursor-pointer focus:outline-none"
              aria-label="Previous"
            />
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction(slide);
              }}
              onMouseDown={() => setPaused(true)}
              onMouseUp={() => setPaused(false)}
              className="w-[50%] h-full cursor-pointer focus:outline-none"
              aria-label={`Open ${cat.label}`}
            />
            <button
              type="button"
              onClick={goNext}
              onMouseDown={() => setPaused(true)}
              onMouseUp={() => setPaused(false)}
              className="w-[25%] h-full cursor-pointer focus:outline-none"
              aria-label="Next"
            />
          </div>
        )}
      </div>
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-[#000000] overflow-hidden select-none"
      style={{ perspective: '1200px' }}
      role="dialog"
      aria-modal="true"
      aria-label={currentCat.label}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform:
            dragY > 0
              ? `translateY(${dragY}px) translateZ(-${halfW}px)`
              : `translateZ(-${halfW}px) rotateY(${cubeAngle}deg)`,
          transition: cubeAnimating
            ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)'
            : dragY === 0 && cubeAngle === 0
            ? 'transform 200ms ease-out'
            : 'none',
        }}
        className="relative w-full h-[100dvh]"
      >
        {/* Current Category Face */}
        {renderFace(currentCat, slideIndex, true, `rotateY(0deg) translateZ(${halfW}px)`)}

        {/* Next Category Face (right side of 3D cube) */}
        {nextCat && (cubeDir === 'next' || cubeAngle < 0) &&
          renderFace(nextCat, 0, false, `rotateY(90deg) translateZ(${halfW}px)`)}

        {/* Previous Category Face (left side of 3D cube) */}
        {prevCat && (cubeDir === 'prev' || cubeAngle > 0) &&
          renderFace(prevCat, 0, false, `rotateY(-90deg) translateZ(${halfW}px)`)}
      </div>
    </div>,
    document.body
  );
}
