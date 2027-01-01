'use client';

import React, { useEffect, useState } from 'react';
import { Check, Clock, Plus, ShoppingBag, Sparkles, X } from 'lucide-react';
import { AnimatedOverlay } from './AnimatedOverlay';
import { useQala } from '@/context/QalaContext';
import { formatTenge, pickText } from '@/lib/format';
import type { Lang, Product } from '@/lib/types';

export interface DailyDealItem extends Product {
  storeNameRu: string;
  storeNameKz: string;
  storeImage?: string;
  storeEtaMin: number;
  storeEtaMax: number;
  storeDeliveryFee: number;
  storeFreeDeliveryFrom: number;
  storeMinOrder: number;
}

interface ComboOfDaySheetProps {
  open: boolean;
  onClose: () => void;
  deals: DailyDealItem[];
  lang: Lang;
}

export function ComboOfDaySheet({ open, onClose, deals, lang }: ComboOfDaySheetProps) {
  const { addToCart, openStoreSheet, setCartDrawerOpen, totalCartCount, totalCartAmount } = useQala();
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [deadline] = useState<number>(() => {
    const fallback = Date.now() + 15 * 60 * 1000;
    if (typeof window === 'undefined') return fallback;
    try {
      const saved = Number(sessionStorage.getItem('qala_combo_deadline') || 0);
      if (saved > Date.now() + 5000) return saved;
      sessionStorage.setItem('qala_combo_deadline', String(fallback));
    } catch {
      // ignore
    }
    return fallback;
  });
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.floor((deadline - Date.now()) / 1000))
  );

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.floor((deadline - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  if (deals.length === 0) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const shownDeals = deals.slice(0, 3);

  const totalNewPrice = shownDeals.reduce((sum, d) => sum + d.price, 0);
  const totalOldPrice = shownDeals.reduce(
    (sum, d) => sum + (d.oldPrice && d.oldPrice > d.price ? d.oldPrice : d.price),
    0
  );
  const totalSavings = Math.max(0, totalOldPrice - totalNewPrice);
  const leftCount = Math.max(4, Math.min(18, Math.ceil((secondsLeft / 900) * 14) + 3));
  const soldPct = Math.round(((40 - leftCount) / 40) * 100);

  const addDealToCart = (deal: DailyDealItem) => {
    addToCart(
      {
        slug: deal.storeSlug,
        nameRu: deal.storeNameRu,
        nameKz: deal.storeNameKz,
        image: deal.storeImage || deal.image,
        etaMin: deal.storeEtaMin,
        etaMax: deal.storeEtaMax,
        isOpen: true,
        deliveryFee: deal.storeDeliveryFee,
        freeDeliveryFrom: deal.storeFreeDeliveryFrom,
        minOrder: deal.storeMinOrder,
      },
      deal,
      1,
      deal.price,
      [],
      []
    );
  };

  const handleQuickAdd = (deal: DailyDealItem) => {
    addDealToCart(deal);
    setAddedIds((prev) => ({ ...prev, [deal.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [deal.id]: false }));
    }, 1600);
  };

  const handleTakeAll = () => {
    shownDeals.forEach((deal) => addDealToCart(deal));
    onClose();
    setCartDrawerOpen(true);
  };

  return (
    <AnimatedOverlay
      open={open}
      onClose={onClose}
      variant="sheet"
      zIndexClass="z-[78]"
      ariaLabel={lang === 'kz' ? 'Күн комбосы' : 'Комбо дня'}
    >
      {(visible) => (
        <div
          className={`w-full md:max-w-[440px] md:mb-6 bg-[#FAF8F5] text-[#141414] rounded-t-[28px] md:rounded-[22px] shadow-2xl border-t md:border border-[#ECE6DE] overflow-hidden flex flex-col max-h-[88dvh] will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible ? 'translate-y-0' : 'translate-y-full md:translate-y-8'
          }`}
        >
          {/* Top grab pill */}
          <div className="pt-2.5 pb-1 flex justify-center md:hidden shrink-0">
            <span className="w-10 h-1 rounded-full bg-[#D7D0C6]" />
          </div>

          {/* Warm editorial header matching QALA design system */}
          <div className="px-5 pt-2.5 pb-3.5 border-b border-[#ECE6DE] flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-semibold qala-nums">
                  <Clock size={12} strokeWidth={2} />
                  <span>{mins}:{secs}</span>
                </span>
                {totalSavings > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[#15803D] text-[12px] font-semibold qala-nums">
                    {lang === 'kz'
                      ? `Үнем ${formatTenge(totalSavings)}`
                      : `Выгода ${formatTenge(totalSavings)}`}
                  </span>
                )}
              </div>

              <h2 className="text-[20px] font-bold text-[#141414] leading-tight mt-2.5">
                {lang === 'kz' ? 'Күн комбосы' : 'Комбо дня'}
              </h2>
              <p className="text-[13px] text-[#6F6A63] mt-0.5">
                {lang === 'kz'
                  ? 'Арнайы бағалар 15 минут бойы жарамды'
                  : 'Подборка со скидкой на ближайшие 15 минут'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'kz' ? 'Жабу' : 'Закрыть'}
              className="qala-icon-btn"
            >
              <X size={18} strokeWidth={1.9} />
            </button>
          </div>

          {/* White cards matching the new product card language */}
          <div className="px-4 py-3 space-y-2.5 overflow-y-auto">
            {shownDeals.map((deal) => {
              const hasDiscount = Boolean(deal.oldPrice && deal.oldPrice > deal.price);
              const discountPct =
                hasDiscount && deal.oldPrice
                  ? Math.round(((deal.oldPrice - deal.price) / deal.oldPrice) * 100)
                  : 0;
              const isAdded = Boolean(addedIds[deal.id]);

              return (
                <div
                  key={deal.id}
                  onClick={() => {
                    onClose();
                    openStoreSheet(deal.storeSlug);
                  }}
                  className="bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#DFD8CE] shadow-[var(--shadow-soft)] rounded-[16px] p-2.5 flex items-center gap-3 cursor-pointer qala-press"
                >
                  <div className="relative w-16 h-16 rounded-[12px] overflow-hidden bg-[#F3EFEA] shrink-0">
                    <img
                      src={deal.image}
                      alt={pickText(lang, deal.nameRu, deal.nameKz)}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {discountPct > 0 ? (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold leading-none qala-nums">
                        −{discountPct}%
                      </span>
                    ) : (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-semibold leading-none inline-flex items-center gap-0.5">
                        <Sparkles size={9} /> {lang === 'kz' ? 'Хит' : 'Хит'}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] text-[#6F6A63] truncate">
                      {pickText(lang, deal.storeNameRu, deal.storeNameKz)} • {deal.storeEtaMin}–{deal.storeEtaMax}{' '}
                      {lang === 'kz' ? 'мин' : 'мин'}
                    </p>
                    <p className="text-[14px] font-semibold text-[#141414] leading-snug truncate mt-0.5">
                      {pickText(lang, deal.nameRu, deal.nameKz)}
                    </p>
                    <div className="flex items-baseline gap-2 mt-1 qala-nums">
                      <span className="text-[15px] font-bold text-[#141414]">
                        {formatTenge(deal.price)}
                      </span>
                      {hasDiscount && deal.oldPrice && (
                        <span className="text-[12px] text-[#9C968E] line-through">
                          {formatTenge(deal.oldPrice)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickAdd(deal);
                    }}
                    aria-label={lang === 'kz' ? 'Себетке қосу' : 'Добавить в корзину'}
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer qala-press ${
                      isAdded
                        ? 'bg-[#EAB308] text-[#FFFFFF]'
                        : 'bg-[#141414] hover:bg-[#262626] text-[#FFFFFF]'
                    }`}
                  >
                    {isAdded ? <Check size={16} strokeWidth={2.3} /> : <Plus size={18} strokeWidth={2} />}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Calm progress bar + unified QALA primary CTA */}
          <div className="px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-[#FFFFFF] border-t border-[#ECE6DE] shrink-0">
            <div className="flex items-center justify-between text-[12px] text-[#6F6A63] mb-1.5">
              <span>{lang === 'kz' ? 'Науқан бойынша қалды' : 'Доступно по акции'}</span>
              <span className="font-semibold text-[#141414] qala-nums">
                {lang === 'kz' ? `40-тан ${leftCount}` : `${leftCount} из 40`}
              </span>
            </div>
            <div className="h-1 w-full rounded-full bg-[#EFEAE3] overflow-hidden mb-3">
              <div
                className="w-full h-full rounded-full bg-[#141414] origin-left transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
                style={{ transform: `scaleX(${Math.min(1, Math.max(0, soldPct / 100))})` }}
              />
            </div>

            {totalCartCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setCartDrawerOpen(true);
                }}
                className="qala-btn-primary w-full py-3.5 px-4 text-[15px] font-bold rounded-[16px] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <ShoppingBag size={17} strokeWidth={1.85} />
                  <span>{lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'}</span>
                </span>
                <span className="qala-nums">{formatTenge(totalCartAmount)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTakeAll}
                className="qala-btn-primary w-full py-3.5 px-4 text-[15px] font-bold rounded-[16px] flex items-center justify-between cursor-pointer qala-nums"
              >
                <span>
                  {shownDeals.length > 1
                    ? lang === 'kz'
                      ? 'Бәрін алу'
                      : 'Забрать всё'
                    : lang === 'kz'
                    ? 'Алу'
                    : 'Забрать'}
                </span>
                <span className="flex items-baseline gap-2">
                  {totalOldPrice > totalNewPrice && (
                    <span className="text-[13px] font-normal text-[#FFFFFF]/55 line-through">
                      {formatTenge(totalOldPrice)}
                    </span>
                  )}
                  <span>{formatTenge(totalNewPrice)}</span>
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
