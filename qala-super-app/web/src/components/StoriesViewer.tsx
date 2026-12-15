'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { Lang } from '@/lib/types';

export interface StoryItem {
  id: string;
  label: string;
  image: string;
  hasPercentBadge?: boolean;
  badgeRu: string;
  badgeKz: string;
  titleRu: string;
  titleKz: string;
  subtitleRu: string;
  subtitleKz: string;
  promoCode?: string;
  ctaRu: string;
  ctaKz: string;
  targetCategory?: string;
  href: string;
}

export function StoriesViewer({
  stories,
  initialIndex,
  lang,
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
  const [copied, setCopied] = useState(false);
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

  // Auto-advance progress bar
  useEffect(() => {
    if (!isOpen || paused) return;
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (activeIndex < stories.length - 1) {
            setActiveIndex((idx) => idx + 1);
            setCopied(false);
            return 0;
          } else {
            onClose();
            return 100;
          }
        }
        return prev + 1.25; // ~4 seconds per story
      });
    }, 50);
    return () => clearInterval(interval);
  }, [isOpen, paused, activeIndex, stories.length, onClose]);

  if (!isOpen || !currentStory) return null;

  const goPrev = () => {
    setCopied(false);
    if (activeIndex > 0) {
      setActiveIndex((i) => i - 1);
      setProgress(0);
    } else {
      setProgress(0);
    }
  };

  const goNext = () => {
    setCopied(false);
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

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#000000]/95 flex items-center justify-center qala-animate-in"
      role="dialog"
      aria-modal="true"
      aria-label={currentStory.label}
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        className="relative w-full h-[100dvh] md:max-w-[420px] md:h-[88dvh] md:rounded-[24px] overflow-hidden bg-[#111111] shadow-2xl select-none transition-transform duration-200"
      >
        {/* Fullscreen Rectangular Story Image */}
        <img
          src={currentStory.image}
          alt={currentStory.label}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#000000]/65 via-transparent to-[#000000]/85 pointer-events-none" />

        {/* Top Progress Bars + Header */}
        <div className="relative z-20 px-3.5 pt-[max(14px,env(safe-area-inset-top))] space-y-3">
          {/* Segmented Progress Bars */}
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${stories.length}, minmax(0, 1fr))` }}>
            {stories.map((st, idx) => {
              const fill =
                idx < activeIndex ? 100 : idx === activeIndex ? progress : 0;
              return (
                <div
                  key={st.id}
                  className="h-[2.5px] rounded-full bg-[#FFFFFF]/30 overflow-hidden"
                >
                  <div
                    className="h-full bg-[#FFFFFF] rounded-full transition-[width] duration-75 linear"
                    style={{ width: `${fill}%` }}
                  />
                </div>
              );
            })}
          </div>

          {/* Story Author Row + Clean X Close Button (no background) */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={currentStory.image}
                alt={currentStory.label}
                className="w-8 h-8 rounded-full object-cover ring-1 ring-[#FFFFFF]/60 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#FFFFFF] truncate leading-tight">
                  {currentStory.label}
                </p>
                <p className="text-[11px] text-[#FFFFFF]/75 truncate">
                  {lang === 'kz' ? currentStory.badgeKz : currentStory.badgeRu}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -mr-1 text-[#FFFFFF] hover:opacity-75 cursor-pointer"
              aria-label="Close stories"
            >
              <X size={24} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Left / Right Tap Zones for Previous / Next Story */}
        <div className="absolute inset-0 z-10 flex">
          <button
            type="button"
            onClick={goPrev}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            className="w-[35%] h-full cursor-pointer focus:outline-none"
            aria-label="Previous story"
          />
          <button
            type="button"
            onClick={goNext}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            className="w-[65%] h-full cursor-pointer focus:outline-none"
            aria-label="Next story"
          />
        </div>

        {/* Bottom Promo Content & CTA */}
        <div className="absolute bottom-0 left-0 right-0 z-20 p-5 pb-[max(24px,env(safe-area-inset-bottom))] space-y-3.5">
          <div className="space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full bg-[#FFFFFF]/20 backdrop-blur-xs text-[#FFFFFF] text-[11.5px] font-semibold">
              {lang === 'kz' ? currentStory.badgeKz : currentStory.badgeRu}
            </span>
            <h3 className="text-[24px] font-extrabold text-[#FFFFFF] leading-tight">
              {lang === 'kz' ? currentStory.titleKz : currentStory.titleRu}
            </h3>
            <p className="text-[14px] text-[#FFFFFF]/85 leading-relaxed">
              {lang === 'kz' ? currentStory.subtitleKz : currentStory.subtitleRu}
            </p>
          </div>

          {currentStory.promoCode && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(currentStory.promoCode || '').catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FFFFFF]/15 backdrop-blur-xs border border-[#FFFFFF]/30 text-[#FFFFFF] text-[13px] font-mono font-bold cursor-pointer"
            >
              <span>{currentStory.promoCode}</span>
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onAction(currentStory);
            }}
            className="w-full py-3.5 rounded-[14px] bg-[#FFFFFF] hover:bg-[#F3F4F6] text-[#111111] text-[15px] font-bold shadow-xl cursor-pointer qala-press"
          >
            {lang === 'kz' ? currentStory.ctaKz : currentStory.ctaRu}
          </button>
        </div>
      </div>
    </div>
  );
}
