'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Crown, Sparkles, Truck, Zap } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { userFetch } from '@/lib/authHeaders';
import { formatTenge, normalizeLang } from '@/lib/format';

export default function QalaPlusPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const { user, openAuthModal, refreshUser, showToast } = useQala();
  const [submitting, setSubmitting] = useState(false);

  const isPlus = Boolean(user?.qalaPlusActive);

  const handleTogglePlus = async () => {
    if (!user) {
      openAuthModal(`/${lang}/plus`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await userFetch('/api/v1/users/qala-plus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !isPlus }),
      });
      if (res.ok) {
        await refreshUser(user.phone);
        showToast(
          !isPlus
            ? lang === 'kz'
              ? 'QALA Plus белсендірілді!'
              : 'Подписка QALA Plus активирована!'
            : lang === 'kz'
            ? 'QALA Plus өшірілді'
            : 'Подписка QALA Plus отключена'
        );
      }
    } catch {
      showToast(lang === 'kz' ? 'Қосылу қатесі' : 'Ошибка подключения');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5] pb-[calc(94px+env(safe-area-inset-bottom))] md:pb-12">
      <div className="sticky top-0 z-30 pt-[max(10px,env(safe-area-inset-top))] bg-[#FAF8F5]/95 backdrop-blur-xl border-b border-[#ECE6DE]">
        <div className="qala-container h-14 flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="qala-icon-btn shrink-0"
            aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
          >
            <ArrowLeft size={18} strokeWidth={1.9} />
          </button>
          <h1 className="text-[20px] font-bold text-[#141414] tracking-[-0.02em]">QALA Plus</h1>
        </div>
      </div>

      <div className="qala-container py-6 max-w-2xl space-y-5 qala-animate-in">
        <div className="bg-[#141414] text-[#FFFFFF] rounded-[22px] p-6 space-y-4 shadow-[var(--shadow-lift)]">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF]/15 text-[12px] font-bold">
            <Crown size={14} className="text-[#F59E0B]" />
            <span>{lang === 'kz' ? 'Премиум жазылым' : 'Премиум-подписка'}</span>
          </div>
          <h2 className="text-[24px] sm:text-[28px] font-bold leading-tight">
            {lang === 'kz'
              ? 'Тегін жеткізу және 5% кэшбэк'
              : 'Бесплатная доставка и 5% кешбэк'}
          </h2>
          <p className="text-[14px] text-[#FFFFFF]/80 leading-relaxed">
            {lang === 'kz'
              ? 'Абай қаласындағы мейрамханалар мен дүкендерден шексіз тегін жеткізу және әр тапсырыстан бонустар.'
              : 'Безлимитная бесплатная доставка из ресторанов и магазинов г. Абай и повышенный кешбэк на каждый заказ.'}
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[22px] font-extrabold qala-nums">{formatTenge(990)} / {lang === 'kz' ? 'ай' : 'мес'}</p>
              {user && (
                <p className="text-[12px] text-[#FFFFFF]/70 qala-nums">
                  {lang === 'kz' ? 'Сіздің бонустарыңыз:' : 'Ваш баланс бонусов:'} {formatTenge(user.bonusBalance)}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleTogglePlus}
              className={`px-5 py-3 rounded-full text-[14px] font-bold cursor-pointer transition-colors disabled:opacity-60 qala-press ${
                isPlus
                  ? 'bg-[#FFFFFF] text-[#141414] hover:bg-[#F3EFEA]'
                  : 'bg-[#EAB308] hover:bg-[#CA8A04] text-[#FFFFFF]'
              }`}
            >
              {isPlus
                ? lang === 'kz'
                  ? 'Белсенді ✓'
                  : 'Подписка активна ✓'
                : lang === 'kz'
                ? 'QALA Plus қосу'
                : 'Подключить QALA Plus'}
            </button>
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-5 shadow-[var(--shadow-soft)] space-y-4">
          <h3 className="text-[16px] font-bold text-[#141414]">
            {lang === 'kz' ? 'Жазылым артықшылықтары' : 'Что входит в подписку'}
          </h3>
          <div className="space-y-3.5">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-full bg-[#F3EFEA] flex items-center justify-center shrink-0">
                <Truck size={17} className="text-[#141414]" />
              </span>
              <div>
                <p className="text-[14px] font-bold text-[#141414]">
                  {lang === 'kz' ? '0 ₸ жеткізу' : 'Доставка за 0 ₸'}
                </p>
                <p className="text-[13px] text-[#6F6A63]">
                  {lang === 'kz'
                    ? 'Ең төменгі сомаға жетуді күтпей-ақ тегін жеткізу'
                    : 'Бесплатная доставка из всех заведений без доплаты до порога'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-full bg-[#F3EFEA] flex items-center justify-center shrink-0">
                <Sparkles size={17} className="text-[#141414]" />
              </span>
              <div>
                <p className="text-[14px] font-bold text-[#141414]">
                  {lang === 'kz' ? 'Әр тапсырыстан 5% кэшбэк' : '5% бонусами с каждого заказа'}
                </p>
                <p className="text-[13px] text-[#6F6A63]">
                  {lang === 'kz'
                    ? 'Бонустармен тапсырыс сомасының 100%-ына дейін төлеуге болады'
                    : 'Списывайте накопленные бонусы при оформлении следующего заказа'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-full bg-[#F3EFEA] flex items-center justify-center shrink-0">
                <Zap size={17} className="text-[#141414]" />
              </span>
              <div>
                <p className="text-[14px] font-bold text-[#141414]">
                  {lang === 'kz' ? 'Басымдықты қолдау' : 'Приоритетная поддержка 24/7'}
                </p>
                <p className="text-[13px] text-[#6F6A63]">
                  {lang === 'kz'
                    ? 'Кез келген сұрақ бойынша жедел көмек'
                    : 'Быстрое решение любых вопросов по заказу в WhatsApp'}
                </p>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-[#F3EFEA]">
            <Link
              href={`/${lang}`}
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#141414] hover:underline"
            >
              <CheckCircle2 size={15} />
              <span>{lang === 'kz' ? 'Каталогқа өту' : 'Перейти к выбору заведений'}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
