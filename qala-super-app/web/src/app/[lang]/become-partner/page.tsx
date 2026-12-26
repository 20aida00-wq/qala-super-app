'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bike,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Percent,
  QrCode,
  ShieldCheck,
  Store,
  TrendingUp,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { formatKzPhoneInput, normalizeLang } from '@/lib/format';

export default function BecomePartnerPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);

  const [role, setRole] = useState<'partner' | 'courier'>('partner');

  // Partner form state
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('+7 ');
  const [category, setCategory] = useState('Рестораны и кафе');
  const [comment, setComment] = useState('');
  const [partnerSubmitted, setPartnerSubmitted] = useState(false);

  // Courier form state
  const [courierName, setCourierName] = useState('');
  const [courierPhone, setCourierPhone] = useState('+7 ');
  const [transport, setTransport] = useState('Электровелосипед / Мопед');
  const [courierSubmitted, setCourierSubmitted] = useState(false);

  // Secret 5-tap trigger for Super Admin link
  const [secretTaps, setSecretTaps] = useState(0);
  const showSuperAdmin = secretTaps >= 5;

  const handlePartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadType: 'partner',
        name: partnerName,
        phone: partnerPhone,
        city: 'Абай',
        extra: category,
        comment,
      }),
    });
    if (res.ok) setPartnerSubmitted(true);
  };

  const handleCourierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadType: 'courier',
        name: courierName,
        phone: courierPhone,
        city: 'Абай',
        extra: transport,
      }),
    });
    if (res.ok) setCourierSubmitted(true);
  };

  const partnerBenefits = [
    {
      icon: Percent,
      title: '0% комиссии на старте',
      desc: 'Специальный тариф запуска — вся выручка от заказов остаётся у вашего заведения.',
    },
    {
      icon: Truck,
      title: 'Бесплатная доставка 0 ₸',
      desc: 'Мы берём доставку по г. Абай на себя, чтобы клиенты заказывали чаще без скидок за ваш счёт.',
    },
    {
      icon: TrendingUp,
      title: '+35% к заказам и CRM',
      desc: 'Умная CRM-аналитика, RFM-база клиентов, графики продаж и готовые QR-плакаты на кассу.',
    },
    {
      icon: Zap,
      title: 'Запуск за 24 часа',
      desc: 'Бесплатно загрузим меню, добавим фото блюд и подключим планшет-кабинет партнёра.',
    },
  ];

  const courierBenefits = [
    {
      icon: Wallet,
      title: 'До 18 000 ₸ в день',
      desc: 'Прозрачная оплата за каждый доставленный заказ плюс 100% всех чаевых от клиентов.',
    },
    {
      icon: QrCode,
      title: 'Ежедневные выплаты на Kaspi',
      desc: 'Быстрый вывод заработанных средств на карту Kaspi Gold каждый день без задержек.',
    },
    {
      icon: Calendar,
      title: 'Свободный график',
      desc: 'Выходите на смены от 2 часов в удобное время — совмещайте с учёбой или основной работой.',
    },
    {
      icon: Bike,
      title: 'Компактный город Абай',
      desc: 'Короткие маршруты рядом с домом, фирменная термосумка QALA и навигация в приложении.',
    },
  ];

  return (
    <div className="min-h-dvh bg-[#FAF8F5] flex flex-col">
      {/* Minimal Header: Back chevron on left, QALA Logo strictly centered, no address or bell */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
        <div className="qala-container h-[60px] grid grid-cols-[40px_1fr_40px] items-center">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Назад"
            className="w-10 h-10 flex items-center justify-start text-[#141414] cursor-pointer"
          >
            <ChevronLeft size={24} strokeWidth={1.8} />
          </button>
          <div className="flex justify-center">
            <Link href={`/${lang}`} aria-label="QALA">
              <QalaLogo size="sm" />
            </Link>
          </div>
          <div className="w-10" />
        </div>
      </header>

      <main className="qala-container py-6 md:py-10 max-w-3xl flex-1 space-y-7">
        {/* Step 1: Role Switcher (Partner vs Courier) */}
        <section className="space-y-3">
          <div className="text-center space-y-1">
            <h1 className="text-[22px] md:text-[28px] font-extrabold tracking-tight text-[#141414]">
              Сотрудничество с QALA
            </h1>
            <p className="text-[13.5px] text-[#6F6A63]">
              Выберите направление, чтобы посмотреть условия и оставить заявку
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setRole('partner')}
              className={`p-4 md:p-5 rounded-[18px] border-2 text-left transition-all cursor-pointer space-y-2 ${
                role === 'partner'
                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414] shadow-md'
                  : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7] hover:border-[#141414]'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-[12px] flex items-center justify-center ${
                  role === 'partner' ? 'bg-[#FFFFFF]/15 text-[#FFFFFF]' : 'bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <Store size={20} strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-[15px] md:text-[16px] font-extrabold leading-snug">
                  Стать партнёром
                </p>
                <p
                  className={`text-[12px] mt-0.5 ${
                    role === 'partner' ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'
                  }`}
                >
                  У меня есть заведение или магазин
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setRole('courier')}
              className={`p-4 md:p-5 rounded-[18px] border-2 text-left transition-all cursor-pointer space-y-2 ${
                role === 'courier'
                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414] shadow-md'
                  : 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7] hover:border-[#141414]'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-[12px] flex items-center justify-center ${
                  role === 'courier' ? 'bg-[#FFFFFF]/15 text-[#FFFFFF]' : 'bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <Bike size={20} strokeWidth={1.75} />
              </div>
              <div>
                <p className="text-[15px] md:text-[16px] font-extrabold leading-snug">
                  Стать курьером
                </p>
                <p
                  className={`text-[12px] mt-0.5 ${
                    role === 'courier' ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'
                  }`}
                >
                  Хочу доставлять заказы и зарабатывать
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Step 2: Benefits for Selected Role */}
        <section className="space-y-3">
          <h2 className="text-[17px] font-bold text-[#141414]">
            {role === 'partner' ? 'Преимущества для партнёров' : 'Преимущества для курьеров'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(role === 'partner' ? partnerBenefits : courierBenefits).map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.title} className="qala-card p-4.5 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-[12px] bg-[#FAF8F5] border border-[#E5DFD7] flex items-center justify-center shrink-0 text-[#141414]">
                    <Icon size={19} strokeWidth={1.7} />
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-[14.5px] font-bold text-[#141414]">{b.title}</h3>
                    <p className="text-[12.5px] text-[#6F6A63] leading-relaxed">{b.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Step 3: Application Form for Selected Role */}
        <section className="qala-card p-5 md:p-7">
          {role === 'partner' ? (
            partnerSubmitted ? (
              <div className="py-5 text-center space-y-2.5">
                <CheckCircle2 size={40} strokeWidth={1.5} className="text-[#16A34A] mx-auto" />
                <h3 className="text-[19px] font-bold text-[#141414]">Заявка партнёра отправлена!</h3>
                <p className="text-[13.5px] text-[#6F6A63]">
                  Менеджер по работе с партнёрами в г. Абай свяжется с вами в течение 30 минут.
                </p>
              </div>
            ) : (
              <form onSubmit={handlePartnerSubmit} className="space-y-3.5">
                <h2 className="text-[18px] font-bold text-[#141414]">Оставить заявку на подключение</h2>
                <input
                  required
                  type="text"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Название заведения"
                  className="qala-input"
                />
                <input
                  required
                  type="tel"
                  inputMode="tel"
                  maxLength={18}
                  value={partnerPhone}
                  onChange={(e) => setPartnerPhone(formatKzPhoneInput(e.target.value))}
                  placeholder="+7 (701) 000-00-00"
                  className="qala-input"
                />
                <select
                  aria-label="Категория бизнеса"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="qala-input"
                >
                  <option>Рестораны и кафе</option>
                  <option>Продукты / Магазин у дома</option>
                  <option>Кофе и пекарня</option>
                  <option>Цветы и подарки</option>
                  <option>Аптека</option>
                  <option>Зоотовары / Маркет / Косметика</option>
                </select>
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Адрес точки и комментарий (необязательно)"
                  className="qala-input resize-none"
                />
                <button type="submit" className="qala-btn-primary w-full py-3.5 text-[15px]">
                  Отправить заявку
                </button>
              </form>
            )
          ) : courierSubmitted ? (
            <div className="py-5 text-center space-y-2.5">
              <CheckCircle2 size={40} strokeWidth={1.5} className="text-[#16A34A] mx-auto" />
              <h3 className="text-[19px] font-bold text-[#141414]">Анкета курьера принята!</h3>
              <p className="text-[13.5px] text-[#6F6A63]">
                Координатор курьерской службы QALA свяжется с вами в WhatsApp для активации аккаунта.
              </p>
            </div>
          ) : (
            <form onSubmit={handleCourierSubmit} className="space-y-3.5">
              <h2 className="text-[18px] font-bold text-[#141414]">Анкета курьера</h2>
              <input
                required
                type="text"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="ФИО полностью"
                className="qala-input"
              />
              <input
                required
                type="tel"
                inputMode="tel"
                maxLength={18}
                value={courierPhone}
                onChange={(e) => setCourierPhone(formatKzPhoneInput(e.target.value))}
                placeholder="+7 (701) 000-00-00"
                className="qala-input"
              />
              <select
                value={transport}
                onChange={(e) => setTransport(e.target.value)}
                className="qala-input"
              >
                <option>Электровелосипед / Мопед</option>
                <option>Личный автомобиль</option>
                <option>Пеший курьер</option>
              </select>
              <button type="submit" className="qala-btn-primary w-full py-3.5 text-[15px]">
                Откликнуться
              </button>
            </form>
          )}
        </section>

        {/* Step 4: Quick Login Links to Partner Cabinet & Courier Module */}
        <section className="space-y-3 pt-1">
          <h2 className="text-[16px] font-bold text-[#141414]">
            Уже работаете с QALA? Войти в кабинет
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              href="/partner"
              className="qala-card p-4 flex items-center justify-between gap-3 hover:border-[#141414] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                  <Store size={18} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold text-[#141414]">Кабинет партнёра</p>
                  <p className="text-[12px] text-[#6F6A63] truncate">Заказы, CRM, меню и QR</p>
                </div>
              </div>
              <ArrowRight size={17} className="text-[#6F6A63] shrink-0" />
            </Link>

            <Link
              href="/courier"
              className="qala-card p-4 flex items-center justify-between gap-3 hover:border-[#141414] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                  <Bike size={18} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold text-[#141414]">Модуль курьера</p>
                  <p className="text-[12px] text-[#6F6A63] truncate">Доставки, маршруты и баланс</p>
                </div>
              </div>
              <ArrowRight size={17} className="text-[#6F6A63] shrink-0" />
            </Link>
          </div>

          {/* Discreet Super-Admin entrance revealed only after 5 taps on the footer line */}
          {showSuperAdmin && (
            <Link
              href="/admin"
              className="qala-card p-4 flex items-center justify-between gap-3 border-[#141414] bg-[#141414] text-[#FFFFFF]"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#FFFFFF]/15 flex items-center justify-center shrink-0">
                  <ShieldCheck size={18} strokeWidth={1.75} />
                </div>
                <div>
                  <p className="text-[14.5px] font-bold">Супер-админка QALA</p>
                  <p className="text-[12px] text-[#FFFFFF]/75">Города, тарифы, промокоды и заявки</p>
                </div>
              </div>
              <ArrowRight size={17} className="text-[#FFFFFF] shrink-0" />
            </Link>
          )}
        </section>

        {/* Discreet footer caption (5 taps unlocks Super-Admin link) */}
        <div className="pt-2 pb-6 text-center">
          <button
            type="button"
            onClick={() => setSecretTaps((c) => c + 1)}
            className="text-[11.5px] text-[#9C968E] select-none cursor-default"
          >
            QALA • г. Абай • Партнёрская программа
          </button>
        </div>
      </main>
    </div>
  );
}
