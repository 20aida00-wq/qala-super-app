'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useQala } from '@/context/QalaContext';

export function ToastRack() {
  const { toastMessage, isCartDrawerOpen, setCartDrawerOpen, totalCartCount } = useQala();
  const [renderedMessage, setRenderedMessage] = useState<string | null>(toastMessage);

  useEffect(() => {
    if (toastMessage) {
      queueMicrotask(() => setRenderedMessage(toastMessage));
      return;
    }
    const timer = setTimeout(() => setRenderedMessage(null), 320);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  if (isCartDrawerOpen) {
    return null;
  }

  const activeText = toastMessage || renderedMessage;
  const isCartNotification =
    Boolean(activeText) &&
    (activeText!.includes('корзин') || activeText!.includes('Добавлено'));

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 top-[calc(66px+env(safe-area-inset-top))] z-[110] w-[92vw] max-w-[420px] pointer-events-none will-change-transform transition-[transform,opacity,visibility] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
        toastMessage
          ? 'visible opacity-100 translate-y-0 scale-100'
          : 'invisible opacity-0 -translate-y-3 scale-95'
      }`}
    >
      {activeText && (
        <button
          type="button"
          onClick={() => {
            if (isCartNotification && totalCartCount > 0) {
              setCartDrawerOpen(true);
            }
          }}
          className={`${toastMessage ? 'pointer-events-auto' : 'pointer-events-none'} w-full flex items-center justify-between gap-3 px-4 py-3 rounded-[18px] bg-[#222120]/95 backdrop-blur-xl text-[#FFFFFF] shadow-[0_14px_32px_rgba(0,0,0,0.28)] border border-white/10 text-[13.5px] font-medium text-left ${
            isCartNotification && totalCartCount > 0 ? 'cursor-pointer active:scale-[0.98] transition-transform' : ''
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-6 h-6 rounded-full bg-[#EAB308] text-[#FFFFFF] flex items-center justify-center shrink-0">
              <Check size={14} strokeWidth={2.75} />
            </span>
            <span className="leading-snug truncate">
              {(() => {
                const colonIdx = activeText.indexOf(': ');
                if (colonIdx !== -1) {
                  const prefix = activeText.slice(0, colonIdx + 2);
                  const item = activeText.slice(colonIdx + 2);
                  return (
                    <>
                      <span className="text-[#D5D0C8] font-normal">{prefix}</span>
                      <span className="font-semibold text-[#FFFFFF]">{item}</span>
                    </>
                  );
                }
                return activeText;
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

