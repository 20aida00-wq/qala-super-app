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
          className={`w-full h-dvh rounded-none md:max-w-[420px] md:h-full bg-[#FAF8F5] shadow-2xl md:border-l border-[#E5DFD7] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? 'translate-y-0 md:translate-x-0'
              : 'translate-y-full md:translate-y-0 md:translate-x-full'
          }`}
        >
          {/* Clean header without X, Clear, or drag handle */}
          <div className="pt-[env(safe-area-inset-top)] bg-[#FAF8F5] shrink-0">
            <div className="h-[58px] md:h-[64px] px-4 flex items-center gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="w-9 h-9 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center text-[#141414] hover:border-[#141414]/30 cursor-pointer transition-colors shrink-0 qala-press"
                aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
              >
                <ChevronLeft size={20} strokeWidth={2} />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-[20px] font-bold text-[#141414] tracking-tight">{t.cart}</h2>
                {totalCartCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold">
                    {totalCartCount}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-4 pt-1 bg-[#FAF8F5]">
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
            <div className="shrink-0 bg-[#FFFFFF] border-t border-[#EEE8E0] px-4 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))] space-y-2 shadow-[0_-6px_20px_rgba(20,20,20,0.04)]">
              <div className="flex items-center justify-between text-[12px] text-[#6F6A63] px-0.5">
                <span>
                  {t.itemsTotal}: <strong className="text-[#141414]">{formatTenge(singleSubtotal)}</strong>
                </span>
                <span>
                  {t.deliveryCost}:{' '}
                  <strong className={singleDeliveryFee === 0 ? 'text-[#16A34A]' : 'text-[#141414]'}>
                    {singleDeliveryFee === 0 ? '0 ₸' : formatTenge(singleDeliveryFee)}
                  </strong>
                </span>
              </div>
              {singleRemainingMin > 0 ? (
                <button type="button" disabled className="qala-btn-primary w-full py-3.5 text-[14px] opacity-60 rounded-[14px]">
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
                  className="qala-btn-primary w-full py-3.5 text-[15px] font-bold rounded-[14px] flex items-center justify-between px-4 cursor-pointer"
                >
                  <span>{t.proceedToCheckout}</span>
                  <span>{formatTenge(singleTotal)}</span>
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
