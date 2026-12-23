'use client';

import React from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { useQala } from '@/context/QalaContext';

export function ToastRack() {
  const { toastMessage, isCartDrawerOpen, setCartDrawerOpen, totalCartCount } = useQala();

  if (isCartDrawerOpen) {
    return null;
  }

  const isCartNotification =
    Boolean(toastMessage) &&
    (toastMessage!.includes('корзин') || toastMessage!.includes('Добавлено'));

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 top-[calc(62px+env(safe-area-inset-top))] z-[110] w-[90vw] max-w-[440px] pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        toastMessage
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 -translate-y-3 scale-95'
      }`}
    >
      {toastMessage && (
        <div className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-[16px] bg-[#141414]/95 backdrop-blur-md text-[#FFFFFF] shadow-[0_14px_34px_rgba(0,0,0,0.32)] border border-[#FFFFFF]/12 text-[13.5px] font-medium">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 size={17} strokeWidth={2.2} className="text-[#22C55E] shrink-0" />
            <span className="leading-snug line-clamp-2">{toastMessage}</span>
          </div>
          {isCartNotification && totalCartCount > 0 && (
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFFFFF] text-[#141414] text-[12px] font-extrabold hover:bg-[#FAF8F5] active:scale-95 transition-all cursor-pointer"
            >
              <span>В корзину</span>
              <ArrowRight size={12} strokeWidth={2.4} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
