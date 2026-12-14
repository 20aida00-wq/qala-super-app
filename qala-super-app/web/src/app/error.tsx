'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';

export default function GlobalErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-dvh bg-[#FFFFFF] flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-8">
        <QalaLogo size="lg" />
      </div>
      <div className="w-16 h-16 rounded-full bg-[#F3F4F6] flex items-center justify-center mb-5">
        <AlertCircle size={36} strokeWidth={1.5} className="text-[#DC2626]" />
      </div>
      <span className="text-[13px] font-mono font-bold px-3 py-1 rounded-full bg-[#F3F4F6] text-[#111111] mb-3">
        Ошибка 500
      </span>
      <h1 className="text-[26px] md:text-[32px] font-bold text-[#111111] mb-2">
        Техническая ошибка
      </h1>
      <p className="text-[14.5px] text-[#6B7280] max-w-md mb-7 leading-relaxed">
        Мы уже получили уведомление и восстанавливаем работу страницы. Попробуйте обновить или вернуться на главную.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="qala-btn-secondary px-5 py-3.5 text-[14.5px]"
        >
          <RotateCcw size={16} strokeWidth={1.5} />
          <span>Повторить</span>
        </button>
        <Link href="/ru" className="qala-btn-primary px-7 py-3.5 text-[14.5px]">
          На главную
        </Link>
      </div>
    </div>
  );
}
