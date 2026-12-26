'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Flower2,
  Percent,
  Pill,
  Pizza,
  ShoppingBag,
  Sparkles,
  Star,
  Store as StoreIcon,
  Utensils,
  X,
} from 'lucide-react';
import { AnimatedOverlay } from './AnimatedOverlay';
import type { Lang, Store } from '@/lib/types';

export type DeliveryTimeFilter = 'any' | '30' | '45' | '60' | '60+';
export type HomeSortOption = 'rating' | 'faster' | 'min_order';

export interface HomeFilterState {
  maxEta: DeliveryTimeFilter;
  cuisines: string[];
  openNow: boolean;
  discount: boolean;
  pickup: boolean;
  rating45: boolean;
  sort: HomeSortOption;
}

export const DEFAULT_HOME_FILTERS: HomeFilterState = {
  maxEta: 'any',
  cuisines: [],
  openNow: false,
  discount: false,
  pickup: false,
  rating45: false,
  sort: 'rating',
};

export function applyHomeFilters(stores: Store[], filters: HomeFilterState): Store[] {
  const list = stores.filter((s) => {
    if (filters.openNow && !s.isOpen) return false;
    if (filters.discount && !s.hasDiscount) return false;
    if (filters.rating45 && s.rating < 4.5) return false;
    if (filters.maxEta === '30' && s.etaMax > 30) return false;
    if (filters.maxEta === '45' && s.etaMax > 45) return false;
    if (filters.maxEta === '60' && s.etaMax > 60) return false;
    if (filters.maxEta === '60+' && s.etaMax < 45) return false;

    if (filters.cuisines.length > 0) {
      const hay = `${s.categorySlug} ${s.tags.join(' ')} ${s.cuisineRu} ${s.cuisineKz}`.toLowerCase();
      const matched = filters.cuisines.some((c) => {
        if (c === 'pizza') return hay.includes('пицц') || hay.includes('pizza');
        if (c === 'asian') return hay.includes('суши') || hay.includes('азиат') || hay.includes('asian') || hay.includes('wok');
        if (c === 'grill') return hay.includes('шашлык') || hay.includes('гриль') || hay.includes('бургер');
        if (c === 'breakfast') return hay.includes('завтрак') || hay.includes('breakfast') || hay.includes('выпеч');
        if (c === 'coffee') return hay.includes('кофе') || hay.includes('coffee') || hay.includes('десерт');
        if (c === 'flowers') return s.categorySlug === 'flowers' || hay.includes('цвет') || hay.includes('гүл');
        if (c === 'pharmacy') return s.categorySlug === 'pharmacy' || hay.includes('аптек') || hay.includes('дәрі');
        if (c === 'groceries') return s.categorySlug === 'groceries' || hay.includes('продукт') || hay.includes('маркет');
        return hay.includes(c);
      });
      if (!matched) return false;
    }

    return true;
  });

  if (filters.sort === 'faster') {
    return [...list].sort((a, b) => a.etaMin - b.etaMin);
  }
  if (filters.sort === 'min_order') {
    return [...list].sort((a, b) => a.minOrder - b.minOrder);
  }
  return [...list].sort((a, b) => b.rating - a.rating);
}

