'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  EyeOff,
  FileText,
  Lock,
  Printer,
  Server,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { LEGAL_OPERATOR, PRIVACY_POLICY_SECTIONS, PRIVACY_POLICY_VERSION } from '@/lib/legal';

const PRIVACY_KEY_TERMS = [
  {
    icon: Server,
    badge: 'Локализация',
    title: 'Серверы в Казахстане',
    desc: 'Хранение баз данных граждан РК на территории РК (ст. 12 Закона № 94-V).',
    tone: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    iconBg: 'bg-[#16A34A] text-[#FFFFFF]',
  },
  {
    icon: EyeOff,
    badge: 'Минимум доступа',
    title: 'Телефон скрыт от кафе',
    desc: 'Номер виден курьеру на время доставки, а кассиру — только для счёта Kaspi / ≥15 000 ₸.',
    tone: 'bg-[#FAF8F5] border-[#ECE6DE] text-[#141414]',
    iconBg: 'bg-[#141414] text-[#FFFFFF]',
  },
  {
    icon: Lock,
    badge: 'Без спама',
    title: 'Не продаём базу',
    desc: 'Контакты не передаются третьим лицам и не используются для рекламных рассылок.',
    tone: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    iconBg: 'bg-[#EAB308] text-[#FFFFFF]',
  },
  {
    icon: Trash2,
    badge: 'Контроль',
    title: 'Удаление по запросу',
    desc: 'Вы можете в любой момент запросить полное удаление аккаунта и данных.',
    tone: 'bg-[#FAF8F5] border-[#ECE6DE] text-[#141414]',
    iconBg: 'bg-[#141414] text-[#FFFFFF]',
  },
];

