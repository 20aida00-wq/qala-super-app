'use client';

import React from 'react';
import { X } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { MultiCartView } from './MultiCartView';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

/**
 * Desktop 420px Right Slide-over Cart Drawer per Section 5.5 of QALA Specification
 * with silky spring slide-in / slide-out animation.
 */
export function CartDrawer({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const { isCartDrawerOpen, setCartDrawerOpen, cartBuckets, clearAllCarts, closeAllSheets } = useQala();

  return (
    <AnimatedOverlay
      open={isCartDrawerOpen}
      onClose={() => setCartDrawerOpen(false)}
      variant="drawer-right"
      zIndexClass="z-[60]"
      ariaLabel={t.cart}
    >
      {(visible) => (
        <aside
          className={`w-full max-w-[420px] bg-[#FFFFFF] h-full shadow-2xl border-l border-[#E5E7EB] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="h-[68px] px-5 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
            <h2 className="text-[20px] font-bold text-[#111111]">{t.cart}</h2>
            <div className="flex items-center gap-2">
              {cartBuckets.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllCarts}
                  className="text-[13px] font-medium text-[#6B7280] hover:text-[#111111] px-2.5 py-1 rounded-[8px] hover:bg-[#F3F4F6] cursor-pointer transition-colors"
                >
                  {t.clearCart}
                </button>
              )}
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                className="w-9 h-9 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Close cart"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 bg-[#F3F4F6]/45">
            <MultiCartView
              lang={lang}
              onAfterNavigate={() => {
                setCartDrawerOpen(false);
                closeAllSheets();
              }}
            />
          </div>
        </aside>
      )}
    </AnimatedOverlay>
  );
}
