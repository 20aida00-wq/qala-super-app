'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowRight, MapPin, X } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { QalaLogo } from './QalaLogo';
import type { Lang } from '@/lib/types';

const SPLASH_SESSION_KEY = 'qala_pwa_splash_v1';
const ONBOARDING_STORAGE_KEY = 'qala_onboarding_seen_v1';

interface SlideItem {
  id: string;
  image: string;
  badgeRu: string;
  badgeKz: string;
  titleRu: string;
  titleKz: string;
  descRu: string;
  descKz: string;
}

const SLIDES: SlideItem[] = [
  {
    id: 'city',
    image: '/images/qala-onboard-city.jpg',
    badgeRu: 'Еда · Кофе · Цветы',
    badgeKz: 'Тамақ · Кофе · Гүлдер',
    titleRu: 'Весь город в одном приложении',
    titleKz: 'Бүкіл қала бір қосымшада',
    descRu: 'Рестораны, кофейни, десерты, продукты и подарки — собрано в QALA.',
    descKz: 'Мейрамханалар, кофеханалар, десерттер, азық-түлік пен сыйлықтар — бәрі QALA-да.',
  },
  {
    id: 'map',
    image: '/images/qala-onboard-map.jpg',
    badgeRu: 'Живая карта',
    badgeKz: 'Тікелей карта',
    titleRu: 'Следите за курьером на карте',
    titleKz: 'Курьерді картадан бақылаңыз',
    descRu: 'Точное время прибытия, статус готовки и маршрут курьера в реальном времени.',
    descKz: 'Нақты келу уақыты, дайындау күйі және курьер бағыты нақты уақытта.',
  },
  {
    id: 'doorstep',
    image: '/images/qala-onboard-doorstep.jpg',
    badgeRu: 'Доставка за 15 мин',
    badgeKz: '15 минутта жеткізу',
    titleRu: 'Привезём прямо к двери',
    titleKz: 'Есігіңізге дейін жеткіземіз',
    descRu: 'Можно оставить заказ у двери — быстро, аккуратно и без лишних звонков.',
    descKz: 'Тапсырысты есік алдына қалдыруға болады — жылдам, ұқыпты және артық қоңыраусыз.',
  },
];

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

