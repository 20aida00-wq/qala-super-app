'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Category } from '@/lib/types';

export default function CategoriesHubPage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/v1/categories')
      .then((r) => r.json())
      .then((data) => setCategories(data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="qala-container py-6 md:py-9 space-y-6">
      <div>
        <h1 className="text-[24px] md:text-[32px] font-bold text-[#111111]">
          {t.allCategories}
        </h1>
        <p className="text-[14px] text-[#6B7280] mt-1">
          {lang === 'kz'
            ? 'Абай қаласы бойынша QALA жедел жеткізудің барлық 8 бағыты'
            : 'Все 8 направлений городской экспресс-доставки QALA в г. Абай'}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-[210px] qala-skeleton" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/${lang}/${cat.slug}`}
              className="group relative h-[205px] rounded-[16px] overflow-hidden border border-[#E5E7EB] hover:border-[#111111] transition-all bg-[#F3F4F6] flex flex-col justify-between"
            >
              <img
                src={cat.image}
                alt={pickText(lang, cat.nameRu, cat.nameKz)}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/75 via-[#111111]/25 to-[#111111]/40" />

              <div className="relative z-10 p-4 flex items-start justify-between gap-2">
                <span className="px-3 py-1 rounded-full bg-[#FFFFFF]/95 text-[#111111] text-[11.5px] font-semibold">
                  {pickText(lang, cat.badgeRu, cat.badgeKz)}
                </span>
                <span className="w-8 h-8 rounded-full bg-[#FFFFFF]/20 backdrop-blur-xs text-[#FFFFFF] flex items-center justify-center group-hover:bg-[#FFFFFF] group-hover:text-[#111111] transition-colors">
                  <ArrowRight size={15} strokeWidth={1.75} />
                </span>
              </div>

              <div className="relative z-10 p-4">
                <h2 className="text-[20px] font-bold text-[#FFFFFF] leading-tight">
                  {pickText(lang, cat.nameRu, cat.nameKz)}
                </h2>
                <p className="text-[12.5px] text-[#FFFFFF]/85 mt-1 line-clamp-2">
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
