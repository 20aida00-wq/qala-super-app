'use client';

import React, { useEffect, useState } from 'react';
import { Check, Clock, Flame, Plus, ShoppingBag, Sparkles, X } from 'lucide-react';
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
  const { addToCart, openStoreSheet, setCartDrawerOpen, totalCartCount } = useQala();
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

  const handleQuickAdd = (deal: DailyDealItem) => {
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
    setAddedIds((prev) => ({ ...prev, [deal.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [deal.id]: false }));
    }, 1800);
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
          className={`w-full md:max-w-[460px] md:mb-6 bg-[#FAF8F5] rounded-t-[28px] md:rounded-[28px] shadow-2xl border-t md:border border-[#E5DFD7] overflow-hidden flex flex-col max-h-[86dvh] transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible ? 'translate-y-0' : 'translate-y-full md:translate-y-8'
          }`}
        >
          {/* Top grab pill */}
          <div className="pt-2.5 pb-1 flex justify-center md:hidden shrink-0">
            <span className="w-10 h-1 rounded-full bg-[#D7D0C6]" />
          </div>

          {/* Warm editorial urgency header */}
          <div className="px-5 pt-3 pb-3.5 flex items-start justify-between gap-3 bg-[#FAF8F5] border-b border-[#EEE8E0]">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#FFF1EE] border border-[#FFD6CE] text-[#F14635] text-[11.5px] font-bold">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F14635] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F14635]" />
                </span>
                <Flame size={12} strokeWidth={2.4} className="fill-[#F14635]" />
                <span>
                  {lang === 'kz' ? 'Жеңілдік күйіп кетпей тұрғанда:' : 'Скидка сгорит через:'}
                </span>
                <span className="font-mono font-extrabold tabular-nums bg-[#F14635] text-[#FFFFFF] px-1.5 py-0.5 rounded-md text-[11px] leading-none">
                  {mins}:{secs}
                </span>
              </div>
              <h2 className="text-[20px] font-extrabold text-[#141414] leading-tight tracking-tight">
                {lang === 'kz' ? 'Үлгеріп тапсырыс беріңіз!' : 'Успейте забрать комбо дня!'}
              </h2>
              <p className="text-[12.5px] text-[#6F6A63]">
                {lang === 'kz'
                  ? '15 минуттан кейін баға қайта көтеріледі — дәл қазір тапсырыс беріңіз'
                  : 'Через 15 минут акция закроется — забирайте со скидкой прямо сейчас'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'kz' ? 'Жабу' : 'Закрыть'}
              className="w-9 h-9 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center text-[#141414] hover:border-[#141414] transition-colors shrink-0 cursor-pointer qala-press"
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>

          {/* Deals list */}
          <div className="p-4 space-y-2.5 overflow-y-auto">
            {shownDeals.map((deal) => {
              const hasDiscount = Boolean(deal.oldPrice && deal.oldPrice > deal.price);
              const discountPct = hasDiscount && deal.oldPrice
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
                  className="bg-[#FFFFFF] rounded-[20px] border border-[#E5DFD7] p-2.5 flex items-center gap-3 shadow-2xs hover:border-[#141414]/40 transition-colors cursor-pointer"
                >
                  <div className="relative w-20 h-20 rounded-[14px] overflow-hidden bg-[#F3EFEA] shrink-0">
                    <img
                      src={deal.image}
                      alt={pickText(lang, deal.nameRu, deal.nameKz)}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                    {discountPct > 0 ? (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#F14635] text-[#FFFFFF] text-[10.5px] font-extrabold leading-none shadow-xs">
                        -{discountPct}%
                      </span>
                    ) : (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[10px] font-bold leading-none inline-flex items-center gap-0.5">
                        <Sparkles size={9} /> {lang === 'kz' ? 'Хит' : 'Хит'}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11.5px] text-[#6F6A63] truncate">
                      <span className="font-semibold text-[#141414] truncate">
                        {pickText(lang, deal.storeNameRu, deal.storeNameKz)}
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5 shrink-0">
                        <Clock size={11} /> {deal.storeEtaMin}–{deal.storeEtaMax} {lang === 'kz' ? 'мин' : 'мин'}
                      </span>
                    </div>
                    <p className="text-[14.5px] font-bold text-[#141414] leading-snug truncate mt-0.5">
                      {pickText(lang, deal.nameRu, deal.nameKz)}
                    </p>
                    <div className="flex items-baseline gap-2 mt-1.5">
                      <span className="text-[15px] font-extrabold text-[#141414]">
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
                    className={`h-9 px-3 rounded-[12px] text-[12.5px] font-bold inline-flex items-center gap-1 shrink-0 transition-all cursor-pointer qala-press ${
                      isAdded
                        ? 'bg-[#16A34A] text-[#FFFFFF]'
                        : 'bg-[#141414] hover:bg-[#2A2A2A] text-[#FFFFFF]'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check size={14} strokeWidth={2.5} />
                        <span>{lang === 'kz' ? 'Қосылды' : 'В корзине'}</span>
                      </>
                    ) : (
                      <>
                        <Plus size={14} strokeWidth={2.5} />
                        <span>{lang === 'kz' ? 'Алу' : 'Взять'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Footer actions */}
          <div className="px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] bg-[#FFFFFF] border-t border-[#EEE8E0] flex items-center gap-2.5">
            {totalCartCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setCartDrawerOpen(true);
                }}
                className="qala-btn-primary w-full py-3.5 text-[14.5px] font-bold rounded-[14px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag size={17} strokeWidth={2} />
                <span>
                  {lang === 'kz' ? `Себетке өту (${totalCartCount})` : `Перейти в корзину (${totalCartCount})`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 rounded-[14px] bg-[#141414] hover:bg-[#2A2A2A] text-[#FFFFFF] text-[14.5px] font-bold transition-colors cursor-pointer qala-press"
              >
                {lang === 'kz' ? 'Басты бетке өту' : 'Смотреть все заведения'}
              </button>
            )}
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
