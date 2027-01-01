'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Bike,
  Camera,
  Check,
  ChevronDown,
  Download,
  FileText,
  Globe2,
  Home,
  ImagePlus,
  LayoutGrid,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  MoreVertical,
  Package,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store as StoreIcon,
  Tag,
  Users,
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
  const [tab, setTab] = useState<'orders' | 'stores' | 'leads' | 'cities' | 'marketing' | 'whatsapp'>('stores');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevLeadCountRef = useRef<number | null>(null);

  // Orders & Stores filters
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [storeSearch, setStoreSearch] = useState('');
  const [storeSort, setStoreSort] = useState<'rating' | 'orders' | 'open'>('rating');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Leads filter
  const [leadFilter, setLeadFilter] = useState<'all' | 'partner' | 'courier' | 'story_promo' | 'partner_support' | 'courier_sos'>('all');

  // Add Store collapsible form & Store Legal/Owner Detail Modal
  const [addStoreOpen, setAddStoreOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreCat, setNewStoreCat] = useState('restaurants');
  const [newStoreAddress, setNewStoreAddress] = useState('г. Абай, центр');
  const [newStoreImage, setNewStoreImage] = useState('/images/food-pizza.jpg');
  const [newStoreOwnerPhone, setNewStoreOwnerPhone] = useState('');
  const [newStorePartnerPin, setNewStorePartnerPin] = useState('');
  const [newStoreTariffMode, setNewStoreTariffMode] = useState<'pilot_free' | 'paid'>('paid');
  const [newStoreCommission, setNewStoreCommission] = useState('10');
  const [newStoreSubFee, setNewStoreSubFee] = useState('0');
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [storeCoverInput, setStoreCoverInput] = useState('');
  const [storeCoverSaving, setStoreCoverSaving] = useState(false);
  const [editOwnerPhone, setEditOwnerPhone] = useState('');
  const [editPartnerPin, setEditPartnerPin] = useState('');
  const [editCashierPin, setEditCashierPin] = useState('');
  const [editTariffMode, setEditTariffMode] = useState<'pilot_free' | 'paid'>('paid');
  const [editCommissionPct, setEditCommissionPct] = useState('10');
  const [editSubFee, setEditSubFee] = useState('0');
  const [billingSaving, setBillingSaving] = useState(false);
  const [copiedStoreLink, setCopiedStoreLink] = useState(false);
  const [nowMs] = useState(() => Date.now());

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

  const adminFetch = useCallback(async (url: string, init?: RequestInit) => {
    let token = '';
    try {
      token = sessionStorage.getItem('qala_staff_token_admin') || '';
    } catch {
      token = '';
    }
    const headers = new Headers(init?.headers || {});
    if (token) headers.set('x-qala-staff-token', token);
    const res = await fetch(url, { ...init, headers });
    if (res.status === 401) {
      try {
        sessionStorage.removeItem('qala_staff_auth_admin');
        sessionStorage.removeItem('qala_staff_token_admin');
      } catch {
        // ignore
      }
    }
    return res;
  }, []);

  const loadDashboard = useCallback(async () => {
    const res = await adminFetch('/api/v1/admin/dashboard');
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
    await adminFetch(`/api/v1/admin/cities/abay`, {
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
    await adminFetch(`/api/v1/admin/cities/${city.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !city.isActive }),
    });
    await loadDashboard();
  };

  const updateCityTariff = async (slug: string, field: string, val: number) => {
    await adminFetch(`/api/v1/admin/cities/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: val }),
    });
    await loadDashboard();
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    await adminFetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadDashboard();
  };

  const moderateProduct = async (productId: string, action: 'approve' | 'reject') => {
    await adminFetch(`/api/v1/admin/products/${encodeURIComponent(productId)}/moderate`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    await loadDashboard();
  };

  const readCoverFile = (file: File, onDone: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onDone(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const updateStoreImage = async (slug: string, image: string) => {
    if (!image.trim()) return;
    setStoreCoverSaving(true);
    try {
      const res = await adminFetch(`/api/v1/admin/stores/${encodeURIComponent(slug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: image.trim() }),
      });
      if (res.ok) {
        const updated = (await res.json()) as Store;
        setSelectedStore((prev) => (prev && prev.slug === slug ? updated : prev));
        setStoreCoverInput(updated.image);
        await loadDashboard();
      }
    } finally {
      setStoreCoverSaving(false);
    }
  };

  const moderateStoreImage = async (slug: string, action: 'approve' | 'reject') => {
    const res = await adminFetch(`/api/v1/admin/stores/${encodeURIComponent(slug)}/moderate-image`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      const updated = (await res.json()) as Store;
      setSelectedStore((prev) => (prev && prev.slug === slug ? updated : prev));
      await loadDashboard();
    }
  };

  const openStoreModal = (st: Store) => {
    setSelectedStore(st);
    setStoreCoverInput(st.image || '');
    setEditOwnerPhone(st.legalInfo?.ownerPhone || '');
    setEditPartnerPin(st.legalInfo?.partnerPin || '');
    setEditCashierPin(st.legalInfo?.cashierPin || '');
    setEditTariffMode(st.legalInfo?.tariffMode === 'pilot_free' ? 'pilot_free' : 'paid');
    setEditCommissionPct(String(st.legalInfo?.commissionPct ?? 10));
    setEditSubFee(String(st.legalInfo?.monthlySubscriptionFee ?? 0));
  };

  const updateStoreBilling = async (slug: string, patch: Record<string, unknown>) => {
    setBillingSaving(true);
    try {
      const res = await adminFetch(`/api/v1/admin/stores/${encodeURIComponent(slug)}/billing`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const updated = (await res.json()) as Store;
        setSelectedStore((prev) => (prev && prev.slug === slug ? updated : prev));
        await loadDashboard();
      }
    } finally {
      setBillingSaving(false);
    }
  };

  const handleAddStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    const res = await adminFetch('/api/v1/admin/stores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nameRu: newStoreName.trim(),
        categorySlug: newStoreCat,
        addressRu: newStoreAddress.trim(),
        image: newStoreImage.trim() || '/images/food-pizza.jpg',
        ownerPhone: newStoreOwnerPhone.trim() || undefined,
        partnerPin: newStorePartnerPin.trim() || undefined,
        tariffMode: newStoreTariffMode,
        commissionPct: Number(newStoreCommission) || 10,
        monthlySubscriptionFee: Number(newStoreSubFee) || 0,
      }),
    });
    if (res.ok) {
      setNewStoreName('');
      setNewStoreImage('/images/food-pizza.jpg');
      setNewStoreOwnerPhone('');
      setNewStorePartnerPin('');
      setAddStoreOpen(false);
      await loadDashboard();
    }
  };

  const updateUserAdmin = async (id: string, patch: { bonusBalance?: number; qalaPlusActive?: boolean }) => {
    await adminFetch(`/api/v1/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    await loadDashboard();
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    await adminFetch('/api/v1/admin/promocodes', {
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
    await adminFetch(`/api/v1/admin/promocodes/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    await loadDashboard();
  };

  const saveBanner = async () => {
    if (!data?.banners[0]) return;
    await adminFetch(`/api/v1/admin/banners/${data.banners[0].id}`, {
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
    <div className="min-h-dvh bg-[#FAF8F5] overflow-x-hidden pb-24 md:pb-8">
      {/* Super Admin HQ Header (matches QALA Супер-Админ HQ mockup) */}
      <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/95 backdrop-blur-xl border-b border-[#ECE6DE]">
        <div className="qala-container h-[60px] flex items-center justify-between gap-2">
          <QalaLogo size="sm" subtitle="СУПЕР-АДМИН HQ" />
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setTab('cities')}
              className="px-2.5 sm:px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[12px] font-bold text-[#141414] inline-flex items-center gap-1 cursor-pointer hover:bg-[#F3EFEA]"
            >
              <span>г. Абай</span>
              <ChevronDown size={13} className="text-[#6F6A63]" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playAdminAlert();
              }}
              className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center border cursor-pointer ${
                soundEnabled
                  ? 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#ECE6DE]'
              }`}
              title={soundEnabled ? 'Звук уведомлений включён' : 'Звук уведомлений выключен'}
            >
              {soundEnabled ? <Bell size={15} strokeWidth={1.8} /> : <VolumeX size={15} strokeWidth={1.8} />}
              {((data?.leads.length || 0) + (data?.pendingProducts?.length || 0)) > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC2626]" />
              )}
            </button>

            <Link
              href="/ru"
              className="px-3 py-1.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <ArrowLeft size={13} strokeWidth={1.8} />
              <span>На витрину</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="qala-container py-4 sm:py-5 space-y-4">
        {/* Global Launch Tariff Dark Banner (matches mockup) */}
        {abayCity && (
          <div className="rounded-[22px] bg-[#141414] text-[#FFFFFF] p-4 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[12px] bg-[#FACC15]/15 border border-[#EAB308]/35 flex items-center justify-center shrink-0">
                <Zap size={18} className="text-[#EAB308]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] sm:text-[15px] font-extrabold leading-snug">
                  Тариф запуска г. Абай: {isLaunchZeroActive ? '0 ₸ доставка • 0% комиссии' : 'Стандартный тариф'}
                </p>
                <p className="text-[12px] text-[#FFFFFF]/70 mt-0.5">
                  {isLaunchZeroActive
                    ? 'Все клиенты заказывают бесплатно, партнёры платят 0%'
                    : `Доставка ${formatTenge(abayCity.baseDeliveryFee)} • Комиссия ${abayCity.commissionPct}%`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleLaunchZeroTariff}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold cursor-pointer transition-colors ${
                  isLaunchZeroActive
                    ? 'bg-[#16A34A] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] text-[#141414]'
                }`}
              >
                {isLaunchZeroActive ? '● Режим 0 ₸ активен' : 'Включить 0 ₸ / 0%'}
              </button>

              <div className="flex items-center gap-2 text-[12px] text-[#FFFFFF]/75">
                <span>Бюджет 0 ₸:</span>
                <strong className="text-white">{formatTenge(freeDeliveryStats.spent)}</strong>
                <span>/ {formatTenge(freeDeliveryBudgetLimit)}</span>
              </div>
            </div>
          </div>
        )}

        {/* 2x2 KPI Grid matching Super Admin HQ mockup */}
        {data && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Оборот (GMV) with green sparkline */}
            <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px]">
              <span className="text-[12px] text-[#6F6A63] font-medium">Оборот (GMV)</span>
              <div className="flex items-end justify-between gap-2 mt-1.5">
                <div>
                  <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] leading-tight">
                    {formatTenge(data.metrics.gmv)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#16A34A] mt-1">+14% сегодня</p>
                </div>
                <svg viewBox="0 0 64 28" className="w-14 h-7 shrink-0 text-[#16A34A]" fill="none">
                  <path
                    d="M2 24 C12 24, 16 15, 24 17 C32 19, 36 8, 44 11 C50 13, 56 4, 62 3"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* Заказы (Live) */}
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px] text-left cursor-pointer hover:border-[#141414]/30 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] text-[#6F6A63] font-medium">Заказы (Live)</span>
                <span className="text-[11px] font-bold text-[#16A34A]">● Live</span>
              </div>
              <div className="mt-1.5">
                <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] leading-tight">
                  {data.metrics.totalOrders}
                </p>
                <p className="text-[11px] text-[#6F6A63] mt-1">{data.metrics.activeOrders} активных</p>
              </div>
            </button>

            {/* Заведения в сети */}
            <button
              type="button"
              onClick={() => setTab('stores')}
              className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px] text-left cursor-pointer hover:border-[#141414]/30 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] text-[#6F6A63] font-medium truncate">Заведения в сети</span>
                <span className="text-[11px] font-bold text-[#16A34A] shrink-0">● Активно</span>
              </div>
              <div className="mt-1.5">
                <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] leading-tight">
                  {data.stores.filter((s) => s.isOpen).length} / {data.metrics.storesCount}
                </p>
                <p className="text-[11px] text-[#6F6A63] mt-1">
                  На модерации: {data.pendingProducts?.length || 0} блюд
                </p>
              </div>
            </button>

            {/* Заявки и тикеты (soft red-tinted card) */}
            <button
              type="button"
              onClick={() => setTab('leads')}
              className="rounded-[22px] bg-[#FEF2F2] border border-[#FECACA] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px] text-left cursor-pointer hover:border-[#DC2626] transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] text-[#6F6A63] font-medium truncate">Заявки и тикеты</span>
                <span className="text-[11px] font-bold text-[#DC2626] inline-flex items-center gap-0.5 shrink-0">
                  <AlertTriangle size={11} />
                  <span>Срочно</span>
                </span>
              </div>
              <div className="mt-1.5">
                <p className="text-[20px] sm:text-[22px] font-extrabold text-[#DC2626] leading-tight">
                  {data.leads.length}
                </p>
                <p className="text-[11px] text-[#991B1B]/75 mt-1">Нажмите для разбора</p>
              </div>
            </button>
          </div>
        )}

        {/* Quick Pills Row (matches mockup) */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('leads')}
            className={`px-3 py-2 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'leads' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
            }`}
          >
            <Users size={13} />
            <span>Заявки и клиенты ({data?.leads.length || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('cities')}
            className={`px-3 py-2 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'cities' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
            }`}
          >
            <MapPin size={13} />
            <span>Тарифы и города</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('whatsapp')}
            className={`px-3 py-2 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'whatsapp' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
            }`}
          >
            <MessageSquare size={13} />
            <span>SMS / Уведомления</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setReportCopied(false);
              setReportModalOpen(true);
            }}
            className="hidden sm:inline-flex px-3 py-2 rounded-xl border bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] text-[12px] font-semibold items-center gap-1.5 cursor-pointer"
          >
            <FileText size={13} />
            <span>Сводка 22:00</span>
          </button>
        </div>

        {/* Desktop Section Tabs */}
        <div className="hidden md:flex flex-wrap gap-2">
          {[
            { id: 'stores', label: `Заведения (${data?.stores.length || 0})`, icon: StoreIcon },
            { id: 'orders', label: `Заказы онлайн (${data?.orders.length || 0})`, icon: Package },
            { id: 'leads', label: `Заявки, Сторис и Клиенты (${data?.leads.length || 0})`, icon: Users },
            { id: 'cities', label: 'Города и тарифы', icon: Globe2 },
            { id: 'marketing', label: 'Баннеры и промокоды', icon: Tag },
            { id: 'whatsapp', label: 'SMS / Уведомления', icon: MessageSquare },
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
                    className={`qala-chip px-3 py-1.5 text-[13px] ${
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
                className="qala-btn-secondary px-3.5 py-2 text-[13px]"
              >
                <Download size={14} />
                <span>Экспорт заказов CSV</span>
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="qala-card p-8 text-center text-[14px] text-[#6F6A63]">
                Заказов в выбранном статусе пока нет.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredOrders.map((ord) => (
                  <div key={ord.id} className="qala-card p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[16px] font-extrabold text-[#141414]">{ord.orderNumber}</span>
                        <p className="text-[13px] font-semibold text-[#6F6A63]">{ord.storeNameRu}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[11px] font-bold text-[#141414] uppercase">
                        {ord.status}
                      </span>
                    </div>

                    <div className="text-[13px] text-[#6F6A63] space-y-0.5">
                      <p>Клиент: <strong className="text-[#141414]">{ord.userName}</strong> ({ord.userPhone})</p>
                      <p>Сумма: <strong className="text-[#141414]">{formatTenge(ord.total)}</strong> • {ord.paymentMethod.toUpperCase()}</p>
                      {ord.courierName && <p>Курьер: {ord.courierName}</p>}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ord.status !== 'cooking' && ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'cooking')}
                          className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[12px] font-bold text-[#141414] cursor-pointer"
                        >
                          → Готовим
                        </button>
                      )}
                      {ord.status !== 'on_the_way' && ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'on_the_way')}
                          className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[12px] font-bold text-[#141414] cursor-pointer"
                        >
                          → В пути
                        </button>
                      )}
                      {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'delivered')}
                          className="px-2.5 py-1 rounded-full bg-[#16A34A]/15 text-[12px] font-bold text-[#16A34A] cursor-pointer"
                        >
                          ✓ Доставлен
                        </button>
                      )}
                      {ord.status !== 'cancelled' && ord.status !== 'delivered' && (
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(ord.id, 'cancelled')}
                          className="px-2.5 py-1 rounded-full bg-[#DC2626]/12 text-[12px] font-bold text-[#DC2626] cursor-pointer"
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
                    <ShieldCheck size={18} className="text-[#A16207]" />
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
                    <div key={prod.id} className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={prod.image} alt={prod.nameRu} className="w-12 h-12 rounded-[12px] object-cover shrink-0" />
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

            {/* Search + Filter + Add Store (+) Bar (matches mockup) */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6F6A63]" />
                <input
                  type="text"
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  placeholder="Поиск заведения или заказа..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#FFFFFF] border border-[#ECE6DE] text-[13px] text-[#141414] placeholder:text-[#9A948C] focus:outline-none focus:border-[#141414]"
                />
              </div>
              <button
                type="button"
                onClick={exportPartnersRegistryCsv}
                title="Экспорт реестра ИП/ТОО (CSV)"
                className="w-10 h-10 rounded-xl bg-[#FFFFFF] border border-[#ECE6DE] flex items-center justify-center text-[#141414] hover:bg-[#F3EFEA] cursor-pointer shrink-0"
              >
                <SlidersHorizontal size={16} />
              </button>
              <button
                type="button"
                onClick={() => setAddStoreOpen((v) => !v)}
                title="Добавить новое заведение"
                className="w-10 h-10 rounded-xl bg-[#141414] text-[#FFFFFF] flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus size={18} />
              </button>
            </div>

            {/* Collapsible Add New Store */}
            {addStoreOpen && (
              <div className="qala-card overflow-hidden">
                <form onSubmit={handleAddStore} className="p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <input
                      type="tel"
                      value={newStoreOwnerPhone}
                      onChange={(e) => setNewStoreOwnerPhone(e.target.value)}
                      placeholder="Телефон владельца (+7 ...)"
                      className="qala-input"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={newStorePartnerPin}
                        onChange={(e) => setNewStorePartnerPin(e.target.value)}
                        placeholder="PIN владельца"
                        className="qala-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setNewStorePartnerPin(String(Math.floor(100000 + Math.random() * 900000)))}
                        className="px-2.5 rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] text-[11px] font-bold text-[#141414] cursor-pointer shrink-0"
                        title="Сгенерировать PIN"
                      >
                        Авто
                      </button>
                    </div>
                    <select
                      value={newStoreTariffMode}
                      onChange={(e) => setNewStoreTariffMode(e.target.value as 'pilot_free' | 'paid')}
                      className="qala-input"
                    >
                      <option value="pilot_free">Пилот (1-й мес 0 ₸)</option>
                      <option value="paid">Платный с 1-го дня</option>
                    </select>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={newStoreCommission}
                        onChange={(e) => setNewStoreCommission(e.target.value)}
                        placeholder="Комиссия %"
                        className="qala-input w-1/2"
                        title="Комиссия %"
                      />
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={newStoreSubFee}
                        onChange={(e) => setNewStoreSubFee(e.target.value)}
                        placeholder="Подписка ₸"
                        className="qala-input w-1/2"
                        title="Ежемесячная подписка ₸"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 items-center pt-1">
                    <div className="aspect-video w-full rounded-[18px] overflow-hidden bg-[#F3EFEA] border border-[#ECE6DE] relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={newStoreImage || '/images/food-pizza.jpg'}
                        alt="Предпросмотр обложки 16:9"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-[8px] bg-[#141414]/75 text-[#FFFFFF] text-[10px] font-bold">
                        16:9 Витрина
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] font-bold text-[#141414] hover:border-[#141414]/30 cursor-pointer">
                          <ImagePlus size={14} />
                          <span>Загрузить фото обложки</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) readCoverFile(file, (url) => setNewStoreImage(url));
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={newStoreImage}
                          onChange={(e) => setNewStoreImage(e.target.value)}
                          placeholder="или вставьте URL обложки..."
                          className="qala-input flex-1 min-w-[180px]"
                        />
                      </div>
                      <button type="submit" className="qala-btn-primary w-full sm:w-auto px-5 py-2.5 text-[14px]">
                        Создать точку
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Section Header: Заведения в сети (N) + Billing Overview + Sort */}
            {(() => {
              const q = storeSearch.trim().toLowerCase();
              const weekAgoMs = nowMs - 7 * 86_400_000;
              const orderCountByStore = new Map<string, number>();
              const weekRevenueByStore = new Map<string, number>();
              for (const o of data.orders) {
                orderCountByStore.set(o.storeSlug, (orderCountByStore.get(o.storeSlug) || 0) + 1);
                if (o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= weekAgoMs) {
                  weekRevenueByStore.set(o.storeSlug, (weekRevenueByStore.get(o.storeSlug) || 0) + Number(o.total || 0));
                }
              }
              const calcWeeklyOwed = (st: Store) => {
                const li = st.legalInfo || {};
                if (li.tariffMode === 'pilot_free') return 0;
                const pct = li.commissionPct ?? 10;
                const weekRev = weekRevenueByStore.get(st.slug) || 0;
                const subWeekly = Math.round((li.monthlySubscriptionFee || 0) / 4);
                return Math.round((weekRev * pct) / 100) + subWeekly;
              };
              const blockedCount = data.stores.filter((s) => s.legalInfo?.isBlocked).length;
              const topCount = data.stores.filter((s) => s.topPinned).length;
              const totalWeeklyOwed = data.stores.reduce((sum, s) => sum + calcWeeklyOwed(s), 0);

              const exportBillingCsv = () => {
                const header = ['Заведение', 'Телефон владельца', 'Тариф', 'Комиссия %', 'Выручка 7д', 'К оплате QALA', 'Статус', 'ТОП'];
                const rows = data.stores.map((st) => [
                  st.nameRu,
                  st.legalInfo?.ownerPhone || '',
                  st.legalInfo?.tariffMode === 'pilot_free' ? 'Пилот 0 ₸' : 'Платный',
                  String(st.legalInfo?.commissionPct ?? 10),
                  String(weekRevenueByStore.get(st.slug) || 0),
                  String(calcWeeklyOwed(st)),
                  st.legalInfo?.isBlocked ? 'Заблокировано' : st.legalInfo?.billingStatus || 'paid',
                  st.topPinned ? 'Да' : 'Нет',
                ]);
                const csv = '\uFEFF' + [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `qala-billing-${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              };

              const list = data.stores
                .filter((st) => !q || st.nameRu.toLowerCase().includes(q) || st.cuisineRu.toLowerCase().includes(q))
                .sort((a, b) => {
                  if (storeSort === 'open') return Number(b.isOpen) - Number(a.isOpen);
                  if (storeSort === 'orders') {
                    return (orderCountByStore.get(b.slug) || 0) - (orderCountByStore.get(a.slug) || 0);
                  }
                  return b.rating - a.rating;
                });

              return (
                <div className="space-y-3">
                  {/* Super-Admin Weekly Billing & Control Strip */}
                  <div className="rounded-[20px] bg-[#141414] text-[#FFFFFF] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4 text-[12.5px]">
                      <div>
                        <p className="text-[#FFFFFF]/60 text-[11px]">Ожидается за неделю</p>
                        <p className="text-[16px] font-extrabold text-[#FACC15]">{formatTenge(totalWeeklyOwed)}</p>
                      </div>
                      <div>
                        <p className="text-[#FFFFFF]/60 text-[11px]">В ТОП-выдаче</p>
                        <p className="text-[15px] font-bold">{topCount} точ.</p>
                      </div>
                      <div>
                        <p className="text-[#FFFFFF]/60 text-[11px]">Заблокировано</p>
                        <p className={`text-[15px] font-bold ${blockedCount > 0 ? 'text-[#F87171]' : 'text-[#4ADE80]'}`}>
                          {blockedCount} точ.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={exportBillingCsv}
                      className="px-3.5 py-2 rounded-full bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Биллинг CSV</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[16px] font-extrabold text-[#141414]">
                      Заведения в сети ({list.length})
                    </h2>
                    <select
                      value={storeSort}
                      onChange={(e) => setStoreSort(e.target.value as typeof storeSort)}
                      className="text-[12px] font-semibold text-[#6F6A63] bg-transparent cursor-pointer focus:outline-none"
                    >
                      <option value="rating">По рейтингу</option>
                      <option value="orders">По заказам</option>
                      <option value="open">Сначала открытые</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {list.map((st) => {
                      const hasLegal = Boolean(st.legalInfo?.iinBin && st.legalInfo?.ownerPhone);
                      const hasOffer = Boolean(st.legalInfo?.offerAcceptedAt);
                      const isBlocked = Boolean(st.legalInfo?.isBlocked);
                      const isPilot = st.legalInfo?.tariffMode === 'pilot_free';
                      const weeklyOwed = calcWeeklyOwed(st);
                      const stOrders = orderCountByStore.get(st.slug) || 0;
                      const catLabel =
                        st.cuisineRu?.split('•')[0]?.trim() ||
                        (st.categorySlug === 'restaurants'
                          ? 'Ресторан'
                          : st.categorySlug === 'flowers'
                          ? 'Цветы'
                          : st.categorySlug === 'groceries'
                          ? 'Продукты'
                          : st.categorySlug === 'pharmacy'
                          ? 'Аптека'
                          : 'Кофе');
                      return (
                        <button
                          key={st.slug}
                          type="button"
                          onClick={() => openStoreModal(st)}
                          className={`rounded-[22px] bg-[#FFFFFF] border p-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            isBlocked
                              ? 'border-[#FCA5A5] bg-[#FEF2F2]/40'
                              : 'border-[#ECE6DE] hover:border-[#141414]/30'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={st.image}
                              alt={st.nameRu}
                              className="w-12 h-12 rounded-[12px] object-cover shrink-0 bg-[#F3EFEA]"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                <p className="text-[15px] font-bold text-[#141414] truncate">{st.nameRu}</p>
                                {isBlocked && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#DC2626] text-[#FFFFFF] text-[10px] font-bold shrink-0">
                                    БЛОК
                                  </span>
                                )}
                                {st.topPinned && !isBlocked && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#EAB308] text-[#FFFFFF] text-[10px] font-bold shrink-0">
                                    ТОП ★
                                  </span>
                                )}
                                {isPilot ? (
                                  <span className="px-1.5 py-0.5 rounded bg-[#16A34A]/12 text-[#15803D] text-[10px] font-bold shrink-0">
                                    Пилот 0 ₸
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 rounded bg-[#F3EFEA] text-[#141414] text-[10px] font-bold shrink-0">
                                    {st.legalInfo?.commissionPct ?? 10}% {weeklyOwed > 0 ? `• ${formatTenge(weeklyOwed)}` : ''}
                                  </span>
                                )}
                                {hasOffer && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#16A34A]/12 text-[#15803D] text-[10px] font-bold shrink-0">
                                    Оферта ✓
                                  </span>
                                )}
                                {!hasLegal && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#FACC15]/15 text-[#A16207] text-[10px] font-bold shrink-0">
                                    Нет БИН
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#6F6A63]">
                                <span className="px-2 py-0.5 rounded-[8px] bg-[#F3EFEA] text-[#141414] font-semibold">
                                  {catLabel}
                                </span>
                                <span className="inline-flex items-center gap-0.5 font-bold text-[#141414]">
                                  {st.rating}
                                  <Star size={11} className="fill-[#F59E0B] text-[#EAB308]" />
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full font-bold ${
                                    st.isOpen
                                      ? 'bg-[#16A34A]/15 text-[#15803D]'
                                      : 'bg-[#DC2626]/12 text-[#DC2626]'
                                  }`}
                                >
                                  {st.isOpen ? '● Открыто' : '● Закрыто'}
                                </span>
                                <span className="truncate">
                                  {stOrders > 0 ? `${stOrders} зак. • ` : ''}
                                  {st.etaMin}–{st.etaMax} мин
                                </span>
                              </div>
                            </div>
                          </div>
                          <MoreVertical size={16} className="text-[#9A948C] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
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
                  <p className="text-[15px] font-bold text-[#141414]">Курьерская служба г. Абай</p>
                  <p className="text-[12px] text-[#6F6A63]">
                    На маршруте сейчас: {courierStats.inTransit} • Доставлено всего: {courierStats.delivered} • Рейтинг: ★ {courierStats.avg}
                  </p>
                </div>
              </div>
              <Link href="/courier" className="qala-btn-secondary px-3.5 py-2 text-[13px]">
                Открыть Модуль курьера
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Leads / Stories / Support */}
              <div className="qala-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[17px] font-bold text-[#141414]">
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
                      { id: 'courier_sos', label: 'SOS Курьеров' },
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
                          : l.lead_type === 'courier_sos'
                          ? '🚨 SOS Курьер'
                          : l.lead_type;
                      return (
                        <div key={l.id} className="p-3.5 rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[14px] font-bold text-[#141414]">{l.name}</span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-semibold">
                              {badge}
                            </span>
                          </div>
                          <p className="text-[13px] text-[#141414]">
                            {l.phone !== 'partner-cabinet' ? `${l.phone} • ` : ''}г. {l.city} • {l.extra}
                          </p>
                          {l.comment && !l.comment.startsWith('data:image') && (
                            <p className="text-[12px] text-[#6F6A63]">«{l.comment}»</p>
                          )}
                          {l.comment && l.comment.startsWith('data:image') && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={l.comment} alt="Сторис" className="w-20 h-20 rounded-[12px] object-cover mt-1" />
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

              {/* Customers + Bonus Controls */}
              <div className="qala-card p-5 space-y-3.5">
                <h3 className="text-[17px] font-bold text-[#141414]">
                  Клиенты и бонусы ({data.users.length})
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
                          <p className="text-[13px] font-semibold text-[#141414] mt-0.5">
                            Бонусы: {formatTenge(u.bonusBalance)}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateUserAdmin(u.id, { bonusBalance: u.bonusBalance + 500 })}
                          className="px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[12px] font-bold text-[#141414] cursor-pointer"
                        >
                          +500 ₸
                        </button>
                        <button
                          type="button"
                          onClick={() => updateUserAdmin(u.id, { bonusBalance: Math.max(0, u.bonusBalance - 500) })}
                          className="px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[12px] font-bold text-[#6F6A63] cursor-pointer"
                        >
                          −500 ₸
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

                <div className="grid grid-cols-2 gap-2.5 text-[13px]">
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
                  className="qala-btn-primary w-full py-3 text-[14px]"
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
                      <span className="text-[13px] text-[#6F6A63] ml-2">{p.description_ru}</span>
                      <span className="text-[12px] text-[#6F6A63] block">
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
                Журнал автоматических уведомлений SMS / Уведомления
              </h3>
            </div>
            <div className="space-y-2">
              {data.whatsappLogs.length === 0 ? (
                <p className="text-[14px] text-[#6F6A63]">
                  Уведомления о статусах заказов («Принят», «Курьер в пути», «У двери», «Оцените заказ») логируются здесь в реальном времени.
                </p>
              ) : (
                data.whatsappLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE] flex flex-wrap items-center justify-between gap-2 text-[13px]"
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
          <div className="w-full max-w-md rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-2xl overflow-hidden">
            <div className="p-5 bg-[#FAF8F5] border-b border-[#ECE6DE] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={selectedStore.image} alt={selectedStore.nameRu} className="w-11 h-11 rounded-[12px] object-cover" />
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
                className="w-8 h-8 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-[14px] max-h-[80vh] overflow-y-auto">
              {/* Обложка заведения (16:9) — прямой контроль Супер-админа */}
              <div className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-extrabold text-[#141414] flex items-center gap-1.5">
                    <Camera size={14} />
                    Обложка заведения (16:9)
                  </span>
                  <label className="text-[12px] font-bold text-[#141414] underline cursor-pointer">
                    Загрузить файл
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) readCoverFile(file, (url) => setStoreCoverInput(url));
                      }}
                    />
                  </label>
                </div>
                <div className="aspect-video w-full rounded-[12px] overflow-hidden bg-[#F3EFEA] border border-[#ECE6DE]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={storeCoverInput || selectedStore.image}
                    alt={selectedStore.nameRu}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={storeCoverInput}
                    onChange={(e) => setStoreCoverInput(e.target.value)}
                    placeholder="URL фото обложки..."
                    className="qala-input flex-1 text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={storeCoverSaving || !storeCoverInput.trim()}
                    onClick={() => updateStoreImage(selectedStore.slug, storeCoverInput)}
                    className="px-3.5 py-2 rounded-xl bg-[#141414] text-[#FFFFFF] text-[12px] font-bold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {storeCoverSaving ? 'Сохранение...' : 'Обновить фото заведения'}
                  </button>
                </div>
                {selectedStore.legalInfo?.pendingImage && (
                  <div className="pt-2 border-t border-[#ECE6DE] space-y-2">
                    <p className="text-[12px] font-bold text-[#A16207]">
                      ⏳ Владелец отправил новую обложку на модерацию:
                    </p>
                    <div className="aspect-video w-full rounded-[12px] overflow-hidden border-2 border-[#F59E0B]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedStore.legalInfo.pendingImage}
                        alt="Новая обложка"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => moderateStoreImage(selectedStore.slug, 'approve')}
                        className="flex-1 py-2 rounded-xl bg-[#16A34A] text-[#FFFFFF] text-[12px] font-bold cursor-pointer"
                      >
                        ✓ Одобрить
                      </button>
                      <button
                        type="button"
                        onClick={() => moderateStoreImage(selectedStore.slug, 'reject')}
                        className="flex-1 py-2 rounded-xl bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-[12px] font-bold cursor-pointer"
                      >
                        Отклонить
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-2">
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
                <div className="flex justify-between gap-2 pt-1 border-t border-[#ECE6DE]">
                  <span className="text-[#6F6A63]">Оферта QALA:</span>
                  {selectedStore.legalInfo?.offerAcceptedAt ? (
                    <span className="font-bold text-[#15803D] text-right">
                      ✓ Подписана ({new Date(selectedStore.legalInfo.offerAcceptedAt).toLocaleDateString('ru-RU')})
                    </span>
                  ) : (
                    <span className="font-bold text-[#A16207]">⚠ Не подписана</span>
                  )}
                </div>
              </div>

              {/* Super-Admin Power Controls: Block, TOP Boost, Mark Paid, Copy Partner Link */}
              <div className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-2.5">
                <p className="text-[12px] font-extrabold text-[#141414]">Управление заведением и биллинг</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={billingSaving}
                    onClick={() =>
                      updateStoreBilling(selectedStore.slug, {
                        isBlocked: !selectedStore.legalInfo?.isBlocked,
                        blockedReason: !selectedStore.legalInfo?.isBlocked
                          ? 'Просрочка оплаты подписки / комиссии (п. 7.3 оферты)'
                          : '',
                        billingStatus: !selectedStore.legalInfo?.isBlocked ? 'overdue' : 'paid',
                      })
                    }
                    className={`py-2 px-3 rounded-xl text-[12px] font-bold cursor-pointer ${
                      selectedStore.legalInfo?.isBlocked
                        ? 'bg-[#16A34A] text-[#FFFFFF]'
                        : 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                    }`}
                  >
                    {selectedStore.legalInfo?.isBlocked ? '✓ Разблокировать витрину' : '⛔ Заблокировать (неоплата)'}
                  </button>
                  <button
                    type="button"
                    disabled={billingSaving}
                    onClick={() => {
                      const nextTop = !selectedStore.topPinned;
                      const plus30 = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
                      void updateStoreBilling(selectedStore.slug, {
                        topPinned: nextTop,
                        topPinnedUntil: nextTop ? plus30 : '',
                      });
                    }}
                    className={`py-2 px-3 rounded-xl text-[12px] font-bold cursor-pointer ${
                      selectedStore.topPinned
                        ? 'bg-[#EAB308] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] border border-[#ECE6DE] text-[#141414]'
                    }`}
                  >
                    {selectedStore.topPinned ? '★ В ТОП (снять)' : '★ В ТОП (+30 дней)'}
                  </button>
                  <button
                    type="button"
                    disabled={billingSaving}
                    onClick={() => updateStoreBilling(selectedStore.slug, { billingStatus: 'paid', isBlocked: false })}
                    className="py-2 px-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[12px] font-bold cursor-pointer"
                  >
                    ✓ Оплата получена
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/partner?store=${encodeURIComponent(selectedStore.slug)}`;
                      try {
                        void navigator.clipboard.writeText(url);
                        setCopiedStoreLink(true);
                        setTimeout(() => setCopiedStoreLink(false), 1800);
                      } catch {
                        // ignore
                      }
                    }}
                    className="py-2 px-3 rounded-xl bg-[#FFFFFF] border border-[#ECE6DE] text-[#141414] text-[12px] font-bold cursor-pointer"
                  >
                    {copiedStoreLink ? '✓ Ссылка скопирована' : '🔗 Ссылка кабинета'}
                  </button>
                </div>

                {/* Tariff + Owner Phone + Per-store PINs */}
                <div className="pt-2 border-t border-[#ECE6DE] space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={editTariffMode}
                      onChange={(e) => setEditTariffMode(e.target.value as 'pilot_free' | 'paid')}
                      className="qala-input !py-1.5 !text-[12px]"
                    >
                      <option value="pilot_free">Пилот 0 ₸</option>
                      <option value="paid">Платный</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={editCommissionPct}
                      onChange={(e) => setEditCommissionPct(e.target.value)}
                      placeholder="Комиссия %"
                      className="qala-input !py-1.5 !text-[12px]"
                      title="Комиссия %"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={editSubFee}
                      onChange={(e) => setEditSubFee(e.target.value)}
                      placeholder="Подписка ₸"
                      className="qala-input !py-1.5 !text-[12px]"
                      title="Подписка ₸/мес"
                    />
                  </div>
                  <input
                    type="tel"
                    value={editOwnerPhone}
                    onChange={(e) => setEditOwnerPhone(e.target.value)}
                    placeholder="Телефон владельца для сброса PIN (+7 ...)"
                    className="qala-input !py-1.5 !text-[12px]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={editPartnerPin}
                      onChange={(e) => setEditPartnerPin(e.target.value)}
                      placeholder="PIN владельца (/partner)"
                      className="qala-input !py-1.5 !text-[12px]"
                    />
                    <input
                      type="text"
                      value={editCashierPin}
                      onChange={(e) => setEditCashierPin(e.target.value)}
                      placeholder="PIN кассира (/cashier)"
                      className="qala-input !py-1.5 !text-[12px]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={billingSaving}
                    onClick={() =>
                      updateStoreBilling(selectedStore.slug, {
                        tariffMode: editTariffMode,
                        commissionPct: Number(editCommissionPct) || 0,
                        monthlySubscriptionFee: Number(editSubFee) || 0,
                        ownerPhone: editOwnerPhone.trim(),
                        partnerPin: editPartnerPin.trim(),
                        cashierPin: editCashierPin.trim(),
                      })
                    }
                    className="qala-btn-primary w-full py-2 text-[12.5px] cursor-pointer disabled:opacity-50"
                  >
                    {billingSaving ? 'Сохраняем...' : 'Сохранить тариф, телефон и PIN-коды'}
                  </button>
                </div>
              </div>

              {selectedStore.legalInfo?.ownerPhone && (
                <a
                  href={`tel:${selectedStore.legalInfo.ownerPhone}`}
                  className="qala-btn-secondary w-full py-3 text-[14px]"
                >
                  <span>Позвонить владельцу ({selectedStore.legalInfo.ownerPhone})</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Daily 22:00 Owner Telegram Summary */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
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
            <pre className="p-4 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] whitespace-pre-wrap font-sans leading-relaxed">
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

      {/* MODAL 3: Mobile "Ещё" Sheet (Budget 0₸, Summary 22:00, CSV Export, Cities, WhatsApp) */}
      {moreMenuOpen && (
        <div className="fixed inset-0 z-50 bg-[#141414]/50 backdrop-blur-xs flex items-end justify-center md:hidden">
          <div className="w-full rounded-t-[28px] bg-[#FFFFFF] border-t border-[#ECE6DE] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-[#141414]">Управление HQ</h3>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#141414]">Бюджет доставки 0 ₸</span>
                <span className="text-[#6F6A63]">{freeDeliveryStats.count} зак.</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[16px] font-extrabold text-[#141414]">
                  {formatTenge(freeDeliveryStats.spent)}
                </span>
                <input
                  type="number"
                  value={freeDeliveryBudgetLimit}
                  onChange={(e) => setFreeDeliveryBudgetLimit(Number(e.target.value) || 0)}
                  className="w-24 px-2 py-1 rounded-lg bg-white border border-[#ECE6DE] text-[12px] font-bold text-right"
                />
              </div>
              <div className="h-2 rounded-full bg-[#E5DFD7] overflow-hidden">
                <div
                  className={`h-full rounded-full ${freeDeliveryStats.pct >= 80 ? 'bg-[#DC2626]' : 'bg-[#141414]'}`}
                  style={{ width: `${freeDeliveryStats.pct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setReportCopied(false);
                  setReportModalOpen(true);
                }}
                className="qala-btn-secondary py-2.5 text-[13px] font-bold"
              >
                Сводка 22:00
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  exportPartnersRegistryCsv();
                }}
                className="qala-btn-secondary py-2.5 text-[13px] font-bold"
              >
                Реестр ИП/ТОО (CSV)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setTab('cities');
                }}
                className="qala-btn-secondary py-2.5 text-[13px] font-bold"
              >
                Тарифы и города
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreMenuOpen(false);
                  setTab('whatsapp');
                }}
                className="qala-btn-secondary py-2.5 text-[13px] font-bold"
              >
                SMS / Уведомления
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (matches QALA Супер-Админ HQ mockup) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#ECE6DE] px-2 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-15">
          <button
            type="button"
            onClick={() => {
              setTab('stores');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'stores' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Home size={19} strokeWidth={tab === 'stores' ? 2.2 : 1.7} />
            <span>Главная</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'orders' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Package size={19} strokeWidth={tab === 'orders' ? 2.2 : 1.7} />
            <span>Заказы</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('stores')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'stores' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <div className="relative">
              <StoreIcon size={19} strokeWidth={tab === 'stores' ? 2.2 : 1.7} />
              {(data?.pendingProducts?.length || 0) > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[10px] font-extrabold flex items-center justify-center">
                  {data?.pendingProducts?.length}
                </span>
              )}
            </div>
            <span>Заведения</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('marketing')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              tab === 'marketing' ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Tag size={19} strokeWidth={tab === 'marketing' ? 2.2 : 1.7} />
            <span>Маркетинг</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              moreMenuOpen || tab === 'cities' || tab === 'whatsapp' || tab === 'leads'
                ? 'text-[#141414]'
                : 'text-[#6F6A63]'
            }`}
          >
            <LayoutGrid size={19} strokeWidth={1.7} />
            <span>Ещё</span>
          </button>
        </div>
      </nav>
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
