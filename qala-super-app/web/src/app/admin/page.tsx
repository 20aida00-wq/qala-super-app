'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BellRing,
  Bike,
  Check,
  ChevronDown,
  Download,
  Globe2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Store as StoreIcon,
  Tag,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { formatTenge } from '@/lib/format';
import type { Order, Product, Store } from '@/lib/types';

interface CityItem {
  slug: string;
  nameRu: string;
  nameKz: string;
  radiusKm: number;
  baseDeliveryFee: number;
  freeDeliveryFrom: number;
  serviceFee: number;
  commissionPct: number;
  isActive: boolean;
  polygon: number[][];
}

interface AdminDashboardData {
  metrics: {
    gmv: number;
    totalOrders: number;
    activeOrders: number;
    storesCount: number;
    usersCount: number;
    qalaPlusSubscribers: number;
    newLeadsCount: number;
  };
  cities: CityItem[];
  stores: Store[];
  orders: Order[];
  pendingProducts?: Product[];
  promocodes: Array<{
    code: string;
    type: string;
    value: number;
    min_order: number;
    description_ru: string;
    is_active: number;
    usage_count: number;
  }>;
  banners: Array<{
    id: string;
    title_ru: string;
    subtitle_ru: string;
    promo_code: string;
    is_active: number;
  }>;
  users: Array<{
    id: string;
    phone: string;
    fullName: string;
    qalaPlusActive: boolean;
    bonusBalance: number;
  }>;
  leads: Array<{
    id: string;
    lead_type: string;
    name: string;
    phone: string;
    city: string;
    extra: string;
    comment: string;
    created_at: string;
  }>;
  whatsappLogs: Array<{
    id: string;
    user_phone: string;
    channel: string;
    title_ru: string;
    body_ru: string;
    created_at: string;
  }>;
  analytics?: {
    topCategories: Array<{ target: string; count: number }>;
    topStores: Array<{ target: string; count: number }>;
    emptySearches: Array<{ target: string; count: number }>;
    funnel: {
      categoryViews: number;
      storeViews: number;
      cartAdds: number;
      checkoutStarts: number;
    };
  };
}

function playAdminAlert() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(740, ctx.currentTime);
    osc.frequency.setValueAtTime(980, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // ignore autoplay restriction
  }
}

