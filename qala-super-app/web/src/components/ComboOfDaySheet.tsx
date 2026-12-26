'use client';

import React, { useEffect, useState } from 'react';
import { Check, Clock, Plus, ShoppingBag, Sparkles, X, Zap } from 'lucide-react';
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
  const timerChars = `${mins}:${secs}`.split('');
  const shownDeals = deals.slice(0, 3);

  const totalNewPrice = shownDeals.reduce((sum, d) => sum + d.price, 0);
  const totalOldPrice = shownDeals.reduce(
    (sum, d) => sum + (d.oldPrice && d.oldPrice > d.price ? d.oldPrice : d.price),
    0
  );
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
    }, 1800);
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
      ariaLabel={lang === 'kz' ? 'Флеш-сатылым' : 'Флеш-распродажа'}
    >
      {(visible) => (
        <div
          className={`w-full md:max-w-[440px] md:mb-6 bg-[#141414] text-[#FFFFFF] rounded-t-[28px] md:rounded-[28px] shadow-2xl border-t md:border border-white/10 overflow-hidden flex flex-col max-h-[88dvh] transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible ? 'translate-y-0' : 'translate-y-full md:translate-y-8'
          }`}
        >
          {/* Flash-sale header with radial accent */}
          <div
            className="relative px-5 pt-3 pb-4 shrink-0"
            style={{
              background:
                'radial-gradient(circle at 85% 0%, rgba(241, 70, 53, 0.42) 0%, rgba(20, 20, 20, 0) 60%)',
            }}
          >
            {/* Top grab pill */}
            <div className="pb-2.5 flex justify-center md:hidden">
              <span className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'kz' ? 'Жабу' : 'Закрыть'}
              className="absolute top-3.5 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer qala-press"
            >
              <X size={16} strokeWidth={2.2} />
            </button>

            <div className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold tracking-[0.12em] uppercase text-[#FF8A7D]">
              <Zap size={13} strokeWidth={2.5} className="fill-[#FF8A7D]" />
              <span>{lang === 'kz' ? 'ФЛЕШ-САТЫЛЫМ' : 'ФЛЕШ-РАСПРОДАЖА'}</span>
            </div>

            {/* Flip-clock digit countdown */}
            <div className="flex items-center gap-1.5 mt-2.5">
              {timerChars.map((ch, idx) =>
                ch === ':' ? (
                  <span
                    key={`sep-${idx}`}
                    className="text-[28px] font-extrabold text-white/80 px-0.5 leading-none select-none"
                  >
                    :
                  </span>
                ) : (
                  <span
                    key={`dig-${idx}`}
                    className="w-11 h-14 rounded-[12px] bg-[#FFFFFF] text-[#141414] flex items-center justify-center text-[32px] font-black tabular-nums leading-none shadow-md"
                  >
                    {ch}
                  </span>
                )
              )}
            </div>

            <p className="text-[12.5px] text-white/70 mt-2">
              {lang === 'kz'
                ? 'акция аяқталғанша — кейін баға қайта өседі'
                : 'до конца акции — потом цены вырастут'}
            </p>
          </div>

          {/* Dark deals list */}
          <div className="px-4 pb-2 space-y-2.5 overflow-y-auto">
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
                  className="bg-white/[0.08] hover:bg-white/[0.12] border border-white/[0.08] rounded-[18px] p-2.5 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <div className="relative w-16 h-16 rounded-[14px] overflow-hidden bg-white/10 shrink-0">
                    <img
                      src={deal.image}
                      alt={pickText(lang, deal.nameRu, deal.nameKz)}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/60 truncate">
                      <span className="font-semibold text-white/85 truncate">
                        {pickText(lang, deal.storeNameRu, deal.storeNameKz)}
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5 shrink-0">
                        <Clock size={10} /> {deal.storeEtaMin}–{deal.storeEtaMax}{' '}
                        {lang === 'kz' ? 'мин' : 'мин'}
                      </span>
                    </div>
                    <p className="text-[14.5px] font-bold text-[#FFFFFF] leading-snug truncate mt-0.5">
                      {pickText(lang, deal.nameRu, deal.nameKz)}
                    </p>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-[15px] font-extrabold text-[#FFFFFF]">
                        {formatTenge(deal.price)}
                      </span>
                      {hasDiscount && deal.oldPrice && (
                        <span className="text-[12px] text-white/45 line-through">
                          {formatTenge(deal.oldPrice)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    {discountPct > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#F14635] text-[#FFFFFF] text-[11px] font-extrabold leading-none">
                        -{discountPct}%
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-[#FFFFFF] text-[10.5px] font-bold leading-none inline-flex items-center gap-0.5">
                        <Sparkles size={9} /> {lang === 'kz' ? 'Хит' : 'Хит'}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickAdd(deal);
                      }}
                      aria-label={lang === 'kz' ? 'Себетке қосу' : 'Добавить в корзину'}
                      className={`h-8 px-2.5 rounded-[10px] text-[12px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer qala-press ${
                        isAdded
                          ? 'bg-[#16A34A] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] hover:bg-white/90 text-[#141414]'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check size={13} strokeWidth={2.5} />
                          <span>{lang === 'kz' ? 'Қосылды' : 'Добавлено'}</span>
                        </>
                      ) : (
                        <>
                          <Plus size={13} strokeWidth={2.5} />
                          <span>{lang === 'kz' ? 'Алу' : 'Взять'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scarcity bar + primary white CTA */}
          <div className="px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] shrink-0">
            <div className="flex items-center justify-between text-[12px] text-white/75 mb-1.5">
              <span>{lang === 'kz' ? 'Жылдам сатылып жатыр' : 'Раскупают быстро'}</span>
              <span className="font-semibold text-white">
                {lang === 'kz' ? `40-тан ${leftCount} қалды` : `Осталось ${leftCount} из 40`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden mb-3.5">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${soldPct}%`,
                  background: 'linear-gradient(90deg, #F14635, #ffb199)',
                }}
              />
            </div>

            {totalCartCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setCartDrawerOpen(true);
                }}
                className="w-full py-3.5 rounded-full bg-[#FFFFFF] hover:bg-white/95 text-[#141414] text-[15px] font-extrabold flex items-center justify-center gap-2 transition-transform cursor-pointer qala-press"
              >
                <ShoppingBag size={17} strokeWidth={2.2} />
                <span>
                  {lang === 'kz'
                    ? `Себетке өту (${totalCartCount})`
                    : `Перейти в корзину (${totalCartCount})`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTakeAll}
                className="w-full py-3.5 rounded-full bg-[#FFFFFF] hover:bg-white/95 text-[#141414] text-[15px] font-extrabold flex items-center justify-center gap-2 transition-transform cursor-pointer qala-press"
              >
                <span>
                  {shownDeals.length > 1
                    ? lang === 'kz'
                      ? `Бәрін алу · ${formatTenge(totalNewPrice)}`
                      : `Взять всё · ${formatTenge(totalNewPrice)}`
                    : lang === 'kz'
                    ? `Алу · ${formatTenge(totalNewPrice)}`
                    : `Забрать · ${formatTenge(totalNewPrice)}`}
                </span>
                {totalOldPrice > totalNewPrice && (
                  <span className="text-[13px] font-semibold text-[#141414]/45 line-through">
                    {formatTenge(totalOldPrice)}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}

