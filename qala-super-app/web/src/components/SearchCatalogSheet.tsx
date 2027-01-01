'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, Search, Star, X } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Product, Store } from '@/lib/types';

interface KitchenTile {
  id: string;
  labelRu: string;
  labelKz: string;
  image: string;
  categorySlug: string;
  isSponsor?: boolean;
  sponsorStoreSlug?: string;
}

const KITCHEN_TILES: KitchenTile[] = [
  {
    id: 'sponsor',
    labelRu: 'Спонсорская',
    labelKz: 'Демеушілік',
    image: '/images/food-pizza.jpg',
    categorySlug: 'restaurants',
    isSponsor: true,
    sponsorStoreSlug: 'dodo-pizza',
  },
  {
    id: 'sushi',
    labelRu: 'Суши',
    labelKz: 'Суши',
    image: '/images/food-asian.jpg',
    categorySlug: 'restaurants',
  },
  {
    id: 'pizza',
    labelRu: 'Пицца',
    labelKz: 'Пицца',
    image: '/images/bento-restaurants.jpg',
    categorySlug: 'restaurants',
  },
  {
    id: 'sweet',
    labelRu: 'Сладкое',
    labelKz: 'Тәттілер',
    image: '/images/food-bakery.jpg',
    categorySlug: 'coffee',
  },
  {
    id: 'breakfast',
    labelRu: 'Завтраки',
    labelKz: 'Таңғы ас',
    image: '/images/food-breakfast.jpg',
    categorySlug: 'coffee',
  },
  {
    id: 'coffee',
    labelRu: 'Кофе',
    labelKz: 'Кофе',
    image: '/images/bento-coffee.jpg',
    categorySlug: 'coffee',
  },
  {
    id: 'groceries',
    labelRu: 'Продукты',
    labelKz: 'Азық-түлік',
    image: '/images/bento-groceries.jpg',
    categorySlug: 'groceries',
  },
  {
    id: 'flowers',
    labelRu: 'Цветы',
    labelKz: 'Гүлдер',
    image: '/images/bento-flowers.jpg',
    categorySlug: 'flowers',
  },
  {
    id: 'pharmacy',
    labelRu: 'Аптека',
    labelKz: 'Дәріхана',
    image: '/images/cat-pharmacy.jpg',
    categorySlug: 'pharmacy',
  },
  {
    id: 'pets',
    labelRu: 'Зоотовары',
    labelKz: 'Зоотауарлар',
    image: '/images/cat-pets.jpg',
    categorySlug: 'pets',
  },
  {
    id: 'market',
    labelRu: 'Маркет',
    labelKz: 'Маркет',
    image: '/images/cat-market.jpg',
    categorySlug: 'groceries',
  },
  {
    id: 'cosmetics',
    labelRu: 'Уход',
    labelKz: 'Күтім',
    image: '/images/cat-cosmetics.jpg',
    categorySlug: 'pharmacy',
  },
];

