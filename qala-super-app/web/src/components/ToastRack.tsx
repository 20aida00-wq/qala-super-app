'use client';

import React from 'react';
import { Check } from 'lucide-react';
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
      className={`fixed left-1/2 -translate-x-1/2 top-[calc(66px+env(safe-area-inset-top))] z-[110] w-[92vw] max-w-[420px] pointer-events-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        toastMessage
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 -translate-y-3 scale-95'
      }`}
    >
      {toastMessage && (
        <button
          type="button"
          onClick={() => {
            if (isCartNotification && totalCartCount > 0) {
              setCartDrawerOpen(true);
            }
          }}
          className={`pointer-events-auto w-full flex items-center justify-between gap-3 px-4 py-3 rounded-[18px] bg-[#222120]/95 backdrop-blur-xl text-[#FFFFFF] shadow-[0_14px_32px_rgba(0,0,0,0.28)] border border-white/10 text-[13.5px] font-medium text-left ${
            isCartNotification && totalCartCount > 0 ? 'cursor-pointer active:scale-[0.98] transition-transform' : ''
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-6 h-6 rounded-full bg-[#FACC15] text-[#FFFFFF] flex items-center justify-center shrink-0">
              <Check size={14} strokeWidth={2.75} />
            </span>
            <span className="leading-snug truncate">
              {(() => {
                const colonIdx = toastMessage.indexOf(': ');
                if (colonIdx !== -1) {
                  const prefix = toastMessage.slice(0, colonIdx + 2);
                  const item = toastMessage.slice(colonIdx + 2);
                  return (
                    <>
                      <span className="text-[#D5D0C8] font-normal">{prefix}</span>
                      <span className="font-semibold text-[#FFFFFF]">{item}</span>
                    </>
                  );
                }
                return toastMessage;
              })()}
            </span>
          </div>
          {isCartNotification && totalCartCount > 0 && (
            <span className="shrink-0 text-[14px] font-semibold text-[#FACC15] qala-nums">
              +1
            </span>
          )}
        </button>
      )}
    </div>
  );
}

