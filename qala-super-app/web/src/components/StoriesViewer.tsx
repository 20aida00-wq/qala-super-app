'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { Lang } from '@/lib/types';

export interface StoryItem {
  id: string;
  label: string;
  image: string;
  storyImage?: string;
  hasPercentBadge?: boolean;
  targetStoreSlug?: string;
  targetProductId?: string;
  targetCategory?: string;
  href: string;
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
  onAction: (story: StoryItem) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(initialIndex ?? 0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dragY, setDragY] = useState(0);

  const touchStartY = useRef<number | null>(null);

  const isOpen = initialIndex !== null && initialIndex >= 0 && initialIndex < stories.length;
  const currentStory = isOpen ? stories[activeIndex] : null;

  // Mark story as viewed
  useEffect(() => {
    if (isOpen && currentStory && onViewed) {
      onViewed(currentStory.id);
    }
  }, [isOpen, currentStory, onViewed]);

  // Lock body scroll
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  // 10-second auto-advance progress bar (50ms * 200 ticks = 10s)
  useEffect(() => {
    if (!isOpen || paused) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (activeIndex < stories.length - 1) {
            setActiveIndex((idx) => idx + 1);
            return 0;
          } else {
            onClose();
            return 100;
          }
        }
        return prev + 0.5;
      });
    }, 50);
    return () => clearInterval(interval);
  }, [isOpen, paused, activeIndex, stories.length, onClose]);

  if (!isOpen || !currentStory || typeof document === 'undefined') return null;

  const goPrev = () => {
    if (activeIndex > 0) {
      setActiveIndex((i) => i - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  };

  const goNext = () => {
    if (activeIndex < stories.length - 1) {
      setActiveIndex((i) => i + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    setPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (dy > 0) setDragY(dy);
  };

  const handleTouchEnd = () => {
    setPaused(false);
    if (dragY > 110) {
      setDragY(0);
      onClose();
    } else {
      setDragY(0);
    }
    touchStartY.current = null;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-[#000000] flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={currentStory.label}
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        className="relative w-full h-[100dvh] overflow-hidden bg-[#111111] select-none transition-transform duration-200"
      >
        {/* Clean Fullscreen Rectangular Photo (no top/bottom clutter) */}
        <img
          src={currentStory.storyImage || currentStory.image}
          alt={currentStory.label}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#000000]/45 to-transparent pointer-events-none" />

        {/* Minimal Top Progress Bars + Clean X Close Icon */}
        <div className="relative z-20 px-3.5 pt-[max(14px,env(safe-area-inset-top))] space-y-2.5">
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${stories.length}, minmax(0, 1fr))` }}
          >
            {stories.map((st, idx) => {
              const fill =
                idx < activeIndex ? 100 : idx === activeIndex ? progress : 0;
              return (
                <div
                  key={st.id}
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

        {/* Tap Zones: Left 25% = Prev | Center 50% = Open Promo Product | Right 25% = Next */}
        <div className="absolute inset-0 z-10 flex">
          <button
            type="button"
            onClick={goPrev}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            className="w-[25%] h-full cursor-pointer focus:outline-none"
            aria-label="Previous story"
          />
          <button
            type="button"
            onClick={() => {
              onClose();
              onAction(currentStory);
            }}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            className="w-[50%] h-full cursor-pointer focus:outline-none"
            aria-label={`Open ${currentStory.label}`}
          />
          <button
            type="button"
            onClick={goNext}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            className="w-[25%] h-full cursor-pointer focus:outline-none"
            aria-label="Next story"
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
