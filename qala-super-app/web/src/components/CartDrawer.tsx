'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { MultiCartView } from './MultiCartView';
import { formatTenge } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

export function CartDrawer({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const router = useRouter();
  const pathname = usePathname();
  const {
    isCartDrawerOpen,
    setCartDrawerOpen,
    cartBuckets,
    totalCartCount,
    clearAllCarts,
    closeAllSheets,
    closeStoreSheet,
    closeCategorySheet,
    closeSearchSheet,
    closeProductModal,
    user,
    openAuthModal,
  } = useQala();

  const isOnCheckout = pathname?.includes('/checkout') ?? false;

  useEffect(() => {
    if (isOnCheckout && isCartDrawerOpen) {
      setCartDrawerOpen(false);
      closeAllSheets();
    }
  }, [isOnCheckout, isCartDrawerOpen, setCartDrawerOpen, closeAllSheets]);

  const handleClose = () => {
    setCartDrawerOpen(false);
  };

  if (isOnCheckout) {
    return null;
  }

  const singleBucket = cartBuckets.length === 1 ? cartBuckets[0] : null;
  const singleSubtotal = singleBucket
    ? singleBucket.items.reduce((s, item) => s + item.price * item.quantity, 0)
    : 0;
  const singleFreeThreshold = singleBucket?.freeDeliveryFrom || 4000;
  const singleDeliveryFee = singleBucket
    ? Boolean(user?.qalaPlusActive) || singleBucket.promoFreeDelivery || singleSubtotal >= singleFreeThreshold
      ? 0
      : singleBucket.deliveryFee
    : 0;
  const singleTotal = singleBucket
    ? Math.max(0, singleSubtotal - (singleBucket.promoDiscount || 0) + singleDeliveryFee)
    : 0;
  const singleRemainingMin = singleBucket ? Math.max(0, singleBucket.minOrder - singleSubtotal) : 0;

  return (
    <AnimatedOverlay
      open={isCartDrawerOpen}
      onClose={handleClose}
      variant="cart-sheet"
      zIndexClass="z-[90]"
      ariaLabel={t.cart}
    >
      {(visible) => (
        <aside
          className={`w-full h-dvh rounded-none md:max-w-[420px] md:h-full bg-[#FAF8F5] shadow-2xl md:border-l border-[#ECE6DE] flex flex-col will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible
              ? 'translate-y-0 md:translate-x-0'
              : 'translate-y-full md:translate-y-0 md:translate-x-full'
          }`}
        >
          {/* Centered header: Back button (left) • Корзина (center) • Очистить (right) */}
          <div className="pt-[max(10px,env(safe-area-inset-top))] bg-[#FAF8F5]/95 backdrop-blur-xl shrink-0">
            <div className="h-[58px] md:h-[62px] px-4 relative flex items-center justify-center">
              <button
                type="button"
                onClick={handleClose}
                className="qala-icon-btn absolute left-4"
                aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
              >
                <ChevronLeft size={19} strokeWidth={2} />
              </button>
              <h2 className="text-[19px] font-bold text-[#141414] tracking-tight">{t.cart}</h2>
              {totalCartCount > 0 && (
                <button
                  type="button"
                  onClick={clearAllCarts}
                  className="absolute right-4 text-[13px] font-medium text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer"
                >
                  {lang === 'kz' ? 'Тазарту' : 'Очистить'}
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-5 pt-1 bg-[#FAF8F5]">
            <MultiCartView
              lang={lang}
              hideSingleCheckoutCta
              onAfterNavigate={() => {
                if (!user) {
                  handleClose();
                  closeAllSheets();
                } else {
                  closeProductModal();
                  closeStoreSheet();
                  closeCategorySheet();
                  closeSearchSheet();
                }
              }}
            />
          </div>

          {/* Pinned Bottom Checkout CTA for Single Store */}
          {singleBucket && (
            <div className="shrink-0 bg-[#FAF8F5]/95 backdrop-blur-xl border-t border-[#ECE6DE] px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] space-y-2">
              {singleRemainingMin > 0 ? (
                <button type="button" disabled className="qala-btn-primary w-full py-3.5 text-[14px] opacity-60 !rounded-full">
                  {t.minOrderNotice.replace('{amount}', formatTenge(singleRemainingMin))}
                </button>
              ) : (
                <button
                  type="button"
                  id={`checkout-store-${singleBucket.storeSlug}-btn`}
                  onClick={() => {
                    const targetUrl = `/${lang}/checkout?store=${encodeURIComponent(singleBucket.storeSlug)}`;
                    if (!user) {
                      handleClose();
                      closeAllSheets();
                      openAuthModal(targetUrl);
                      return;
                    }
                    closeProductModal();
                    closeStoreSheet();
                    closeCategorySheet();
                    closeSearchSheet();
                    router.push(targetUrl);
                  }}
                  className="qala-btn-primary w-full py-3 px-4 !rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <span className="text-[15px] font-bold leading-tight qala-nums">
                    {lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'} • {formatTenge(singleTotal)}
                  </span>
                  <span className="text-[12px] font-normal text-[#FFFFFF]/65 leading-tight">
                    {lang === 'kz' ? 'Жеткізу' : 'Доставка'} {singleBucket.etaMin}–{singleBucket.etaMax} {t.deliveryMin}
                  </span>
                </button>
              )}
              <p className="text-[11px] text-[#6F6A63] text-center leading-snug">
                {lang === 'kz' ? 'Тапсырыс бере отырып, ' : 'Оформляя заказ, вы принимаете условия '}
                <Link href="/offer" target="_blank" rel="noopener noreferrer" className="underline font-semibold text-[#141414]">
                  {lang === 'kz' ? 'жария офертамен' : 'публичной оферты QALA'}
                </Link>
              </p>
            </div>
          )}
        </aside>
      )}
    </AnimatedOverlay>
  );
}
