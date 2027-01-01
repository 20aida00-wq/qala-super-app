'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FileText,
  Gift,
  Lock,
  Printer,
  Scale,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { LEGAL_OPERATOR } from '@/lib/legal';
import { buildPartnerOfferSections, PARTNER_OFFER_VERSION } from '@/lib/partnerOffer';

const KEY_TERMS = [
  {
    icon: Gift,
    label: 'Пилотный период',
    title: '1-й месяц — 0 ₸',
    desc: 'Только для первых заведений города. Последующие партнёры подключаются на платной основе.',
  },
  {
    icon: Wallet,
    label: 'Порядок расчётов',
    title: 'Оплата напрямую вам',
    desc: 'Клиенты оплачивают заказы напрямую заведению (Kaspi Pay, Kaspi QR, карта или наличные).',
  },
  {
    icon: CalendarClock,
    label: 'Срок перечисления',
    title: 'До воскресенья 23:59',
    desc: 'Вознаграждение и подписка оплачиваются еженедельно по отчёту в Кабинете партнёра.',
  },
  {
    icon: Lock,
    label: 'Просрочка оплаты',
    title: 'Приостановка витрины',
    desc: 'При неоплате в установленный срок приём заказов приостанавливается до погашения.',
  },
];

const FLOW_STEPS = [
  { num: '01', title: 'Акцепт оферты', text: 'Заполнение ИИН/БИН и электронное подписание в /partner' },
  { num: '02', title: 'Приём заказов', text: 'Активация витрины и прямые расчёты с клиентами' },
  { num: '03', title: 'Еженедельная сверка', text: 'Расчёт суммы комиссии и подписки в конце недели' },
  { num: '04', title: 'Продление и ТОП', text: 'Своевременная оплата и опция приоритетного размещения' },
];

