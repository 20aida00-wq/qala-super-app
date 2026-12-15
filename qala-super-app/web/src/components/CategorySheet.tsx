'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { StoreCard } from './StoreCard';
import { EmptyState } from './EmptyState';
import { pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Category, Lang, Store } from '@/lib/types';

export function CategorySheet({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const {
    isCategorySheetOpen,
    categorySheetSlug,
    closeCategorySheet,
    setCategorySheetSlug,
    storeSheetSlug,
    openStoreSheet,
  } = useQala();

  const [categories, setCategories] = useState<Category[]>([]);
  const [catsLoaded, setCatsLoaded] = useState(false);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadedStoresKey, setLoadedStoresKey] = useState('');

  // Filters & sorting inside the sheet
  const [sort, setSort] = useState<'rating' | 'faster' | 'cheaper'>('rating');
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [discount, setDiscount] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [rating45, setRating45] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Touch drag-to-close state
  const [dragY, setDragY] = useState(0);
  const [draggingSheet, setDraggingSheet] = useState(false);
  const touchStartY = useRef<number | null>(null);

  const storesQueryKey = categorySheetSlug
    ? `${categorySheetSlug}|${sort}|${freeDelivery}|${discount}|${openNow}|${rating45}`
    : '';
  const loadingCats = isCategorySheetOpen && !catsLoaded;
  const loadingStores = Boolean(categorySheetSlug) && loadedStoresKey !== storesQueryKey;

  const handleClose = () => {
    setDragY(0);
    setDraggingSheet(false);
    touchStartY.current = null;
    closeCategorySheet();
  };

  useEffect(() => {
    if (!isCategorySheetOpen || catsLoaded) return;
    let active = true;
    fetch('/api/v1/categories')
      .then((r) => r.json())
      .then((cats: Category[]) => {
        if (active) setCategories(Array.isArray(cats) ? cats : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCatsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [isCategorySheetOpen, catsLoaded]);

  useEffect(() => {
    if (!isCategorySheetOpen || !categorySheetSlug) return;
    let active = true;
    const qs = new URLSearchParams({
      category: categorySheetSlug,
      sort,
      ...(freeDelivery ? { freeDelivery: 'true' } : {}),
      ...(discount ? { discount: 'true' } : {}),
      ...(openNow ? { openNow: 'true' } : {}),
      ...(rating45 ? { rating45: 'true' } : {}),
    });
    fetch(`/api/v1/stores?${qs.toString()}`)
      .then((r) => r.json())
      .then((list: Store[]) => {
        if (active) setStores(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setStores([]);
      })
      .finally(() => {
        if (active) setLoadedStoresKey(storesQueryKey);
      });
    return () => {
      active = false;
    };
  }, [isCategorySheetOpen, categorySheetSlug, sort, freeDelivery, discount, openNow, rating45, storesQueryKey]);

  const resetFilters = () => {
    setSort('rating');
    setFreeDelivery(false);
    setDiscount(false);
    setOpenNow(false);
    setRating45(false);
  };

  const activeCategory = categories.find((c) => c.slug === categorySheetSlug) || null;
  const activeFilterCount =
    Number(freeDelivery) + Number(discount) + Number(openNow) + Number(rating45);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    setDraggingSheet(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    setDraggingSheet(false);
    if (dragY > 110) {
      handleClose();
    } else {
      setDragY(0);
    }
    touchStartY.current = null;
  };

  return (
    <AnimatedOverlay
      open={isCategorySheetOpen}
      onClose={handleClose}
      variant="sheet"
      ariaLabel={
        activeCategory
          ? pickText(lang, activeCategory.nameRu, activeCategory.nameKz)
          : t.allCategories
      }
    >
      {(visible) => (
        <div
          style={
            visible && dragY > 0
              ? {
                  transform: `translateY(${dragY}px)`,
                  transition: draggingSheet ? 'none' : undefined,
                }
              : undefined
          }
          className={`bg-[#FFFFFF] w-full h-[100dvh] rounded-none md:max-w-[1080px] md:h-[92dvh] md:rounded-t-[24px] md:border md:border-[#E5E7EB] shadow-2xl overflow-hidden flex flex-col transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? storeSheetSlug
                ? 'translate-y-0 scale-[0.97] brightness-95'
                : 'translate-y-0 scale-100'
              : 'translate-y-full'
          }`}
        >
          {/* Touch Drag Handle + Header */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="px-4 md:px-6 pt-[max(12px,env(safe-area-inset-top))] pb-3.5 border-b border-[#E5E7EB] bg-[#FFFFFF] shrink-0 select-none"
          >
            <div className="w-10 h-1 rounded-full bg-[#D1D5DB] mx-auto mb-3" />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {categorySheetSlug && (
                  <button
                    type="button"
                    onClick={() => setCategorySheetSlug(null)}
                    className="w-9 h-9 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center text-[#111111] shrink-0 cursor-pointer transition-colors qala-press"
                    aria-label={t.allCategories}
                  >
                    <ArrowLeft size={17} strokeWidth={1.75} />
                  </button>
                )}
                <div className="min-w-0">
                  <h2 className="text-[19px] md:text-[22px] font-bold text-[#111111] truncate leading-tight">
                    {activeCategory
                      ? pickText(lang, activeCategory.nameRu, activeCategory.nameKz)
                      : t.allCategories}
                  </h2>
                  <p className="text-[12.5px] text-[#6B7280] truncate mt-0.5">
                    {activeCategory
                      ? pickText(lang, activeCategory.subtitleRu, activeCategory.subtitleKz)
                      : lang === 'kz'
                      ? 'Абай қаласы бойынша QALA жедел жеткізу бағыттары'
                      : 'Выберите направление экспресс-доставки в г. Абай'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {categorySheetSlug && (
                  <button
                    type="button"
                    onClick={() => setShowFilters((v) => !v)}
                    className={`qala-btn-secondary px-3 py-2 text-[12.5px] relative ${
                      showFilters || activeFilterCount > 0 ? '!border-[#111111]' : ''
                    }`}
                  >
                    <SlidersHorizontal size={15} strokeWidth={1.6} />
                    <span className="hidden sm:inline">{t.filters}</span>
                    {activeFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#111111] text-[#FFFFFF] text-[10px] font-bold leading-none">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-9 h-9 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center text-[#111111] cursor-pointer transition-colors"
                  aria-label="Close"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Quick Category Switcher Strip when a category is selected */}
            {categorySheetSlug && categories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-3">
                {categories.map((cat) => {
                  const active = cat.slug === categorySheetSlug;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => setCategorySheetSlug(cat.slug)}
                      className={`qala-chip px-3 py-1.5 text-[12.5px] shrink-0 ${
                        active ? 'qala-chip-active' : ''
                      }`}
                    >
                      {pickText(lang, cat.nameRu, cat.nameKz)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Collapsible Filter & Sort Bar */}
            {categorySheetSlug && showFilters && (
              <div className="mt-3 pt-3 border-t border-[#F3F4F6] space-y-2.5 qala-animate-in">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(['rating', 'faster', 'cheaper'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSort(s)}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-semibold shrink-0 cursor-pointer transition-colors ${
                        sort === s
                          ? 'bg-[#111111] text-[#FFFFFF]'
                          : 'bg-[#F3F4F6] text-[#111111]'
                      }`}
                    >
                      {s === 'rating' ? t.sortRating : s === 'faster' ? t.sortFaster : t.sortCheaper}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFreeDelivery((v) => !v)}
                    className={`qala-chip px-3 py-1.5 text-[12px] ${
                      freeDelivery ? 'qala-chip-active' : ''
                    }`}
                  >
                    {t.filterFreeDelivery}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscount((v) => !v)}
                    className={`qala-chip px-3 py-1.5 text-[12px] ${
                      discount ? 'qala-chip-active' : ''
                    }`}
                  >
                    {t.filterDiscounts}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenNow((v) => !v)}
                    className={`qala-chip px-3 py-1.5 text-[12px] ${
                      openNow ? 'qala-chip-active' : ''
                    }`}
                  >
                    {t.filterOpenNow}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRating45((v) => !v)}
                    className={`qala-chip px-3 py-1.5 text-[12px] ${
                      rating45 ? 'qala-chip-active' : ''
                    }`}
                  >
                    {t.filterRating45}
                  </button>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#DC2626] hover:bg-[#DC2626]/10 cursor-pointer"
                    >
                      {t.resetFilters}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-safe bg-[#F3F4F6]/35">
            {!categorySheetSlug ? (
              /* MODE 1: All Categories Grid */
              loadingCats ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-[168px] qala-skeleton" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 qala-animate-in">
                  {categories.map((cat) => (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => setCategorySheetSlug(cat.slug)}
                      className="group relative h-[165px] md:h-[185px] rounded-[16px] overflow-hidden border border-[#E5E7EB] hover:border-[#111111] transition-all bg-[#F3F4F6] text-left flex flex-col justify-between cursor-pointer qala-press"
                    >
                      <img
                        src={cat.image}
                        alt={pickText(lang, cat.nameRu, cat.nameKz)}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/80 via-[#111111]/25 to-[#111111]/35" />

                      <div className="relative z-10 p-3 flex items-start justify-between gap-2 w-full">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/95 text-[#111111] text-[10.5px] font-semibold truncate max-w-[75%]">
                          {pickText(lang, cat.badgeRu, cat.badgeKz)}
                        </span>
                        <span className="w-7 h-7 rounded-full bg-[#FFFFFF]/20 backdrop-blur-xs text-[#FFFFFF] flex items-center justify-center group-hover:bg-[#FFFFFF] group-hover:text-[#111111] transition-colors shrink-0">
                          <ArrowRight size={13} strokeWidth={1.75} />
                        </span>
                      </div>

                      <div className="relative z-10 p-3">
                        <h3 className="text-[16px] md:text-[18px] font-bold text-[#FFFFFF] leading-tight">
                          {pickText(lang, cat.nameRu, cat.nameKz)}
                        </h3>
                        <p className="text-[11.5px] text-[#FFFFFF]/85 mt-0.5 line-clamp-1">
                          {pickText(lang, cat.subtitleRu, cat.subtitleKz)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )
            ) : /* MODE 2: Stores inside selected category */
            loadingStores ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[235px] qala-skeleton" />
                ))}
              </div>
            ) : stores.length === 0 ? (
              <EmptyState
                icon={Search}
                title={t.emptySearchTitle}
                description={t.emptySearchDesc}
                ctaLabel={t.resetFilters}
                onAction={resetFilters}
              />
            ) : (
              <div
                key={categorySheetSlug}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 qala-animate-in"
              >
                {stores.map((st) => (
                  <StoreCard
                    key={st.slug}
                    store={st}
                    lang={lang}
                    onSelect={(selected) => openStoreSheet(selected.slug)}
                  />
                ))}
              </div>
            )}

            {/* Direct page link fallback */}
            {categorySheetSlug && (
              <div className="mt-6 text-center">
                <Link
                  href={`/${lang}/${categorySheetSlug}`}
                  onClick={closeCategorySheet}
                  className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6B7280] hover:text-[#111111]"
                >
                  <span>
                    {lang === 'kz' ? 'Толық бетте ашу' : 'Открыть на отдельной странице'}
                  </span>
                  <ArrowRight size={13} strokeWidth={1.5} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
