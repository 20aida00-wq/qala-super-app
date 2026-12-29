'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpDown, Check, Search, SlidersHorizontal, X } from 'lucide-react';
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
    fetchCategoriesCached,
    fetchCategoryStoresCached,
    trackEvent,
  } = useQala();

  const [categories, setCategories] = useState<Category[]>([]);
  const [catsLoaded, setCatsLoaded] = useState(false);
  const [stores, setStores] = useState<Store[]>([]);
  const [loadedStoresKey, setLoadedStoresKey] = useState('');

  // Search, Filters & Sort inside the sheet (TZ Sections 4 & 5)
  const [categoryQuery, setCategoryQuery] = useState('');
  const [sort, setSort] = useState<'rating' | 'faster' | 'cheaper'>('rating');
  const [pendingSort, setPendingSort] = useState<'rating' | 'faster' | 'cheaper'>('rating');
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [discount, setDiscount] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [rating45, setRating45] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Left-edge swipe right-to-back state
  const [dragX, setDragX] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Sync parallax push-back to the exact double-rAF frame StoreSheet begins sliding in
  const [storePushed, setStorePushed] = useState(false);
  useEffect(() => {
    if (!storeSheetSlug) {
      queueMicrotask(() => setStorePushed(false));
      return;
    }
    let innerRaf = 0;
    const raf1 = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setStorePushed(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, [storeSheetSlug]);

  const storesQueryKey = categorySheetSlug
    ? `${categorySheetSlug}|${sort}|${freeDelivery}|${discount}|${openNow}|${rating45}`
    : '';
  const loadingCats = isCategorySheetOpen && !catsLoaded;
  const loadingStores = Boolean(categorySheetSlug) && loadedStoresKey !== storesQueryKey;

  const handleClose = () => {
    setDragX(0);
    setSwiping(false);
    touchStartX.current = null;
    touchStartY.current = null;
    setCategoryQuery('');
    setIsSortOpen(false);
    closeCategorySheet();
  };

  useEffect(() => {
    if (!isCategorySheetOpen || catsLoaded) return;
    let active = true;
    const loadCats = () => {
      fetchCategoriesCached()
        .then((cats) => {
          if (active) {
            setCategories(Array.isArray(cats) ? cats : []);
            setCatsLoaded(true);
          }
        })
        .catch(() => {
          // Offline: keep skeleton visible
        });
    };
    loadCats();
    window.addEventListener('online', loadCats);
    return () => {
      active = false;
      window.removeEventListener('online', loadCats);
    };
  }, [isCategorySheetOpen, catsLoaded, fetchCategoriesCached]);

  useEffect(() => {
    if (!isCategorySheetOpen || !categorySheetSlug) return;
    let active = true;
    trackEvent('category_view', categorySheetSlug);
    const loadStores = () => {
      const isDefaultQuery = sort === 'rating' && !freeDelivery && !discount && !openNow && !rating45;
      const loader = isDefaultQuery
        ? fetchCategoryStoresCached(categorySheetSlug)
        : (() => {
            const qs = new URLSearchParams({
              category: categorySheetSlug,
              sort,
              ...(freeDelivery ? { freeDelivery: 'true' } : {}),
              ...(discount ? { discount: 'true' } : {}),
              ...(openNow ? { openNow: 'true' } : {}),
              ...(rating45 ? { rating45: 'true' } : {}),
            });
            return fetch(`/api/v1/stores?${qs.toString()}`).then((r) => {
              if (!r.ok) throw new Error('Network error');
              return r.json();
            });
          })();
      loader
        .then((list: Store[]) => {
          if (active) {
            setStores(Array.isArray(list) ? list : []);
            setLoadedStoresKey(storesQueryKey);
          }
        })
        .catch(() => {
          // Offline: keep skeleton visible
        });
    };
    loadStores();
    window.addEventListener('online', loadStores);
    return () => {
      active = false;
      window.removeEventListener('online', loadStores);
    };
  }, [
    isCategorySheetOpen,
    categorySheetSlug,
    sort,
    freeDelivery,
    discount,
    openNow,
    rating45,
    storesQueryKey,
    fetchCategoryStoresCached,
    trackEvent,
  ]);

  const activeCategory = categories.find((c) => c.slug === categorySheetSlug) || null;
  const activeFilterCount =
    (freeDelivery ? 1 : 0) + (discount ? 1 : 0) + (openNow ? 1 : 0) + (rating45 ? 1 : 0);

  const visibleStores = useMemo(() => {
    const q = categoryQuery.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (s) =>
        s.nameRu.toLowerCase().includes(q) ||
        s.nameKz.toLowerCase().includes(q) ||
        s.cuisineRu.toLowerCase().includes(q) ||
        s.cuisineKz.toLowerCase().includes(q)
    );
  }, [stores, categoryQuery]);

  const resetFilters = () => {
    setSort('rating');
    setFreeDelivery(false);
    setDiscount(false);
    setOpenNow(false);
    setRating45(false);
    setCategoryQuery('');
  };

  const sortLabel = (s: 'rating' | 'faster' | 'cheaper') =>
    s === 'rating' ? t.sortRating : s === 'faster' ? t.sortFaster : t.sortCheaper;

  const isPushedBack = Boolean(storeSheetSlug && storePushed);

  return (
    <>
      <AnimatedOverlay
        open={isCategorySheetOpen}
        onClose={handleClose}
        variant="drawer-right"
        zIndexClass="z-[80]"
        ariaLabel={
          activeCategory
            ? pickText(lang, activeCategory.nameRu, activeCategory.nameKz)
            : t.allCategories
        }
      >
        {(visible) => (
          <div
            onTouchStart={(e) => {
              if (e.touches[0].clientX > 20) return;
              touchStartX.current = e.touches[0].clientX;
              touchStartY.current = e.touches[0].clientY;
            }}
            onTouchMove={(e) => {
              if (touchStartX.current === null || touchStartY.current === null) return;
              const dx = e.touches[0].clientX - touchStartX.current;
              const dy = Math.abs(e.touches[0].clientY - touchStartY.current);
              if (!swiping && dx > 12 && dx > dy) {
                setSwiping(true);
              }
              if ((swiping || (dx > 12 && dx > dy)) && dx > 0) {
                setDragX(dx);
              }
            }}
            onTouchEnd={() => {
              if (swiping) {
                setSwiping(false);
                if (dragX > 95) {
                  handleClose();
                } else {
                  setDragX(0);
                }
              }
              touchStartX.current = null;
              touchStartY.current = null;
            }}
            style={
              visible && dragX > 0
                ? { transform: `translateX(${dragX}px)`, transition: swiping ? 'none' : undefined }
                : undefined
            }
            className={`relative bg-[#FAF8F5] w-full h-[100dvh] md:max-w-[920px] md:border-l md:border-[#ECE6DE] shadow-2xl overflow-hidden flex flex-col will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              visible
                ? isPushedBack
                  ? '-translate-x-7'
                  : 'translate-x-0'
                : 'translate-x-full'
            }`}
          >
            {/* Pure GPU dim scrim synchronized with StoreSheet slide-in */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 z-50 bg-[#141414] transition-opacity duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
                visible && isPushedBack ? 'opacity-[0.12]' : 'opacity-0'
              }`}
            />
            {/* Header */}
            <div className="px-4 md:px-6 pt-[max(12px,env(safe-area-inset-top))] pb-3 border-b border-[#ECE6DE] bg-[#FAF8F5]/92 backdrop-blur-xl shrink-0 space-y-2.5">
              {categorySheetSlug ? (
                <>
                  {/* Row 1: Back arrow (left) + Search with loupe (center) + Filter button (right) */}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="qala-icon-btn"
                      aria-label="Back"
                    >
                      <ArrowLeft size={18} strokeWidth={1.9} />
                    </button>

                    <div className="relative flex-1 flex items-center">
                      <Search
                        size={16}
                        strokeWidth={1.65}
                        className="absolute left-3 text-[#6F6A63] pointer-events-none"
                      />
                      <input
                        type="text"
                        value={categoryQuery}
                        onChange={(e) => setCategoryQuery(e.target.value)}
                        placeholder={
                          activeCategory
                            ? activeCategory.slug === 'restaurants'
                              ? lang === 'kz'
                                ? 'Мейрамхана мен тағам іздеу...'
                                : 'Поиск ресторанов и блюд...'
                              : lang === 'kz'
                              ? `${pickText(lang, activeCategory.nameRu, activeCategory.nameKz)} және тауар іздеу...`
                              : `Поиск в «${pickText(lang, activeCategory.nameRu, activeCategory.nameKz)}»...`
                            : t.searchPlaceholder
                        }
                        className="w-full h-10 pl-9 pr-8 rounded-full bg-[#FFFFFF] text-[16px] md:text-[14px] text-[#141414] placeholder-[#6F6A63] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:border-[#DFD8CE] focus:border-[#141414] focus:outline-none transition-colors duration-200"
                      />
                      {categoryQuery && (
                        <button
                          type="button"
                          onClick={() => setCategoryQuery('')}
                          className="absolute right-2.5 text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                          aria-label="Clear"
                        >
                          <X size={15} strokeWidth={1.8} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      id="category-filter-btn"
                      onClick={() => setShowFilters((v) => !v)}
                      className={`px-3.5 h-10 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 border shrink-0 cursor-pointer transition-colors ${
                        showFilters || activeFilterCount > 0
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:bg-[#F3EFEA]'
                      }`}
                    >
                      <SlidersHorizontal size={14} strokeWidth={1.7} />
                      <span>{lang === 'kz' ? 'Сүзгі' : 'Фильтр'}</span>
                      {activeFilterCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold leading-none">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Row 2: Category title + count on left, clean sort pill on right */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="min-w-0">
                      {activeCategory && (
                        <h2 className="text-[17px] font-bold text-[#141414] leading-tight truncate">
                          {pickText(lang, activeCategory.nameRu, activeCategory.nameKz)}
                        </h2>
                      )}
                      <p className="text-[12px] text-[#6F6A63]">
                        {lang === 'kz'
                          ? `${visibleStores.length} мекеме`
                          : (() => {
                              const n = visibleStores.length;
                              const mod10 = n % 10;
                              const mod100 = n % 100;
                              if (mod10 === 1 && mod100 !== 11) return `${n} заведение`;
                              if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} заведения`;
                              return `${n} заведений`;
                            })()}
                      </p>
                    </div>

                    <button
                      type="button"
                      id="category-sort-btn"
                      onClick={() => {
                        setPendingSort(sort);
                        setIsSortOpen(true);
                      }}
                      className="qala-chip px-3 py-1.5 text-[13px] font-semibold shrink-0"
                    >
                      <ArrowUpDown size={13} strokeWidth={1.75} />
                      <span>{sortLabel(sort)}</span>
                      <span className="text-[11px] text-[#6F6A63]">▾</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-3 h-11">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="qala-icon-btn shrink-0"
                    aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
                  >
                    <ArrowLeft size={18} strokeWidth={1.9} />
                  </button>
                  <h2 className="text-[20px] font-bold text-[#141414] tracking-[-0.02em] truncate">
                    {t.allCategories}
                  </h2>
                </div>
              )}

              {/* Collapsible Quick Filter Chips */}
              {categorySheetSlug && showFilters && (
                <div className="pt-2 border-t border-[#ECE6DE] flex flex-wrap gap-1.5 qala-animate-in">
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
              )}
            </div>

            {/* Scrollable Body (keeps room above persistent Bottom Bar) */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-[calc(92px+env(safe-area-inset-bottom))] bg-[#FAF8F5]">
              {!categorySheetSlug ? (
                loadingCats ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="h-[168px] qala-skeleton !rounded-[22px]" />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 qala-animate-in">
                    {categories.map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => setCategorySheetSlug(cat.slug)}
                        className="group relative h-[165px] md:h-[185px] rounded-[22px] overflow-hidden border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] bg-[#EFEAE3] text-left flex flex-col justify-between cursor-pointer qala-press"
                      >
                        <img
                          src={cat.image}
                          alt={pickText(lang, cat.nameRu, cat.nameKz)}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#141414]/80 via-[#141414]/25 to-[#141414]/35" />

                        <div className="relative z-10 p-3 flex items-start justify-between gap-2 w-full">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs text-[#141414] text-[11px] font-semibold truncate max-w-[75%]">
                            {pickText(lang, cat.badgeRu, cat.badgeKz)}
                          </span>
                          <span className="w-7 h-7 rounded-full bg-[#FFFFFF]/20 backdrop-blur-xs text-[#FFFFFF] flex items-center justify-center group-hover:bg-[#EAB308] group-hover:text-[#FFFFFF] transition-colors shrink-0">
                            <ArrowRight size={13} strokeWidth={1.85} />
                          </span>
                        </div>

                        <div className="relative z-10 p-3">
                          <h3 className="text-[16px] md:text-[18px] font-bold text-[#FFFFFF] leading-tight">
                            {pickText(lang, cat.nameRu, cat.nameKz)}
                          </h3>
                          <p className="text-[12px] text-[#FFFFFF]/85 mt-0.5 line-clamp-1">
                            {pickText(lang, cat.subtitleRu, cat.subtitleKz)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )
              ) : loadingStores ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-[235px] qala-skeleton" />
                  ))}
                </div>
              ) : visibleStores.length === 0 ? (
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
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  {visibleStores.map((st, idx) => (
                    <div
                      key={st.slug}
                      className="qala-page-enter"
                      style={{ animationDelay: `${Math.min(idx * 25, 150)}ms`, animationFillMode: 'both' }}
                    >
                      <StoreCard
                        store={st}
                        lang={lang}
                        onSelect={(selected) => openStoreSheet(selected.slug, selected)}
                      />
                    </div>
                  ))}
                </div>
              )}

              {categorySheetSlug && (
                <div className="mt-6 text-center">
                  <Link
                    href={`/${lang}/${categorySheetSlug}`}
                    onClick={closeCategorySheet}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6F6A63] hover:text-[#141414]"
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

      {/* Sort Sheet ("Порядок") ~1/3 screen height (TZ Section 5) */}
      <AnimatedOverlay
        open={isSortOpen}
        onClose={() => setIsSortOpen(false)}
        variant="sheet"
        zIndexClass="z-[82]"
        ariaLabel={lang === 'kz' ? 'Тәртіп' : 'Порядок'}
      >
        {(visible) => (
          <div
            className={`w-full md:max-w-[460px] h-[36dvh] min-h-[250px] bg-[#FAF8F5] rounded-t-[28px] border-t border-[#ECE6DE] shadow-2xl flex flex-col will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              visible ? 'translate-y-0' : 'translate-y-full'
            }`}
          >
            {/* Header: Закрыть (left) | Порядок (center) | Выбрать (right) */}
            <div className="px-5 h-[56px] border-b border-[#ECE6DE] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setIsSortOpen(false)}
                className="text-[14px] font-medium text-[#6F6A63] hover:text-[#141414] cursor-pointer"
              >
                {lang === 'kz' ? 'Жабу' : 'Закрыть'}
              </button>
              <h3 className="text-[16px] font-bold text-[#141414]">
                {lang === 'kz' ? 'Тәртіп' : 'Порядок'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSort(pendingSort);
                  setIsSortOpen(false);
                }}
                className="text-[14px] font-bold text-[#141414] hover:opacity-70 cursor-pointer"
              >
                {lang === 'kz' ? 'Таңдау' : 'Выбрать'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 pb-[calc(16px+env(safe-area-inset-bottom))]">
              {(['rating', 'faster', 'cheaper'] as const).map((option) => {
                const active = pendingSort === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPendingSort(option)}
                    className={`w-full px-4 py-3 rounded-[16px] border flex items-center justify-between text-[15px] font-semibold transition-colors duration-200 cursor-pointer qala-press ${
                      active
                        ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                        : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] hover:border-[#141414]/30'
                    }`}
                  >
                    <span>{sortLabel(option)}</span>
                    {active && <Check size={17} strokeWidth={2.2} />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </AnimatedOverlay>
    </>
  );
}
