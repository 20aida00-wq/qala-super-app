'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, Store, TrendingUp, Zap } from 'lucide-react';
import { normalizeLang } from '@/lib/format';
import { getDict } from '@/lib/i18n';

export default function BecomePartnerPage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7 ');
  const [category, setCategory] = useState('Рестораны и кафе');
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadType: 'partner',
        name,
        phone,
        city: 'Абай',
        extra: category,
        comment,
      }),
    });
    if (res.ok) setSubmitted(true);
  };

  return (
    <div className="qala-container py-8 md:py-12 max-w-4xl space-y-8">
      <div className="rounded-[16px] bg-[#111111] text-[#FFFFFF] p-7 md:p-10 space-y-4">
        <span className="inline-block px-3 py-1 rounded-full bg-[#FFFFFF]/15 text-[12px] font-semibold">
          QALA Partners • {t.cityAbay} • 0% комиссии на старте
        </span>
        <h1 className="text-[26px] md:text-[36px] font-bold leading-tight">
          Подключите ваш ресторан, магазин или аптеку к QALA под 0%
        </h1>
        <p className="text-[14.5px] text-[#FFFFFF]/80 max-w-2xl leading-relaxed">
          На этапе запуска платформа полностью бесплатна — 0% комиссии с заказов. Получайте онлайн-заказы жителей города Абай с бесплатной доставкой нашими курьерами за 15–25 минут.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { icon: TrendingUp, title: '0% комиссии на старте', desc: '100% выручки с каждого заказа остаётся у вашего заведения без скрытых сборов.' },
          { icon: Zap, title: 'Запуск за 24 часа', desc: 'Бесплатная фотосъёмка меню и загрузка каталога нашей командой.' },
          { icon: Store, title: 'Удобный Кабинет', desc: 'Приём заказов со звуковым сигналом и управление стоп-листом в 1 клик.' },
        ].map((b) => {
          const Icon = b.icon;
          return (
            <div key={b.title} className="qala-card p-5 space-y-2">
              <Icon size={24} strokeWidth={1.5} className="text-[#111111]" />
              <h2 className="text-[16px] font-bold text-[#111111]">{b.title}</h2>
              <p className="text-[13px] text-[#6B7280] leading-relaxed">{b.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="qala-card p-6 md:p-8 max-w-xl">
        {submitted ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 size={42} strokeWidth={1.5} className="text-[#16A34A] mx-auto" />
            <h3 className="text-[20px] font-bold text-[#111111]">Заявка отправлена в Супер-админку QALA!</h3>
            <p className="text-[14px] text-[#6B7280]">
              Менеджер по работе с партнёрами в г. Абай свяжется с вами в течение 30 минут.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h2 className="text-[20px] font-bold text-[#111111]">Оставить заявку на подключение</h2>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Название заведения или магазина"
              className="qala-input"
            />
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Контактный телефон (+7...)"
              className="qala-input"
            />
            <select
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
        )}
      </div>
    </div>
  );
}
