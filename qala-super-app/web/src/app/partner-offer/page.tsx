'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FileText,
  Gift,
  Lock,
  Printer,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
  Wallet,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { LEGAL_OPERATOR } from '@/lib/legal';
import { buildPartnerOfferSections, PARTNER_OFFER_VERSION } from '@/lib/partnerOffer';

const KEY_TERMS = [
  {
    icon: Gift,
    badge: 'Пилотный старт',
    title: '1-й месяц — 0 ₸',
    desc: 'Только для первых заведений города. Все последующие подключаются сразу на платной основе.',
    tone: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    iconBg: 'bg-[#16A34A] text-[#FFFFFF]',
  },
  {
    icon: Wallet,
    badge: 'Прямой расчёт',
    title: 'Деньги сразу у вас',
    desc: 'Клиенты платят напрямую заведению (Kaspi Pay, Kaspi QR, карта или наличные).',
    tone: 'bg-[#FAF8F5] border-[#ECE6DE] text-[#141414]',
    iconBg: 'bg-[#141414] text-[#FFFFFF]',
  },
  {
    icon: CalendarClock,
    badge: 'Дедлайн недели',
    title: 'Оплата до Вс 23:59',
    desc: 'Комиссия и подписка оплачиваются еженедельно до конца воскресенья по отчёту в кабинете.',
    tone: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    iconBg: 'bg-[#EAB308] text-[#FFFFFF]',
  },
  {
    icon: Lock,
    badge: 'Дисциплина',
    title: 'Блокировка при долге',
    desc: 'При неоплате в срок витрина заведения автоматически приостанавливается до погашения.',
    tone: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    iconBg: 'bg-[#DC2626] text-[#FFFFFF]',
  },
];

const FLOW_STEPS = [
  { num: '01', title: 'Акцепт в 1 клик', text: 'Владелец заполняет ИИН/БИН и подписывает оферту в /partner' },
  { num: '02', title: 'Заказы на кассу', text: 'Витрина запускается, оплата от клиентов идёт напрямую вам' },
  { num: '03', title: 'Сверка в воскресенье', text: 'В кабинете видна точная сумма за неделю к переводу QALA' },
  { num: '04', title: 'Рост и ТОП', text: 'Оплата в срок — работаем дальше + опция закрепления в ТОП' },
];

const SECTION_ICONS = [
  FileText,
  Scale,
  Store,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  Lock,
  CalendarClock,
];

