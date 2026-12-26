'use client';

import React from 'react';
import Link from 'next/link';
import { Bike, Star, Tag, Timer } from 'lucide-react';
import { AnimatedHeart } from './AnimatedHeart';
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
        <div className="relative w-16 h-16 rounded-[13px] overflow-hidden shrink-0 bg-[#F3EFEA]">
          <img
            src={store.image}
            alt={name}
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-cover ${!store.isOpen ? 'grayscale contrast-75 opacity-70' : ''}`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-[#141414] line-clamp-1">{name}</h3>
          <p className="text-[12px] text-[#141414] flex items-center gap-1 mt-0.5 flex-wrap">
            <Star size={12} className="fill-[#F59E0B] text-[#F59E0B] shrink-0" />
            <span className="font-semibold">{store.rating.toFixed(1)}</span>
            <span className="text-[#6F6A63]">
              • {store.etaMin} {t.deliveryMin} •{' '}
              {store.deliveryFee === 0
                ? t.freeDelivery
                : `${t.deliveryFrom} ${formatTenge(store.deliveryFee)}`}
            </span>
          </p>
          <p className="text-[12px] text-[#6F6A63] truncate mt-0.5">
            {cuisine} • {t.minOrderFrom} {formatTenge(store.minOrder)}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <div className="relative bg-[#FFFFFF] border border-[#E5DFD7] hover:border-[#141414] rounded-[18px] overflow-hidden transition-colors duration-200 hover:shadow-[0_12px_28px_rgba(17,17,17,0.08)] flex flex-col">
      <Link href={`/${lang}/store/${store.slug}`} onClick={handleLinkClick} className="group/link block relative aspect-[16/9] bg-[#F3EFEA] overflow-hidden">
        <img
          src={store.image}
          alt={name}
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-cover transition-transform duration-300 md:group-hover/link:scale-[1.03] ${
            !store.isOpen ? 'grayscale contrast-75 opacity-65' : ''
          }`}
        />

        {/* Discount badge (warm QALA beige style with tag icon) */}
        {store.isOpen && store.hasDiscount && discountLabel && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#FAF8F5]/95 backdrop-blur-xs text-[#141414] border border-[#E5DFD7] shadow-sm text-[11.5px] font-semibold inline-flex items-center gap-1">
            <Tag size={11.5} strokeWidth={1.8} />
            <span>{discountLabel}</span>
          </span>
        )}

        {/* Closed Store Edge Case */}
        {!store.isOpen && (
          <div className="absolute inset-0 bg-[#141414]/35 flex items-center justify-center p-3">
            <span className="px-3.5 py-1.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-semibold shadow">
              {t.closedBadge} {store.opensAt}
            </span>
          </div>
        )}

        {/* Dark translucent delivery time pill */}
        {store.isOpen && (
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#141414]/75 backdrop-blur-xs text-[#FFFFFF] text-[11.5px] font-semibold shadow-sm inline-flex items-center gap-1">
            <Timer size={12} strokeWidth={1.8} />
            <span>{store.etaMin}–{store.etaMax} {t.deliveryMin}</span>
          </span>
        )}
      </Link>

      {/* Favorite button */}
      <button
        type="button"
        aria-label={t.favorites}
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void toggleFavoriteStore(store.slug);
        }}
        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[#FFFFFF]/92 hover:bg-[#FFFFFF] flex items-center justify-center shadow-sm cursor-pointer z-10"
      >
        <AnimatedHeart active={isFav} size={16} strokeWidth={1.7} />
      </button>

      {/* Content */}
      <Link href={`/${lang}/store/${store.slug}`} onClick={handleLinkClick} className="p-3.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15.5px] md:text-[16px] font-bold text-[#141414] line-clamp-1 leading-snug">
              {name}
            </h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E5DFD7]/80 text-[12px] font-bold text-[#141414] shrink-0">
              <Star size={12} className="fill-[#F59E0B] text-[#F59E0B]" />
              <span>{store.rating.toFixed(1)}</span>
              {store.reviewsCount > 0 && (
                <span className="text-[11px] font-medium text-[#6F6A63]">({store.reviewsCount})</span>
              )}
            </span>
          </div>
          <p className="text-[12.5px] text-[#6F6A63] mt-0.5 truncate">
            {cuisine} • {t.minOrderFrom} {formatTenge(store.minOrder)}
          </p>
        </div>

        <div className="mt-2.5 pt-2.5 border-t border-[#F3EFEA] flex items-center justify-between text-[12px]">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              store.deliveryFee === 0 ? 'text-[#15803D]' : 'text-[#6F6A63]'
            }`}
          >
            <Bike size={14} strokeWidth={1.8} />
            <span>
              {store.deliveryFee === 0
                ? t.freeDelivery
                : `${t.deliveryFrom} ${formatTenge(store.deliveryFee)}`}
            </span>
          </span>
          <span className="text-[#6F6A63]">{store.workingHours}</span>
        </div>
      </Link>
    </div>
  );
}
