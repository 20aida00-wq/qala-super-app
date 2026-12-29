'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Clock, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { StoreCard } from '@/components/StoreCard';
import { EmptyState } from '@/components/EmptyState';
import { ErrorRetryState } from '@/components/ErrorRetryState';
import { AnimatedOverlay } from '@/components/AnimatedOverlay';
import { useQala } from '@/context/QalaContext';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Product, Store } from '@/lib/types';

function SearchPageInner() {
  const params = useParams<{ lang: string }>();
  const searchParams = useSearchParams();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);
  const { openProductModal, openStoreSheet } = useQala();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [tag, setTag] = useState(searchParams.get('tag') || '');
  const [sort, setSort] = useState<'rating' | 'faster' | 'cheaper'>('rating');
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [discount, setDiscount] = useState(searchParams.get('discount') === 'true');
  const [openNow, setOpenNow] = useState(false);
  const [rating45, setRating45] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem('qala_recent_searches');
        if (saved) setRecentQueries(JSON.parse(saved));
      } catch {
        // ignore
      }
    });
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      setLoading(true);
      setLoadError(false);
    });
    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({
          sort,
          ...(query.trim() ? { q: query.trim() } : {}),
          ...(tag ? { tag } : {}),
          ...(freeDelivery ? { freeDelivery: 'true' } : {}),
          ...(discount ? { discount: 'true' } : {}),
          ...(openNow ? { openNow: 'true' } : {}),
          ...(rating45 ? { rating45: 'true' } : {}),
        });
        const storesRes = await fetch(`/api/v1/stores?${qs.toString()}`);
        if (!storesRes.ok) {
          throw new Error(`HTTP ${storesRes.status}`);
        }
        setStores(await storesRes.json());

        if (query.trim().length >= 2) {
          const searchRes = await fetch(`/api/v1/search?q=${encodeURIComponent(query.trim())}`);
          if (searchRes.ok) {
            const data = await searchRes.json();
            setProducts(data.products || []);
          }
        } else {
          setProducts([]);
        }
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    }, 140);

    return () => clearTimeout(timer);
  }, [query, tag, sort, freeDelivery, discount, openNow, rating45, reloadKey]);

  const rememberQuery = (val: string) => {
    const clean = val.trim();
    if (clean.length < 2) return;
    const next = [clean, ...recentQueries.filter((r) => r.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecentQueries(next);
    localStorage.setItem('qala_recent_searches', JSON.stringify(next));
  };

  const resetAll = () => {
    setQuery('');
    setTag('');
    setSort('rating');
    setFreeDelivery(false);
    setDiscount(false);
    setOpenNow(false);
    setRating45(false);
  };

  return (
    <div className="qala-container pt-5 pb-24 md:py-8 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[22px] md:text-[32px] font-bold text-[#141414]">{t.search}</h1>
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="md:hidden qala-btn-secondary px-3.5 py-2 text-[13px]"
        >
          <SlidersHorizontal size={15} strokeWidth={1.5} />
          <span>{t.filters}</span>
        </button>
      </div>

      {/* Live Search Input */}
      <div className="relative flex items-center">
        <Search size={19} strokeWidth={1.5} className="absolute left-4 text-[#6F6A63]" />
        <input
          id="search-page-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onBlur={() => rememberQuery(query)}
          placeholder={t.searchPlaceholder}
          className="w-full h-12 pl-11 pr-10 rounded-full bg-[#FFFFFF] text-[16px] md:text-[15px] text-[#141414] placeholder-[#6F6A63] border border-[#ECE6DE] shadow-[var(--shadow-soft)] focus:border-[#141414] focus:outline-none transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-3 w-7 h-7 rounded-full hover:bg-[#EFEAE3] flex items-center justify-center text-[#6F6A63] cursor-pointer"
          >
            <X size={15} strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Recent & Popular Queries when input is empty (Section 5.3) */}
      {query.trim().length < 2 && (
        <div className="space-y-4">
          {recentQueries.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-semibold text-[#6F6A63] uppercase tracking-wider">
                  {t.recentSearches}
                </span>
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
                    className="qala-chip px-3.5 py-1.5 text-[13px]"
                  >
                    <Clock size={13} strokeWidth={1.5} className="text-[#6F6A63]" />
                    <span>{rq}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <span className="block text-[12px] font-semibold text-[#6F6A63] uppercase tracking-wider mb-2">
              {t.popularNow}
            </span>
            <div className="flex flex-wrap gap-2">
              {['Пепперони', 'Круассан', 'Авокадо', 'Пионы', 'Капучино', 'Филадельфия', 'Омега-3'].map((pop) => (
                <button
                  key={pop}
                  type="button"
                  onClick={() => {
                    setQuery(pop);
                    rememberQuery(pop);
                  }}
                  className="qala-chip px-3.5 py-1.5 text-[13px]"
                >
                  {pop}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Filter Panel */}
      <div className="hidden md:flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[16px] bg-[#F3EFEA]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFreeDelivery((v) => !v)}
            className={`qala-chip px-3.5 py-2 text-[13px] !bg-[#FFFFFF] ${
              freeDelivery ? '!bg-[#141414] !text-[#FFFFFF]' : ''
            }`}
          >
            {t.filterFreeDelivery}
          </button>
          <button
            type="button"
            onClick={() => setDiscount((v) => !v)}
            className={`qala-chip px-3.5 py-2 text-[13px] !bg-[#FFFFFF] ${
              discount ? '!bg-[#141414] !text-[#FFFFFF]' : ''
            }`}
          >
            {t.filterDiscounts}
          </button>
          <button
            type="button"
            onClick={() => setOpenNow((v) => !v)}
            className={`qala-chip px-3.5 py-2 text-[13px] !bg-[#FFFFFF] ${
              openNow ? '!bg-[#141414] !text-[#FFFFFF]' : ''
            }`}
          >
            {t.filterOpenNow}
          </button>
          <button
            type="button"
            onClick={() => setRating45((v) => !v)}
            className={`qala-chip px-3.5 py-2 text-[13px] !bg-[#FFFFFF] ${
              rating45 ? '!bg-[#141414] !text-[#FFFFFF]' : ''
            }`}
          >
            {t.filterRating45}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[13px] text-[#6F6A63]">{t.sortBy}:</span>
          {(['rating', 'faster', 'cheaper'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSort(s)}
              className={`px-3 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer ${
                sort === s ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#FFFFFF] text-[#141414]'
              }`}
            >
              {s === 'rating' ? t.sortRating : s === 'faster' ? t.sortFaster : t.sortCheaper}
            </button>
          ))}
        </div>
      </div>

      {/* Matching Products Section (when searching dishes/items directly) */}
      {products.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-[#141414]">{t.foundProducts}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {products.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={async () => {
                  const res = await fetch(`/api/v1/stores/${pr.storeSlug}`);
                  if (res.ok) {
                    const st: Store = await res.json();
                    openProductModal(pr, st);
                  }
                }}
                className="flex items-center justify-between gap-3 p-3 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#141414] text-left cursor-pointer qala-press"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={pr.image}
                    alt={pickText(lang, pr.nameRu, pr.nameKz)}
                    className="w-16 h-16 rounded-[12px] object-cover shrink-0 bg-[#F3EFEA]"
                  />
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#141414] line-clamp-2 leading-snug">
                      {pickText(lang, pr.nameRu, pr.nameKz)}
                    </p>
                    <p className="text-[12px] text-[#6F6A63] mt-0.5 truncate">
                      {pickText(lang, pr.storeNameRu || '', pr.storeNameKz || '')}
                    </p>
                    <p className="text-[14px] font-bold text-[#141414] mt-1">
                      {formatTenge(pr.price)}
                    </p>
                  </div>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#F3EFEA] flex items-center justify-center shrink-0 text-[#141414]">
                  <Plus size={17} strokeWidth={1.75} />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Matching Stores Section */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-bold text-[#141414]">{t.foundStores}</h2>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[240px] qala-skeleton" />
            ))}
          </div>
        ) : loadError ? (
          <ErrorRetryState lang={lang} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : stores.length === 0 && products.length === 0 ? (
          <EmptyState
            icon={Search}
            title={t.emptySearchTitle}
            description={t.emptySearchDesc}
            ctaLabel={t.resetFilters}
            onAction={resetAll}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
            {stores.map((st) => (
              <StoreCard
                key={st.slug}
                store={st}
                lang={lang}
                onSelect={(selected) => openStoreSheet(selected.slug, selected)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Mobile Bottom Sheet Filters */}
      <AnimatedOverlay
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        variant="sheet"
      >
        {(visible) => (
          <div
            className={`md:hidden bg-[#FAF8F5] w-full rounded-t-[28px] border-t border-[#ECE6DE] p-5 pb-[calc(24px+env(safe-area-inset-bottom))] space-y-5 will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              visible ? 'translate-y-0' : 'translate-y-full'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-[#141414]">{t.filters}</h3>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1.5 -mr-1 text-[#141414] hover:opacity-70 cursor-pointer"
                aria-label="Close"
              >
                <X size={20} strokeWidth={1.85} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['rating', 'faster', 'cheaper'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSort(s)}
                  className={`qala-chip px-3.5 py-2 text-[13px] ${sort === s ? 'qala-chip-active' : ''}`}
                >
                  {s === 'rating' ? t.sortRating : s === 'faster' ? t.sortFaster : t.sortCheaper}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFreeDelivery((v) => !v)}
                className={`qala-chip px-3.5 py-2 text-[13px] ${freeDelivery ? 'qala-chip-active' : ''}`}
              >
                {t.filterFreeDelivery}
              </button>
              <button
                type="button"
                onClick={() => setDiscount((v) => !v)}
                className={`qala-chip px-3.5 py-2 text-[13px] ${discount ? 'qala-chip-active' : ''}`}
              >
                {t.filterDiscounts}
              </button>
              <button
                type="button"
                onClick={() => setOpenNow((v) => !v)}
                className={`qala-chip px-3.5 py-2 text-[13px] ${openNow ? 'qala-chip-active' : ''}`}
              >
                {t.filterOpenNow}
              </button>
              <button
                type="button"
                onClick={() => setRating45((v) => !v)}
                className={`qala-chip px-3.5 py-2 text-[13px] ${rating45 ? 'qala-chip-active' : ''}`}
              >
                {t.filterRating45}
              </button>
            </div>
            <div className="flex gap-3">
              <button type="button" onClick={resetAll} className="qala-btn-secondary flex-1 py-3 text-[14px]">
                {t.resetFilters}
              </button>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="qala-btn-primary flex-1 py-3 text-[14px]"
              >
                {t.applyFilters}
              </button>
            </div>
          </div>
        )}
      </AnimatedOverlay>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="qala-container py-8"><div className="h-[240px] qala-skeleton" /></div>}>
      <SearchPageInner />
    </Suspense>
  );
}
