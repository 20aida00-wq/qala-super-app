'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useQala } from '@/context/QalaContext';

export function ToastRack() {
  const { toastMessage, isCartDrawerOpen, setCartDrawerOpen } = useQala();

  if (isCartDrawerOpen) {
    return null;
  }

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 top-[max(12px,env(safe-area-inset-top))] z-[110] pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        toastMessage
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 -translate-y-4 scale-95'
      }`}
    >
      {toastMessage && (
        <button
          type="button"
          onClick={() => setCartDrawerOpen(true)}
          className="pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#141414]/95 backdrop-blur-md text-[#FFFFFF] shadow-[0_12px_32px_rgba(0,0,0,0.28)] border border-[#FFFFFF]/12 text-[13px] font-medium max-w-[92vw] text-left cursor-pointer"
        >
          <CheckCircle2 size={16} strokeWidth={2.2} className="text-[#16A34A] shrink-0" />
          <span className="leading-snug line-clamp-2">{toastMessage}</span>
        </button>
      )}
    </div>
  );
}
