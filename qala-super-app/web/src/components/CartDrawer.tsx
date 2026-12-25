'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { MultiCartView } from './MultiCartView';
import { formatTenge } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

export function CartDrawer({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const router = useRouter();
  const {
    isCartDrawerOpen,
    setCartDrawerOpen,
    cartBuckets,
    clearAllCarts,
    closeAllSheets,
    user,
    openAuthModal,
  } = useQala();
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canDragRef = useRef(false);

  const handleClose = () => {
    setDragY(0);
    setDragging(false);
    touchStartY.current = null;
    canDragRef.current = false;
    setCartDrawerOpen(false);
  };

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
      zIndexClass="z-[60]"
      ariaLabel={t.cart}
    >
      {(visible) => (
        <aside
          onTouchStart={(e) => {
            if (window.innerWidth >= 768) return;
            const atTop = (scrollRef.current?.scrollTop ?? 0) <= 2;
            canDragRef.current = atTop;
            if (atTop) {
              touchStartY.current = e.touches[0].clientY;
            }
          }}
          onTouchMove={(e) => {
            if (!canDragRef.current || touchStartY.current === null) return;
            const dy = e.touches[0].clientY - touchStartY.current;
            if (dy > 6) {
              setDragging(true);
              setDragY(dy);
            }
          }}
          onTouchEnd={() => {
            if (!canDragRef.current) return;
            setDragging(false);
            if (dragY > 85) {
              handleClose();
            } else {
              setDragY(0);
            }
            touchStartY.current = null;
            canDragRef.current = false;
          }}
          style={
            dragY > 0
              ? { transform: `translateY(${dragY}px)`, transition: dragging ? 'none' : undefined }
              : undefined
          }
          className={`w-full h-[calc(100dvh-max(12px,env(safe-area-inset-top)))] rounded-t-[24px] md:rounded-none md:max-w-[420px] md:h-full bg-[#FAF8F5] shadow-2xl border-t md:border-t-0 md:border-l border-[#E5DFD7] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? 'translate-y-0 md:translate-x-0'
              : 'translate-y-full md:translate-y-0 md:translate-x-full'
          }`}
        >
          {/* Mobile grab handle */}
          <div
            onTouchStart={(e) => {
              e.stopPropagation();
              canDragRef.current = true;
              touchStartY.current = e.touches[0].clientY;
            }}
            className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0"
          >
            <span className="w-10 h-1 rounded-full bg-[#D7D0C6]" />
          </div>

          <div
            onTouchStart={(e) => {
              if (window.innerWidth >= 768) return;
              e.stopPropagation();
              canDragRef.current = true;
              touchStartY.current = e.touches[0].clientY;
            }}
            className="h-[58px] md:h-[68px] px-5 border-b border-[#E5DFD7] flex items-center justify-between shrink-0"
          >
            <h2 className="text-[20px] font-bold text-[#141414]">{t.cart}</h2>
            <div className="flex items-center gap-2">
              {cartBuckets.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllCarts}
                  className="text-[13px] font-medium text-[#6F6A63] hover:text-[#141414] px-2.5 py-1 rounded-[8px] hover:bg-[#F3EFEA] cursor-pointer transition-colors"
                >
                  {t.clearCart}
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 -mr-1 text-[#141414] hover:opacity-70 cursor-pointer transition-opacity"
                aria-label="Close cart"
              >
                <X size={21} strokeWidth={1.85} />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 bg-[#FAF8F5]">
            <MultiCartView
              lang={lang}
              hideSingleCheckoutCta
              onAfterNavigate={() => {
                handleClose();
                closeAllSheets(true);
              }}
            />
          </div>

          {/* Pinned Bottom Checkout CTA for Single Store */}
          {singleBucket && (
            <div className="shrink-0 border-t border-[#E5DFD7] bg-[#FFFFFF] px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] space-y-1.5">
              {singleRemainingMin > 0 ? (
                <button type="button" disabled className="qala-btn-primary w-full py-3.5 text-[14px] opacity-60">
                  {t.minOrderNotice.replace('{amount}', formatTenge(singleRemainingMin))}
                </button>
              ) : (
                <button
                  type="button"
                  id={`checkout-store-${singleBucket.storeSlug}-btn`}
                  onClick={() => {
                    const targetUrl = `/${lang}/checkout?store=${encodeURIComponent(singleBucket.storeSlug)}`;
                    handleClose();
                    closeAllSheets(true);
                    if (!user) {
                      openAuthModal(targetUrl);
                      return;
                    }
                    router.push(targetUrl);
                  }}
                  className="qala-btn-primary w-full py-3.5 text-[15px] flex items-center justify-between px-4 cursor-pointer"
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
