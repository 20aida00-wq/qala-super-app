'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { userFetch } from '@/lib/authHeaders';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Gift,
  Globe,
  Headphones,
  Heart,
  Info,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from '@/components/AnimatedOverlay';
import { StoreCard } from '@/components/StoreCard';
import { EmptyState } from '@/components/EmptyState';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Order, Store } from '@/lib/types';

type SubScreen =
  | null
  | 'account'
  | 'orders'
  | 'support'
  | 'addresses'
  | 'settings'
  | 'qalaplus'
  | 'promos'
  | 'payments'
  | 'favorites'
  | 'notifications'
  | 'info'
  | 'offer'
  | 'privacy';

function ProfilePageInner() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const {
    user,
    openAuthModal,
    signOut,
    refreshUser,
    repeatOrderToCart,
    setAddressModalOpen,
    openStoreSheet,
    notifications,
    pushPermission,
    requestPushPermission,
  } = useQala();

  const [orders, setOrders] = useState<Order[]>([]);
  const [allStores, setAllStores] = useState<Store[]>([]);
  const [activeScreen, setActiveScreen] = useState<SubScreen>(null);
  const [nameInput, setNameInput] = useState('');
  const [nameSaved, setNameSaved] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');

  // Left-edge swipe-right-to-back state for sub-screens
  const [dragX, setDragX] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/stores')
      .then((r) => r.json())
      .then((list) => {
        if (active && Array.isArray(list)) setAllStores(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    userFetch(`/api/v1/orders?userPhone=${encodeURIComponent(user.phone)}`)
      .then((r) => r.json())
      .then((list) => {
        if (active && Array.isArray(list)) setOrders(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const screen = searchParams.get('screen');
    if (screen === 'orders' || screen === 'offer' || screen === 'privacy') {
      Promise.resolve().then(() => {
        setActiveScreen(screen);
      });
    }
  }, [searchParams]);

  const openSubScreen = (screen: Exclude<SubScreen, null>) => {
    if (screen === 'account' && user) {
      setNameInput(user.fullName);
      setNameSaved(false);
    }
    setDragX(0);
    setSwiping(false);
    setActiveScreen(screen);
  };

  const closeSubScreen = () => {
    setDragX(0);
    setSwiping(false);
    touchStartX.current = null;
    touchStartY.current = null;
    setActiveScreen(null);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch.clientX <= 40) {
      touchStartX.current = touch.clientX;
      touchStartY.current = touch.clientY;
      setSwiping(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = Math.abs(e.touches[0].clientY - touchStartY.current);
    if (dx > 0 && dx > dy) {
      setDragX(dx);
    }
  };

  const handleTouchEnd = () => {
    setSwiping(false);
    if (dragX > 100) {
      closeSubScreen();
    } else {
      setDragX(0);
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  if (!user) {
    return (
      <div className="qala-container py-12 max-w-xl">
        <EmptyState
          icon={User}
          title={t.signInTitle}
          description={
            lang === 'kz'
              ? 'QALA Plus жазылымын, бонустарды және тапсырыстар тарихын басқару үшін телефон нөмірі арқылы кіріңіз.'
              : 'Войдите по номеру телефона, чтобы управлять подпиской QALA Plus, бонусами и историей заказов.'
          }
          ctaLabel={t.signIn}
          onAction={() => openAuthModal()}
        />
      </div>
    );
  }

  const initials = user.fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const saveName = async () => {
    if (!nameInput.trim()) return;
    await userFetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: nameInput.trim() }),
    });
    await refreshUser(user.phone);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2000);
  };

  const toggleQalaPlus = async (nextActive: boolean, plan = 'monthly') => {
    const res = await userFetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qalaPlusActive: nextActive, qalaPlusPlan: plan }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      window.alert(data.error || 'Подписка QALA+ активируется после оплаты через поддержку QALA.');
      return;
    }
    await refreshUser(user.phone);
  };

  const favoriteStores = allStores.filter((s) => user.favorites.includes(s.slug));
  const defaultCard = user.cards.find((c) => c.isDefault) || user.cards[0];

  const subScreenTitles: Record<Exclude<SubScreen, null>, string> = {
    account: lang === 'kz' ? 'Жеке деректер' : 'Личные данные',
    orders: t.myOrders,
    support: t.support247,
    addresses: t.savedAddresses,
    settings: lang === 'kz' ? 'Баптаулар' : 'Настройки',
    qalaplus: 'QALA Plus',
    promos: lang === 'kz' ? 'Жеңілдіктер мен промокодтар' : 'Скидки и промокоды',
    payments: t.paymentMethods,
    favorites: t.favorites,
    notifications: t.notifications,
    info: lang === 'kz' ? 'Сервис туралы ақпарат' : 'Информация о QALA',
    offer: t.publicOffer,
    privacy: t.privacyPolicy,
  };

  return (
    <>
      {/* Main Profile View (scales back smoothly when a right-to-left sub-screen opens) */}
      <div
        className={`qala-container pt-[max(12px,env(safe-area-inset-top))] pb-3 md:py-7 max-w-[560px] space-y-3.5 will-change-transform transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
          activeScreen ? 'scale-[0.97] opacity-85' : 'scale-100 opacity-100'
        }`}
      >
        {/* Unified Top Navigation Bar */}
        <div className="flex items-center gap-3 h-11">
          <button
            type="button"
            onClick={() => router.back()}
            className="qala-icon-btn shrink-0"
            aria-label="Back"
          >
            <ArrowLeft size={18} strokeWidth={1.9} />
          </button>
          <span className="text-[20px] font-bold text-[#141414] tracking-[-0.02em]">{t.profile}</span>
        </div>

        {/* 1. Top User Card (Avatar + yellow PLUS badge + Name → + Phone) */}
        <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] px-5 py-6 flex flex-col items-center text-center">
          <div className="relative">
            <div className="w-[74px] h-[74px] rounded-full bg-[#141414] text-[#FFFFFF] text-[24px] font-bold flex items-center justify-center shadow-sm">
              {initials || <User size={32} strokeWidth={1.5} />}
            </div>
            {user.qalaPlusActive && (
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#EAB308] border-2 border-[#FFFFFF] text-[#FFFFFF] text-[10px] font-extrabold tracking-wide whitespace-nowrap">
                PLUS
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => openSubScreen('account')}
            className="mt-4 inline-flex items-center gap-1.5 group cursor-pointer qala-press"
          >
            <h1 className="text-[20px] font-bold text-[#141414] tracking-[-0.02em]">
              {user.fullName}
            </h1>
            <ArrowRight
              size={18}
              strokeWidth={2}
              className="text-[#141414] group-hover:translate-x-0.5 transition-transform"
            />
          </button>
          <p className="text-[14px] text-[#6F6A63] mt-0.5 font-medium qala-nums">{user.phone}</p>
        </div>

        {/* 2. Black QALA Plus Card with Yellow Accent */}
        <button
          type="button"
          onClick={() => openSubScreen('qalaplus')}
          className="w-full rounded-[22px] bg-[#141414] hover:bg-[#222222] text-[#FFFFFF] px-4 py-4 shadow-[var(--shadow-lift)] flex items-center justify-between gap-3 text-left cursor-pointer qala-press"
        >
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <Star size={16} className="fill-[#F59E0B] text-[#F59E0B] shrink-0" />
              <span className="text-[16px] font-bold">QALA Plus</span>
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-[#FFFFFF]/80 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold">
                {user.qalaPlusActive
                  ? lang === 'kz'
                    ? 'Белсенді'
                    : 'Активна'
                  : lang === 'kz'
                  ? 'Өшірулі'
                  : 'Не активна'}
              </span>
              <span className="truncate">
                • {lang === 'kz' ? '5% кешбэк және тегін жеткізу' : 'Кешбэк 5% и бесплатная доставка'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 qala-nums">
            <span className="text-[15px] font-bold text-[#FACC15]">{formatTenge(user.bonusBalance)}</span>
            <ChevronRight size={17} strokeWidth={1.85} className="text-[#FFFFFF]/75" />
          </div>
        </button>

        {/* 3. 4 Quick Action Tiles (18px radius matching StoreSheet metric cards) */}
        <div className="grid grid-cols-4 gap-2.5">
          {[
            { id: 'orders' as const, label: lang === 'kz' ? 'Тапсырыстар' : 'Заказы', icon: Clock },
            { id: 'support' as const, label: lang === 'kz' ? 'Қолдау' : 'Поддержка', icon: Headphones },
            { id: 'addresses' as const, label: lang === 'kz' ? 'Мекенжайлар' : 'Адреса', icon: MapPin },
            { id: 'settings' as const, label: lang === 'kz' ? 'Баптаулар' : 'Настройки', icon: Settings },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => openSubScreen(btn.id)}
                className="rounded-[18px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:bg-[#FAF8F5] py-3.5 px-1.5 flex flex-col items-center justify-center gap-2 cursor-pointer qala-press"
              >
                <Icon size={20} strokeWidth={1.75} className="text-[#141414]" />
                <span className="text-[12px] font-medium text-[#141414] truncate max-w-full">
                  {btn.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 4. Grouped Menu Cards (22px radius + Soft Hairline + Cream Icon Circles) */}
        <div className="space-y-3">
          {/* Group 1: Promos & Payment Methods */}
          <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] overflow-hidden divide-y divide-[#F3EFEA]">
            <button
              type="button"
              onClick={() => openSubScreen('promos')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] flex items-center justify-center shrink-0">
                  <Gift size={17} strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#141414]">
                    {lang === 'kz' ? 'Жеңілдіктер мен промокодтар' : 'Скидки и промокоды'}
                  </p>
                  <p className="text-[13px] text-[#6F6A63] truncate">
                    {lang === 'kz' ? 'Промокодты енгізу немесе көшіру' : 'Ввести или скопировать промокод'}
                  </p>
                </div>
              </div>
              <ChevronRight size={18} strokeWidth={1.75} className="text-[#9C968E] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openSubScreen('payments')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] flex items-center justify-center shrink-0">
                  <CreditCard size={17} strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#141414]">{t.paymentMethods}</p>
                  <p className="text-[13px] text-[#6F6A63] truncate">
                    {defaultCard ? `${defaultCard.brand} ${defaultCard.masked}` : 'Kaspi Pay'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] text-[11px] font-semibold">
                  Kaspi
                </span>
                <ChevronRight size={18} strokeWidth={1.75} className="text-[#9C968E]" />
              </div>
            </button>
          </div>

          {/* Group 2: Favorites & Notifications */}
          <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] overflow-hidden divide-y divide-[#F3EFEA]">
            <button
              type="button"
              onClick={() => openSubScreen('favorites')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] flex items-center justify-center shrink-0">
                  <Heart size={17} strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#141414]">{t.favorites}</p>
                  <p className="text-[13px] text-[#6F6A63] truncate">
                    {favoriteStores.length}{' '}
                    {lang === 'kz' ? 'таңдаулы мекеме' : 'сохранённых заведений'}
                  </p>
                </div>
              </div>
              <ChevronRight size={18} strokeWidth={1.75} className="text-[#9C968E] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => openSubScreen('notifications')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] flex items-center justify-center shrink-0">
                  <Bell size={17} strokeWidth={1.75} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-[#141414]">{t.notifications}</p>
                  <p className="text-[13px] text-[#6F6A63] truncate">WhatsApp + Web</p>
                </div>
              </div>
              <ChevronRight size={18} strokeWidth={1.75} className="text-[#9C968E] shrink-0" />
            </button>
          </div>

          {/* Group 3: Info & Sign Out */}
          <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] overflow-hidden divide-y divide-[#F3EFEA]">
            <button
              type="button"
              onClick={() => openSubScreen('info')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF8F5] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] flex items-center justify-center shrink-0">
                  <Info size={17} strokeWidth={1.75} />
                </span>
                <p className="text-[15px] font-semibold text-[#141414]">
                  {lang === 'kz' ? 'Ақпарат' : 'Информация'}
                </p>
              </div>
              <ChevronRight size={18} strokeWidth={1.75} className="text-[#9C968E] shrink-0" />
            </button>

            <button
              type="button"
              onClick={signOut}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#DC2626]/5 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center shrink-0">
                  <LogOut size={17} strokeWidth={1.75} />
                </span>
                <p className="text-[15px] font-semibold text-[#DC2626]">{t.signOut}</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT-TO-LEFT SLIDING SUB-SCREEN */}
      <AnimatedOverlay
        open={Boolean(activeScreen)}
        onClose={closeSubScreen}
        variant="drawer-right"
        zIndexClass="z-[80]"
        ariaLabel={activeScreen ? subScreenTitles[activeScreen] : 'Profile detail'}
      >
        {(visible) => (
          <aside
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={
              visible && dragX > 0
                ? {
                    transform: `translateX(${dragX}px)`,
                    transition: swiping ? 'none' : undefined,
                  }
                : undefined
            }
            className={`w-full md:max-w-[560px] bg-[#FAF8F5] h-[100dvh] shadow-2xl md:border-l md:border-[#ECE6DE] flex flex-col will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              visible ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            {/* Unified Sub-Screen Header */}
            <div className="px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] border-b border-[#ECE6DE] bg-[#FAF8F5]/92 backdrop-blur-xl flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={closeSubScreen}
                className="qala-icon-btn"
                aria-label="Back"
              >
                <ArrowLeft size={18} strokeWidth={1.9} />
              </button>
              <h2 className="text-[18px] font-bold text-[#141414] truncate">
                {activeScreen ? subScreenTitles[activeScreen] : ''}
              </h2>
            </div>

            {/* Sub-Screen Body */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-[max(24px,env(safe-area-inset-bottom))] bg-[#FAF8F5] space-y-4">
              {/* 1. ACCOUNT / EDIT NAME */}
              {activeScreen === 'account' && (
                <div className="space-y-4">
                  <div className="qala-card p-5 space-y-4">
                    <div>
                      <label className="block text-[13px] font-semibold text-[#6F6A63] mb-1.5">
                        {lang === 'kz' ? 'Аты-жөні' : 'Имя'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          className="qala-input"
                        />
                        <button
                          type="button"
                          onClick={saveName}
                          className="qala-btn-primary px-4 text-[14px] shrink-0"
                        >
                          {nameSaved ? <Check size={16} /> : lang === 'kz' ? 'Сақтау' : 'Сохранить'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[13px] font-semibold text-[#6F6A63] mb-1.5">
                        {lang === 'kz' ? 'Телефон нөмірі' : 'Номер телефона'}
                      </label>
                      <input
                        type="text"
                        disabled
                        value={user.phone}
                        className="qala-input opacity-70 cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 2. MY ORDERS */}
              {activeScreen === 'orders' && (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <EmptyState
                      icon={Package}
                      title={t.emptyOrdersTitle}
                      description={t.emptyOrdersDesc}
                      ctaLabel={t.backToCatalog}
                      ctaHref={`/${lang}`}
                    />
                  ) : (
                    orders.map((ord) => {
                      const isActive = ['created', 'cooking', 'on_the_way', 'at_door'].includes(
                        ord.status
                      );
                      return (
                        <div key={ord.id} className="qala-card p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-[16px] font-bold text-[#141414]">
                                {pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                              </p>
                              <p className="text-[12px] text-[#6F6A63]">{ord.orderNumber}</p>
                            </div>
                            {isActive ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold shrink-0">
                                {t.activeOrderInWay}
                              </span>
                            ) : ord.status === 'delivered' ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#16A34A]/12 text-[#16A34A] text-[11px] font-semibold shrink-0">
                                {t.orderStatusDelivered}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#F3EFEA] text-[#6F6A63] text-[11px] font-semibold shrink-0">
                                {t.orderStatusCancelled}
                              </span>
                            )}
                          </div>

                          <p className="text-[13px] text-[#6F6A63]">
                            {ord.items
                              .map((i) => `${i.quantity}× ${pickText(lang, i.nameRu, i.nameKz)}`)
                              .join(', ')}
                          </p>

                          <div className="flex items-center justify-between pt-2 border-t border-[#F3EFEA]">
                            <span className="text-[15px] font-bold text-[#141414]">
                              {formatTenge(ord.total)}
                            </span>
                            <div className="flex items-center gap-2">
                              {isActive ? (
                                <Link
                                  href={`/${lang}/orders/${ord.id}`}
                                  onClick={closeSubScreen}
                                  className="qala-btn-primary px-4 py-2 text-[13px]"
                                >
                                  {t.trackOrder} →
                                </Link>
                              ) : (
                                <>
                                  <Link
                                    href={`/${lang}/orders/${ord.id}`}
                                    onClick={closeSubScreen}
                                    className="qala-btn-secondary px-3 py-2 text-[13px]"
                                  >
                                    {lang === 'kz' ? 'Толығырақ' : 'Детали'}
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void repeatOrderToCart(ord);
                                      closeSubScreen();
                                    }}
                                    className="qala-btn-primary px-3.5 py-2 text-[13px]"
                                  >
                                    <RotateCcw size={13} strokeWidth={1.75} />
                                    <span>{t.repeatOrder}</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* 3. SUPPORT 24/7 */}
              {activeScreen === 'support' && (
                <div className="qala-card p-5 space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#F3EFEA] flex items-center justify-center text-[#141414]">
                    <Headphones size={24} strokeWidth={1.6} />
                  </div>
                  <div>
                    <h3 className="text-[18px] font-bold text-[#141414]">{t.support247}</h3>
                    <p className="text-[14px] text-[#6F6A63] mt-1 leading-relaxed">
                      {lang === 'kz'
                        ? 'Абай қаласындағы QALA қолдау қызметі WhatsApp және Telegram арқылы орташа есеппен 45 секундта жауап береді.'
                        : 'Операторы службы заботы QALA в г. Абай отвечают в среднем за 45 секунд в WhatsApp и Telegram.'}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <a
                      href="https://wa.me/77015550142"
                      target="_blank"
                      rel="noreferrer"
                      className="qala-btn-primary py-3 text-[14px]"
                    >
                      {lang === 'kz' ? 'WhatsApp-қа жазу' : 'Написать в WhatsApp'}
                    </a>
                    <a
                      href="https://t.me/qala_support"
                      target="_blank"
                      rel="noreferrer"
                      className="qala-btn-secondary py-3 text-[14px]"
                    >
                      Telegram-бот
                    </a>
                  </div>
                </div>
              )}

              {/* 4. SAVED ADDRESSES */}
              {activeScreen === 'addresses' && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setAddressModalOpen(true)}
                    className="qala-btn-primary w-full py-3.5 text-[14px]"
                  >
                    + {lang === 'kz' ? 'Картадан қосу' : 'Добавить адрес на карте'}
                  </button>

                  {user.addresses.map((a, idx) => (
                    <div
                      key={a.id || idx}
                      className="qala-card p-4 flex items-center gap-3"
                    >
                      <span className="w-10 h-10 rounded-full bg-[#F3EFEA] flex items-center justify-center text-[#141414] shrink-0">
                        <MapPin size={18} strokeWidth={1.6} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#141414]">
                          {a.label ? `${a.label} — ` : ''}
                          {t.cityAbay}, {a.street}
                        </p>
                        <p className="text-[13px] text-[#6F6A63]">
                          Кв. {a.apartment || '—'}, подъезд {a.entrance || '—'}, этаж {a.floor || '—'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 5. SETTINGS (LANGUAGE RU/KZ) */}
              {activeScreen === 'settings' && (
                <div className="qala-card p-5 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <Globe size={18} strokeWidth={1.6} className="text-[#141414]" />
                    <h3 className="text-[16px] font-bold text-[#141414]">
                      {lang === 'kz' ? 'Қолданба тілі' : 'Язык приложения'}
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      href="/ru/profile"
                      className={`py-3 rounded-[12px] text-center text-[14px] font-semibold border transition-colors ${
                        lang === 'ru'
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#F3EFEA] text-[#141414] border-transparent'
                      }`}
                    >
                      Русский
                    </Link>
                    <Link
                      href="/kz/profile"
                      className={`py-3 rounded-[12px] text-center text-[14px] font-semibold border transition-colors ${
                        lang === 'kz'
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#F3EFEA] text-[#141414] border-transparent'
                      }`}
                    >
                      Қазақша
                    </Link>
                  </div>
                </div>
              )}

              {/* 6. QALA PLUS & BONUSES */}
              {activeScreen === 'qalaplus' && (
                <div className="space-y-4">
                  <div className="rounded-[20px] bg-[#141414] text-[#FFFFFF] p-5 space-y-3">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF]/15 text-[12px] font-bold">
                      <Sparkles size={13} />
                      <span>QALA PLUS • {user.qalaPlusActive ? 'АКТИВНА' : 'НЕ ПОДКЛЮЧЕНА'}</span>
                    </div>
                    <p className="text-[28px] font-extrabold">{formatTenge(user.bonusBalance)}</p>
                    <p className="text-[13px] text-[#FFFFFF]/75">{t.qalaPlusPerks}</p>
                  </div>

                  <div className="qala-card p-5 space-y-3">
                    <button
                      type="button"
                      onClick={() => toggleQalaPlus(true, 'monthly')}
                      className="w-full p-4 rounded-[12px] border border-[#141414] bg-[#F3EFEA] flex items-center justify-between text-left cursor-pointer qala-press"
                    >
                      <div>
                        <p className="text-[15px] font-bold text-[#141414]">Месячный тариф</p>
                        <p className="text-[12px] text-[#6F6A63]">Окупается за 3 доставки</p>
                      </div>
                      <span className="text-[15px] font-extrabold text-[#141414]">1 490 ₸ / мес</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleQalaPlus(true, 'yearly')}
                      className="w-full p-4 rounded-[12px] border border-[#E5DFD7] hover:border-[#141414] flex items-center justify-between text-left cursor-pointer qala-press"
                    >
                      <div>
                        <p className="text-[15px] font-bold text-[#141414]">Годовой тариф (-33%)</p>
                        <p className="text-[12px] text-[#6F6A63]">990 ₸ в пересчёте на месяц</p>
                      </div>
                      <span className="text-[15px] font-extrabold text-[#141414]">11 900 ₸ / год</span>
                    </button>

                    {user.qalaPlusActive && (
                      <button
                        type="button"
                        onClick={() => toggleQalaPlus(false)}
                        className="w-full py-2.5 text-[13px] text-[#DC2626] font-semibold hover:underline cursor-pointer"
                      >
                        Отменить автопродление
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 7. PROMOCODES */}
              {activeScreen === 'promos' && (
                <div className="space-y-3">
                  {[
                    { code: 'QALA20', desc: 'Скидка 20% на заказ от 2 000 ₸' },
                    { code: 'ABAY500', desc: 'Скидка 500 ₸ на любой заказ от 2 500 ₸ в г. Абай' },
                    { code: 'FREEDEL', desc: 'Бесплатная доставка от 1 500 ₸' },
                  ].map((pr) => (
                    <div key={pr.code} className="qala-card p-4 flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-block px-3 py-1 rounded-full bg-[#141414] text-[#FFFFFF] font-mono text-[13px] font-bold">
                          {pr.code}
                        </span>
                        <p className="text-[13px] text-[#6F6A63] mt-2">{pr.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(pr.code).catch(() => {});
                          setCopiedCode(pr.code);
                          setTimeout(() => setCopiedCode(''), 2000);
                        }}
                        className="qala-btn-secondary px-3.5 py-2 text-[13px] shrink-0"
                      >
                        {copiedCode === pr.code ? (
                          <>
                            <Check size={14} strokeWidth={2} /> Скопировано
                          </>
                        ) : (
                          'Скопировать'
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 8. PAYMENT METHODS */}
              {activeScreen === 'payments' && (
                <div className="space-y-3">
                  <div className="qala-card p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-full bg-[#16A34A]/15 text-[#16A34A] flex items-center justify-center font-bold text-[12px]">
                        K
                      </span>
                      <div>
                        <p className="text-[15px] font-bold text-[#141414]">Kaspi Pay / Kaspi QR</p>
                        <p className="text-[12px] text-[#6F6A63]">Быстрая оплата через Kaspi.kz</p>
                      </div>
                    </div>
                  </div>

                  {user.cards.map((c) => (
                    <div key={c.id} className="qala-card p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-[#F3EFEA] flex items-center justify-center text-[#141414]">
                          <CreditCard size={18} strokeWidth={1.6} />
                        </span>
                        <div>
                          <p className="text-[15px] font-semibold text-[#141414]">
                            {c.brand} {c.masked}
                          </p>
                          <p className="text-[12px] text-[#6F6A63]">Срок {c.expiry}</p>
                        </div>
                      </div>
                      {c.isDefault && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-semibold">
                          Основная
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* 9. FAVORITES */}
              {activeScreen === 'favorites' && (
                <div>
                  {favoriteStores.length === 0 ? (
                    <EmptyState
                      icon={Heart}
                      title="Список избранного пуст"
                      description="Нажмите на иконку сердца на карточке любимого заведения, чтобы сохранить его здесь."
                      ctaLabel={t.backToCatalog}
                      ctaHref={`/${lang}`}
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {favoriteStores.map((st) => (
                        <StoreCard
                          key={st.slug}
                          store={st}
                          lang={lang}
                          onSelect={(selected) => openStoreSheet(selected.slug, selected)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 10. NOTIFICATIONS */}
              {activeScreen === 'notifications' && (
                <div className="space-y-3">
                  <div className="rounded-[16px] bg-[#F3EFEA] border border-[#E5DFD7] p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#141414]">
                        {lang === 'kz' ? 'Push-хабарламалар' : 'Push-уведомления'}
                      </p>
                      <p className="text-[12px] text-[#6F6A63]">
                        {pushPermission === 'granted'
                          ? lang === 'kz'
                            ? 'Қосулы — тапсырыс күйін бірден аласыз'
                            : 'Включены — статус заказа придёт мгновенно'
                          : pushPermission === 'denied'
                          ? lang === 'kz'
                            ? 'Браузерде бұғатталған'
                            : 'Заблокированы в настройках браузера'
                          : lang === 'kz'
                          ? 'Курьер келгенде хабарлама алыңыз'
                          : 'Узнавайте о статусе заказа и курьере сразу'}
                      </p>
                    </div>
                    {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
                      <button
                        type="button"
                        onClick={() => void requestPushPermission()}
                        className="px-3.5 py-2 rounded-[12px] bg-[#141414] text-[#FFFFFF] text-[13px] font-semibold shrink-0 cursor-pointer"
                      >
                        {lang === 'kz' ? 'Қосу' : 'Включить'}
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="qala-card p-6 text-center text-[14px] text-[#6F6A63]">
                      {lang === 'kz'
                        ? 'Хабарламалар әзірге жоқ'
                        : 'Уведомлений пока нет'}
                    </div>
                  ) : (
                    notifications.slice(0, 15).map((n) => (
                      <div key={n.id} className="qala-card p-4 text-[13px] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#141414]">
                            {pickText(lang, n.titleRu, n.titleKz)}
                          </span>
                          <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-[#F3EFEA] text-[#6F6A63] shrink-0">
                            {n.channel}
                          </span>
                        </div>
                        <p className="text-[#6F6A63] text-[13px]">
                          {pickText(lang, n.bodyRu, n.bodyKz)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 11. INFO */}
              {activeScreen === 'info' && (
                <div className="space-y-3">
                  <div className="qala-card p-5 space-y-4 text-[14px] text-[#6F6A63]">
                    <div className="flex items-center gap-2 text-[#141414] font-bold text-[15px]">
                      <ShieldCheck size={18} strokeWidth={1.75} />
                      <span>QALA Super App • г. Абай</span>
                    </div>
                    <p className="leading-relaxed">{t.footerDesc}</p>
                    <div className="pt-3 border-t border-[#E5DFD7] space-y-1 text-[13px]">
                      <p className="font-semibold text-[#141414]">ТОО «QALA Tech Kazakhstan»</p>
                      <p>БИН: 261240018921</p>
                      <p>Республика Казахстан, Карагандинская обл., г. Абай, пр. Абая, 42</p>
                      <p>Поддержка: +7 (701) 555-01-42 • support@qala.kz</p>
                      <p className="pt-2 text-[#9C968E]">Версия 1.0 • Web & PWA</p>
                    </div>
                  </div>

                  <div className="qala-card divide-y divide-[#E5DFD7] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => openSubScreen('offer')}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-[14px] font-semibold text-[#141414] hover:bg-[#FAF8F5] cursor-pointer"
                    >
                      <span>{t.publicOffer}</span>
                      <ChevronRight size={17} className="text-[#6F6A63]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openSubScreen('privacy')}
                      className="w-full px-5 py-3.5 flex items-center justify-between text-[14px] font-semibold text-[#141414] hover:bg-[#FAF8F5] cursor-pointer"
                    >
                      <span>{t.privacyPolicy}</span>
                      <ChevronRight size={17} className="text-[#6F6A63]" />
                    </button>
                  </div>
                </div>
              )}

              {/* 12. PUBLIC OFFER */}
              {activeScreen === 'offer' && (
                <div className="qala-card p-5 space-y-3.5 text-[13px] text-[#6F6A63] leading-relaxed">
                  <h3 className="text-[16px] font-bold text-[#141414]">{t.publicOffer}</h3>
                  <p>
                    Настоящий документ является официальным предложением (публичной офертой) ТОО «QALA Tech Kazakhstan» (БИН 261240018921, г. Абай, пр. Абая, 42) об оказании услуг по оформлению заказов и организации экспресс-доставки товаров от заведений-партнёров.
                  </p>
                  <p>
                    <strong className="text-[#141414]">1. Оформление и оплата:</strong> Оплата заказа производится через Kaspi Pay / Kaspi QR, банковскую карту (Visa, Mastercard), бонусами QALA или наличными курьеру.
                  </p>
                  <p>
                    <strong className="text-[#141414]">2. Доставка и возврат:</strong> Среднее время доставки составляет 15–35 минут в пределах зоны покрытия г. Абай. В случае отмены заказа до начала приготовления или ненадлежащего качества товара возврат средств осуществляется тем же способом в течение 1–3 рабочих дней.
                  </p>
                </div>
              )}

              {/* 13. PRIVACY POLICY */}
              {activeScreen === 'privacy' && (
                <div className="qala-card p-5 space-y-3.5 text-[13px] text-[#6F6A63] leading-relaxed">
                  <h3 className="text-[16px] font-bold text-[#141414]">{t.privacyPolicy}</h3>
                  <p>
                    ТОО «QALA Tech Kazakhstan» обрабатывает и хранит персональные данные пользователей (номер телефона, имя, адреса доставки, историю заказов) в соответствии с Законом Республики Казахстан «О персональных данных и их защите».
                  </p>
                  <p>
                    <strong className="text-[#141414]">1. Локализация данных в РК:</strong> В соответствии со ст. 12 Закона РК «О персональных данных и их защите», базы персональных данных пользователей QALA размещаются и хранятся на серверах, расположенных на территории Республики Казахстан.
                  </p>
                  <p>
                    <strong className="text-[#141414]">2. Цель обработки:</strong> Данные используются исключительно для авторизации по OTP, выполнения доставки, начисления бонусов QALA Plus и уведомлений о статусе заказа.
                  </p>
                  <p>
                    <strong className="text-[#141414]">3. Безопасность:</strong> Платёжные реквизиты обрабатываются сертифицированными платёжными шлюзами (Kaspi Pay / PCI DSS). Для удаления данных обратитесь в службу поддержки: support@qala.kz.
                  </p>
                </div>
              )}
            </div>
          </aside>
        )}
      </AnimatedOverlay>
    </>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="qala-container py-10" />}>
      <ProfilePageInner />
    </Suspense>
  );
}