export default function PartnerOfferPage() {
  const sections = buildPartnerOfferSections();

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141414] pb-16 print:bg-white print:pb-0">
      {/* Sticky Top Action Bar (hidden on print) */}
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/92 backdrop-blur-xl border-b border-[#ECE6DE] print:hidden">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/partner"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-bold px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] hover:bg-[#F3EFEA] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>В кабинет партнёра</span>
          </Link>

          <div className="hidden sm:flex items-center gap-2 text-[12px] text-[#6F6A63] font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
            <span>Редакция {PARTNER_OFFER_VERSION}</span>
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
        {/* Document Hero Cover Card */}
        <div className="rounded-[28px] bg-[#141414] text-[#FFFFFF] p-6 sm:p-9 shadow-[0_20px_50px_-24px_rgba(20,20,20,0.45)] relative overflow-hidden print:rounded-none print:shadow-none">
          <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-[#EAB308]/15 blur-3xl pointer-events-none print:hidden" />

          <div className="relative flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#FFFFFF]/12">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-2xl bg-[#FFFFFF] inline-flex items-center">
                <QalaLogo size="sm" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#FACC15]">
                  Официальный договор-оферта РК
                </p>
                <p className="text-[12px] text-[#FFFFFF]/65">
                  Редакция {PARTNER_OFFER_VERSION} • ст. 389, 395, 396 ГК РК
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
              Публичная оферта о подключении и сотрудничестве с платформой «QALA»
            </h1>
            <p className="text-[13.5px] sm:text-[14.5px] text-[#FFFFFF]/75 max-w-2xl leading-relaxed">
              Понятный договор для ресторанов, кафе, кофеен, цветочных и продуктовых магазинов. Все главные условия вынесены в карточки ниже — полный юридический текст расположен сразу под ними.
            </p>
          </div>
        </div>

        {/* TL;DR Visual Summary — 4 Key Terms Cards */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[14px] font-extrabold uppercase tracking-wider text-[#6F6A63]">
              Главные условия за 30 секунд
            </h2>
            <span className="text-[12px] text-[#8C867E] hidden sm:inline">
              Краткое содержание ключевых пунктов договора
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {KEY_TERMS.map((card) => {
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

        {/* Visual 4-Step Partnership Flow */}
        <section className="rounded-[24px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-4 break-inside-avoid">
          <h2 className="text-[13px] font-extrabold uppercase tracking-wider text-[#6F6A63]">
            Как устроена работа с QALA
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FLOW_STEPS.map((st) => (
              <div key={st.num} className="space-y-1.5">
                <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] font-mono text-[11px] font-extrabold text-[#141414]">
                  Шаг {st.num}
                </span>
                <p className="text-[14px] font-extrabold text-[#141414]">{st.title}</p>
                <p className="text-[12px] text-[#6F6A63] leading-relaxed">{st.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Section Navigation Chips (hidden on print) */}
        <nav className="flex flex-wrap gap-2 print:hidden" aria-label="Разделы договора">
          {sections.map((sec, idx) => (
            <a
              key={sec.title}
              href={`#sec-${idx}`}
              className="px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#141414]/40 text-[12px] font-semibold text-[#4A453F] hover:text-[#141414] transition-colors"
            >
              {sec.title}
            </a>
          ))}
        </nav>

        {/* Full Legal Clauses Card */}
        <article className="rounded-[28px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 sm:p-9 shadow-[var(--shadow-soft)] space-y-6 print:border-0 print:shadow-none print:p-0">
          {sections.map((sec, idx) => {
            const Icon = SECTION_ICONS[idx % SECTION_ICONS.length];
            const isBillingSection = sec.title.startsWith('3.') || sec.title.startsWith('7.');
            return (
              <section
                id={`sec-${idx}`}
                key={sec.title}
                className="scroll-mt-20 pt-6 first:pt-0 border-t border-[#F0EAE2] first:border-t-0 space-y-3 break-inside-avoid"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isBillingSection
                        ? 'bg-[#141414] text-[#FACC15]'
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
                  {sec.paragraphs.map((p, pIdx) => {
                    const isWarningClause =
                      p.includes('Блокировка за просрочку') ||
                      p.includes('Запрещено вкладывать') ||
                      p.includes('Срок оплаты:');
                    return (
                      <div
                        key={pIdx}
                        className={
                          isWarningClause
                            ? 'rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 text-[13px] sm:text-[13.5px] leading-relaxed text-[#78350F] flex items-start gap-2.5'
                            : 'text-[13px] sm:text-[13.5px] leading-relaxed text-[#3F3B36]'
                        }
                      >
                        {isWarningClause && (
                          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                        )}
                        <p>{p}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Official Signature / Electronic Acceptance Footer Block */}
          <section className="pt-6 border-t-2 border-[#ECE6DE] space-y-4 break-inside-avoid">
            <h2 className="text-[14px] font-extrabold uppercase tracking-wider text-[#6F6A63]">
              Реквизиты сторон и электронный акцепт
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-[20px] bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C867E]">Платформа</p>
                <p className="text-[14px] font-extrabold text-[#141414]">{LEGAL_OPERATOR.operatorNameRu}</p>
                <p className="text-[#4A453F]">{LEGAL_OPERATOR.cityRu}</p>
                <p className="text-[#4A453F]">Сайт: {LEGAL_OPERATOR.siteUrl}</p>
                <p className="text-[#4A453F]">Поддержка: {LEGAL_OPERATOR.supportEmail}</p>
              </div>

              <div className="rounded-[20px] bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12.5px]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C867E]">Партнёр (ИП / ТОО)</p>
                <p className="text-[14px] font-extrabold text-[#141414]">Электронный акцепт в /partner</p>
                <p className="text-[#4A453F]">
                  Договор считается подписанным в момент нажатия «Принимаю условия оферты» с фиксацией ИИН/БИН, даты и времени (ст. 152, 396 ГК РК).
                </p>
                <div className="pt-2 flex items-center gap-2 text-[11.5px] font-bold text-[#15803D]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Юридическая сила равнозначна бумажному договору</span>
                </div>
              </div>
            </div>
          </section>
        </article>
      </main>
    </div>
  );
}
