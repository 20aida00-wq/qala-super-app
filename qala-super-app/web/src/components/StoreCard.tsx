'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, Star } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Store } from '@/lib/types';

export function StoreCard({
  store,
  lang,
  compact = false,
  onSelect,
}: {
  store: Store;
  lang: Lang;
  compact?: boolean;
  onSelect?: (store: Store) => void;
}) {
  const t = getDict(lang);
  const { user, toggleFavoriteStore } = useQala();
  const isFav = Boolean(user?.favorites.includes(store.slug));

  const name = pickText(lang, store.nameRu, store.nameKz);
  const cuisine = pickText(lang, store.cuisineRu, store.cuisineKz);
  const discountLabel = pickText(lang, store.discountLabelRu, store.discountLabelKz);

  const handleLinkClick = (e: React.MouseEvent) => {
    if (onSelect) {
      e.preventDefault();
      onSelect(store);
    }
  };

  if (compact) {
    return (
      <Link
        href={`/${lang}/store/${store.slug}`}
        onClick={handleLinkClick}
        className="flex items-center gap-3 p-2.5 rounded-[16px] bg-[#FFFFFF] border border-[#E5DFD7] hover:border-[#141414] transition-all qala-press"
      >
        <div className="relative w-16 h-16 rounded-[13px] overflow-hidden shrink-0 bg-[#F3F4F6]">
          <img
            src={store.image}
            alt={name}
            className={`w-full h-full object-cover ${!store.isOpen ? 'grayscale contrast-75 opacity-70' : ''}`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-[#111111] line-clamp-1">{name}</h3>
          <p className="text-[12px] text-[#111111] flex items-center gap-1 mt-0.5 flex-wrap">
            <Star size={12} className="fill-[#F59E0B] text-[#F59E0B] shrink-0" />
            <span className="font-semibold">{store.rating.toFixed(1)}</span>
            <span className="text-[#6B7280]">
              • {store.etaMin} {t.deliveryMin} •{' '}
              {store.deliveryFee === 0
                ? t.freeDelivery
                : `${t.deliveryFrom} ${formatTenge(store.deliveryFee)}`}
            </span>
          </p>
          <p className="text-[12px] text-[#6B7280] truncate mt-0.5">
            {cuisine} • {t.minOrderFrom} {formatTenge(store.minOrder)}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <div className="group relative bg-[#FFFFFF] border border-[#E5DFD7] hover:border-[#141414] rounded-[16px] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(17,17,17,0.08)] flex flex-col qala-press">
      <Link href={`/${lang}/store/${store.slug}`} onClick={handleLinkClick} className="block relative aspect-[16/10] bg-[#F3F4F6] overflow-hidden">
        <img
          src={store.image}
          alt={name}
          loading="lazy"
          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
            !store.isOpen ? 'grayscale contrast-75 opacity-65' : ''
          }`}
        />

        {/* Discount badge (#111111) */}
        {store.isOpen && store.hasDiscount && discountLabel && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#111111] text-[#FFFFFF] text-[11.5px] font-semibold">
            {discountLabel}
          </span>
        )}

        {/* Closed Store Edge Case (Section 6: darkened badge "Откроется в 09:00") */}
        {!store.isOpen && (
          <div className="absolute inset-0 bg-[#111111]/35 flex items-center justify-center p-3">
            <span className="px-3.5 py-1.5 rounded-full bg-[#111111] text-[#FFFFFF] text-[12px] font-semibold shadow">
              {t.closedBadge} {store.opensAt}
            </span>
          </div>
        )}

        {/* Delivery time pill */}
        {store.isOpen && (
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#FFFFFF]/95 text-[#111111] text-[12px] font-semibold shadow-sm">
            {store.etaMin}–{store.etaMax} {t.deliveryMin}
          </span>
        )}
      </Link>

      {/* Favorite button */}
      <button
        type="button"
        aria-label={t.favorites}
        onClick={(e) => {
          e.preventDefault();
          void toggleFavoriteStore(store.slug);
        }}
        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] flex items-center justify-center shadow-sm cursor-pointer transition-transform active:scale-90"
      >
        <Heart
          size={16}
          strokeWidth={1.6}
          className={isFav ? 'fill-[#111111] text-[#111111]' : 'text-[#111111]'}
        />
      </button>

      {/* Content */}
      <Link href={`/${lang}/store/${store.slug}`} onClick={handleLinkClick} className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15px] md:text-[16px] font-semibold text-[#111111] line-clamp-2 leading-snug">
              {name}
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3F4F6] text-[12.5px] font-semibold text-[#111111] shrink-0">
              <Star size={12.5} className="fill-[#F59E0B] text-[#F59E0B]" />
              <span>{store.rating.toFixed(1)}</span>
            </span>
          </div>
          <p className="text-[12.5px] text-[#6B7280] mt-1 truncate">
            {cuisine} • {t.minOrderFrom} {formatTenge(store.minOrder)}
          </p>
        </div>

        <div className="mt-2.5 pt-2.5 border-t border-[#F3F4F6] flex items-center justify-between text-[12.5px]">
          <span className={store.deliveryFee === 0 ? 'font-semibold text-[#111111]' : 'text-[#6B7280]'}>
            {store.deliveryFee === 0
              ? t.freeDelivery
              : `${t.deliveryFrom} ${formatTenge(store.deliveryFee)}`}
          </span>
          <span className="text-[#6B7280]">{store.workingHours}</span>
        </div>
      </Link>
    </div>
  );
}
