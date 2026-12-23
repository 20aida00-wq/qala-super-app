'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  Check,
  Copy,
  Download,
  Plus,
  Printer,
  QrCode,
  Search,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { formatTenge } from '@/lib/format';
import type { Order, Product, Store } from '@/lib/types';

function playPartnerChime() {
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
    // Browser autoplay policy may block until user interacts
  }
}

function PartnerCabinetPageInner() {
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('dodo-pizza');
  const [storeDetail, setStoreDetail] = useState<(Store & { products: Product[] }) | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<'orders' | 'crm' | 'menu' | 'payouts' | 'qr'>('orders');
  const [qrCopied, setQrCopied] = useState(false);
  const [crmQuery, setCrmQuery] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCreatedIdsRef = useRef<Set<string> | null>(null);

  // New menu item form
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState('Популярное');
  const [newWeight, setNewWeight] = useState('350 г');
  const [newPrice, setNewPrice] = useState('2490');
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});

  const loadStoreAndOrders = useCallback(async (slug: string) => {
    const [stRes, ordRes] = await Promise.all([
      fetch(`/api/v1/stores/${encodeURIComponent(slug)}`),
      fetch(`/api/v1/orders?storeSlug=${encodeURIComponent(slug)}`),
    ]);
    if (stRes.ok) {
      const detail = await stRes.json();
      setStoreDetail(detail);
      const priceMap: Record<string, string> = {};
      for (const p of detail.products || []) {
        priceMap[p.id] = String(p.price);
      }
      setEditingPrices(priceMap);
    }
    if (ordRes.ok) {
      const list: Order[] = await ordRes.json();
      setOrders(list);
      const createdIds = new Set(list.filter((o) => o.status === 'created').map((o) => o.id));
      if (prevCreatedIdsRef.current !== null && soundEnabled) {
        for (const id of createdIds) {
          if (!prevCreatedIdsRef.current.has(id)) {
            playPartnerChime();
            break;
          }
        }
      }
      prevCreatedIdsRef.current = createdIds;
    }
  }, [soundEnabled]);

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => r.json())
      .then((list: Store[]) => setStores(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    prevCreatedIdsRef.current = null;
    void loadStoreAndOrders(selectedSlug);
  }, [selectedSlug, loadStoreAndOrders]);

  // Real-time incoming order polling every 3s
  useEffect(() => {
    const interval = setInterval(() => {
      void loadStoreAndOrders(selectedSlug);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedSlug, loadStoreAndOrders]);

  const updateOrderStatus = async (orderId: string, status: string) => {
    await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleStoreOpen = async () => {
    if (!storeDetail) return;
    await fetch(`/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOpen: !storeDetail.isOpen }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleProductStopList = async (product: Product) => {
    await fetch(`/api/v1/partner/products/${encodeURIComponent(product.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inStock: !product.inStock }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const saveProductPrice = async (productId: string) => {
    const num = Number(editingPrices[productId]);
    if (!num || num < 0) return;
    await fetch(`/api/v1/partner/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ price: num }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await fetch('/api/v1/partner/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeSlug: selectedSlug,
        sectionRu: newSection,
        nameRu: newName.trim(),
        weightRu: newWeight,
        price: Number(newPrice) || 1990,
        image: storeDetail?.image || '/images/food-pizza.jpg',
      }),
    });
    setNewName('');
    await loadStoreAndOrders(selectedSlug);
  };

  const incomingCount = orders.filter((o) => o.status === 'created').length;
  const completedOrders = useMemo(
    () => orders.filter((o) => o.status !== 'cancelled'),
    [orders]
  );
  const cancelledCount = orders.filter((o) => o.status === 'cancelled').length;
  const grossSales = completedOrders.reduce((s, o) => s + o.subtotal, 0);
  const avgCheck = completedOrders.length > 0 ? Math.round(grossSales / completedOrders.length) : 0;
  const commission = Math.round(grossSales * 0.15);
  const netPayout = grossSales - commission;

  const topDishes = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const ord of completedOrders) {
      for (const it of ord.items || []) {
        const key = it.nameRu || it.productId;
        const prev = map.get(key) || { name: key, qty: 0, revenue: 0 };
        prev.qty += it.quantity;
        prev.revenue += it.price * it.quantity;
        map.set(key, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [completedOrders]);

  const paymentBreakdown = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {
      kaspi: { count: 0, total: 0 },
      card: { count: 0, total: 0 },
      cash: { count: 0, total: 0 },
    };
    for (const ord of completedOrders) {
      const m = ord.paymentMethod || 'kaspi';
      if (!map[m]) map[m] = { count: 0, total: 0 };
      map[m].count += 1;
      map[m].total += ord.subtotal;
    }
    return map;
  }, [completedOrders]);

  const customersCrm = useMemo(() => {
    const map = new Map<
      string,
      { phone: string; ordersCount: number; ltv: number; lastOrderAt: string; lastOrderNum: string }
    >();
    for (const ord of completedOrders) {
      const phone = ord.userPhone || 'Гость';
      const prev = map.get(phone) || {
        phone,
        ordersCount: 0,
        ltv: 0,
        lastOrderAt: ord.createdAt,
        lastOrderNum: ord.orderNumber,
      };
      prev.ordersCount += 1;
      prev.ltv += ord.subtotal;
      if (ord.createdAt > prev.lastOrderAt) {
        prev.lastOrderAt = ord.createdAt;
        prev.lastOrderNum = ord.orderNumber;
      }
      map.set(phone, prev);
    }
    const q = crmQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (c) =>
          !q ||
          c.phone.toLowerCase().includes(q) ||
          c.lastOrderNum.toLowerCase().includes(q)
      )
      .sort((a, b) => b.ltv - a.ltv);
  }, [completedOrders, crmQuery]);

  const exportSalesCsv = () => {
    const rows = [
      ['Номер заказа', 'Телефон', 'Статус', 'Оплата', 'Подытог (₸)', 'Итого (₸)', 'Дата'],
      ...orders.map((o) => [
        o.orderNumber,
        o.userPhone,
        o.status,
        o.paymentMethod,
        String(o.subtotal),
        String(o.total),
        o.createdAt,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qala-sales-${selectedSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5]">
      {/* Partner Tablet Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
        <div className="qala-container h-[68px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <QalaLogo size="sm" subtitle="Кабинет партнёра" />
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="h-10 px-3 rounded-[11px] bg-[#F3EFEA] text-[13.5px] font-semibold text-[#141414] border border-[#E5DFD7] focus:border-[#141414]"
            >
              {stores.map((st) => (
                <option key={st.slug} value={st.slug}>
                  {st.nameRu}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playPartnerChime();
              }}
              className={`px-3 py-2 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                soundEnabled
                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#E5DFD7]'
              }`}
              title="Звуковой сигнал новых заказов"
            >
              {soundEnabled ? <Volume2 size={15} strokeWidth={1.6} /> : <VolumeX size={15} strokeWidth={1.6} />}
              <span className="hidden sm:inline">{soundEnabled ? 'Звук вкл' : 'Без звука'}</span>
            </button>

            {storeDetail && (
              <button
                type="button"
                onClick={toggleStoreOpen}
                className={`px-3.5 py-2 rounded-full text-[12.5px] font-bold cursor-pointer ${
                  storeDetail.isOpen
                    ? 'bg-[#16A34A]/15 text-[#16A34A]'
                    : 'bg-[#DC2626]/15 text-[#DC2626]'
                }`}
              >
                {storeDetail.isOpen ? '● Открыто' : '● На паузе (Закрыто)'}
              </button>
            )}

            <Link href="/ru" className="qala-btn-secondary px-3.5 py-2 text-[12.5px]">
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>На витрину</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="qala-container py-6 space-y-6">
        {incomingCount > 0 && (
          <div className="rounded-[16px] bg-[#141414] text-[#FFFFFF] px-4 py-3 flex items-center justify-between gap-3 border-2 border-[#F59E0B] animate-pulse">
            <div className="flex items-center gap-2.5">
              <BellRing size={18} className="text-[#F59E0B] shrink-0" />
              <span className="text-[14px] font-bold">
                Новый заказ на кухню ({incomingCount})! Примите в работу
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="px-3.5 py-1.5 rounded-full bg-[#F59E0B] text-[#141414] text-[12.5px] font-bold shrink-0 cursor-pointer"
            >
              Открыть
            </button>
          </div>
        )}
        {/* Top Sales KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-[16px] bg-[#141414] text-[#FFFFFF] p-4">
            <span className="text-[12px] text-[#FFFFFF]/70">Выручка (продажи)</span>
            <p className="text-[22px] font-extrabold mt-1">{formatTenge(grossSales)}</p>
          </div>
          <div className="qala-card p-4">
            <span className="text-[12px] text-[#6F6A63]">Заказов выполнено / в работе</span>
            <p className="text-[22px] font-extrabold text-[#141414] mt-1">
              {completedOrders.length}{' '}
              {cancelledCount > 0 && (
                <span className="text-[12px] font-semibold text-[#DC2626]">
                  ({cancelledCount} отмен)
                </span>
              )}
            </p>
          </div>
          <div className="qala-card p-4">
            <span className="text-[12px] text-[#6F6A63]">Средний чек</span>
            <p className="text-[22px] font-extrabold text-[#141414] mt-1">{formatTenge(avgCheck)}</p>
          </div>
          <div className="qala-card p-4">
            <span className="text-[12px] text-[#6F6A63]">Уникальных клиентов</span>
            <p className="text-[22px] font-extrabold text-[#141414] mt-1">{customersCrm.length}</p>
          </div>
        </div>

        {/* Section Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'orders' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <BellRing size={15} strokeWidth={1.5} />
            <span>Входящие заказы ({incomingCount} новых / {orders.length} всего)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('crm')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'crm' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <BarChart3 size={15} strokeWidth={1.5} />
            <span>CRM и продажи</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'menu' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <UtensilsCrossed size={15} strokeWidth={1.5} />
            <span>Стоп-лист и меню ({storeDetail?.products?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('payouts')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'payouts' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <Wallet size={15} strokeWidth={1.5} />
            <span>История выплат</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'qr' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <QrCode size={15} strokeWidth={1.5} />
            <span>QR-плакат</span>
          </button>
        </div>

        {/* TAB: CRM & SALES ANALYTICS */}
        {tab === 'crm' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top Selling Dishes */}
              <div className="qala-card p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-bold text-[#141414]">Топ-5 продаваемых позиций</h3>
                  <button
                    type="button"
                    onClick={exportSalesCsv}
                    className="qala-btn-secondary px-3 py-1.5 text-[12px]"
                  >
                    <Download size={14} strokeWidth={1.6} />
                    <span>Экспорт CSV</span>
                  </button>
                </div>
                {topDishes.length === 0 ? (
                  <p className="text-[13px] text-[#6F6A63]">Пока нет завершённых продаж.</p>
                ) : (
                  <div className="space-y-2.5">
                    {topDishes.map((d) => {
                      const pct = grossSales > 0 ? Math.max(8, Math.round((d.revenue / grossSales) * 100)) : 0;
                      return (
                        <div key={d.name} className="space-y-1">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="font-semibold text-[#141414] truncate pr-2">
                              {d.name} ({d.qty} шт.)
                            </span>
                            <span className="font-bold text-[#141414] shrink-0">
                              {formatTenge(d.revenue)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#F3EFEA] overflow-hidden">
                            <div className="h-full bg-[#141414] rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Payment Methods Breakdown */}
              <div className="qala-card p-5 space-y-3.5">
                <h3 className="text-[16px] font-bold text-[#141414]">Продажи по способам оплаты</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'kaspi', label: 'Kaspi Pay / QR' },
                    { key: 'card', label: 'Банковская карта' },
                    { key: 'cash', label: 'Наличные' },
                  ].map((pm) => {
                    const stat = paymentBreakdown[pm.key] || { count: 0, total: 0 };
                    return (
                      <div key={pm.key} className="p-3.5 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] space-y-1">
                        <p className="text-[12px] text-[#6F6A63] font-medium">{pm.label}</p>
                        <p className="text-[17px] font-extrabold text-[#141414]">{formatTenge(stat.total)}</p>
                        <p className="text-[11.5px] text-[#6F6A63]">{stat.count} заказов</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Customers CRM Table */}
            <div className="qala-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <h3 className="text-[16px] font-bold text-[#141414]">
                    База клиентов и повторные покупки ({customersCrm.length})
                  </h3>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={15} strokeWidth={1.6} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]" />
                  <input
                    type="text"
                    value={crmQuery}
                    onChange={(e) => setCrmQuery(e.target.value)}
                    placeholder="Поиск по телефону или №..."
                    className="qala-input pl-9 py-2 text-[13px]"
                  />
                </div>
              </div>

              {customersCrm.length === 0 ? (
                <p className="text-[13px] text-[#6F6A63] py-4 text-center">Клиенты не найдены.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E5DFD7] text-[#6F6A63]">
                        <th className="py-2.5 pr-4 font-semibold">Телефон клиента</th>
                        <th className="py-2.5 pr-4 font-semibold">Заказов</th>
                        <th className="py-2.5 pr-4 font-semibold">Общая сумма (LTV)</th>
                        <th className="py-2.5 font-semibold">Последний заказ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DFD7]">
                      {customersCrm.map((c) => (
                        <tr key={c.phone}>
                          <td className="py-2.5 pr-4 font-semibold text-[#141414]">{c.phone}</td>
                          <td className="py-2.5 pr-4 text-[#141414]">{c.ordersCount}</td>
                          <td className="py-2.5 pr-4 font-bold text-[#141414]">{formatTenge(c.ltv)}</td>
                          <td className="py-2.5 text-[#6F6A63]">{c.lastOrderNum}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: INCOMING ORDERS */}
        {tab === 'orders' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.length === 0 ? (
              <div className="col-span-full qala-card p-10 text-center text-[#6F6A63]">
                Пока нет заказов для выбранного заведения. Оформите заказ на витрине, и он мгновенно появится здесь со звуковым сигналом!
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="qala-card p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[17px] font-extrabold text-[#141414]">
                        {ord.orderNumber}
                      </span>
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

                    <div className="text-[13px] text-[#6F6A63]">
                      Клиент: <strong className="text-[#141414]">{ord.userName}</strong> ({ord.userPhone})
                      <br />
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
                      <span>Сумма кухни</span>
                      <span>{formatTenge(ord.subtotal)}</span>
                    </div>
                  </div>

                  {ord.status === 'created' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'cooking')}
                        className="qala-btn-primary flex-1 py-2.5 text-[13.5px]"
                      >
                        <Check size={16} strokeWidth={2} />
                        <span>Принять («Готовим»)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'cancelled')}
                        className="px-3.5 py-2.5 rounded-[12px] border border-[#DC2626]/40 text-[#DC2626] hover:bg-[#DC2626] hover:text-[#FFFFFF] text-[13px] font-semibold cursor-pointer"
                      >
                        <X size={16} strokeWidth={1.75} />
                      </button>
                    </div>
                  )}

                  {ord.status === 'cooking' && (
                    <Link
                      href="/courier"
                      className="qala-btn-secondary w-full py-2.5 text-[13px] text-center"
                    >
                      Готово к выдаче → Открыть Модуль курьера
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: STOP-LIST & MENU PRICE EDITOR */}
        {tab === 'menu' && storeDetail && (
          <div className="space-y-6">
            {/* Add New Dish Form */}
            <form onSubmit={handleAddDish} className="qala-card p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Название позиции</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Например: Пицца Маргарита Гурмэ"
                  className="qala-input"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Раздел</label>
                <input
                  type="text"
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value)}
                  className="qala-input"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Цена (₸)</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="qala-input"
                />
              </div>
              <button type="submit" className="qala-btn-primary h-[42px] px-4 text-[13.5px]">
                <Plus size={16} strokeWidth={1.75} />
                <span>Добавить в меню</span>
              </button>
            </form>

            {/* Product List with Stop-List Switch & Inline Price Update */}
            <div className="qala-card divide-y divide-[#E5DFD7]">
              {storeDetail.products?.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={p.image}
                      alt={p.nameRu}
                      className={`w-13 h-13 rounded-[11px] object-cover ${!p.inStock ? 'grayscale opacity-50' : ''}`}
                    />
                    <div>
                      <p className="text-[15px] font-bold text-[#141414]">{p.nameRu}</p>
                      <p className="text-[12.5px] text-[#6F6A63]">
                        {p.sectionRu} • {p.weightRu}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={editingPrices[p.id] ?? p.price}
                        onChange={(e) =>
                          setEditingPrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-24 h-9 px-2.5 rounded-[10px] bg-[#F3EFEA] text-[13.5px] font-semibold text-[#141414]"
                      />
                      <button
                        type="button"
                        onClick={() => saveProductPrice(p.id)}
                        className="qala-btn-secondary h-9 px-3 text-[12.5px]"
                      >
                        Сохранить ₸
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleProductStopList(p)}
                      className={`px-3.5 h-9 rounded-full text-[12.5px] font-bold cursor-pointer transition-colors ${
                        p.inStock
                          ? 'bg-[#16A34A]/15 text-[#16A34A]'
                          : 'bg-[#DC2626]/15 text-[#DC2626]'
                      }`}
                    >
                      {p.inStock ? 'В наличии' : 'В стоп-листе'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PAYOUT HISTORY */}
        {tab === 'payouts' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="qala-card p-5">
              <span className="text-[12.5px] text-[#6F6A63]">Валовая выручка заказов</span>
              <p className="text-[26px] font-extrabold text-[#141414] mt-1">{formatTenge(grossSales)}</p>
            </div>
            <div className="qala-card p-5">
              <span className="text-[12.5px] text-[#6F6A63]">Комиссия платформы QALA (15%)</span>
              <p className="text-[26px] font-extrabold text-[#6F6A63] mt-1">−{formatTenge(commission)}</p>
            </div>
            <div className="rounded-[16px] border border-[#141414] p-5 bg-[#141414] text-[#FFFFFF]">
              <span className="text-[12.5px] text-[#FFFFFF]/70">К выплате на расчётный счёт ИП/ТОО</span>
              <p className="text-[26px] font-extrabold mt-1">{formatTenge(netPayout)}</p>
            </div>
          </div>
        )}

        {/* TAB 4: PRINTABLE QR POSTER GENERATOR */}
        {tab === 'qr' && (() => {
          const origin =
            typeof window !== 'undefined' ? window.location.origin : 'https://qala-super-app.vercel.app';
          const storeUrl = `${origin}/ru/store/${selectedSlug}`;
          const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(storeUrl)}`;
          return (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start">
              {/* Printable A5/Table-tent Poster Preview */}
              <div className="rounded-[24px] border-2 border-[#141414] bg-[#FAF8F5] p-8 sm:p-10 text-center space-y-5 shadow-[0_12px_36px_rgba(20,20,20,0.06)] print:shadow-none print:border print:mx-auto">
                <div className="flex justify-center">
                  <QalaLogo size="lg" />
                </div>

                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold tracking-wide uppercase">
                    Бесплатная доставка 0 ₸ в QALA
                  </span>
                  <h2 className="text-[26px] sm:text-[30px] font-extrabold tracking-tight text-[#141414] pt-2">
                    {storeDetail?.nameRu || selectedSlug}
                  </h2>
                  <p className="text-[14px] text-[#6F6A63] max-w-md mx-auto">
                    Наведите камеру телефона на QR-код, чтобы открыть меню и заказать доставку без комиссии
                  </p>
                </div>

                <div className="inline-flex flex-col items-center p-5 rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrImgUrl}
                    alt={`QR меню ${storeDetail?.nameRu || selectedSlug}`}
                    width={240}
                    height={240}
                    className="w-[220px] h-[220px] sm:w-[240px] sm:h-[240px] object-contain rounded-[12px]"
                  />
                  <span className="mt-3 text-[12px] font-semibold text-[#6F6A63] break-all max-w-[260px]">
                    {storeUrl}
                  </span>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[12.5px] font-semibold text-[#141414]">
                  <span className="px-3 py-1.5 rounded-full bg-[#F3EFEA] border border-[#E5DFD7]">
                    Kaspi QR • Карта
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-[#F3EFEA] border border-[#E5DFD7]">
                    Доставка по г. Абай — 0 ₸
                  </span>
                </div>
              </div>

              {/* Actions Sidebar */}
              <div className="qala-card p-5 space-y-4 print:hidden">
                <div>
                  <h3 className="text-[16px] font-bold text-[#141414]">Тейбл-тент и наклейка на витрину</h3>
                  <p className="text-[13px] text-[#6F6A63] mt-1 leading-relaxed">
                    Распечатайте этот плакат и поставьте на кассу или входную дверь, чтобы гости заказывали напрямую через QALA с бесплатной доставкой 0 ₸.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="qala-btn-primary w-full py-3.5 text-[14.5px]"
                >
                  <Printer size={17} strokeWidth={1.75} />
                  <span>Распечатать плакат</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(storeUrl);
                    setQrCopied(true);
                    setTimeout(() => setQrCopied(false), 2000);
                  }}
                  className="qala-btn-secondary w-full py-3 text-[14px]"
                >
                  {qrCopied ? (
                    <>
                      <Check size={16} strokeWidth={1.8} />
                      <span>Ссылка скопирована!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} strokeWidth={1.75} />
                      <span>Скопировать ссылку</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

export default function PartnerCabinetPage() {
  return (
    <StaffAccessGate role="partner">
      <PartnerCabinetPageInner />
    </StaffAccessGate>
  );
}
