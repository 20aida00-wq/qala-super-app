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

export interface StoryOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function StoriesViewer({
  stories,
  initialIndex,
  originRect,
  getOriginRect,
  onClose,
  onViewed,
  onAction,
}: {
  stories: StoryItem[];
  initialIndex: number | null;
  lang: Lang;
  originRect?: StoryOriginRect | null;
  getOriginRect?: (storyId: string) => StoryOriginRect | null;
  onClose: () => void;
  onViewed?: (id: string) => void;
  onAction: (slide: StorySlide) => void;
}) {
  const [catIndex, setCatIndex] = useState(initialIndex ?? 0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  // Instagram-style zoom-from-circle open/close lifecycle
  const [phase, setPhase] = useState<'entering' | 'open' | 'closing'>('entering');
  const [openSettled, setOpenSettled] = useState(false);
  const [closeRect, setCloseRect] = useState<StoryOriginRect | null>(originRect ?? null);

  // 3D Cube horizontal rotation state (-90..90 deg)
  const [cubeAngle, setCubeAngle] = useState(0);
  const [cubeAnimating, setCubeAnimating] = useState(false);
  const [snapBack, setSnapBack] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [viewport, setViewport] = useState(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 390, h: 844 }
  );
  const viewportWidth = viewport.w;

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const gestureLock = useRef<'x' | 'y' | null>(null);
  const cubeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingTargetIdxRef = useRef<number | null>(null);
  const pushedStoryRef = useRef(false);
  const ignoringStoryPopRef = useRef(false);
  const handlingStoryPopRef = useRef(false);
  const closingRef = useRef(false);
  const onViewedRef = useRef(onViewed);
  const getOriginRectRef = useRef(getOriginRect);
  useEffect(() => {
    onViewedRef.current = onViewed;
  }, [onViewed]);
  useEffect(() => {
    getOriginRectRef.current = getOriginRect;
  }, [getOriginRect]);

  const isOpen = initialIndex !== null && initialIndex >= 0 && initialIndex < stories.length;
  const currentCat = isOpen ? stories[catIndex] : null;
  const currentSlides = currentCat?.slides || [];
  const currentSlide = currentSlides[slideIndex] || currentSlides[0] || null;

  useEffect(() => {
    const updateSize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Trigger Instagram zoom-in expansion on double rAF after initial circle-positioned paint
  useEffect(() => {
    if (!isOpen) return;
    let innerRaf = 0;
    const raf1 = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => {
        setPhase('open');
        settleTimerRef.current = setTimeout(() => {
          setOpenSettled(true);
        }, 380);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (innerRaf) cancelAnimationFrame(innerRaf);
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, [isOpen]);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const activeId = stories[catIndex]?.id;
    const targetRect =
      (activeId ? getOriginRectRef.current?.(activeId) : null) ?? originRect ?? null;
    setCloseRect(targetRect);
    setOpenSettled(false);
    setSnapBack(false);
    setDragY(0);
    setPhase('closing');

    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      onClose();
    }, 330);
  }, [stories, catIndex, originRect, onClose]);

  // Preload all story slide images so switching slides or stories never flashes black
  useEffect(() => {
    if (!isOpen) return;
    const urls = new Set<string>();
    for (const st of stories) {
      for (const sl of st.slides) {
        if (sl.image) urls.add(sl.image);
      }
    }
    urls.forEach((src) => {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [isOpen, stories]);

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
        requestClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        requestClose();
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, requestClose]);

  useEffect(() => {
    if (isOpen && currentCat && onViewedRef.current) {
      onViewedRef.current(currentCat.id);
    }
  }, [isOpen, currentCat]);

  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    const preventBgScroll = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    const target = overlayRef.current || document;
    target.addEventListener('touchmove', preventBgScroll as EventListener, { passive: false });

    return () => {
      target.removeEventListener('touchmove', preventBgScroll as EventListener);
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overflow = prevBodyOverflow;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const finishCubeRotation = useCallback(() => {
    const targetIdx = pendingTargetIdxRef.current;
    if (targetIdx === null) return;
    pendingTargetIdxRef.current = null;
    if (cubeTimerRef.current) {
      clearTimeout(cubeTimerRef.current);
      cubeTimerRef.current = null;
    }
    setCubeAnimating(false);
    setCubeAngle(0);
    setCatIndex(targetIdx);
    setSlideIndex(0);
    setProgress(0);
  }, []);

  const rotateToCategory = useCallback(
    (direction: 'next' | 'prev') => {
      if (cubeAnimating || stories.length <= 1) return;
      const targetIdx =
        direction === 'next'
          ? (catIndex + 1) % stories.length
          : (catIndex - 1 + stories.length) % stories.length;
      const targetAngle = direction === 'next' ? -90 : 90;

      pendingTargetIdxRef.current = targetIdx;
      setSnapBack(false);
      setCubeAnimating(true);

      const armFallbackTimer = () => {
        if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
        // Safety fallback in case transitionend is skipped (e.g. reduced motion or background tab)
        cubeTimerRef.current = setTimeout(() => {
          finishCubeRotation();
        }, 460);
      };

      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (cubeAngle === 0) {
        // Ensure browser paints initial 0deg with transition enabled before rotating to ±90deg
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = requestAnimationFrame(() => {
            setCubeAngle(targetAngle);
            armFallbackTimer();
          });
        });
      } else {
        setCubeAngle(targetAngle);
        armFallbackTimer();
      }
    },
    [cubeAnimating, cubeAngle, catIndex, stories.length, finishCubeRotation]
  );

  // 10-second auto-advance per slide (50ms * 200 = 10s)
  useEffect(() => {
    if (!isOpen || phase !== 'open' || paused || cubeAnimating) return;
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
    phase,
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
    if (cubeAnimating || phase !== 'open') return;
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
    if (cubeAnimating || phase !== 'open') return;
    if (slideIndex < currentSlides.length - 1) {
      setSlideIndex((s) => s + 1);
      setProgress(0);
    } else if (stories.length > 1) {
      rotateToCategory('next');
    } else {
      requestClose();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (cubeAnimating || phase !== 'open') return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    gestureLock.current = null;
    setSnapBack(false);
    setPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (
      touchStartX.current === null ||
      touchStartY.current === null ||
      cubeAnimating ||
      phase !== 'open'
    ) {
      return;
    }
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
      if (dragY > 100) {
        requestClose();
      } else {
        setSnapBack(true);
        setDragY(0);
        if (cubeTimerRef.current) clearTimeout(cubeTimerRef.current);
        cubeTimerRef.current = setTimeout(() => setSnapBack(false), 260);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
    gestureLock.current = null;
  };

  const halfW = viewportWidth / 2;
  const nextCat = stories.length > 1 ? stories[(catIndex + 1) % stories.length] : null;
  const prevCat =
    stories.length > 2 ? stories[(catIndex - 1 + stories.length) % stories.length] : null;

  // Compute Instagram zoom-from-circle / collapse-to-circle transform
  const getCollapsedShellStyle = (rect: StoryOriginRect | null | undefined, isClosing: boolean) => {
    const { w, h } = viewport;
    const inView =
      rect &&
      rect.width > 0 &&
      rect.height > 0 &&
      rect.top + rect.height > 0 &&
      rect.top < h &&
      rect.left + rect.width > 0 &&
      rect.left < w;

    if (!inView || !rect) {
      return {
        transform: 'translate3d(0, 28px, 0) scale(0.9)',
        borderRadius: '28px',
        opacity: 0,
      };
    }

    const dx = rect.left + rect.width / 2 - w / 2;
    const dy = rect.top + rect.height / 2 - h / 2;
    const scale = Math.max(0.08, Math.min(0.28, rect.width / Math.min(w, h)));
    return {
      transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
      borderRadius: '180px',
      opacity: isClosing ? 0 : 0.35,
    };
  };

  const isDraggingDown = phase === 'open' && dragY > 0;
  const dragProgress = Math.min(1, dragY / 360);
  const dragScale = Math.max(0.8, 1 - dragProgress * 0.2);
  const dragRadius = Math.min(32, dragY * 0.26);

  const backdropOpacity =
    phase === 'entering'
      ? 0
      : phase === 'closing'
      ? 0
      : isDraggingDown
      ? Math.max(0, 1 - dragProgress * 0.92)
      : 1;

  const shellStyle: React.CSSProperties =
    phase === 'entering'
      ? {
          ...getCollapsedShellStyle(originRect, false),
          transformOrigin: 'center center',
          overflow: 'hidden',
          transition: 'none',
          willChange: 'transform, opacity, border-radius',
        }
      : phase === 'closing'
      ? {
          ...getCollapsedShellStyle(closeRect, true),
          transformOrigin: 'center center',
          overflow: 'hidden',
          transition:
            'transform 320ms cubic-bezier(0.32, 0.72, 0, 1), border-radius 320ms cubic-bezier(0.32, 0.72, 0, 1), opacity 220ms cubic-bezier(0.23, 1, 0.32, 1) 40ms',
          willChange: 'transform, opacity, border-radius',
        }
      : isDraggingDown
      ? {
          transform: `translate3d(0, ${dragY}px, 0) scale(${dragScale.toFixed(4)})`,
          borderRadius: `${dragRadius.toFixed(1)}px`,
          opacity: 1,
          transformOrigin: 'center center',
          overflow: 'hidden',
          transition: 'none',
          willChange: 'transform, border-radius',
        }
      : openSettled && !snapBack
      ? {
          transform: 'none',
          borderRadius: '0px',
          opacity: 1,
          overflow: 'visible',
        }
      : {
          transform: 'translate3d(0, 0, 0) scale(1)',
          borderRadius: '0px',
          opacity: 1,
          transformOrigin: 'center center',
          overflow: 'hidden',
          transition: snapBack
            ? 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1), border-radius 260ms cubic-bezier(0.32, 0.72, 0, 1)'
            : 'transform 360ms cubic-bezier(0.32, 0.72, 0, 1), border-radius 360ms cubic-bezier(0.32, 0.72, 0, 1), opacity 180ms ease-out',
          willChange: 'transform, opacity, border-radius',
        };

  const hudVisible = phase === 'open' && !isDraggingDown;

  const renderFace = (
    cat: StoryItem,
    slideIdx: number,
    isCurrent: boolean,
    faceTransform: string
  ) => {
    const activeIdx = Math.min(Math.max(0, slideIdx), Math.max(0, cat.slides.length - 1));
    const slide = cat.slides[activeIdx] || cat.slides[0];
    if (!slide) return null;
    return (
      <div
        key={cat.id}
        style={{
          transform: faceTransform,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
        }}
        className="absolute inset-0 w-full h-full overflow-hidden bg-[#141414]"
      >
        {/* Keep all slides mounted & pre-decoded inside the face so slide-to-slide switches never blink */}
        {cat.slides.map((sl, idx) => (
          <img
            key={sl.id}
            src={sl.image}
            alt={cat.label}
            loading="eager"
            decoding="sync"
            className={`absolute inset-0 w-full h-full object-cover ${
              idx === activeIdx ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
            }`}
          />
        ))}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#000000]/45 to-transparent pointer-events-none z-[2]" />

        {/* Progress bars & header HUD (fades in smoothly after circle expansion, like Instagram) */}
        <div
          className={`relative z-20 px-3.5 pt-[max(14px,env(safe-area-inset-top))] space-y-2.5 transition-opacity duration-200 ${
            hudVisible ? 'opacity-100 delay-75' : 'opacity-0'
          }`}
        >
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
                    className="w-full h-full bg-[#FFFFFF] rounded-full origin-left will-change-transform transition-transform duration-75 linear"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, fill / 100))})` }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-full bg-[#141414]/45 backdrop-blur-xs text-[#FFFFFF] text-[13px] font-bold">
              {cat.label}
            </span>
            <button
              type="button"
              onClick={requestClose}
              className="w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center text-[#FFFFFF] drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] hover:opacity-75 cursor-pointer"
              aria-label="Close stories"
            >
              <X size={24} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Bottom Story CTA (rendered on all cube faces so it rotates smoothly without popping in) */}
        <div
          className={`absolute bottom-[max(24px,env(safe-area-inset-bottom))] left-4 right-4 z-20 flex justify-center pointer-events-none transition-opacity duration-200 ${
            hudVisible ? 'opacity-100 delay-75' : 'opacity-0'
          }`}
        >
          <button
            type="button"
            tabIndex={isCurrent ? 0 : -1}
            onClick={() => {
              if (!isCurrent) return;
              onClose();
              onAction(slide);
            }}
            className={`${
              isCurrent && hudVisible ? 'pointer-events-auto' : 'pointer-events-none'
            } px-5 py-3 rounded-full bg-[#FFFFFF] text-[#141414] text-[14px] font-bold shadow-lg cursor-pointer hover:bg-[#F3EFEA] transition-colors`}
          >
            {cat.label} →
          </button>
        </div>

        {/* Tap Zones (only on active face when open) */}
        {isCurrent && phase === 'open' && (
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
      ref={overlayRef}
      className="fixed inset-0 z-[100] overflow-hidden select-none touch-none overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-label={currentCat.label}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Dimming black backdrop that fades smoothly on open/close and during swipe-down */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#000000]"
        style={{
          opacity: backdropOpacity,
          transition: isDraggingDown
            ? 'none'
            : phase === 'closing'
            ? 'opacity 280ms ease-out'
            : 'opacity 300ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      />

      {/* Instagram Zoom-From-Circle Shell wrapping the 3D Cube stage */}
      <div
        style={{
          ...shellStyle,
          perspective: '1200px',
          WebkitPerspective: '1200px',
        }}
        className="relative w-full h-[100dvh]"
      >
        <div
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && e.propertyName === 'transform' && cubeAnimating) {
              finishCubeRotation();
            }
          }}
          style={{
            transformStyle: 'preserve-3d',
            WebkitTransformStyle: 'preserve-3d',
            willChange: 'transform',
            transform: `translateZ(-${halfW}px) rotateY(${cubeAngle}deg)`,
            transition: cubeAnimating
              ? 'transform 380ms cubic-bezier(0.32, 0.72, 0, 1)'
              : snapBack
              ? 'transform 240ms cubic-bezier(0.32, 0.72, 0, 1)'
              : 'none',
          }}
          className="relative w-full h-[100dvh]"
        >
          {/* Render active faces in stable story-index order so the visible face is never unmounted OR reordered (insertBefore) on Safari/Chrome */}
          {[
            {
              idx: catIndex,
              cat: currentCat,
              slideIdx: slideIndex,
              isCurrent: true,
              transform: `rotateY(0deg) translateZ(${halfW}px)`,
            },
            ...(nextCat
              ? [
                  {
                    idx: (catIndex + 1) % stories.length,
                    cat: nextCat,
                    slideIdx: 0,
                    isCurrent: false,
                    transform: `rotateY(${stories.length === 2 && cubeAngle > 0 ? -90 : 90}deg) translateZ(${halfW}px)`,
                  },
                ]
              : []),
            ...(prevCat
              ? [
                  {
                    idx: (catIndex - 1 + stories.length) % stories.length,
                    cat: prevCat,
                    slideIdx: 0,
                    isCurrent: false,
                    transform: `rotateY(-90deg) translateZ(${halfW}px)`,
                  },
                ]
              : []),
          ]
            .sort((a, b) => a.idx - b.idx)
            .map((face) => renderFace(face.cat, face.slideIdx, face.isCurrent, face.transform))}
        </div>
      </div>
    </div>,
    document.body
  );
}
