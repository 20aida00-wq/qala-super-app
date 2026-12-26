'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Bike,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  Navigation,
  Package,
  PackageCheck,
  Phone,
  Star,
  User,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { staffFetch } from '@/lib/authHeaders';
import { formatTenge } from '@/lib/format';
import type { Order } from '@/lib/types';

function playCourierChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.48);
  } catch {
    // ignore autoplay restriction before interaction
  }
}

interface CourierSummary {
  courierProfile: {
    id: string;
    name: string;
    phone: string;
    transport: string;
    rating: number;
    city: string;
  };
  available: Order[];
  active: Order[];
  completed: Order[];
  earningsTotal: number;
  completedCount: number;
}

function CourierModulePageInner() {
  const [summary, setSummary] = useState<CourierSummary | null>(null);
  const [storesList, setStoresList] = useState<Array<{ slug: string; nameRu: string }>>([]);
  const [storeSlug, setStoreSlug] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('store') || 'dodo-pizza';
    }
    return 'dodo-pizza';
  });
  const [lockedByUrl] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return Boolean(new URLSearchParams(window.location.search).get('store'));
    }
    return false;
  });
  const [gpsSentToast, setGpsSentToast] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [onShift, setOnShift] = useState(true);
  const [tab, setTab] = useState<'orders' | 'income' | 'profile'>('orders');
  const [sosOrderId, setSosOrderId] = useState<string | null>(null);
  const [sosSentId, setSosSentId] = useState<string | null>(null);
  const [proofUploadingId, setProofUploadingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const prevAvailableIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list)) {
          setStoresList(list.map((s) => ({ slug: String(s.slug), nameRu: String(s.nameRu) })));
        }
      })
      .catch(() => {});
  }, []);

  const loadSummary = useCallback(async () => {
    const res = await staffFetch('courier', `/api/v1/courier/summary?storeSlug=${encodeURIComponent(storeSlug)}`);
    if (res.ok) {
      const data: CourierSummary = await res.json();
      setSummary(data);
      const nextIds = new Set((data.available || []).map((o) => o.id));
      if (prevAvailableIdsRef.current !== null && soundEnabled && onShift) {
        for (const id of nextIds) {
          if (!prevAvailableIdsRef.current.has(id)) {
            playCourierChime();
            break;
          }
        }
      }
      prevAvailableIdsRef.current = nextIds;
    }
  }, [soundEnabled, onShift, storeSlug]);

  useEffect(() => {
    queueMicrotask(() => void loadSummary());
    const interval = setInterval(() => {
      void loadSummary();
    }, 3000);
    const clock = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => {
      clearInterval(interval);
      clearInterval(clock);
    };
  }, [loadSummary]);

  const acceptOrder = async (orderId: string) => {
    await staffFetch('courier', `/api/v1/courier/orders/${encodeURIComponent(orderId)}/accept`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courierId: summary?.courierProfile.id || 'cour-1',
        courierName: summary?.courierProfile.name,
        courierPhone: summary?.courierProfile.phone,
        courierTransport: summary?.courierProfile.transport,
      }),
    });
    await loadSummary();
  };

  const changeStatus = async (orderId: string, status: string) => {
    await staffFetch('courier', `/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        courierName: summary?.courierProfile.name,
        courierPhone: summary?.courierProfile.phone,
        courierTransport: summary?.courierProfile.transport,
      }),
    });
    await loadSummary();
  };

  const uploadProofPhoto = (orderId: string, file: File) => {
    setProofUploadingId(orderId);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result !== 'string') return;
        await staffFetch('courier', `/api/v1/orders/${encodeURIComponent(orderId)}/proof-photo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ proofPhoto: reader.result }),
        });
        await loadSummary();
      } finally {
        setProofUploadingId(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const sendSos = async (ord: Order, reason: string) => {
    await staffFetch('courier', '/api/v1/courier/sos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderNumber: ord.orderNumber,
        reason,
        courierName: summary?.courierProfile.name,
        courierPhone: summary?.courierProfile.phone,
      }),
    });
    setSosOrderId(null);
    setSosSentId(ord.id);
    setTimeout(() => setSosSentId(null), 3500);
  };

  const pushGpsStep = async (ord: Order) => {
    const curLat = ord.courierLat ?? ord.storeLat;
    const curLng = ord.courierLng ?? ord.storeLng;
    const nextLat = Number((curLat + (ord.clientLat - curLat) * 0.35).toFixed(6));
    const nextLng = Number((curLng + (ord.clientLng - curLng) * 0.35).toFixed(6));

    await staffFetch('courier', `/api/v1/orders/${encodeURIComponent(ord.id)}/location`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lat: nextLat,
        lng: nextLng,
        etaMinutes: Math.max(2, ord.etaMinutes - 3),
      }),
    });
    setGpsSentToast(true);
    setTimeout(() => setGpsSentToast(false), 2000);
    await loadSummary();
  };

  const availableCount = summary?.available.length || 0;
  const activeCount = summary?.active.length || 0;

  return (
    <div className="min-h-dvh bg-[#FAF8F5] overflow-x-hidden pb-24 md:pb-8">
      {/* Top Bar matching Partner & Super Admin HQ */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
        <div className="qala-container h-[60px] flex items-center justify-between gap-2">
          <QalaLogo size="sm" subtitle="Модуль курьера" />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setOnShift((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer whitespace-nowrap transition-colors ${
                onShift
                  ? 'bg-[#16A34A]/15 text-[#15803D]'
                  : 'bg-[#DC2626]/12 text-[#DC2626]'
              }`}
            >
              {onShift ? '● На смене' : '● Офлайн'}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playCourierChime();
              }}
              className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center border cursor-pointer ${
                soundEnabled
                  ? 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#E5DFD7]'
              }`}
              title={soundEnabled ? 'Звук уведомлений включён' : 'Звук уведомлений выключен'}
            >
              {soundEnabled ? <Bell size={15} strokeWidth={1.8} /> : <VolumeX size={15} strokeWidth={1.8} />}
              {availableCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {availableCount}
                </span>
              )}
            </button>

            <Link
              href="/ru"
              className="px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] text-[12px] font-bold text-[#141414] inline-flex items-center gap-1 hover:bg-[#F3EFEA] whitespace-nowrap"
            >
              <span>На витрину</span>
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="qala-container max-w-3xl mx-auto py-4 sm:py-6 space-y-4 sm:space-y-5">
        {/* Store-Bound Courier Bar (all couriers belong to stores) */}
        <div className="rounded-[16px] bg-[#FFFFFF] border border-[#E5DFD7] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[12.5px]">
            <span className="text-[#6F6A63]">Заведение: </span>
            <strong className="text-[#141414]">
              {storesList.find((s) => s.slug === storeSlug)?.nameRu || storeSlug}
            </strong>
          </div>
          {lockedByUrl ? (
            <span className="px-2.5 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold">
              Только заказы этой точки
            </span>
          ) : (
            <select
              value={storeSlug}
              onChange={(e) => {
                prevAvailableIdsRef.current = null;
                setStoreSlug(e.target.value);
              }}
              className="qala-input !py-1.5 !px-3 text-[12.5px] font-bold max-w-[220px]"
            >
              {storesList.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.nameRu}
                </option>
              ))}
            </select>
          )}
        </div>
        {availableCount > 0 && onShift && (
          <div className="rounded-[16px] bg-[#141414] text-[#FFFFFF] px-4 py-3 flex items-center justify-between gap-3 border-2 border-[#F59E0B] animate-pulse">
            <div className="flex items-center gap-2.5">
              <BellRing size={18} className="text-[#F59E0B] shrink-0" />
              <span className="text-[13.5px] font-bold">
                Новые заказы рядом ({availableCount})! Можно забирать
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="px-3.5 py-1.5 rounded-full bg-[#F59E0B] text-[#141414] text-[12px] font-bold shrink-0 cursor-pointer"
            >
              Смотреть
            </button>
          </div>
        )}

        {/* 2x2 KPI Grid matching Partner & Admin HQ */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* Dark Featured Earnings Card */}
          <div className="rounded-[18px] bg-[#141414] text-[#FFFFFF] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px]">
            <span className="text-[11.5px] text-[#FFFFFF]/70 font-medium">Заработок за смену</span>
            <div className="flex items-end justify-between gap-2 mt-1.5">
              <div>
                <p className="text-[20px] sm:text-[22px] font-extrabold leading-tight">
                  {formatTenge(summary?.earningsTotal || 0)}
                </p>
                <p className="text-[11px] font-semibold text-[#22C55E] mt-1">
                  {summary?.completedCount || 0} доставок
                </p>
              </div>
              <svg viewBox="0 0 64 28" className="w-12 h-6 shrink-0 text-[#22C55E]" fill="none">
                <path
                  d="M2 24 C12 24, 16 14, 24 16 C32 18, 36 8, 44 10 C50 12, 56 4, 62 3"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          <div className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px]">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-[#6F6A63] font-medium">Доставки</span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
            </div>
            <div className="mt-1.5">
              <p className="text-[19px] sm:text-[21px] font-extrabold text-[#141414] leading-tight">
                {activeCount} в пути
              </p>
              <p className="text-[11px] text-[#6F6A63] mt-1">{availableCount} доступных рядом</p>
            </div>
          </div>

          <div className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px]">
            <span className="text-[11.5px] text-[#6F6A63] font-medium">Рейтинг курьера</span>
            <div className="mt-1.5">
              <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] leading-tight inline-flex items-center gap-1">
                <span>{summary?.courierProfile.rating?.toFixed(2) || '4.96'}</span>
                <Star size={16} className="fill-[#F59E0B] text-[#F59E0B]" />
              </p>
              <p className="text-[11px] text-[#6F6A63] mt-1">{summary?.courierProfile.city || 'г. Абай'}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOnShift((v) => !v)}
            className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px] text-left cursor-pointer hover:border-[#141414] transition-colors"
          >
            <span className="text-[11.5px] text-[#6F6A63] font-medium">Режим работы</span>
            <div className="mt-1.5">
              <p className={`text-[18px] sm:text-[20px] font-extrabold leading-tight ${onShift ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                {onShift ? 'На линии' : 'Пауза'}
              </p>
              <p className="text-[11px] text-[#6F6A63] mt-1">Нажмите, чтобы переключить</p>
            </div>
          </button>
        </div>

        {/* Desktop Tabs */}
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`qala-chip px-4 py-2 text-[13px] ${tab === 'orders' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <Package size={14} />
            <span>Заказы ({activeCount + availableCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('income')}
            className={`qala-chip px-4 py-2 text-[13px] ${tab === 'income' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <Wallet size={14} />
            <span>Доход за смену</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`qala-chip px-4 py-2 text-[13px] ${tab === 'profile' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <User size={14} />
            <span>Профиль</span>
          </button>
        </div>

        {gpsSentToast && (
          <div className="p-3 rounded-[14px] bg-[#16A34A]/15 text-[#15803D] text-[13px] font-bold text-center">
            Координаты GPS отправлены на карту клиента ✓
          </div>
        )}

        {/* TAB: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-5">
            {/* Active Deliveries */}
            <section className="space-y-3">
              <h2 className="text-[15.5px] font-extrabold text-[#141414]">
                Активные доставки ({activeCount})
              </h2>
              {summary?.active.map((ord) => {
                const isPickedUp = ord.status === 'on_the_way' || ord.status === 'at_door';
                const twoGisStoreUrl = `https://2gis.kz/karaganda/search/${encodeURIComponent(
                  `Абай, ${ord.storeNameRu}`
                )}`;
                const twoGisClientUrl = `https://2gis.kz/karaganda/search/${encodeURIComponent(
                  `Абай, ${ord.address.street}`
                )}`;
                const elapsedMin = Math.max(0, Math.floor((nowMs - new Date(ord.createdAt).getTime()) / 60000));
                const minsLeft = Math.max(1, (ord.etaMinutes || 25) - elapsedMin);

                return (
                  <div key={ord.id} className="rounded-[20px] bg-[#FFFFFF] border-2 border-[#141414] p-4 space-y-3.5 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[16px] font-extrabold text-[#141414]">
                          {ord.orderNumber} • {ord.storeNameRu}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E5DFD7] text-[11.5px] font-bold text-[#141414]">
                            <Clock size={12} />
                            ~{minsLeft} мин
                          </span>
                          <span className="text-[12px] text-[#6F6A63]">
                            {ord.items.length} поз. • {formatTenge(ord.total)}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11.5px] font-bold shrink-0 ${
                          isPickedUp
                            ? 'bg-[#141414] text-[#FFFFFF]'
                            : 'bg-[#F59E0B]/15 text-[#B45309] border border-[#FDE68A]'
                        }`}
                      >
                        {ord.status === 'at_door'
                          ? 'У двери'
                          : isPickedUp
                          ? 'Везу клиенту • 2/2'
                          : 'Еду в заведение • 1/2'}
                      </span>
                    </div>

                    {/* Clear Payment Badge */}
                    {ord.paymentMethod === 'cash' ? (
                      <div className="px-3.5 py-2.5 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px] font-extrabold flex items-center justify-between">
                        <span>💵 Взять наличными у клиента:</span>
                        <span>{formatTenge(ord.total)}</span>
                      </div>
                    ) : (
                      <div className="px-3.5 py-2 rounded-[12px] bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-[12.5px] font-bold">
                        ✓ Оплачено онлайн — деньги у двери не брать
                      </div>
                    )}

                    {/* 2-Step Privacy-Safe Route & Address Card */}
                    {!isPickedUp ? (
                      <div className="p-3.5 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] space-y-2 text-[13px]">
                        <p className="font-bold text-[#141414]">
                          Шаг 1: Заберите пакет в «{ord.storeNameRu}»
                        </p>
                        <p className="text-[12px] text-[#6F6A63]">
                          Состав: {ord.items.map((it) => `${it.quantity}× ${it.nameRu}`).join(', ')}
                        </p>
                        <p className="text-[12px] text-[#6F6A63]">
                          Направление: {ord.address.street || 'г. Абай'}
                        </p>
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E5DFD7] text-[11.5px] font-semibold text-[#6F6A63]">
                          <Lock size={13} className="shrink-0 text-[#141414]" />
                          <span>Телефон и точная квартира клиента откроются после получения пакета</span>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] space-y-1.5 text-[13px]">
                        <p className="font-bold text-[#141414] flex items-center gap-1.5">
                          <MapPin size={15} strokeWidth={1.8} />
                          <span>
                            г. Абай, {ord.address.street}, кв. {ord.address.apartment || '—'}
                          </span>
                        </p>
                        <p className="text-[#6F6A63] text-[12px]">
                          Подъезд {ord.address.entrance || '—'} • Этаж {ord.address.floor || '—'} • Домофон{' '}
                          {ord.address.intercom || '—'}
                        </p>
                        {ord.leaveAtDoor && (
                          <p className="text-[12px] font-bold text-[#15803D]">
                            ● Оставить заказ у двери (сделайте фотоотчёт)
                          </p>
                        )}
                        {ord.courierComment && (
                          <p className="text-[12px] text-[#141414]">💬 «{ord.courierComment}»</p>
                        )}
                      </div>
                    )}

                    {/* Navigation + GPS */}
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={isPickedUp ? twoGisClientUrl : twoGisStoreUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="qala-btn-secondary py-2.5 text-[12.5px] font-bold"
                      >
                        <ExternalLink size={14} strokeWidth={1.8} />
                        <span>{isPickedUp ? '2GIS к клиенту' : '2GIS до заведения'}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => pushGpsStep(ord)}
                        className="qala-btn-secondary py-2.5 text-[12.5px] font-bold"
                      >
                        <Navigation size={14} strokeWidth={1.8} />
                        <span>Передать GPS</span>
                      </button>
                    </div>

                    {/* Proof Photo at Door (unlocked after pickup) */}
                    {isPickedUp && (
                      <div className="flex items-center justify-between gap-2 p-2.5 rounded-[12px] bg-[#FAF8F5] border border-[#E5DFD7]">
                        {ord.proofPhoto ? (
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={ord.proofPhoto}
                              alt="Фото у двери"
                              className="w-10 h-10 rounded-lg object-cover border border-[#E5DFD7]"
                            />
                            <span className="text-[12px] font-bold text-[#15803D] truncate">
                              Фото у двери прикреплено ✓
                            </span>
                          </div>
                        ) : (
                          <span className="text-[12px] text-[#6F6A63]">Фотоотчёт у двери (по желанию)</span>
                        )}
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E5DFD7] text-[12px] font-bold text-[#141414] cursor-pointer shrink-0">
                          <Camera size={14} />
                          <span>{proofUploadingId === ord.id ? 'Загрузка...' : 'Фото у двери'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) uploadProofPhoto(ord.id, file);
                            }}
                          />
                        </label>
                      </div>
                    )}

                    {/* Action Buttons */}
                    {!isPickedUp ? (
                      <button
                        type="button"
                        onClick={() => changeStatus(ord.id, 'on_the_way')}
                        className="qala-btn-primary w-full py-3.5 text-[14px]"
                      >
                        <PackageCheck size={16} strokeWidth={1.8} />
                        <span>📦 Забрал пакет — открыть адрес и телефон</span>
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        {ord.userPhone && (
                          <a
                            href={`tel:${ord.userPhone}`}
                            className="qala-btn-secondary px-4 py-3.5 text-[13px]"
                            aria-label="Позвонить клиенту"
                          >
                            <Phone size={16} strokeWidth={1.8} />
                          </a>
                        )}
                        {ord.status !== 'at_door' && (
                          <button
                            type="button"
                            onClick={() => changeStatus(ord.id, 'at_door')}
                            className="qala-btn-secondary flex-1 py-3.5 text-[13.5px] font-bold"
                          >
                            Я у двери
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => changeStatus(ord.id, 'delivered')}
                          className="qala-btn-primary flex-1 py-3.5 text-[14px]"
                        >
                          <CheckCircle2 size={16} strokeWidth={1.8} />
                          <span>Доставил</span>
                        </button>
                      </div>
                    )}

                    {/* 1-Tap SOS / Issue */}
                    <div className="pt-1 border-t border-[#E5DFD7]/70">
                      {sosSentId === ord.id ? (
                        <p className="text-[12px] font-bold text-[#DC2626] text-center py-1">
                          🚨 Сигнал отправлен диспетчеру QALA! Ожидайте звонка
                        </p>
                      ) : sosOrderId === ord.id ? (
                        <div className="flex flex-wrap gap-1.5">
                          {['Клиент не отвечает', 'Неверный адрес', 'ЧП в пути'].map((reason) => (
                            <button
                              key={reason}
                              type="button"
                              onClick={() => sendSos(ord, reason)}
                              className="px-3 py-1.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[11.5px] font-bold cursor-pointer"
                            >
                              {reason}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setSosOrderId(null)}
                            className="px-2.5 py-1.5 text-[11.5px] text-[#6F6A63] cursor-pointer"
                          >
                            Отмена
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSosOrderId(ord.id)}
                          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#6F6A63] hover:text-[#DC2626] cursor-pointer"
                        >
                          <AlertTriangle size={13} />
                          <span>Проблема / SOS диспетчеру</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {activeCount === 0 && (
                <div className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-6 text-center text-[13px] text-[#6F6A63]">
                  Нет активной доставки. Возьмите заказ из списка ниже.
                </div>
              )}
            </section>

            {/* Available Orders */}
            <section className="space-y-3">
              <h2 className="text-[15.5px] font-extrabold text-[#141414]">
                Доступные заказы в г. Абай ({availableCount})
              </h2>
              {summary?.available.map((ord) => (
                <div key={ord.id} className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-[#141414] truncate">
                        {ord.storeNameRu} • {ord.orderNumber}
                      </p>
                      <p className="text-[12.5px] text-[#6F6A63] truncate">
                        Район: {ord.address.street || 'г. Абай'} ({ord.items.length} поз.) •{' '}
                        {ord.paymentMethod === 'cash' ? `Наличные ${formatTenge(ord.total)}` : 'Оплачено'}
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#16A34A]/12 text-[#15803D] text-[13px] font-extrabold shrink-0">
                      +{formatTenge(Math.max(650, ord.deliveryFee + 450))}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!onShift}
                    onClick={() => acceptOrder(ord.id)}
                    className="qala-btn-primary w-full py-3.5 text-[14px] disabled:opacity-50"
                  >
                    <PackageCheck size={16} strokeWidth={1.8} />
                    <span>{onShift ? 'Принять заказ (ехать в заведение)' : 'Включите смену, чтобы взять заказ'}</span>
                  </button>
                </div>
              ))}
              {availableCount === 0 && (
                <div className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-6 text-center text-[13px] text-[#6F6A63]">
                  Новые заказы появятся автоматически сразу после оформления клиентом.
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB: INCOME */}
        {tab === 'income' && (
          <div className="space-y-3">
            <div className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-4 space-y-2">
              <h2 className="text-[15.5px] font-extrabold text-[#141414]">Выполненные доставки за смену</h2>
              <p className="text-[12.5px] text-[#6F6A63]">
                Всего выполнено: <strong className="text-[#141414]">{summary?.completedCount || 0}</strong> • Начислено:{' '}
                <strong className="text-[#15803D]">{formatTenge(summary?.earningsTotal || 0)}</strong>
              </p>
            </div>
            {(summary?.completed || []).length === 0 ? (
              <div className="rounded-[18px] bg-[#FFFFFF] border border-[#E5DFD7] p-6 text-center text-[13px] text-[#6F6A63]">
                Завершённые доставки за сегодня появятся здесь.
              </div>
            ) : (
              summary?.completed.map((ord) => (
                <div key={ord.id} className="rounded-[16px] bg-[#FFFFFF] border border-[#E5DFD7] p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#141414] truncate">
                      {ord.orderNumber} • {ord.storeNameRu}
                    </p>
                    <p className="text-[12px] text-[#6F6A63] truncate">{ord.address.street}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#16A34A]/12 text-[#15803D] text-[12.5px] font-extrabold shrink-0">
                    +{formatTenge(Math.max(650, ord.deliveryFee + 450))}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB: PROFILE */}
        {tab === 'profile' && (
          <div className="rounded-[20px] bg-[#FFFFFF] border border-[#E5DFD7] p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#141414] text-white flex items-center justify-center shrink-0">
                <Bike size={22} />
              </div>
              <div>
                <h2 className="text-[16px] font-extrabold text-[#141414]">
                  {summary?.courierProfile.name || 'Курьер QALA'}
                </h2>
                <p className="text-[12.5px] text-[#6F6A63]">
                  {summary?.courierProfile.transport || 'Авто / Мопед'} • {summary?.courierProfile.city || 'г. Абай'}
                </p>
              </div>
            </div>

            <div className="rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] p-3.5 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[#6F6A63]">Телефон</span>
                <span className="font-bold text-[#141414]">{summary?.courierProfile.phone || '+7 700 000 00 00'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F6A63]">Рейтинг</span>
                <span className="font-bold text-[#141414]">★ {summary?.courierProfile.rating?.toFixed(2) || '4.96'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F6A63]">Статус смены</span>
                <span className={`font-bold ${onShift ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                  {onShift ? 'На линии' : 'Офлайн'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Tab Bar (Заказы • Доход • Профиль) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E5DFD7] px-4 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-3 h-15">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'orders' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <div className="relative">
              <Package size={19} strokeWidth={tab === 'orders' ? 2.2 : 1.7} />
              {availableCount + activeCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[9.5px] font-extrabold flex items-center justify-center">
                  {availableCount + activeCount}
                </span>
              )}
            </div>
            <span>Заказы</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('income')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'income' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Wallet size={19} strokeWidth={tab === 'income' ? 2.2 : 1.7} />
            <span>Доход</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'profile' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <User size={19} strokeWidth={tab === 'profile' ? 2.2 : 1.7} />
            <span>Профиль</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function CourierModulePage() {
  return (
    <StaffAccessGate role="courier">
      <CourierModulePageInner />
    </StaffAccessGate>
  );
}
