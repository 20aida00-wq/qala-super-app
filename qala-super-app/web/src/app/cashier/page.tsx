'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Camera,
  Check,
  Clock,
  Copy,
  Printer,
  Search,
  UtensilsCrossed,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { staffFetch } from '@/lib/authHeaders';
import { formatTenge } from '@/lib/format';
import { playNewOrderSound, unlockOrderAudio } from '@/lib/orderSound';
import type { Order, Product, Store } from '@/lib/types';

function playCashierChime() {
  playNewOrderSound();
}

function logCashierActionForOwner(slug: string, action: string, isAlert = false) {
  try {
    const rawLog = localStorage.getItem(`qala_partner_log_${slug}`);
    const prev = rawLog ? JSON.parse(rawLog) : [];
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actor: 'Кассир',
      action,
      time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    };
    localStorage.setItem(`qala_partner_log_${slug}`, JSON.stringify([entry, ...prev].slice(0, 50)));
    if (isAlert) {
      const rawAlerts = localStorage.getItem(`qala_cashier_alerts_${slug}`);
      const prevAlerts = rawAlerts ? JSON.parse(rawAlerts) : [];
      localStorage.setItem(
        `qala_cashier_alerts_${slug}`,
        JSON.stringify([{ id: entry.id, text: action, time: entry.time }, ...prevAlerts].slice(0, 20))
      );
    }
  } catch {
    // ignore
  }
}

