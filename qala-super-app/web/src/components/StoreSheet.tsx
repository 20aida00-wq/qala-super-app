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
    setCartDrawerOpen,
    storeSheetSlug,
    closeStoreSheet,
    closeAllSheets,
    fetchStoreDetailCached,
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

  const loading = Boolean(storeSheetSlug) && storeData.slug !== storeSheetSlug;
  const store = storeData.slug === storeSheetSlug ? storeData.detail : null;
  const notFoundErr = storeData.slug === storeSheetSlug && storeData.notFound;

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
          // Offline / network error: keep skeleton visible instead of showing "Заведение не найдено"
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
    if (!store?.products) return [];
    const q = menuQuery.trim().toLowerCase();
    const filtered = q
      ? store.products.filter(
          (p) =>
            p.nameRu.toLowerCase().includes(q) ||
            p.nameKz.toLowerCase().includes(q) ||
            p.compositionRu.toLowerCase().includes(q)
        )
      : store.products;

    const map = new Map<string, Product[]>();
    for (const p of filtered) {
      const secName = pickText(lang, p.sectionRu, p.sectionKz);
      const arr = map.get(secName) || [];
      arr.push(p);
      map.set(secName, arr);
    }
    return Array.from(map.entries()).map(([title, items]) => ({ title, items }));
  }, [store, menuQuery, lang]);

  const activeSection =
    selectedSection && sections.some((s) => s.title === selectedSection)
      ? selectedSection
      : sections[0]?.title || '';

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch.clientX <= 40) {
      touchStartX.current = touch.clientX;
      touchStartY.current = touch.clientY;
      setSwiping(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.touches[0].clientY - touchStartY.current);
    if (dx > 0 && dx > dy) {
      setDragX(dx);
    }
  };

  const handleTouchEnd = () => {
    setSwiping(false);
    if (dragX > 100) {
      handleClose();
    } else {
      setDragX(0);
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
          className={`relative w-full md:max-w-[920px] bg-[#FAF8F5] h-[100dvh] shadow-2xl md:border-l md:border-[#E5DFD7] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Sticky Top Bar */}
          <div className="relative px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] border-b border-[#E5DFD7] bg-[#FAF8F5] flex items-center justify-center min-h-[52px] shrink-0">
            <button
              type="button"
              onClick={handleClose}
              className="absolute left-3 p-1.5 text-[#141414] hover:opacity-70 cursor-pointer qala-press"
              aria-label="Back"
            >
              <ArrowLeft size={21} strokeWidth={1.85} />
            </button>

            {store && (
              <span
                className={`text-[15.5px] font-bold text-[#141414] truncate max-w-[62%] text-center transition-all duration-200 ${
                  showHeaderTitle ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'
                }`}
              >
                {pickText(lang, store.nameRu, store.nameKz)}
              </span>
            )}

            <div className="absolute right-3 flex items-center shrink-0">
              {store && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteStore(store.slug);
                  }}
                  className="p-1.5 text-[#141414] hover:opacity-80 cursor-pointer"
                  aria-label={t.favorites}
                >
                  <AnimatedHeart active={isFav} size={19} strokeWidth={1.8} />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Store Content with Scroll-Spy */}
          <div
            onScroll={(e) => {
              const scrollTop = e.currentTarget.scrollTop;
              setShowHeaderTitle(scrollTop > 135);
              if (sections.length === 0) return;
              const containerTop = e.currentTarget.getBoundingClientRect().top;
              let current = sections[0].title;
              for (const sec of sections) {
                const el = document.getElementById(`sheet-sec-${sec.title}`);
                if (el && el.getBoundingClientRect().top - containerTop <= 96) {
                  current = sec.title;
                }
              }
              if (current !== activeSection) {
                setSelectedSection(current);
              }
            }}
            className={`flex-1 overflow-y-auto p-4 md:p-6 ${
              storeBucketCount > 0
                ? 'pb-[calc(172px+env(safe-area-inset-bottom))] md:pb-24'
                : 'pb-[calc(112px+env(safe-area-inset-bottom))] md:pb-8'
            } space-y-5 bg-[#FAF8F5]`}
          >
            {loading ? (
              <div className="space-y-5">
                <div className="h-[190px] qala-skeleton" />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-[230px] qala-skeleton" />
                  ))}
                </div>
              </div>
            ) : notFoundErr || !store ? (
              <EmptyState
                icon={Search}
                title="Заведение не найдено"
                description="Выберите другое заведение из каталога QALA."
                ctaLabel={lang === 'kz' ? 'Артқа' : 'Назад'}
                onAction={handleClose}
              />
            ) : (
              <>
                {/* Store Hero Banner */}
                <div className="relative rounded-[16px] overflow-hidden border border-[#E5DFD7] bg-[#141414] h-[185px] md:h-[220px]">
                  <img
                    src={store.image}
                    alt={pickText(lang, store.nameRu, store.nameKz)}
                    className={`w-full h-full object-cover ${
                      !store.isOpen ? 'grayscale opacity-50' : 'opacity-70'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/45 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex flex-col md:flex-row md:items-end justify-between gap-2.5">
                    <div>
                      {!store.isOpen && (
                        <span className="inline-block mb-1.5 px-2.5 py-0.5 rounded-full bg-[#DC2626] text-[#FFFFFF] text-[11px] font-bold">
                          {t.closedBadge} {store.opensAt}
                        </span>
                      )}
                      <h2 className="text-[22px] md:text-[26px] font-bold text-[#FFFFFF] leading-tight">
                        {pickText(lang, store.nameRu, store.nameKz)}
                      </h2>
                      <p className="text-[12.5px] text-[#FFFFFF]/80 mt-0.5 line-clamp-2">
                        {pickText(lang, store.descriptionRu, store.descriptionKz)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#141414] text-[12px] font-bold">
                        <Star size={13} className="fill-[#F59E0B] text-[#F59E0B]" />
                        <span>{store.rating.toFixed(1)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF]/15 backdrop-blur-xs text-[#FFFFFF] text-[12px] font-medium">
                        <Clock size={13} strokeWidth={1.5} />
                        <span>
                          {store.etaMin}–{store.etaMax} {t.deliveryMin}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF]/15 backdrop-blur-xs text-[#FFFFFF] text-[12px] font-medium">
                        <Info size={13} strokeWidth={1.5} />
                        <span>
                          {t.minOrderFrom} {formatTenge(store.minOrder)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Closed Store Notice + "Напомнить об открытии" */}
                {!store.isOpen && (
                  <div className="rounded-[14px] bg-[#F3EFEA] border border-[#E5DFD7] p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-[#141414]">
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
                      className={`px-3.5 py-2 rounded-[11px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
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

                <div className={`space-y-4 ${!store.isOpen ? 'grayscale opacity-60' : ''}`}>
                {/* Menu Search (placed above section tabs, scrolls away cleanly) */}
                <div className="relative flex items-center">
                  <Search size={17} strokeWidth={1.5} className="absolute left-3.5 text-[#6F6A63]" />
                  <input
                    type="text"
                    value={menuQuery}
                    onChange={(e) => setMenuQuery(e.target.value)}
                    placeholder={t.searchInsideStore}
                    className="w-full h-10 pl-10 pr-4 rounded-[13px] bg-[#F3EFEA] text-[15px] md:text-[14px] text-[#141414] placeholder-[#6F6A63] border border-transparent focus:bg-[#FFFFFF] focus:border-[#141414] focus:outline-none"
                  />
                </div>

                {/* Sticky Section Tabs ONLY — solid #FAF8F5 at -top-px so nothing peeks through above or behind */}
                <div className="!mt-1 sticky -top-px z-20 -mx-4 px-4 md:-mx-6 md:px-6 pt-1 pb-1.5 bg-[#FAF8F5] border-b border-[#E5DFD7]">
                  <div className="flex gap-2 overflow-x-auto no-scrollbar">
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
                        className={`px-3.5 py-1.5 rounded-[11px] text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          activeSection === sec.title
                            ? 'bg-[#141414] text-[#FFFFFF]'
                            : 'bg-[#F3EFEA] text-[#6F6A63] hover:text-[#141414]'
                        }`}
                      >
                        {sec.title}
                      </button>
                    ))}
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
                              className="bg-[#FFFFFF] border border-[#E5DFD7] hover:border-[#141414] rounded-[16px] overflow-hidden flex flex-col justify-between transition-all"
                            >
                              <button
                                type="button"
                                onClick={() => openProductModal(product, store)}
                                className="text-left block w-full cursor-pointer"
                              >
                                <div className="relative aspect-[4/3] bg-[#F3EFEA] overflow-hidden">
                                  <img
                                    src={product.image}
                                    alt={pickText(lang, product.nameRu, product.nameKz)}
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-full h-full object-cover transition-transform duration-300 hover:scale-[1.04] ${
                                      !product.inStock ? 'grayscale opacity-55' : ''
                                    }`}
                                  />
                                  {product.oldPrice && product.inStock && (
                                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[10.5px] font-bold">
                                      -{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
                                    </span>
                                  )}
                                </div>

                                <div className="p-2.5 pb-1.5">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="text-[15px] font-bold text-[#141414]">
                                      {formatTenge(product.price)}
                                    </span>
                                    {product.oldPrice && (
                                      <span className="text-[11.5px] text-[#9C968E] line-through">
                                        {formatTenge(product.oldPrice)}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[13.5px] font-semibold text-[#141414] line-clamp-2 leading-snug mt-0.5">
                                    {pickText(lang, product.nameRu, product.nameKz)}
                                  </p>
                                  <p className="text-[11.5px] text-[#6F6A63] mt-0.5">
                                    {pickText(lang, product.weightRu, product.weightKz)}
                                  </p>
                                </div>
                              </button>

                              <div className="p-2.5 pt-1">
                                {!product.inStock ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="w-full h-9 rounded-[11px] bg-[#E5DFD7] text-[#9C968E] text-[12px] font-semibold cursor-not-allowed"
                                  >
                                    {t.outOfStock}
                                  </button>
                                ) : !store.isOpen ? (
                                  <button
                                    type="button"
                                    disabled
                                    className="w-full h-9 rounded-[11px] bg-[#E5DFD7] text-[#9C968E] text-[11.5px] font-semibold cursor-not-allowed"
                                  >
                                    {t.closedBadge} {store.opensAt}
                                  </button>
                                ) : plainItem && (!product.modifiers || product.modifiers.length === 0) ? (
                                  <div className="w-full h-9 rounded-[11px] bg-[#141414] text-[#FFFFFF] flex items-center justify-between px-2">
                                    <button
                                      type="button"
                                      onClick={() => updateItemQuantity(store.slug, plainKey, -1)}
                                      className="w-7 h-7 rounded-[8px] hover:bg-[#262626] flex items-center justify-center cursor-pointer"
                                    >
                                      <Minus size={14} strokeWidth={2} />
                                    </button>
                                    <AnimatedNumber value={plainItem.quantity} className="text-[13.5px] font-bold" />
                                    <button
                                      type="button"
                                      onClick={() => updateItemQuantity(store.slug, plainKey, 1)}
                                      className="w-7 h-7 rounded-[8px] hover:bg-[#262626] flex items-center justify-center cursor-pointer"
                                    >
                                      <Plus size={14} strokeWidth={2} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (product.modifiers && product.modifiers.length > 0) {
                                        openProductModal(product, store);
                                      } else {
                                        addToCart(store, product, 1, product.price, [], []);
                                      }
                                    }}
                                    className="w-full h-9 rounded-[11px] bg-[#F3EFEA] hover:bg-[#141414] text-[#141414] hover:text-[#FFFFFF] text-[12.5px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer qala-press"
                                  >
                                    <Plus size={14} strokeWidth={1.75} />
                                    <span>
                                      {t.addToCart}
                                      {totalQtyOfProduct > 0 ? (
                                        <>
                                          {' ('}
                                          <AnimatedNumber value={totalQtyOfProduct} />
                                          {')'}
                                        </>
                                      ) : (
                                        ''
                                      )}
                                    </span>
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

                <div className="pt-2 text-center">
                  <Link
                    href={`/${lang}/store/${store.slug}`}
                    onClick={closeAllSheets}
                    className="text-[12.5px] text-[#6F6A63] hover:text-[#141414] underline"
                  >
                    {lang === 'kz' ? 'Толық бетте ашу' : 'Открыть на отдельной странице'}
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Floating Bottom Cart Pill inside StoreSheet (transparent container — zero background strip behind button) */}
          {store && storeBucketCount > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-4 pb-[calc(86px+env(safe-area-inset-bottom))] md:pb-5 pt-2 bg-transparent">
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="pointer-events-auto w-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] rounded-[16px] px-4 py-3.5 shadow-2xl flex items-center justify-between text-[14.5px] font-semibold cursor-pointer qala-press"
              >
                <span className="flex items-center gap-2">
                  <CourierBoxIcon size={19} strokeWidth={1.7} />
                  <span>
                    {t.cart} (<AnimatedNumber value={storeBucketCount} />)
                  </span>
                </span>
                <span>
                  <AnimatedNumber value={storeBucketTotal} format={formatTenge} /> →
                </span>
              </button>
            </div>
          )}
        </aside>
      )}
    </AnimatedOverlay>
  );
}
