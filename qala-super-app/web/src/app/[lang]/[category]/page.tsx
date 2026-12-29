'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import { StoreCard } from '@/components/StoreCard';
import { EmptyState } from '@/components/EmptyState';
import { AnimatedOverlay } from '@/components/AnimatedOverlay';
import { useQala } from '@/context/QalaContext';
import { normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Category, Store } from '@/lib/types';

const VALID_CATEGORIES = [
  'restaurants',
  'groceries',
  'coffee',
  'flowers',
  'pharmacy',
  'pets',
  'market',
  'cosmetics',
];

export default function CategoryStoresPage() {
  const params = useParams<{ lang: string; category: string }>();
  const lang = normalizeLang(params?.lang);
  const categorySlug = String(params?.category || '');
  const t = getDict(lang);
  const { openStoreSheet } = useQala();

  const [categoryInfo, setCategoryInfo] = useState<Category | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & sorting (Section 5.3)
  const [sort, setSort] = useState<'rating' | 'faster' | 'cheaper'>('rating');
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [discount, setDiscount] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [rating45, setRating45] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  if (categorySlug && !VALID_CATEGORIES.includes(categorySlug)) {
    notFound();
  }

  useEffect(() => {
    fetch('/api/v1/categories')
      .then((r) => r.json())
      .then((cats: Category[]) => {
        setCategoryInfo(cats.find((c) => c.slug === categorySlug) || null);
      })
      .catch(() => {});
  }, [categorySlug]);

  useEffect(() => {
    queueMicrotask(() => setLoading(true));
    const qs = new URLSearchParams({
      category: categorySlug,
      sort,
      ...(freeDelivery ? { freeDelivery: 'true' } : {}),
      ...(discount ? { discount: 'true' } : {}),
      ...(openNow ? { openNow: 'true' } : {}),
      ...(rating45 ? { rating45: 'true' } : {}),
    });
    fetch(`/api/v1/stores?${qs.toString()}`)
      .then((r) => r.json())
      .then((list: Store[]) => setStores(list))
      .finally(() => setLoading(false));
  }, [categorySlug, sort, freeDelivery, discount, openNow, rating45]);

  const resetAll = () => {
    setSort('rating');
    setFreeDelivery(false);
    setDiscount(false);
    setOpenNow(false);
    setRating45(false);
  };

  return (
    <div className="qala-container py-6 md:py-8 space-y-6">
      {/* Breadcrumb & Heading */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link
            href={`/${lang}/categories`}
            className="inline-flex items-center gap-1.5 text-[13px] text-[#6F6A63] hover:text-[#141414] mb-2"
          >
            <ArrowLeft size={15} strokeWidth={1.5} />
            <span>{t.allCategories}</span>
          </Link>
          <h1 className="text-[24px] md:text-[32px] font-bold text-[#141414]">
            {categoryInfo
              ? pickText(lang, categoryInfo.nameRu, categoryInfo.nameKz)
              : categorySlug}
          </h1>
          {categoryInfo && (
            <p className="text-[14px] text-[#6F6A63] mt-1">
              {pickText(lang, categoryInfo.subtitleRu, categoryInfo.subtitleKz)}
            </p>
          )}
        </div>

        {/* Mobile Bottom Sheet Filter Trigger */}
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="md:hidden qala-btn-secondary px-3.5 py-2.5 text-[13px]"
        >
          <SlidersHorizontal size={16} strokeWidth={1.5} />
          <span>{t.filters}</span>
        </button>
      </div>

      {/* Desktop Compact Filter & Sort Panel (Section 5.3) */}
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
              className={`px-3 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition-colors ${
                sort === s ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#FFFFFF] text-[#141414] hover:border-[#141414]'
              }`}
            >
              {s === 'rating' ? t.sortRating : s === 'faster' ? t.sortFaster : t.sortCheaper}
            </button>
          ))}
        </div>
      </div>

      {/* Store Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[248px] qala-skeleton" />
          ))}
        </div>
      ) : stores.length === 0 ? (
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

      {/* Mobile Bottom Sheet Filters (Section 5.3) */}
      <AnimatedOverlay
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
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
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 -mr-1 text-[#141414] hover:opacity-70 cursor-pointer"
                aria-label="Close"
              >
                <X size={20} strokeWidth={1.85} />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-[13px] font-semibold text-[#6F6A63]">{t.sortBy}</p>
              <div className="flex flex-wrap gap-2">
                {(['rating', 'faster', 'cheaper'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSort(s)}
                    className={`qala-chip px-3.5 py-2 text-[13px] ${
                      sort === s ? 'qala-chip-active' : ''
                    }`}
                  >
                    {s === 'rating' ? t.sortRating : s === 'faster' ? t.sortFaster : t.sortCheaper}
                  </button>
                ))}
              </div>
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

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={resetAll}
                className="qala-btn-secondary flex-1 py-3 text-[14px]"
              >
                {t.resetFilters}
              </button>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="qala-btn-primary flex-1 py-3 text-[14px]"
              >
                {t.applyFilters} ({stores.length})
              </button>
            </div>
          </div>
        )}
      </AnimatedOverlay>
    </div>
  );
}
