'use client';

import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import type { Lang } from '@/lib/types';

export function ErrorRetryState({
  lang,
  onRetry,
  title,
  description,
}: {
  lang: Lang;
  onRetry: () => void;
  title?: string;
  description?: string;
}) {
  return (
    <div className="bg-[#FFFFFF] rounded-[20px] p-6 sm:p-8 shadow-[0_2px_14px_rgba(20,20,20,0.04)] text-center space-y-3 max-w-md mx-auto my-4">
      <div className="w-12 h-12 rounded-full bg-[#F3EFEA] text-[#141414] flex items-center justify-center mx-auto">
        <WifiOff size={22} strokeWidth={1.75} />
      </div>
      <div className="space-y-1">
        <h3 className="text-[17px] font-bold text-[#141414]">
          {title ||
            (lang === 'kz'
              ? 'Деректерді жүктеу мүмкін болмады'
              : 'Не удалось загрузить данные')}
        </h3>
        <p className="text-[13px] text-[#6F6A63] leading-relaxed">
          {description ||
            (lang === 'kz'
              ? 'Байланысты тексеріп, қайталап көріңіз.'
              : 'Проверьте соединение с интернетом и попробуйте ещё раз.')}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="qala-btn-primary px-5 py-2.5 rounded-full text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
      >
        <RefreshCw size={15} strokeWidth={2} />
        <span>{lang === 'kz' ? 'Қайталау' : 'Повторить'}</span>
      </button>
    </div>
  );
}
