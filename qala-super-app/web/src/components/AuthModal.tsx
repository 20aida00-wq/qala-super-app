'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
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

  const localPhoneDisplay = phone.replace(/^\+7\s*/, '');

  return (
    <AnimatedOverlay open={isAuthModalOpen} onClose={closeAuthModal} variant="modal" zIndexClass="z-[95]">
      {(visible) => (
        <div
          className={`bg-[#FAF8F5] w-full h-dvh md:h-auto md:max-w-[420px] md:min-h-[520px] md:max-h-[92dvh] flex flex-col overflow-hidden rounded-none md:rounded-[24px] border-0 md:border md:border-[#ECE6DE] shadow-2xl overscroll-none will-change-transform transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-full md:translate-y-4 md:scale-[0.96] opacity-0'
          }`}
        >
          {/* Top Bar: QALA Logo (or Back arrow on OTP step) + Skip */}
          <div className="shrink-0 px-6 pt-[max(18px,calc(env(safe-area-inset-top)+10px))] md:pt-5 pb-2 flex items-center justify-between gap-3">
            {step === 'otp' ? (
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setError('');
                }}
                className="w-9 h-9 -ml-1.5 rounded-full hover:bg-[#ECE6DE]/60 text-[#141414] flex items-center justify-center transition-colors cursor-pointer qala-press"
                aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
              >
                <ArrowLeft size={20} strokeWidth={2} />
              </button>
            ) : (
              <QalaLogo size="sm" />
            )}

            {step === 'phone' ? (
              <button
                type="button"
                onClick={closeAuthModal}
                className="text-[13.5px] font-semibold text-[#6F6A63] hover:text-[#141414] transition-colors py-1.5 px-1 cursor-pointer"
              >
                {lang === 'kz' ? 'Өткізіп жіберу' : 'Пропустить'}
              </button>
            ) : (
              <span className="w-9 h-9" aria-hidden="true" />
            )}
          </div>

          {/* Main Form Area + Bottom Anchored CTA (zero empty hole) */}
          {step === 'phone' ? (
            <form
              onSubmit={handlePhoneSubmit}
              className="flex-1 min-h-0 flex flex-col justify-between overflow-y-auto overscroll-contain"
            >
              <div className="px-6 pt-6">
                <h2 className="text-[27px] font-extrabold text-[#141414] tracking-[-0.025em] leading-[1.15]">
                  {lang === 'kz' ? 'Нөмір арқылы кіру' : 'Войти по номеру'}
                </h2>
                <p className="mt-2 text-[14.5px] text-[#6F6A63] leading-[1.45]">
                  {lang === 'kz'
                    ? 'Мекенжайлар мен тапсырыстар тарихын сақтау үшін 4 таңбалы SMS-код жібереміз'
                    : 'Пришлём 4-значный код по SMS, чтобы сохранить адреса и историю заказов'}
                </p>

                <label
                  htmlFor="auth-phone-input"
                  className="block mt-7 mb-2 text-[12.5px] font-semibold text-[#6F6A63]"
                >
                  {lang === 'kz' ? 'Телефон нөмірі' : 'Номер телефона'}
                </label>

                <div className="flex items-center gap-3 bg-[#FFFFFF] border-[1.5px] border-[#E2DCD3] focus-within:border-[#141414] rounded-[16px] px-4 h-[54px] transition-colors duration-150">
                  <div className="flex items-center gap-1.5 pr-3 border-r border-[#ECE6DE] shrink-0 select-none">
                    <span className="text-[17px] leading-none" aria-hidden="true">
                      🇰🇿
                    </span>
                    <span className="text-[15.5px] font-bold text-[#141414] qala-nums">+7</span>
                  </div>
                  <input
                    id="auth-phone-input"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    maxLength={15}
                    value={localPhoneDisplay}
                    onChange={(e) => setPhone(formatKzPhoneInput(`+7 ${e.target.value}`))}
                    placeholder="(700) 000-00-00"
                    className="w-full bg-transparent text-[#141414] text-[16px] font-semibold outline-none placeholder:text-[#B4AEA5] placeholder:font-medium qala-nums"
                    autoFocus
                  />
                </div>

                {error && (
                  <p className="mt-2.5 text-[13px] text-[#DC2626] font-medium">{error}</p>
                )}
              </div>

              <div className="px-6 pt-5 pb-[max(22px,env(safe-area-inset-bottom))] space-y-3">
                <button
                  type="submit"
                  id="send-sms-otp-btn"
                  disabled={loading}
                  className="w-full h-[52px] px-5 rounded-[16px] bg-[#141414] hover:bg-[#262626] disabled:bg-[#E5DFD7] disabled:text-[#9C968E] text-[#FFFFFF] text-[15.5px] font-bold flex items-center justify-center transition-colors cursor-pointer qala-press"
                >
                  {loading
                    ? lang === 'kz'
                      ? 'Жіберілуде...'
                      : 'Отправляем...'
                    : lang === 'kz'
                    ? 'Жалғастыру'
                    : 'Продолжить'}
                </button>

                <p className="text-center text-[11.5px] text-[#8C867E] leading-relaxed">
                  {lang === 'kz' ? 'Жалғастыра отырып, сіз ' : 'Продолжая, вы соглашаетесь с '}
                  <Link
                    href="/offer"
                    onClick={closeAuthModal}
                    className="underline text-[#5C5751] hover:text-[#141414]"
                  >
                    {lang === 'kz' ? 'жария офертамен' : 'публичной офертой'}
                  </Link>
                  {lang === 'kz' ? ' және ' : ' и '}
                  <Link
                    href="/privacy"
                    onClick={closeAuthModal}
                    className="underline text-[#5C5751] hover:text-[#141414]"
                  >
                    {lang === 'kz' ? 'деректер саясатымен' : 'политикой данных'}
                  </Link>
                  {lang === 'kz' ? ' келісесіз' : ''}
                </p>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleOtpSubmit}
              className="flex-1 min-h-0 flex flex-col justify-between overflow-y-auto overscroll-contain"
            >
              <div className="px-6 pt-6">
                <h2 className="text-[27px] font-extrabold text-[#141414] tracking-[-0.025em] leading-[1.15]">
                  {lang === 'kz' ? 'SMS-кодты енгізіңіз' : 'Введите код из SMS'}
                </h2>
                <p className="mt-2 text-[14.5px] text-[#6F6A63] leading-[1.45] qala-nums">
                  {lang === 'kz'
                    ? `4 таңбалы код ${phone} нөміріне жіберілді`
                    : `Отправили 4-значный код на номер ${phone}`}
                </p>

                {sandboxHint && (
                  <div className="mt-5 p-3 rounded-[14px] bg-[#FFFFFF] border border-[#E2DCD3] text-[13px] text-[#141414] flex items-center justify-between">
                    <span className="text-[#6F6A63]">
                      {lang === 'kz' ? 'Тест SMS-коды:' : 'Тестовый SMS-код:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOtp(sandboxHint)}
                      className="font-mono font-bold text-[14px] px-3 py-1 rounded-lg bg-[#141414] text-[#FFFFFF] cursor-pointer qala-press"
                    >
                      {sandboxHint}
                    </button>
                  </div>
                )}

                <label
                  htmlFor="auth-otp-input"
                  className="block mt-6 mb-2 text-[12.5px] font-semibold text-[#6F6A63]"
                >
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
                  className="w-full h-[56px] bg-[#FFFFFF] border-[1.5px] border-[#E2DCD3] focus:border-[#141414] rounded-[16px] text-center text-[24px] tracking-[0.45em] font-bold text-[#141414] outline-none qala-nums transition-colors duration-150"
                />

                {error && (
                  <p className="mt-2.5 text-[13px] text-[#DC2626] font-medium">{error}</p>
                )}

                <div className="mt-4 text-[13px] text-[#6F6A63]">
                  {timer > 0 ? (
                    <span className="qala-nums">
                      {t.resendIn} 00:{String(timer).padStart(2, '0')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void requestSmsOtp()}
                      className="text-[#141414] font-semibold underline cursor-pointer"
                    >
                      {lang === 'kz' ? 'SMS-кодты қайта жіберу' : 'Отправить код повторно'}
                    </button>
                  )}
                </div>
              </div>

              <div className="px-6 pt-5 pb-[max(22px,env(safe-area-inset-bottom))]">
                <button
                  type="submit"
                  id="verify-otp-btn"
                  disabled={otp.length < 4 || loading}
                  className="w-full h-[52px] px-5 rounded-[16px] bg-[#141414] hover:bg-[#262626] disabled:bg-[#E5DFD7] disabled:text-[#9C968E] text-[#FFFFFF] text-[15.5px] font-bold transition-colors cursor-pointer qala-press"
                >
                  {t.signIn}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </AnimatedOverlay>
  );
}