export function QalaWelcomeFlow({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  const { user, openAuthModal } = useQala();

  const [splashState, setSplashState] = useState<'hidden' | 'visible' | 'fading'>('hidden');
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const shouldSkipOnboardingRoute =
    Boolean(pathname?.includes('/checkout')) ||
    Boolean(pathname?.match(/\/orders\/[^/]+/)) ||
    Boolean(pathname?.includes('/become-partner')) ||
    Boolean(pathname?.includes('/become-courier'));

  const openOnboardingIfNeeded = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (shouldSkipOnboardingRoute) return;
    if (window.innerWidth >= 768) return;
    try {
      if (localStorage.getItem(ONBOARDING_STORAGE_KEY)) return;
    } catch {
      return;
    }
    setOnboardingOpen(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setOnboardingVisible(true);
      });
    });
  }, [shouldSkipOnboardingRoute]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone = isStandalonePwa();
    let splashAlreadyShown = true;
    try {
      splashAlreadyShown = Boolean(sessionStorage.getItem(SPLASH_SESSION_KEY));
    } catch {
      splashAlreadyShown = true;
    }

    if (standalone && !splashAlreadyShown) {
      try {
        sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
      } catch {
        // ignore
      }
      queueMicrotask(() => setSplashState('visible'));
      const fadeTimer = setTimeout(() => {
        setSplashState('fading');
      }, 900);
      const hideTimer = setTimeout(() => {
        setSplashState('hidden');
        openOnboardingIfNeeded();
      }, 1260);
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(hideTimer);
      };
    }

    const deferTimer = setTimeout(() => {
      openOnboardingIfNeeded();
    }, 120);
    return () => clearTimeout(deferTimer);
  }, [openOnboardingIfNeeded]);

  // Lock background scroll while splash or onboarding is mounted
  useEffect(() => {
    const locked = splashState !== 'hidden' || onboardingOpen;
    if (!locked) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [splashState, onboardingOpen]);

  const dismissOnboarding = useCallback((openSignInAfter = false) => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setOnboardingVisible(false);
    setTimeout(() => {
      setOnboardingOpen(false);
      if (openSignInAfter) {
        openAuthModal();
      }
    }, 320);
  }, [openAuthModal]);

  const handleNext = () => {
    if (slideIdx < SLIDES.length - 1) {
      setSlideIdx((prev) => prev + 1);
    } else {
      dismissOnboarding(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && slideIdx < SLIDES.length - 1) {
        setSlideIdx((prev) => prev + 1);
      } else if (dx > 0 && slideIdx > 0) {
        setSlideIdx((prev) => prev - 1);
      }
    }
  };

  const currentSlide = SLIDES[slideIdx];
  const isLastSlide = slideIdx === SLIDES.length - 1;

  return (
    <>
      {/* 1. PWA SPLASH SCREEN (Variant 3: Cinematic dark-gold top + QALA courier) */}
      {splashState !== 'hidden' && (
        <div
          aria-hidden={splashState === 'fading'}
          className={`fixed inset-0 z-[120] bg-[#141414] overflow-hidden select-none transition-opacity duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            splashState === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <img
            src="/images/qala-splash-courier.jpg"
            alt=""
            className="absolute inset-0 w-full h-full object-cover object-bottom"
          />
          {/* Rich cinematic dark top gradient for crisp logo contrast */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#141414]/92 via-[#141414]/45 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#141414]/85 via-[#141414]/35 to-transparent" />

          <div className="relative z-10 h-full flex flex-col justify-between px-7 pt-[max(68px,calc(env(safe-area-inset-top)+44px))] pb-[max(34px,calc(env(safe-area-inset-bottom)+20px))]">
            <div className="flex flex-col items-center text-center gap-2.5">
              <div className="inline-flex items-center gap-2">
                <QalaLogo size="lg" inverted />
                <span className="w-7 h-7 rounded-full bg-[#EAB308] text-[#FFFFFF] flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(234,179,8,0.8)]">
                  <MapPin size={15} strokeWidth={2.4} />
                </span>
              </div>
              <p className="text-[14px] font-medium text-[#FFFFFF]/85 tracking-[-0.01em]">
                {lang === 'kz' ? '15 минутта жеткізу' : 'Доставка за 15 минут'}
              </p>
            </div>

            {/* Clean minimal gold loading bar */}
            <div className="w-full max-w-[240px] mx-auto">
              <div className="h-[3.5px] w-full rounded-full bg-[#FFFFFF]/20 overflow-hidden">
                <div className="h-full w-full rounded-full bg-[#EAB308] qala-splash-bar" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. ONE-TIME MOBILE ONBOARDING (Variant 3: Full-bleed hero + overlapping rounded-t-[28px] sheet) */}
      {onboardingOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'kz' ? 'QALA таныстырылымы' : 'Знакомство с QALA'}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`fixed inset-0 z-[110] bg-[#FAF8F5] flex flex-col overflow-hidden md:hidden transition-opacity duration-[320ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            onboardingVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Top Full-Bleed Visual Area */}
          <div className="relative h-[56dvh] min-h-[300px] w-full bg-[#141414] overflow-hidden shrink-0">
            {/* Smooth horizontal image track */}
            <div
              className="flex h-full w-full will-change-transform transition-transform duration-[460ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
              style={{ transform: `translate3d(-${slideIdx * 100}%, 0, 0)` }}
            >
              {SLIDES.map((slide) => (
                <div key={slide.id} className="w-full h-full shrink-0 relative">
                  <img
                    src={slide.image}
                    alt={lang === 'kz' ? slide.titleKz : slide.titleRu}
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#141414]/45 to-transparent pointer-events-none" />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#141414]/30 to-transparent pointer-events-none" />
                </div>
              ))}
            </div>

            {/* Floating Top Bar: Gold pill badge + Close button */}
            <div className="absolute inset-x-0 top-0 z-20 px-4 pt-[max(14px,env(safe-area-inset-top))] flex items-center justify-between gap-2">
              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12px] font-bold shadow-[0_6px_16px_-6px_rgba(20,20,20,0.45)]">
                {lang === 'kz' ? currentSlide.badgeKz : currentSlide.badgeRu}
              </span>
              <button
                type="button"
                onClick={() => dismissOnboarding(false)}
                aria-label={lang === 'kz' ? 'Өткізу' : 'Пропустить'}
                className="w-9 h-9 rounded-full bg-[#FFFFFF]/92 backdrop-blur-md text-[#141414] border border-[#ECE6DE] shadow-[var(--shadow-soft)] flex items-center justify-center cursor-pointer qala-press"
              >
                <X size={17} strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Overlapping Rounded Cream/White Bottom Sheet */}
          <div
            className={`relative z-20 -mt-7 flex-1 bg-[#FFFFFF] rounded-t-[28px] border-t border-[#ECE6DE] shadow-[0_-12px_32px_-16px_rgba(20,20,20,0.2)] px-6 pt-3 pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col justify-between will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              onboardingVisible ? 'translate-y-0' : 'translate-y-8'
            }`}
          >
            <div>
              {/* Sheet Grab Handle */}
              <div className="w-10 h-1 rounded-full bg-[#D7D0C6] mx-auto mb-5" />

              {/* Slide Headline + Description */}
              <div key={currentSlide.id} className="text-center space-y-2.5 qala-animate-in px-1">
                <h2 className="text-[23px] font-extrabold text-[#141414] leading-[1.18] tracking-[-0.025em]">
                  {lang === 'kz' ? currentSlide.titleKz : currentSlide.titleRu}
                </h2>
                <p className="text-[14px] text-[#6F6A63] leading-relaxed max-w-[310px] mx-auto">
                  {lang === 'kz' ? currentSlide.descKz : currentSlide.descRu}
                </p>
              </div>
            </div>

            {/* Dots + Gold CTA */}
            <div className="space-y-3.5 pt-4">
              <div className="flex items-center justify-center gap-2">
                {SLIDES.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`${idx + 1}`}
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer ${
                      idx === slideIdx ? 'w-7 bg-[#EAB308]' : 'w-1.5 bg-[#DED8CF]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full py-3.5 px-5 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] text-[#FFFFFF] text-[15px] font-bold flex items-center justify-center gap-2 shadow-[0_10px_24px_-10px_rgba(234,179,8,0.85)] cursor-pointer qala-press"
              >
                <span>
                  {isLastSlide
                    ? lang === 'kz'
                      ? 'Каталогқа өту'
                      : 'Перейти в каталог'
                    : lang === 'kz'
                    ? 'Келесі'
                    : 'Далее'}
                </span>
                <ArrowRight size={17} strokeWidth={2.2} />
              </button>

              {isLastSlide && !user ? (
                <button
                  type="button"
                  onClick={() => dismissOnboarding(true)}
                  className="w-full py-1.5 text-center text-[13.5px] font-semibold text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer"
                >
                  {lang === 'kz' ? 'Нөмір арқылы кіру' : 'Войти по номеру'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => dismissOnboarding(false)}
                  className="w-full py-1.5 text-center text-[13.5px] font-semibold text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer"
                >
                  {lang === 'kz' ? 'Өткізу' : 'Пропустить'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