function CashierScreenInner() {
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('dodo-pizza');
  const [storeDetail, setStoreDetail] = useState<(Store & { products: Product[] }) | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<'orders' | 'stoplist'>('orders');
  const [ordersFilterTab, setOrdersFilterTab] = useState<'all' | 'active' | 'done'>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCreatedIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    window.addEventListener('pointerdown', unlockOrderAudio, { once: true });
    return () => window.removeEventListener('pointerdown', unlockOrderAudio);
  }, []);

  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseUntil, setPauseUntil] = useState<number | null>(null);
  const [liveNow, setLiveNow] = useState(() => Date.now());

  const [orderPrepMins, setOrderPrepMins] = useState<Record<string, number>>({});
  const [orderAcceptedAt, setOrderAcceptedAt] = useState<Record<string, number>>({});
  const [orderPhotos, setOrderPhotos] = useState<Record<string, string>>({});
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);

  const [supportOrder, setSupportOrder] = useState<Order | null>(null);
  const [supportReason, setSupportReason] = useState('Курьер задерживается');
  const [supportComment, setSupportComment] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  const [menuSearch, setMenuSearch] = useState('');
  const [menuSectionFilter, setMenuSectionFilter] = useState('Все');
  const [stopListStreak, setStopListStreak] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const sp = new URLSearchParams(window.location.search).get('store');
        if (sp) setSelectedSlug(sp);
      } catch {
        // ignore
      }
    });
  }, []);

  const loadStoreAndOrders = useCallback(async (slug: string) => {
    const [stRes, ordRes] = await Promise.all([
      staffFetch('cashier', `/api/v1/stores/${encodeURIComponent(slug)}`),
      staffFetch('cashier', `/api/v1/orders?storeSlug=${encodeURIComponent(slug)}`),
    ]);
    if (stRes.ok) {
      const detail: Store & { products: Product[] } = await stRes.json();
      setStoreDetail(detail);
    }
    if (ordRes.ok) {
      const nextOrders: Order[] = await ordRes.json();
      setOrders(nextOrders);
    }
  }, []);

  useEffect(() => {
    const nextCreated = new Set(orders.filter((o) => o.status === 'created').map((o) => o.id));
    if (prevCreatedIdsRef.current !== null && soundEnabled) {
      for (const id of nextCreated) {
        if (!prevCreatedIdsRef.current.has(id)) {
          playCashierChime();
          break;
        }
      }
    }
    prevCreatedIdsRef.current = nextCreated;
  }, [orders, soundEnabled]);

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Store[]) => {
        setStores(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setLiveNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    prevCreatedIdsRef.current = null;
    queueMicrotask(() => void loadStoreAndOrders(selectedSlug));
    const interval = setInterval(() => {
      void loadStoreAndOrders(selectedSlug);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedSlug, loadStoreAndOrders]);

  const setStoreOpenState = async (open: boolean, pauseMinutes?: number) => {
    if (!storeDetail) return;
    const nextPause = !open && pauseMinutes ? Date.now() + pauseMinutes * 60000 : null;
    setPauseUntil(nextPause);
    setPauseModalOpen(false);
    await staffFetch('cashier', `/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOpen: open }),
    });
    if (!open) {
      logCashierActionForOwner(
        selectedSlug,
        pauseMinutes ? `Поставил витрину на паузу (${pauseMinutes} мин)` : 'Закрыл смену / витрину раньше времени',
        !pauseMinutes
      );
    } else {
      logCashierActionForOwner(selectedSlug, 'Открыл витрину для приёма заказов');
    }
    await loadStoreAndOrders(selectedSlug);
  };

  const changeOrderStatus = async (ord: Order, status: string, prepMins?: number) => {
    if (status === 'cooking') {
      setOrderAcceptedAt((prev) => ({ ...prev, [ord.id]: Date.now() }));
      logCashierActionForOwner(selectedSlug, `Принял заказ ${ord.orderNumber} (${prepMins || 15} мин)`);
    } else if (status === 'cancelled') {
      logCashierActionForOwner(selectedSlug, `Отменил заказ ${ord.orderNumber}`, true);
    } else if (status === 'on_the_way') {
      logCashierActionForOwner(selectedSlug, `Передал заказ ${ord.orderNumber} курьеру`);
    }
    await staffFetch('cashier', `/api/v1/orders/${encodeURIComponent(ord.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        ...(prepMins ? { etaMinutes: prepMins + 10 } : {}),
      }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleProductStopList = async (p: Product) => {
    if (p.moderationStatus === 'pending' || p.moderationStatus === 'rejected') return;
    const nextInStock = !p.inStock;
    if (!nextInStock) {
      const nextStreak = stopListStreak + 1;
      setStopListStreak(nextStreak);
      const alert = nextStreak >= 3;
      logCashierActionForOwner(
        selectedSlug,
        alert
          ? `Убрал в стоп-лист подряд ${nextStreak} блюд (последнее: ${p.nameRu})`
          : `Убрал в стоп-лист: ${p.nameRu}`,
        alert
      );
    } else {
      setStopListStreak(0);
      logCashierActionForOwner(selectedSlug, `Вернул в наличие: ${p.nameRu}`);
    }
    await staffFetch('cashier', `/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inStock: nextInStock }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleModifierOptionStock = async (p: Product, groupIdx: number, optIdx: number) => {
    const nextGroups = p.modifiers.map((g, gi) =>
      gi !== groupIdx
        ? g
        : {
            ...g,
            options: g.options.map((opt, oi) => {
              if (oi !== optIdx) return opt;
              const isStopped = opt.labelRu.startsWith('⛔ ');
              return {
                ...opt,
                labelRu: isStopped ? opt.labelRu.replace(/^⛔\s*/, '') : `⛔ ${opt.labelRu}`,
                labelKz: isStopped ? opt.labelKz.replace(/^⛔\s*/, '') : `⛔ ${opt.labelKz}`,
              };
            }),
          }
    );
    await staffFetch('cashier', `/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modifiers: nextGroups }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const incomingCount = orders.filter((o) => o.status === 'created').length;
  const inProgressCount = orders.filter((o) => ['created', 'confirmed', 'preparing', 'on_the_way'].includes(o.status)).length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;

  const shiftOrders = orders.filter((o) => o.status !== 'cancelled');
  const shiftCashTotal = shiftOrders
    .filter((o) => o.paymentMethod === 'cash')
    .reduce((s, o) => s + o.subtotal, 0);
  const shiftCardCount = shiftOrders.filter((o) => o.paymentMethod !== 'cash').length;

  return (
    <div className="min-h-dvh bg-[#FAF8F5] overflow-x-hidden pb-24 lg:pb-0 lg:flex">
      {/* Desktop Sidebar — Cashier ONLY (Zero Owner links/buttons) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] bg-[#FFFFFF] border-r border-[#ECE6DE] print:hidden">
        <div className="p-4 border-b border-[#ECE6DE] space-y-3">
          <QalaLogo size="sm" subtitle="Экран кассира" />
          <select
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="w-full h-9 px-3 rounded-xl bg-[#FAF8F5] text-[13px] font-bold text-[#141414] border border-[#ECE6DE] focus:border-[#141414] truncate cursor-pointer"
          >
            {stores.map((st) => (
              <option key={st.slug} value={st.slug}>
                {st.nameRu}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`w-full px-3 py-2.5 rounded-xl text-[14px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              tab === 'orders' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <BellRing size={16} />
              <span>Заказы</span>
            </span>
            {incomingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold">
                {incomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('stoplist')}
            className={`w-full px-3 py-2.5 rounded-xl text-[14px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              tab === 'stoplist' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <UtensilsCrossed size={16} />
              <span>Стоп-лист</span>
            </span>
            <span className={`text-[11px] ${tab === 'stoplist' ? 'text-white/70' : 'text-[#6F6A63]'}`}>
              {storeDetail?.products?.length || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShiftModalOpen(true)}
            className="w-full px-3 py-2.5 rounded-xl text-[14px] font-semibold flex items-center gap-2.5 text-[#141414] hover:bg-[#FAF8F5] cursor-pointer transition-colors"
          >
            <Wallet size={16} />
            <span>Сдать смену (касса)</span>
          </button>
        </nav>

        <div className="p-3 border-t border-[#ECE6DE] bg-[#FAF8F5]/70">
          <div className="p-2.5 rounded-2xl bg-[#FFFFFF] border border-[#ECE6DE]">
            <p className="text-[13px] font-extrabold text-[#141414]">Кассир</p>
            <p className="text-[11px] text-[#6F6A63]">Только заказы и стоп-лист</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col print:hidden">
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex items-center justify-between px-6 h-[64px] bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#ECE6DE] sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[18px] font-extrabold text-[#141414] truncate">
              {tab === 'orders' ? 'Входящие заказы' : 'Стоп-лист заведения'}
            </h1>
            <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[12px] font-semibold text-[#6F6A63]">
              {storeDetail?.nameRu || selectedSlug}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {storeDetail && (
              <button
                type="button"
                onClick={() => setPauseModalOpen(true)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer ${
                  storeDetail.isOpen
                    ? 'bg-[#16A34A]/15 text-[#15803D]'
                    : 'bg-[#DC2626]/15 text-[#DC2626]'
                }`}
              >
                {storeDetail.isOpen
                  ? '● Открыто'
                  : pauseUntil && pauseUntil > liveNow
                  ? `● Пауза (${Math.max(1, Math.ceil((pauseUntil - liveNow) / 60000))} м)`
                  : '● Закрыто'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playCashierChime();
              }}
              className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center border cursor-pointer ${
                soundEnabled
                  ? 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#ECE6DE]'
              }`}
              title={soundEnabled ? 'Звук включён' : 'Звук выключен'}
            >
              {soundEnabled ? <Bell size={15} strokeWidth={1.8} /> : <VolumeX size={15} strokeWidth={1.8} />}
              {incomingCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {incomingCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/95 backdrop-blur-xl border-b border-[#ECE6DE]">
          <div className="qala-container py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2.5 min-w-0">
              <QalaLogo size="sm" subtitle="Экран кассира" />
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[13px] font-bold text-[#141414] border border-[#ECE6DE] min-w-0 max-w-[185px] truncate cursor-pointer"
              >
                {stores.map((st) => (
                  <option key={st.slug} value={st.slug}>
                    {st.nameRu}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShiftModalOpen(true)}
                className="px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[12px] font-bold text-[#141414] inline-flex items-center gap-1 cursor-pointer"
              >
                <Wallet size={12} />
                <span>Сдать смену</span>
              </button>
              <div className="flex items-center gap-1.5">
                {storeDetail && (
                  <button
                    type="button"
                    onClick={() => setPauseModalOpen(true)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer ${
                      storeDetail.isOpen
                        ? 'bg-[#16A34A]/15 text-[#15803D]'
                        : 'bg-[#DC2626]/15 text-[#DC2626]'
                    }`}
                  >
                    {storeDetail.isOpen
                      ? '● Открыто'
                      : pauseUntil && pauseUntil > liveNow
                      ? `● Пауза (${Math.max(1, Math.ceil((pauseUntil - liveNow) / 60000))} м)`
                      : '● Закрыто'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    if (next) playCashierChime();
                  }}
                  className="relative w-8 h-8 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] inline-flex items-center justify-center cursor-pointer"
                >
                  {soundEnabled ? <Bell size={14} /> : <VolumeX size={14} />}
                  {incomingCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold flex items-center justify-center">
                      {incomingCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="qala-container lg:max-w-[1120px] py-4 sm:py-6 space-y-4">
          {incomingCount > 0 && (
            <div className="rounded-[18px] bg-[#141414] text-[#FFFFFF] px-4 py-3 flex items-center justify-between gap-3 border-2 border-[#F59E0B] animate-pulse">
              <div className="flex items-center gap-2.5">
                <BellRing size={18} className="text-[#EAB308] shrink-0" />
                <span className="text-[14px] font-bold">
                  Новый заказ ({incomingCount})! Примите в работу
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="px-3.5 py-1.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12px] font-bold shrink-0 cursor-pointer"
              >
                Открыть
              </button>
            </div>
          )}

          {/* TAB: ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-extrabold text-[#141414]">Заказы сегодня</h2>
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F3EFEA] border border-[#ECE6DE]">
                  <button
                    type="button"
                    onClick={() => setOrdersFilterTab('all')}
                    className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                      ordersFilterTab === 'all' ? 'bg-[#141414] text-white' : 'text-[#6F6A63]'
                    }`}
                  >
                    Все ({orders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrdersFilterTab('active')}
                    className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                      ordersFilterTab === 'active' ? 'bg-[#141414] text-white' : 'text-[#6F6A63]'
                    }`}
                  >
                    В работе ({inProgressCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrdersFilterTab('done')}
                    className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                      ordersFilterTab === 'done' ? 'bg-[#141414] text-white' : 'text-[#6F6A63]'
                    }`}
                  >
                    Доставлено ({deliveredCount})
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(() => {
                  const visibleOrders = orders.filter((o) => {
                    if (ordersFilterTab === 'active') {
                      return ['created', 'confirmed', 'preparing', 'on_the_way'].includes(o.status);
                    }
                    if (ordersFilterTab === 'done') return o.status === 'delivered';
                    return true;
                  });
                  if (visibleOrders.length === 0) {
                    return (
                      <div className="col-span-full qala-card p-10 text-center text-[#6F6A63]">
                        Пока нет заказов в выбранном фильтре.
                      </div>
                    );
                  }
                  return visibleOrders.map((ord) => {
                    const chosenPrep = orderPrepMins[ord.id] || 15;
                    const photoUrl = orderPhotos[ord.id];

                    // Countdown timer for cooking orders
                    let timerLabel = '';
                    let timerState: 'ok' | 'warn' | 'late' = 'ok';
                    if (ord.status === 'cooking') {
                      const baseTs = orderAcceptedAt[ord.id] || new Date(ord.updatedAt || ord.createdAt).getTime() || liveNow;
                      const deadline = baseTs + chosenPrep * 60000;
                      const diffMins = Math.ceil((deadline - liveNow) / 60000);
                      if (diffMins < 0) {
                        timerState = 'late';
                        timerLabel = `Опоздание +${Math.abs(diffMins)} мин`;
                      } else if (diffMins <= 3) {
                        timerState = 'warn';
                        timerLabel = `Осталось ${diffMins} мин`;
                      } else {
                        timerLabel = `Осталось ${diffMins} мин`;
                      }
                    }

                    return (
                      <div
                        key={ord.id}
                        className={`qala-card p-5 flex flex-col justify-between gap-4 ${
                          timerState === 'late'
                            ? '!border-2 !border-[#DC2626]'
                            : timerState === 'warn'
                            ? '!border-2 !border-[#F59E0B]'
                            : ''
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[17px] font-extrabold text-[#141414]">
                              {ord.orderNumber}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setReceiptOrder(ord)}
                                title="Печать чека сборки (58/80 мм)"
                                className="px-2 py-1 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[11px] font-bold text-[#141414] inline-flex items-center gap-1 hover:border-[#141414]/30 cursor-pointer"
                              >
                                <Printer size={12} />
                                <span>Чек</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSupportOrder(ord);
                                  setSupportReason('Курьер задерживается');
                                  setSupportComment('');
                                  setSupportSent(false);
                                }}
                                title="Проблема с заказом — написать в поддержку QALA"
                                className="w-7 h-7 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] flex items-center justify-center text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                              >
                                <AlertTriangle size={13} strokeWidth={1.75} />
                              </button>
                              <span
                                className={`px-2.5 py-1 rounded-full text-[12px] font-bold ${
                                  ord.status === 'created'
                                    ? 'bg-[#141414] text-[#FFFFFF]'
                                    : ord.status === 'cooking'
                                    ? 'bg-[#FACC15]/15 text-[#A16207]'
                                    : ord.status === 'delivered'
                                    ? 'bg-[#16A34A]/15 text-[#16A34A]'
                                    : 'bg-[#F3EFEA] text-[#6F6A63]'
                                }`}
                              >
                                {ord.status === 'created'
                                  ? 'Новый'
                                  : ord.status === 'cooking'
                                  ? 'Готовится'
                                  : ord.status === 'on_the_way'
                                  ? 'В пути'
                                  : ord.status === 'at_door'
                                  ? ord.fulfillmentType === 'pickup'
                                    ? 'Готов к выдаче'
                                    : 'У двери'
                                  : ord.status === 'delivered'
                                  ? ord.fulfillmentType === 'pickup'
                                    ? 'Выдан'
                                    : 'Доставлен'
                                  : ord.status === 'cancelled'
                                  ? 'Отменён'
                                  : ord.status}
                              </span>
                            </div>
                          </div>

                          {ord.fulfillmentType === 'pickup' && (
                            <div className="px-3 py-1.5 rounded-[12px] bg-[#141414] text-[#FFFFFF] text-[12px] font-bold inline-flex items-center gap-1.5">
                              <span>🏃 Самовывоз — клиент заберёт сам</span>
                            </div>
                          )}

                          {ord.status === 'created' &&
                            Math.floor((liveNow - new Date(ord.createdAt).getTime()) / 60000) >= 3 && (
                              <div className="px-3 py-2 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12px] font-extrabold animate-pulse">
                                ⚠ Заказ ждёт уже{' '}
                                {Math.floor((liveNow - new Date(ord.createdAt).getTime()) / 60000)} мин! Примите на кухне
                              </div>
                            )}

                          {(ord.paymentStatus === 'awaiting_verification' || Boolean(ord.userPhone)) && (
                            <div className="p-3 rounded-[12px] bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-[12px] text-[#92400E]">
                                  <p className="font-extrabold">
                                    {ord.paymentStatus === 'awaiting_verification'
                                      ? `⏳ ${
                                          ord.paymentMethod === 'kaspi_remote'
                                            ? 'Выставьте счёт в Kaspi Pay'
                                            : 'Проверьте поступление в Kaspi Pay'
                                        } • ${formatTenge(ord.total)}`
                                      : `📞 Крупный заказ (${formatTenge(ord.total)}) — телефон клиента открыт`}
                                  </p>
                                  <p className="text-[11px]">
                                    {ord.userPhone
                                      ? 'Kaspi Pay → Удалённая оплата → вставьте номер и сумму'
                                      : `Заказ ${ord.orderNumber} оплачен по вашей ссылке Kaspi`}
                                  </p>
                                </div>
                                {ord.paymentStatus === 'awaiting_verification' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await staffFetch('cashier', `/api/v1/orders/${encodeURIComponent(ord.id)}/verify-payment`, {
                                        method: 'POST',
                                      });
                                      await loadStoreAndOrders(selectedSlug);
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-[#16A34A] text-[#FFFFFF] text-[12px] font-bold cursor-pointer shrink-0"
                                  >
                                    ✓ Оплата пришла — готовим
                                  </button>
                                )}
                              </div>
                              {ord.userPhone && (
                                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#FDE68A]/70">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      try {
                                        void navigator.clipboard.writeText(ord.userPhone);
                                        setCopiedKey(`${ord.id}-phone`);
                                        setTimeout(() => setCopiedKey(null), 1500);
                                      } catch {
                                        // ignore
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#FDE68A] text-[#141414] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEF3C7]"
                                  >
                                    {copiedKey === `${ord.id}-phone` ? <Check size={12} className="text-[#16A34A]" /> : <Copy size={12} />}
                                    <span>{copiedKey === `${ord.id}-phone` ? 'Номер скопирован' : ord.userPhone}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      try {
                                        void navigator.clipboard.writeText(String(ord.total));
                                        setCopiedKey(`${ord.id}-sum`);
                                        setTimeout(() => setCopiedKey(null), 1500);
                                      } catch {
                                        // ignore
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#FDE68A] text-[#141414] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEF3C7]"
                                  >
                                    {copiedKey === `${ord.id}-sum` ? <Check size={12} className="text-[#16A34A]" /> : <Copy size={12} />}
                                    <span>{copiedKey === `${ord.id}-sum` ? 'Сумма скопирована' : `Сумма: ${ord.total}`}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {ord.status === 'cooking' && timerLabel && (
                            <div
                              className={`px-3 py-1.5 rounded-xl text-[12px] font-bold inline-flex items-center gap-1.5 ${
                                timerState === 'late'
                                  ? 'bg-[#DC2626]/12 text-[#DC2626]'
                                  : timerState === 'warn'
                                  ? 'bg-[#FACC15]/15 text-[#A16207]'
                                  : 'bg-[#16A34A]/12 text-[#15803D]'
                              }`}
                            >
                              <Clock size={13} />
                              <span>{timerLabel}</span>
                            </div>
                          )}

                          <div className="text-[13px] text-[#6F6A63]">
                            Приборов: {ord.cutleryCount} шт.{' '}
                            {ord.courierComment && `• «${ord.courierComment}»`}
                          </div>

                          <div className="border-t border-b border-[#F3EFEA] py-2.5 space-y-1.5 text-[14px]">
                            {ord.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between">
                                <span className="font-medium text-[#141414]">
                                  {it.quantity} × {it.nameRu}
                                </span>
                                <span className="text-[#6F6A63]">{formatTenge(it.price * it.quantity)}</span>
                              </div>
                            ))}
                          </div>

                          <div className="flex justify-between text-[15px] font-bold text-[#141414]">
                            <span>Сумма заказа ({ord.paymentMethod === 'cash' ? 'Наличные' : 'Безнал'})</span>
                            <span>{formatTenge(ord.subtotal)}</span>
                          </div>

                          {photoUrl && (
                            <div className="rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE] p-2 flex items-center gap-2.5">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={photoUrl} alt="Фото заказа" className="w-12 h-12 rounded-[8px] object-cover" />
                              <div className="min-w-0">
                                <p className="text-[12px] font-bold text-[#16A34A]">Фото готового заказа прикреплено ✓</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {ord.status === 'created' && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[12px] font-semibold text-[#6F6A63]">Готовность:</span>
                              <div className="flex items-center gap-1">
                                {[10, 15, 25, 40].map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setOrderPrepMins((prev) => ({ ...prev, [ord.id]: m }))}
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                                      chosenPrep === m
                                        ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                                        : 'bg-[#FAF8F5] text-[#6F6A63] border-[#ECE6DE]'
                                    }`}
                                  >
                                    {m} м
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(ord, 'cancelled')}
                                className="qala-btn-secondary flex-1 py-2.5 text-[13px] text-[#DC2626]"
                              >
                                Отменить
                              </button>
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(ord, 'cooking', chosenPrep)}
                                className="qala-btn-primary flex-1 py-2.5 text-[13px]"
                              >
                                Принять ({chosenPrep} м)
                              </button>
                            </div>
                          </div>
                        )}

                        {ord.status === 'cooking' && (
                          <div className="space-y-2">
                            <label className="w-full py-2 px-3 rounded-[12px] bg-[#FAF8F5] border border-dashed border-[#D7D0C6] hover:border-[#141414]/30 text-[13px] font-semibold text-[#141414] flex items-center justify-center gap-1.5 cursor-pointer">
                              <Camera size={14} strokeWidth={1.7} />
                              <span>{photoUrl ? 'Обновить фото заказа' : 'Прикрепить фото (букет/заказ)'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    if (typeof reader.result === 'string') {
                                      setOrderPhotos((prev) => ({ ...prev, [ord.id]: reader.result as string }));
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }}
                              />
                            </label>
                            {ord.fulfillmentType === 'pickup' ? (
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(ord, 'at_door')}
                                className="qala-btn-primary w-full py-2.5 text-[13px]"
                              >
                                ✓ Готов к выдаче (самовывоз)
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(ord, 'on_the_way')}
                                className="qala-btn-primary w-full py-2.5 text-[13px]"
                              >
                                Передать курьеру заведения →
                              </button>
                            )}
                          </div>
                        )}

                        {ord.fulfillmentType === 'pickup' && ord.status === 'at_door' && (
                          <button
                            type="button"
                            onClick={() => changeOrderStatus(ord, 'delivered')}
                            className="qala-btn-primary w-full py-2.5 text-[13px]"
                          >
                            ✓ Клиент забрал (выдан)
                          </button>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* TAB: STOP-LIST ONLY (No price editing, no discounts, no add dish) */}
          {tab === 'stoplist' && storeDetail && (() => {
            const allProducts = storeDetail.products || [];
            const sections = ['Все', ...Array.from(new Set(allProducts.map((p) => p.sectionRu).filter(Boolean)))];
            const q = menuSearch.trim().toLowerCase();
            const filteredProducts = allProducts.filter((p) => {
              if (menuSectionFilter !== 'Все' && p.sectionRu !== menuSectionFilter) return false;
              if (q && !p.nameRu.toLowerCase().includes(q) && !p.sectionRu.toLowerCase().includes(q)) return false;
              return true;
            });

            return (
              <div className="space-y-4">
                <div className="qala-card p-4 space-y-3">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]" />
                    <input
                      type="text"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Поиск блюда для стоп-листа..."
                      className="qala-input pl-9 py-2 text-[14px]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sections.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setMenuSectionFilter(sec)}
                        className={`qala-chip px-3 py-1.5 text-[13px] ${
                          menuSectionFilter === sec ? 'qala-chip-active' : '!bg-[#FAF8F5]'
                        }`}
                      >
                        {sec}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="qala-card divide-y divide-[#E5DFD7]">
                  {filteredProducts.map((p) => {
                    const isPendingMod = p.moderationStatus === 'pending' || p.moderationStatus === 'rejected';
                    return (
                      <div key={p.id} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={p.image} alt={p.nameRu} className="w-12 h-12 rounded-[12px] object-cover shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[15px] font-semibold text-[#141414] truncate">{p.nameRu}</p>
                              <p className="text-[13px] text-[#6F6A63]">
                                {p.sectionRu} • {p.weightRu} • {formatTenge(p.price)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isPendingMod}
                            onClick={() => toggleProductStopList(p)}
                            className={`px-3.5 h-9 rounded-full text-[13px] font-bold transition-colors shrink-0 ${
                              isPendingMod
                                ? 'bg-[#F3EFEA] text-[#6F6A63] cursor-not-allowed'
                                : p.inStock
                                ? 'bg-[#16A34A]/15 text-[#16A34A] cursor-pointer'
                                : 'bg-[#DC2626]/15 text-[#DC2626] cursor-pointer'
                            }`}
                          >
                            {isPendingMod ? 'На модерации' : p.inStock ? 'В наличии' : 'В стоп-листе'}
                          </button>
                        </div>

                        {p.modifiers && p.modifiers.length > 0 && (
                          <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                            <span className="text-[#6F6A63] font-semibold mr-1">Варианты:</span>
                            {p.modifiers.map((grp, gi) =>
                              grp.options.map((opt, oi) => {
                                const isStopped = opt.labelRu.startsWith('⛔ ');
                                const cleanName = opt.labelRu.replace(/^⛔\s*/, '');
                                return (
                                  <button
                                    key={`${grp.id}-${opt.id}`}
                                    type="button"
                                    onClick={() => toggleModifierOptionStock(p, gi, oi)}
                                    className={`px-2.5 py-1 rounded-full border font-medium cursor-pointer ${
                                      isStopped
                                        ? 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30 line-through'
                                        : 'bg-[#FAF8F5] text-[#141414] border-[#ECE6DE]'
                                    }`}
                                  >
                                    {cleanName}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Narrow 58/80mm Thermal Receipt Preview & Print Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 backdrop-blur-xs flex items-center justify-center p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-[300px] bg-[#FFFFFF] rounded-[22px] border border-[#ECE6DE] p-4 shadow-2xl space-y-3 print:shadow-none print:border-0 print:rounded-none print:max-w-[72mm] print:p-2">
            <div className="flex items-center justify-between print:hidden">
              <span className="text-[13px] font-bold text-[#141414]">Чек сборки (58/80 мм)</span>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="w-7 h-7 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="font-mono text-[#000000] text-[12px] leading-snug border-t border-b border-dashed border-[#000000]/40 py-3 space-y-2">
              <div className="text-center space-y-0.5">
                <p className="font-bold text-[14px]">QALA</p>
                <p className="text-[11px]">{storeDetail?.nameRu || receiptOrder.storeNameRu}</p>
                <p className="text-[18px] font-extrabold pt-1">{receiptOrder.orderNumber}</p>
                <p className="text-[10px]">
                  {new Date(receiptOrder.createdAt).toLocaleString('ru-RU')}
                </p>
              </div>

              <div className="border-t border-dashed border-[#000000]/40 pt-2 space-y-1">
                {receiptOrder.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span>
                      {it.quantity} x {it.nameRu}
                    </span>
                    <span className="shrink-0">{formatTenge(it.price * it.quantity)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-[#000000]/40 pt-2 space-y-1 text-[11px]">
                <p>Приборы: {receiptOrder.cutleryCount} шт.</p>
                {receiptOrder.courierComment && <p>Комментарий: {receiptOrder.courierComment}</p>}
                <p>Оплата: {receiptOrder.paymentMethod === 'cash' ? 'НАЛИЧНЫЕ' : 'БЕЗНАЛ / KASPI'}</p>
              </div>

              <div className="border-t border-dashed border-[#000000]/40 pt-2 flex justify-between font-bold text-[14px]">
                <span>ИТОГО:</span>
                <span>{formatTenge(receiptOrder.subtotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="qala-btn-primary w-full py-2.5 text-[14px] print:hidden"
            >
              <Printer size={15} />
              <span>Печать чека</span>
            </button>
          </div>
        </div>
      )}

      {/* Cashier Shift Close / X-Report Modal */}
      {shiftModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-extrabold text-[#141414]">Сверка смены кассира</h3>
              <button
                type="button"
                onClick={() => setShiftModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] space-y-2.5 text-[14px]">
              <div className="flex justify-between">
                <span className="text-[#6F6A63]">Заказов в смену:</span>
                <span className="font-extrabold text-[#141414]">{shiftOrders.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F6A63]">Безнал / Kaspi:</span>
                <span className="font-bold text-[#141414]">{shiftCardCount} зак.</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#ECE6DE]">
                <span className="font-bold text-[#141414]">Наличных в кассе:</span>
                <span className="font-extrabold text-[#15803D]">{formatTenge(shiftCashTotal)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShiftModalOpen(false)}
              className="qala-btn-primary w-full py-2.5 text-[14px]"
            >
              Понятно
            </button>
          </div>
        </div>
      )}

      {/* Temporary Pause Modal */}
      {pauseModalOpen && storeDetail && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-extrabold text-[#141414]">Статус витрины</h3>
              <button
                type="button"
                onClick={() => setPauseModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="space-y-2">
              {!storeDetail.isOpen && (
                <button
                  type="button"
                  onClick={() => setStoreOpenState(true)}
                  className="qala-btn-primary w-full py-3 text-[14px]"
                >
                  ● Открыть приём заказов сейчас
                </button>
              )}
              <button
                type="button"
                onClick={() => setStoreOpenState(false, 30)}
                className="qala-btn-secondary w-full py-2.5 text-[14px] font-semibold"
              >
                Пауза 30 минут (аврал)
              </button>
              <button
                type="button"
                onClick={() => setStoreOpenState(false, 60)}
                className="qala-btn-secondary w-full py-2.5 text-[14px] font-semibold"
              >
                Пауза 60 минут
              </button>
              <button
                type="button"
                onClick={() => setStoreOpenState(false)}
                className="w-full py-2.5 rounded-[12px] bg-[#DC2626]/10 text-[#DC2626] text-[14px] font-bold cursor-pointer"
              >
                Закрыть смену
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Support Modal */}
      {supportOrder && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-[#141414]">
                Проблема по {supportOrder.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setSupportOrder(null)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            {supportSent ? (
              <div className="py-4 text-center space-y-2">
                <Check size={30} className="text-[#16A34A] mx-auto" />
                <p className="text-[14px] font-bold text-[#141414]">Обращение отправлено!</p>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch('/api/v1/leads', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      leadType: 'partner_support',
                      name: `${storeDetail?.nameRu || selectedSlug} (${supportOrder.orderNumber})`,
                      phone: 'cashier-screen',
                      city: 'Абай',
                      extra: supportReason,
                      comment: supportComment,
                    }),
                  });
                  setSupportSent(true);
                }}
                className="space-y-3"
              >
                <select
                  value={supportReason}
                  onChange={(e) => setSupportReason(e.target.value)}
                  className="qala-input"
                >
                  <option>Курьер задерживается</option>
                  <option>Нужна отмена заказа</option>
                  <option>Закончилась позиция — нужна замена</option>
                  <option>Другой вопрос</option>
                </select>
                <textarea
                  rows={2}
                  value={supportComment}
                  onChange={(e) => setSupportComment(e.target.value)}
                  placeholder="Кратко опишите проблему..."
                  className="qala-input resize-none"
                />
                <button type="submit" className="qala-btn-primary w-full py-2.5 text-[14px]">
                  Отправить в поддержку QALA
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar — ONLY Заказы & Стоп-лист */}
      <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#ECE6DE] px-2 pb-[env(safe-area-inset-bottom)] print:hidden">
        <div className="grid grid-cols-2 h-15">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'orders' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <div className="relative">
              <BellRing size={19} strokeWidth={tab === 'orders' ? 2.2 : 1.7} />
              {incomingCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {incomingCount}
                </span>
              )}
            </div>
            <span>Заказы</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('stoplist')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'stoplist' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <UtensilsCrossed size={19} strokeWidth={tab === 'stoplist' ? 2.2 : 1.7} />
            <span>Стоп-лист</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function CashierPage() {
  return (
    <StaffAccessGate role="cashier">
      <CashierScreenInner />
    </StaffAccessGate>
  );
}
