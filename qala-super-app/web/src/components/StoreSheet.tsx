'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BellRing,
  Check,
  Clock,
  Info,
  Minus,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedHeart } from './AnimatedHeart';
import { AnimatedOverlay } from './AnimatedOverlay';
import { AnimatedNumber } from './AnimatedNumber';
import { CourierBoxIcon } from './CourierBoxIcon';
import { EmptyState } from './EmptyState';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Product, Store } from '@/lib/types';

export function StoreSheet({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const {
    user,
    toggleFavoriteStore,
    carts,
    addToCart,
    updateItemQuantity,
    openProductModal,
    productModal,
    isCartDrawerOpen,
    setCartDrawerOpen,
    storeSheetSlug,
    storeSheetPreview,
    closeStoreSheet,
    closeAllSheets,
    fetchStoreDetailCached,
    getCachedStoreDetail,
    trackEvent,
    showToast,
    requestPushPermission,
  } = useQala();

  const [storeData, setStoreData] = useState<{
    slug: string;
    detail: (Store & { products: Product[] }) | null;
    notFound: boolean;
  }>({ slug: '', detail: null, notFound: false });
  const [menuQuery, setMenuQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [remindedSlugs, setRemindedSlugs] = useState<Record<string, boolean>>({});
  const [showHeaderTitle, setShowHeaderTitle] = useState(false);

  // Left-edge swipe right-to-dismiss state
  const [dragX, setDragX] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Resolve full store detail synchronously from state or cache; fall back to card preview on frame 0
  // Keep last rendered store visible during exit transition (when storeSheetSlug becomes null)
  const effectiveSlug = storeSheetSlug || storeData.slug || storeSheetPreview?.slug || '';
  const cachedFull = effectiveSlug
    ? (getCachedStoreDetail(effectiveSlug) as (Store & { products?: Product[] }) | null)
    : null;
  const fullDetail =
    storeData.slug === effectiveSlug && storeData.detail
      ? storeData.detail
      : cachedFull && Array.isArray(cachedFull.products)
      ? (cachedFull as Store & { products: Product[] })
      : null;
  const previewStore =
    storeSheetPreview && storeSheetPreview.slug === effectiveSlug ? storeSheetPreview : null;
  const store: Store | null = fullDetail || previewStore;
  const productsLoading = Boolean(storeSheetSlug) && !fullDetail && !(storeData.slug === storeSheetSlug && storeData.notFound);
  const notFoundErr = Boolean(storeSheetSlug) && storeData.slug === storeSheetSlug && storeData.notFound;
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    if (!productsLoading) {
      queueMicrotask(() => setShowSkeleton(false));
      return;
    }
    const timer = setTimeout(() => setShowSkeleton(true), 120);
    return () => clearTimeout(timer);
  }, [productsLoading]);

  // Reset scroll position and header title when opening a new store
  useEffect(() => {
    if (!storeSheetSlug) return;
    queueMicrotask(() => setShowHeaderTitle(false));
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [storeSheetSlug]);

  const handleClose = () => {
    setDragX(0);
    setSwiping(false);
    setShowHeaderTitle(false);
    touchStartX.current = null;
    touchStartY.current = null;
    setMenuQuery('');
    setSelectedSection('');
    closeStoreSheet();
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const raw = localStorage.getItem('qala_open_reminders');
        if (raw) setRemindedSlugs(JSON.parse(raw));
      } catch {
        // ignore
      }
    });
  }, []);

  const handleRemindOpen = async (targetStore: Store) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(12);
      } catch {
        // ignore
      }
    }
    const next = { ...remindedSlugs, [targetStore.slug]: true };
    setRemindedSlugs(next);
    try {
      localStorage.setItem('qala_open_reminders', JSON.stringify(next));
    } catch {
      // ignore
    }
    await requestPushPermission().catch(() => {});
    showToast(
      lang === 'kz'
        ? `${targetStore.nameKz} ашылғанда еске саламыз`
        : `Напомним, когда ${targetStore.nameRu} откроется (${targetStore.opensAt})`
    );
  };

  useEffect(() => {
    if (!storeSheetSlug) return;
    let active = true;
    trackEvent('store_view', storeSheetSlug);

    const loadStore = () => {
      fetchStoreDetailCached(storeSheetSlug)
        .then((data) => {
          if (!active) return;
          if (!data) {
            setStoreData({ slug: storeSheetSlug, detail: null, notFound: true });
          } else {
            setStoreData({
              slug: storeSheetSlug,
              detail: data as Store & { products: Product[] },
              notFound: false,
            });
          }
        })
        .catch(() => {
          // Offline / network error: keep preview/skeleton visible instead of showing "Заведение не найдено"
        });
    };

    loadStore();
    window.addEventListener('online', loadStore);
    return () => {
      active = false;
      window.removeEventListener('online', loadStore);
    };
  }, [storeSheetSlug, fetchStoreDetailCached, trackEvent]);

  const sections = useMemo(() => {
    if (!fullDetail?.products) return [];
    const q = menuQuery.trim().toLowerCase();
    const filtered = q
      ? fullDetail.products.filter(
          (p) =>
            p.nameRu.toLowerCase().includes(q) ||
            p.nameKz.toLowerCase().includes(q) ||
            p.compositionRu.toLowerCase().includes(q)
        )
      : fullDetail.products;

    const map = new Map<string, Product[]>();
    for (const p of filtered) {
      const secName = pickText(lang, p.sectionRu, p.sectionKz);
      const arr = map.get(secName) || [];
      arr.push(p);
      map.set(secName, arr);
    }
    return Array.from(map.entries()).map(([title, items]) => ({ title, items }));
  }, [fullDetail, menuQuery, lang]);

  const activeSection =
    selectedSection && sections.some((s) => s.title === selectedSection)
      ? selectedSection
      : sections[0]?.title || '';

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch.clientX <= 24) {
      touchStartX.current = touch.clientX;
      touchStartY.current = touch.clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.touches[0].clientY - touchStartY.current);
    if (!swiping && dx > 12 && dx > dy) {
      setSwiping(true);
    }
    if ((swiping || (dx > 12 && dx > dy)) && dx > 0) {
      setDragX(dx);
    }
  };

  const handleTouchEnd = () => {
    if (swiping) {
      setSwiping(false);
      if (dragX > 100) {
        handleClose();
      } else {
        setDragX(0);
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const isFav = Boolean(store && user?.favorites.includes(store.slug));
  const storeBucket = store ? carts[store.slug] : undefined;
  const storeBucketTotal = storeBucket
    ? storeBucket.items.reduce((s, i) => s + i.price * i.quantity, 0)
    : 0;
  const storeBucketCount = storeBucket
    ? storeBucket.items.reduce((s, i) => s + i.quantity, 0)
    : 0;

  return (
    <AnimatedOverlay
      open={Boolean(storeSheetSlug)}
      onClose={handleClose}
      variant="drawer-right"
      zIndexClass="z-[85]"
      ariaLabel={store ? pickText(lang, store.nameRu, store.nameKz) : 'Store'}
    >
      {(visible) => (
        <aside
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={
            visible && dragX > 0
              ? {
                  transform: `translateX(${dragX}px)`,
                  transition: swiping ? 'none' : undefined,
                }
              : undefined
          }
          className={`relative w-full md:max-w-[920px] bg-[#FAF8F5] h-[100dvh] shadow-2xl md:border-l md:border-[#ECE6DE] flex flex-col overflow-hidden will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible
              ? 'translate-x-0'
              : 'translate-x-full'
          }`}
        >
          {/* Pure GPU dim scrim when ProductModal or CartDrawer overlays StoreSheet */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 z-50 bg-[#141414] transition-opacity duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              visible && (productModal || isCartDrawerOpen) ? 'opacity-[0.08]' : 'opacity-0'
            }`}
          />
          {/* Floating / Sticky Top Bar */}
          <div
            className={`absolute top-0 left-0 right-0 z-30 px-4 py-2.5 pt-[max(10px,env(safe-area-inset-top))] flex items-center justify-center min-h-[54px] transition-colors duration-200 ${
              showHeaderTitle
                ? 'border-b border-[#ECE6DE] bg-[#FAF8F5]/94 backdrop-blur-xl pointer-events-auto'
                : 'border-b border-transparent bg-transparent pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={handleClose}
              className={`qala-icon-btn absolute left-4 pointer-events-auto ${
                showHeaderTitle
                  ? ''
                  : '!bg-[#FFFFFF]/88 backdrop-blur-md !border-white/40 shadow-[0_4px_14px_rgba(20,20,20,0.12)]'
              }`}
              aria-label="Back"
            >
              <ArrowLeft size={18} strokeWidth={1.9} />
            </button>

            {store && (
              <span
                className={`text-[16px] font-bold text-[#141414] truncate max-w-[60%] text-center transition-[opacity,transform] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
                  showHeaderTitle ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'
                }`}
              >
                {pickText(lang, store.nameRu, store.nameKz)}
              </span>
            )}

            <div className="absolute right-4 flex items-center shrink-0 pointer-events-auto">
              {store && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteStore(store.slug);
                  }}
                  className={`qala-icon-btn ${
                    showHeaderTitle
                      ? ''
                      : '!bg-[#FFFFFF]/88 backdrop-blur-md !border-white/40 shadow-[0_4px_14px_rgba(20,20,20,0.12)]'
                  }`}
                  aria-label={t.favorites}
                >
                  <AnimatedHeart active={isFav} size={17} strokeWidth={1.8} />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Store Content with Scroll-Spy */}
          <div
            ref={scrollContainerRef}
            onScroll={(e) => {
              const scrollTop = e.currentTarget.scrollTop;
              setShowHeaderTitle(scrollTop > 145);
              if (sections.length === 0) return;
              const containerTop = e.currentTarget.getBoundingClientRect().top;
              let current = sections[0].title;
              for (const sec of sections) {
                const el = document.getElementById(`sheet-sec-${sec.title}`);
                if (el && el.getBoundingClientRect().top - containerTop <= 130) {
                  current = sec.title;
                }
              }
              if (current !== activeSection) {
                setSelectedSection(current);
              }
            }}
            style={{ WebkitOverflowScrolling: 'touch' }}
            className={`flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y ${
              storeBucketCount > 0
                ? 'pb-[calc(96px+env(safe-area-inset-bottom))] md:pb-24'
                : 'pb-[calc(32px+env(safe-area-inset-bottom))] md:pb-8'
            } bg-[#FAF8F5]`}
          >
            {!store && productsLoading ? (
              showSkeleton ? (
                <div className="space-y-4">
                  <div className="w-full h-[252px] md:h-[280px] qala-skeleton !rounded-none" />
                  <div className="px-4 md:px-6 grid grid-cols-2 md:grid-cols-3 gap-3.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="h-[230px] qala-skeleton" />
                    ))}
                  </div>
                </div>
              ) : null
            ) : notFoundErr || !store ? (
              <div className="px-4 md:px-6 pt-16">
                <EmptyState
                  icon={Search}
                  title="Заведение не найдено"
                  description="Выберите другое заведение из каталога QALA."
                  ctaLabel={lang === 'kz' ? 'Артқа' : 'Назад'}
                  onAction={handleClose}
                />
              </div>
            ) : (
              <div>
                {/* Store Hero Photo + Overlapping Sheet Info Card (full-bleed edge-to-edge) */}
                <div className="relative w-full">
                  <div className={`w-full relative h-[250px] md:h-[285px] overflow-hidden ${!store.isOpen ? 'bg-[#141414]' : 'bg-[#EFEAE3]'}`}>
                    <img
                      src={store.image}
                      alt={pickText(lang, store.nameRu, store.nameKz)}
                      className={`w-full h-full object-cover ${
                        !store.isOpen ? 'grayscale opacity-55' : ''
                      }`}
                    />
                    <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 via-black/10 to-transparent" />
                  </div>

                  {/* Overlapping Rounded Sheet Info Card */}
                  <div className="w-full -mt-7 relative z-10 rounded-t-[28px] bg-[#FAF8F5] px-4 md:px-6 pt-5 pb-3 space-y-3.5">
                    <div>
                      {!store.isOpen && (
                        <span className="inline-block mb-1.5 px-2.5 py-0.5 rounded-full bg-[#DC2626] text-[#FFFFFF] text-[11px] font-bold">
                          {t.closedBadge} {store.opensAt}
                        </span>
                      )}
                      <h2 className="text-[26px] md:text-[30px] font-bold text-[#141414] tracking-[-0.025em] leading-tight">
                        {pickText(lang, store.nameRu, store.nameKz)}
                      </h2>
                      <p className="text-[13.5px] text-[#6F6A63] mt-1 leading-relaxed">
                        {pickText(lang, store.descriptionRu, store.descriptionKz)} · ★ {store.rating.toFixed(1)} ({store.reviewsCount} {lang === 'kz' ? 'тапсырыс' : 'заказов'})
                      </p>
                    </div>

                    {/* 3 Metric Pill Cards */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[18px] py-3 px-2 text-center shadow-[var(--shadow-soft)]">
                        <div className="text-[15px] font-bold text-[#141414] leading-tight qala-nums">
                          {store.etaMin}–{store.etaMax}
                        </div>
                        <div className="text-[11.5px] text-[#6F6A63] mt-0.5">
                          {lang === 'kz' ? 'минут' : 'минут'}
                        </div>
                      </div>

                      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[18px] py-3 px-2 text-center shadow-[var(--shadow-soft)]">
                        <div className="text-[15px] font-bold text-[#141414] leading-tight qala-nums">
                          {store.deliveryFee === 0 ? '0 ₸' : formatTenge(store.deliveryFee)}
                        </div>
                        <div className="text-[11.5px] text-[#6F6A63] mt-0.5 qala-nums truncate">
                          {t.minOrderFrom} {formatTenge(store.minOrder)}
                        </div>
                      </div>

                      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[18px] py-3 px-2 text-center shadow-[var(--shadow-soft)]">
                        <div className="text-[15px] font-bold text-[#141414] leading-tight inline-flex items-center justify-center gap-1 qala-nums">
                          <Star size={13} className="fill-[#F59E0B] text-[#F59E0B]" />
                          <span>{store.rating.toFixed(1)}</span>
                        </div>
                        <div className="text-[11.5px] text-[#6F6A63] mt-0.5">
                          {lang === 'kz' ? 'рейтинг' : 'рейтинг'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Closed Store Notice + "Напомнить об открытии" */}
                {!store.isOpen && (
                  <div className="mx-4 md:mx-6 mb-3 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#141414]">
                        {lang === 'kz'
                          ? `Дүкен ${store.opensAt} уақытында ашылады`
                          : `Заведение откроется в ${store.opensAt}`}
                      </p>
                      <p className="text-[12px] text-[#6F6A63]">
                        {lang === 'kz'
                          ? 'Ашылған сәтте хабарлама жібереміз'
                          : 'Пришлём уведомление, как только начнём принимать заказы'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemindOpen(store)}
                      disabled={Boolean(remindedSlugs[store.slug])}
                      className={`px-3.5 py-2 rounded-[12px] text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                        remindedSlugs[store.slug]
                          ? 'bg-[#E5DFD7] text-[#6F6A63] cursor-default'
                          : 'bg-[#141414] text-[#FFFFFF] hover:bg-[#262626]'
                      }`}
                    >
                      {remindedSlugs[store.slug] ? (
                        <>
                          <Check size={14} strokeWidth={2.2} />
                          <span>{lang === 'kz' ? 'Қосылды' : 'Напомню'}</span>
                        </>
                      ) : (
                        <>
                          <BellRing size={14} strokeWidth={1.8} />
                          <span>{lang === 'kz' ? 'Еске салу' : 'Напомнить'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className={`px-4 md:px-6 space-y-3 ${!store.isOpen ? 'grayscale opacity-60' : ''}`}>
                {productsLoading ? (
                  showSkeleton ? (
                    <div className="pt-2 grid grid-cols-2 md:grid-cols-3 gap-3">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="h-[220px] qala-skeleton" />
                      ))}
                    </div>
                  ) : null
                ) : (
                  <div className="space-y-3 qala-page-enter">
                    {/* Sticky Section Pill Tabs with right fade-out */}
                    <div className="!mt-0 sticky top-[calc(52px+env(safe-area-inset-top))] z-20 -mx-4 px-4 md:-mx-6 md:px-6 pt-1 pb-2 bg-[#FAF8F5]/94 backdrop-blur-xl">
                      <div className="relative">
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pr-8">
                          {sections.map((sec) => (
                            <button
                              key={sec.title}
                              type="button"
                              onClick={() => {
                                setSelectedSection(sec.title);
                                document
                                  .getElementById(`sheet-sec-${sec.title}`)
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className={`qala-chip px-3 py-1.5 text-[13px] font-semibold ${
                                activeSection === sec.title ? 'qala-chip-active' : ''
                              }`}
                            >
                              {sec.title}
                            </button>
                          ))}
                        </div>
                        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-9 bg-gradient-to-l from-[#FAF8F5] to-transparent" />
                      </div>
                    </div>

                    {/* Product Sections */}
                    {sections.length === 0 ? (
                      <EmptyState
                        icon={Search}
                        title={t.emptySearchTitle}
                        description={t.emptySearchDesc}
                        ctaLabel={t.resetFilters}
                        onAction={() => setMenuQuery('')}
                      />
                    ) : (
                      sections.map((sec) => (
                        <section key={sec.title} id={`sheet-sec-${sec.title}`} className="space-y-3 scroll-mt-[52px]">
                          <h3 className="text-[18px] md:text-[20px] font-bold text-[#141414]">
                            {sec.title}
                          </h3>

                          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                            {sec.items.map((product) => {
                              const plainKey = `${product.id}::`;
                              const plainItem = storeBucket?.items.find((i) => i.key === plainKey);
                              const totalQtyOfProduct =
                                storeBucket?.items
                                  .filter((i) => i.productId === product.id)
                                  .reduce((s, i) => s + i.quantity, 0) || 0;

                              return (
                                <div
                                  key={product.id}
                                  className="bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#DFD8CE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] rounded-[16px] overflow-hidden flex flex-col justify-between qala-press"
                                >
                              <button
                                type="button"
                                onClick={() => openProductModal(product, store)}
                                className="text-left block w-full cursor-pointer group"
                              >
                                <div className="relative aspect-[4/3] bg-[#F3EFEA] overflow-hidden">
                                  <img
                                    src={product.image}
                                    alt={pickText(lang, product.nameRu, product.nameKz)}
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04] ${
                                      !product.inStock ? 'grayscale opacity-55' : ''
                                    }`}
                                  />
                                  {product.oldPrice && product.oldPrice > product.price && product.inStock && (
                                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold shadow-2xs qala-nums">
                                      −{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
                                    </span>
                                  )}
                                </div>

                                <div className="px-3 pt-2.5 pb-1">
                                  <p className="text-[14px] md:text-[15px] font-semibold text-[#141414] line-clamp-2 leading-snug">
                                    {pickText(lang, product.nameRu, product.nameKz)}
                                  </p>
                                  <p className="text-[12px] text-[#6F6A63] mt-1">
                                    {pickText(lang, product.weightRu, product.weightKz)}
                                  </p>
                                </div>
                              </button>

                              <div className="px-3 pb-3 pt-2 flex items-center justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openProductModal(product, store)}
                                  className="text-left min-w-0 cursor-pointer qala-nums flex items-baseline gap-1 whitespace-nowrap"
                                >
                                  <span className="text-[15px] font-bold text-[#141414] leading-tight">
                                    {formatTenge(product.price)}
                                  </span>
                                  {product.oldPrice && product.oldPrice > product.price && (
                                    <span className="text-[11px] text-[#9C968E] line-through leading-tight">
                                      {formatTenge(product.oldPrice)}
                                    </span>
                                  )}
                                </button>

                                {!product.inStock ? (
                                  <span className="px-2.5 h-8 rounded-full bg-[#F3EFEA] text-[#9C968E] text-[11px] font-semibold inline-flex items-center shrink-0">
                                    {t.outOfStock}
                                  </span>
                                ) : !store.isOpen ? (
                                  <span className="px-2.5 h-8 rounded-full bg-[#F3EFEA] text-[#9C968E] text-[11px] font-semibold inline-flex items-center shrink-0">
                                    {t.closedBadge}
                                  </span>
                                ) : plainItem && (!product.modifiers || product.modifiers.length === 0) ? (
                                  <div className="h-8 sm:h-9 rounded-full bg-[#141414] text-[#FFFFFF] inline-flex items-center px-1 shrink-0 shadow-2xs">
                                    <button
                                      type="button"
                                      onClick={() => updateItemQuantity(store.slug, plainKey, -1)}
                                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full hover:bg-[#262626] flex items-center justify-center cursor-pointer transition-colors"
                                      aria-label="−"
                                    >
                                      <Minus size={13} strokeWidth={2} />
                                    </button>
                                    <AnimatedNumber value={plainItem.quantity} className="w-4 sm:w-5 text-center text-[12.5px] font-bold qala-nums" />
                                    <button
                                      type="button"
                                      onClick={() => updateItemQuantity(store.slug, plainKey, 1)}
                                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full hover:bg-[#262626] flex items-center justify-center cursor-pointer transition-colors"
                                      aria-label="+"
                                    >
                                      <Plus size={13} strokeWidth={2} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={t.addToCart}
                                    onClick={() => {
                                      if (product.modifiers && product.modifiers.length > 0) {
                                        openProductModal(product, store);
                                      } else {
                                        addToCart(store, product, 1, product.price, [], []);
                                      }
                                    }}
                                    className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] flex items-center justify-center shrink-0 shadow-2xs transition-colors cursor-pointer qala-press"
                                  >
                                    <Plus size={18} strokeWidth={2} />
                                    {totalQtyOfProduct > 0 && (
                                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold flex items-center justify-center ring-2 ring-[#FFFFFF] qala-nums">
                                        <AnimatedNumber value={totalQtyOfProduct} />
                                      </span>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                        </section>
                      ))
                    )}
                  </div>
                )}
                </div>

                <div className="pt-2 text-center">
                  <Link
                    href={`/${lang}/store/${store.slug}`}
                    onClick={closeAllSheets}
                    className="text-[13px] text-[#6F6A63] hover:text-[#141414] underline"
                  >
                    {lang === 'kz' ? 'Толық бетте ашу' : 'Открыть на отдельной странице'}
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Floating Bottom Checkout Pill inside StoreSheet */}
          {store && storeBucketCount > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-4 pb-[max(14px,env(safe-area-inset-bottom))] md:pb-5 pt-2 bg-transparent">
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="pointer-events-auto w-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] rounded-[16px] px-4 py-3.5 shadow-[0_14px_32px_-8px_rgba(20,20,20,0.45)] border border-white/10 flex items-center justify-between text-[15px] font-semibold cursor-pointer qala-press"
              >
                <span className="flex items-center gap-2.5">
                  <CourierBoxIcon size={19} strokeWidth={1.75} />
                  <span>{lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'}</span>
                </span>
                <span className="font-bold qala-nums">
                  <AnimatedNumber value={storeBucketTotal} format={formatTenge} />
                </span>
              </button>
            </div>
          )}
        </aside>
      )}
    </AnimatedOverlay>
  );
}
