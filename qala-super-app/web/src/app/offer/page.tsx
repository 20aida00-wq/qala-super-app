'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';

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
              Редакция v1.0 от 2026 г. · Действует в отношении всех заказов, оформляемых через веб-платформу и PWA-сервис QALA
            </p>
          </div>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#141414]">
            <h2 className="text-[16px] font-extrabold">1. Общие положения и статус платформы</h2>
            <p className="text-[#3F3B36]">
              1.1. Настоящий документ является официальным предложением (публичной офертой) в соответствии со статьями 387 и 395 Гражданского кодекса Республики Казахстан (ГК РК) и содержит все существенные условия оказания информационно-технологических услуг и организации доставки товаров через платформу QALA.
            </p>
            <p className="text-[#3F3B36]">
              1.2. Платформа QALA выступает информационным агрегатором и организатором курьерской доставки на территории г. Абай (Карагандинская область, РК). Непосредственным продавцом (изготовителем) блюд, цветов, продуктов и товаров аптечного ассортимента является выбранное Заказчиком заведение-партнёр.
            </p>
            <p className="text-[#3F3B36]">
              1.3. Акцептом настоящей оферты (ст. 396 ГК РК) является установка Заказчиком отметки «Я согласен с условиями публичной оферты» и нажатие кнопки оформления заказа на странице оплаты.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#141414]">
            <h2 className="text-[16px] font-extrabold">2. Оформление, стоимость и доставка заказа</h2>
            <p className="text-[#3F3B36]">
              2.1. Заказчик обязуется указать достоверные данные для доставки: точный адрес в зоне обслуживания г. Абай, контактный номер телефона и комментарии для курьера или получателя (включая заказы категории «Цветы и подарки»).
            </p>
            <p className="text-[#3F3B36]">
              2.2. Цены на товары указываются в национальной валюте Республики Казахстан — тенге (₸). В период действия акции запуска QALA стоимость курьерской доставки по г. Абай составляет 0 ₸, о чём Заказчик информируется до момента оплаты.
            </p>
            <p className="text-[#3F3B36]">
              2.3. Ориентировочное время доставки носит информационный характер и может корректироваться в зависимости от загруженности заведения, погодных условий и дорожной обстановки.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#141414]">
            <h2 className="text-[16px] font-extrabold">3. Оплата, отмена и возврат средств</h2>
            <p className="text-[#3F3B36]">
              3.1. Оплата заказа производится в соответствии с Законом РК «О платежах и платёжных системах» доступными на платформе способами (Kaspi QR, банковская карта, Apple Pay, наличные при получении).
            </p>
            <p className="text-[#3F3B36]">
              3.2. В соответствии с Законом РК «О защите прав потребителей» Заказчик вправе отменить заказ до начала его приготовления/сборки заведением. Если товар надлежащего качества уже приготовлен по индивидуальному заказу (блюда, собранный букет), возврат средств производится только при выявлении ненадлежащего качества, некомплектности или ошибки сборки.
            </p>
            <p className="text-[#3F3B36]">
              3.3. Претензии по качеству или комплектности заказа принимаются службой поддержки QALA в течение 24 часов с момента вручения при наличии фото-подтверждения.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#141414]">
            <h2 className="text-[16px] font-extrabold">4. Персональные данные и их хранение в РК</h2>
            <p className="text-[#3F3B36]">
              4.1. Принимая настоящую оферту, Заказчик даёт согласие на сбор и обработку своих персональных данных (номер телефона, имя, адреса доставки) исключительно для исполнения заказа и обратной связи в соответствии с Законом РК от 21 мая 2013 года № 94-V «О персональных данных и их защите».
            </p>
            <p className="text-[#3F3B36]">
              4.2. Базы данных, содержащие персональные данные Заказчиков (граждан и резидентов РК), размещаются и хранятся на серверах, расположенных на территории Республики Казахстан.
            </p>
            <p className="text-[#3F3B36]">
              4.3. Платформа QALA не передаёт номера телефонов и персональную базу Заказчиков заведениям-партнёрам; для связи с клиентом в процессе доставки используется защищённый канал платформы и курьерская служба.
            </p>
          </section>

          <section className="space-y-2 text-[14px] leading-relaxed text-[#141414] pt-2 border-t border-[#ECE6DE]">
            <h2 className="text-[15px] font-extrabold">5. Заключительные положения</h2>
            <p className="text-[#3F3B36]">
              5.1. Все споры и разногласия разрешаются путём переговоров через службу поддержки QALA, а при недостижении согласия — в соответствии с действующим законодательством Республики Казахстан по месту нахождения оператора платформы (г. Абай, РК).
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
