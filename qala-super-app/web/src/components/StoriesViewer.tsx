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
  const [snapBack, setSnapBack] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390
  );

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const gestureLock = useRef<'x' | 'y' | null>(null);
  const cubeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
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
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const rotateToCategory = useCallback(
    (direction: 'next' | 'prev') => {
      if (cubeAnimating || stories.length <= 1) return;
      const targetIdx =
        direction === 'next'
          ? (catIndex + 1) % stories.length
          : (catIndex - 1 + stories.length) % stories.length;
      const targetAngle = direction === 'next' ? -90 : 90;

      setSnapBack(false);
      setCubeAnimating(true);

      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (cubeAngle === 0) {
        // Ensure browser paints initial 0deg with transition enabled before rotating to ±90deg
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = requestAnimationFrame(() => {
            setCubeAngle(targetAngle);
          });
        });
      } else {
        setCubeAngle(targetAngle);
      }

      if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
      cubeTimerRef.current = setTimeout(() => {
        setCubeAnimating(false);
        setCubeAngle(0);
        setCatIndex(targetIdx);
        setSlideIndex(0);
        setProgress(0);
      }, 370);
    },
    [cubeAnimating, cubeAngle, catIndex, stories.length]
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
          } else {
            rotateToCategory('next');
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
    rotateToCategory,
  ]);

  if (!isOpen || !currentCat || !currentSlide || typeof document === 'undefined') {
    return null;
  }

  const goPrev = () => {
    if (cubeAnimating) return;
    if (slideIndex > 0) {
      setSlideIndex((s) => s - 1);
      setProgress(0);
    } else if (stories.length > 1) {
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
    } else if (stories.length > 1) {
      rotateToCategory('next');
    } else {
      onClose();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (cubeAnimating) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    gestureLock.current = null;
    setSnapBack(false);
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
      if (stories.length <= 1) {
        setCubeAngle((dx / viewportWidth) * 24);
      } else {
        const clamped = Math.max(-90, Math.min(90, (dx / viewportWidth) * 90));
        setCubeAngle(clamped);
      }
    } else if (gestureLock.current === 'y' && dy > 0) {
      setDragY(dy);
    }
  };

  const handleTouchEnd = () => {
    setPaused(false);
    if (gestureLock.current === 'x') {
      if (cubeAngle <= -22 && stories.length > 1) {
        rotateToCategory('next');
      } else if (cubeAngle >= 22 && stories.length > 1) {
        rotateToCategory('prev');
      } else {
        setSnapBack(true);
        setCubeAngle(0);
        if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
        cubeTimerRef.current = setTimeout(() => {
          setSnapBack(false);
        }, 240);
      }
    } else if (gestureLock.current === 'y') {
      if (dragY > 110) {
        setDragY(0);
        onClose();
      } else {
        setSnapBack(true);
        setDragY(0);
        if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
        cubeTimerRef.current = setTimeout(() => setSnapBack(false), 240);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
    gestureLock.current = null;
  };

  const halfW = viewportWidth / 2;
  const nextCat = stories.length > 1 ? stories[(catIndex + 1) % stories.length] : null;
  const prevCat =
    stories.length > 1 ? stories[(catIndex - 1 + stories.length) % stories.length] : null;

  const renderFace = (
    cat: StoryItem,
    slideIdx: number,
    isCurrent: boolean,
    faceTransform: string,
    keySuffix: string
  ) => {
    const slide = cat.slides[slideIdx] || cat.slides[0];
    if (!slide) return null;
    return (
      <div
        key={`${cat.id}-${keySuffix}`}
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

          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full bg-[#141414]/45 backdrop-blur-xs text-[#FFFFFF] text-[12.5px] font-bold">
              {cat.label}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center text-[#FFFFFF] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] hover:opacity-75 cursor-pointer"
              aria-label="Close stories"
            >
              <X size={24} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Bottom Story CTA */}
        {isCurrent && (
          <div className="absolute bottom-[max(24px,env(safe-area-inset-bottom))] left-4 right-4 z-20 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => {
                onClose();
                onAction(slide);
              }}
              className="pointer-events-auto px-5 py-3 rounded-full bg-[#FFFFFF] text-[#141414] text-[13.5px] font-bold shadow-lg cursor-pointer hover:bg-[#F3EFEA] transition-colors"
            >
              {cat.label} →
            </button>
          </div>
        )}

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
            ? 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)'
            : snapBack
            ? 'transform 220ms ease-out'
            : 'none',
        }}
        className="relative w-full h-[100dvh]"
      >
        {/* Current Category Face */}
        {renderFace(currentCat, slideIndex, true, `rotateY(0deg) translateZ(${halfW}px)`, 'cur')}

        {/* Next Category Face (right side of 3D cube, pre-mounted for zero-flicker rotation) */}
        {nextCat &&
          renderFace(nextCat, 0, false, `rotateY(90deg) translateZ(${halfW}px)`, 'next')}

        {/* Previous Category Face (left side of 3D cube, pre-mounted for zero-flicker rotation) */}
        {prevCat &&
          renderFace(prevCat, 0, false, `rotateY(-90deg) translateZ(${halfW}px)`, 'prev')}
      </div>
    </div>,
    document.body
  );
}