const SECTION_ICONS = [FileText, Database, UserCheck, Server, Trash2];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141414] pb-16 print:bg-white print:pb-0">
      {/* Sticky Top Action Bar */}
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/92 backdrop-blur-xl border-b border-[#ECE6DE] print:hidden">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/ru"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-bold px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] hover:bg-[#F3EFEA] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>На витрину</span>
          </Link>

          <div className="hidden sm:flex items-center gap-2 text-[12px] text-[#6F6A63] font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
            <span>Редакция {PRIVACY_POLICY_VERSION}</span>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-bold px-4 py-2 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Скачать / Печать PDF</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 sm:pt-8 space-y-6 print:max-w-none print:px-0 print:pt-0">
        {/* Editorial Hero Cover */}
        <div className="rounded-[28px] bg-[#141414] text-[#FFFFFF] p-6 sm:p-9 shadow-[0_20px_50px_-24px_rgba(20,20,20,0.45)] relative overflow-hidden print:rounded-none print:shadow-none">
          <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-[#16A34A]/20 blur-3xl pointer-events-none print:hidden" />

          <div className="relative flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#FFFFFF]/12">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-2xl bg-[#FFFFFF] inline-flex items-center">
                <QalaLogo size="sm" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#4ADE80]">
                  Закон РК № 94-V • Персональные данные
                </p>
                <p className="text-[12px] text-[#FFFFFF]/65">
                  Редакция {PRIVACY_POLICY_VERSION} • Локализация в Республике Казахстан
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-[12px] text-[#FFFFFF]/70">
              <p className="font-semibold text-[#FFFFFF]">{LEGAL_OPERATOR.cityRu}</p>
              <p>{LEGAL_OPERATOR.siteUrl}</p>
            </div>
          </div>

          <div className="relative pt-6 space-y-3">
            <h1 className="text-[22px] sm:text-[30px] font-extrabold leading-[1.18] tracking-[-0.02em]">
              Политика конфиденциальности платформы «QALA»
            </h1>
            <p className="text-[13.5px] sm:text-[14.5px] text-[#FFFFFF]/75 max-w-2xl leading-relaxed">
              Как мы собираем, защищаем и храним данные пользователей, кому они доступны при доставке и как удалить свой аккаунт.
            </p>
          </div>
        </div>

        {/* 4 Visual TL;DR Summary Cards */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[14px] font-extrabold uppercase tracking-wider text-[#6F6A63]">
              Ваши данные под защитой
            </h2>
            <span className="text-[12px] text-[#8C867E] hidden sm:inline">
              Главные принципы приватности QALA
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {PRIVACY_KEY_TERMS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className={`rounded-[22px] border p-4 space-y-2.5 ${card.tone} break-inside-avoid`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                      <Icon className="w-4 h-4" strokeWidth={2} />
                    </span>
                    <span className="text-[10.5px] font-bold uppercase tracking-wide opacity-80">
                      {card.badge}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[15px] font-extrabold leading-snug">{card.title}</p>
                    <p className="text-[12px] leading-relaxed opacity-85">{card.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Quick Section Navigation Chips */}
        <nav className="flex flex-wrap gap-2 print:hidden" aria-label="Разделы политики">
          {PRIVACY_POLICY_SECTIONS.map((sec, idx) => (
            <a
              key={sec.title}
              href={`#privacy-sec-${idx}`}
              className="px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#141414]/40 text-[12px] font-semibold text-[#4A453F] hover:text-[#141414] transition-colors"
            >
              {sec.title}
            </a>
          ))}
        </nav>

        {/* Full Legal Clauses Card */}
        <article className="rounded-[28px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 sm:p-9 shadow-[var(--shadow-soft)] space-y-6 print:border-0 print:shadow-none print:p-0">
          {PRIVACY_POLICY_SECTIONS.map((sec, idx) => {
            const Icon = SECTION_ICONS[idx % SECTION_ICONS.length];
            const isHighlighted = sec.title.startsWith('3.') || sec.title.startsWith('4.');
            return (
              <section
                id={`privacy-sec-${idx}`}
                key={sec.title}
                className="scroll-mt-20 pt-6 first:pt-0 border-t border-[#F0EAE2] first:border-t-0 space-y-3 break-inside-avoid"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isHighlighted
                        ? 'bg-[#141414] text-[#4ADE80]'
                        : 'bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.9} />
                  </span>
                  <h2 className="text-[15px] sm:text-[16px] font-extrabold text-[#141414] tracking-[-0.01em]">
                    {sec.title}
                  </h2>
                </div>

                <div className="space-y-2.5 pl-0 sm:pl-10">
                  {sec.paragraphs.map((p, pIdx) => (
                    <p key={pIdx} className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#3F3B36]">
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            );
          })}

          {/* Official Footer & Related Docs */}
          <section className="pt-6 border-t-2 border-[#ECE6DE] space-y-4 break-inside-avoid">
            <h2 className="text-[14px] font-extrabold uppercase tracking-wider text-[#6F6A63]">
              Контакты по вопросам персональных данных
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-[20px] bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C867E]">Оператор</p>
                <p className="text-[14px] font-extrabold text-[#141414]">{LEGAL_OPERATOR.operatorNameRu}</p>
                <p className="text-[#4A453F]">{LEGAL_OPERATOR.cityRu}</p>
                <p className="text-[#4A453F]">Email для обращений: {LEGAL_OPERATOR.supportEmail}</p>
              </div>
              <div className="rounded-[20px] bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-2 text-[12.5px]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C867E]">Связанные документы</p>
                <div className="flex flex-col gap-1.5 font-semibold text-[#141414]">
                  <Link href="/offer" className="hover:underline">
                    → Публичная оферта для клиентов QALA
                  </Link>
                  <Link href="/partner-offer" className="hover:underline">
                    → Договор-оферта для заведений-партнёров
                  </Link>
                </div>
                <div className="pt-1 flex items-center gap-2 text-[11.5px] font-bold text-[#15803D]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Соответствует Закону РК № 94-V</span>
                </div>
              </div>
            </div>
          </section>
        </article>
      </main>
    </div>
  );
}
