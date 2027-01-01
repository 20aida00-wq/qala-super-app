'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Lock, Smartphone } from 'lucide-react';
import { QalaLogo } from './QalaLogo';
import { formatKzPhoneInput } from '@/lib/format';

type StaffRole = 'admin' | 'partner' | 'cashier' | 'courier';

const ROLE_CONFIG: Record<
  StaffRole,
  { title: string; subtitle: string }
> = {
  admin: {
    title: 'Супер-админка QALA',
    subtitle: 'Управление заведениями, биллингом, тарифами и аналитикой',
  },
  partner: {
    title: 'Кабинет партнёра QALA',
    subtitle: 'Заказы, CRM-продажи, стоп-лист и расчёты с QALA',
  },
  cashier: {
    title: 'Экран кассира QALA',
    subtitle: 'Только приём заказов и быстрый стоп-лист заведения',
  },
  courier: {
    title: 'Модуль курьера QALA',
    subtitle: 'Активные доставки, маршруты и баланс смен',
  },
};

export function StaffAccessGate({
  role,
  children,
}: {
  role: StaffRole;
  children: React.ReactNode;
}) {
  const cfg = ROLE_CONFIG[role];
  const storageKey = `qala_staff_auth_${role}`;

  const [unlocked, setUnlocked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  // Owner SMS PIN recovery flow (available on partner login)
  const [resetMode, setResetMode] = useState<'none' | 'phone' | 'confirm'>('none');
  const [resetPhone, setResetPhone] = useState('+7 ');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPin, setResetNewPin] = useState('');
  const [resetInfo, setResetInfo] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const hasAuth = sessionStorage.getItem(storageKey) === '1';
        const hasToken = Boolean(sessionStorage.getItem(`qala_staff_token_${role}`));
        if (hasAuth && hasToken) {
          setUnlocked(true);
        }
      } catch {
        // ignore
      } finally {
        setChecked(true);
      }
    });
  }, [storageKey, role]);

  if (!checked) {
    return <div className="min-h-dvh bg-[#FAF8F5]" />;
  }

  if (unlocked) {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const storeSlug =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('store') || undefined
          : undefined;
      const res = await fetch('/api/v1/staff/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, pin: pin.trim(), ...(storeSlug ? { storeSlug } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setError(data.error || 'Неверный код доступа');
        return;
      }
      sessionStorage.setItem(`qala_staff_token_${role}`, String(data.token));
      sessionStorage.setItem(storageKey, '1');
      if (data.storeSlug) {
        sessionStorage.setItem(`qala_staff_store_${role}`, String(data.storeSlug));
      } else {
        sessionStorage.removeItem(`qala_staff_store_${role}`);
      }
      setError('');
      setUnlocked(true);
    } catch {
      setError('Ошибка проверки доступа');
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetInfo('');
    setResetBusy(true);
    try {
      const res = await fetch('/api/v1/staff/reset-pin/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: resetPhone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось отправить код');
        return;
      }
      const storesLabel = Array.isArray(data.storeNames) && data.storeNames.length > 0
        ? ` (${data.storeNames.join(', ')})`
        : '';
      setResetInfo(
        data.sandboxCode
          ? `Код отправлен${storesLabel}. Тестовый код: ${data.sandboxCode}`
          : `SMS-код отправлен на ваш номер${storesLabel}`
      );
      setResetMode('confirm');
    } catch {
      setError('Ошибка сети при отправке SMS');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetBusy(true);
    try {
      const res = await fetch('/api/v1/staff/reset-pin/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: resetPhone,
          code: resetCode.trim(),
          newPin: resetNewPin.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Не удалось сбросить PIN-код');
        return;
      }
      setPin(resetNewPin.trim());
      setResetMode('none');
      setResetCode('');
      setResetNewPin('');
      setResetInfo('Новый PIN-код сохранён — нажмите «Войти в панель».');
    } catch {
      setError('Ошибка сети при сохранении PIN');
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between">
          <QalaLogo size="sm" />
          <Link
            href="/ru"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#6F6A63] hover:text-[#141414]"
          >
            <ArrowLeft size={14} />
            <span>На витрину</span>
          </Link>
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[11px] font-semibold text-[#141414] mb-1">
            {resetMode === 'none' ? <Lock size={12} strokeWidth={2} /> : <KeyRound size={12} strokeWidth={2} />}
            <span>{resetMode === 'none' ? 'Служебный вход' : 'Восстановление доступа владельца'}</span>
          </div>
          <h1 className="text-[20px] font-bold text-[#141414]">{cfg.title}</h1>
          <p className="text-[13px] text-[#6F6A63] leading-snug">
            {resetMode === 'none'
              ? cfg.subtitle
              : 'Восстановить PIN может только владелец по номеру телефона, указанному администратором QALA.'}
          </p>
        </div>

        {resetInfo && (
          <div className="p-3 rounded-[14px] bg-[#ECFDF5] border border-[#A7F3D0] text-[12.5px] font-medium text-[#065F46]">
            {resetInfo}
          </div>
        )}

        {resetMode === 'none' && (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1.5">
                Код доступа (PIN / пароль)
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Введите код доступа..."
                className="qala-input"
                autoFocus
              />
              {error && <p className="text-[12px] text-[#DC2626] mt-1.5 font-medium">{error}</p>}
            </div>

            <button type="submit" className="qala-btn-primary w-full h-11 text-[14px] cursor-pointer">
              Войти в панель
            </button>

            {role === 'partner' && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setResetInfo('');
                  setResetMode('phone');
                }}
                className="w-full py-2 text-[12.5px] font-semibold text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer"
              >
                Забыли PIN-код? Восстановить по номеру владельца
              </button>
            )}
          </form>
        )}

        {resetMode === 'phone' && (
          <form onSubmit={handleRequestReset} className="space-y-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1.5">
                Номер телефона владельца
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={resetPhone}
                onChange={(e) => {
                  setResetPhone(formatKzPhoneInput(e.target.value));
                  if (error) setError('');
                }}
                placeholder="+7 (700) 000-00-00"
                className="qala-input"
                autoFocus
              />
              {error && <p className="text-[12px] text-[#DC2626] mt-1.5 font-medium">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={resetBusy}
              className="qala-btn-primary w-full h-11 text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Smartphone size={15} />
              <span>{resetBusy ? 'Отправляем SMS...' : 'Получить SMS-код'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setResetMode('none');
              }}
              className="w-full py-1.5 text-[12.5px] font-semibold text-[#6F6A63] hover:text-[#141414] cursor-pointer"
            >
              ← Вернуться ко входу
            </button>
          </form>
        )}

        {resetMode === 'confirm' && (
          <form onSubmit={handleConfirmReset} className="space-y-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1.5">
                Код из SMS (4 цифры)
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={resetCode}
                onChange={(e) => {
                  setResetCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                  if (error) setError('');
                }}
                placeholder="0000"
                className="qala-input font-mono tracking-widest text-center text-[18px]"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1.5">
                Придумайте новый PIN-код (от 4 символов)
              </label>
              <input
                type="text"
                value={resetNewPin}
                onChange={(e) => {
                  setResetNewPin(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Например: 7492 или kafe2027"
                className="qala-input"
              />
              {error && <p className="text-[12px] text-[#DC2626] mt-1.5 font-medium">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={resetBusy || resetCode.length < 4 || resetNewPin.trim().length < 4}
              className="qala-btn-primary w-full h-11 text-[14px] cursor-pointer disabled:opacity-50"
            >
              {resetBusy ? 'Сохраняем...' : 'Сохранить новый PIN-код'}
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setResetMode('phone');
              }}
              className="w-full py-1.5 text-[12.5px] font-semibold text-[#6F6A63] hover:text-[#141414] cursor-pointer"
            >
              ← Изменить номер телефона
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
