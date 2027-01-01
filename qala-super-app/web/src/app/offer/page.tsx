'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  FileText,
  Lock,
  Printer,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { CUSTOMER_OFFER_SECTIONS, CUSTOMER_OFFER_VERSION, LEGAL_OPERATOR } from '@/lib/legal';

const CUSTOMER_KEY_TERMS = [
  {
    icon: Wallet,
    label: 'Оплата заказа',
    title: 'Напрямую заведению',
    desc: 'Kaspi QR, карта или наличные при получении, либо удалённый счёт в Kaspi.kz.',
  },
  {
    icon: Clock,
    label: 'Отмена и возврат',
    title: 'Бесплатно до готовки',
    desc: 'Отмена без штрафов до начала приготовления. Претензии по качеству — в течение 24 часов.',
  },
  {
    icon: ShieldCheck,
    label: 'Особые условия',
    title: 'Крупные заказы и лимит',
    desc: 'От 15 000 ₸ — предоплата в Kaspi. При 2+ отменах наличными за 14 дн. — временный лимит.',
  },
  {
    icon: Lock,
    label: 'Персональные данные',
    title: 'Хранение в РК',
    desc: 'По Закону РК № 94-V. Номер скрыт от кафе, кроме счёта Kaspi.kz и заказов от 15 000 ₸.',
  },
];

const SECTION_ICONS = [Scale, ShoppingBag, Wallet, Lock, FileText];

export default function CustomerOfferPage() {
  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#141414] pb-16 print:bg-white print:pb-0">
      {/* Sticky Top Action Bar */}
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-[#F7F5F2]/92 backdrop-blur-xl border-b border-[#E5DFD7] print:hidden">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/ru"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] text-[#141414] hover:bg-[#F3EFEA] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>На витрину</span>
          </Link>

          <span className="hidden sm:inline text-[12px] text-[#6F6A63] font-medium">
            Редакция {CUSTOMER_OFFER_VERSION}
          </span>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full bg-[#141414] hover:bg-[#2A2A2A] text-[#FFFFFF] cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Печать / PDF</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 sm:pt-8 space-y-5 print:max-w-none print:px-0 print:pt-0">
        {/* Formal Document Sheet */}
        <article className="rounded-[24px] bg-[#FFFFFF] border border-[#E5DFD7] p-6 sm:p-10 shadow-[0_1px_3px_rgba(20,20,20,0.04)] space-y-8 print:border-0 print:shadow-none print:p-0">
          {/* Document Header */}
          <header className="space-y-5 pb-6 border-b border-[#E5DFD7]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <QalaLogo size="sm" />
              <div className="text-left sm:text-right text-[12px] text-[#6F6A63] leading-snug">
                <p className="font-semibold text-[#141414]">Редакция {CUSTOMER_OFFER_VERSION}</p>
                <p>{LEGAL_OPERATOR.cityRu}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6F6A63]">
                Публичная оферта для пользователей • ст. 387, 395, 396 ГК РК
              </p>
              <h1 className="text-[22px] sm:text-[26px] font-extrabold leading-[1.22] tracking-[-0.02em] text-[#141414]">
                Публичная оферта для пользователей (заказчиков) платформы «QALA»
              </h1>
              <p className="text-[13.5px] text-[#6F6A63] leading-relaxed">
                Условия оформления заказов, оплаты, отмены и обработки персональных данных на сайте и в PWA-приложении QALA.
              </p>
            </div>
          </header>

          {/* Restrained Key Terms Summary */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Основные положения
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CUSTOMER_KEY_TERMS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 flex items-start gap-3"
                  >
                    <span className="w-8 h-8 rounded-xl bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center text-[#141414] shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C867E]">
                        {item.label}
                      </p>
                      <p className="text-[14px] font-bold text-[#141414]">{item.title}</p>
                      <p className="text-[12.5px] text-[#5C5751] leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Quiet Table of Contents */}
          <nav className="flex flex-wrap gap-1.5 print:hidden" aria-label="Разделы оферты">
            {CUSTOMER_OFFER_SECTIONS.map((sec, idx) => (
              <a
                key={sec.title}
                href={`#offer-sec-${idx}`}
                className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#ECE6DE] hover:border-[#141414]/35 text-[11.5px] font-medium text-[#5C5751] hover:text-[#141414] transition-colors"
              >
                {sec.title}
              </a>
            ))}
          </nav>

          {/* Full Legal Clauses */}
          <div className="space-y-7 pt-2 border-t border-[#E5DFD7]">
            {CUSTOMER_OFFER_SECTIONS.map((sec, idx) => {
              const Icon = SECTION_ICONS[idx % SECTION_ICONS.length];
              return (
                <section
                  id={`offer-sec-${idx}`}
                  key={sec.title}
                  className="scroll-mt-20 space-y-2.5 break-inside-avoid"
                >
                  <h2 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#141414] tracking-[-0.01em] flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[#6F6A63] shrink-0" strokeWidth={1.75} />
                    <span>{sec.title}</span>
                  </h2>

                  <div className="space-y-2.5 pl-0 sm:pl-6">
                    {sec.paragraphs.map((p, pIdx) => {
                      const isKeyClause =
                        p.includes('необоснованных отменах') ||
                        p.includes('передачу своего номера телефона кассиру');
                      return (
                        <p
                          key={pIdx}
                          className={
                            isKeyClause
                              ? 'border-l-2 border-[#141414] bg-[#FAF8F5] pl-3.5 pr-3 py-2.5 rounded-r-xl text-[13px] sm:text-[13.5px] leading-relaxed text-[#141414] font-medium'
                              : 'text-[13px] sm:text-[13.5px] leading-relaxed text-[#3F3B36]'
                          }
                        >
                          {p}
                        </p>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Official Footer & Related Legal Docs */}
          <footer className="pt-6 border-t border-[#E5DFD7] space-y-4 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Оператор платформы и связанные документы
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8C867E]">Оператор</p>
                <p className="text-[14px] font-bold text-[#141414]">{LEGAL_OPERATOR.operatorNameRu}</p>
                <p className="text-[#5C5751]">{LEGAL_OPERATOR.cityRu}</p>
                <p className="text-[#5C5751]">Сайт: {LEGAL_OPERATOR.siteUrl}</p>
                <p className="text-[#5C5751]">Поддержка: {LEGAL_OPERATOR.supportEmail}</p>
              </div>
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-2 text-[12.5px]">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8C867E]">Документы</p>
                <div className="flex flex-col gap-1.5 font-semibold text-[#141414]">
                  <Link href="/privacy" className="hover:underline">
                    → Политика конфиденциальности (Закон РК № 94-V)
                  </Link>
                  <Link href="/partner-offer" className="hover:underline">
                    → Договор-оферта для заведений-партнёров
                  </Link>
                </div>
              </div>
            </div>
          </footer>
        </article>
      </main>
    </div>
  );
}
