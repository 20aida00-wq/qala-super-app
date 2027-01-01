'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { pickText } from '@/lib/format';
import type { Lang, Order } from '@/lib/types';

const STATUS_META: Record<
  string,
  { ru: string; kz: string; progress: number }
> = {
  created: { ru: 'Заказ принят', kz: 'Тапсырыс қабылданды', progress: 25 },
  cooking: { ru: 'Готовится', kz: 'Дайындалуда', progress: 50 },
  on_the_way: { ru: 'Курьер в пути', kz: 'Курьер жолда', progress: 82 },
  at_door: { ru: 'Курьер у двери', kz: 'Курьер есік алдында', progress: 100 },
};

function computeRemainingMinutes(order: Order, nowMs: number): number {
  const createdMs = new Date(order.createdAt).getTime();
  const baseEta = Math.max(5, Number(order.etaMinutes) || 18);
  if (Number.isNaN(createdMs)) return baseEta;
  const elapsedMin = Math.floor((nowMs - createdMs) / 60_000);
  return Math.max(1, baseEta - elapsedMin);
}

export function DynamicIslandOrderPill({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  const router = useRouter();
  const maskId = useId();
  const { activeOrders, refreshActiveOrders, prepareForNavigation } = useQala();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const activeOrder = useMemo(() => {
    return (
      activeOrders.find((o) =>
        ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)
      ) || null
    );
  }, [activeOrders]);

  const isTrackingOrCheckout =
    Boolean(pathname?.match(/\/orders\/[^/]+/)) ||
    Boolean(pathname?.includes('/checkout'));

  const showLiveOrderPill = Boolean(activeOrder) && !isTrackingOrCheckout;

  // Keep countdown & order status live while an active order pill is visible
  useEffect(() => {
    if (!showLiveOrderPill) return;
    const tick = setInterval(() => {
      setNowMs(Date.now());
      void refreshActiveOrders();
    }, 15_000);
    return () => clearInterval(tick);
  }, [showLiveOrderPill, refreshActiveOrders]);

  const meta = activeOrder
    ? STATUS_META[activeOrder.status] || STATUS_META.created
    : null;
  const minsLeft = activeOrder ? computeRemainingMinutes(activeOrder, nowMs) : 0;

  return (
    <>
      {/* 1. Compact Dynamic Island brand badge tucked inside iPhone cutout in standalone PWA when idle */}
      {!showLiveOrderPill && (
        <div
          id="dynamic-island-easter-egg"
          aria-hidden="true"
          className="hidden [@media(display-mode:standalone)]:flex md:!hidden fixed top-[11px] left-1/2 -translate-x-1/2 w-[124px] h-[36px] z-[99] pointer-events-none select-none items-center justify-between px-2.5 rounded-full bg-[#141414] border border-white/10 whitespace-nowrap"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="shrink-0"
          >
            <defs>
              <mask id={`${maskId}-idle`}>
                <rect width="36" height="36" fill="white" />
                <path d="M18 19 L33 34" stroke="black" strokeWidth="7.8" strokeLinecap="butt" />
              </mask>
            </defs>
            <circle
              cx="16.2"
              cy="16.8"
              r="11.2"
              stroke="#FFFFFF"
              strokeWidth="4.6"
              mask={`url(#${maskId}-idle)`}
            />
            <polygon points="18.2,21.4 21.4,18.2 33.4,30.6 27.6,30.6" fill="#FFFFFF" />
          </svg>
          <span className="text-[#FFFFFF] font-bold tracking-[0.14em] text-[10.5px]">QALA</span>
          <span className="w-2 h-2 rounded-full bg-[#EAB308] shrink-0" />
        </div>
      )}

      {/* 2. Live Dynamic Island Active Order Pill — glides out from top with pure-white Q mark, live status & ETA */}
      {showLiveOrderPill && activeOrder && meta && (
        <div className="fixed left-1/2 -translate-x-1/2 z-[98] top-[max(10px,calc(env(safe-area-inset-top)+6px))] [@media(display-mode:standalone)]:top-[max(54px,calc(env(safe-area-inset-top)+4px))] md:top-[74px] w-[min(92vw,346px)] pointer-events-none flex justify-center">
          <button
            type="button"
            id="qala-dynamic-island-order-pill"
            onClick={() => {
              prepareForNavigation();
              router.push(`/${lang}/orders/${activeOrder.id}`);
            }}
            aria-label={
              lang === 'kz'
                ? `${meta.kz} — картаны ашу`
                : `${meta.ru} — открыть карту доставки`
            }
            className="pointer-events-auto relative w-full rounded-full bg-[#141414]/96 backdrop-blur-xl text-[#FFFFFF] border border-white/12 shadow-[0_16px_36px_-10px_rgba(20,20,20,0.68)] px-3 py-2 flex items-center justify-between gap-2.5 overflow-hidden cursor-pointer qala-animate-in qala-press"
          >
            {/* Left: Pure-white exact QALA Q logo mark + live breathing dot */}
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative w-8 h-8 rounded-full bg-[#FFFFFF]/10 flex items-center justify-center shrink-0">
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 36 36"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <defs>
                    <mask id={`${maskId}-live`}>
                      <rect width="36" height="36" fill="white" />
                      <path d="M18 19 L33 34" stroke="black" strokeWidth="7.8" strokeLinecap="butt" />
                    </mask>
                  </defs>
                  <circle
                    cx="16.2"
                    cy="16.8"
                    r="11.2"
                    stroke="#FFFFFF"
                    strokeWidth="4.6"
                    mask={`url(#${maskId}-live)`}
                  />
                  <polygon points="18.2,21.4 21.4,18.2 33.4,30.6 27.6,30.6" fill="#FFFFFF" />
                </svg>
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#EAB308] border border-[#141414]">
                  <span className="absolute inset-0 rounded-full bg-[#EAB308] animate-ping opacity-75" />
                </span>
              </span>

              <div className="min-w-0 text-left">
                <p className="text-[12.5px] font-bold text-[#FFFFFF] leading-tight truncate">
                  {lang === 'kz' ? meta.kz : meta.ru}
                </p>
                <p className="text-[11px] text-[#FFFFFF]/65 leading-tight truncate mt-0.5">
                  {pickText(lang, activeOrder.storeNameRu, activeOrder.storeNameKz)}
                </p>
              </div>
            </div>

            {/* Right: Live Gold ETA badge + chevron */}
            <div className="flex items-center gap-1 shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11.5px] font-bold qala-nums whitespace-nowrap">
                {activeOrder.status === 'at_door'
                  ? lang === 'kz'
                    ? 'Есікте'
                    : 'У двери'
                  : `~${minsLeft} ${lang === 'kz' ? 'мин' : 'мин'}`}
              </span>
              <ChevronRight size={15} strokeWidth={2.2} className="text-[#FFFFFF]/60 shrink-0" />
            </div>

            {/* Bottom inner slim gold progress indicator */}
            <span
              aria-hidden="true"
              className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#FFFFFF]/10 overflow-hidden"
            >
              <span
                className="block h-full bg-[#EAB308] rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
                style={{ width: `${meta.progress}%` }}
              />
            </span>
          </button>
        </div>
      )}
    </>
  );
}
