'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  const {
    isCartDrawerOpen,
    setCartDrawerOpen,
    cartBuckets,
    totalCartCount,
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
          className={`w-full h-[calc(100dvh-max(12px,env(safe-area-inset-top)))] rounded-t-[26px] md:rounded-none md:max-w-[420px] md:h-full bg-[#FAF8F5] shadow-2xl border-t md:border-t-0 md:border-l border-[#E5DFD7] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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

          {/* Clean header without X or Clear */}
          <div
            onTouchStart={(e) => {
              if (window.innerWidth >= 768) return;
              e.stopPropagation();
              canDragRef.current = true;
              touchStartY.current = e.touches[0].clientY;
            }}
            className="h-[54px] md:h-[64px] px-4 flex items-center gap-3 shrink-0 bg-[#FAF8F5]"
          >
            <button
              type="button"
              onClick={handleClose}
              className="w-9 h-9 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center text-[#141414] hover:border-[#141414] cursor-pointer transition-colors shrink-0 qala-press"
              aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
            >
              <ChevronLeft size={20} strokeWidth={2} />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[20px] font-bold text-[#141414] tracking-tight">{t.cart}</h2>
              {totalCartCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11.5px] font-bold">
                  {totalCartCount}
                </span>
              )}
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-4 pt-1 bg-[#FAF8F5]">
            <MultiCartView
              lang={lang}
              hideSingleCheckoutCta
              onAfterNavigate={() => {
                handleClose();
                closeAllSheets();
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
                    handleClose();
                    closeAllSheets();
                    if (!user) {
                      openAuthModal(targetUrl);
                      return;
                    }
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
