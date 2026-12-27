'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { MultiCartView } from '@/components/MultiCartView';
import { useQala } from '@/context/QalaContext';
import { normalizeLang } from '@/lib/format';
import { getDict } from '@/lib/i18n';

export default function MobileCartPage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);
  const { cartBuckets, clearAllCarts } = useQala();

  return (
    <div className="qala-container py-5 md:py-8 max-w-2xl">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-[24px] md:text-[30px] font-bold text-[#141414]">{t.cart}</h1>
        {cartBuckets.length > 0 && (
          <button
            type="button"
            onClick={clearAllCarts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:bg-[#F3EFEA] text-[13px] font-medium text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer qala-press"
          >
            <Trash2 size={15} strokeWidth={1.6} />
            <span>{t.clearCart}</span>
          </button>
        )}
      </div>

      <MultiCartView lang={lang} />
    </div>
  );
}
