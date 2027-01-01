'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Smartphone, Sparkles, X } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { QalaLogo } from './QalaLogo';
import { formatKzPhoneInput } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

export function AuthModal({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const router = useRouter();
  const {
    isAuthModalOpen,
    closeAuthModal,
    prepareForNavigation,
    authRedirectTarget,
    setUser,
    refreshUser,
  } = useQala();

  const [phone, setPhone] = useState('+7 ');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = useState('');
  const [sandboxHint, setSandboxHint] = useState('');
  const [timer, setTimer] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const otpInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (step === 'otp' && isAuthModalOpen) {
      const focusT = setTimeout(() => otpInputRef.current?.focus(), 180);
      return () => clearTimeout(focusT);
    }
  }, [step, isAuthModalOpen]);

  useEffect(() => {
    if (!isAuthModalOpen) {
      const resetT = setTimeout(() => {
        setStep('phone');
        setOtp('');
        setError('');
        setSandboxHint('');
      }, 280);
      return () => clearTimeout(resetT);
    }
  }, [isAuthModalOpen]);

  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => setTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timer]);

  const requestSmsOtp = async () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 11) {
      setError(
        lang === 'kz'
          ? 'Толық телефон нөмірін енгізіңіз (+7 ...)'
          : 'Введите полный номер телефона (+7 ...)'
      );
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, channel: 'sms' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (lang === 'kz' ? 'Код жіберу қатесі' : 'Ошибка отправки кода'));
      } else {
        setStep('otp');
        setTimer(data.resendAfterSec || 45);
        setSandboxHint(data.sandboxMode === false ? '' : data.sandboxCode || '');
      }
    } catch {
      setError(lang === 'kz' ? 'Сервермен байланыс қатесі' : 'Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (overridePhone?: string, overrideCode?: string) => {
    setError('');
    setLoading(true);
    try {
      const targetPhone = overridePhone || phone;
      const targetCode = overrideCode || otp;
      const res = await fetch('/api/v1/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: targetPhone, code: targetCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (lang === 'kz' ? 'Қате код' : 'Неверный код'));
      } else {
        if (data.token) {
          localStorage.setItem('qala_user_token', String(data.token));
        }
        localStorage.setItem('qala_user_phone', data.user.phone);
        setUser(data.user);
        await refreshUser(data.user.phone);
        const redirect = authRedirectTarget;
        if (redirect) {
          prepareForNavigation();
        }
        closeAuthModal();
        if (redirect) {
          router.push(redirect);
        }
      }
    } catch {
      setError(lang === 'kz' ? 'Кодты тексеру қатесі' : 'Ошибка проверки кода');
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loading) void requestSmsOtp();
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length >= 4 && !loading) void verifyCode();
  };

  return (
    <AnimatedOverlay open={isAuthModalOpen} onClose={closeAuthModal} variant="modal" zIndexClass="z-[95]">
      {(visible) => (
        <div
          className={`bg-[#141414] w-full h-dvh md:h-auto md:max-w-[430px] md:max-h-[92dvh] flex flex-col overflow-hidden rounded-none md:rounded-[22px] border-0 md:border md:border-[#ECE6DE] shadow-2xl overscroll-none will-change-transform transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-full md:translate-y-4 md:scale-[0.95] opacity-0'
          }`}
        >
          {/* Dark QALA Hero Header — stretches cleanly to the very top edge on mobile */}
          <div className="relative shrink-0 bg-[#141414] px-6 pt-[max(18px,calc(env(safe-area-inset-top)+10px))] md:pt-5 pb-12 md:pb-11 min-h-[29dvh] md:min-h-0 flex flex-col justify-between overflow-hidden touch-none">
            <div className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-[#EAB308]/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-[#EAB308]/12 blur-2xl" />

            <div className="relative z-10 flex items-center justify-between mb-6 md:mb-4">
              {step === 'otp' ? (
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setError('');
                  }}
                  className="w-10 h-10 rounded-full bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer qala-press"
                  aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
                >
                  <ArrowLeft size={18} strokeWidth={2} />
                </button>
              ) : (
                <span className="w-10 h-10" aria-hidden="true" />
              )}

              <QalaLogo size="md" inverted />

              <button
                type="button"
                onClick={closeAuthModal}
                className="w-10 h-10 rounded-full bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer qala-press"
                aria-label={lang === 'kz' ? 'Жабу' : 'Закрыть'}
              >
                <X size={18} strokeWidth={2} />
              </button>
            </div>

            <div className="relative z-10 text-center space-y-1.5 pb-1">
              <p className="text-[22px] md:text-[19px] font-bold text-[#FFFFFF] tracking-[-0.02em]">
                {lang === 'kz' ? 'QALA-ға қош келдіңіз' : 'Добро пожаловать в QALA'}
              </p>
              <p className="text-[13.5px] md:text-[13px] text-[#FFFFFF]/70">
                {lang === 'kz'
                  ? 'Жылдам рәсімдеу және тапсырыстар тарихы'
                  : 'Быстрое оформление и история заказов'}
              </p>
            </div>
          </div>

          {/* Overlapping Warm Cream Sheet — fills all remaining height down to bottom edge */}
          <div className="relative z-10 -mt-7 flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#FAF8F5] rounded-t-[28px] px-6 pt-3.5 pb-[max(26px,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="w-10 h-1 rounded-full bg-[#D7D0C6] mx-auto" />

              <div className="text-center space-y-1">
                <h2 className="text-[21px] font-extrabold text-[#141414] tracking-[-0.02em]">
                  {step === 'phone'
                    ? lang === 'kz'
                      ? 'Аккаунтқа кіру'
                      : 'Вход в аккаунт'
                    : lang === 'kz'
                    ? 'SMS-кодты енгізіңіз'
                    : 'Введите SMS-код'}
                </h2>
                <p className="text-[13.5px] text-[#6F6A63]">
                  {step === 'phone'
                    ? lang === 'kz'
                      ? '4 таңбалы SMS-код алу үшін нөміріңізді енгізіңіз'
                      : 'Введите номер телефона для получения 4-значного SMS-кода'
                    : lang === 'kz'
                    ? `Код ${phone} нөміріне SMS арқылы жіберілді`
                    : `Код отправлен по SMS на номер ${phone}`}
                </p>
              </div>

              {step === 'phone' ? (
                <form onSubmit={handlePhoneSubmit} className="space-y-3.5">
                  <div className="flex items-center gap-2.5 bg-[#FFFFFF] border border-[#ECE6DE] focus-within:border-[#141414] focus-within:shadow-[0_0_0_4px_rgba(20,20,20,0.05)] rounded-[16px] px-3.5 h-[52px] transition-[border-color,box-shadow] duration-200">
                    <span className="text-[18px] leading-none select-none" aria-hidden="true">
                      🇰🇿
                    </span>
                    <input
                      id="auth-phone-input"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={18}
                      value={phone}
                      onChange={(e) => setPhone(formatKzPhoneInput(e.target.value))}
                      onFocus={() => {
                        if (!phone.startsWith('+7')) setPhone(formatKzPhoneInput(phone));
                      }}
                      placeholder="+7 (701) 000-00-00"
                      className="w-full bg-transparent text-[#141414] text-[16px] font-semibold outline-none placeholder:text-[#9C968E] qala-nums"
                    />
                  </div>

                  {error && (
                    <p className="text-[13px] text-[#DC2626] font-medium text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    id="send-sms-otp-btn"
                    disabled={loading}
                    className="w-full h-12 px-5 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] disabled:bg-[#E5DFD7] disabled:text-[#9C968E] text-[#FFFFFF] text-[15px] font-semibold flex items-center justify-center gap-2 shadow-[0_8px_20px_-8px_rgba(234,179,8,0.45)] disabled:shadow-none cursor-pointer qala-press"
                  >
                    <Smartphone size={17} strokeWidth={2} />
                    <span>{t.sendCodeSms}</span>
                  </button>

                  <div className="flex items-center gap-3 pt-1">
                    <div className="flex-1 h-px bg-[#ECE6DE]" />
                    <span className="text-[12px] text-[#6F6A63]">
                      {lang === 'kz' ? 'немесе' : 'или'}
                    </span>
                    <div className="flex-1 h-px bg-[#ECE6DE]" />
                  </div>

                  <button
                    type="button"
                    id="demo-qala-plus-signin-btn"
                    disabled={loading}
                    onClick={() => verifyCode('+77015550142', '1111')}
                    className="w-full p-3 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:bg-[#F3EFEA] flex items-center justify-between text-left cursor-pointer qala-press"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#141414] text-[#EAB308] flex items-center justify-center shrink-0">
                        <Sparkles size={15} strokeWidth={1.8} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#141414] truncate">
                          {lang === 'kz' ? 'Жылдам демо-кіру' : 'Быстрый демо-вход'}
                        </p>
                        <p className="text-[11.5px] text-[#6F6A63] qala-nums truncate">
                          +7 (701) 555-01-42
                        </p>
                      </div>
                    </div>
                    <ArrowRight size={16} strokeWidth={1.8} className="text-[#141414] shrink-0" />
                  </button>
                </form>
              ) : (
                <form onSubmit={handleOtpSubmit} className="space-y-4">
                  {sandboxHint && (
                    <div className="p-3 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] text-[13px] text-[#141414] flex items-center justify-between shadow-[var(--shadow-soft)]">
                      <span className="text-[#6F6A63]">
                        {lang === 'kz' ? 'Тест SMS-коды:' : 'Тестовый SMS-код:'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtp(sandboxHint)}
                        className="font-mono font-bold text-[15px] px-3 py-1 rounded-full bg-[#141414] text-[#FFFFFF] cursor-pointer qala-press"
                      >
                        {sandboxHint}
                      </button>
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-otp-input" className="sr-only">
                      {t.enterOtpLabel}
                    </label>
                    <input
                      ref={otpInputRef}
                      id="auth-otp-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="• • • •"
                      className="w-full bg-[#FFFFFF] border border-[#ECE6DE] focus:border-[#141414] focus:shadow-[0_0_0_4px_rgba(20,20,20,0.05)] rounded-[16px] text-center text-[24px] tracking-[0.45em] font-bold text-[#141414] py-3.5 outline-none qala-nums transition-[border-color,box-shadow] duration-200"
                    />
                  </div>

                  {error && (
                    <p className="text-[13px] text-[#DC2626] font-medium text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    id="verify-otp-btn"
                    disabled={otp.length < 4 || loading}
                    className="w-full h-12 px-5 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] disabled:bg-[#E5DFD7] disabled:text-[#9C968E] text-[#FFFFFF] text-[15px] font-semibold shadow-[0_8px_20px_-8px_rgba(234,179,8,0.45)] disabled:shadow-none cursor-pointer qala-press"
                  >
                    {t.signIn}
                  </button>

                  <div className="text-center text-[12.5px] text-[#6F6A63]">
                    {timer > 0 ? (
                      <span className="qala-nums">
                        {t.resendIn} 00:{String(timer).padStart(2, '0')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void requestSmsOtp()}
                        className="text-[#141414] font-semibold underline hover:text-[#CA8A04] cursor-pointer"
                      >
                        {lang === 'kz' ? 'SMS-кодты қайта жіберу' : 'Отправить SMS-код повторно'}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>

            {/* Bottom actions anchored cleanly to bottom edge */}
            <div className="space-y-2.5 pt-2">
              {step === 'phone' && (
                <button
                  type="button"
                  onClick={closeAuthModal}
                  className="w-full py-2 text-center text-[13.5px] font-semibold text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer"
                >
                  {lang === 'kz' ? 'Кірмей-ақ мәзірді көру' : 'Смотреть меню без входа'}
                </button>
              )}

              <p className="text-center text-[11.5px] text-[#6F6A63] leading-relaxed">
                {lang === 'kz' ? 'Жалғастыра отырып, сіз ' : 'Продолжая, вы соглашаетесь с '}
                <Link
                  href="/offer"
                  onClick={closeAuthModal}
                  className="underline text-[#141414] hover:text-[#CA8A04]"
                >
                  {lang === 'kz' ? 'оферта шарттарымен' : 'условиями оферты'}
                </Link>
                {lang === 'kz' ? ' келісесіз' : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
