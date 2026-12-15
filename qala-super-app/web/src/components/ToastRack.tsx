'use client';

import React from 'react';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { useQala } from '@/context/QalaContext';

export function ToastRack() {
  const { toastMessage, setCartDrawerOpen, activeOrders } = useQala();
  const hasActivePill = activeOrders.length > 0;

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 ${
        hasActivePill
          ? 'bottom-[calc(146px+env(safe-area-inset-bottom))] md:bottom-24'
          : 'bottom-[calc(78px+env(safe-area-inset-bottom))] md:bottom-6'
      } z-[60] pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        toastMessage
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-4 scale-95'
      }`}
    >
      {toastMessage && (
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-full bg-[#111111] text-[#FFFFFF] shadow-2xl border border-[#FFFFFF]/15 text-[13.5px] font-medium max-w-[92vw]">
          <CheckCircle2 size={17} strokeWidth={2} className="text-[#16A34A] shrink-0" />
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF]/15 hover:bg-[#FFFFFF]/25 text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
          >
            <ShoppingBag size={12} strokeWidth={1.75} />
            <span>Открыть</span>
          </button>
        </div>
      )}
    </div>
  );
}
