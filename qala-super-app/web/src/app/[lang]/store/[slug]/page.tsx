'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  Info,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedHeart } from '@/components/AnimatedHeart';
import { EmptyState } from '@/components/EmptyState';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Product, Store } from '@/lib/types';

export default function StoreDetailPage() {
  const params = useParams<{ lang: string; slug: string }>();
  const lang = normalizeLang(params?.lang);
  const slug = String(params?.slug || '');
  const t = getDict(lang);

  const {
    user,
    toggleFavoriteStore,
    carts,
    addToCart,
    updateItemQuantity,
    openProductModal,
    setCartDrawerOpen,
  } = useQala();

  const [store, setStore] = useState<(Store & { products: Product[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundErr, setNotFoundErr] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const [activeSection, setActiveSection] = useState<string>('');

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch(`/api/v1/stores/${encodeURIComponent(slug)}`)
        .then((res) => {
          if (res.status === 404) {
            if (active) {
              setNotFoundErr(true);
              setLoading(false);
            }
            return null;
          }
          if (!res.ok) throw new Error('Network error');
          return res.json();
        })
        .then((data) => {
          if (data && active) {
            setStore(data);
            setNotFoundErr(false);
            setLoading(false);
          }
        })
        .catch(() => {
          // Offline / network error: keep skeleton visible instead of 404
        });
    };

    Promise.resolve().then(() => {
      if (active) {
        setLoading(true);
        setNotFoundErr(false);
      }
      load();
    });

    window.addEventListener('online', load);
    return () => {
      active = false;
      window.removeEventListener('online', load);
    };
  }, [slug]);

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

  useEffect(() => {
    if (sections.length > 0 && !activeSection) {
      queueMicrotask(() => setActiveSection(sections[0].title));
    }
  }, [sections, activeSection]);

  if (loading) {
    return (
      <div className="qala-container py-6 space-y-6">
        <div className="h-[230px] qala-skeleton" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-[260px] qala-skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (notFoundErr || !store) {
    return (
      <div className="qala-container py-12">
        <EmptyState
          icon={Search}
          title="Заведение не найдено (404)"
          description="Проверьте ссылку или выберите другое заведение из каталога QALA."
          ctaLabel={t.backToCatalog}
          ctaHref={`/${lang}`}
        />
      </div>
    );
  }

  const isFav = Boolean(user?.favorites.includes(store.slug));
  const storeBucket = carts[store.slug];
  const storeBucketTotal = storeBucket
    ? storeBucket.items.reduce((s, i) => s + i.price * i.quantity, 0)
    : 0;
  const storeBucketCount = storeBucket
    ? storeBucket.items.reduce((s, i) => s + i.quantity, 0)
    : 0;

  return (
    <div className="qala-container pt-4 pb-32 md:py-7 space-y-6">
      {/* Store Hero Photo + Overlapping White Info Card (matches StoreSheet aesthetic) */}
      <div className="relative w-full">
        <div className={`relative h-[220px] md:h-[270px] rounded-[22px] overflow-hidden border border-[#ECE6DE] ${!store.isOpen ? 'bg-[#141414]' : 'bg-[#EFEAE3]'}`}>
          <img
            src={store.image}
            alt={pickText(lang, store.nameRu, store.nameKz)}
            className={`w-full h-full object-cover ${!store.isOpen ? 'grayscale opacity-55' : ''}`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#141414]/30 via-transparent to-transparent pointer-events-none" />

          {/* Top Navigation & Favorite */}
          <div className="absolute top-3.5 left-3.5 right-3.5 z-10 flex items-center justify-between gap-2">
            <Link
              href={`/${lang}/${store.categorySlug}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF]/90 backdrop-blur-md border border-white/40 shadow-[0_4px_14px_rgba(20,20,20,0.12)] hover:bg-[#FFFFFF] text-[#141414] text-[13px] font-semibold"
            >
              <ArrowLeft size={15} strokeWidth={1.85} />
              <span>{t.categories}</span>
            </Link>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavoriteStore(store.slug);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF]/90 backdrop-blur-md border border-white/40 shadow-[0_4px_14px_rgba(20,20,20,0.12)] hover:bg-[#FFFFFF] text-[#141414] text-[13px] font-semibold cursor-pointer"
            >
              <AnimatedHeart active={isFav} size={15} strokeWidth={1.85} />
              <span className="hidden sm:inline">{t.favorites}</span>
            </button>
          </div>
        </div>

        {/* Overlapping White Info Card */}
        <div className="relative -mt-6 mx-2 sm:mx-4 bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 sm:p-5 shadow-[var(--shadow-soft)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {!store.isOpen && (
              <span className="inline-block mb-1 px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11.5px] font-bold">
                {t.closedBadge} {store.opensAt}
              </span>
            )}
            <h1 className="text-[21px] sm:text-[24px] md:text-[28px] font-extrabold text-[#141414] leading-tight tracking-[-0.02em]">
              {pickText(lang, store.nameRu, store.nameKz)}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-[#6F6A63] max-w-2xl leading-snug">
              {pickText(lang, store.descriptionRu, store.descriptionKz)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] text-[13px] font-bold qala-nums">
              <Star size={14} className="fill-[#F59E0B] text-[#F59E0B]" />
              <span>{store.rating.toFixed(1)}</span>
              <span className="text-[#6F6A63] font-normal">({store.reviewsCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] text-[13px] font-medium qala-nums">
              <Clock size={14} strokeWidth={1.6} className="text-[#6F6A63]" />
              <span>
                {store.etaMin}–{store.etaMax} {t.deliveryMin}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#6F6A63] text-[13px] font-medium qala-nums">
              <Info size={14} strokeWidth={1.6} />
              <span>
                {t.minOrderFrom} {formatTenge(store.minOrder)} • {store.workingHours}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Layout: Left Sticky Menu Sections (Desktop) + Center In-Store Search & Product Grid */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Sticky Section Menu (Desktop) / Horizontal Hug-Contents Tabs (Mobile) */}
        <aside className="w-full lg:w-[220px] lg:sticky lg:top-[88px] shrink-0">
          <div className={`flex lg:flex-col gap-2 overflow-x-auto no-scrollbar pb-1 ${!store.isOpen ? 'grayscale opacity-60' : ''}`}>
            {sections.map((sec) => (
              <a
                key={sec.title}
                href={`#sec-${sec.title}`}
                onClick={() => setActiveSection(sec.title)}
                className={`px-3.5 py-2.5 rounded-full lg:rounded-[12px] text-[14px] font-semibold whitespace-nowrap transition-colors ${
                  activeSection === sec.title
                    ? 'bg-[#141414] text-[#FFFFFF]'
                    : 'bg-[#F3EFEA] lg:bg-transparent text-[#6F6A63] hover:text-[#141414] hover:bg-[#F3EFEA]'
                }`}
              >
                {sec.title}
              </a>
            ))}
          </div>
        </aside>

        {/* Center Column: 3–4 desktop / 2 mobile Product Grid */}
        <div className={`flex-1 w-full space-y-5 ${!store.isOpen ? 'grayscale opacity-60' : ''}`}>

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
              <section key={sec.title} id={`sec-${sec.title}`} className="space-y-3.5 scroll-mt-24">
                <h2 className="text-[19px] md:text-[22px] font-bold text-[#141414]">{sec.title}</h2>

                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
                  {sec.items.map((product) => {
                    // Check direct non-modifier quantity in cart
                    const plainKey = `${product.id}::`;
                    const plainItem = storeBucket?.items.find((i) => i.key === plainKey);
                    const totalQtyOfProduct =
                      storeBucket?.items
                        .filter((i) => i.productId === product.id)
                        .reduce((s, i) => s + i.quantity, 0) || 0;

                    return (
                      <div
                        key={product.id}
                        className="bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#DFD8CE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] rounded-[22px] overflow-hidden flex flex-col justify-between transition-all"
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
                              className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${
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
                            <h3 className="text-[14px] md:text-[15px] font-semibold text-[#141414] line-clamp-2 leading-snug">
                              {pickText(lang, product.nameRu, product.nameKz)}
                            </h3>
                            <p className="text-[12px] text-[#6F6A63] mt-1">
                              {pickText(lang, product.weightRu, product.weightKz)}
                            </p>
                          </div>
                        </button>

                        {/* Bottom row: price + inline oldPrice on left, circular + or pill stepper on right */}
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
                              <span className="w-4 sm:w-5 text-center text-[12.5px] font-bold qala-nums">{plainItem.quantity}</span>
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
                              id={`add-product-${product.id}`}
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
                                  {totalQtyOfProduct}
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
      </div>

      {/* Store Mini Cart Floating Bar when user has items from this store */}
      {storeBucketCount > 0 && (
        <div className="sticky bottom-[calc(70px+env(safe-area-inset-bottom))] md:bottom-6 z-30 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="pointer-events-auto hidden md:inline-flex items-center gap-4 px-6 py-3.5 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] shadow-2xl text-[14px] font-semibold cursor-pointer qala-press"
          >
            <ShoppingBag size={18} strokeWidth={1.6} />
            <span>{lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'}</span>
            <span className="px-3 py-1 rounded-full bg-[#FFFFFF] text-[#141414] font-bold qala-nums">
              {formatTenge(storeBucketTotal)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="pointer-events-auto md:hidden w-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] rounded-full px-5 py-3.5 shadow-[0_14px_32px_-8px_rgba(20,20,20,0.45)] border border-white/10 flex items-center justify-between text-[15px] font-semibold cursor-pointer qala-press"
          >
            <span className="flex items-center gap-2.5">
              <ShoppingBag size={18} strokeWidth={1.75} />
              <span>{lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'}</span>
            </span>
            <span className="font-bold qala-nums">{formatTenge(storeBucketTotal)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
