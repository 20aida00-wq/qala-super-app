'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, MessageCircle, Smartphone, Sparkles, ArrowRight } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { QalaLogo } from './QalaLogo';
import { formatKzPhoneInput } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

export function AuthModal({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const router = useRouter();
  const { isAuthModalOpen, closeAuthModal, prepareForNavigation, authRedirectTarget, setUser, refreshUser } = useQala();

  const [phone, setPhone] = useState('+7 ');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = useState('');
  const [sandboxHint, setSandboxHint] = useState('');
  const [timer, setTimer] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

  const requestOtp = async (channel: 'whatsapp' | 'sms') => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, channel }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Ошибка отправки кода');
      } else {
        setStep('otp');
        setTimer(data.resendAfterSec || 45);
        setSandboxHint(data.sandboxMode === false ? '' : data.sandboxCode || '');
      }
    } catch {
      setError('Ошибка соединения с сервером');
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
        setError(data.error || 'Неверный код');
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
      setError('Ошибка проверки кода');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatedOverlay open={isAuthModalOpen} onClose={closeAuthModal} variant="modal" zIndexClass="z-[95]">
      {(visible) => (
        <div
          className={`bg-[#FAF8F5] w-full md:max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-t-[28px] md:rounded-[22px] border border-[#ECE6DE] shadow-2xl p-6 pt-3 md:pt-6 pb-[max(24px,env(safe-area-inset-bottom))] space-y-5 will-change-transform transition-[transform,opacity] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-full md:translate-y-4 md:scale-[0.95] opacity-0'
          }`}
        >
        <div className="md:hidden w-10 h-1 rounded-full bg-[#D7D0C6] mx-auto" />
        <div className="flex items-center justify-between">
          <QalaLogo size="sm" />
          <button
            type="button"
            onClick={closeAuthModal}
            className="qala-icon-btn"
            aria-label="Close"
          >
            <X size={18} strokeWidth={1.9} />
          </button>
        </div>

        <div>
          <h2 className="text-[22px] font-bold text-[#141414]">{t.signInTitle}</h2>
          <p className="text-[14px] text-[#6F6A63] mt-1">{t.signInSubtitle}</p>
        </div>

        {step === 'phone' ? (
          <div className="space-y-3">
            <input
              id="auth-phone-input"
              type="tel"
              inputMode="tel"
              maxLength={18}
              value={phone}
              onChange={(e) => setPhone(formatKzPhoneInput(e.target.value))}
              onFocus={() => {
                if (!phone.startsWith('+7')) setPhone(formatKzPhoneInput(phone));
              }}
              placeholder="+7 (701) 000-00-00"
              className="qala-input !bg-[#FFFFFF] !border-[#ECE6DE] text-[16px] font-medium py-3.5"
            />

            {error && <p className="text-[13px] text-[#DC2626] font-medium">{error}</p>}

            <button
              type="button"
              id="send-whatsapp-otp-btn"
              disabled={loading}
              onClick={() => requestOtp('whatsapp')}
              className="qala-btn-primary w-full py-3.5 text-[15px]"
            >
              <MessageCircle size={18} strokeWidth={1.6} />
              <span>{t.sendCodeWhatsapp}</span>
            </button>

            <button
              type="button"
              id="send-sms-otp-btn"
              disabled={loading}
              onClick={() => requestOtp('sms')}
              className="qala-btn-secondary w-full py-3 text-[14px] !rounded-[16px]"
            >
              <Smartphone size={17} strokeWidth={1.6} />
              <span>{t.sendCodeSms}</span>
            </button>

            <div className="pt-3 border-t border-[#ECE6DE]">
              <button
                type="button"
                id="demo-qala-plus-signin-btn"
                onClick={() => verifyCode('+77015550142', '1111')}
                className="w-full p-3 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:bg-[#F3EFEA] flex items-center justify-between text-left transition-all cursor-pointer qala-press"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                    <Sparkles size={15} strokeWidth={1.6} />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-[#141414]">{t.demoQuickSignIn}</p>
                    <p className="text-[11px] text-[#6F6A63]">+7 (701) 555-01-42 • 1 850 ₸ бонусов</p>
                  </div>
                </div>
                <ArrowRight size={16} strokeWidth={1.6} className="text-[#141414]" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3 rounded-[12px] bg-[#F3EFEA] text-[13px] text-[#141414] flex items-center justify-between">
              <span>Код песочницы OTP:</span>
              <button
                type="button"
                onClick={() => setOtp(sandboxHint)}
                className="font-mono font-bold text-[15px] px-2.5 py-0.5 rounded bg-[#141414] text-[#FFFFFF] cursor-pointer"
              >
                {sandboxHint}
              </button>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#6F6A63] mb-1.5">
                {t.enterOtpLabel}
              </label>
              <input
                id="auth-otp-input"
                type="text"
                maxLength={4}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="• • • •"
                className="qala-input text-center text-[22px] tracking-[0.4em] font-bold py-3.5"
              />
            </div>

            {error && <p className="text-[13px] text-[#DC2626] font-medium">{error}</p>}

            <button
              type="button"
              id="verify-otp-btn"
              disabled={otp.length < 4 || loading}
              onClick={() => verifyCode()}
              className="qala-btn-primary w-full py-3.5 text-[15px]"
            >
              {t.signIn}
            </button>

            <div className="text-center text-[12px] text-[#6F6A63]">
              {timer > 0 ? (
                <span>
                  {t.resendIn} 00:{String(timer).padStart(2, '0')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => requestOtp('whatsapp')}
                  className="text-[#141414] font-semibold underline cursor-pointer"
                >
                  Отправить код повторно
                </button>
              )}
            </div>
          </div>
        )}
        </div>
      )}
    </AnimatedOverlay>
  );
}
