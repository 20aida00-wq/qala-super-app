'use client';

import React from 'react';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { useQala } from '@/context/QalaContext';

export function ToastRack() {
  const { toastMessage, setCartDrawerOpen } = useQala();

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 top-[max(12px,env(safe-area-inset-top))] z-[110] pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        toastMessage
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 -translate-y-4 scale-95'
      }`}
    >
      {toastMessage && (
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-[#141414]/95 backdrop-blur-md text-[#FFFFFF] shadow-[0_12px_32px_rgba(0,0,0,0.28)] border border-[#FFFFFF]/15 text-[13px] font-medium max-w-[92vw]">
          <CheckCircle2 size={16} strokeWidth={2.2} className="text-[#16A34A] shrink-0" />
          <span className="truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFFFF]/15 hover:bg-[#FFFFFF]/25 text-[11.5px] font-semibold shrink-0 cursor-pointer transition-colors"
          >
            <ShoppingBag size={12} strokeWidth={1.75} />
            <span>Открыть</span>
          </button>
        </div>
      )}
    </div>
  );
}
