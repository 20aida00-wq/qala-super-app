import React from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';

export default function NotFoundPage() {
  return (
    <div className="min-h-dvh bg-[#FFFFFF] flex flex-col items-center justify-center p-6 text-center">
      <div className="mb-8">
        <QalaLogo size="lg" />
      </div>
      <div className="w-16 h-16 rounded-full bg-[#F3F4F6] flex items-center justify-center mb-5">
        <Compass size={36} strokeWidth={1.5} className="text-[#6B7280]" />
      </div>
      <span className="text-[13px] font-mono font-bold px-3 py-1 rounded-full bg-[#F3F4F6] text-[#111111] mb-3">
        Ошибка 404
      </span>
      <h1 className="text-[26px] md:text-[32px] font-bold text-[#111111] mb-2">
        Страница не найдена
      </h1>
      <p className="text-[14.5px] text-[#6B7280] max-w-md mb-7 leading-relaxed">
        Возможно, ссылка устарела или адрес введён с опечаткой. Вернитесь на витрину QALA для выбора блюд и товаров.
      </p>
      <Link href="/ru" className="qala-btn-primary px-7 py-3.5 text-[15px]">
        На главную
      </Link>
    </div>
  );
}
