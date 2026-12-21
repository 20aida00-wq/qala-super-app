'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BellRing,
  Bike,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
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
  const [gpsSentToast, setGpsSentToast] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevAvailableIdsRef = useRef<Set<string> | null>(null);

  const loadSummary = useCallback(async () => {
    const res = await fetch('/api/v1/courier/summary');
    if (res.ok) {
      const data: CourierSummary = await res.json();
      setSummary(data);
      const nextIds = new Set((data.available || []).map((o) => o.id));
      if (prevAvailableIdsRef.current !== null && soundEnabled) {
        for (const id of nextIds) {
          if (!prevAvailableIdsRef.current.has(id)) {
            playCourierChime();
            break;
          }
        }
      }
      prevAvailableIdsRef.current = nextIds;
    }
  }, [soundEnabled]);

  useEffect(() => {
    void loadSummary();
    const interval = setInterval(() => {
      void loadSummary();
    }, 3000);
    return () => clearInterval(interval);
  }, [loadSummary]);

  const changeStatus = async (orderId: string, status: string) => {
    await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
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

  const pushGpsStep = async (ord: Order) => {
    const curLat = ord.courierLat ?? ord.storeLat;
    const curLng = ord.courierLng ?? ord.storeLng;
    const nextLat = Number((curLat + (ord.clientLat - curLat) * 0.35).toFixed(6));
    const nextLng = Number((curLng + (ord.clientLng - curLng) * 0.35).toFixed(6));

    await fetch(`/api/v1/orders/${encodeURIComponent(ord.id)}/location`, {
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

  return (
    <div className="min-h-dvh bg-[#F3EFEA] py-0 md:py-6">
      {/* Mobile Web / Telegram WebApp Shell (Section 9.3) */}
      <div className="max-w-lg mx-auto bg-[#FFFFFF] min-h-dvh md:min-h-[820px] md:rounded-[22px] md:border md:border-[#E5DFD7] md:shadow-xl overflow-hidden flex flex-col">
        {/* Top Bar */}
        <header className="px-5 py-4 border-b border-[#E5DFD7] flex items-center justify-between gap-2">
          <QalaLogo size="sm" subtitle="QALA Courier • WebApp" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playCourierChime();
              }}
              className={`p-2 rounded-full border cursor-pointer transition-colors ${
                soundEnabled
                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#E5DFD7]'
              }`}
              title="Звуковой сигнал новых доставок"
              aria-label="Toggle sound"
            >
              {soundEnabled ? <Volume2 size={15} strokeWidth={1.7} /> : <VolumeX size={15} strokeWidth={1.7} />}
            </button>
            <Link href="/ru" className="qala-btn-secondary px-3 py-1.5 text-[12px]">
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>Витрина</span>
            </Link>
          </div>
        </header>

        <div className="p-5 space-y-5 flex-1 overflow-y-auto">
          {summary && summary.available.length > 0 && (
            <div className="rounded-[14px] bg-[#141414] text-[#FFFFFF] px-3.5 py-2.5 flex items-center gap-2 border border-[#F59E0B] animate-pulse">
              <BellRing size={16} className="text-[#F59E0B] shrink-0" />
              <span className="text-[13px] font-bold">
                Доступно новых заказов: {summary.available.length}
              </span>
            </div>
          )}
          {/* Courier Profile & Earnings Card */}
          {summary && (
            <div className="rounded-[16px] bg-[#141414] text-[#FFFFFF] p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[#FFFFFF]/15 flex items-center justify-center">
                  <Bike size={20} strokeWidth={1.5} />
                </span>
                <div>
                  <p className="text-[15px] font-bold">{summary.courierProfile.name}</p>
                  <p className="text-[12px] text-[#FFFFFF]/70">{summary.courierProfile.transport}</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-[#FFFFFF]/70 flex items-center justify-end gap-1">
                  <Wallet size={12} /> Заработок
                </span>
                <p className="text-[19px] font-extrabold">{formatTenge(summary.earningsTotal)}</p>
                <span className="text-[11px] text-[#16A34A] font-semibold">
                  {summary.completedCount} доставок
                </span>
              </div>
            </div>
          )}

          {gpsSentToast && (
            <div className="p-3 rounded-[12px] bg-[#16A34A]/15 text-[#16A34A] text-[13px] font-semibold text-center">
              Координаты GPS отправлены на карту клиента!
            </div>
          )}

          {/* ACTIVE DELIVERIES */}
          <section className="space-y-3">
            <h2 className="text-[16px] font-bold text-[#141414]">
              Активные заказы в доставке ({summary?.active.length || 0})
            </h2>
            {summary?.active.map((ord) => {
              const twoGisUrl = `https://2gis.kz/karaganda/search/${encodeURIComponent(
                `Абай, ${ord.address.street}`
              )}`;
              return (
                <div key={ord.id} className="qala-card p-4 space-y-3.5 border-[#141414]">
                  <div className="flex items-center justify-between">
                    <span className="text-[16px] font-extrabold text-[#141414]">
                      {ord.orderNumber} • {ord.storeNameRu}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold">
                      {ord.status === 'at_door' ? 'У двери' : 'В пути'}
                    </span>
                  </div>

                  <div className="p-3 rounded-[12px] bg-[#F3EFEA] space-y-1.5 text-[13px]">
                    <p className="font-semibold text-[#141414] flex items-center gap-1.5">
                      <MapPin size={15} strokeWidth={1.75} />
                      <span>
                        г. Абай, {ord.address.street}, кв. {ord.address.apartment || '—'}
                      </span>
                    </p>
                    <p className="text-[#6F6A63] text-[12px]">
                      Подъезд {ord.address.entrance || '—'} • Этаж {ord.address.floor || '—'} • Домофон{' '}
                      {ord.address.intercom || '—'}
                    </p>
                    {ord.leaveAtDoor && (
                      <p className="text-[12px] font-bold text-[#141414]">
                        ● Оставить заказ у двери
                      </p>
                    )}
                    {ord.courierComment && (
                      <p className="text-[12px] text-[#141414]">«{ord.courierComment}»</p>
                    )}
                  </div>

                  {/* 2GIS Deep Link + Call Client + Send GPS */}
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={twoGisUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="qala-btn-secondary py-2.5 text-[12.5px] font-semibold"
                    >
                      <ExternalLink size={14} strokeWidth={1.75} />
                      <span>Открыть в 2GIS</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => pushGpsStep(ord)}
                      className="qala-btn-secondary py-2.5 text-[12.5px] font-semibold"
                    >
                      <Navigation size={14} strokeWidth={1.75} />
                      <span>Передать GPS</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <a
                      href={`tel:${ord.userPhone}`}
                      className="qala-btn-secondary px-3.5 py-3 text-[13px]"
                    >
                      <Phone size={15} strokeWidth={1.5} />
                    </a>
                    {ord.status !== 'at_door' && (
                      <button
                        type="button"
                        onClick={() => changeStatus(ord.id, 'at_door')}
                        className="qala-btn-secondary flex-1 py-3 text-[13px] font-bold"
                      >
                        Я у двери
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => changeStatus(ord.id, 'delivered')}
                      className="qala-btn-primary flex-1 py-3 text-[13.5px]"
                    >
                      <CheckCircle2 size={16} strokeWidth={1.75} />
                      <span>Доставил</span>
                    </button>
                  </div>
                </div>
              );
            })}
            {summary?.active.length === 0 && (
              <p className="text-[13px] text-[#6F6A63] p-4 rounded-[14px] bg-[#F3EFEA] text-center">
                Нет активной доставки. Возьмите доступный заказ из списка ниже.
              </p>
            )}
          </section>

          {/* AVAILABLE ORDERS FOR PICKUP */}
          <section className="space-y-3">
            <h2 className="text-[16px] font-bold text-[#141414]">
              Доступные заказы в г. Абай ({summary?.available.length || 0})
            </h2>
            {summary?.available.map((ord) => (
              <div key={ord.id} className="qala-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[15px] font-bold text-[#141414]">
                      {ord.storeNameRu} • {ord.orderNumber}
                    </p>
                    <p className="text-[12.5px] text-[#6F6A63]">
                      Куда: {ord.address.street} ({ord.items.length} поз.)
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#F3EFEA] text-[#141414] text-[13px] font-extrabold">
                    +{formatTenge(Math.max(650, ord.deliveryFee + 450))}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => changeStatus(ord.id, 'on_the_way')}
                  className="qala-btn-primary w-full py-3 text-[13.5px]"
                >
                  <PackageCheck size={16} strokeWidth={1.75} />
                  <span>Принять и забрать («Забрал»)</span>
                </button>
              </div>
            ))}
            {summary?.available.length === 0 && (
              <p className="text-[13px] text-[#6F6A63] p-4 rounded-[14px] bg-[#F3EFEA] text-center">
                Новые заказы появятся автоматически сразу после оформления клиентом.
              </p>
            )}
          </section>
        </div>
      </div>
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