function SuperAdminPageInner() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [tab, setTab] = useState<'orders' | 'stores' | 'leads' | 'cities' | 'marketing' | 'whatsapp'>('orders');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevLeadCountRef = useRef<number | null>(null);

  // Orders filter
  const [orderFilter, setOrderFilter] = useState<string>('all');

  // Leads filter
  const [leadFilter, setLeadFilter] = useState<'all' | 'partner' | 'courier' | 'story_promo' | 'partner_support'>('all');

  // Add Store collapsible form & Store Legal/Owner Detail Modal
  const [addStoreOpen, setAddStoreOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCat, setNewStoreCat] = useState('restaurants');
  const [newStoreAddress, setNewStoreAddress] = useState('г. Абай, центр');
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);

  // Daily 22:00 Telegram Report & Free Delivery Budget
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);
  const [freeDeliveryBudgetLimit, setFreeDeliveryBudgetLimit] = useState(150000);

  // New promo state
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState('percent');
  const [newVal, setNewVal] = useState('15');
  const [newMin, setNewMin] = useState('2000');

  // Banner edit state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSub, setBannerSub] = useState('');
  const [bannerSaved, setBannerSaved] = useState(false);

  const loadDashboard = useCallback(async () => {
    const res = await fetch('/api/v1/admin/dashboard');
    if (res.ok) {
      const json: AdminDashboardData = await res.json();
      setData(json);
      if (json.banners[0] && !bannerTitle) {
        setBannerTitle(json.banners[0].title_ru);
        setBannerSub(json.banners[0].subtitle_ru);
      }
      if (
        prevLeadCountRef.current !== null &&
        json.leads.length > prevLeadCountRef.current &&
        soundEnabled
      ) {
        playAdminAlert();
      }
      prevLeadCountRef.current = json.leads.length;
    }
  }, [bannerTitle, soundEnabled]);

  useEffect(() => {
    Promise.resolve().then(() => {
      void loadDashboard();
    });
    const timer = setInterval(() => {
      void loadDashboard();
    }, 6000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  const abayCity = data?.cities.find((c) => c.slug === 'abay');
  const isLaunchZeroActive = Boolean(
    abayCity && abayCity.baseDeliveryFee === 0 && abayCity.commissionPct === 0
  );

  const toggleLaunchZeroTariff = async () => {
    if (!abayCity) return;
    const nextZero = !isLaunchZeroActive;
    await fetch(`/api/v1/admin/cities/abay`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baseDeliveryFee: nextZero ? 0 : 450,
        freeDeliveryFrom: nextZero ? 0 : 4000,
        commissionPct: nextZero ? 0 : 15,
      }),
    });
    await loadDashboard();
  };

  const toggleCity = async (city: CityItem) => {
    await fetch(`/api/v1/admin/cities/${city.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !city.isActive }),
    });
    await loadDashboard();
  };

  const updateCityTariff = async (slug: string, field: string, val: number) => {
    await fetch(`/api/v1/admin/cities/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: val }),
    });
    await loadDashboard();
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadDashboard();
  };

  const moderateProduct = async (productId: string, action: 'approve' | 'reject') => {
    await fetch(`/api/v1/admin/products/${encodeURIComponent(productId)}/moderate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    await loadDashboard();
  };

  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    const res = await fetch('/api/v1/admin/stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nameRu: newStoreName.trim(),
        categorySlug: newStoreCat,
        addressRu: newStoreAddress.trim(),
      }),
    });
    if (res.ok) {
      setNewStoreName('');
      setAddStoreOpen(false);
      await loadDashboard();
    }
  };

  const updateUserAdmin = async (id: string, patch: { bonusBalance?: number; qalaPlusActive?: boolean }) => {
    await fetch(`/api/v1/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    await loadDashboard();
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    await fetch('/api/v1/admin/promocodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: newCode.trim().toUpperCase(),
        type: newType,
        value: Number(newVal),
        minOrder: Number(newMin),
      }),
    });
    setNewCode('');
    await loadDashboard();
  };

  const togglePromo = async (code: string, currentActive: boolean) => {
    await fetch(`/api/v1/admin/promocodes/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    await loadDashboard();
  };

  const saveBanner = async () => {
    if (!data?.banners[0]) return;
    await fetch(`/api/v1/admin/banners/${data.banners[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titleRu: bannerTitle, subtitleRu: bannerSub }),
    });
    setBannerSaved(true);
    setTimeout(() => setBannerSaved(false), 2000);
    await loadDashboard();
  };

  const exportAdminOrdersCsv = () => {
    if (!data) return;
    const rows = [
      ['Номер', 'Заведение', 'Статус', 'Оплата', 'Итого (₸)', 'Курьер', 'Дата'],
      ...data.orders.map((o) => [
        o.orderNumber,
        o.storeNameRu,
        o.status,
        o.paymentMethod,
        String(o.total),
        o.courierName || '—',
        o.createdAt,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qala-admin-orders.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredOrders = useMemo(() => {
    const list = data?.orders || [];
    if (orderFilter === 'all') return list;
    return list.filter((o) => o.status === orderFilter);
  }, [data?.orders, orderFilter]);

  const filteredLeads = useMemo(() => {
    const list = data?.leads || [];
    if (leadFilter === 'all') return list;
    return list.filter((l) => l.lead_type === leadFilter);
  }, [data?.leads, leadFilter]);

  const exportPartnersRegistryCsv = () => {
    if (!data) return;
    const revByStore = new Map<string, number>();
    for (const o of data.orders) {
      if (o.status === 'cancelled') continue;
      revByStore.set(o.storeSlug, (revByStore.get(o.storeSlug) || 0) + o.subtotal);
    }
    const rows = [
      ['Заведение', 'Категория', 'Статус', 'ИП / ТОО', 'ИИН / БИН', 'Владелец', 'Телефон владельца', 'Юр. адрес', 'Оборот (₸)'],
      ...data.stores.map((st) => [
        st.nameRu,
        st.categorySlug,
        st.isOpen ? 'Открыто' : 'Закрыто / Пауза',
        st.legalInfo?.entityName || 'Не заполнено',
        st.legalInfo?.iinBin || '—',
        st.legalInfo?.ownerName || '—',
        st.legalInfo?.ownerPhone || '—',
        st.legalInfo?.legalAddress || st.addressRu,
        String(revByStore.get(st.slug) || 0),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qala-partners-registry.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const freeDeliveryStats = useMemo(() => {
    const list = (data?.orders || []).filter((o) => o.status !== 'cancelled');
    const freeOrders = list.filter((o) => o.deliveryFee === 0);
    const spent = freeOrders.length * 450;
    const pct = freeDeliveryBudgetLimit > 0 ? Math.min(100, Math.round((spent / freeDeliveryBudgetLimit) * 100)) : 0;
    return { count: freeOrders.length, spent, pct };
  }, [data?.orders, freeDeliveryBudgetLimit]);

  const dailyTelegramReport = useMemo(() => {
    if (!data) return '';
    const cancelled = data.orders.filter((o) => o.status === 'cancelled').length;
    const closedStores = data.stores.filter((s) => !s.isOpen).map((s) => s.nameRu);
    const pendingCount = data.pendingProducts?.length || 0;
    return [
      `📊 QALA г. Абай — Сводка 22:00`,
      `💰 Оборот (GMV): ${formatTenge(data.metrics.gmv)}`,
      `📦 Заказов: ${data.metrics.totalOrders} (Отмен: ${cancelled})`,
      `🚚 Бесплатных доставок (0 ₸): ${freeDeliveryStats.count} (~${formatTenge(freeDeliveryStats.spent)})`,
      `🏪 Точек в сети: ${data.metrics.storesCount} (На паузе/закрыты: ${closedStores.length > 0 ? closedStores.join(', ') : 'нет'})`,
      `⏳ Блюд на модерации: ${pendingCount}`,
      `📩 Новых заявок/Сторис: ${data.leads.length}`,
    ].join('\n');
  }, [data, freeDeliveryStats]);

  const courierStats = useMemo(() => {
    const list = data?.orders || [];
    const delivered = list.filter((o) => o.status === 'delivered').length;
    const inTransit = list.filter((o) => o.status === 'on_the_way' || o.status === 'at_door').length;
    const rated = list.filter((o) => typeof o.ratingCourier === 'number' && o.ratingCourier > 0);
    const avg =
      rated.length > 0
        ? (rated.reduce((s, o) => s + (o.ratingCourier || 0), 0) / rated.length).toFixed(2)
        : '4.96';
    return { delivered, inTransit, avg };
  }, [data?.orders]);

  return (
    <div className="min-h-dvh bg-[#FAF8F5] overflow-x-hidden">
      {/* Mobile-friendly QALA Header */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
        <div className="qala-container py-2.5 sm:py-0 sm:h-[68px] flex flex-wrap items-center justify-between gap-2.5">
          <QalaLogo size="sm" subtitle="Супер-админка HQ" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReportCopied(false);
                setReportModalOpen(true);
              }}
              className="qala-btn-secondary px-2.5 sm:px-3 py-1.5 sm:py-2 text-[12px] font-semibold"
            >
              Сводка 22:00
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playAdminAlert();
              }}
              className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                soundEnabled
                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#E5DFD7]'
              }`}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span className="hidden sm:inline">{soundEnabled ? 'Звук вкл' : 'Без звука'}</span>
            </button>
            <Link href="/ru" className="qala-btn-primary px-3 py-1.5 sm:py-2 text-[12px] sm:text-[12.5px]">
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>На витрину</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="qala-container py-5 space-y-5">
        {/* Global Launch Tariff Switch + Free Delivery Budget Tracker */}
        {abayCity && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
            <div className="lg:col-span-2 rounded-[18px] bg-[#141414] text-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#FFFFFF]/15 flex items-center justify-center shrink-0">
                  <Zap size={18} className="text-[#F59E0B]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-extrabold">
                    Тариф запуска г. Абай: {isLaunchZeroActive ? '0 ₸ доставка и 0% комиссии' : 'Стандартный тариф'}
                  </p>
                  <p className="text-[12px] text-[#FFFFFF]/70">
                    {isLaunchZeroActive
                      ? 'Все клиенты заказывают бесплатно, партнёры платят 0% комиссии'
                      : `Доставка ${formatTenge(abayCity.baseDeliveryFee)} • Комиссия ${abayCity.commissionPct}%`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleLaunchZeroTariff}
                className={`px-4 py-2 rounded-full text-[12.5px] font-bold cursor-pointer transition-colors ${
                  isLaunchZeroActive
                    ? 'bg-[#16A34A] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] text-[#141414]'
                }`}
              >
                {isLaunchZeroActive ? '● Режим 0 ₸ активен' : 'Включить 0 ₸ / 0%'}
              </button>
            </div>

            <div className="qala-card p-4 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#141414]">Бюджет доставки 0 ₸</span>
                <span className="font-semibold text-[#6F6A63]">{freeDeliveryStats.count} зак.</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-extrabold text-[#141414]">
                  {formatTenge(freeDeliveryStats.spent)}
                </span>
                <div className="flex items-center gap-1 text-[11.5px] text-[#6F6A63]">
                  <span>Лимит:</span>
                  <input
                    type="number"
                    value={freeDeliveryBudgetLimit}
                    onChange={(e) => setFreeDeliveryBudgetLimit(Number(e.target.value) || 0)}
                    className="w-20 px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD7] text-[#141414] font-bold text-right"
                  />
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-[#F3EFEA] overflow-hidden">
                <div
                  className={`h-full rounded-full ${freeDeliveryStats.pct >= 80 ? 'bg-[#DC2626]' : 'bg-[#141414]'}`}
                  style={{ width: `${freeDeliveryStats.pct}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Top Executive KPI Cards */}
        {data && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-[16px] border border-[#141414] p-4 bg-[#141414] text-[#FFFFFF]">
              <span className="text-[12px] text-[#FFFFFF]/70">Оборот (GMV)</span>
              <p className="text-[20px] sm:text-[22px] font-extrabold mt-1">{formatTenge(data.metrics.gmv)}</p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">Заказы (Live)</span>
              <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] mt-1">
                {data.metrics.totalOrders}{' '}
                <span className="text-[12.5px] font-semibold text-[#16A34A]">
                  ({data.metrics.activeOrders} акт.)
                </span>
              </p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">Заведения в сети</span>
              <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] mt-1">{data.metrics.storesCount}</p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">QALA Plus</span>
              <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] mt-1">
                {data.metrics.qalaPlusSubscribers} / {data.metrics.usersCount}
              </p>
            </div>
            <div className="qala-card p-4 col-span-2 lg:col-span-1">
              <span className="text-[12px] text-[#6F6A63]">Заявки / Тикеты</span>
              <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] mt-1">{data.leads.length}</p>
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'orders', label: `Заказы онлайн (${data?.orders.length || 0})`, icon: Package },
            { id: 'stores', label: `Заведения (${data?.stores.length || 0})`, icon: StoreIcon },
            { id: 'leads', label: `Заявки, Сторис и Клиенты (${data?.leads.length || 0})`, icon: Users },
            { id: 'cities', label: 'Города и тарифы', icon: Globe2 },
            { id: 'marketing', label: 'Баннеры и промокоды', icon: Tag },
            { id: 'whatsapp', label: 'WhatsApp / SMS', icon: MessageSquare },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`qala-chip px-3.5 py-2 text-[13px] ${
                  tab === item.id ? 'qala-chip-active' : '!bg-[#FFFFFF]'
                }`}
              >
                <Icon size={14} strokeWidth={1.6} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: LIVE DISPATCHER — ALL ORDERS ONLINE */}
        {tab === 'orders' && data && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Все' },
                  { id: 'created', label: 'Новые' },
                  { id: 'cooking', label: 'Готовятся' },
                  { id: 'on_the_way', label: 'В пути' },
                  { id: 'delivered', label: 'Доставлены' },
                  { id: 'cancelled', label: 'Отменены' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOrderFilter(f.id)}
                    className={`qala-chip px-3 py-1.5 text-[12.5px] ${
                      orderFilter === f.id ? 'qala-chip-active' : '!bg-[#FFFFFF]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={exportAdminOrdersCsv}
                className="qala-btn-secondary px-3.5 py-2 text-[12.5px]"
              >
                <Download size={14} />
                <span>Экспорт заказов CSV</span>
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="qala-card p-8 text-center text-[13.5px] text-[#6F6A63]">
                Заказов в выбранном статусе пока нет.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredOrders.map((ord) => (
                  <div key={ord.id} className="qala-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[16px] font-extrabold text-[#141414]">{ord.orderNumber}</span>
                        <p className="text-[12.5px] font-semibold text-[#6F6A63]">{ord.storeNameRu}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[11px] font-bold text-[#141414] uppercase">
                        {ord.status}
                      </span>
                    </div>

                    <div className="text-[12.5px] text-[#6F6A63] space-y-0.5">
                      <p>Клиент: <strong className="text-[#141414]">{ord.userName}</strong> ({ord.userPhone})</p>
                      <p>Сумма: <strong className="text-[#141414]">{formatTenge(ord.total)}</strong> • {ord.paymentMethod.toUpperCase()}</p>
                      {ord.courierName && <p>Курьер: {ord.courierName}</p>}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ord.status !== 'cooking' && ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'cooking')}
                          className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[11.5px] font-bold text-[#141414] cursor-pointer"
                        >
                          → Готовим
                        </button>
                      )}
                      {ord.status !== 'on_the_way' && ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'on_the_way')}
                          className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[11.5px] font-bold text-[#141414] cursor-pointer"
                        >
                          → В пути
                        </button>
                      )}
                      {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'delivered')}
                          className="px-2.5 py-1 rounded-full bg-[#16A34A]/15 text-[11.5px] font-bold text-[#16A34A] cursor-pointer"
                        >
                          ✓ Доставлен
                        </button>
                      )}
                      {ord.status !== 'cancelled' && ord.status !== 'delivered' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'cancelled')}
                          className="px-2.5 py-1 rounded-full bg-[#DC2626]/12 text-[11.5px] font-bold text-[#DC2626] cursor-pointer"
                        >
                          Отменить
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STORES MANAGEMENT, MODERATION & LEGAL REGISTRY */}
        {tab === 'stores' && data && (
          <div className="space-y-4">
            {/* Pending Product Moderation Queue (Anti-cheat) */}
            {(data.pendingProducts?.length || 0) > 0 && (
              <div className="qala-card p-5 space-y-3 border-2 border-[#F59E0B]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={18} className="text-[#B45309]" />
                    <h3 className="text-[16px] font-bold text-[#141414]">
                      Модерация новых блюд от партнёров ({data.pendingProducts?.length})
                    </h3>
                  </div>
                  <span className="text-[12px] text-[#6F6A63]">
                    Не появятся на витрине до вашего одобрения
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {data.pendingProducts?.map((prod) => (
                    <div key={prod.id} className="p-3.5 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={prod.image} alt={prod.nameRu} className="w-12 h-12 rounded-[10px] object-cover shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-[#141414] truncate">{prod.nameRu}</p>
                          <p className="text-[12px] text-[#6F6A63] truncate">
                            {prod.storeSlug} • {prod.sectionRu} • {formatTenge(prod.price)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moderateProduct(prod.id, 'approve')}
                          className="px-3 py-1.5 rounded-full bg-[#16A34A] text-[#FFFFFF] text-[12px] font-bold cursor-pointer"
                        >
                          Одобрить
                        </button>
                        <button
                          type="button"
                          onClick={() => moderateProduct(prod.id, 'reject')}
                          className="px-2.5 py-1.5 rounded-full bg-[#DC2626]/12 text-[#DC2626] text-[12px] font-bold cursor-pointer"
                        >
                          Отклонить
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#6F6A63]">
                Нажмите на любое заведение, чтобы увидеть ИИН/БИН, ИП/ТОО и контакты владельца. Открывают/закрывают точки сами партнёры.
              </p>
              <button
                type="button"
                onClick={exportPartnersRegistryCsv}
                className="qala-btn-secondary px-3.5 py-2 text-[12.5px]"
              >
                <Download size={14} />
                <span>Реестр ИП/ТОО (CSV)</span>
              </button>
            </div>

            {/* Collapsible Add New Store */}
            <div className="qala-card overflow-hidden">
              <button
                type="button"
                onClick={() => setAddStoreOpen((v) => !v)}
                className="w-full p-4 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-[15px] font-bold text-[#141414] inline-flex items-center gap-2">
                  <Plus size={17} /> Добавить новое заведение в г. Абай
                </span>
                <ChevronDown
                  size={18}
                  className={`text-[#6F6A63] transition-transform ${addStoreOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {addStoreOpen && (
                <form onSubmit={handleAddStore} className="px-4 pb-4 pt-1 grid grid-cols-1 sm:grid-cols-4 gap-3 border-t border-[#E5DFD7]">
                  <input
                    required
                    type="text"
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    placeholder="Название (напр. Абай Букет)"
                    className="qala-input"
                  />
                  <select
                    value={newStoreCat}
                    onChange={(e) => setNewStoreCat(e.target.value)}
                    className="qala-input"
                  >
                    <option value="restaurants">Рестораны и кафе</option>
                    <option value="flowers">Цветы и подарки</option>
                    <option value="groceries">Продукты и маркет</option>
                    <option value="pharmacy">Аптека</option>
                    <option value="coffee">Кофе и пекарня</option>
                  </select>
                  <input
                    type="text"
                    value={newStoreAddress}
                    onChange={(e) => setNewStoreAddress(e.target.value)}
                    placeholder="Адрес"
                    className="qala-input"
                  />
                  <button type="submit" className="qala-btn-primary py-2.5 text-[13.5px]">
                    Создать точку
                  </button>
                </form>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {data.stores.map((st) => {
                const hasLegal = Boolean(st.legalInfo?.iinBin && st.legalInfo?.ownerPhone);
                const isTrusted = st.rating >= 4.7;
                return (
                  <button
                    key={st.slug}
                    type="button"
                    onClick={() => setSelectedStore(st)}
                    className="qala-card p-4 flex flex-col gap-2.5 text-left hover:border-[#141414] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-3 w-full">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={st.image} alt={st.nameRu} className="w-12 h-12 rounded-[11px] object-cover shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[14.5px] font-bold text-[#141414] truncate">{st.nameRu}</p>
                          <p className="text-[12px] text-[#6F6A63] truncate">
                            {st.categorySlug} • ★ {st.rating} • {st.etaMin}–{st.etaMax} мин
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11.5px] font-bold shrink-0 ${
                          st.isOpen
                            ? 'bg-[#16A34A]/15 text-[#16A34A]'
                            : 'bg-[#DC2626]/15 text-[#DC2626]'
                        }`}
                      >
                        {st.isOpen ? '● Открыто' : '● Закрыто'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          hasLegal ? 'bg-[#16A34A]/12 text-[#16A34A]' : 'bg-[#F59E0B]/15 text-[#B45309]'
                        }`}
                      >
                        {hasLegal ? '✓ БИН/ИИН заполнен' : '⚠ Нет реквизитов'}
                      </span>
                      {isTrusted && (
                        <span className="px-2 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] font-bold">
                          ★ Надёжный партнёр (авто-Сторис)
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: LEADS, STORIES, SUPPORT, COURIERS & CUSTOMERS */}
        {tab === 'leads' && data && (
          <div className="space-y-5">
            {/* Courier Fleet Summary */}
            <div className="qala-card p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-[12px] bg-[#141414] text-[#FFFFFF] flex items-center justify-center">
                  <Bike size={18} />
                </div>
                <div>
                  <p className="text-[14.5px] font-bold text-[#141414]">Курьерская служба г. Абай</p>
                  <p className="text-[12px] text-[#6F6A63]">
                    На маршруте сейчас: {courierStats.inTransit} • Доставлено всего: {courierStats.delivered} • Рейтинг: ★ {courierStats.avg}
                  </p>
                </div>
              </div>
              <Link href="/courier" className="qala-btn-secondary px-3.5 py-2 text-[12.5px]">
                Открыть Модуль курьера
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Leads / Stories / Support */}
              <div className="qala-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16.5px] font-bold text-[#141414]">
                    Входящие заявки, Сторис и Поддержка ({filteredLeads.length})
                  </h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Все' },
                      { id: 'partner', label: 'Партнёры' },
                      { id: 'courier', label: 'Курьеры' },
                      { id: 'story_promo', label: 'Сторис-акции' },
                      { id: 'partner_support', label: 'Поддержка' },
                    ] as const
                  ).map((lf) => (
                    <button
                      key={lf.id}
                      type="button"
                      onClick={() => setLeadFilter(lf.id)}
                      className={`qala-chip px-3 py-1 text-[12px] ${
                        leadFilter === lf.id ? 'qala-chip-active' : '!bg-[#FAF8F5]'
                      }`}
                    >
                      {lf.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {filteredLeads.length === 0 ? (
                    <p className="text-[13px] text-[#6F6A63] py-4 text-center">Заявок в этой категории пока нет.</p>
                  ) : (
                    filteredLeads.map((l) => {
                      const badge =
                        l.lead_type === 'partner'
                          ? 'Партнёр'
                          : l.lead_type === 'courier'
                          ? 'Курьер'
                          : l.lead_type === 'story_promo'
                          ? 'Сторис-акция'
                          : l.lead_type === 'partner_support'
                          ? 'Поддержка'
                          : l.lead_type;
                      return (
                        <div key={l.id} className="p-3.5 rounded-[13px] bg-[#FAF8F5] border border-[#E5DFD7] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14px] font-bold text-[#141414]">{l.name}</span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-semibold">
                              {badge}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-[#141414]">
                            {l.phone !== 'partner-cabinet' ? `${l.phone} • ` : ''}г. {l.city} • {l.extra}
                          </p>
                          {l.comment && !l.comment.startsWith('data:image') && (
                            <p className="text-[12px] text-[#6F6A63]">«{l.comment}»</p>
                          )}
                          {l.comment && l.comment.startsWith('data:image') && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={l.comment} alt="Сторис" className="w-20 h-20 rounded-[10px] object-cover mt-1" />
                          )}
                          {l.phone && l.phone !== 'partner-cabinet' && (
                            <a
                              href={`https://wa.me/${l.phone.replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#16A34A] hover:underline pt-0.5"
                            >
                              <MessageCircle size={13} /> Написать в WhatsApp
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Customers + Bonus & QALA Plus Controls */}
              <div className="qala-card p-5 space-y-3.5">
                <h3 className="text-[16.5px] font-bold text-[#141414]">
                  Клиенты, бонусы и QALA Plus ({data.users.length})
                </h3>
                <div className="divide-y divide-[#E5DFD7]">
                  {data.users.map((u) => (
                    <div key={u.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[14px] font-bold text-[#141414]">{u.fullName}</p>
                          <p className="text-[12px] text-[#6F6A63]">{u.phone}</p>
                        </div>
                        <div className="text-right">
                          {u.qalaPlusActive && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold">
                              <Sparkles size={11} /> QALA Plus
                            </span>
                          )}
                          <p className="text-[13px] font-semibold text-[#141414] mt-0.5">
                            Бонусы: {formatTenge(u.bonusBalance)}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateUserAdmin(u.id, { bonusBalance: u.bonusBalance + 500 })}
                          className="px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E5DFD7] text-[11.5px] font-bold text-[#141414] cursor-pointer"
                        >
                          +500 ₸
                        </button>
                        <button
                          type="button"
                          onClick={() => updateUserAdmin(u.id, { bonusBalance: Math.max(0, u.bonusBalance - 500) })}
                          className="px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E5DFD7] text-[11.5px] font-bold text-[#6F6A63] cursor-pointer"
                        >
                          −500 ₸
                        </button>
                        <button
                          type="button"
                          onClick={() => updateUserAdmin(u.id, { qalaPlusActive: !u.qalaPlusActive })}
                          className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold cursor-pointer ${
                            u.qalaPlusActive
                              ? 'bg-[#DC2626]/12 text-[#DC2626]'
                              : 'bg-[#141414] text-[#FFFFFF]'
                          }`}
                        >
                          {u.qalaPlusActive ? 'Отключить Plus' : 'Выдать QALA Plus'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CITIES, DELIVERY POLYGONS & TARIFFS */}
        {tab === 'cities' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {data.cities.map((c) => (
              <div key={c.slug} className="qala-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[18px] font-bold text-[#141414]">г. {c.nameRu}</h3>
                    <p className="text-[12px] text-[#6F6A63]">Радиус полигона: {c.radiusKm} км</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCity(c)}
                    className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                      c.isActive ? 'bg-[#16A34A]/15 text-[#16A34A]' : 'bg-[#E5DFD7] text-[#6F6A63]'
                    }`}
                  >
                    {c.isActive ? 'Активен' : 'В плане запуска'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Базовая доставка (₸)</label>
                    <input
                      type="number"
                      defaultValue={c.baseDeliveryFee}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'baseDeliveryFee', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Бесплатно от (₸)</label>
                    <input
                      type="number"
                      defaultValue={c.freeDeliveryFrom}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'freeDeliveryFrom', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Сервисный сбор (₸)</label>
                    <input
                      type="number"
                      defaultValue={c.serviceFee}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'serviceFee', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Комиссия партнёра (%)</label>
                    <input
                      type="number"
                      defaultValue={c.commissionPct}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'commissionPct', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 5: BANNERS & PROMOCODES */}
        {tab === 'marketing' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 qala-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Megaphone size={18} strokeWidth={1.5} />
                <h3 className="text-[17px] font-bold text-[#141414]">Промо-баннер на Главной</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-[12px] text-[#6F6A63] mb-1">Заголовок баннера</label>
                  <input
                    type="text"
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    className="qala-input"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#6F6A63] mb-1">Подзаголовок и промокод</label>
                  <input
                    type="text"
                    value={bannerSub}
                    onChange={(e) => setBannerSub(e.target.value)}
                    className="qala-input"
                  />
                </div>
                <button
                  type="button"
                  onClick={saveBanner}
                  className="qala-btn-primary w-full py-3 text-[13.5px]"
                >
                  {bannerSaved ? (
                    <span className="inline-flex items-center gap-1.5"><Check size={15} /> Сохранено на витрине</span>
                  ) : (
                    'Обновить баннер'
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 qala-card p-5 space-y-4">
              <h3 className="text-[17px] font-bold text-[#141414]">Управление промокодами</h3>

              <form onSubmit={createPromo} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="КОД"
                  className="qala-input text-[13px] font-mono"
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="qala-input text-[13px]"
                >
                  <option value="percent">% скидка</option>
                  <option value="fixed">Сумма ₸</option>
                  <option value="free_delivery">Доставка 0 ₸</option>
                </select>
                <input
                  type="number"
                  value={newVal}
                  onChange={(e) => setNewVal(e.target.value)}
                  placeholder="Значение"
                  className="qala-input text-[13px]"
                />
                <input
                  type="number"
                  value={newMin}
                  onChange={(e) => setNewMin(e.target.value)}
                  placeholder="Мин. чек"
                  className="qala-input text-[13px]"
                />
                <button type="submit" className="qala-btn-primary px-3 py-2 text-[13px]">
                  <Plus size={15} /> Создать
                </button>
              </form>

              <div className="divide-y divide-[#E5DFD7]">
                {data.promocodes.map((p) => (
                  <div key={p.code} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono font-bold text-[14px] text-[#141414]">{p.code}</span>
                      <span className="text-[12.5px] text-[#6F6A63] ml-2">{p.description_ru}</span>
                      <span className="text-[11.5px] text-[#6F6A63] block">
                        Использований: {p.usage_count} • Мин. заказ {formatTenge(p.min_order)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePromo(p.code, Boolean(p.is_active))}
                      className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                        p.is_active ? 'bg-[#16A34A]/15 text-[#16A34A]' : 'bg-[#E5DFD7] text-[#6F6A63]'
                      }`}
                    >
                      {p.is_active ? 'Активен' : 'Отключён'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: WHATSAPP / SMS LOG */}
        {tab === 'whatsapp' && data && (
          <div className="qala-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BellRing size={17} />
              <h3 className="text-[17px] font-bold text-[#141414]">
                Журнал автоматических уведомлений WhatsApp / SMS
              </h3>
            </div>
            <div className="space-y-2">
              {data.whatsappLogs.length === 0 ? (
                <p className="text-[13.5px] text-[#6F6A63]">
                  Уведомления о статусах заказов («Принят», «Курьер в пути», «У двери», «Оцените заказ») логируются здесь в реальном времени.
                </p>
              ) : (
                data.whatsappLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-[13px] bg-[#FAF8F5] border border-[#E5DFD7] flex flex-wrap items-center justify-between gap-2 text-[13px]"
                  >
                    <div>
                      <span className="font-bold text-[#141414]">{log.title_ru}</span>
                      <span className="text-[#6F6A63] ml-2">→ {log.user_phone}</span>
                      <p className="text-[12px] text-[#6F6A63] mt-0.5">{log.body_ru}</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded bg-[#16A34A]/15 text-[#16A34A] text-[11px] font-bold uppercase">
                      {log.channel} SENT
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: Store Legal & Owner Details (NO IBAN, Read-Only Status) */}
      {selectedStore && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7] shadow-2xl overflow-hidden">
            <div className="p-5 bg-[#FAF8F5] border-b border-[#E5DFD7] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={selectedStore.image} alt={selectedStore.nameRu} className="w-11 h-11 rounded-[10px] object-cover" />
                <div className="min-w-0">
                  <h3 className="text-[17px] font-extrabold text-[#141414] truncate">{selectedStore.nameRu}</h3>
                  <p className="text-[12px] text-[#6F6A63]">
                    {selectedStore.isOpen ? '● Сейчас открыто' : '● Сейчас закрыто / на паузе'} • ★ {selectedStore.rating}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStore(null)}
                className="w-8 h-8 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-[13.5px]">
              <div className="p-3.5 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6F6A63]">ИП / ТОО:</span>
                  <span className="font-bold text-[#141414] text-right">
                    {selectedStore.legalInfo?.entityName || 'Не заполнено'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6F6A63]">ИИН / БИН:</span>
                  <span className="font-mono font-bold text-[#141414]">
                    {selectedStore.legalInfo?.iinBin || 'Не заполнено'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6F6A63]">Владелец:</span>
                  <span className="font-bold text-[#141414] text-right">
                    {selectedStore.legalInfo?.ownerName || 'Не заполнено'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6F6A63]">Телефон:</span>
                  <span className="font-bold text-[#141414]">
                    {selectedStore.legalInfo?.ownerPhone || 'Не заполнено'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6F6A63]">Юр. адрес:</span>
                  <span className="font-medium text-[#141414] text-right">
                    {selectedStore.legalInfo?.legalAddress || selectedStore.addressRu}
                  </span>
                </div>
              </div>

              {selectedStore.legalInfo?.ownerPhone && (
                <a
                  href={`https://wa.me/${selectedStore.legalInfo.ownerPhone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="qala-btn-primary w-full py-3 text-[13.5px]"
                >
                  <MessageCircle size={15} />
                  <span>Написать владельцу в WhatsApp</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Daily 22:00 Owner Telegram Summary */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[22px] bg-[#FFFFFF] border border-[#E5DFD7] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-extrabold text-[#141414]">Ежедневная сводка 22:00</h3>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <pre className="p-4 rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] text-[12.5px] text-[#141414] whitespace-pre-wrap font-sans leading-relaxed">
              {dailyTelegramReport}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(dailyTelegramReport);
                setReportCopied(true);
                setTimeout(() => setReportCopied(false), 2000);
              }}
              className="qala-btn-primary w-full py-3 text-[14px]"
            >
              {reportCopied ? 'Скопировано для Telegram ✓' : 'Скопировать сводку'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SuperAdminPage() {
  return (
    <StaffAccessGate role="admin">
      <SuperAdminPageInner />
    </StaffAccessGate>
  );
}