export function SearchCatalogSheet({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const {
    isSearchSheetOpen,
    closeSearchSheet,
    openCategorySheet,
    storeSheetSlug,
    openStoreSheet,
    openProductModal,
    fetchStoreDetailCached,
  } = useQala();

  const [query, setQuery] = useState('');
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const [results, setResults] = useState<{ stores: Store[]; products: Product[] }>({
    stores: [],
    products: [],
  });
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isSearchSheetOpen) return;
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem('qala_recent_searches');
        if (saved) setRecentQueries(JSON.parse(saved));
      } catch {
        // ignore
      }
      setTimeout(() => inputRef.current?.focus(), 140);
    });
  }, [isSearchSheetOpen]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      Promise.resolve().then(() => {
        setResults({ stores: [], products: [] });
        setSearching(false);
      });
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      if (active) setSearching(true);
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(q)}`);
        if (res.ok && active) {
          const data = await res.json();
          setResults({ stores: data.stores || [], products: data.products || [] });
        }
      } catch {
        // ignore
      } finally {
        if (active) setSearching(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const saveRecentQuery = (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    const next = [trimmed, ...recentQueries.filter((x) => x !== trimmed)].slice(0, 6);
    setRecentQueries(next);
    try {
      localStorage.setItem('qala_recent_searches', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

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

  const handleCancel = () => {
    setQuery('');
    closeSearchSheet();
  };

  const isPushedBack = Boolean(storeSheetSlug && storePushed);

  return (
    <AnimatedOverlay
      open={isSearchSheetOpen}
      onClose={handleCancel}
      variant="drawer-right"
      zIndexClass="z-[80]"
      ariaLabel={t.search}
    >
      {(visible) => (
        <div
          className={`relative bg-[#FAF8F5] w-full md:max-w-[780px] h-[100dvh] shadow-2xl md:border-l md:border-[#ECE6DE] overflow-hidden flex flex-col will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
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
          {/* Top Bar: Search Input + "Отмена" button on the right (TZ Section 3) */}
          <div className="px-4 pt-[max(14px,env(safe-area-inset-top))] pb-3 border-b border-[#ECE6DE] bg-[#FAF8F5] flex items-center gap-2.5 shrink-0">
            <div className="relative flex-1 flex items-center">
              <Search size={17} strokeWidth={1.65} className="absolute left-3.5 text-[#6F6A63] pointer-events-none" />
              <input
                ref={inputRef}
                id="search-catalog-input"
                type="text"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveRecentQuery(query);
                }}
                placeholder={t.searchPlaceholder}
                className="w-full h-11 pl-10 pr-9 rounded-[12px] bg-[#F3EFEA] text-[16px] md:text-[15px] text-[#141414] placeholder-[#6F6A63] border border-[#ECE6DE]/80 focus:bg-[#FFFFFF] focus:border-[#141414] focus:outline-none"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 p-1 text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                >
                  <X size={16} strokeWidth={1.8} />
                </button>
              )}
            </div>
            <button
              type="button"
              id="search-cancel-btn"
              onClick={handleCancel}
              className="px-2 py-2 text-[14px] font-semibold text-[#141414] hover:opacity-70 shrink-0 cursor-pointer"
            >
              {lang === 'kz' ? 'Болдырмау' : 'Отмена'}
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-4 py-4 pb-[calc(92px+env(safe-area-inset-bottom))] space-y-5">
            {query.trim().length >= 2 ? (
              /* Live Search Results */
              searching ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-16 rounded-[16px] qala-skeleton" />
                  ))}
                </div>
              ) : results.stores.length === 0 && results.products.length === 0 ? (
                <div className="py-12 text-center space-y-1.5">
                  <p className="text-[15px] font-bold text-[#141414]">{t.emptySearchTitle}</p>
                  <p className="text-[13px] text-[#6F6A63]">{t.emptySearchDesc}</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {results.stores.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#6F6A63]">
                        {t.foundStores}
                      </h3>
                      <div className="space-y-2">
                        {results.stores.map((st) => (
                          <button
                            key={st.slug}
                            type="button"
                            onClick={() => {
                              saveRecentQuery(query);
                              openStoreSheet(st.slug, st);
                            }}
                            className="w-full p-2.5 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] flex items-center gap-3 text-left hover:border-[#141414]/30 transition-transform duration-150 cursor-pointer qala-animate-in active:scale-[0.98]"
                          >
                            <img
                              src={st.image}
                              alt={pickText(lang, st.nameRu, st.nameKz)}
                              loading="lazy"
                              decoding="async"
                              className="w-12 h-12 rounded-[12px] object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[14px] font-bold text-[#141414] truncate">
                                {pickText(lang, st.nameRu, st.nameKz)}
                              </p>
                              <p className="text-[12px] text-[#6F6A63] flex items-center gap-1.5 mt-0.5">
                                <Star size={12} className="fill-[#F59E0B] text-[#F59E0B]" />
                                <span>{st.rating}</span>
                                <span>•</span>
                                <span>
                                  {st.etaMin}–{st.etaMax} {t.deliveryMin}
                                </span>
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.products.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#6F6A63]">
                        {t.foundProducts}
                      </h3>
                      <div className="space-y-2">
                        {results.products.map((pr) => (
                          <button
                            key={pr.id}
                            type="button"
                            onClick={async () => {
                              saveRecentQuery(query);
                              const st = await fetchStoreDetailCached(pr.storeSlug);
                              if (st) {
                                openProductModal(pr, st);
                              } else {
                                openStoreSheet(pr.storeSlug);
                              }
                            }}
                            className="w-full p-2.5 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] flex items-center justify-between gap-3 text-left hover:border-[#141414]/30 transition-transform duration-150 cursor-pointer qala-animate-in active:scale-[0.98]"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={pr.image}
                                alt={pickText(lang, pr.nameRu, pr.nameKz)}
                                loading="lazy"
                                decoding="async"
                                className="w-12 h-12 rounded-[12px] object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold text-[#141414] truncate">
                                  {pickText(lang, pr.nameRu, pr.nameKz)}
                                </p>
                                <p className="text-[12px] text-[#6F6A63] truncate">
                                  {pickText(lang, pr.storeNameRu || '', pr.storeNameKz || '')}
                                </p>
                              </div>
                            </div>
                            <span className="text-[14px] font-bold text-[#141414] shrink-0">
                              {formatTenge(pr.price)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : (
              <>
                {/* Previous Searches (TZ Section 3) */}
                {recentQueries.length > 0 && (
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#6F6A63]">
                        {lang === 'kz' ? 'Алдыңғы іздеу' : 'Предыдущий поиск'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setRecentQueries([]);
                          localStorage.removeItem('qala_recent_searches');
                        }}
                        className="text-[12px] text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                      >
                        {t.clearHistory}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recentQueries.map((rq) => (
                        <button
                          key={rq}
                          type="button"
                          onClick={() => setQuery(rq)}
                          className="qala-chip px-3 py-1.5 text-[13px]"
                        >
                          <Clock size={13} strokeWidth={1.6} className="text-[#6F6A63]" />
                          <span>{rq}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* 4-Column Vertical Rectangular Kitchens Grid (matching reference) — 1st card strictly Sponsor */}
                <section className="space-y-2.5">
                  <h3 className="text-[13px] font-bold uppercase tracking-wider text-[#6F6A63]">
                    {lang === 'kz' ? 'Асханалар мен санаттар' : 'Кухни и категории'}
                  </h3>
                  <div className="grid grid-cols-4 gap-2 sm:gap-3">
                    {KITCHEN_TILES.map((tile) =>
                      tile.isSponsor ? (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => {
                            if (tile.sponsorStoreSlug) {
                              openStoreSheet(tile.sponsorStoreSlug);
                            } else {
                              openCategorySheet(tile.categorySlug);
                            }
                          }}
                          className="group relative aspect-[3/4] rounded-[16px] overflow-hidden bg-[#141414] border border-[#141414] p-1.5 flex flex-col items-center justify-between text-center shadow-[var(--shadow-soft)] cursor-pointer qala-press"
                        >
                          <div className="w-11 h-11 sm:w-14 sm:h-14 mt-1 rounded-full overflow-hidden ring-2 ring-[#FAF8F5]/25 shrink-0">
                            <img
                              src={tile.image}
                              alt="Додо Пицца"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                          <span className="text-[11px] sm:text-[12px] font-bold text-[#FAF8F5] leading-tight px-0.5 line-clamp-2">
                            Додо Пицца
                          </span>
                          <span className="inline-flex items-center justify-center px-2 py-[3px] rounded-full bg-[#FAF8F5] text-[#141414] text-[11px] font-semibold leading-none whitespace-nowrap mb-0.5">
                            {lang === 'kz' ? 'Ұсыныс' : 'Промо'}
                          </span>
                        </button>
                      ) : (
                        <button
                          key={tile.id}
                          type="button"
                          onClick={() => openCategorySheet(tile.categorySlug)}
                          className="group relative aspect-[3/4] rounded-[16px] overflow-hidden bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#DFD8CE] flex flex-col text-center shadow-[var(--shadow-soft)] cursor-pointer qala-press"
                        >
                          <div className="w-full h-[64%] bg-[#FAF8F5] overflow-hidden shrink-0">
                            <img
                              src={tile.image}
                              alt={pickText(lang, tile.labelRu, tile.labelKz)}
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="flex-1 w-full px-1 py-1 flex items-center justify-center">
                            <span className="text-[11px] sm:text-[12px] font-semibold text-[#141414] leading-[1.15] line-clamp-2">
                              {pickText(lang, tile.labelRu, tile.labelKz)}
                            </span>
                          </div>
                        </button>
                      )
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
