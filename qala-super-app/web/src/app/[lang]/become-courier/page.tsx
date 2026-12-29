'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Bike, Calendar, CheckCircle2, Wallet } from 'lucide-react';
import { formatKzPhoneInput, normalizeLang } from '@/lib/format';
import { getDict } from '@/lib/i18n';

export default function BecomeCourierPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7 ');
  const [transport, setTransport] = useState('Электровелосипед / Мопед');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadType: 'courier',
        name,
        phone,
        city: 'Абай',
        extra: transport,
      }),
    });
    if (res.ok) setSubmitted(true);
  };

  return (
    <div className="qala-container pt-[max(12px,env(safe-area-inset-top))] pb-[calc(94px+env(safe-area-inset-bottom))] md:py-10 max-w-4xl space-y-6">
      <div className="flex items-center gap-3 h-11">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
          className="qala-icon-btn shrink-0"
        >
          <ArrowLeft size={18} strokeWidth={1.9} />
        </button>
        <span className="text-[18px] font-bold text-[#141414]">QALA Fleet</span>
      </div>

      <div className="rounded-[22px] bg-[#141414] text-[#FFFFFF] p-7 md:p-10 space-y-4 shadow-[var(--shadow-lift)]">
        <span className="inline-block px-3 py-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12px] font-bold">
          QALA Fleet • {t.cityAbay}
        </span>
        <h1 className="text-[26px] md:text-[36px] font-bold leading-tight">
          Станьте курьером QALA со свободным графиком
        </h1>
        <p className="text-[15px] text-[#FFFFFF]/80 max-w-2xl leading-relaxed">
          Доставляйте компактные заказы по городу Абай пешком, на велосипеде или авто. Удобное веб-приложение с навигацией 2GIS и выплатами на Kaspi Gold.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { icon: Wallet, title: 'До 380 000 ₸ / мес', desc: 'Прозрачная оплата за каждый доставленный заказ + 100% чаевых ваши.' },
          { icon: Calendar, title: 'Гибкие смены от 2 часов', desc: 'Совмещайте с учёбой или основной работой в удобные часы.' },
          { icon: Bike, title: 'Экипировка QALA', desc: 'Выдаём фирменную термосумку и непромокаемую ветровку в день старта.' },
        ].map((b) => {
          const Icon = b.icon;
          return (
            <div key={b.title} className="qala-card p-5 space-y-2">
              <Icon size={24} strokeWidth={1.5} className="text-[#141414]" />
              <h2 className="text-[16px] font-bold text-[#141414]">{b.title}</h2>
              <p className="text-[13px] text-[#6F6A63] leading-relaxed">{b.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="qala-card p-6 md:p-8 max-w-xl">
        {submitted ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 size={42} strokeWidth={1.5} className="text-[#16A34A] mx-auto" />
            <h3 className="text-[20px] font-bold text-[#141414]">Анкета курьера принята!</h3>
            <p className="text-[14px] text-[#6F6A63]">
              Координатор курьерской службы QALA свяжется с вами в WhatsApp для активации аккаунта.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="text-[20px] font-bold text-[#141414]">Анкета курьера</h2>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ФИО полностью"
              className="qala-input"
            />
            <input
              required
              type="tel"
              inputMode="tel"
              maxLength={18}
              value={phone}
              onChange={(e) => setPhone(formatKzPhoneInput(e.target.value))}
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
              <option>Велосипед</option>
              <option>Пеший курьер</option>
            </select>
            <button type="submit" className="qala-btn-primary w-full py-3.5 text-[15px]">
              Начать доставлять с QALA
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
