'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { CUSTOMER_OFFER_SECTIONS, CUSTOMER_OFFER_VERSION, LEGAL_OPERATOR } from '@/lib/legal';

export default function CustomerOfferPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141414]">
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/95 backdrop-blur-xl border-b border-[#ECE6DE] print:hidden">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            href="/ru"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[13px] font-bold text-[#141414] hover:bg-[#F3EFEA] whitespace-nowrap shrink-0"
          >
            <ArrowLeft size={15} />
            <span>Назад</span>
          </Link>
          <QalaLogo size="sm" />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#141414] text-[#FFFFFF] text-[13px] font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer size={14} />
            <span>Печать / PDF</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-6 sm:py-8 space-y-5">
        <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 sm:p-8 space-y-5 shadow-[var(--shadow-soft)]">
          <div className="space-y-2 border-b border-[#ECE6DE] pb-4">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#16A34A]/10 text-[#15803D] text-[12px] font-bold">
              <ShieldCheck size={13} />
              <span>Законодательство Республики Казахстан · г. Абай</span>
            </div>
            <h1 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight text-[#141414]">
              Публичная оферта для пользователей (заказчиков) платформы QALA
            </h1>
            <p className="text-[13px] text-[#6F6A63]">
              Редакция {CUSTOMER_OFFER_VERSION} · {LEGAL_OPERATOR.cityRu} · {LEGAL_OPERATOR.siteUrl}
            </p>
          </div>

          {CUSTOMER_OFFER_SECTIONS.map((sec) => (
            <section key={sec.title} className="space-y-2 text-[14px] leading-relaxed text-[#141414]">
              <h2 className="text-[16px] font-extrabold">{sec.title}</h2>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx} className="text-[#3F3B36]">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