export function HomeFilterSheet({
  open,
  lang,
  appliedFilters,
  onClose,
  onApply,
}: {
  open: boolean;
  lang: Lang;
  appliedFilters: HomeFilterState;
  onClose: () => void;
  onApply: (next: HomeFilterState) => void;
}) {
  const [draft, setDraft] = useState<HomeFilterState>(appliedFilters);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canDragRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    Promise.resolve().then(() => {
      setDraft(appliedFilters);
      setDragY(0);
      setDragging(false);
    });
  }, [open, appliedFilters]);

  const toggleCuisine = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      cuisines: prev.cuisines.includes(id)
        ? prev.cuisines.filter((c) => c !== id)
        : [...prev.cuisines, id],
    }));
  };

  const timeOptions: Array<{ id: DeliveryTimeFilter; label: string }> = [
    { id: 'any', label: lang === 'kz' ? 'Кез келген' : 'Любое' },
    { id: '30', label: lang === 'kz' ? '30 мин дейін' : '30 мин' },
    { id: '45', label: lang === 'kz' ? '45 мин дейін' : '45 мин' },
    { id: '60', label: lang === 'kz' ? '60 мин дейін' : '60 мин' },
    { id: '60+', label: '60+ мин' },
  ];

  const cuisineOptions = [
    { id: 'pizza', label: lang === 'kz' ? 'Пицца' : 'Пицца', Icon: Pizza },
    { id: 'asian', label: lang === 'kz' ? 'Суши және Азия' : 'Суши и Азия', Icon: Utensils },
    { id: 'grill', label: lang === 'kz' ? 'Гриль және кәуап' : 'Гриль и шашлык', Icon: Flame },
    { id: 'breakfast', label: lang === 'kz' ? 'Таңғы ас' : 'Завтраки и выпечка', Icon: Sparkles },
    { id: 'coffee', label: lang === 'kz' ? 'Кофе мен тәтті' : 'Кофе и десерты', Icon: Coffee },
    { id: 'flowers', label: lang === 'kz' ? 'Гүлдер' : 'Цветы и подарки', Icon: Flower2 },
    { id: 'pharmacy', label: lang === 'kz' ? 'Дәріхана' : 'Аптека', Icon: Pill },
    { id: 'groceries', label: lang === 'kz' ? 'Азық-түлік' : 'Продукты и маркет', Icon: ShoppingBag },
  ];

  const hasAnyDraft =
    draft.maxEta !== 'any' ||
    draft.cuisines.length > 0 ||
    draft.openNow ||
    draft.discount ||
    draft.pickup ||
    draft.rating45 ||
    draft.sort !== 'rating';

  return (
    <AnimatedOverlay
      open={open}
      onClose={onClose}
      variant="sheet"
      zIndexClass="z-[95]"
      ariaLabel={lang === 'kz' ? 'Сүзгілер' : 'Фильтры и подбор'}
    >
      {(visible) => (
        <div
          onTouchStart={(e) => {
            if (window.innerWidth >= 768) return;
            const atTop = (scrollRef.current?.scrollTop ?? 0) <= 2;
            canDragRef.current = atTop;
            if (atTop) touchStartY.current = e.touches[0].clientY;
          }}
          onTouchMove={(e) => {
            if (!canDragRef.current || touchStartY.current === null) return;
            const dy = e.touches[0].clientY - touchStartY.current;
            if (dy > 6) {
              setDragging(true);
              setDragY(dy);
            }
          }}
          onTouchEnd={() => {
            if (!canDragRef.current) return;
            setDragging(false);
            if (dragY > 85) {
              setDragY(0);
              onClose();
            } else {
              setDragY(0);
            }
            touchStartY.current = null;
            canDragRef.current = false;
          }}
          style={
            visible && dragY > 0
              ? { transform: `translateY(${dragY}px)`, transition: dragging ? 'none' : undefined }
              : undefined
          }
          className={`bg-[#FAF8F5] w-full md:max-w-[540px] h-[100dvh] md:h-auto md:max-h-[86dvh] rounded-none md:rounded-[20px] border-0 md:border md:border-[#E5DFD7] shadow-2xl overflow-hidden flex flex-col transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-full md:translate-y-6 md:scale-[0.95] opacity-0'
          }`}
        >
          {/* Header (swipe-down handle) */}
          <div
            onTouchStart={(e) => {
              if (window.innerWidth >= 768) return;
              e.stopPropagation();
              canDragRef.current = true;
              touchStartY.current = e.touches[0].clientY;
            }}
            className="px-5 pt-[max(12px,env(safe-area-inset-top))] pb-3.5 border-b border-[#E5DFD7] bg-[#FAF8F5] shrink-0"
          >
            <div className="md:hidden w-10 h-1 rounded-full bg-[#D7D0C6] mx-auto mb-2.5" />
            <div className="relative flex items-center justify-center">
              {hasAnyDraft && (
                <button
                  type="button"
                  onClick={() => setDraft(DEFAULT_HOME_FILTERS)}
                  className="absolute left-0 text-[13px] font-semibold text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                >
                  {lang === 'kz' ? 'Тазарту' : 'Сбросить'}
                </button>
              )}
              <h2 className="text-[17px] font-bold text-[#141414]">
                {lang === 'kz' ? 'Санаттар мен сүзгілер' : 'Подбор и фильтры'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="absolute right-0 p-1 text-[#141414] hover:opacity-70 cursor-pointer"
                aria-label="Close"
              >
                <X size={20} strokeWidth={1.9} />
              </button>
            </div>
          </div>

          {/* Scrollable Filter Sections */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* 1. Delivery Time */}
            <section className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[#141414] flex items-center gap-2">
                <Clock size={16} strokeWidth={1.8} />
                <span>{lang === 'kz' ? 'Жеткізу уақыты' : 'Время доставки'}</span>
              </h3>
              <div className="grid grid-cols-5 gap-1.5">
                {timeOptions.map((opt) => {
                  const active = draft.maxEta === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, maxEta: opt.id }))}
                      className={`py-2.5 px-1.5 rounded-[12px] text-[12px] font-semibold border text-center transition-all cursor-pointer qala-press ${
                        active
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7] hover:border-[#141414]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Multi-select Dishes & Cuisines */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[#141414]">
                  {lang === 'kz' ? 'Тағамдар мен асханалар' : 'Блюда и кухни'}
                </h3>
                {draft.cuisines.length > 0 && (
                  <span className="text-[12px] font-semibold text-[#6F6A63]">
                    {lang === 'kz' ? `Таңдалды: ${draft.cuisines.length}` : `Выбрано: ${draft.cuisines.length}`}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {cuisineOptions.map((item) => {
                  const selected = draft.cuisines.includes(item.id);
                  const Icon = item.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleCuisine(item.id)}
                      className={`w-full px-3 py-2.5 rounded-[14px] border text-[12.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer qala-press ${
                        selected
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7] hover:border-[#141414]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon size={14} strokeWidth={1.8} className="shrink-0" />
                        <span className="text-left leading-tight">{item.label}</span>
                      </span>
                      <Check
                        size={13}
                        strokeWidth={2.5}
                        className={`shrink-0 transition-opacity ${selected ? 'opacity-100' : 'opacity-0'}`}
                      />
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Quick Conditions */}
            <section className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[#141414]">
                {lang === 'kz' ? 'Қосымша шарттар' : 'Условия и выгода'}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, openNow: !p.openNow }))}
                  className={`p-3 rounded-[14px] border text-left flex items-center gap-2.5 transition-all cursor-pointer qala-press ${
                    draft.openNow
                      ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                      : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                  }`}
                >
                  <CheckCircle2 size={15} strokeWidth={2} className="shrink-0" />
                  <span className="text-[13px] font-semibold">
                    {lang === 'kz' ? 'Қазір ашық' : 'Работают сейчас'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, discount: !p.discount }))}
                  className={`p-3 rounded-[14px] border text-left flex items-center gap-2.5 transition-all cursor-pointer qala-press ${
                    draft.discount
                      ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                      : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                  }`}
                >
                  <Percent size={15} strokeWidth={2} className="shrink-0" />
                  <span className="text-[13px] font-semibold">
                    {lang === 'kz' ? 'Акциялар' : 'Акции и скидки'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, pickup: !p.pickup }))}
                  className={`p-3 rounded-[14px] border text-left flex items-center gap-2.5 transition-all cursor-pointer qala-press ${
                    draft.pickup
                      ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                      : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                  }`}
                >
                  <StoreIcon size={15} strokeWidth={1.8} className="shrink-0" />
                  <span className="text-[13px] font-semibold">
                    {lang === 'kz' ? 'Өзі алып кету' : 'Самовывоз'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, rating45: !p.rating45 }))}
                  className={`p-3 rounded-[14px] border text-left flex items-center gap-2.5 transition-all cursor-pointer qala-press ${
                    draft.rating45
                      ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                      : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                  }`}
                >
                  <Star size={15} className="fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                  <span className="text-[13px] font-semibold">
                    {lang === 'kz' ? 'Рейтинг 4.5+' : 'Рейтинг 4.5+'}
                  </span>
                </button>
              </div>
            </section>

            {/* 4. Sorting */}
            <section className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[#141414]">
                {lang === 'kz' ? 'Сұрыптау' : 'Сортировка'}
              </h3>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'rating' as const, label: lang === 'kz' ? 'Рейтинг бойынша' : 'По рейтингу' },
                  { id: 'faster' as const, label: lang === 'kz' ? 'Жылдамырақ' : 'Быстрее привезут' },
                  { id: 'min_order' as const, label: lang === 'kz' ? 'Төменгі сома' : 'Меньше минималка' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, sort: s.id }))}
                    className={`px-3.5 py-2 rounded-full border text-[13px] font-medium cursor-pointer transition-colors ${
                      draft.sort === s.id
                        ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                        : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Fixed Bottom Bar: full-width Apply when empty, Cancel + Apply once any option is chosen */}
          <div className="shrink-0 px-4 pt-3.5 pb-[max(24px,env(safe-area-inset-bottom))] border-t border-[#E5DFD7] bg-[#FAF8F5] flex items-center gap-3">
            {hasAnyDraft && (
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-12 rounded-[14px] bg-[#F3EFEA] hover:bg-[#E5DFD7] text-[#141414] text-[14.5px] font-semibold cursor-pointer transition-colors qala-press"
              >
                {lang === 'kz' ? 'Болдырмау' : 'Отменить'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className={`${
                hasAnyDraft ? 'flex-[1.5]' : 'w-full'
              } h-12 rounded-[14px] bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] text-[14.5px] font-semibold cursor-pointer transition-all qala-press`}
            >
              {lang === 'kz' ? 'Қолдану' : 'Применить'}
            </button>
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
