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
    <div className="qala-container pt-5 pb-32 md:py-7 space-y-6">
      {/* Top Store Hero Banner (Section 5.4: H1, #F59E0B rating, ETA, min order, working hours, Favorite button) */}
      <div className="relative rounded-[16px] overflow-hidden border border-[#E5DFD7] bg-[#141414]">
        <div className="relative min-h-[230px] md:min-h-[260px] flex flex-col justify-between gap-6 p-4 md:p-6">
          <img
            src={store.image}
            alt={pickText(lang, store.nameRu, store.nameKz)}
            className={`absolute inset-0 w-full h-full object-cover ${!store.isOpen ? 'grayscale opacity-50' : 'opacity-70'}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/55 to-[#141414]/20" />

          {/* Top Navigation & Favorite */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <Link
              href={`/${lang}/${store.categorySlug}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] text-[#141414] text-[13px] font-semibold"
            >
              <ArrowLeft size={15} strokeWidth={1.75} />
              <span>{t.categories}</span>
            </Link>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavoriteStore(store.slug);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] text-[#141414] text-[13px] font-semibold cursor-pointer"
            >
              <AnimatedHeart active={isFav} size={15} strokeWidth={1.75} />
              <span className="hidden sm:inline">{t.favorites}</span>
            </button>
          </div>

          {/* Bottom Store Info */}
          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              {!store.isOpen && (
                <span className="inline-block mb-2 px-3 py-1 rounded-full bg-[#DC2626] text-[#FFFFFF] text-[12px] font-bold">
                  {t.closedBadge} {store.opensAt}
                </span>
              )}
              <h1 className="text-[22px] sm:text-[24px] md:text-[32px] font-bold text-[#FFFFFF] leading-tight">
                {pickText(lang, store.nameRu, store.nameKz)}
              </h1>
              <p className="text-[13px] sm:text-[13.5px] text-[#FFFFFF]/85 mt-1 max-w-2xl">
                {pickText(lang, store.descriptionRu, store.descriptionKz)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] text-[#141414] text-[13px] font-bold">
                <Star size={14} className="fill-[#F59E0B] text-[#F59E0B]" />
                <span>{store.rating.toFixed(1)}</span>
                <span className="text-[#6F6A63] font-normal">({store.reviewsCount})</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF]/15 backdrop-blur-xs text-[#FFFFFF] text-[12.5px] font-medium">
                <Clock size={14} strokeWidth={1.5} />
                <span>
                  {store.etaMin}–{store.etaMax} {t.deliveryMin}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF]/15 backdrop-blur-xs text-[#FFFFFF] text-[12.5px] font-medium">
                <Info size={14} strokeWidth={1.5} />
                <span>
                  {t.minOrderFrom} {formatTenge(store.minOrder)} • {store.workingHours}
                </span>
              </span>
            </div>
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
                className={`px-3.5 py-2.5 rounded-full lg:rounded-[12px] text-[13.5px] font-semibold whitespace-nowrap transition-colors ${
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

        {/* Center Column: Search inside store + 3–4 desktop / 2 mobile Product Grid */}
        <div className={`flex-1 w-full space-y-7 ${!store.isOpen ? 'grayscale opacity-60' : ''}`}>
          <div className="relative flex items-center">
            <Search size={18} strokeWidth={1.5} className="absolute left-3.5 text-[#6F6A63]" />
            <input
              id="in-store-search-input"
              type="text"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder={t.searchInsideStore}
              className="w-full h-11 pl-10 pr-4 rounded-[13px] bg-[#F3EFEA] text-[16px] md:text-[14px] text-[#141414] placeholder-[#6F6A63] border border-transparent focus:bg-[#FFFFFF] focus:border-[#141414] focus:outline-none"
            />
          </div>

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
                              className={`w-full h-full object-cover transition-transform duration-300 hover:scale-[1.04] ${
                                !product.inStock ? 'grayscale opacity-55' : ''
                              }`}
                            />
                            {product.oldPrice && product.inStock && (
                              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold">
                                -{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
                              </span>
                            )}
                          </div>

                          <div className="p-3 pb-2">
                            <div className="flex items-baseline gap-2">
                              <span className="text-[15px] md:text-[16px] font-bold text-[#141414]">
                                {formatTenge(product.price)}
                              </span>
                              {product.oldPrice && (
                                <span className="text-[12px] text-[#9C968E] line-through">
                                  {formatTenge(product.oldPrice)}
                                </span>
                              )}
                            </div>
                            <h3 className="text-[14px] md:text-[15px] font-semibold text-[#141414] line-clamp-2 leading-snug mt-1">
                              {pickText(lang, product.nameRu, product.nameKz)}
                            </h3>
                            <p className="text-[12px] text-[#6F6A63] mt-0.5">
                              {pickText(lang, product.weightRu, product.weightKz)}
                            </p>
                          </div>
                        </button>

                        {/* Action button / Stepper / Disabled Out-of-stock state (Section 6) */}
                        <div className="p-3 pt-1.5">
                          {!product.inStock ? (
                            <button
                              type="button"
                              disabled
                              className="w-full h-9 rounded-[11px] bg-[#E5DFD7] text-[#9C968E] text-[12.5px] font-semibold cursor-not-allowed"
                            >
                              {t.outOfStock}
                            </button>
                          ) : !store.isOpen ? (
                            <button
                              type="button"
                              disabled
                              className="w-full h-9 rounded-[11px] bg-[#E5DFD7] text-[#9C968E] text-[12px] font-semibold cursor-not-allowed"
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
                              <span className="text-[13.5px] font-bold">{plainItem.quantity}</span>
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
                              id={`add-product-${product.id}`}
                              onClick={() => {
                                if (product.modifiers && product.modifiers.length > 0) {
                                  openProductModal(product, store);
                                } else {
                                  addToCart(store, product, 1, product.price, [], []);
                                }
                              }}
                              className="w-full h-9 rounded-[11px] bg-[#F3EFEA] hover:bg-[#141414] text-[#141414] hover:text-[#FFFFFF] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Plus size={15} strokeWidth={1.75} />
                              <span>
                                {t.addToCart}
                                {totalQtyOfProduct > 0 ? ` (${totalQtyOfProduct})` : ''}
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
      </div>

      {/* Store Mini Cart Floating Bar when user has items from this store */}
      {storeBucketCount > 0 && (
        <div className="sticky bottom-[calc(70px+env(safe-area-inset-bottom))] md:bottom-6 z-30 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="pointer-events-auto hidden md:inline-flex items-center gap-4 px-6 py-3.5 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] shadow-2xl text-[14px] font-semibold cursor-pointer"
          >
            <ShoppingBag size={18} strokeWidth={1.5} />
            <span>
              {pickText(lang, store.nameRu, store.nameKz)} • {storeBucketCount} поз.
            </span>
            <span className="px-3 py-1 rounded-full bg-[#FFFFFF] text-[#141414] font-bold">
              {formatTenge(storeBucketTotal)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="pointer-events-auto md:hidden w-full bg-[#141414] text-[#FFFFFF] rounded-[14px] px-4 py-3.5 shadow-xl flex items-center justify-between text-[14px] font-semibold cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag size={17} strokeWidth={1.5} />
              <span>
                {t.cart} ({storeBucketCount})
              </span>
            </span>
            <span>{formatTenge(storeBucketTotal)} →</span>
          </button>
        </div>
      )}
    </div>
  );
}
