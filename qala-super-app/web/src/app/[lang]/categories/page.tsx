'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ErrorRetryState } from '@/components/ErrorRetryState';
import { normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Category } from '@/lib/types';

export default function CategoriesHubPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setLoading(true);
        setLoadError(false);
      }
    });
    fetch('/api/v1/categories')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (active) setCategories(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div className="qala-container pt-[max(12px,env(safe-area-inset-top))] md:pt-8 pb-[calc(94px+env(safe-area-inset-bottom))] md:pb-10 space-y-5">
      {/* Unified Top Bar */}
      <div className="space-y-1">
        <div className="flex items-center gap-3 h-11">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
            className="qala-icon-btn shrink-0"
          >
            <ArrowLeft size={18} strokeWidth={1.9} />
          </button>
          <h1 className="text-[20px] md:text-[26px] font-bold text-[#141414] tracking-[-0.02em]">
            {t.allCategories}
          </h1>
        </div>
        <p className="text-[13.5px] text-[#6F6A63] pl-[52px]">
          {lang === 'kz'
            ? 'Абай қаласы бойынша QALA жедел жеткізудің барлық 8 бағыты'
            : 'Все 8 направлений городской экспресс-доставки QALA в г. Абай'}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-[175px] md:h-[205px] qala-skeleton rounded-[22px]" />
          ))}
        </div>
      ) : loadError ? (
        <ErrorRetryState lang={lang} onRetry={() => setReloadKey((k) => k + 1)} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4 qala-animate-in">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/${lang}/${cat.slug}`}
              className="group relative h-[175px] md:h-[205px] rounded-[22px] overflow-hidden border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] transition-all bg-[#EFEAE3] flex flex-col justify-between qala-press"
            >
              <img
                src={cat.image}
                alt={pickText(lang, cat.nameRu, cat.nameKz)}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141414]/80 via-[#141414]/25 to-[#141414]/35" />

              <div className="relative z-10 p-3 md:p-4 flex items-start justify-between gap-2">
                <span className="px-2.5 py-0.5 md:px-3 md:py-1 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs text-[#141414] text-[11px] md:text-[12px] font-semibold truncate max-w-[75%]">
                  {pickText(lang, cat.badgeRu, cat.badgeKz)}
                </span>
                <span className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-[#FFFFFF]/20 backdrop-blur-xs text-[#FFFFFF] flex items-center justify-center group-hover:bg-[#EAB308] group-hover:text-[#FFFFFF] transition-colors shrink-0">
                  <ArrowRight size={14} strokeWidth={1.85} />
                </span>
              </div>

              <div className="relative z-10 p-3 md:p-4">
                <h2 className="text-[16px] md:text-[20px] font-bold text-[#FFFFFF] leading-tight">
                  {pickText(lang, cat.nameRu, cat.nameKz)}
                </h2>
                <p className="text-[12px] md:text-[13px] text-[#FFFFFF]/85 mt-0.5 line-clamp-2">
                  {pickText(lang, cat.subtitleRu, cat.subtitleKz)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
