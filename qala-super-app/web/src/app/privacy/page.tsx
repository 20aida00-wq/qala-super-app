'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Database,
  EyeOff,
  FileText,
  Lock,
  Printer,
  Server,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { LEGAL_OPERATOR, PRIVACY_POLICY_SECTIONS, PRIVACY_POLICY_VERSION } from '@/lib/legal';

const PRIVACY_KEY_TERMS = [
  {
    icon: Server,
    label: 'Локализация',
    title: 'Серверы в Казахстане',
    desc: 'Хранение баз данных граждан РК на территории РК (ст. 12 Закона № 94-V).',
  },
  {
    icon: EyeOff,
    label: 'Ограниченный доступ',
    title: 'Телефон скрыт от кафе',
    desc: 'Номер виден курьеру на время доставки, а кассиру — только для счёта Kaspi / ≥15 000 ₸.',
  },
  {
    icon: Lock,
    label: 'Конфиденциальность',
    title: 'Без спама и продаж',
    desc: 'Контакты не передаются третьим лицам и не используются для рекламных рассылок.',
  },
  {
    icon: Trash2,
    label: 'Права пользователя',
    title: 'Удаление по запросу',
    desc: 'Вы можете в любой момент запросить полное удаление аккаунта и персональных данных.',
  },
];

const SECTION_ICONS = [FileText, Database, UserCheck, Server, Trash2];

export default function PrivacyPolicyPage() {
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
            Редакция {PRIVACY_POLICY_VERSION}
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
                <p className="font-semibold text-[#141414]">Редакция {PRIVACY_POLICY_VERSION}</p>
                <p>{LEGAL_OPERATOR.cityRu}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6F6A63]">
                Закон Республики Казахстан № 94-V • Персональные данные
              </p>
              <h1 className="text-[22px] sm:text-[26px] font-extrabold leading-[1.22] tracking-[-0.02em] text-[#141414]">
                Политика конфиденциальности платформы «QALA»
              </h1>
              <p className="text-[13.5px] text-[#6F6A63] leading-relaxed">
                Порядок сбора, хранения, обработки и защиты персональных данных пользователей сервиса QALA.
              </p>
            </div>
          </header>

          {/* Restrained Key Principles */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Принципы защиты данных
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PRIVACY_KEY_TERMS.map((item) => {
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
          <nav className="flex flex-wrap gap-1.5 print:hidden" aria-label="Разделы политики">
            {PRIVACY_POLICY_SECTIONS.map((sec, idx) => (
              <a
                key={sec.title}
                href={`#privacy-sec-${idx}`}
                className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#ECE6DE] hover:border-[#141414]/35 text-[11.5px] font-medium text-[#5C5751] hover:text-[#141414] transition-colors"
              >
                {sec.title}
              </a>
            ))}
          </nav>

          {/* Full Legal Clauses */}
          <div className="space-y-7 pt-2 border-t border-[#E5DFD7]">
            {PRIVACY_POLICY_SECTIONS.map((sec, idx) => {
              const Icon = SECTION_ICONS[idx % SECTION_ICONS.length];
              return (
                <section
                  id={`privacy-sec-${idx}`}
                  key={sec.title}
                  className="scroll-mt-20 space-y-2.5 break-inside-avoid"
                >
                  <h2 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#141414] tracking-[-0.01em] flex items-center gap-2">
                    <Icon className="w-4 h-4 text-[#6F6A63] shrink-0" strokeWidth={1.75} />
                    <span>{sec.title}</span>
                  </h2>

                  <div className="space-y-2.5 pl-0 sm:pl-6">
                    {sec.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#3F3B36]">
                        {p}
                      </p>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Official Footer & Related Docs */}
          <footer className="pt-6 border-t border-[#E5DFD7] space-y-4 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Контакты по вопросам персональных данных
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8C867E]">Оператор</p>
                <p className="text-[14px] font-bold text-[#141414]">{LEGAL_OPERATOR.operatorNameRu}</p>
                <p className="text-[#5C5751]">{LEGAL_OPERATOR.cityRu}</p>
                <p className="text-[#5C5751]">Email: {LEGAL_OPERATOR.supportEmail}</p>
              </div>
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-2 text-[12.5px]">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8C867E]">Документы</p>
                <div className="flex flex-col gap-1.5 font-semibold text-[#141414]">
                  <Link href="/offer" className="hover:underline">
                    → Публичная оферта для клиентов QALA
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
