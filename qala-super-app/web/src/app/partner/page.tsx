'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  Check,
  Clock,
  Copy,
  Download,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  QrCode,
  Search,
  Star,
  TrendingUp,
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
  const [qrFormat, setQrFormat] = useState<'a4' | 'a5' | 'sticker' | 'qr-only'>('a5');
  const [crmQuery, setCrmQuery] = useState('');
  const [crmPeriod, setCrmPeriod] = useState<'today' | '7d' | '30d' | 'all'>('all');
  const [crmSegment, setCrmSegment] = useState<'all' | 'vip' | 'regular' | 'new' | 'sleeping'>('all');
  const [selectedCustomerPhone, setSelectedCustomerPhone] = useState<string | null>(null);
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

  const [nowTs] = useState(() => Date.now());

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

  // Period-filtered CRM orders
  const crmOrders = useMemo(() => {
    if (crmPeriod === 'all') return orders;
    const todayStr = new Date(nowTs).toISOString().slice(0, 10);
    const daysMs = crmPeriod === '7d' ? 7 * 86400000 : crmPeriod === '30d' ? 30 * 86400000 : 0;
    return orders.filter((o) => {
      if (crmPeriod === 'today') return (o.createdAt || '').slice(0, 10) === todayStr;
      const t = new Date(o.createdAt).getTime();
      return Number.isFinite(t) && nowTs - t <= daysMs;
    });
  }, [orders, crmPeriod, nowTs]);

  const crmCompletedOrders = useMemo(
    () => crmOrders.filter((o) => o.status !== 'cancelled'),
    [crmOrders]
  );
  const crmCancelledCount = crmOrders.filter((o) => o.status === 'cancelled').length;
  const crmCancelRate =
    crmOrders.length > 0 ? Math.round((crmCancelledCount / crmOrders.length) * 100) : 0;
  const crmGrossSales = crmCompletedOrders.reduce((s, o) => s + o.subtotal, 0);
  const crmAvgCheck =
    crmCompletedOrders.length > 0 ? Math.round(crmGrossSales / crmCompletedOrders.length) : 0;

  const crmRatedOrders = useMemo(
    () => crmOrders.filter((o) => typeof o.ratingStore === 'number' && o.ratingStore > 0),
    [crmOrders]
  );
  const crmAvgRating = useMemo(() => {
    if (crmRatedOrders.length === 0) return null;
    const sum = crmRatedOrders.reduce((s, o) => s + (o.ratingStore || 0), 0);
    return (sum / crmRatedOrders.length).toFixed(1);
  }, [crmRatedOrders]);

  const crmTopDishes = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const ord of crmCompletedOrders) {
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
  }, [crmCompletedOrders]);

  const crmPaymentBreakdown = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {
      kaspi: { count: 0, total: 0 },
      card: { count: 0, total: 0 },
      apple_pay: { count: 0, total: 0 },
    };
    for (const ord of crmCompletedOrders) {
      const m = ord.paymentMethod || 'kaspi';
      if (!map[m]) map[m] = { count: 0, total: 0 };
      map[m].count += 1;
      map[m].total += ord.subtotal;
    }
    return map;
  }, [crmCompletedOrders]);

  // 7-day revenue chart
  const dailyRevenue = useMemo(() => {
    const days: Array<{ dateKey: string; label: string; revenue: number; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(nowTs - i * 86400000);
      const dateKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
      days.push({ dateKey, label, revenue: 0, count: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.dateKey, d]));
    for (const ord of completedOrders) {
      const key = (ord.createdAt || '').slice(0, 10);
      const entry = dayMap.get(key);
      if (entry) {
        entry.revenue += ord.subtotal;
        entry.count += 1;
      }
    }
    return days;
  }, [completedOrders, nowTs]);

  // Peak hours distribution (2h buckets)
  const hourlyLoad = useMemo(() => {
    const buckets = [
      { label: '08–10', from: 8, to: 10, count: 0 },
      { label: '10–12', from: 10, to: 12, count: 0 },
      { label: '12–14', from: 12, to: 14, count: 0 },
      { label: '14–16', from: 14, to: 16, count: 0 },
      { label: '16–18', from: 16, to: 18, count: 0 },
      { label: '18–20', from: 18, to: 20, count: 0 },
      { label: '20–22', from: 20, to: 22, count: 0 },
      { label: '22–00', from: 22, to: 24, count: 0 },
    ];
    for (const ord of crmCompletedOrders) {
      const hr = new Date(ord.createdAt).getHours();
      if (!Number.isFinite(hr)) continue;
      const b = buckets.find((x) => hr >= x.from && hr < x.to);
      if (b) b.count += 1;
    }
    return buckets;
  }, [crmCompletedOrders]);

  type CrmSegment = 'vip' | 'regular' | 'new' | 'sleeping';
  const allCustomersCrm = useMemo(() => {
    const map = new Map<
      string,
      {
        phone: string;
        name: string;
        ordersCount: number;
        ltv: number;
        avgCheck: number;
        lastOrderAt: string;
        lastOrderNum: string;
        favoriteDish: string;
        segment: CrmSegment;
        orders: Order[];
        dishCounts: Record<string, number>;
      }
    >();
    for (const ord of crmCompletedOrders) {
      const phone = ord.userPhone || 'Гость';
      const prev = map.get(phone) || {
        phone,
        name: ord.userName || 'Клиент',
        ordersCount: 0,
        ltv: 0,
        avgCheck: 0,
        lastOrderAt: ord.createdAt,
        lastOrderNum: ord.orderNumber,
        favoriteDish: '—',
        segment: 'new' as CrmSegment,
        orders: [],
        dishCounts: {},
      };
      prev.ordersCount += 1;
      prev.ltv += ord.subtotal;
      if (ord.userName && prev.name === 'Клиент') prev.name = ord.userName;
      prev.orders.push(ord);
      for (const it of ord.items || []) {
        const dName = it.nameRu || it.productId;
        prev.dishCounts[dName] = (prev.dishCounts[dName] || 0) + it.quantity;
      }
      if (ord.createdAt > prev.lastOrderAt) {
        prev.lastOrderAt = ord.createdAt;
        prev.lastOrderNum = ord.orderNumber;
      }
      map.set(phone, prev);
    }

    return Array.from(map.values())
      .map((c) => {
        const avg = c.ordersCount > 0 ? Math.round(c.ltv / c.ordersCount) : 0;
        const daysSinceLast = Math.floor(
          (nowTs - new Date(c.lastOrderAt).getTime()) / 86400000
        );
        let segment: CrmSegment = 'new';
        if (Number.isFinite(daysSinceLast) && daysSinceLast > 14) {
          segment = 'sleeping';
        } else if (c.ordersCount >= 3 || c.ltv >= 15000) {
          segment = 'vip';
        } else if (c.ordersCount >= 2) {
          segment = 'regular';
        }
        const topDishEntry = Object.entries(c.dishCounts).sort((a, b) => b[1] - a[1])[0];
        return {
          ...c,
          avgCheck: avg,
          segment,
          favoriteDish: topDishEntry ? topDishEntry[0] : '—',
        };
      })
      .sort((a, b) => b.ltv - a.ltv);
  }, [crmCompletedOrders, nowTs]);

  const crmRetentionPct = useMemo(() => {
    if (allCustomersCrm.length === 0) return 0;
    const repeat = allCustomersCrm.filter((c) => c.ordersCount >= 2).length;
    return Math.round((repeat / allCustomersCrm.length) * 100);
  }, [allCustomersCrm]);

  const customersCrm = useMemo(() => {
    const q = crmQuery.trim().toLowerCase();
    return allCustomersCrm.filter((c) => {
      if (crmSegment !== 'all' && c.segment !== crmSegment) return false;
      if (!q) return true;
      return (
        c.phone.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.lastOrderNum.toLowerCase().includes(q)
      );
    });
  }, [allCustomersCrm, crmSegment, crmQuery]);

  const selectedCustomer = useMemo(
    () => allCustomersCrm.find((c) => c.phone === selectedCustomerPhone) || null,
    [allCustomersCrm, selectedCustomerPhone]
  );

  const exportSalesCsv = () => {
    const rows = [
      ['Номер заказа', 'Клиент', 'Телефон', 'Статус', 'Оплата', 'Подытог (₸)', 'Итого (₸)', 'Дата'],
      ...crmOrders.map((o) => [
        o.orderNumber,
        o.userName || 'Клиент',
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

  const exportCustomersCsv = () => {
    const rows = [
      ['Имя', 'Телефон', 'Сегмент', 'Заказов', 'Средний чек (₸)', 'LTV (₸)', 'Любимое блюдо', 'Последний заказ'],
      ...allCustomersCrm.map((c) => [
        c.name,
        c.phone,
        c.segment.toUpperCase(),
        String(c.ordersCount),
        String(c.avgCheck),
        String(c.ltv),
        c.favoriteDish,
        c.lastOrderNum,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qala-customers-${selectedSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5]">
      {/* Partner Tablet Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7] print:hidden">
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

      <div className="qala-container py-6 space-y-6 print:p-0 print:max-w-none print:space-y-0">
        {incomingCount > 0 && (
          <div className="rounded-[16px] bg-[#141414] text-[#FFFFFF] px-4 py-3 flex items-center justify-between gap-3 border-2 border-[#F59E0B] animate-pulse print:hidden">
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print:hidden">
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
        <div className="flex flex-wrap items-center gap-2 print:hidden">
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
            {/* Period Filter & Exports */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'today', label: 'Сегодня' },
                    { id: '7d', label: '7 дней' },
                    { id: '30d', label: '30 дней' },
                    { id: 'all', label: 'Всё время' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCrmPeriod(p.id)}
                    className={`qala-chip px-3.5 py-2 text-[13px] ${
                      crmPeriod === p.id ? 'qala-chip-active' : '!bg-[#FFFFFF]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportSalesCsv}
                  className="qala-btn-secondary px-3 py-2 text-[12.5px]"
                >
                  <Download size={14} strokeWidth={1.6} />
                  <span>Продажи CSV</span>
                </button>
                <button
                  type="button"
                  onClick={exportCustomersCsv}
                  className="qala-btn-secondary px-3 py-2 text-[12.5px]"
                >
                  <Download size={14} strokeWidth={1.6} />
                  <span>База клиентов CSV</span>
                </button>
              </div>
            </div>

            {/* Period KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="qala-card p-4">
                <span className="text-[12px] text-[#6F6A63]">Выручка за период</span>
                <p className="text-[20px] font-extrabold text-[#141414] mt-1">{formatTenge(crmGrossSales)}</p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{crmCompletedOrders.length} заказов</p>
              </div>
              <div className="qala-card p-4">
                <span className="text-[12px] text-[#6F6A63]">Средний чек</span>
                <p className="text-[20px] font-extrabold text-[#141414] mt-1">{formatTenge(crmAvgCheck)}</p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">Без отмен</p>
              </div>
              <div className="qala-card p-4">
                <span className="text-[12px] text-[#6F6A63]">Повторные клиенты</span>
                <p className="text-[20px] font-extrabold text-[#141414] mt-1">{crmRetentionPct}%</p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{allCustomersCrm.length} клиентов</p>
              </div>
              <div className="qala-card p-4">
                <span className="text-[12px] text-[#6F6A63]">Средняя оценка</span>
                <p className="text-[20px] font-extrabold text-[#141414] mt-1 flex items-center gap-1">
                  <Star size={17} className="fill-[#141414] text-[#141414]" />
                  <span>{crmAvgRating || '—'}</span>
                </p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{crmRatedOrders.length} отзывов</p>
              </div>
              <div className="qala-card p-4">
                <span className="text-[12px] text-[#6F6A63]">Отмены</span>
                <p className="text-[20px] font-extrabold text-[#141414] mt-1">{crmCancelRate}%</p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{crmCancelledCount} отменённых</p>
              </div>
            </div>

            {/* Charts Row: 7-day Revenue & Peak Hours */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* 7-day Revenue Bar Chart */}
              <div className="qala-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TrendingUp size={17} strokeWidth={1.75} className="text-[#141414]" />
                    <h3 className="text-[16px] font-bold text-[#141414]">Выручка за последние 7 дней</h3>
                  </div>
                </div>
                {(() => {
                  const maxRev = Math.max(1, ...dailyRevenue.map((d) => d.revenue));
                  return (
                    <div className="grid grid-cols-7 gap-2 items-end h-[150px] pt-4">
                      {dailyRevenue.map((d) => {
                        const hPct = d.revenue > 0 ? Math.max(12, Math.round((d.revenue / maxRev) * 100)) : 4;
                        return (
                          <div key={d.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                            <span className="text-[10.5px] font-semibold text-[#6F6A63] tabular-nums">
                              {d.count > 0 ? `${d.count}` : ''}
                            </span>
                            <div className="w-full flex-1 flex items-end">
                              <div
                                title={`${d.label}: ${formatTenge(d.revenue)} (${d.count} зак.)`}
                                className={`w-full rounded-t-[8px] transition-all ${
                                  d.revenue > 0 ? 'bg-[#141414]' : 'bg-[#E5DFD7]'
                                }`}
                                style={{ height: `${hPct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-medium text-[#6F6A63]">{d.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Peak Hours Chart */}
              <div className="qala-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock size={17} strokeWidth={1.75} className="text-[#141414]" />
                    <h3 className="text-[16px] font-bold text-[#141414]">Пиковые часы заказов</h3>
                  </div>
                  <span className="text-[12px] text-[#6F6A63]">Загрузка кухни</span>
                </div>
                {(() => {
                  const maxHr = Math.max(1, ...hourlyLoad.map((b) => b.count));
                  return (
                    <div className="grid grid-cols-8 gap-1.5 items-end h-[150px] pt-4">
                      {hourlyLoad.map((b) => {
                        const hPct = b.count > 0 ? Math.max(14, Math.round((b.count / maxHr) * 100)) : 4;
                        const isPeak = b.count > 0 && b.count === maxHr;
                        return (
                          <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                            <span className="text-[10.5px] font-bold text-[#141414] tabular-nums">
                              {b.count > 0 ? b.count : ''}
                            </span>
                            <div className="w-full flex-1 flex items-end">
                              <div
                                title={`${b.label}: ${b.count} заказов`}
                                className={`w-full rounded-t-[8px] transition-all ${
                                  isPeak
                                    ? 'bg-[#141414]'
                                    : b.count > 0
                                    ? 'bg-[#141414]/65'
                                    : 'bg-[#E5DFD7]'
                                }`}
                                style={{ height: `${hPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-medium text-[#6F6A63] whitespace-nowrap">
                              {b.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top Selling Dishes */}
              <div className="qala-card p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[16px] font-bold text-[#141414]">Топ-5 продаваемых позиций</h3>
                </div>
                {crmTopDishes.length === 0 ? (
                  <p className="text-[13px] text-[#6F6A63]">Пока нет завершённых продаж за выбранный период.</p>
                ) : (
                  <div className="space-y-2.5">
                    {crmTopDishes.map((d) => {
                      const pct = crmGrossSales > 0 ? Math.max(8, Math.round((d.revenue / crmGrossSales) * 100)) : 0;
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
                    { key: 'apple_pay', label: 'Apple / Google Pay' },
                  ].map((pm) => {
                    const stat = crmPaymentBreakdown[pm.key] || { count: 0, total: 0 };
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

            {/* Customer Reviews */}
            <div className="qala-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Star size={17} strokeWidth={1.75} className="text-[#141414]" />
                  <h3 className="text-[16px] font-bold text-[#141414]">
                    Отзывы и оценки покупателей ({crmRatedOrders.length})
                  </h3>
                </div>
                {crmAvgRating && (
                  <span className="px-3 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold">
                    ★ {crmAvgRating} / 5.0
                  </span>
                )}
              </div>
              {crmRatedOrders.length === 0 ? (
                <p className="text-[13px] text-[#6F6A63]">
                  Пока нет оценок от покупателей. После доставки клиент сможет оценить заказ в 1 тап.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {crmRatedOrders.slice(0, 6).map((ord) => (
                    <div key={ord.id} className="p-3.5 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[#141414]">
                          {ord.userName || ord.userPhone} · {ord.orderNumber}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12.5px] font-extrabold text-[#141414]">
                          <Star size={13} className="fill-[#141414] text-[#141414]" />
                          {ord.ratingStore}
                        </span>
                      </div>
                      {ord.ratingReasons?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {ord.ratingReasons.map((r) => (
                            <span key={r} className="px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] text-[11px] font-medium text-[#141414]">
                              {r}
                            </span>
                          ))}
                        </div>
                      )}
                      {ord.ratingComment && (
                        <p className="text-[12.5px] text-[#6F6A63] italic">«{ord.ratingComment}»</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Customers CRM Table with RFM Segments */}
            <div className="qala-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <h3 className="text-[16px] font-bold text-[#141414]">
                    База клиентов и RFM-сегменты ({customersCrm.length})
                  </h3>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={15} strokeWidth={1.6} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]" />
                  <input
                    type="text"
                    value={crmQuery}
                    onChange={(e) => setCrmQuery(e.target.value)}
                    placeholder="Имя, телефон или №..."
                    className="qala-input pl-9 py-2 text-[13px]"
                  />
                </div>
              </div>

              {/* RFM Segment Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `Все (${allCustomersCrm.length})` },
                    { id: 'vip', label: `VIP (${allCustomersCrm.filter((c) => c.segment === 'vip').length})` },
                    { id: 'regular', label: `Постоянные (${allCustomersCrm.filter((c) => c.segment === 'regular').length})` },
                    { id: 'new', label: `Новые (${allCustomersCrm.filter((c) => c.segment === 'new').length})` },
                    { id: 'sleeping', label: `Спят >14 дн. (${allCustomersCrm.filter((c) => c.segment === 'sleeping').length})` },
                  ] as const
                ).map((seg) => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setCrmSegment(seg.id)}
                    className={`qala-chip px-3 py-1.5 text-[12.5px] ${
                      crmSegment === seg.id ? 'qala-chip-active' : '!bg-[#FAF8F5]'
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>

              {customersCrm.length === 0 ? (
                <p className="text-[13px] text-[#6F6A63] py-4 text-center">Клиенты не найдены.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E5DFD7] text-[#6F6A63]">
                        <th className="py-2.5 pr-4 font-semibold">Клиент</th>
                        <th className="py-2.5 pr-4 font-semibold">Сегмент</th>
                        <th className="py-2.5 pr-4 font-semibold">Заказов</th>
                        <th className="py-2.5 pr-4 font-semibold">Ср. чек</th>
                        <th className="py-2.5 pr-4 font-semibold">LTV</th>
                        <th className="py-2.5 pr-4 font-semibold">Любимое блюдо</th>
                        <th className="py-2.5 text-right font-semibold">Карточка</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DFD7]">
                      {customersCrm.map((c) => {
                        const segMeta =
                          c.segment === 'vip'
                            ? { label: 'VIP', cls: 'bg-[#141414] text-[#FFFFFF]' }
                            : c.segment === 'regular'
                            ? { label: 'Постоянный', cls: 'bg-[#16A34A]/15 text-[#16A34A]' }
                            : c.segment === 'sleeping'
                            ? { label: 'Спит', cls: 'bg-[#DC2626]/12 text-[#DC2626]' }
                            : { label: 'Новый', cls: 'bg-[#F3EFEA] text-[#141414]' };
                        return (
                          <tr key={c.phone} className="hover:bg-[#FAF8F5]/70">
                            <td className="py-2.5 pr-4">
                              <p className="font-semibold text-[#141414]">{c.name}</p>
                              <p className="text-[12px] text-[#6F6A63]">{c.phone}</p>
                            </td>
                            <td className="py-2.5 pr-4">
                              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${segMeta.cls}`}>
                                {segMeta.label}
                              </span>
                            </td>
                            <td className="py-2.5 pr-4 text-[#141414] font-medium">{c.ordersCount}</td>
                            <td className="py-2.5 pr-4 text-[#6F6A63]">{formatTenge(c.avgCheck)}</td>
                            <td className="py-2.5 pr-4 font-bold text-[#141414]">{formatTenge(c.ltv)}</td>
                            <td className="py-2.5 pr-4 text-[#6F6A63] max-w-[180px] truncate">{c.favoriteDish}</td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedCustomerPhone(c.phone)}
                                className="qala-btn-secondary px-3 py-1.5 text-[12px]"
                              >
                                Открыть
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Customer Detail Modal */}
            {selectedCustomer && (
              <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="w-full max-w-lg rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7] shadow-2xl overflow-hidden">
                  <div className="p-5 bg-[#FAF8F5] border-b border-[#E5DFD7] flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[18px] font-extrabold text-[#141414]">{selectedCustomer.name}</h3>
                      <p className="text-[13px] text-[#6F6A63]">{selectedCustomer.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerPhone(null)}
                      className="w-9 h-9 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center text-[#141414] cursor-pointer"
                    >
                      <X size={16} strokeWidth={1.75} />
                    </button>
                  </div>

                  <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7]">
                        <p className="text-[11px] text-[#6F6A63]">Заказов</p>
                        <p className="text-[17px] font-extrabold text-[#141414]">{selectedCustomer.ordersCount}</p>
                      </div>
                      <div className="p-3 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7]">
                        <p className="text-[11px] text-[#6F6A63]">Средний чек</p>
                        <p className="text-[17px] font-extrabold text-[#141414]">{formatTenge(selectedCustomer.avgCheck)}</p>
                      </div>
                      <div className="p-3 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7]">
                        <p className="text-[11px] text-[#6F6A63]">Всего (LTV)</p>
                        <p className="text-[17px] font-extrabold text-[#141414]">{formatTenge(selectedCustomer.ltv)}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`tel:${selectedCustomer.phone.replace(/[^\d+]/g, '')}`}
                        className="qala-btn-primary flex-1 py-2.5 text-[13px]"
                      >
                        <Phone size={15} strokeWidth={1.75} />
                        <span>Позвонить</span>
                      </a>
                      <a
                        href={`https://wa.me/${selectedCustomer.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="qala-btn-secondary flex-1 py-2.5 text-[13px]"
                      >
                        <MessageCircle size={15} strokeWidth={1.75} />
                        <span>Написать в WhatsApp</span>
                      </a>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[13px] font-bold text-[#141414]">
                        История заказов ({selectedCustomer.orders.length})
                      </p>
                      <div className="space-y-2">
                        {selectedCustomer.orders.map((ord) => (
                          <div key={ord.id} className="p-3 rounded-[13px] bg-[#FAF8F5] border border-[#E5DFD7] text-[12.5px] space-y-1">
                            <div className="flex items-center justify-between font-bold text-[#141414]">
                              <span>{ord.orderNumber}</span>
                              <span>{formatTenge(ord.subtotal)}</span>
                            </div>
                            <p className="text-[#6F6A63]">
                              {ord.items.map((it) => `${it.nameRu} ×${it.quantity}`).join(', ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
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
          const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=480x480&data=${encodeURIComponent(storeUrl)}`;

          const formatConfig = {
            a4: {
              label: 'A4 Плакат',
              sub: '210×297 мм · дверь / стена',
              pageCss: 'A4 portrait',
              cardClass: 'max-w-[640px] w-full p-10 sm:p-12 space-y-6',
              qrSizeClass: 'w-[250px] h-[250px] sm:w-[270px] sm:h-[270px]',
              titleClass: 'text-[30px] sm:text-[34px]',
            },
            a5: {
              label: 'A5 Тейбл-тент',
              sub: '148×210 мм · стол / касса',
              pageCss: 'A5 portrait',
              cardClass: 'max-w-[460px] w-full p-7 sm:p-9 space-y-5',
              qrSizeClass: 'w-[210px] h-[210px] sm:w-[230px] sm:h-[230px]',
              titleClass: 'text-[24px] sm:text-[28px]',
            },
            sticker: {
              label: 'Наклейка 10×10',
              sub: '100×100 мм · витрина / пакет',
              pageCss: '110mm 110mm',
              cardClass: 'max-w-[340px] w-full p-5 sm:p-6 space-y-3.5',
              qrSizeClass: 'w-[170px] h-[170px]',
              titleClass: 'text-[20px]',
            },
            'qr-only': {
              label: 'Только QR-код',
              sub: 'Минимализм · без лишнего текста',
              pageCss: '110mm 110mm',
              cardClass: 'max-w-[320px] w-full p-6 space-y-4',
              qrSizeClass: 'w-[210px] h-[210px]',
              titleClass: 'text-[20px]',
            },
          }[qrFormat];

          const handleDownloadQrPng = async () => {
            try {
              const res = await fetch(qrImgUrl);
              const blob = await res.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `qala-qr-${selectedSlug}.png`;
              a.click();
              URL.revokeObjectURL(url);
            } catch {
              window.open(qrImgUrl, '_blank', 'noopener,noreferrer');
            }
          };

          return (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start print:block">
              <style>{`@media print { @page { size: ${formatConfig.pageCss}; margin: 8mm; } body { background: #FAF8F5 !important; } }`}</style>

              {/* Printable Poster Preview — ONLY this block prints */}
              <div className="flex justify-center print:w-full">
                <div
                  className={`rounded-[24px] border-2 border-[#141414] bg-[#FAF8F5] text-center shadow-[0_12px_36px_rgba(20,20,20,0.06)] print:shadow-none print:mx-auto ${formatConfig.cardClass}`}
                >
                  <div className="flex justify-center">
                    <QalaLogo size={qrFormat === 'sticker' || qrFormat === 'qr-only' ? 'md' : 'lg'} />
                  </div>

                  {qrFormat !== 'qr-only' ? (
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[11.5px] font-bold tracking-wide uppercase">
                        Бесплатная доставка 0 ₸ в QALA
                      </span>
                      <h2 className={`font-extrabold tracking-tight text-[#141414] pt-1.5 ${formatConfig.titleClass}`}>
                        {storeDetail?.nameRu || selectedSlug}
                      </h2>
                      {qrFormat !== 'sticker' && (
                        <p className="text-[13.5px] text-[#6F6A63] max-w-md mx-auto">
                          Наведите камеру телефона на QR-код, чтобы открыть меню и заказать доставку без комиссии
                        </p>
                      )}
                    </div>
                  ) : (
                    <h2 className={`font-extrabold tracking-tight text-[#141414] ${formatConfig.titleClass}`}>
                      {storeDetail?.nameRu || selectedSlug}
                    </h2>
                  )}

                  <div className="inline-flex flex-col items-center p-4 sm:p-5 rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrImgUrl}
                      alt={`QR меню ${storeDetail?.nameRu || selectedSlug}`}
                      width={260}
                      height={260}
                      className={`object-contain rounded-[10px] ${formatConfig.qrSizeClass}`}
                    />
                  </div>

                  {qrFormat !== 'qr-only' && (
                    <div className="pt-1 flex flex-wrap items-center justify-center gap-2 text-[12px] font-semibold text-[#141414]">
                      <span className="px-3 py-1 rounded-full bg-[#F3EFEA] border border-[#E5DFD7]">
                        Kaspi QR • Карта
                      </span>
                      {qrFormat !== 'sticker' && (
                        <span className="px-3 py-1 rounded-full bg-[#F3EFEA] border border-[#E5DFD7]">
                          Доставка по г. Абай — 0 ₸
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Actions Sidebar */}
              <div className="qala-card p-5 space-y-4 print:hidden">
                <div>
                  <h3 className="text-[16px] font-bold text-[#141414]">Формат и печать QR</h3>
                  <p className="text-[13px] text-[#6F6A63] mt-1 leading-relaxed">
                    Выберите удобный формат. При печати или сохранении в PDF выводится только сам макет без лишних кнопок.
                  </p>
                </div>

                {/* Format Picker */}
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'a4', title: 'A4 Плакат', desc: '210×297 мм' },
                      { id: 'a5', title: 'A5 Тейбл-тент', desc: '148×210 мм' },
                      { id: 'sticker', title: 'Наклейка', desc: '10×10 см' },
                      { id: 'qr-only', title: 'Только QR', desc: 'Компактный' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setQrFormat(fmt.id)}
                      className={`p-3 rounded-[13px] border text-left transition-all cursor-pointer ${
                        qrFormat === fmt.id
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#FAF8F5] text-[#141414] border-[#E5DFD7] hover:border-[#141414]'
                      }`}
                    >
                      <p className="text-[13px] font-bold">{fmt.title}</p>
                      <p className={`text-[11px] ${qrFormat === fmt.id ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'}`}>
                        {fmt.desc}
                      </p>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="qala-btn-primary w-full py-3.5 text-[14.5px]"
                >
                  <Printer size={17} strokeWidth={1.75} />
                  <span>Распечатать ({formatConfig.label})</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="qala-btn-secondary w-full py-3 text-[14px]"
                >
                  <Download size={16} strokeWidth={1.75} />
                  <span>Скачать QR (PNG)</span>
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
