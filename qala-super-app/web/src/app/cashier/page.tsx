'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Camera,
  Check,
  Search,
  UtensilsCrossed,
  VolumeX,
  X,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { formatTenge } from '@/lib/format';
import type { Order, Product, Store } from '@/lib/types';

function playCashierChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // ignore autoplay restriction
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

  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseUntil, setPauseUntil] = useState<number | null>(null);
  const [liveNow, setLiveNow] = useState(() => Date.now());

  const [orderPrepMins, setOrderPrepMins] = useState<Record<string, number>>({});
  const [orderPhotos, setOrderPhotos] = useState<Record<string, string>>({});
  const [supportOrder, setSupportOrder] = useState<Order | null>(null);
  const [supportReason, setSupportReason] = useState('Курьер задерживается');
  const [supportComment, setSupportComment] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  const [menuSearch, setMenuSearch] = useState('');
  const [menuSectionFilter, setMenuSectionFilter] = useState('Все');

  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search).get('store');
      if (sp) setSelectedSlug(sp);
    } catch {
      // ignore
    }
  }, []);

  const loadStoreAndOrders = useCallback(async (slug: string) => {
    const [stRes, ordRes] = await Promise.all([
      fetch(`/api/v1/stores/${encodeURIComponent(slug)}`),
      fetch(`/api/v1/orders?storeSlug=${encodeURIComponent(slug)}`),
    ]);
    if (stRes.ok) {
      const detail: Store & { products: Product[] } = await stRes.json();
      setStoreDetail(detail);
    }
    if (ordRes.ok) {
      const nextOrders: Order[] = await ordRes.json();
      setOrders(nextOrders);
      const nextCreated = new Set(nextOrders.filter((o) => o.status === 'created').map((o) => o.id));
      if (prevCreatedIdsRef.current !== null && soundEnabled) {
        for (const id of nextCreated) {
          if (!prevCreatedIdsRef.current.has(id)) {
            playCashierChime();
            break;
          }
        }
      }
      prevCreatedIdsRef.current = nextCreated;
    }
  }, [soundEnabled]);

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Store[]) => {
        setStores(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setLiveNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    prevCreatedIdsRef.current = null;
    void loadStoreAndOrders(selectedSlug);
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
    await fetch(`/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOpen: open }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const changeOrderStatus = async (orderId: string, status: string, prepMins?: number) => {
    await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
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
    await fetch(`/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inStock: !p.inStock }),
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
    await fetch(`/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modifiers: nextGroups }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const incomingCount = orders.filter((o) => o.status === 'created').length;
  const inProgressCount = orders.filter((o) => ['created', 'confirmed', 'preparing', 'on_the_way'].includes(o.status)).length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;

  return (
    <div className="min-h-dvh bg-[#FAF8F5] overflow-x-hidden pb-24 lg:pb-0 lg:flex">
      {/* Desktop Sidebar — Cashier ONLY (Zero Owner links/buttons) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[260px] lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] bg-[#FFFFFF] border-r border-[#E5DFD7]">
        <div className="p-4 border-b border-[#E5DFD7] space-y-3">
          <QalaLogo size="sm" subtitle="Экран кассира" />
          <select
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="w-full h-9 px-3 rounded-xl bg-[#FAF8F5] text-[13px] font-bold text-[#141414] border border-[#E5DFD7] focus:border-[#141414] truncate cursor-pointer"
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
            className={`w-full px-3 py-2.5 rounded-xl text-[13.5px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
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
            className={`w-full px-3 py-2.5 rounded-xl text-[13.5px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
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
        </nav>

        <div className="p-3 border-t border-[#E5DFD7] bg-[#FAF8F5]/70">
          <div className="p-2.5 rounded-2xl bg-[#FFFFFF] border border-[#E5DFD7]">
            <p className="text-[12.5px] font-extrabold text-[#141414]">Кассир</p>
            <p className="text-[11px] text-[#6F6A63]">Только заказы и стоп-лист</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex items-center justify-between px-6 h-[64px] bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7] sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[18px] font-extrabold text-[#141414] truncate">
              {tab === 'orders' ? 'Входящие заказы' : 'Стоп-лист заведения'}
            </h1>
            <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] text-[11.5px] font-semibold text-[#6F6A63]">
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
                  ? 'bg-[#FFFFFF] text-[#141414] border-[#E5DFD7]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#E5DFD7]'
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
        <header className="lg:hidden sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
          <div className="qala-container py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2.5 min-w-0">
              <QalaLogo size="sm" subtitle="Экран кассира" />
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="h-9 px-3 rounded-2xl bg-[#F3EFEA] text-[13px] font-bold text-[#141414] border border-[#E5DFD7] min-w-0 max-w-[185px] truncate cursor-pointer"
              >
                {stores.map((st) => (
                  <option key={st.slug} value={st.slug}>
                    {st.nameRu}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-[#F59E0B]/15 text-[#B45309] border border-[#F59E0B]/40 text-[12px] font-bold">
                Кассир
              </span>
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
                  className="relative w-8 h-8 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] inline-flex items-center justify-center cursor-pointer"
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
            <div className="rounded-[16px] bg-[#141414] text-[#FFFFFF] px-4 py-3 flex items-center justify-between gap-3 border-2 border-[#F59E0B] animate-pulse">
              <div className="flex items-center gap-2.5">
                <BellRing size={18} className="text-[#F59E0B] shrink-0" />
                <span className="text-[13.5px] font-bold">
                  Новый заказ ({incomingCount})! Примите в работу
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="px-3.5 py-1.5 rounded-full bg-[#F59E0B] text-[#141414] text-[12px] font-bold shrink-0 cursor-pointer"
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
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F3EFEA] border border-[#E5DFD7]">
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
                    return (
                      <div key={ord.id} className="qala-card p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[17px] font-extrabold text-[#141414]">
                              {ord.orderNumber}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSupportOrder(ord);
                                  setSupportReason('Курьер задерживается');
                                  setSupportComment('');
                                  setSupportSent(false);
                                }}
                                title="Проблема с заказом — написать в поддержку QALA"
                                className="w-7 h-7 rounded-full bg-[#FAF8F5] border border-[#E5DFD7] flex items-center justify-center text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                              >
                                <AlertTriangle size={13} strokeWidth={1.75} />
                              </button>
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold ${
                                  ord.status === 'created'
                                    ? 'bg-[#141414] text-[#FFFFFF]'
                                    : ord.status === 'cooking'
                                    ? 'bg-[#F59E0B]/15 text-[#B45309]'
                                    : ord.status === 'delivered'
                                    ? 'bg-[#16A34A]/15 text-[#16A34A]'
                                    : 'bg-[#F3EFEA] text-[#6F6A63]'
                                }`}
                              >
                                {ord.status.toUpperCase()}
                              </span>
                            </div>
                          </div>

                          <div className="text-[13px] text-[#6F6A63]">
                            Приборов: {ord.cutleryCount} шт.{' '}
                            {ord.courierComment && `• «${ord.courierComment}»`}
                          </div>

                          <div className="border-t border-b border-[#F3EFEA] py-2.5 space-y-1.5 text-[13.5px]">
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
                            <span>Сумма заказа</span>
                            <span>{formatTenge(ord.subtotal)}</span>
                          </div>

                          {photoUrl && (
                            <div className="rounded-[12px] bg-[#FAF8F5] border border-[#E5DFD7] p-2 flex items-center gap-2.5">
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
                              <span className="text-[11.5px] font-semibold text-[#6F6A63]">Готовность:</span>
                              <div className="flex items-center gap-1">
                                {[10, 15, 25, 40].map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setOrderPrepMins((prev) => ({ ...prev, [ord.id]: m }))}
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                                      chosenPrep === m
                                        ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                                        : 'bg-[#FAF8F5] text-[#6F6A63] border-[#E5DFD7]'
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
                                onClick={() => changeOrderStatus(ord.id, 'cancelled')}
                                className="qala-btn-secondary flex-1 py-2.5 text-[13px] text-[#DC2626]"
                              >
                                Отменить
                              </button>
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(ord.id, 'cooking', chosenPrep)}
                                className="qala-btn-primary flex-1 py-2.5 text-[13px]"
                              >
                                Принять ({chosenPrep} м)
                              </button>
                            </div>
                          </div>
                        )}

                        {ord.status === 'cooking' && (
                          <div className="space-y-2">
                            <label className="w-full py-2 px-3 rounded-[11px] bg-[#FAF8F5] border border-dashed border-[#D7D0C6] hover:border-[#141414] text-[12.5px] font-semibold text-[#141414] flex items-center justify-center gap-1.5 cursor-pointer">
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
                            <button
                              type="button"
                              onClick={() => changeOrderStatus(ord.id, 'on_the_way')}
                              className="qala-btn-primary w-full py-2.5 text-[13px]"
                            >
                              Передать курьеру →
                            </button>
                          </div>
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
                      className="qala-input pl-9 py-2 text-[13.5px]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sections.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setMenuSectionFilter(sec)}
                        className={`qala-chip px-3 py-1.5 text-[12.5px] ${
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
                            <img src={p.image} alt={p.nameRu} className="w-12 h-12 rounded-[10px] object-cover shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[15px] font-semibold text-[#141414] truncate">{p.nameRu}</p>
                              <p className="text-[12.5px] text-[#6F6A63]">
                                {p.sectionRu} • {p.weightRu} • {formatTenge(p.price)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isPendingMod}
                            onClick={() => toggleProductStopList(p)}
                            className={`px-3.5 h-9 rounded-full text-[12.5px] font-bold transition-colors shrink-0 ${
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
                          <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11.5px]">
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
                                        : 'bg-[#FAF8F5] text-[#141414] border-[#E5DFD7]'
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

      {/* Temporary Pause Modal */}
      {pauseModalOpen && storeDetail && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7] p-5 space-y-4 shadow-2xl">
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
                className="qala-btn-secondary w-full py-2.5 text-[13.5px] font-semibold"
              >
                Пауза 30 минут (аврал)
              </button>
              <button
                type="button"
                onClick={() => setStoreOpenState(false, 60)}
                className="qala-btn-secondary w-full py-2.5 text-[13.5px] font-semibold"
              >
                Пауза 60 минут
              </button>
              <button
                type="button"
                onClick={() => setStoreOpenState(false)}
                className="w-full py-2.5 rounded-[12px] bg-[#DC2626]/10 text-[#DC2626] text-[13.5px] font-bold cursor-pointer"
              >
                Закрыть смену
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Support Modal */}
      {supportOrder && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7] p-5 space-y-4 shadow-2xl">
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
      <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E5DFD7] px-2 pb-[env(safe-area-inset-bottom)]">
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
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[9.5px] font-extrabold flex items-center justify-center">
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
