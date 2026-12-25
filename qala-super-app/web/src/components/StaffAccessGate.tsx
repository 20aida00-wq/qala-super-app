'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { QalaLogo } from './QalaLogo';

type StaffRole = 'admin' | 'partner' | 'cashier' | 'courier';

const ROLE_CONFIG: Record<
  StaffRole,
  { title: string; subtitle: string }
> = {
  admin: {
    title: 'Супер-админка QALA',
    subtitle: 'Управление городами, тарифами, промокодами и аналитикой',
  },
  partner: {
    title: 'Кабинет партнёра QALA',
    subtitle: 'Заказы, CRM-продажи, стоп-лист и выплаты',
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
      const res = await fetch('/api/v1/staff/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, pin: pin.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setError(data.error || 'Неверный код доступа');
        return;
      }
      sessionStorage.setItem(`qala_staff_token_${role}`, String(data.token));
      sessionStorage.setItem(storageKey, '1');
      setError('');
      setUnlocked(true);
    } catch {
      setError('Ошибка проверки доступа');
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] bg-[#FFFFFF] border border-[#E5DFD7] rounded-[20px] p-6 shadow-xl space-y-5">
        <div className="flex items-center justify-between">
          <QalaLogo size="sm" />
          <Link
            href="/ru"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#6F6A63] hover:text-[#141414]"
          >
            <ArrowLeft size={14} />
            <span>На витрину</span>
          </Link>
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[11px] font-semibold text-[#141414] mb-1">
            <Lock size={12} strokeWidth={2} />
            <span>Служебный вход</span>
          </div>
          <h1 className="text-[20px] font-bold text-[#141414]">{cfg.title}</h1>
          <p className="text-[13px] text-[#6F6A63] leading-snug">{cfg.subtitle}</p>
        </div>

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

          <button type="submit" className="qala-btn-primary w-full h-11 text-[14px]">
            Войти в панель
          </button>
        </form>

        <p className="text-[11.5px] text-[#9C968E] text-center">
          Демо-код по умолчанию: <code className="text-[#141414] font-semibold">{cfg.defaultPin}</code>
        </p>
      </div>
    </div>
  );
}