export default function PartnerOfferPage() {
  const sections = buildPartnerOfferSections();

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#141414] pb-16 print:bg-white print:pb-0">
      {/* Sticky Top Action Bar (hidden on print) */}
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-[#F7F5F2]/92 backdrop-blur-xl border-b border-[#E5DFD7] print:hidden">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/partner"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] text-[#141414] hover:bg-[#F3EFEA] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>В кабинет партнёра</span>
          </Link>

          <span className="hidden sm:inline text-[12px] text-[#6F6A63] font-medium">
            Редакция {PARTNER_OFFER_VERSION}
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
                <p className="font-semibold text-[#141414]">Редакция {PARTNER_OFFER_VERSION}</p>
                <p>{LEGAL_OPERATOR.cityRu}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6F6A63]">
                Официальный договор-оферта • ст. 389, 395, 396 ГК РК
              </p>
              <h1 className="text-[22px] sm:text-[26px] font-extrabold leading-[1.22] tracking-[-0.02em] text-[#141414]">
                Публичная оферта о подключении и сотрудничестве с платформой «QALA»
              </h1>
              <p className="text-[13.5px] text-[#6F6A63] leading-relaxed">
                Договор присоединения для индивидуальных предпринимателей и юридических лиц (резидентов РК).
              </p>
            </div>

            {/* Quiet Metadata Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] px-3 py-2">
                <p className="text-[10.5px] uppercase tracking-wider text-[#8C867E] font-semibold">Платформа</p>
                <p className="text-[12.5px] font-semibold text-[#141414] mt-0.5">{LEGAL_OPERATOR.siteUrl.replace('https://', '')}</p>
              </div>
              <div className="rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] px-3 py-2">
                <p className="text-[10.5px] uppercase tracking-wider text-[#8C867E] font-semibold">Юрисдикция</p>
                <p className="text-[12.5px] font-semibold text-[#141414] mt-0.5">Республика Казахстан</p>
              </div>
              <div className="rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] px-3 py-2">
                <p className="text-[10.5px] uppercase tracking-wider text-[#8C867E] font-semibold">Форма акцепта</p>
                <p className="text-[12.5px] font-semibold text-[#141414] mt-0.5">Электронная / PDF</p>
              </div>
              <div className="rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] px-3 py-2">
                <p className="text-[10.5px] uppercase tracking-wider text-[#8C867E] font-semibold">Поддержка</p>
                <p className="text-[12.5px] font-semibold text-[#141414] mt-0.5 truncate">{LEGAL_OPERATOR.supportEmail}</p>
              </div>
            </div>
          </header>

          {/* Restrained Key Terms Summary */}
          <section className="space-y-3 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Ключевые условия сотрудничества
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {KEY_TERMS.map((item) => {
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

          {/* Compact 4-Step Process */}
          <section className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 sm:p-5 space-y-3 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Порядок подключения и работы
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FLOW_STEPS.map((st) => (
                <div key={st.num} className="space-y-1">
                  <span className="font-mono text-[11px] font-bold text-[#8C867E]">{st.num}</span>
                  <p className="text-[13px] font-bold text-[#141414]">{st.title}</p>
                  <p className="text-[12px] text-[#6F6A63] leading-relaxed">{st.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Quiet Table of Contents (hidden on print) */}
          <nav className="flex flex-wrap gap-1.5 pt-1 print:hidden" aria-label="Разделы договора">
            {sections.map((sec, idx) => (
              <a
                key={sec.title}
                href={`#sec-${idx}`}
                className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#ECE6DE] hover:border-[#141414]/35 text-[11.5px] font-medium text-[#5C5751] hover:text-[#141414] transition-colors"
              >
                {sec.title}
              </a>
            ))}
          </nav>

          {/* Full Legal Clauses */}
          <div className="space-y-7 pt-2 border-t border-[#E5DFD7]">
            {sections.map((sec, idx) => (
              <section
                id={`sec-${idx}`}
                key={sec.title}
                className="scroll-mt-20 space-y-2.5 break-inside-avoid"
              >
                <h2 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#141414] tracking-[-0.01em] flex items-center gap-2">
                  {idx === 0 ? (
                    <FileText className="w-4 h-4 text-[#6F6A63] shrink-0" strokeWidth={1.75} />
                  ) : idx === 2 ? (
                    <Store className="w-4 h-4 text-[#6F6A63] shrink-0" strokeWidth={1.75} />
                  ) : idx === 4 ? (
                    <ShieldCheck className="w-4 h-4 text-[#6F6A63] shrink-0" strokeWidth={1.75} />
                  ) : (
                    <Scale className="w-4 h-4 text-[#6F6A63] shrink-0" strokeWidth={1.75} />
                  )}
                  <span>{sec.title}</span>
                </h2>

                <div className="space-y-2.5 pl-0 sm:pl-6">
                  {sec.paragraphs.map((p, pIdx) => {
                    const isKeyClause =
                      p.includes('Блокировка за просрочку') ||
                      p.includes('Срок оплаты:') ||
                      p.includes('Запрещено вкладывать');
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
            ))}
          </div>

          {/* Official Signature & Acceptance Block */}
          <footer className="pt-6 border-t border-[#E5DFD7] space-y-4 break-inside-avoid">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#6F6A63]">
              Реквизиты сторон и порядок акцепта
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8C867E]">Платформа</p>
                <p className="text-[14px] font-bold text-[#141414]">{LEGAL_OPERATOR.operatorNameRu}</p>
                <p className="text-[#5C5751]">{LEGAL_OPERATOR.cityRu}</p>
                <p className="text-[#5C5751]">Сайт: {LEGAL_OPERATOR.siteUrl}</p>
                <p className="text-[#5C5751]">Поддержка: {LEGAL_OPERATOR.supportEmail}</p>
              </div>
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8C867E]">Партнёр (ИП / ТОО)</p>
                <p className="text-[14px] font-bold text-[#141414]">Электронный акцепт в /partner</p>
                <p className="text-[#5C5751] leading-relaxed">
                  Фиксируется дата, время, версия оферты и ИИН/БИН Партнёра (ст. 152, 396 ГК РК и Закон РК об ЭЦП).
                </p>
                <p className="pt-1 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#141414]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#6F6A63]" />
                  <span>Равнозначно подписанию на бумаге</span>
                </p>
              </div>
            </div>
          </footer>
        </article>
      </main>
    </div>
  );
}
