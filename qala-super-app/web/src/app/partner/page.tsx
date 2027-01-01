'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BellRing,
  Building2,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  FileText,
  History,
  Home,
  Lock,
  Megaphone,
  MessageSquare,
  Percent,
  Plus,
  Printer,
  QrCode,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Store as StoreIcon,
  TrendingUp,
  User,
  UserCheck,
  Users,
  UtensilsCrossed,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { staffFetch } from '@/lib/authHeaders';
import { formatKzPhoneInput, formatTenge } from '@/lib/format';
import { playNewOrderSound, unlockOrderAudio } from '@/lib/orderSound';
import { buildPartnerOfferSections, PARTNER_OFFER_VERSION } from '@/lib/partnerOffer';
import type { Order, Product, Store } from '@/lib/types';

interface StaffLogEntry {
  id: string;
  actor: 'Владелец' | 'Кассир';
  action: string;
  time: string;
}

interface DaySchedule {
  day: string;
  open: boolean;
  from: string;
  to: string;
}

const DEFAULT_SCHEDULE: DaySchedule[] = [
  { day: 'Пн', open: true, from: '09:00', to: '23:00' },
  { day: 'Вт', open: true, from: '09:00', to: '23:00' },
  { day: 'Ср', open: true, from: '09:00', to: '23:00' },
  { day: 'Чт', open: true, from: '09:00', to: '23:00' },
  { day: 'Пт', open: true, from: '09:00', to: '00:00' },
  { day: 'Сб', open: true, from: '10:00', to: '00:00' },
  { day: 'Вс', open: true, from: '10:00', to: '23:00' },
];

function playPartnerChime() {
  playNewOrderSound();
}

function PartnerCabinetPageInner() {
  const [stores, setStores] = useState<Store[]>([]);
  const [lockedStoreSlug] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return sessionStorage.getItem('qala_staff_store_partner') || '';
    } catch {
      return '';
    }
  });
  const [selectedSlug, setSelectedSlug] = useState<string>(() => {
    if (typeof window === 'undefined') return 'dodo-pizza';
    try {
      const locked = sessionStorage.getItem('qala_staff_store_partner');
      if (locked) return locked;
      const sp = new URLSearchParams(window.location.search).get('store');
      if (sp) return sp;
    } catch {
      // ignore
    }
    return 'dodo-pizza';
  });
  const [storeDetail, setStoreDetail] = useState<(Store & { products: Product[] }) | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<'orders' | 'crm' | 'reviews' | 'clients' | 'menu' | 'payouts' | 'qr' | 'telegram' | 'settings'>('orders');
  const [qrCopied, setQrCopied] = useState(false);
  const [qrFormat, setQrFormat] = useState<'a4' | 'a5' | 'sticker' | 'qr-only'>('a5');
  const [crmPeriod, setCrmPeriod] = useState<'today' | '7d' | '30d' | 'all'>('all');
  const [crmOrderSearch, setCrmOrderSearch] = useState('');
  const [crmOrderStatusFilter, setCrmOrderStatusFilter] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [clientSegmentFilter, setClientSegmentFilter] = useState<'all' | 'vip' | 'regular' | 'new' | 'sleeping'>('all');
  const [campaignToast, setCampaignToast] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevCreatedIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    window.addEventListener('pointerdown', unlockOrderAudio, { once: true });
    return () => window.removeEventListener('pointerdown', unlockOrderAudio);
  }, []);

  // Staff role (Owner vs Cashier)
  const [staffRole, setStaffRole] = useState<'owner' | 'kitchen'>('owner');
  const [ownerPinModalOpen, setOwnerPinModalOpen] = useState(false);
  const [ownerPinInput, setOwnerPinInput] = useState('');
  const [ownerPinErr, setOwnerPinErr] = useState('');
  const [customOwnerPin, setCustomOwnerPin] = useState('');
  const [newOwnerPinInput, setNewOwnerPinInput] = useState('');
  const [ownerPinSaved, setOwnerPinSaved] = useState(false);
  const [customCashierPin, setCustomCashierPin] = useState('');
  const [newCashierPinInput, setNewCashierPinInput] = useState('');
  const [cashierPinSaved, setCashierPinSaved] = useState(false);

  // Owner Telegram Bot Tab, Cashier Anti-Cheat Alerts & Monthly Revenue Goal
  const [tgBotToken, setTgBotToken] = useState('');
  const [tgChatId, setTgChatId] = useState('');
  const [tgNotifyOrders, setTgNotifyOrders] = useState(true);
  const [tgNotifyKaspiCheck, setTgNotifyKaspiCheck] = useState(true);
  const [tgNotifyAlerts, setTgNotifyAlerts] = useState(true);
  const [tgNotifyCourier, setTgNotifyCourier] = useState(true);
  const [tgNotifyReviews, setTgNotifyReviews] = useState(true);
  const [tgNotifySummary, setTgNotifySummary] = useState(true);
  const [tgSaved, setTgSaved] = useState(false);
  const [tgTestStatus, setTgTestStatus] = useState('');
  const [cashierAlerts, setCashierAlerts] = useState<Array<{ id: string; text: string; time: string }>>([]);
  const [monthlyGoal, setMonthlyGoal] = useState(1500000);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Temporary pause modal & timer
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseUntil, setPauseUntil] = useState<number | null>(null);
  const [liveNow, setLiveNow] = useState(() => Date.now());

  // Order prep time (10/15/25/40 min), bouquet photos & support ticket
  const [orderPrepMins, setOrderPrepMins] = useState<Record<string, number>>({});
  const [orderPhotos, setOrderPhotos] = useState<Record<string, string>>({});
  const [supportOrder, setSupportOrder] = useState<Order | null>(null);
  const [supportReason, setSupportReason] = useState('Курьер задерживается');
  const [supportComment, setSupportComment] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  // Menu search, category filter, Happy Hours, & New dish form
  const [menuSearch, setMenuSearch] = useState('');
  const [menuSectionFilter, setMenuSectionFilter] = useState('Все');
  const [addDishOpen, setAddDishOpen] = useState(false);
  const [happyHours, setHappyHours] = useState<Record<string, string>>({});
  const [draftDiscounts, setDraftDiscounts] = useState<Record<string, number>>({});
  const [draftHappyHours, setDraftHappyHours] = useState<Record<string, string>>({});
  const [dirtyProducts, setDirtyProducts] = useState<Record<string, boolean>>({});
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState('Популярное');
  const [newWeight, setNewWeight] = useState('350 г');
  const [newComposition, setNewComposition] = useState('');
  const [newPrice, setNewPrice] = useState('2490');
  const [newOldPrice, setNewOldPrice] = useState('');
  const [newImage, setNewImage] = useState('');
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});

  // Schedule, Legal Info (No IBAN), Auto Happy Hours, Story Promo, PIN & Staff Activity Log (collapsed by default)
  const [openSettingsSection, setOpenSettingsSection] = useState<'legal' | 'schedule' | 'happy_hours' | 'stories' | 'log' | 'pin' | null>(null);
  const [legalEntityName, setLegalEntityName] = useState('');
  const [legalIinBin, setLegalIinBin] = useState('');
  const [legalOwnerName, setLegalOwnerName] = useState('');
  const [legalOwnerPhone, setLegalOwnerPhone] = useState('');
  const [legalAddress, setLegalAddress] = useState('');
  const [legalKaspiPayUrl, setLegalKaspiPayUrl] = useState('');
  const [legalOfferAcceptedAt, setLegalOfferAcceptedAt] = useState('');
  const [legalOfferVersion, setLegalOfferVersion] = useState('');
  const [legalSaved, setLegalSaved] = useState(false);
  const [legalAlertDismissed, setLegalAlertDismissed] = useState(false);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerAccepting, setOfferAccepting] = useState(false);
  const [ordersFilterTab, setOrdersFilterTab] = useState<'all' | 'active' | 'done'>('all');
  const [autoHhEnabled, setAutoHhEnabled] = useState(false);
  const [autoHhFrom, setAutoHhFrom] = useState('14:00');
  const [autoHhTo, setAutoHhTo] = useState('17:00');
  const [autoHhPct, setAutoHhPct] = useState('15');
  const [autoHhSaved, setAutoHhSaved] = useState(false);
  const [dishPendingNotice, setDishPendingNotice] = useState(false);
  const [stopListReminderDismissed, setStopListReminderDismissed] = useState(false);
  const [schedule, setSchedule] = useState<DaySchedule[]>(DEFAULT_SCHEDULE);
  const [autoSchedule, setAutoSchedule] = useState(true);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyOffer, setStoryOffer] = useState('');
  const [storyImage, setStoryImage] = useState('');
  const [storySent, setStorySent] = useState(false);
  const [coverDraft, setCoverDraft] = useState('');
  const [coverSubmitting, setCoverSubmitting] = useState(false);
  const [coverNotice, setCoverNotice] = useState(false);
  const [staffLog, setStaffLog] = useState<StaffLogEntry[]>([]);

  const addStaffLog = useCallback(
    (action: string, roleOverride?: 'owner' | 'kitchen') => {
      const actor = (roleOverride ?? staffRole) === 'owner' ? 'Владелец' : 'Кассир';
      const entry: StaffLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actor,
        action,
        time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      };
      setStaffLog((prev) => {
        const next = [entry, ...prev].slice(0, 50);
        try {
          localStorage.setItem(`qala_partner_log_${selectedSlug}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [staffRole, selectedSlug]
  );

  // Load persisted log, schedule & custom owner PIN per store
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const rawLog = localStorage.getItem(`qala_partner_log_${selectedSlug}`);
        setStaffLog(rawLog ? JSON.parse(rawLog) : []);
        const rawSched = localStorage.getItem(`qala_partner_sched_${selectedSlug}`);
        setSchedule(rawSched ? JSON.parse(rawSched) : DEFAULT_SCHEDULE);
        const rawPause = localStorage.getItem(`qala_partner_pause_${selectedSlug}`);
        setPauseUntil(rawPause ? Number(rawPause) : null);
        const rawPin = localStorage.getItem(`qala_owner_pin_${selectedSlug}`);
        setCustomOwnerPin(rawPin || '');
        const rawCashierPin = localStorage.getItem(`qala_cashier_pin_${selectedSlug}`);
        setCustomCashierPin(rawCashierPin || '');
        const rawAlerts = localStorage.getItem(`qala_cashier_alerts_${selectedSlug}`);
        setCashierAlerts(rawAlerts ? JSON.parse(rawAlerts) : []);
        const rawGoal = localStorage.getItem(`qala_owner_goal_${selectedSlug}`);
        setMonthlyGoal(rawGoal ? Number(rawGoal) || 1500000 : 1500000);
        const rawTg = localStorage.getItem(`qala_owner_tg_${selectedSlug}`);
        if (rawTg) {
          const parsed = JSON.parse(rawTg);
          setTgBotToken(parsed.token || '');
          setTgChatId(parsed.chatId || '');
          setTgNotifyOrders(parsed.notifyOrders ?? true);
          setTgNotifyAlerts(parsed.notifyAlerts ?? true);
          setTgNotifySummary(parsed.notifySummary ?? true);
        } else {
          setTgBotToken('');
          setTgChatId('');
        }
      } catch {
        // ignore
      }
    });
  }, [selectedSlug]);

  const loadStoreAndOrders = useCallback(async (slug: string) => {
    const [stRes, ordRes] = await Promise.all([
      staffFetch('partner', `/api/v1/stores/${encodeURIComponent(slug)}`),
      staffFetch('partner', `/api/v1/orders?storeSlug=${encodeURIComponent(slug)}`),
    ]);
    if (stRes.ok) {
      const detail: Store & { products: Product[] } = await stRes.json();
      setStoreDetail(detail);
      if (detail.legalInfo) {
        setLegalEntityName((prev) => prev || detail.legalInfo?.entityName || '');
        setLegalIinBin((prev) => prev || detail.legalInfo?.iinBin || '');
        setLegalOwnerName((prev) => prev || detail.legalInfo?.ownerName || '');
        setLegalOwnerPhone((prev) => prev || detail.legalInfo?.ownerPhone || '');
        setLegalAddress((prev) => prev || detail.legalInfo?.legalAddress || '');
        setLegalKaspiPayUrl((prev) => prev || detail.legalInfo?.kaspiPayUrl || '');
        setLegalOfferAcceptedAt(detail.legalInfo?.offerAcceptedAt || '');
        setLegalOfferVersion(detail.legalInfo?.offerVersion || '');
      } else {
        setLegalOfferAcceptedAt('');
        setLegalOfferVersion('');
      }
      const priceMap: Record<string, string> = {};
      for (const p of detail.products || []) {
        priceMap[p.id] = String(p.price);
      }
      setEditingPrices(priceMap);
    }
    if (ordRes.ok) {
      const list: Order[] = await ordRes.json();
      setOrders(list);
    }
  }, []);

  useEffect(() => {
    const createdIds = new Set(orders.filter((o) => o.status === 'created').map((o) => o.id));
    if (prevCreatedIdsRef.current !== null && soundEnabled) {
      for (const id of createdIds) {
        if (!prevCreatedIdsRef.current.has(id)) {
          playPartnerChime();
          break;
        }
      }
    }
    prevCreatedIdsRef.current = createdIds;
  }, [orders, soundEnabled]);

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => r.json())
      .then((list: Store[]) => setStores(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    prevCreatedIdsRef.current = null;
    queueMicrotask(() => void loadStoreAndOrders(selectedSlug));
  }, [selectedSlug, loadStoreAndOrders]);

  // Real-time incoming order polling every 3s
  useEffect(() => {
    const interval = setInterval(() => {
      void loadStoreAndOrders(selectedSlug);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedSlug, loadStoreAndOrders]);

  // Anti-sleep monitor: 3 min -> chime + owner Telegram; 5 min -> Super Admin alert
  const antiSleep3Ref = useRef<Set<string>>(new Set());
  const antiSleep5Ref = useRef<Set<string>>(new Set());
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setLiveNow(now);
      for (const ord of orders) {
        if (ord.status !== 'created') continue;
        const mins = Math.floor((now - new Date(ord.createdAt).getTime()) / 60000);
        if (mins >= 3 && !antiSleep3Ref.current.has(ord.id)) {
          antiSleep3Ref.current.add(ord.id);
          if (soundEnabled) playPartnerChime();
          if (tgBotToken.trim() && tgChatId.trim() && tgNotifyAlerts) {
            fetch(`https://api.telegram.org/bot${tgBotToken.trim()}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: tgChatId.trim(),
                text: `⚠ Анти-сон QALA: заказ ${ord.orderNumber} (${formatTenge(ord.total)}) ждёт на кассе «${storeDetail?.nameRu || selectedSlug}» уже ${mins} мин!`,
              }),
            }).catch(() => {});
          }
        }
        if (mins >= 5 && !antiSleep5Ref.current.has(ord.id)) {
          antiSleep5Ref.current.add(ord.id);
          staffFetch('partner', '/api/v1/partner/anti-sleep-alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              storeName: storeDetail?.nameRu || selectedSlug,
              storeSlug: selectedSlug,
              orderNumber: ord.orderNumber,
              minutes: mins,
            }),
          }).catch(() => {});
        }
      }
    }, 15000);
    return () => clearInterval(t);
  }, [orders, soundEnabled, tgBotToken, tgChatId, tgNotifyAlerts, storeDetail?.nameRu, selectedSlug]);

  // Auto-reopen store when temporary pause expires
  useEffect(() => {
    if (!pauseUntil) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setLiveNow(now);
      if (now >= pauseUntil) {
        setPauseUntil(null);
        try {
          localStorage.removeItem(`qala_partner_pause_${selectedSlug}`);
        } catch {
          // ignore
        }
        staffFetch('partner', `/api/v1/partner/stores/${encodeURIComponent(selectedSlug)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isOpen: true }),
        }).then(() => {
          addStaffLog('Точка автоматически открылась после таймера паузы');
          void loadStoreAndOrders(selectedSlug);
        });
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [pauseUntil, selectedSlug, addStaffLog, loadStoreAndOrders]);

  const updateOrderStatus = async (orderId: string, status: string, orderNumber?: string) => {
    const prepMins = orderPrepMins[orderId] || 15;
    await staffFetch('partner', `/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        etaMinutes: status === 'cooking' ? prepMins : undefined,
      }),
    });
    if (status === 'cooking') {
      addStaffLog(`Принял заказ ${orderNumber || ''} (${prepMins} мин)`);
    } else if (status === 'cancelled') {
      addStaffLog(`Отменил заказ ${orderNumber || ''}`);
    }
    await loadStoreAndOrders(selectedSlug);
  };

  const applyStorePause = async (minutes: number | null, openNow = false) => {
    if (!storeDetail) return;
    const nextOpen = openNow;
    await staffFetch('partner', `/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOpen: nextOpen }),
    });
    if (nextOpen) {
      setPauseUntil(null);
      try {
        localStorage.removeItem(`qala_partner_pause_${storeDetail.slug}`);
      } catch {
        // ignore
      }
      addStaffLog('Открыл заведение для приёма заказов');
    } else if (minutes) {
      const until = Date.now() + minutes * 60 * 1000;
      setPauseUntil(until);
      setLiveNow(Date.now());
      try {
        localStorage.setItem(`qala_partner_pause_${storeDetail.slug}`, String(until));
      } catch {
        // ignore
      }
      addStaffLog(`Поставил заведение на паузу (${minutes} мин)`);
    } else {
      setPauseUntil(null);
      try {
        localStorage.removeItem(`qala_partner_pause_${storeDetail.slug}`);
      } catch {
        // ignore
      }
      addStaffLog('Закрыл заведение до ручного включения');
    }
    setPauseModalOpen(false);
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleProductStopList = async (product: Product) => {
    await staffFetch('partner', `/api/v1/partner/products/${encodeURIComponent(product.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inStock: !product.inStock }),
    });
    addStaffLog(
      product.inStock
        ? `Убрал в стоп-лист: «${product.nameRu}»`
        : `Вернул в наличие: «${product.nameRu}»`
    );
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleSectionStopList = async (sectionName: string, makeInStock: boolean) => {
    const targets = (storeDetail?.products || []).filter((p) => p.sectionRu === sectionName);
    await Promise.all(
      targets.map((p) =>
        staffFetch('partner', `/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ inStock: makeInStock }),
        })
      )
    );
    addStaffLog(
      makeInStock
        ? `Открыл весь раздел «${sectionName}»`
        : `Скрыл весь раздел «${sectionName}» в стоп-лист`
    );
    await loadStoreAndOrders(selectedSlug);
  };

  const stageProductDiscount = (product: Product, discountPct: number) => {
    const basePrice = product.oldPrice && product.oldPrice > product.price ? product.oldPrice : product.price;
    const nextPrice = discountPct > 0 ? Math.round((basePrice * (100 - discountPct)) / 100) : basePrice;
    setDraftDiscounts((prev) => ({ ...prev, [product.id]: discountPct }));
    setEditingPrices((prev) => ({ ...prev, [product.id]: String(nextPrice) }));
    setDirtyProducts((prev) => ({ ...prev, [product.id]: true }));
  };

  const saveProductDraft = async (product: Product) => {
    const numPrice = Number(editingPrices[product.id] ?? product.price);
    if (!numPrice || numPrice < 0) return;
    const draftDisc = draftDiscounts[product.id];
    let nextOldPrice: number | null | undefined = undefined;
    if (draftDisc !== undefined) {
      const basePrice = product.oldPrice && product.oldPrice > product.price ? product.oldPrice : product.price;
      nextOldPrice = draftDisc > 0 ? basePrice : null;
    }
    await staffFetch('partner', `/api/v1/partner/products/${encodeURIComponent(product.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        price: numPrice,
        oldPrice: nextOldPrice,
      }),
    });
    if (draftHappyHours[product.id] !== undefined) {
      setHappyHours((prev) => ({ ...prev, [product.id]: draftHappyHours[product.id] }));
    }
    setDirtyProducts((prev) => ({ ...prev, [product.id]: false }));
    addStaffLog(`Применил изменения для «${product.nameRu}» (${formatTenge(numPrice)})`);
    await loadStoreAndOrders(selectedSlug);
  };

  const cancelProductDraft = (product: Product) => {
    setEditingPrices((prev) => ({ ...prev, [product.id]: String(product.price) }));
    setDraftDiscounts((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    setDraftHappyHours((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    setDirtyProducts((prev) => ({ ...prev, [product.id]: false }));
  };

  const toggleModifierOptionStock = async (product: Product, groupIdx: number, optIdx: number) => {
    const nextModifiers = product.modifiers.map((g, gi) => {
      if (gi !== groupIdx) return g;
      return {
        ...g,
        options: g.options.map((opt, oi) => {
          if (oi !== optIdx) return opt;
          const isOut = opt.labelRu.startsWith('⛔ ');
          const cleanRu = opt.labelRu.replace(/^⛔\s*/, '');
          return {
            ...opt,
            labelRu: isOut ? cleanRu : `⛔ ${cleanRu}`,
          };
        }),
      };
    });
    await staffFetch('partner', `/api/v1/partner/products/${encodeURIComponent(product.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modifiers: nextModifiers }),
    });
    const optName = product.modifiers[groupIdx]?.options[optIdx]?.labelRu.replace(/^⛔\s*/, '') || '';
    addStaffLog(`Изменил стоп-лист варианта «${optName}» в «${product.nameRu}»`);
    await loadStoreAndOrders(selectedSlug);
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await staffFetch('partner', '/api/v1/partner/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeSlug: selectedSlug,
        sectionRu: newSection.trim() || 'Популярное',
        nameRu: newName.trim(),
        weightRu: newWeight.trim() || '300 г',
        compositionRu: newComposition.trim() || 'Фирменный рецепт заведения',
        price: Number(newPrice) || 1990,
        oldPrice: newOldPrice ? Number(newOldPrice) : null,
        image: newImage.trim() || storeDetail?.image || '/images/food-pizza.jpg',
      }),
    });
    addStaffLog(`Отправил на модерацию новую позицию: «${newName.trim()}» (${formatTenge(Number(newPrice) || 1990)})`);
    setNewName('');
    setNewComposition('');
    setNewOldPrice('');
    setNewImage('');
    setAddDishOpen(false);
    setDishPendingNotice(true);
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
  // Launch tariff: 0% platform commission
  const commission = 0;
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

  const TWO_DAYS_MS = 48 * 60 * 60 * 1000;
  const crmRatedOrders = useMemo(
    () =>
      crmOrders.filter((o) => {
        if (typeof o.ratingStore !== 'number' || o.ratingStore <= 0) return false;
        const ts = new Date(o.updatedAt || o.createdAt).getTime();
        return Number.isFinite(ts) && nowTs - ts >= TWO_DAYS_MS;
      }),
    [crmOrders, nowTs, TWO_DAYS_MS]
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
      cash: { count: 0, total: 0 },
    };
    for (const ord of crmCompletedOrders) {
      const m = ord.paymentMethod || 'kaspi';
      if (!map[m]) map[m] = { count: 0, total: 0 };
      map[m].count += 1;
      map[m].total += ord.subtotal;
    }
    return map;
  }, [crmCompletedOrders]);

  // Previous-period comparison delta (%)
  const crmRevenueDeltaPct = useMemo(() => {
    if (crmPeriod === 'all') return null;
    const windowMs = crmPeriod === 'today' ? 86400000 : crmPeriod === '7d' ? 7 * 86400000 : 30 * 86400000;
    const prevOrders = orders.filter((o) => {
      if (o.status === 'cancelled') return false;
      const ts = new Date(o.createdAt).getTime();
      if (!Number.isFinite(ts)) return false;
      const age = nowTs - ts;
      return age > windowMs && age <= windowMs * 2;
    });
    const prevSales = prevOrders.reduce((s, o) => s + o.subtotal, 0);
    if (prevSales <= 0) return crmGrossSales > 0 ? 100 : 0;
    return Math.round(((crmGrossSales - prevSales) / prevSales) * 100);
  }, [orders, crmPeriod, nowTs, crmGrossSales]);

  // Delivery vs Pickup split + Average items per order
  const crmFulfillmentSplit = useMemo(() => {
    let delivery = 0;
    let pickup = 0;
    let totalItems = 0;
    for (const ord of crmCompletedOrders) {
      if (ord.fulfillmentType === 'pickup') pickup += 1;
      else delivery += 1;
      for (const it of ord.items || []) totalItems += it.quantity;
    }
    const total = delivery + pickup;
    return {
      delivery,
      pickup,
      deliveryPct: total > 0 ? Math.round((delivery / total) * 100) : 100,
      pickupPct: total > 0 ? Math.round((pickup / total) * 100) : 0,
      avgItems: total > 0 ? (totalItems / total).toFixed(1) : '0',
    };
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

  // Anonymous RFM guest cohorts (strictly anonymized via clientHash — zero phone/name PII)
  const anonymousGuests = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        ordersCount: number;
        totalSpent: number;
        lastOrderTs: number;
        dishCounts: Record<string, number>;
      }
    >();
    for (const ord of completedOrders) {
      const key = ord.clientHash || `anon-${ord.id}`;
      const ts = new Date(ord.createdAt).getTime() || nowTs;
      const cur = map.get(key) || {
        id: key,
        ordersCount: 0,
        totalSpent: 0,
        lastOrderTs: 0,
        dishCounts: {},
      };
      cur.ordersCount += 1;
      cur.totalSpent += ord.subtotal;
      if (ts > cur.lastOrderTs) cur.lastOrderTs = ts;
      for (const it of ord.items || []) {
        const dName = it.nameRu || it.productId;
        cur.dishCounts[dName] = (cur.dishCounts[dName] || 0) + it.quantity;
      }
      map.set(key, cur);
    }

    const FOURTEEN_DAYS = 14 * 86400000;
    return Array.from(map.values())
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .map((g, idx) => {
        const daysSince = Math.max(0, Math.floor((nowTs - g.lastOrderTs) / 86400000));
        const segment: 'vip' | 'regular' | 'new' | 'sleeping' =
          nowTs - g.lastOrderTs > FOURTEEN_DAYS
            ? 'sleeping'
            : g.ordersCount >= 5
            ? 'vip'
            : g.ordersCount >= 2
            ? 'regular'
            : 'new';
        const favDish =
          Object.entries(g.dishCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
        return {
          anonLabel: `Гость #${String(idx + 1).padStart(2, '0')}`,
          ordersCount: g.ordersCount,
          totalSpent: g.totalSpent,
          avgCheck: Math.round(g.totalSpent / Math.max(1, g.ordersCount)),
          daysSince,
          segment,
          favDish,
        };
      });
  }, [completedOrders, nowTs]);

  const guestSegmentsSummary = useMemo(() => {
    const counts = { vip: 0, regular: 0, new: 0, sleeping: 0 };
    for (const g of anonymousGuests) counts[g.segment] += 1;
    const totalGuests = anonymousGuests.length;
    const avgLtv =
      totalGuests > 0
        ? Math.round(anonymousGuests.reduce((s, g) => s + g.totalSpent, 0) / totalGuests)
        : 0;
    const avgOrdersPerGuest =
      totalGuests > 0
        ? (anonymousGuests.reduce((s, g) => s + g.ordersCount, 0) / totalGuests).toFixed(1)
        : '0';
    return { ...counts, totalGuests, avgLtv, avgOrdersPerGuest };
  }, [anonymousGuests]);

  // Anonymous retention calculation (only aggregate %, no customer list/PII)
  const crmRetentionPct = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ord of crmCompletedOrders) {
      const key = ord.clientHash || ord.id;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    if (counts.size === 0) return 0;
    let repeat = 0;
    for (const v of counts.values()) {
      if (v >= 2) repeat += 1;
    }
    return Math.round((repeat / counts.size) * 100);
  }, [crmCompletedOrders]);

  const exportSalesCsv = () => {
    const rows = [
      ['Номер заказа', 'Статус', 'Оплата', 'Подытог (₸)', 'Итого (₸)', 'Дата'],
      ...crmOrders.map((o) => [
        o.orderNumber,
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

  const inProgressCount = orders.filter((o) => ['created', 'confirmed', 'preparing', 'on_the_way'].includes(o.status)).length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const stopListCount = (storeDetail?.products || []).filter((p) => !p.inStock).length;

  const acceptPartnerOffer = async () => {
    if (!storeDetail || offerAccepting) return;
    setOfferAccepting(true);
    try {
      const nowIso = new Date().toISOString();
      const legalInfo = {
        ...(storeDetail.legalInfo || {}),
        entityName: legalEntityName.trim() || storeDetail.legalInfo?.entityName || storeDetail.nameRu,
        iinBin: legalIinBin.trim() || storeDetail.legalInfo?.iinBin || '',
        ownerName: legalOwnerName.trim() || storeDetail.legalInfo?.ownerName || '',
        ownerPhone: legalOwnerPhone.trim() || storeDetail.legalInfo?.ownerPhone || '',
        legalAddress: legalAddress.trim() || storeDetail.legalInfo?.legalAddress || storeDetail.addressRu || '',
        offerAcceptedAt: nowIso,
        offerVersion: PARTNER_OFFER_VERSION,
      };
      const res = await staffFetch('partner', `/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ legalInfo }),
      });
      if (res.ok) {
        setLegalOfferAcceptedAt(nowIso);
        setLegalOfferVersion(PARTNER_OFFER_VERSION);
        addStaffLog(`Подписал договор-оферту ${PARTNER_OFFER_VERSION}`, 'owner');
        await loadStoreAndOrders(selectedSlug);
      }
    } finally {
      setOfferAccepting(false);
    }
  };

  const desktopTabTitle =
    tab === 'orders'
      ? 'Главная и заказы'
      : tab === 'crm'
      ? 'CRM и аналитика продаж'
      : tab === 'reviews'
      ? 'Анонимные отзывы гостей'
      : tab === 'clients'
      ? 'Клиенты (анонимная аналитика)'
      : tab === 'menu'
      ? 'Меню и стоп-лист'
      : tab === 'payouts'
      ? 'Операции и выплаты (0%)'
      : tab === 'qr'
      ? 'QR-плакат заведения'
      : 'Заведения, сотрудники и настройки';

  return (
    <div className="min-h-dvh bg-[#FAF8F5] overflow-x-hidden pb-24 lg:pb-0 lg:flex">
      {/* Desktop Persistent Left Sidebar (lg+) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[272px] lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] bg-[#FFFFFF] border-r border-[#ECE6DE] print:hidden">
        {/* Top: Logo + Store Switcher */}
        <div className="p-4 border-b border-[#ECE6DE] space-y-3">
          <QalaLogo size="sm" subtitle="Кабинет партнёра" />
          {lockedStoreSlug ? (
            <div className="w-full h-9 px-3 rounded-xl bg-[#FAF8F5] text-[13px] font-bold text-[#141414] border border-[#ECE6DE] flex items-center truncate">
              {storeDetail?.nameRu || lockedStoreSlug}
            </div>
          ) : (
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
          )}
        </div>

        {/* Persistent Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              setTab('orders');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              tab === 'orders' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Home size={16} />
              <span>Главная и заказы</span>
            </span>
            {incomingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold">
                {incomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              tab === 'menu' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <UtensilsCrossed size={16} />
              <span>Меню и стоп-лист</span>
            </span>
            <span className={`text-[11px] ${tab === 'menu' ? 'text-white/70' : 'text-[#6F6A63]'}`}>
              {storeDetail?.products?.length || 0}
            </span>
          </button>

          {staffRole === 'owner' && (
            <>
              <button
                type="button"
                onClick={() => setTab('crm')}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tab === 'crm' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <BarChart3 size={16} />
                <span>CRM и продажи</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('reviews')}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  tab === 'reviews' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <MessageSquare size={16} />
                  <span>Отзывы</span>
                </span>
                {crmRatedOrders.length > 0 && (
                  <span className={`text-[11px] ${tab === 'reviews' ? 'text-white/70' : 'text-[#6F6A63]'}`}>
                    {crmRatedOrders.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setTab('clients')}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tab === 'clients' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <Users size={16} />
                <span>Клиенты</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('payouts')}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  tab === 'payouts' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Wallet size={16} />
                  <span>Операции и выплаты</span>
                </span>
                <span className={`text-[11px] font-bold ${tab === 'payouts' ? 'text-[#22C55E]' : 'text-[#15803D]'}`}>
                  0%
                </span>
              </button>
            </>
          )}

          {staffRole === 'owner' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab('settings');
                  setOpenSettingsSection('schedule');
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tab === 'settings' && openSettingsSection === 'schedule'
                    ? 'bg-[#141414] text-white'
                    : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <StoreIcon size={16} />
                <span>Заведения и график</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab('settings');
                  setOpenSettingsSection('log');
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tab === 'settings' && openSettingsSection === 'log'
                    ? 'bg-[#141414] text-white'
                    : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <History size={16} />
                <span>Сотрудники и журнал</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('telegram')}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  tab === 'telegram' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Send size={16} />
                  <span>Telegram-бот</span>
                </span>
                {tgBotToken.trim() && (
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setOfferModalOpen(true)}
                className="w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 text-[#141414] hover:bg-[#FAF8F5] cursor-pointer transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileText size={16} />
                  <span>Документы и оферта</span>
                </span>
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                    legalOfferAcceptedAt
                      ? 'bg-[#16A34A]/12 text-[#15803D]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {legalOfferAcceptedAt ? '✓' : '!'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTab('qr')}
                className={`w-full px-3 py-2.5 rounded-xl text-[13px] font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tab === 'qr' ? 'bg-[#141414] text-white' : 'text-[#141414] hover:bg-[#FAF8F5]'
                }`}
              >
                <QrCode size={16} />
                <span>QR-плакат</span>
              </button>
            </>
          )}
        </nav>

        {/* Bottom: Owner Profile + Photo + Name + Settings (or Cashier Unlock button) */}
        <div className="p-3 border-t border-[#ECE6DE] bg-[#FAF8F5]/70 space-y-2">
          {staffRole === 'owner' ? (
            <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-[#FFFFFF] border border-[#ECE6DE]">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-[#141414] text-white flex items-center justify-center shrink-0 font-bold text-[14px]">
                {storeDetail?.image ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={storeDetail.image} alt="Владелец" className="w-full h-full object-cover" />
                ) : (
                  (legalOwnerName.trim()[0] || 'В').toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-extrabold text-[#141414] truncate">
                  {legalOwnerName.trim() || 'Владелец заведения'}
                </p>
                <p className="text-[11px] font-semibold text-[#6F6A63]">Владелец</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('settings');
                  setOpenSettingsSection('legal');
                }}
                title="Настройки и реквизиты"
                className="w-8 h-8 rounded-xl bg-[#FAF8F5] hover:bg-[#F3EFEA] border border-[#ECE6DE] flex items-center justify-center text-[#141414] cursor-pointer shrink-0"
              >
                <Settings size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOwnerPinInput('');
                setOwnerPinErr('');
                setOwnerPinModalOpen(true);
              }}
              className="w-full flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#141414]/30 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-[#FACC15]/15 text-[#A16207] flex items-center justify-center shrink-0">
                  <Lock size={14} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-[#141414] truncate">Режим «Кассир»</p>
                  <p className="text-[11px] text-[#6F6A63] truncate">Вход для владельца (PIN)</p>
                </div>
              </div>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Bar (lg+) */}
        <header className="hidden lg:flex items-center justify-between px-6 h-[64px] bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#ECE6DE] sticky top-0 z-20 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-[18px] font-extrabold text-[#141414] truncate">{desktopTabTitle}</h1>
            <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[12px] font-semibold text-[#6F6A63]">
              {storeDetail?.nameRu || selectedSlug}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (staffRole === 'owner') {
                  setStaffRole('kitchen');
                  if (tab !== 'orders' && tab !== 'menu') setTab('orders');
                  addStaffLog('Переключил кабинет в режим «Кассир»', 'owner');
                } else {
                  setOwnerPinInput('');
                  setOwnerPinErr('');
                  setOwnerPinModalOpen(true);
                }
              }}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                staffRole === 'owner'
                  ? 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
                  : 'bg-[#FACC15]/15 text-[#A16207] border-[#F59E0B]/40'
              }`}
            >
              {staffRole === 'owner' ? <UserCheck size={13} strokeWidth={1.7} /> : <Lock size={13} strokeWidth={1.7} />}
              <span>{staffRole === 'owner' ? 'Владелец' : 'Кассир'}</span>
            </button>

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
                if (next) playPartnerChime();
              }}
              className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center border cursor-pointer ${
                soundEnabled
                  ? 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
                  : 'bg-[#F3EFEA] text-[#6F6A63] border-[#ECE6DE]'
              }`}
              title={soundEnabled ? 'Звук уведомлений включён' : 'Звук уведомлений выключен'}
            >
              {soundEnabled ? <Bell size={15} strokeWidth={1.8} /> : <VolumeX size={15} strokeWidth={1.8} />}
              {incomingCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold flex items-center justify-center">
                  {incomingCount}
                </span>
              )}
            </button>

            {staffRole === 'owner' && (
              <Link
                href="/ru"
                className="px-3.5 py-1.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold inline-flex items-center gap-1 hover:bg-[#262626] whitespace-nowrap"
              >
                <span>На витрину</span>
                <span aria-hidden>→</span>
              </Link>
            )}
          </div>
        </header>

        {/* Partner Tablet & Mobile Top Bar (matches QALA Partner HQ mockup) */}
        <header className="lg:hidden sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/95 backdrop-blur-xl border-b border-[#ECE6DE] print:hidden">
          <div className="qala-container py-2.5 flex flex-col gap-2">
            {/* Row 1: Logo + Store Selector */}
            <div className="flex items-center justify-between gap-2.5 min-w-0">
              <QalaLogo size="sm" subtitle={staffRole === 'owner' ? 'Кабинет партнёра' : 'Экран кассира'} />
              {lockedStoreSlug ? (
                <span className="h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[13px] font-bold text-[#141414] border border-[#ECE6DE] inline-flex items-center max-w-[185px] sm:max-w-[240px] truncate">
                  {storeDetail?.nameRu || lockedStoreSlug}
                </span>
              ) : (
                <select
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[13px] font-bold text-[#141414] border border-[#ECE6DE] focus:border-[#141414] min-w-0 max-w-[185px] sm:max-w-[240px] truncate cursor-pointer"
                >
                  {stores.map((st) => (
                    <option key={st.slug} value={st.slug}>
                      {st.nameRu}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Row 2: Role + Status + Bell + Storefront Link */}
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (staffRole === 'owner') {
                    setStaffRole('kitchen');
                    if (tab !== 'orders' && tab !== 'menu') setTab('orders');
                    addStaffLog('Переключил планшет в режим «Кассир»', 'owner');
                  } else {
                    setOwnerPinInput('');
                    setOwnerPinErr('');
                    setOwnerPinModalOpen(true);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors whitespace-nowrap ${
                  staffRole === 'owner'
                    ? 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
                    : 'bg-[#FACC15]/15 text-[#A16207] border-[#F59E0B]/40'
                }`}
                title="Режим доступа: Владелец или Кассир"
              >
                {staffRole === 'owner' ? <UserCheck size={13} strokeWidth={1.7} /> : <Lock size={13} strokeWidth={1.7} />}
                <span>{staffRole === 'owner' ? 'Владелец' : 'Кассир'}</span>
              </button>

              <div className="flex items-center gap-1.5">
                {storeDetail && (
                  <button
                    type="button"
                    onClick={() => setPauseModalOpen(true)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer whitespace-nowrap ${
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
                    if (next) playPartnerChime();
                  }}
                  className={`relative w-8 h-8 rounded-full inline-flex items-center justify-center border cursor-pointer transition-colors ${
                    soundEnabled
                      ? 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
                      : 'bg-[#F3EFEA] text-[#6F6A63] border-[#ECE6DE]'
                  }`}
                  title={soundEnabled ? 'Звук уведомлений включён' : 'Звук уведомлений выключен'}
                >
                  {soundEnabled ? <Bell size={14} strokeWidth={1.8} /> : <VolumeX size={14} strokeWidth={1.8} />}
                  {incomingCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold flex items-center justify-center">
                      {incomingCount}
                    </span>
                  )}
                </button>

                <Link
                  href="/ru"
                  className="px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[12px] font-bold text-[#141414] inline-flex items-center gap-1 hover:bg-[#F3EFEA] whitespace-nowrap"
                >
                  <span>На витрину</span>
                  <span aria-hidden>→</span>
                </Link>
              </div>
            </div>
          </div>
        </header>

        <div className="qala-container lg:max-w-[1120px] py-4 sm:py-6 space-y-4 sm:space-y-5 print:p-0 print:max-w-none print:space-y-0">
        {incomingCount > 0 && (
          <div className="rounded-[18px] bg-[#141414] text-[#FFFFFF] px-4 py-3 flex items-center justify-between gap-3 border-2 border-[#F59E0B] animate-pulse print:hidden">
            <div className="flex items-center gap-2.5">
              <BellRing size={18} className="text-[#EAB308] shrink-0" />
              <span className="text-[14px] font-bold">
                Новый заказ на кухню ({incomingCount})! Примите в работу
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="px-3.5 py-1.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[13px] font-bold shrink-0 cursor-pointer"
            >
              Открыть
            </button>
          </div>
        )}

        {/* Dark-Amber Missing Legal / Offer Alert Banner (Owner Only) */}
        {staffRole === 'owner' &&
          !legalAlertDismissed &&
          (!legalIinBin.trim() || !legalOwnerName.trim() || !legalOwnerPhone.trim() || !legalOfferAcceptedAt) && (
            <div className="rounded-[18px] bg-[#2B2010] border border-[#F59E0B]/40 px-4 py-3 flex items-start justify-between gap-3 text-[#FEF3C7] print:hidden">
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle size={18} className="text-[#EAB308] shrink-0 mt-0.5" />
                <div className="text-[13px] leading-snug">
                  {!legalIinBin.trim() || !legalOwnerName.trim() || !legalOwnerPhone.trim() ? (
                    <>
                      <span className="font-semibold">Требуются реквизиты:</span> заполните ИИН/БИН и контакты владельца{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setTab('settings');
                          setOpenSettingsSection('legal');
                        }}
                        className="font-extrabold text-[#FBBF24] underline cursor-pointer ml-1"
                      >
                        Заполнить →
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">Договор-оферта:</span> ознакомьтесь и подпишите оферту QALA{' '}
                      <button
                        type="button"
                        onClick={() => setOfferModalOpen(true)}
                        className="font-extrabold text-[#FBBF24] underline cursor-pointer ml-1"
                      >
                        Подписать →
                      </button>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLegalAlertDismissed(true)}
                className="text-[#FDE68A]/70 hover:text-white cursor-pointer shrink-0"
                aria-label="Скрыть уведомление"
              >
                <X size={15} />
              </button>
            </div>
          )}

        {/* Blocked Store Banner (Overdue Payment) */}
        {storeDetail?.legalInfo?.isBlocked && (
          <div className="rounded-[18px] bg-[#FEF2F2] border border-[#FCA5A5] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[#991B1B] print:hidden">
            <div className="space-y-0.5">
              <p className="text-[14px] font-extrabold">⛔ Витрина заведения временно заблокирована</p>
              <p className="text-[12.5px]">
                {storeDetail.legalInfo.blockedReason ||
                  'Приём заказов приостановлен до оплаты подписки/комиссии (п. 7.3 оферты QALA).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('payouts')}
              className="px-3.5 py-2 rounded-xl bg-[#DC2626] text-[#FFFFFF] text-[12px] font-bold cursor-pointer shrink-0"
            >
              Перейти к расчётам →
            </button>
          </div>
        )}

        {/* Shift Stop-List Check Reminder (Main tab only) */}
        {tab === 'orders' && !stopListReminderDismissed && (
          <div className="flex items-center justify-between gap-2 px-1 text-[12px] text-[#6F6A63] print:hidden">
            <button
              type="button"
              onClick={() => {
                setTab('menu');
                setStopListReminderDismissed(true);
              }}
              className="text-left hover:text-[#141414] cursor-pointer truncate"
            >
              💡 Напоминание перед сменой: проверьте стоп-лист ({stopListCount} позиций)
            </button>
            <button
              type="button"
              onClick={() => setStopListReminderDismissed(true)}
              className="text-[11px] text-[#9A948C] hover:text-[#141414] shrink-0 cursor-pointer"
            >
              Скрыть
            </button>
          </div>
        )}

        {/* Cashier Anti-Cheat Alerts Banner (Owner Only) */}
        {staffRole === 'owner' && cashierAlerts.length > 0 && (
          <div className="rounded-[18px] bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 space-y-2 print:hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-extrabold text-[#DC2626] inline-flex items-center gap-1.5">
                <AlertTriangle size={15} />
                <span>Контроль кассира: зафиксированы важные действия ({cashierAlerts.length})</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setCashierAlerts([]);
                  try {
                    localStorage.removeItem(`qala_cashier_alerts_${selectedSlug}`);
                  } catch {
                    // ignore
                  }
                }}
                className="text-[12px] font-bold text-[#991B1B] underline cursor-pointer"
              >
                Прочитано
              </button>
            </div>
            <div className="space-y-1">
              {cashierAlerts.slice(0, 3).map((al) => (
                <p key={al.id} className="text-[12px] text-[#7F1D1D]">
                  • [{al.time}] {al.text}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* 2x2 KPI Grid matching mockup (Owner Only, Main tab only) */}
        {tab === 'orders' && staffRole === 'owner' && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
            {/* Dark Featured Revenue Card with Green Sparkline & Monthly Plan/Fact */}
            <div className="rounded-[22px] bg-[#141414] text-[#FFFFFF] p-3.5 sm:p-4 flex flex-col justify-between min-h-[112px] relative overflow-hidden">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[12px] text-[#FFFFFF]/70 font-medium">Выручка (продажи)</span>
                <span className="text-[11px] font-bold text-[#22C55E]">
                  {monthlyGoal > 0 ? `${Math.min(100, Math.round((grossSales / monthlyGoal) * 100))}% плана` : ''}
                </span>
              </div>
              <div className="flex items-end justify-between gap-2 mt-1">
                <div>
                  <p className="text-[20px] sm:text-[22px] font-extrabold leading-tight">{formatTenge(grossSales)}</p>
                  <p className="text-[11px] text-[#FFFFFF]/65 mt-1">
                    Цель: {formatTenge(monthlyGoal)}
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
              <div className="h-1 w-full rounded-full bg-white/15 overflow-hidden mt-2">
                <div
                  className="h-full bg-[#22C55E] rounded-full"
                  style={{ width: `${monthlyGoal > 0 ? Math.min(100, Math.round((grossSales / monthlyGoal) * 100)) : 0}%` }}
                />
              </div>
            </div>

            {/* Active Orders Card */}
            <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px]">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[#6F6A63] font-medium">Заказы</span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
              </div>
              <div className="mt-1.5">
                <p className="text-[19px] sm:text-[21px] font-extrabold text-[#141414] leading-tight">
                  {inProgressCount} в работе
                </p>
                <p className="text-[11px] text-[#6F6A63] mt-1">
                  {deliveredCount} выполнено • {incomingCount} новых
                </p>
              </div>
            </div>

            {/* Average Check Card */}
            <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px]">
              <span className="text-[12px] text-[#6F6A63] font-medium">Средний чек</span>
              <div className="mt-1.5">
                <p className="text-[20px] sm:text-[22px] font-extrabold text-[#141414] leading-tight">
                  {formatTenge(avgCheck)}
                </p>
                <p className="text-[11px] text-[#6F6A63] mt-1">
                  {cancelledCount > 0 ? `${cancelledCount} отмен` : 'на уровне вчера'}
                </p>
              </div>
            </div>

            {/* Stop-List Card */}
            <button
              type="button"
              onClick={() => setTab('menu')}
              className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-3.5 sm:p-4 flex flex-col justify-between min-h-[104px] text-left cursor-pointer hover:border-[#141414]/30 transition-colors"
            >
              <span className="text-[12px] text-[#6F6A63] font-medium">В стоп-листе</span>
              <div className="mt-1.5">
                <p className="text-[19px] sm:text-[21px] font-extrabold text-[#141414] leading-tight">
                  {stopListCount} позиций
                </p>
                <p className="text-[11px] font-semibold text-[#D97706] mt-1 inline-flex items-center gap-1">
                  <AlertTriangle size={11} />
                  <span>Проверить меню</span>
                </p>
              </div>
            </button>
          </div>
        )}

        {/* БЫСТРЫЕ ДЕЙСТВИЯ (2x2 Grid + Pill Strip — Owner Mobile/Tablet only) */}
        {staffRole === 'owner' && (
          <div className="lg:hidden space-y-2.5 print:hidden">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6F6A63] px-0.5">
            БЫСТРЫЕ ДЕЙСТВИЯ
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setTab('menu')}
              className={`rounded-[18px] p-3 border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                tab === 'menu' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] hover:border-[#141414]/30'
              }`}
            >
              <UtensilsCrossed size={18} strokeWidth={1.7} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-tight truncate">Меню и стоп-лист</p>
                <p className={`text-[11px] truncate ${tab === 'menu' ? 'text-white/70' : 'text-[#6F6A63]'}`}>
                  {storeDetail?.products?.length || 0} позиций
                </p>
              </div>
            </button>

            {staffRole === 'owner' && (
              <button
                type="button"
                onClick={() => setTab('crm')}
                className={`rounded-[18px] p-3 border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                  tab === 'crm' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] hover:border-[#141414]/30'
                }`}
              >
                <BarChart3 size={18} strokeWidth={1.7} className="shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold leading-tight truncate">Аналитика и CRM</p>
                  <p className={`text-[11px] truncate ${tab === 'crm' ? 'text-white/70' : 'text-[#6F6A63]'}`}>Отчёты</p>
                </div>
              </button>
            )}

            {staffRole === 'owner' && (
              <button
                type="button"
                onClick={() => setTab('payouts')}
                className={`rounded-[18px] p-3 border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                  tab === 'payouts' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] hover:border-[#141414]/30'
                }`}
              >
                <Wallet size={18} strokeWidth={1.7} className="shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold leading-tight truncate">Выплаты и баланс</p>
                  <p className={`text-[11px] truncate ${tab === 'payouts' ? 'text-white/70' : 'text-[#6F6A63]'}`}>0% комиссия</p>
                </div>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTab('settings');
                setOpenSettingsSection('happy_hours');
              }}
              className={`rounded-[18px] p-3 border text-left flex items-center gap-3 cursor-pointer transition-colors ${
                tab === 'settings' && openSettingsSection === 'happy_hours'
                  ? 'bg-[#141414] text-white border-[#141414]'
                  : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] hover:border-[#141414]/30'
              }`}
            >
              <Megaphone size={18} strokeWidth={1.7} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-tight truncate">Акции и маркетинг</p>
                <p className="text-[11px] text-[#6F6A63] truncate">Привлечь гостей</p>
              </div>
            </button>
          </div>

          {/* Secondary Quick Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setTab('qr')}
              className={`px-3 py-1.5 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'qr' ? 'bg-[#141414] text-white border-[#141414]' : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
              }`}
            >
              <QrCode size={13} />
              <span>QR-плакат</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('settings');
                setOpenSettingsSection('schedule');
              }}
              className={`px-3 py-1.5 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'settings' && openSettingsSection === 'schedule'
                  ? 'bg-[#141414] text-white border-[#141414]'
                  : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
              }`}
            >
              <CalendarClock size={13} />
              <span>График работы</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('settings');
                setOpenSettingsSection('log');
              }}
              className={`px-3 py-1.5 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'settings' && openSettingsSection === 'log'
                  ? 'bg-[#141414] text-white border-[#141414]'
                  : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE]'
              }`}
            >
              <History size={13} />
              <span>Журнал событий</span>
            </button>
            {staffRole === 'owner' && (
              <button
                type="button"
                onClick={() => setOfferModalOpen(true)}
                className={`px-3 py-1.5 rounded-xl border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  legalOfferAcceptedAt
                    ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                    : 'bg-[#FEF3C7] text-[#92400E] border-[#F59E0B]/40'
                }`}
              >
                <FileText size={13} />
                <span>{legalOfferAcceptedAt ? 'Оферта подписана ✓' : 'Договор-оферта'}</span>
              </button>
            )}
          </div>
        </div>
        )}

        {/* Tablet Section Switcher (visible on md only, lg+ uses persistent left sidebar) */}
        <div className="hidden md:flex lg:hidden flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`qala-chip px-4 py-2 text-[13px] ${tab === 'orders' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <BellRing size={14} strokeWidth={1.5} />
            <span>Входящие заказы ({incomingCount} новых / {orders.length} всего)</span>
          </button>
          {staffRole === 'owner' && (
            <button
              type="button"
              onClick={() => setTab('crm')}
              className={`qala-chip px-4 py-2 text-[13px] ${tab === 'crm' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
            >
              <BarChart3 size={14} strokeWidth={1.5} />
              <span>CRM и продажи</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`qala-chip px-4 py-2 text-[13px] ${tab === 'menu' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <UtensilsCrossed size={14} strokeWidth={1.5} />
            <span>Стоп-лист и меню ({storeDetail?.products?.length || 0})</span>
          </button>
          {staffRole === 'owner' && (
            <>
              <button
                type="button"
                onClick={() => setTab('payouts')}
                className={`qala-chip px-4 py-2 text-[13px] ${tab === 'payouts' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
              >
                <Wallet size={14} strokeWidth={1.5} />
                <span>Выплаты (0%)</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('qr')}
                className={`qala-chip px-4 py-2 text-[13px] ${tab === 'qr' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
              >
                <QrCode size={14} strokeWidth={1.5} />
                <span>QR-плакат</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className={`qala-chip px-4 py-2 text-[13px] ${tab === 'settings' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
              >
                <CalendarClock size={14} strokeWidth={1.5} />
                <span>Настройки и реквизиты</span>
              </button>
            </>
          )}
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
                  className="qala-btn-secondary px-3 py-2 text-[13px]"
                >
                  <Download size={14} strokeWidth={1.6} />
                  <span>Продажи CSV</span>
                </button>
              </div>
            </div>

            {/* Period KPI Strip — Editorial QALA Style */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[12px] font-medium text-[#6F6A63]">Выручка</span>
                  {crmRevenueDeltaPct !== null && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold qala-nums ${
                        crmRevenueDeltaPct >= 0
                          ? 'bg-[#E8F7EE] text-[#15803D]'
                          : 'bg-[#FEF2F2] text-[#DC2626]'
                      }`}
                    >
                      {crmRevenueDeltaPct >= 0 ? `+${crmRevenueDeltaPct}%` : `${crmRevenueDeltaPct}%`}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-[20px] font-extrabold text-[#141414] qala-nums">
                    {formatTenge(crmGrossSales)}
                  </p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{crmCompletedOrders.length} заказов</p>
                </div>
              </div>

              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[12px] font-medium text-[#6F6A63]">Средний чек</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414] text-[10.5px] font-bold qala-nums">
                    ~{crmFulfillmentSplit.avgItems} шт
                  </span>
                </div>
                <div>
                  <p className="text-[20px] font-extrabold text-[#141414] qala-nums">
                    {formatTenge(crmAvgCheck)}
                  </p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-0.5">
                    {crmCompletedOrders.length === 0 ? 'Нет данных' : crmAvgCheck >= 2500 ? 'Хороший чек ✓' : 'Можно допродавать'}
                  </p>
                </div>
              </div>

              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[12px] font-medium text-[#6F6A63]">Повторные</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                      crmRetentionPct >= 20
                        ? 'bg-[#FEF9C3] text-[#A16207]'
                        : 'bg-[#FAF8F5] text-[#6F6A63]'
                    }`}
                  >
                    Retention
                  </span>
                </div>
                <div>
                  <p className="text-[20px] font-extrabold text-[#141414] qala-nums">
                    {crmRetentionPct}%
                  </p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-0.5">
                    {crmRetentionPct >= 20 ? 'Лояльные гости ✓' : 'Запустите акцию'}
                  </p>
                </div>
              </div>

              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4 flex flex-col justify-between gap-2">
                <span className="text-[12px] font-medium text-[#6F6A63]">Средняя оценка</span>
                <div>
                  <p className="text-[20px] font-extrabold text-[#141414] flex items-center gap-1.5 qala-nums">
                    <Star size={17} className="fill-[#FACC15] text-[#EAB308]" />
                    <span>{crmAvgRating || '—'}</span>
                  </p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{crmRatedOrders.length} отзывов</p>
                </div>
              </div>

              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[12px] font-medium text-[#6F6A63]">Отмены</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                      crmCancelRate <= 3
                        ? 'bg-[#E8F7EE] text-[#15803D]'
                        : 'bg-[#FEF2F2] text-[#DC2626]'
                    }`}
                  >
                    {crmCancelRate <= 3 ? 'Норма' : 'Высокие'}
                  </span>
                </div>
                <div>
                  <p className="text-[20px] font-extrabold text-[#141414] qala-nums">
                    {crmCancelRate}%
                  </p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-0.5">{crmCancelledCount} отмен</p>
                </div>
              </div>
            </div>

            {/* Smart Insights Bar for Owner */}
            {(() => {
              const peakSlot = [...hourlyLoad].sort((a, b) => b.count - a.count)[0];
              const orderedIds = new Set(crmCompletedOrders.flatMap((o) => o.items.map((i) => i.productId)));
              const deadCount = (storeDetail?.products || []).filter((p) => p.inStock && !orderedIds.has(p.id)).length;
              return (
                <div className="rounded-[22px] bg-[#141414] text-[#FFFFFF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold">
                      <span>⚡ Рекомендации CRM</span>
                    </div>
                    <p className="text-[13.5px] text-[#FFFFFF]/90 leading-snug pt-0.5">
                      {peakSlot && peakSlot.count > 0
                        ? `Пик заказов приходится на ${peakSlot.label} (${peakSlot.count} зак.) — держите кухню готовой. `
                        : 'Накопите первые заказы для прогноза пиковых часов. '}
                      {deadCount > 0
                        ? `В меню ${deadCount} блюд без заказов — добавьте на них скидку или комбо.`
                        : 'Все активные блюда стабильно продаются!'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTab('clients')}
                      className="px-3.5 py-2 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] text-[#FFFFFF] text-[12.5px] font-bold cursor-pointer whitespace-nowrap transition-colors"
                    >
                      Сегменты гостей →
                    </button>
                  </div>
                </div>
              );
            })()}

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
                        const isMax = d.revenue > 0 && d.revenue === maxRev;
                        return (
                          <div key={d.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                            <span className="text-[11px] font-semibold text-[#6F6A63] tabular-nums">
                              {d.count > 0 ? `${d.count}` : ''}
                            </span>
                            <div className="w-full flex-1 flex items-end">
                              <div
                                title={`${d.label}: ${formatTenge(d.revenue)} (${d.count} зак.)`}
                                className={`w-full rounded-t-[8px] transition-all ${
                                  isMax
                                    ? 'bg-[#FACC15]'
                                    : d.revenue > 0
                                    ? 'bg-[#141414]'
                                    : 'bg-[#ECE6DE]'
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
                            <span className="text-[11px] font-bold text-[#141414] tabular-nums">
                              {b.count > 0 ? b.count : ''}
                            </span>
                            <div className="w-full flex-1 flex items-end">
                              <div
                                title={`${b.label}: ${b.count} заказов`}
                                className={`w-full rounded-t-[8px] transition-all ${
                                  isPeak
                                    ? 'bg-[#FACC15]'
                                    : b.count > 0
                                    ? 'bg-[#141414]/80'
                                    : 'bg-[#ECE6DE]'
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
                    {crmTopDishes.map((d, idx) => {
                      const pct = crmGrossSales > 0 ? Math.max(8, Math.round((d.revenue / crmGrossSales) * 100)) : 0;
                      return (
                        <div key={d.name} className="space-y-1">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="font-semibold text-[#141414] truncate pr-2">
                              {idx + 1}. {d.name} ({d.qty} шт.)
                            </span>
                            <span className="font-bold text-[#141414] shrink-0 qala-nums">
                              {formatTenge(d.revenue)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#F3EFEA] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${idx === 0 ? 'bg-[#FACC15]' : 'bg-[#141414]'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Payment Methods + Delivery vs Pickup */}
              <div className="qala-card p-5 space-y-4">
                <h3 className="text-[16px] font-bold text-[#141414]">Оплата и каналы получения</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: 'kaspi', label: 'Kaspi Pay / QR' },
                    { key: 'card', label: 'Карта' },
                    { key: 'apple_pay', label: 'Apple / Google Pay' },
                    { key: 'cash', label: 'Наличные' },
                  ].map((pm) => {
                    const stat = crmPaymentBreakdown[pm.key] || { count: 0, total: 0 };
                    return (
                      <div key={pm.key} className="p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-0.5">
                        <p className="text-[11.5px] text-[#6F6A63] font-medium">{pm.label}</p>
                        <p className="text-[16px] font-extrabold text-[#141414] qala-nums">{formatTenge(stat.total)}</p>
                        <p className="text-[11.5px] text-[#6F6A63]">{stat.count} зак.</p>
                      </div>
                    );
                  })}
                </div>

                {/* Delivery vs Pickup bar */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[12px] font-semibold">
                    <span className="text-[#141414]">🛵 Доставка: {crmFulfillmentSplit.delivery} ({crmFulfillmentSplit.deliveryPct}%)</span>
                    <span className="text-[#6F6A63]">🏃 Самовывоз: {crmFulfillmentSplit.pickup} ({crmFulfillmentSplit.pickupPct}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#EFEAE3] overflow-hidden flex">
                    <div
                      className="h-full bg-[#141414]"
                      style={{ width: `${crmFulfillmentSplit.deliveryPct}%` }}
                    />
                    <div
                      className="h-full bg-[#FACC15]"
                      style={{ width: `${crmFulfillmentSplit.pickupPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Monthly Goal Config + Dead-Stock ("Что не покупают") */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="qala-card p-5 space-y-3">
                <h3 className="text-[16px] font-bold text-[#141414]">Цель по выручке на месяц</h3>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={monthlyGoal}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setMonthlyGoal(val);
                      try {
                        localStorage.setItem(`qala_owner_goal_${selectedSlug}`, String(val));
                      } catch {
                        // ignore
                      }
                    }}
                    className="qala-input flex-1 font-bold"
                  />
                  <span className="text-[13px] font-bold text-[#6F6A63]">₸</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#F3EFEA] overflow-hidden">
                  <div
                    className="h-full bg-[#FACC15] rounded-full transition-all"
                    style={{ width: `${monthlyGoal > 0 ? Math.min(100, Math.round((grossSales / monthlyGoal) * 100)) : 0}%` }}
                  />
                </div>
                <p className="text-[12px] text-[#6F6A63]">
                  Выполнено <strong className="text-[#141414]">{formatTenge(grossSales)}</strong> из {formatTenge(monthlyGoal)} ({monthlyGoal > 0 ? Math.min(100, Math.round((grossSales / monthlyGoal) * 100)) : 0}%)
                </p>
              </div>

              <div className="qala-card p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-[#141414]">Что не покупают (0 заказов)</h3>
                  <button
                    type="button"
                    onClick={() => setTab('menu')}
                    className="text-[12px] font-bold text-[#141414] underline cursor-pointer"
                  >
                    Дать скидку →
                  </button>
                </div>
                {(() => {
                  const orderedIds = new Set(crmCompletedOrders.flatMap((o) => o.items.map((i) => i.productId)));
                  const deadStock = (storeDetail?.products || []).filter((p) => p.inStock && !orderedIds.has(p.id)).slice(0, 5);
                  if (deadStock.length === 0) {
                    return <p className="text-[13px] text-[#15803D] font-semibold">Все активные блюда заказываются ✓</p>;
                  }
                  return (
                    <div className="space-y-1.5">
                      {deadStock.map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-[13px] py-1 border-b border-[#F3EFEA] last:border-0">
                          <span className="font-medium text-[#141414] truncate">{p.nameRu}</span>
                          <span className="text-[#6F6A63] shrink-0">{formatTenge(p.price)}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Searchable Orders Journal for Period */}
            <div className="qala-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <h3 className="text-[16px] font-bold text-[#141414]">
                  Журнал заказов за период ({crmOrders.length})
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={crmOrderSearch}
                    onChange={(e) => setCrmOrderSearch(e.target.value)}
                    placeholder="Поиск по № или блюду..."
                    className="h-9 px-3.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] placeholder-[#6F6A63] focus:border-[#141414] focus:outline-none w-[190px]"
                  />
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE]">
                    {(
                      [
                        { id: 'all', label: 'Все' },
                        { id: 'completed', label: 'Успешные' },
                        { id: 'cancelled', label: 'Отмены' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setCrmOrderStatusFilter(st.id)}
                        className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold cursor-pointer transition-colors ${
                          crmOrderStatusFilter === st.id
                            ? 'bg-[#141414] text-[#FFFFFF]'
                            : 'text-[#6F6A63] hover:text-[#141414]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(() => {
                const q = crmOrderSearch.trim().toLowerCase();
                const rows = crmOrders
                  .filter((o) => {
                    if (crmOrderStatusFilter === 'completed' && o.status === 'cancelled') return false;
                    if (crmOrderStatusFilter === 'cancelled' && o.status !== 'cancelled') return false;
                    if (!q) return true;
                    return (
                      o.orderNumber.toLowerCase().includes(q) ||
                      (o.items || []).some((i) => (i.nameRu || '').toLowerCase().includes(q))
                    );
                  })
                  .slice(0, 20);

                if (rows.length === 0) {
                  return <p className="text-[13px] text-[#6F6A63]">Заказы по фильтру не найдены.</p>;
                }

                return (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#ECE6DE] text-[11.5px] text-[#6F6A63]">
                          <th className="py-2 pr-3 font-semibold">Заказ</th>
                          <th className="py-2 pr-3 font-semibold">Состав</th>
                          <th className="py-2 pr-3 font-semibold">Оплата</th>
                          <th className="py-2 pr-3 font-semibold">Статус</th>
                          <th className="py-2 text-right font-semibold">Выручка</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EFEA]">
                        {rows.map((o) => (
                          <tr key={o.id} className="hover:bg-[#FAF8F5]">
                            <td className="py-2.5 pr-3 font-bold text-[#141414] whitespace-nowrap qala-nums">
                              {o.orderNumber}
                              <div className="text-[11px] font-normal text-[#6F6A63]">
                                {new Date(o.createdAt).toLocaleDateString('ru-RU', {
                                  day: '2-digit',
                                  month: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-[#141414] max-w-[240px] truncate">
                              {(o.items || []).map((i) => `${i.quantity}× ${i.nameRu}`).join(', ')}
                            </td>
                            <td className="py-2.5 pr-3 text-[#6F6A63] whitespace-nowrap">
                              {o.paymentMethod === 'cash'
                                ? 'Наличные'
                                : o.paymentMethod === 'card'
                                ? 'Карта'
                                : o.paymentMethod === 'apple_pay'
                                ? 'Apple/Google Pay'
                                : 'Kaspi'}
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  o.status === 'cancelled'
                                    ? 'bg-[#FEF2F2] text-[#DC2626]'
                                    : o.status === 'delivered'
                                    ? 'bg-[#E8F7EE] text-[#15803D]'
                                    : 'bg-[#FEF9C3] text-[#A16207]'
                                }`}
                              >
                                {o.status === 'cancelled'
                                  ? 'Отменён'
                                  : o.status === 'delivered'
                                  ? 'Доставлен'
                                  : 'В работе'}
                              </span>
                            </td>
                            <td className="py-2.5 text-right font-bold text-[#141414] whitespace-nowrap qala-nums">
                              {formatTenge(o.subtotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            {/* Anonymous Delayed Customer Reviews (48h+) */}
            <div className="qala-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Star size={17} strokeWidth={1.75} className="text-[#141414]" />
                  <h3 className="text-[16px] font-bold text-[#141414]">
                    Анонимные отзывы покупателей ({crmRatedOrders.length})
                  </h3>
                </div>
                {crmAvgRating && (
                  <span className="px-3 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold">
                    ★ {crmAvgRating} / 5.0
                  </span>
                )}
              </div>
              <p className="text-[12px] text-[#6F6A63]">
                Для защиты покупателей отзывы публикуются полностью анонимно (без имени, телефона и номера заказа) спустя 48 часов после доставки.
              </p>
              {crmRatedOrders.length === 0 ? (
                <p className="text-[13px] text-[#6F6A63]">
                  Пока нет опубликованных отзывов (новые оценки появятся здесь через 2 дня после заказа).
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {crmRatedOrders.slice(0, 6).map((ord) => (
                    <div key={ord.id} className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[#141414]">
                          Анонимный отзыв
                        </span>
                        <span className="inline-flex items-center gap-1 text-[13px] font-extrabold text-[#141414]">
                          <Star size={13} className="fill-[#FACC15] text-[#EAB308]" />
                          {ord.ratingStore}
                        </span>
                      </div>
                      {ord.ratingReasons?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {ord.ratingReasons.map((r) => (
                            <span key={r} className="px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[11px] font-medium text-[#141414]">
                              {r}
                            </span>
                          ))}
                        </div>
                      )}
                      {ord.ratingComment && (
                        <p className="text-[13px] text-[#6F6A63] italic">«{ord.ratingComment}»</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: INCOMING ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6F6A63]">
                  АКТИВНЫЕ ЗАКАЗЫ ({inProgressCount})
                </p>
                <h2 className="text-[17px] font-extrabold text-[#141414]">Заказы сегодня</h2>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F3EFEA] border border-[#ECE6DE]">
                <button
                  type="button"
                  onClick={() => setOrdersFilterTab('all')}
                  className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer transition-colors ${
                    ordersFilterTab === 'all' ? 'bg-[#141414] text-white' : 'text-[#6F6A63]'
                  }`}
                >
                  Все ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrdersFilterTab('active')}
                  className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer transition-colors ${
                    ordersFilterTab === 'active' ? 'bg-[#141414] text-white' : 'text-[#6F6A63]'
                  }`}
                >
                  В работе ({inProgressCount})
                </button>
                <button
                  type="button"
                  onClick={() => setOrdersFilterTab('done')}
                  className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer transition-colors ${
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
                  if (ordersFilterTab === 'done') {
                    return o.status === 'delivered';
                  }
                  return true;
                });
                if (visibleOrders.length === 0) {
                  return (
                    <div className="col-span-full qala-card p-10 text-center text-[#6F6A63]">
                      {orders.length === 0
                        ? 'Пока нет заказов для выбранного заведения. Оформите заказ на витрине, и он мгновенно появится здесь со звуковым сигналом!'
                        : 'В выбранном фильтре пока нет заказов.'}
                    </div>
                  );
                }
                return visibleOrders.map((ord) => {
                const chosenPrep = orderPrepMins[ord.id] || 15;
                const photoUrl = orderPhotos[ord.id];
                const waitMin =
                  ord.status === 'created'
                    ? Math.max(0, Math.floor((liveNow - new Date(ord.createdAt).getTime()) / 60000))
                    : 0;
                const isAntiSleepWarn = ord.status === 'created' && waitMin >= 3;
                const isPickup = ord.fulfillmentType === 'pickup';
                return (
                  <div
                    key={ord.id}
                    className={`qala-card p-5 flex flex-col justify-between gap-4 ${
                      isAntiSleepWarn ? '!border-2 !border-[#DC2626] bg-[#FEF2F2]/40' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[17px] font-extrabold text-[#141414]">
                            {ord.orderNumber}
                          </span>
                          {isPickup && (
                            <span className="px-2 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold">
                              🏃 Самовывоз
                            </span>
                          )}
                        </div>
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
                              ? isPickup
                                ? 'Готов к выдаче'
                                : 'У двери'
                              : ord.status === 'delivered'
                              ? isPickup
                                ? 'Выдан'
                                : 'Доставлен'
                              : ord.status === 'cancelled'
                              ? 'Отменён'
                              : ord.status}
                          </span>
                        </div>
                      </div>

                      {isAntiSleepWarn && (
                        <div className="px-3 py-2 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12px] font-extrabold animate-pulse">
                          {waitMin >= 5
                            ? `🚨 Анти-сон: заказ ждёт ${waitMin} мин! Сигнал отправлен в /admin`
                            : `⚠ Анти-сон: заказ ждёт ${waitMin} мин! Примите на кухне`}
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
                                  await staffFetch('partner', `/api/v1/orders/${encodeURIComponent(ord.id)}/verify-payment`, {
                                    method: 'POST',
                                  });
                                  addStaffLog(`Подтвердил оплату Kaspi Pay по заказу ${ord.orderNumber}`);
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
                        <span>Сумма кухни</span>
                        <span>{formatTenge(ord.subtotal)}</span>
                      </div>

                      {/* Finished Bouquet / Order Photo Preview */}
                      {photoUrl && (
                        <div className="rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE] p-2 flex items-center gap-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photoUrl} alt="Фото заказа" className="w-12 h-12 rounded-[8px] object-cover" />
                          <div className="min-w-0">
                            <p className="text-[12px] font-bold text-[#16A34A]">Фото готового заказа прикреплено ✓</p>
                            <p className="text-[11px] text-[#6F6A63]">Доступно клиенту перед выездом курьера</p>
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
                                className={`px-2 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                                  chosenPrep === m
                                    ? 'bg-[#141414] text-[#FFFFFF]'
                                    : 'bg-[#FAF8F5] text-[#6F6A63] border border-[#ECE6DE]'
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
                            onClick={() => updateOrderStatus(ord.id, 'cooking', ord.orderNumber)}
                            className="qala-btn-primary flex-1 py-2.5 text-[14px]"
                          >
                            <Check size={16} strokeWidth={2} />
                            <span>Принять ({chosenPrep} мин)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(ord.id, 'cancelled', ord.orderNumber)}
                            className="px-3.5 py-2.5 rounded-[12px] border border-[#DC2626]/40 text-[#DC2626] hover:bg-[#DC2626] hover:text-[#FFFFFF] text-[13px] font-semibold cursor-pointer"
                          >
                            <X size={16} strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    )}

                    {ord.status === 'cooking' && (
                      <div className="space-y-2">
                        <label className="qala-btn-secondary w-full py-2 text-[13px] cursor-pointer">
                          <Camera size={15} strokeWidth={1.75} />
                          <span>{photoUrl ? 'Обновить фото букета / заказа' : 'Фото готового букета / заказа'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => {
                                if (typeof reader.result === 'string') {
                                  setOrderPhotos((prev) => ({ ...prev, [ord.id]: reader.result as string }));
                                  addStaffLog(`Прикрепил фото готового заказа ${ord.orderNumber}`);
                                }
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                        {isPickup ? (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(ord.id, 'at_door', ord.orderNumber)}
                            className="qala-btn-primary w-full py-2.5 text-[13px]"
                          >
                            ✓ Готов к выдаче (самовывоз)
                          </button>
                        ) : (
                          <Link
                            href={`/courier?store=${encodeURIComponent(selectedSlug)}`}
                            className="qala-btn-secondary w-full py-2.5 text-[13px] text-center"
                          >
                            Готово → Курьеру заведения
                          </Link>
                        )}
                      </div>
                    )}

                    {isPickup && ord.status === 'at_door' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'delivered', ord.orderNumber)}
                        className="qala-btn-primary w-full py-2.5 text-[13px]"
                      >
                        ✓ Клиент забрал заказ (выдан)
                      </button>
                    )}
                  </div>
                );
              });
              })()}
            </div>
          </div>
        )}

        {/* TAB 2: STOP-LIST, DISCOUNTS & MENU EDITOR */}
        {tab === 'menu' && storeDetail && (() => {
          const allProducts = storeDetail.products || [];
          const sections = ['Все', ...Array.from(new Set(allProducts.map((p) => p.sectionRu).filter(Boolean)))];
          const q = menuSearch.trim().toLowerCase();
          const filteredProducts = allProducts.filter((p) => {
            if (menuSectionFilter !== 'Все' && p.sectionRu !== menuSectionFilter) return false;
            if (q && !p.nameRu.toLowerCase().includes(q) && !p.sectionRu.toLowerCase().includes(q)) return false;
            return true;
          });

          return (
            <div className="space-y-5">
              {/* Search & Category Quick Stop-List */}
              <div className="qala-card p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search size={15} strokeWidth={1.6} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]" />
                    <input
                      type="text"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Поиск блюда или товара в меню..."
                      className="qala-input pl-9 py-2 text-[14px]"
                    />
                  </div>
                  {menuSectionFilter !== 'Все' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSectionStopList(menuSectionFilter, false)}
                        className="px-3 py-2 rounded-[12px] bg-[#DC2626]/12 text-[#DC2626] text-[13px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        Скрыть весь «{menuSectionFilter}»
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSectionStopList(menuSectionFilter, true)}
                        className="px-3 py-2 rounded-[12px] bg-[#16A34A]/12 text-[#16A34A] text-[13px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        Открыть весь
                      </button>
                    </div>
                  )}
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

              {/* Collapsible Add New Dish Form (Owner Only) */}
              {staffRole === 'owner' && (
                <div className="qala-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAddDishOpen((v) => !v)}
                  className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-[16px] font-bold text-[#141414] inline-flex items-center gap-2">
                    <Plus size={18} strokeWidth={1.8} />
                    <span>Добавить новую позицию (с фото, граммовкой и категорией)</span>
                  </span>
                  <ChevronDown
                    size={18}
                    className={`text-[#6F6A63] transition-transform ${addDishOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {addDishOpen && (
                  <form onSubmit={handleAddDish} className="px-4 sm:px-5 pb-5 pt-2 space-y-3.5 border-t border-[#ECE6DE]">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Название позиции *</label>
                        <input
                          required
                          type="text"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Например: Пицца Маргарита Гурмэ"
                          className="qala-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Категория / Раздел *</label>
                        <input
                          type="text"
                          list="qala-partner-sections"
                          value={newSection}
                          onChange={(e) => setNewSection(e.target.value)}
                          placeholder="Например: Пицца, Букеты, Напитки"
                          className="qala-input"
                        />
                        <datalist id="qala-partner-sections">
                          {sections
                            .filter((s) => s !== 'Все')
                            .map((s) => (
                              <option key={s} value={s} />
                            ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Граммовка / Объём / Шт.</label>
                        <input
                          type="text"
                          value={newWeight}
                          onChange={(e) => setNewWeight(e.target.value)}
                          placeholder="Например: 350 г, 500 мл, 15 роз"
                          className="qala-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Цена (₸) *</label>
                        <input
                          required
                          type="number"
                          value={newPrice}
                          onChange={(e) => setNewPrice(e.target.value)}
                          className="qala-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Старая цена (₸, для скидки)</label>
                        <input
                          type="number"
                          value={newOldPrice}
                          onChange={(e) => setNewOldPrice(e.target.value)}
                          placeholder="Необязательно"
                          className="qala-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Фото товара</label>
                        <label className="qala-btn-secondary h-[42px] px-3 text-[13px] cursor-pointer w-full">
                          <Camera size={15} strokeWidth={1.75} />
                          <span>{newImage ? 'Фото прикреплено ✓' : 'Прикрепить фото'}</span>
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
                                  setNewImage(reader.result);
                                }
                              };
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {newImage && (
                      <div className="flex items-center gap-3 p-2.5 rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={newImage} alt="Превью" className="w-14 h-14 rounded-[12px] object-cover" />
                        <div className="flex-1 text-[13px] text-[#141414] font-semibold">Фото готово к загрузке</div>
                        <button
                          type="button"
                          onClick={() => setNewImage('')}
                          className="text-[12px] font-bold text-[#DC2626] cursor-pointer"
                        >
                          Убрать
                        </button>
                      </div>
                    )}

                    <div>
                      <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Состав / Описание</label>
                      <textarea
                        rows={2}
                        value={newComposition}
                        onChange={(e) => setNewComposition(e.target.value)}
                        placeholder="Например: Моцарелла, томатный соус, базилик..."
                        className="qala-input resize-none"
                      />
                      <p className="text-[11px] text-[#6F6A63] mt-1">
                        Название, раздел, вес и состав автоматически переводятся на казахский язык для клиентов на версии ҚАЗ.
                      </p>
                    </div>

                    <button type="submit" className="qala-btn-primary w-full sm:w-auto px-6 py-3 text-[14px]">
                      <Plus size={16} strokeWidth={1.75} />
                      <span>Добавить в меню</span>
                    </button>
                  </form>
                )}
                </div>
              )}

              {dishPendingNotice && (
                <div className="rounded-[18px] bg-[#FAF8F5] border border-[#141414] px-4 py-3 flex items-center justify-between gap-3">
                  <span className="text-[13px] font-semibold text-[#141414]">
                    ⏳ Новая позиция отправлена на модерацию в Супер-админку и появится на витрине только после подтверждения владельцем QALA.
                  </span>
                  <button
                    type="button"
                    onClick={() => setDishPendingNotice(false)}
                    className="text-[12px] font-bold text-[#6F6A63] cursor-pointer"
                  >
                    Ок
                  </button>
                </div>
              )}

              {/* Product List with Stop-List Switch, Discounts, Happy Hours, Variant Stop-List & Apply Bar */}
              <div className="qala-card divide-y divide-[#E5DFD7]">
                {filteredProducts.map((p) => {
                  const currentPriceNum = Number(editingPrices[p.id] ?? p.price);
                  const hasDiscount =
                    draftDiscounts[p.id] !== undefined
                      ? draftDiscounts[p.id] > 0
                      : Boolean(p.oldPrice && p.oldPrice > p.price);
                  const discPct =
                    draftDiscounts[p.id] !== undefined
                      ? draftDiscounts[p.id]
                      : hasDiscount && p.oldPrice
                      ? Math.round((1 - p.price / p.oldPrice) * 100)
                      : 0;
                  const hhWindow =
                    draftHappyHours[p.id] !== undefined
                      ? draftHappyHours[p.id]
                      : happyHours[p.id] || '';
                  const isDirty = Boolean(dirtyProducts[p.id]);
                  const isPendingMod = p.moderationStatus === 'pending';

                  return (
                    <div key={p.id} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <img
                            src={p.image}
                            alt={p.nameRu}
                            className={`w-13 h-13 rounded-[12px] object-cover ${!p.inStock ? 'grayscale opacity-50' : ''}`}
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-[15px] font-bold text-[#141414]">{p.nameRu}</p>
                              {isPendingMod && (
                                <span className="px-2 py-0.5 rounded-full bg-[#FACC15]/20 text-[#A16207] text-[11px] font-bold">
                                  ⏳ На модерации
                                </span>
                              )}
                              {hasDiscount && (
                                <span className="px-2 py-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[11px] font-bold text-[#141414]">
                                  −{discPct}% {hhWindow ? `• Счастливые часы ${hhWindow}` : ''}
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] text-[#6F6A63]">
                              {p.sectionRu} • {p.weightRu} • {formatTenge(currentPriceNum)}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {staffRole === 'owner' && (
                            <input
                              type="number"
                              value={editingPrices[p.id] ?? p.price}
                              onChange={(e) => {
                                setEditingPrices((prev) => ({ ...prev, [p.id]: e.target.value }));
                                setDirtyProducts((prev) => ({ ...prev, [p.id]: true }));
                              }}
                              className="w-24 h-9 px-2.5 rounded-[12px] bg-[#F3EFEA] text-[14px] font-semibold text-[#141414]"
                            />
                          )}

                          <button
                            type="button"
                            disabled={isPendingMod}
                            onClick={() => toggleProductStopList(p)}
                            className={`px-3.5 h-9 rounded-full text-[13px] font-bold transition-colors ${
                              isPendingMod
                                ? 'bg-[#F3EFEA] text-[#6F6A63] cursor-not-allowed'
                                : p.inStock
                                ? 'bg-[#16A34A]/15 text-[#16A34A] cursor-pointer'
                                : 'bg-[#DC2626]/15 text-[#DC2626] cursor-pointer'
                            }`}
                          >
                            {isPendingMod ? 'Ждёт админа' : p.inStock ? 'В наличии' : 'В стоп-листе'}
                          </button>
                        </div>
                      </div>

                      {/* Quick Discounts & Happy Hours (Owner Only) */}
                      {staffRole === 'owner' && (
                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <span className="inline-flex items-center gap-1 text-[#6F6A63] font-semibold">
                            <Percent size={13} />
                            Скидка / Счастливые часы:
                          </span>
                          {[10, 15, 20].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => stageProductDiscount(p, pct)}
                              className={`px-2.5 py-1 rounded-full font-bold cursor-pointer border ${
                                discPct === pct
                                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                                  : 'bg-[#FAF8F5] text-[#141414] border-[#ECE6DE]'
                              }`}
                            >
                              −{pct}%
                            </button>
                          ))}
                          {hasDiscount && (
                            <button
                              type="button"
                              onClick={() => stageProductDiscount(p, 0)}
                              className="px-2.5 py-1 rounded-full font-semibold bg-[#FAF8F5] text-[#DC2626] border border-[#ECE6DE] cursor-pointer"
                            >
                              Сбросить
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = hhWindow ? '' : '14:00–17:00';
                              setDraftHappyHours((prev) => ({ ...prev, [p.id]: nextVal }));
                              setDirtyProducts((prev) => ({ ...prev, [p.id]: true }));
                            }}
                            className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer border ${
                              hhWindow
                                ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                                : 'bg-[#FAF8F5] text-[#6F6A63] border-[#ECE6DE]'
                            }`}
                          >
                            {hhWindow ? `⏰ ${hhWindow}` : '⏰ Счастливые часы'}
                          </button>
                        </div>
                      )}

                      {/* Daily Portion Limit (Auto-Stop) */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                        <span className="text-[#6F6A63] font-semibold">Лимит на день:</span>
                        {p.dailyLimit !== null && p.dailyLimit !== undefined ? (
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              p.dailyLimit === 0
                                ? 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                                : 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]'
                            }`}
                          >
                            {p.dailyLimit === 0 ? '0 порций (Авто-стоп)' : `Осталось ${p.dailyLimit} порц.`}
                          </span>
                        ) : (
                          <span className="text-[#9A948C]">Без лимита</span>
                        )}
                        {[10, 15, 25].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={async () => {
                              await staffFetch('partner', `/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ dailyLimit: cnt, inStock: true }),
                              });
                              addStaffLog(`Поставил лимит ${cnt} порц. на «${p.nameRu}»`);
                              await loadStoreAndOrders(selectedSlug);
                            }}
                            className={`px-2 py-0.5 rounded-full border font-bold cursor-pointer ${
                              p.dailyLimit === cnt
                                ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                                : 'bg-[#FAF8F5] text-[#141414] border-[#ECE6DE]'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                        {p.dailyLimit !== null && p.dailyLimit !== undefined && (
                          <button
                            type="button"
                            onClick={async () => {
                              await staffFetch('partner', `/api/v1/partner/products/${encodeURIComponent(p.id)}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ dailyLimit: null }),
                              });
                              await loadStoreAndOrders(selectedSlug);
                            }}
                            className="px-2 py-0.5 rounded-full text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                          >
                            ∞
                          </button>
                        )}
                      </div>

                      {/* Variant / Modifier Stop-List */}
                      {p.modifiers && p.modifiers.length > 0 && (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                          <span className="text-[#6F6A63] font-semibold mr-1">Варианты / добавки:</span>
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
                                  title={isStopped ? 'Нажмите, чтобы вернуть вариант' : 'Нажмите, чтобы убрать вариант в стоп-лист'}
                                >
                                  {cleanName}
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* Explicit Apply / Cancel bar when editing this card */}
                      {isDirty && (
                        <div className="pt-2 border-t border-[#ECE6DE] flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => cancelProductDraft(p)}
                            className="qala-btn-secondary px-3.5 py-2 text-[13px]"
                          >
                            Отмена
                          </button>
                          <button
                            type="button"
                            onClick={() => saveProductDraft(p)}
                            className="qala-btn-primary px-4 py-2 text-[13px]"
                          >
                            <Check size={14} strokeWidth={2} />
                            <span>Применить изменения</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* TAB 3: BILLING WITH QALA (VARIANT 1) */}
        {tab === 'payouts' && staffRole === 'owner' && (() => {
          const li = storeDetail?.legalInfo || {};
          const isPilot = li.tariffMode === 'pilot_free';
          const pct = li.commissionPct ?? 10;
          const subFee = li.monthlySubscriptionFee ?? 0;
          const weekAgoMs = liveNow - 7 * 86_400_000;
          const weekSales = orders
            .filter((o) => o.status !== 'cancelled' && new Date(o.createdAt).getTime() >= weekAgoMs)
            .reduce((s, o) => s + Number(o.total || 0), 0);
          const owedToQala = isPilot
            ? 0
            : Math.round((weekSales * pct) / 100) + Math.round(subFee / 4);
          const isBlocked = Boolean(li.isBlocked);
          const isTop = Boolean(storeDetail?.topPinned);

          return (
            <div className="space-y-4">
              <div
                className={`rounded-[18px] border px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                  isBlocked
                    ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                    : isPilot
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#FAF8F5] border-[#ECE6DE] text-[#141414]'
                }`}
              >
                <div className="space-y-0.5">
                  <p className="text-[14px] font-extrabold">
                    {isBlocked
                      ? '⛔ Витрина приостановлена из-за просрочки оплаты'
                      : isPilot
                      ? `🎉 Пилотный тариф: 1-й месяц бесплатно${li.pilotFreeUntil ? ` (до ${li.pilotFreeUntil})` : ''}`
                      : `Тариф партнёра QALA: комиссия ${pct}%${subFee > 0 ? ` + подписка ${formatTenge(subFee)}/мес` : ''}`}
                  </p>
                  <p className="text-[12px] opacity-80">
                    Оплата заказов поступает напрямую вам. Расчёт с платформой QALA — до воскресенья 23:59 (п. 7.2 оферты).
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[12px] font-bold shrink-0 ${
                    isBlocked
                      ? 'bg-[#DC2626] text-[#FFFFFF]'
                      : li.billingStatus === 'overdue'
                      ? 'bg-[#F59E0B] text-[#FFFFFF]'
                      : 'bg-[#141414] text-[#FFFFFF]'
                  }`}
                >
                  {isBlocked
                    ? 'ЗАБЛОКИРОВАНО'
                    : isPilot
                    ? 'ПИЛОТ 0 ₸'
                    : li.billingStatus === 'paid'
                    ? 'ОПЛАЧЕНО ✓'
                    : 'ЖДЁТ ОПЛАТЫ'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="qala-card p-5">
                  <span className="text-[13px] text-[#6F6A63]">Ваша выручка через QALA (7 дней)</span>
                  <p className="text-[26px] font-extrabold text-[#141414] mt-1">{formatTenge(weekSales)}</p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-1">Всего за период: {formatTenge(grossSales)}</p>
                </div>
                <div className="qala-card p-5">
                  <span className="text-[13px] text-[#6F6A63]">
                    {isPilot ? 'Пилотный период (0 ₸)' : `Комиссия QALA (${pct}%) + подписка`}
                  </span>
                  <p className={`text-[26px] font-extrabold mt-1 ${owedToQala === 0 ? 'text-[#16A34A]' : 'text-[#141414]'}`}>
                    {formatTenge(owedToQala)}
                  </p>
                  <p className="text-[11.5px] text-[#6F6A63] mt-1">Срок оплаты: воскресенье до 23:59</p>
                </div>
                <div className="rounded-[18px] border border-[#141414] p-5 bg-[#141414] text-[#FFFFFF]">
                  <span className="text-[13px] text-[#FFFFFF]/70">Продвижение в ТОП-выдаче</span>
                  <p className="text-[20px] font-extrabold mt-1">
                    {isTop ? `★ Активно${li.topPinnedUntil ? ` до ${li.topPinnedUntil}` : ''}` : 'Стандартная выдача'}
                  </p>
                  <p className="text-[11.5px] text-[#FFFFFF]/70 mt-1">
                    {isTop
                      ? 'Ваше заведение показывается первым в категории'
                      : 'Для закрепления вверху списка обратитесь к администратору QALA'}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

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

          const handleDownloadPosterPng = async () => {
            try {
              const dims = {
                a4: { w: 1240, h: 1754, qr: 640 },
                a5: { w: 874, h: 1240, qr: 480 },
                sticker: { w: 900, h: 900, qr: 460 },
                'qr-only': { w: 800, h: 800, qr: 500 },
              }[qrFormat];

              const res = await fetch(qrImgUrl);
              const blob = await res.blob();
              const imgObjUrl = URL.createObjectURL(blob);
              const qrImg = new Image();
              qrImg.crossOrigin = 'anonymous';
              await new Promise<void>((resolve, reject) => {
                qrImg.onload = () => resolve();
                qrImg.onerror = () => reject(new Error('QR load failed'));
                qrImg.src = imgObjUrl;
              });

              const canvas = document.createElement('canvas');
              canvas.width = dims.w;
              canvas.height = dims.h;
              const ctx = canvas.getContext('2d');
              if (!ctx) return;

              // Warm beige background + border
              ctx.fillStyle = '#FAF8F5';
              ctx.fillRect(0, 0, dims.w, dims.h);
              ctx.strokeStyle = '#141414';
              ctx.lineWidth = 10;
              ctx.strokeRect(24, 24, dims.w - 48, dims.h - 48);

              // Brand title
              ctx.fillStyle = '#141414';
              ctx.textAlign = 'center';
              ctx.font = `800 ${Math.round(dims.w * 0.065)}px sans-serif`;
              ctx.fillText('QALA', dims.w / 2, Math.round(dims.h * 0.11));

              let yCursor = Math.round(dims.h * 0.16);
              if (qrFormat !== 'qr-only') {
                ctx.fillStyle = '#141414';
                const pillW = Math.round(dims.w * 0.62);
                const pillH = 48;
                ctx.fillRect((dims.w - pillW) / 2, yCursor, pillW, pillH);
                ctx.fillStyle = '#FFFFFF';
                ctx.font = `700 ${Math.round(dims.w * 0.024)}px sans-serif`;
                ctx.fillText('БЕСПЛАТНАЯ ДОСТАВКА 0 ₸ В QALA', dims.w / 2, yCursor + 31);
                yCursor += 86;
              }

              ctx.fillStyle = '#141414';
              ctx.font = `800 ${Math.round(dims.w * 0.046)}px sans-serif`;
              ctx.fillText(storeDetail?.nameRu || selectedSlug, dims.w / 2, yCursor);
              yCursor += 38;

              // White card behind QR
              const boxPad = 32;
              const boxSize = dims.qr + boxPad * 2;
              const boxX = (dims.w - boxSize) / 2;
              const boxY = Math.max(yCursor + 20, Math.round((dims.h - boxSize) / 2) + 20);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(boxX, boxY, boxSize, boxSize);
              ctx.strokeStyle = '#E5DFD7';
              ctx.lineWidth = 3;
              ctx.strokeRect(boxX, boxY, boxSize, boxSize);
              ctx.drawImage(qrImg, boxX + boxPad, boxY + boxPad, dims.qr, dims.qr);

              if (qrFormat !== 'qr-only') {
                ctx.fillStyle = '#6F6A63';
                ctx.font = `600 ${Math.round(dims.w * 0.024)}px sans-serif`;
                ctx.fillText(
                  'Kaspi QR • Карта • Доставка по г. Абай — 0 ₸',
                  dims.w / 2,
                  dims.h - Math.round(dims.h * 0.07)
                );
              }

              URL.revokeObjectURL(imgObjUrl);
              const outUrl = canvas.toDataURL('image/png');
              const a = document.createElement('a');
              a.href = outUrl;
              a.download = `qala-poster-${selectedSlug}-${qrFormat}.png`;
              a.click();
            } catch {
              void handleDownloadQrPng();
            }
          };

          return (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start print:block">
              <style>{`@media print { @page { size: ${formatConfig.pageCss}; margin: 8mm; } body { background: #FAF8F5 !important; } }`}</style>

              {/* Printable Poster Preview — ONLY this block prints */}
              <div className="flex justify-center print:w-full">
                <div
                  className={`rounded-[28px] border-2 border-[#141414] bg-[#FAF8F5] text-center shadow-[0_12px_36px_rgba(20,20,20,0.06)] print:shadow-none print:mx-auto ${formatConfig.cardClass}`}
                >
                  <div className="flex justify-center">
                    <QalaLogo size={qrFormat === 'sticker' || qrFormat === 'qr-only' ? 'md' : 'lg'} />
                  </div>

                  {qrFormat !== 'qr-only' ? (
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold tracking-wide uppercase">
                        Бесплатная доставка 0 ₸ в QALA
                      </span>
                      <h2 className={`font-extrabold tracking-tight text-[#141414] pt-1.5 ${formatConfig.titleClass}`}>
                        {storeDetail?.nameRu || selectedSlug}
                      </h2>
                      {qrFormat !== 'sticker' && (
                        <p className="text-[14px] text-[#6F6A63] max-w-md mx-auto">
                          Наведите камеру телефона на QR-код, чтобы открыть меню и заказать доставку без комиссии
                        </p>
                      )}
                    </div>
                  ) : (
                    <h2 className={`font-extrabold tracking-tight text-[#141414] ${formatConfig.titleClass}`}>
                      {storeDetail?.nameRu || selectedSlug}
                    </h2>
                  )}

                  <div className="inline-flex flex-col items-center p-4 sm:p-5 rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrImgUrl}
                      alt={`QR меню ${storeDetail?.nameRu || selectedSlug}`}
                      width={260}
                      height={260}
                      className={`object-contain rounded-[12px] ${formatConfig.qrSizeClass}`}
                    />
                  </div>

                  {qrFormat !== 'qr-only' && (
                    <div className="pt-1 flex flex-wrap items-center justify-center gap-2 text-[12px] font-semibold text-[#141414]">
                      <span className="px-3 py-1 rounded-full bg-[#F3EFEA] border border-[#ECE6DE]">
                        Kaspi QR • Карта
                      </span>
                      {qrFormat !== 'sticker' && (
                        <span className="px-3 py-1 rounded-full bg-[#F3EFEA] border border-[#ECE6DE]">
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
                  <h3 className="text-[16px] font-bold text-[#141414]">Формат и сохранение QR</h3>
                  <p className="text-[13px] text-[#6F6A63] mt-1 leading-relaxed">
                    Выберите формат, сохраните готовый макет картинкой PNG или распечатайте (выводится только плакат).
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
                      className={`p-3 rounded-[12px] border text-left transition-all cursor-pointer ${
                        qrFormat === fmt.id
                          ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                          : 'bg-[#FAF8F5] text-[#141414] border-[#ECE6DE] hover:border-[#141414]/30'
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
                  onClick={handleDownloadPosterPng}
                  className="qala-btn-primary w-full py-3.5 text-[15px]"
                >
                  <Download size={17} strokeWidth={1.75} />
                  <span>Сохранить макет ({formatConfig.label} PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  className="qala-btn-secondary w-full py-3 text-[14px]"
                >
                  <QrCode size={16} strokeWidth={1.75} />
                  <span>Скачать только QR (PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="qala-btn-secondary w-full py-3 text-[14px]"
                >
                  <Printer size={16} strokeWidth={1.75} />
                  <span>Распечатать / PDF</span>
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

        {/* TAB: ANONYMOUS REVIEWS (48h delay, no PII) */}
        {tab === 'reviews' && staffRole === 'owner' && (
          <div className="space-y-4">
            <div className="qala-card p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-extrabold text-[#141414]">Анонимные отзывы гостей</h2>
                <p className="text-[13px] text-[#6F6A63] mt-0.5">
                  Отзывы поступают анонимно и с задержкой 48 часов, чтобы сохранить конфиденциальность клиентов.
                </p>
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] text-right">
                <p className="text-[11px] text-[#6F6A63]">Средняя оценка</p>
                <p className="text-[18px] font-extrabold text-[#141414] inline-flex items-center gap-1">
                  <Star size={15} className="fill-[#F59E0B] text-[#EAB308]" />
                  <span>{crmAvgRating || storeDetail?.rating?.toFixed(1) || '4.8'}</span>
                </p>
              </div>
            </div>

            {crmRatedOrders.length === 0 ? (
              <div className="qala-card p-8 text-center text-[14px] text-[#6F6A63]">
                Оценённых заказов старше 48 часов за выбранный период пока нет.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {crmRatedOrders.map((ord) => (
                  <div key={ord.id} className="qala-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-[#6F6A63]">Анонимный гость • {ord.orderNumber}</span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] font-extrabold text-[#141414]">
                        <Star size={12} className="fill-[#F59E0B] text-[#EAB308]" />
                        {ord.ratingStore}
                      </span>
                    </div>
                    {ord.ratingReasons?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {ord.ratingReasons.map((r) => (
                          <span key={r} className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] text-[12px] font-medium text-[#141414]">
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                    {ord.ratingComment && (
                      <p className="text-[13px] text-[#141414] italic">«{ord.ratingComment}»</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: ANONYMOUS CLIENTS ANALYTICS (NO PII per KZ Law & QALA Privacy Policy) */}
        {tab === 'clients' && staffRole === 'owner' && (
          <div className="space-y-4">
            <div className="rounded-[22px] bg-[#141414] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ShieldCheck size={20} className="text-[#FACC15] shrink-0" />
                <div>
                  <p className="text-[14px] font-bold">Анонимная RFM-сегментация гостей</p>
                  <p className="text-[12px] text-white/70">
                    Номера телефонов и имена скрыты по Закону РК № 94-V. Вы видите сегменты, LTV и любимые блюда и можете запускать акции на сегмент через QALA.
                  </p>
                </div>
              </div>
            </div>

            {campaignToast && (
              <div className="rounded-[18px] bg-[#FEF9C3] border border-[#EAB308]/40 px-4 py-3 text-[13px] font-semibold text-[#141414] flex items-center justify-between gap-2">
                <span>{campaignToast}</span>
                <button
                  type="button"
                  onClick={() => setCampaignToast('')}
                  className="text-[12px] font-bold underline cursor-pointer"
                >
                  Скрыть
                </button>
              </div>
            )}

            {/* 4 Key Guest Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4">
                <p className="text-[12px] text-[#6F6A63]">Уникальных гостей</p>
                <p className="text-[22px] font-extrabold text-[#141414] mt-1 qala-nums">
                  {guestSegmentsSummary.totalGuests}
                </p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">За всё время</p>
              </div>
              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4">
                <p className="text-[12px] text-[#6F6A63]">Средний LTV гостя</p>
                <p className="text-[22px] font-extrabold text-[#141414] mt-1 qala-nums">
                  {formatTenge(guestSegmentsSummary.avgLtv)}
                </p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">Выручка с 1 гостя</p>
              </div>
              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4">
                <p className="text-[12px] text-[#6F6A63]">Повторные гости</p>
                <p className="text-[22px] font-extrabold text-[#141414] mt-1 qala-nums">
                  {crmRetentionPct}%
                </p>
                <p className="text-[11.5px] text-[#15803D] font-semibold mt-0.5">Retention Rate</p>
              </div>
              <div className="rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] p-4">
                <p className="text-[12px] text-[#6F6A63]">Заказов на гостя</p>
                <p className="text-[22px] font-extrabold text-[#141414] mt-1 qala-nums">
                  {guestSegmentsSummary.avgOrdersPerGuest}
                </p>
                <p className="text-[11.5px] text-[#6F6A63] mt-0.5">Средняя частота</p>
              </div>
            </div>

            {/* RFM Segment Filter Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {(
                [
                  {
                    id: 'vip',
                    title: 'VIP-гости (5+)',
                    count: guestSegmentsSummary.vip,
                    desc: 'Самые лояльные',
                    badge: 'bg-[#EAB308] text-[#FFFFFF]',
                  },
                  {
                    id: 'regular',
                    title: 'Постоянные (2–4)',
                    count: guestSegmentsSummary.regular,
                    desc: 'Регулярные заказы',
                    badge: 'bg-[#E8F7EE] text-[#15803D]',
                  },
                  {
                    id: 'new',
                    title: 'Новые (1 заказ)',
                    count: guestSegmentsSummary.new,
                    desc: 'Нужен 2-й заказ',
                    badge: 'bg-[#FAF8F5] text-[#141414] border border-[#ECE6DE]',
                  },
                  {
                    id: 'sleeping',
                    title: 'Спящие (>14 дн.)',
                    count: guestSegmentsSummary.sleeping,
                    desc: 'Пора вернуть скидкой',
                    badge: 'bg-[#FEF2F2] text-[#DC2626]',
                  },
                ] as const
              ).map((seg) => {
                const active = clientSegmentFilter === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() =>
                      setClientSegmentFilter((prev) => (prev === seg.id ? 'all' : seg.id))
                    }
                    className={`rounded-[22px] p-4 text-left border transition-all cursor-pointer qala-press ${
                      active
                        ? 'bg-[#141414] text-[#FFFFFF] border-[#141414] shadow-[var(--shadow-lift)]'
                        : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:border-[#141414]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold">{seg.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold qala-nums ${
                          active ? 'bg-[#EAB308] text-[#FFFFFF]' : seg.badge
                        }`}
                      >
                        {seg.count}
                      </span>
                    </div>
                    <p
                      className={`text-[11.5px] mt-1.5 ${
                        active ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'
                      }`}
                    >
                      {seg.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* 1-Click Anonymous Retention Campaigns via QALA */}
            <div className="qala-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[16px] font-bold text-[#141414]">
                    Анонимные акции по сегментам (Push через QALA)
                  </h3>
                  <p className="text-[12px] text-[#6F6A63]">
                    Отправьте заявку на рассылку выбранному сегменту — QALA разошлёт уведомление без раскрытия данных.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    label: `Вернуть спящих (−15%) · ${guestSegmentsSummary.sleeping} чел.`,
                    text: `Заявка на Push-акцию QALA (${selectedSlug}): сегмент «Спящие >14д» (${guestSegmentsSummary.sleeping} гостей) — скидка −15% на возврат.`,
                  },
                  {
                    label: `Подарок VIP-гостям · ${guestSegmentsSummary.vip} чел.`,
                    text: `Заявка на Push-акцию QALA (${selectedSlug}): сегмент «VIP 5+ заказов» (${guestSegmentsSummary.vip} гостей) — бесплатная доставка / комплимент от шефа.`,
                  },
                  {
                    label: `Скидка новым на 2-й заказ (−10%) · ${guestSegmentsSummary.new} чел.`,
                    text: `Заявка на Push-акцию QALA (${selectedSlug}): сегмент «Новые» (${guestSegmentsSummary.new} гостей) — −10% на повторный заказ.`,
                  },
                ].map((camp) => (
                  <button
                    key={camp.label}
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(camp.text).catch(() => {});
                      addStaffLog(camp.text, 'owner');
                      setCampaignToast(`Заявка на кампанию скопирована и добавлена в журнал: ${camp.label}`);
                    }}
                    className="px-3.5 py-2 rounded-full bg-[#FAF8F5] hover:bg-[#FACC15] border border-[#ECE6DE] hover:border-[#EAB308] text-[#141414] text-[12.5px] font-semibold transition-colors cursor-pointer qala-press"
                  >
                    {camp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Anonymized Guest List */}
            <div className="qala-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[16px] font-bold text-[#141414]">
                  Анонимные профили гостей (
                  {
                    anonymousGuests.filter((g) =>
                      clientSegmentFilter === 'all' ? true : g.segment === clientSegmentFilter
                    ).length
                  }
                  )
                </h3>
                {clientSegmentFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setClientSegmentFilter('all')}
                    className="text-[12px] font-bold text-[#141414] underline cursor-pointer"
                  >
                    Показать всех
                  </button>
                )}
              </div>

              {(() => {
                const visibleGuests = anonymousGuests
                  .filter((g) =>
                    clientSegmentFilter === 'all' ? true : g.segment === clientSegmentFilter
                  )
                  .slice(0, 20);
                if (visibleGuests.length === 0) {
                  return (
                    <p className="text-[13px] text-[#6F6A63]">
                      В выбранном сегменте пока нет гостей.
                    </p>
                  );
                }
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {visibleGuests.map((g) => (
                      <div
                        key={g.anonLabel}
                        className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-bold text-[#141414]">
                              {g.anonLabel}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                                g.segment === 'vip'
                                  ? 'bg-[#EAB308] text-[#FFFFFF]'
                                  : g.segment === 'regular'
                                  ? 'bg-[#E8F7EE] text-[#15803D]'
                                  : g.segment === 'sleeping'
                                  ? 'bg-[#FEF2F2] text-[#DC2626]'
                                  : 'bg-[#FFFFFF] border border-[#ECE6DE] text-[#6F6A63]'
                              }`}
                            >
                              {g.segment === 'vip'
                                ? 'VIP'
                                : g.segment === 'regular'
                                ? 'Постоянный'
                                : g.segment === 'sleeping'
                                ? `Спящий (${g.daysSince}д)`
                                : 'Новый'}
                            </span>
                          </div>
                          <p className="text-[12px] text-[#6F6A63] truncate">
                            Любимое: <span className="text-[#141414] font-medium">{g.favDish}</span>
                          </p>
                        </div>

                        <div className="text-right shrink-0 qala-nums">
                          <p className="text-[15px] font-extrabold text-[#141414]">
                            {formatTenge(g.totalSpent)}
                          </p>
                          <p className="text-[11.5px] text-[#6F6A63]">
                            {g.ordersCount} зак. • ср. {formatTenge(g.avgCheck)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 5: LEGAL INFO, OWNER PIN, SCHEDULE, HAPPY HOURS, STORIES PROMO & STAFF ACTIVITY LOG (Owner Only) */}
        {tab === 'settings' && staffRole === 'owner' && (
          <div className="space-y-3.5">
            {/* Accordion -1: Owner Password / PIN Setup */}
            <div className="qala-card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenSettingsSection((prev) => (prev === 'pin' ? null : 'pin'))}
                className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Lock size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <div>
                    <h3 className="text-[16px] font-bold text-[#141414]">
                      Пароль (PIN-код) владельца
                    </h3>
                    <p className="text-[12px] text-[#6F6A63]">
                      {customOwnerPin
                        ? 'Персональный пароль установлен — кассир не сможет открыть разделы владельца'
                        : 'Задайте свой пароль для защиты отчётов, договоров и настроек от кассира'}
                    </p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={`text-[#6F6A63] transition-transform ${
                    openSettingsSection === 'pin' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'pin' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = newOwnerPinInput.trim();
                    if (trimmed.length < 4) return;
                    setCustomOwnerPin(trimmed);
                    try {
                      localStorage.setItem(`qala_owner_pin_${selectedSlug}`, trimmed);
                    } catch {
                      // ignore
                    }
                    setNewOwnerPinInput('');
                    setOwnerPinSaved(true);
                    addStaffLog('Установил новый пароль владельца', 'owner');
                    setTimeout(() => setOwnerPinSaved(false), 2500);
                  }}
                  className="px-4 sm:px-5 pb-5 pt-2 space-y-3 border-t border-[#ECE6DE]"
                >
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={newOwnerPinInput}
                      onChange={(e) => setNewOwnerPinInput(e.target.value)}
                      placeholder="Новый пароль владельца (мин. 4 символа)"
                      className="qala-input flex-1"
                    />
                    <button type="submit" className="qala-btn-primary px-5 py-2.5 text-[14px] shrink-0">
                      {ownerPinSaved ? 'Пароль сохранён ✓' : 'Сохранить пароль'}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#ECE6DE] space-y-2">
                    <p className="text-[12px] font-bold text-[#141414]">
                      Пароль (PIN-код) кассира для входа в /cashier
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="password"
                        value={newCashierPinInput}
                        onChange={(e) => setNewCashierPinInput(e.target.value)}
                        placeholder={customCashierPin ? 'Сменить пароль кассира (мин. 4 симв.)' : 'Задать пароль кассира (мин. 4 симв.)'}
                        className="qala-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const trimmed = newCashierPinInput.trim();
                          if (trimmed.length < 4) return;
                          setCustomCashierPin(trimmed);
                          try {
                            localStorage.setItem(`qala_cashier_pin_${selectedSlug}`, trimmed);
                          } catch {
                            // ignore
                          }
                          setNewCashierPinInput('');
                          setCashierPinSaved(true);
                          addStaffLog('Обновил пароль входа для кассира', 'owner');
                          setTimeout(() => setCashierPinSaved(false), 2500);
                        }}
                        className="qala-btn-secondary px-4 py-2 text-[13px] font-bold shrink-0"
                      >
                        {cashierPinSaved ? 'PIN кассира сохранён ✓' : 'Сменить PIN кассира'}
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-[#141414]">Отдельная ссылка для кассира</p>
                      <p className="text-[12px] text-[#6F6A63] truncate">
                        /cashier?store={selectedSlug} (без доступа к владельцу)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/cashier?store=${encodeURIComponent(selectedSlug)}`;
                        navigator.clipboard?.writeText(url);
                        addStaffLog('Скопировал ссылку для кассира', 'owner');
                      }}
                      className="qala-btn-secondary px-3 py-1.5 text-[12px] font-bold shrink-0"
                    >
                      <Copy size={13} />
                      <span>Скопировать ссылку</span>
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#ECE6DE] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-[#141414]">Ссылка для курьера вашего заведения</p>
                      <p className="text-[12px] text-[#6F6A63] truncate">
                        /courier?store={selectedSlug} (видит только заказы вашей точки)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/courier?store=${encodeURIComponent(selectedSlug)}`;
                        navigator.clipboard?.writeText(url);
                        addStaffLog('Скопировал ссылку для курьера заведения', 'owner');
                      }}
                      className="qala-btn-secondary px-3 py-1.5 text-[12px] font-bold shrink-0"
                    >
                      <Copy size={13} />
                      <span>Скопировать ссылку</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Accordion 0: Legal & Owner Info (Owner Only, NO IBAN) */}
            {staffRole === 'owner' && (
              <div className="qala-card overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenSettingsSection((prev) => (prev === 'legal' ? null : 'legal'))
                  }
                  className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 size={18} strokeWidth={1.75} className="text-[#141414]" />
                    <div>
                      <h3 className="text-[16px] font-bold text-[#141414]">
                        Реквизиты ИП / ТОО и контакты владельца
                      </h3>
                      <p className="text-[12px] text-[#6F6A63]">
                        ИИН / БИН, название компании, ФИО, телефон владельца и юр. адрес
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    size={18}
                    className={`text-[#6F6A63] transition-transform ${
                      openSettingsSection === 'legal' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openSettingsSection === 'legal' && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!storeDetail) return;
                      const legalInfo = {
                        ...(storeDetail.legalInfo || {}),
                        entityName: legalEntityName.trim(),
                        iinBin: legalIinBin.trim(),
                        ownerName: legalOwnerName.trim(),
                        ownerPhone: legalOwnerPhone.trim(),
                        legalAddress: legalAddress.trim(),
                        kaspiPayUrl: legalKaspiPayUrl.trim(),
                      };
                      await staffFetch('partner', `/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ legalInfo }),
                      });
                      addStaffLog('Обновил реквизиты ИП/ТОО и контакты владельца');
                      setLegalSaved(true);
                      setTimeout(() => setLegalSaved(false), 2500);
                      await loadStoreAndOrders(selectedSlug);
                    }}
                    className="px-4 sm:px-5 pb-5 pt-2 space-y-3 border-t border-[#ECE6DE]"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Наименование ИП / ТОО *</label>
                        <input
                          required
                          type="text"
                          value={legalEntityName}
                          onChange={(e) => setLegalEntityName(e.target.value)}
                          placeholder="Например: ИП Сериков А.М."
                          className="qala-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">ИИН / БИН *</label>
                        <input
                          required
                          type="text"
                          value={legalIinBin}
                          onChange={(e) => setLegalIinBin(e.target.value)}
                          placeholder="12 цифр"
                          className="qala-input font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Имя владельца *</label>
                        <input
                          required
                          type="text"
                          value={legalOwnerName}
                          onChange={(e) => setLegalOwnerName(e.target.value)}
                          placeholder="ФИО полностью"
                          className="qala-input"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Телефон владельца *</label>
                        <input
                          required
                          type="tel"
                          inputMode="tel"
                          maxLength={18}
                          value={legalOwnerPhone}
                          onChange={(e) => setLegalOwnerPhone(formatKzPhoneInput(e.target.value))}
                          onFocus={() => {
                            if (!legalOwnerPhone) setLegalOwnerPhone('+7 ');
                          }}
                          placeholder="+7 (700) 000-00-00"
                          className="qala-input"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">Юридический / фактический адрес</label>
                      <input
                        type="text"
                        value={legalAddress}
                        onChange={(e) => setLegalAddress(e.target.value)}
                        placeholder="г. Абай, ул. ..."
                        className="qala-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">
                        Ссылка на оплату Kaspi Pay заведения (pay.kaspi.kz/...)
                      </label>
                      <input
                        type="url"
                        value={legalKaspiPayUrl}
                        onChange={(e) => setLegalKaspiPayUrl(e.target.value)}
                        placeholder="https://pay.kaspi.kz/pay/..."
                        className="qala-input font-mono text-[13px]"
                      />
                      <p className="text-[11px] text-[#6F6A63] mt-1">
                        Клиенты смогут оплатить заказ по вашей ссылке Kaspi без передачи их номера телефона
                      </p>
                    </div>
                    <button type="submit" className="qala-btn-primary w-full py-3 text-[14px]">
                      {legalSaved ? 'Реквизиты сохранены ✓' : 'Сохранить реквизиты'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Accordion 1: Working Schedule (Mon-Sun) */}
            <div className="qala-card overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((prev) => (prev === 'schedule' ? null : 'schedule'))
                }
                className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <CalendarClock size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <div>
                    <h3 className="text-[16px] font-bold text-[#141414]">График работы точки</h3>
                    <p className="text-[12px] text-[#6F6A63]">Настройте часы работы по дням недели и автооткрытие</p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={`text-[#6F6A63] transition-transform ${
                    openSettingsSection === 'schedule' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'schedule' && (
                <div className="px-4 sm:px-5 pb-5 pt-2 space-y-4 border-t border-[#ECE6DE]">
                  {/* Обложка заведения (16:9) — с модерацией Супер-админом */}
                  <div className="p-3.5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-extrabold text-[#141414] flex items-center gap-1.5">
                        <Camera size={15} />
                        Обложка заведения (16:9)
                      </span>
                      {storeDetail?.legalInfo?.pendingImage ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#A16207] text-[11px] font-bold">
                          ⏳ На модерации у администратора QALA
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#6F6A63]">
                          Публикуется после проверки QALA
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 items-center">
                      <div className="aspect-video w-full rounded-[12px] overflow-hidden bg-[#F3EFEA] border border-[#ECE6DE] relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={coverDraft || storeDetail?.legalInfo?.pendingImage || storeDetail?.image || '/images/food-pizza.jpg'}
                          alt="Обложка заведения"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-[8px] bg-[#141414]/75 text-[#FFFFFF] text-[10px] font-bold">
                          16:9 Витрина
                        </span>
                      </div>
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#ECE6DE] text-[12px] font-bold text-[#141414] hover:border-[#141414]/30 cursor-pointer">
                            <Camera size={14} />
                            <span>Выбрать фото</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') setCoverDraft(reader.result);
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          <input
                            type="text"
                            value={coverDraft}
                            onChange={(e) => setCoverDraft(e.target.value)}
                            placeholder="или вставьте URL фото..."
                            className="qala-input flex-1 min-w-[160px] text-[12px]"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={coverSubmitting || !coverDraft.trim() || !storeDetail}
                          onClick={async () => {
                            if (!storeDetail || !coverDraft.trim()) return;
                            setCoverSubmitting(true);
                            try {
                              const nextLegal = {
                                ...(storeDetail.legalInfo || {}),
                                pendingImage: coverDraft.trim(),
                              };
                              const res = await staffFetch('partner', 
                                `/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`,
                                {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ legalInfo: nextLegal }),
                                }
                              );
                              if (res.ok) {
                                setCoverDraft('');
                                setCoverNotice(true);
                                addStaffLog('Отправил новую обложку 16:9 на модерацию QALA');
                                await loadStoreAndOrders(selectedSlug);
                                setTimeout(() => setCoverNotice(false), 3000);
                              }
                            } finally {
                              setCoverSubmitting(false);
                            }
                          }}
                          className="qala-btn-primary px-4 py-2 text-[13px] disabled:opacity-50"
                        >
                          {coverSubmitting
                            ? 'Отправка...'
                            : coverNotice
                            ? 'Отправлено на модерацию ✓'
                            : 'Отправить обложку на модерацию'}
                        </button>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-[13px] font-semibold text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSchedule}
                      onChange={(e) => setAutoSchedule(e.target.checked)}
                      className="w-4 h-4 accent-[#141414] rounded cursor-pointer"
                    />
                    <span>Автооткрытие и автозакрытие по графику г. Абай</span>
                  </label>

                  <div className="space-y-2">
                    {schedule.map((row, idx) => (
                      <div key={row.day} className="flex items-center justify-between gap-2 p-2.5 rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE]">
                        <label className="flex items-center gap-2.5 cursor-pointer min-w-[68px]">
                          <input
                            type="checkbox"
                            checked={row.open}
                            onChange={(e) => {
                              const next = schedule.map((r, i) =>
                                i === idx ? { ...r, open: e.target.checked } : r
                              );
                              setSchedule(next);
                            }}
                            className="w-4 h-4 accent-[#141414] rounded cursor-pointer"
                          />
                          <span className="text-[14px] font-bold text-[#141414]">{row.day}</span>
                        </label>

                        {row.open ? (
                          <div className="flex items-center gap-1.5 text-[13px]">
                            <input
                              type="time"
                              value={row.from}
                              onChange={(e) => {
                                const next = schedule.map((r, i) =>
                                  i === idx ? { ...r, from: e.target.value } : r
                                );
                                setSchedule(next);
                              }}
                              className="px-2 py-1 rounded-[8px] bg-[#FFFFFF] border border-[#ECE6DE] text-[#141414] font-semibold"
                            />
                            <span className="text-[#6F6A63]">—</span>
                            <input
                              type="time"
                              value={row.to}
                              onChange={(e) => {
                                const next = schedule.map((r, i) =>
                                  i === idx ? { ...r, to: e.target.value } : r
                                );
                                setSchedule(next);
                              }}
                              className="px-2 py-1 rounded-[8px] bg-[#FFFFFF] border border-[#ECE6DE] text-[#141414] font-semibold"
                            />
                          </div>
                        ) : (
                          <span className="text-[13px] font-semibold text-[#DC2626]">Выходной</span>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.setItem(`qala_partner_sched_${selectedSlug}`, JSON.stringify(schedule));
                      } catch {
                        // ignore
                      }
                      addStaffLog('Обновил график работы заведения');
                      setOpenSettingsSection(null);
                    }}
                    className="qala-btn-primary w-full py-3 text-[14px]"
                  >
                    Сохранить график работы
                  </button>
                </div>
              )}
            </div>

            {/* Accordion 1b: Auto Happy Hours Schedule */}
            <div className="qala-card overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((prev) => (prev === 'happy_hours' ? null : 'happy_hours'))
                }
                className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Percent size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <div>
                    <h3 className="text-[16px] font-bold text-[#141414]">Авто-расписание «Счастливых часов»</h3>
                    <p className="text-[12px] text-[#6F6A63]">
                      Скидка включается и выключается сама по заданным часам
                    </p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={`text-[#6F6A63] transition-transform ${
                    openSettingsSection === 'happy_hours' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'happy_hours' && (
                <div className="px-4 sm:px-5 pb-5 pt-2 space-y-3 border-t border-[#ECE6DE]">
                  <label className="flex items-center gap-2 text-[13px] font-semibold text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoHhEnabled}
                      onChange={(e) => setAutoHhEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#141414] rounded cursor-pointer"
                    />
                    <span>Включить автоматические «Счастливые часы»</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2.5 text-[13px]">
                    <div>
                      <label className="block text-[#6F6A63] mb-1">С</label>
                      <input
                        type="time"
                        value={autoHhFrom}
                        onChange={(e) => setAutoHhFrom(e.target.value)}
                        className="qala-input py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[#6F6A63] mb-1">До</label>
                      <input
                        type="time"
                        value={autoHhTo}
                        onChange={(e) => setAutoHhTo(e.target.value)}
                        className="qala-input py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[#6F6A63] mb-1">Скидка %</label>
                      <input
                        type="number"
                        value={autoHhPct}
                        onChange={(e) => setAutoHhPct(e.target.value)}
                        className="qala-input py-2"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addStaffLog(
                        autoHhEnabled
                          ? `Включил авто-Счастливые часы (${autoHhFrom}–${autoHhTo}, −${autoHhPct}%)`
                          : 'Отключил авто-Счастливые часы'
                      );
                      setAutoHhSaved(true);
                      setTimeout(() => setAutoHhSaved(false), 2000);
                    }}
                    className="qala-btn-primary w-full py-3 text-[14px]"
                  >
                    {autoHhSaved ? 'Расписание сохранено ✓' : 'Применить авто-расписание'}
                  </button>
                </div>
              )}
            </div>

            {/* Accordion 2: Propose Story Promo to QALA Home (with Photo Upload) */}
            <div className="qala-card overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((prev) => (prev === 'stories' ? null : 'stories'))
                }
                className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <div>
                    <h3 className="text-[16px] font-bold text-[#141414]">Предложить акцию в верхние Сторис</h3>
                    <p className="text-[12px] text-[#6F6A63]">Прикрепите фото и текст акции — она попадёт в Сторис на Главной</p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={`text-[#6F6A63] transition-transform ${
                    openSettingsSection === 'stories' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'stories' && (
                <div className="px-4 sm:px-5 pb-5 pt-2 space-y-4 border-t border-[#ECE6DE]">
                  {storySent ? (
                    <div className="p-5 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-center space-y-2">
                      <Check size={28} className="text-[#16A34A] mx-auto" />
                      <p className="text-[15px] font-bold text-[#141414]">Заявка на Сторис отправлена в Супер-админку!</p>
                      <button
                        type="button"
                        onClick={() => setStorySent(false)}
                        className="text-[13px] font-semibold text-[#6F6A63] underline cursor-pointer"
                      >
                        Отправить ещё одну акцию
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!storyTitle.trim()) return;
                        await fetch('/api/v1/leads', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            leadType: 'story_promo',
                            name: `${storeDetail?.nameRu || selectedSlug}: ${storyTitle.trim()}`,
                            phone: 'partner-cabinet',
                            city: 'Абай',
                            extra: storyOffer.trim() || 'Акция в Сторис',
                            comment: storyImage.trim() || storeDetail?.image || '',
                          }),
                        });
                        addStaffLog(`Предложил акцию в Сторис: «${storyTitle.trim()}»`);
                        setStoryTitle('');
                        setStoryOffer('');
                        setStoryImage('');
                        setStorySent(true);
                      }}
                      className="space-y-3"
                    >
                      <input
                        required
                        type="text"
                        value={storyTitle}
                        onChange={(e) => setStoryTitle(e.target.value)}
                        placeholder="Заголовок (например: Сет дня −20%)"
                        className="qala-input"
                      />
                      <input
                        type="text"
                        value={storyOffer}
                        onChange={(e) => setStoryOffer(e.target.value)}
                        placeholder="Условия (например: При заказе от 4000 ₸)"
                        className="qala-input"
                      />
                      <label className="qala-btn-secondary w-full py-2.5 text-[14px] cursor-pointer">
                        <Camera size={16} strokeWidth={1.75} />
                        <span>{storyImage ? 'Фото прикреплено ✓ (нажмите, чтобы заменить)' : 'Прикрепить фото для Сторис'}</span>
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
                                setStoryImage(reader.result);
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {storyImage && (
                        <div className="flex items-center gap-3 p-2.5 rounded-[12px] bg-[#FAF8F5] border border-[#ECE6DE]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={storyImage} alt="Превью сторис" className="w-14 h-14 rounded-[12px] object-cover" />
                          <div className="flex-1 text-[13px] font-semibold text-[#141414]">Баннер прикреплён</div>
                          <button
                            type="button"
                            onClick={() => setStoryImage('')}
                            className="text-[12px] font-bold text-[#DC2626] cursor-pointer"
                          >
                            Убрать
                          </button>
                        </div>
                      )}
                      <button type="submit" className="qala-btn-primary w-full py-3 text-[14px]">
                        Отправить в Сторис на публикацию
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* Accordion 3: Staff Activity Log */}
            <div className="qala-card overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenSettingsSection((prev) => (prev === 'log' ? null : 'log'))
                }
                className="w-full p-4 sm:p-5 flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <History size={18} strokeWidth={1.75} className="text-[#141414]" />
                  <div>
                    <h3 className="text-[16px] font-bold text-[#141414]">
                      Журнал действий сотрудников ({staffLog.length})
                    </h3>
                    <p className="text-[12px] text-[#6F6A63]">История изменений цен, стоп-листа, пауз и заказов</p>
                  </div>
                </div>
                <ChevronDown
                  size={18}
                  className={`text-[#6F6A63] transition-transform ${
                    openSettingsSection === 'log' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openSettingsSection === 'log' && (
                <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#ECE6DE]">
                  {staffLog.length === 0 ? (
                    <p className="text-[13px] text-[#6F6A63] pt-2">
                      Пока нет записей. Все изменения цен, стоп-листа, пауз и статусов заказов будут фиксироваться здесь.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5DFD7]">
                      {staffLog.map((entry) => (
                        <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                                entry.actor === 'Владелец'
                                  ? 'bg-[#141414] text-[#FFFFFF]'
                                  : 'bg-[#F3EFEA] text-[#141414]'
                              }`}
                            >
                              {entry.actor}
                            </span>
                            <span className="text-[#141414] truncate">{entry.action}</span>
                          </div>
                          <span className="text-[12px] text-[#6F6A63] shrink-0">{entry.time}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: Temporary Pause Picker (30 / 60 min / Manual) */}
      {pauseModalOpen && storeDetail && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-extrabold text-[#141414]">Статус приёма заказов</h3>
              <button
                type="button"
                onClick={() => setPauseModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-[13px] text-[#6F6A63]">
              Если на кухне большая загрузка, поставьте временную паузу — точка откроется сама по таймеру.
            </p>
            <div className="space-y-2">
              {!storeDetail.isOpen && (
                <button
                  type="button"
                  onClick={() => applyStorePause(null, true)}
                  className="w-full py-3 rounded-[12px] bg-[#16A34A] text-[#FFFFFF] text-[14px] font-bold cursor-pointer"
                >
                  ● Открыть заведение сейчас
                </button>
              )}
              <button
                type="button"
                onClick={() => applyStorePause(30, false)}
                className="qala-btn-secondary w-full py-3 text-[14px]"
              >
                ⏸ Пауза на 30 минут (автооткрытие)
              </button>
              <button
                type="button"
                onClick={() => applyStorePause(60, false)}
                className="qala-btn-secondary w-full py-3 text-[14px]"
              >
                ⏸ Пауза на 60 минут (автооткрытие)
              </button>
              <button
                type="button"
                onClick={() => applyStorePause(null, false)}
                className="w-full py-3 rounded-[12px] bg-[#DC2626]/12 text-[#DC2626] text-[14px] font-bold cursor-pointer"
              >
                Закрыть до ручного включения
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Unlock Owner Mode PIN */}
      {ownerPinModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-[#141414]">Вход для владельца</h3>
              <button
                type="button"
                onClick={() => setOwnerPinModalOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FAF8F5] flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-[13px] text-[#6F6A63]">
              Введите PIN-код партнёра, чтобы открыть выручку, CRM и выплаты.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const entered = ownerPinInput.trim();
                if (customOwnerPin) {
                  if (entered === customOwnerPin) {
                    setStaffRole('owner');
                    setOwnerPinModalOpen(false);
                    addStaffLog('Разблокировал режим «Владелец»', 'owner');
                  } else {
                    setOwnerPinErr('Неверный пароль');
                  }
                  return;
                }
                try {
                  const res = await fetch('/api/v1/staff/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ role: 'partner', pin: entered }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (res.ok && data.token) {
                    sessionStorage.setItem('qala_staff_token_partner', String(data.token));
                    setStaffRole('owner');
                    setOwnerPinModalOpen(false);
                    addStaffLog('Разблокировал режим «Владелец»', 'owner');
                  } else {
                    setOwnerPinErr(data.error || 'Неверный пароль');
                  }
                } catch {
                  setOwnerPinErr('Ошибка проверки пароля');
                }
              }}
              className="space-y-3"
            >
              <input
                type="password"
                value={ownerPinInput}
                onChange={(e) => {
                  setOwnerPinInput(e.target.value);
                  setOwnerPinErr('');
                }}
                placeholder="Введите пароль владельца"
                className="qala-input"
              />
              {ownerPinErr && <p className="text-[12px] text-[#DC2626] font-semibold">{ownerPinErr}</p>}
              <button type="submit" className="qala-btn-primary w-full py-2.5 text-[14px]">
                Открыть доступ
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Quick Support Request for Order */}
      {supportOrder && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-extrabold text-[#141414]">
                Поддержка по заказу {supportOrder.orderNumber}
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
                <p className="text-[14px] font-bold text-[#141414]">Обращение отправлено в поддержку QALA!</p>
                <p className="text-[13px] text-[#6F6A63]">Диспетчер уже видит его в Супер-админке.</p>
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
                      phone: 'partner-cabinet',
                      city: 'Абай',
                      extra: supportReason,
                      comment: supportComment,
                    }),
                  });
                  addStaffLog(`Отправил обращение в поддержку по ${supportOrder.orderNumber}: ${supportReason}`);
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

      {/* Partner Offer Agreement Modal (1-Click Electronic Acceptance under KZ Law) */}
      {offerModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#141414]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden">
          <div className="bg-[#FFFFFF] w-full sm:max-w-2xl rounded-t-[28px] sm:rounded-[28px] border border-[#ECE6DE] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#ECE6DE] flex items-center justify-between gap-3 bg-[#FAF8F5]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#16A34A] shrink-0" />
                  <h3 className="text-[16px] font-extrabold text-[#141414] truncate">
                    Договор-оферта партнёра QALA
                  </h3>
                </div>
                <p className="text-[12px] text-[#6F6A63] mt-0.5">
                  Редакция {PARTNER_OFFER_VERSION} • Республика Казахстан
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/partner-offer"
                  target="_blank"
                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#ECE6DE] text-[12px] font-bold text-[#141414] inline-flex items-center gap-1"
                >
                  <Printer size={12} />
                  <span>PDF / Печать</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setOfferModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white border border-[#ECE6DE] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-[13px] leading-relaxed text-[#4A453F]">
              {legalOfferAcceptedAt ? (
                <div className="rounded-2xl bg-[#16A34A]/10 border border-[#16A34A]/30 px-4 py-3 flex items-center justify-between gap-2 text-[#15803D]">
                  <span className="font-bold">
                    ✓ Оферта подписана ({legalOfferVersion || PARTNER_OFFER_VERSION})
                  </span>
                  <span className="text-[12px]">
                    {new Date(legalOfferAcceptedAt).toLocaleString('ru-RU')}
                  </span>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/40 px-4 py-3 text-[#92400E] text-[12px] font-medium">
                  После нажатия «Принимаю условия оферты» договор фиксируется электронно с вашим ИИН/БИН (ст. 389, 396 ГК РК и Закон РК об ЭЦП).
                </div>
              )}

              {buildPartnerOfferSections({
                entityName: legalEntityName,
                iinBin: legalIinBin,
                ownerName: legalOwnerName,
                ownerPhone: legalOwnerPhone,
                legalAddress: legalAddress,
              }).map((sec) => (
                <div key={sec.title} className="border-t border-[#F0EAE2] pt-3 first:border-t-0 first:pt-0">
                  <h4 className="text-[13px] font-extrabold text-[#141414] mb-1.5">{sec.title}</h4>
                  <div className="space-y-1.5">
                    {sec.paragraphs.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 border-t border-[#ECE6DE] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-2">
              {(!legalIinBin.trim() || !legalOwnerName.trim()) && !legalOfferAcceptedAt ? (
                <button
                  type="button"
                  onClick={() => {
                    setOfferModalOpen(false);
                    setTab('settings');
                    setOpenSettingsSection('legal');
                  }}
                  className="qala-btn-secondary w-full py-2.5 text-[13px] font-bold"
                >
                  Сначала заполните ИИН/БИН и ФИО владельца →
                </button>
              ) : legalOfferAcceptedAt ? (
                <button
                  type="button"
                  onClick={() => setOfferModalOpen(false)}
                  className="qala-btn-primary w-full py-2.5 text-[14px]"
                >
                  Закрыть
                </button>
              ) : (
                <button
                  type="button"
                  disabled={offerAccepting}
                  onClick={acceptPartnerOffer}
                  className="qala-btn-primary w-full py-3 text-[14px] disabled:opacity-60"
                >
                  {offerAccepting ? 'Подписание...' : 'Принимаю условия оферты (подписать в 1 клик)'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Narrow 58/80mm Thermal Receipt Preview & Print */}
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

      {/* TAB: OWNER TELEGRAM BOT (opened from left sidebar) */}
      {tab === 'telegram' && staffRole === 'owner' && (
        <div className="qala-container max-w-3xl py-4 sm:py-6 space-y-4">
          <div className="qala-card p-5 space-y-4">
            <div className="flex items-center gap-3 border-b border-[#ECE6DE] pb-3.5">
              <span className="w-10 h-10 rounded-xl bg-[#141414] text-white flex items-center justify-center shrink-0">
                <Send size={17} />
              </span>
              <div>
                <h2 className="text-[17px] font-extrabold text-[#141414]">Telegram-бот владельца</h2>
                <p className="text-[13px] text-[#6F6A63]">
                  Выберите уведомления и отчёты, которые бот будет присылать вам автоматически
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  localStorage.setItem(
                    `qala_owner_tg_${selectedSlug}`,
                    JSON.stringify({
                      token: tgBotToken.trim(),
                      chatId: tgChatId.trim(),
                      notifyOrders: tgNotifyOrders,
                      notifyKaspiCheck: tgNotifyKaspiCheck,
                      notifyAlerts: tgNotifyAlerts,
                      notifyCourier: tgNotifyCourier,
                      notifyReviews: tgNotifyReviews,
                      notifySummary: tgNotifySummary,
                    })
                  );
                } catch {
                  // ignore
                }
                setTgSaved(true);
                addStaffLog('Сохранил настройки Telegram-бота владельца', 'owner');
                setTimeout(() => setTgSaved(false), 2500);
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">
                    Bot Token (от @BotFather)
                  </label>
                  <input
                    type="password"
                    value={tgBotToken}
                    onChange={(e) => setTgBotToken(e.target.value)}
                    placeholder="123456:ABC-DEF..."
                    className="qala-input text-[13px] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">
                    Ваш Chat ID (или ID группы)
                  </label>
                  <input
                    type="text"
                    value={tgChatId}
                    onChange={(e) => setTgChatId(e.target.value)}
                    placeholder="Например: 512345678"
                    className="qala-input text-[13px] font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-[13px] font-extrabold text-[#141414]">
                  Функции бота (отметьте нужные):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-start gap-2.5 p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tgNotifyOrders}
                      onChange={(e) => setTgNotifyOrders(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0"
                    />
                    <div>
                      <p className="font-bold">Новые заказы и суммы</p>
                      <p className="text-[11px] text-[#6F6A63]">Состав, сумма и способ оплаты сразу после оформления</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tgNotifyKaspiCheck}
                      onChange={(e) => setTgNotifyKaspiCheck(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0"
                    />
                    <div>
                      <p className="font-bold">Проверка оплаты Kaspi Pay</p>
                      <p className="text-[11px] text-[#6F6A63]">Сигнал о переводе по вашей ссылке Kaspi до старта готовки</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tgNotifyAlerts}
                      onChange={(e) => setTgNotifyAlerts(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0"
                    />
                    <div>
                      <p className="font-bold">Отмены и действия кассира</p>
                      <p className="text-[11px] text-[#6F6A63]">Стоп-лист, отмена заказа, открытие/пауза точки</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tgNotifyCourier}
                      onChange={(e) => setTgNotifyCourier(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0"
                    />
                    <div>
                      <p className="font-bold">Задержки и статусы курьера</p>
                      <p className="text-[11px] text-[#6F6A63]">Уведомление, если заказ не забрали вовремя</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tgNotifyReviews}
                      onChange={(e) => setTgNotifyReviews(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0"
                    />
                    <div>
                      <p className="font-bold">Новые анонимные отзывы</p>
                      <p className="text-[11px] text-[#6F6A63]">Оценки 1–5★ и комментарии гостей без телефонов</p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-[18px] bg-[#FAF8F5] border border-[#ECE6DE] text-[13px] text-[#141414] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tgNotifySummary}
                      onChange={(e) => setTgNotifySummary(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0"
                    />
                    <div>
                      <p className="font-bold">Итоги дня (Z-отчёт 22:00)</p>
                      <p className="text-[11px] text-[#6F6A63]">Выручка, количество заказов, средний чек и отмены</p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button type="submit" className="qala-btn-primary flex-1 py-3 text-[14px]">
                  {tgSaved ? 'Настройки бота сохранены ✓' : 'Сохранить настройки бота'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const tok = tgBotToken.trim();
                    const cid = tgChatId.trim();
                    if (!tok || !cid) {
                      setTgTestStatus('Укажите Token и Chat ID');
                      return;
                    }
                    setTgTestStatus('Отправка...');
                    try {
                      const res = await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          chat_id: cid,
                          text: `✅ Бот QALA подключён для «${storeDetail?.nameRu || selectedSlug}»!\nВыручка: ${formatTenge(grossSales)}`,
                        }),
                      });
                      if (res.ok) {
                        setTgTestStatus('Тест отправлен в Telegram ✓');
                      } else {
                        setTgTestStatus('Ошибка: проверьте Token или Chat ID');
                      }
                    } catch {
                      setTgTestStatus('Настройки сохранены (проверьте сеть)');
                    }
                  }}
                  className="qala-btn-secondary flex-1 py-3 text-[14px] font-bold"
                >
                  Отправить тест в Telegram
                </button>
              </div>
              {tgTestStatus && (
                <p className="text-[13px] font-semibold text-center text-[#141414]">{tgTestStatus}</p>
              )}
            </form>

            <div className="rounded-2xl bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-1.5 text-[12px] text-[#6F6A63]">
              <p className="font-bold text-[#141414]">Как подключить за 1 минуту:</p>
              <p>1. Откройте @BotFather в Telegram и создайте бота (/newbot).</p>
              <p>2. Скопируйте выданный Token и вставьте в поле выше.</p>
              <p>3. Узнайте свой Chat ID через @userinfobot и нажмите «Старт» в своём боте.</p>
            </div>
          </div>
        </div>
      )}

      </div>

      {/* Mobile Bottom Tab Bar (matches QALA Partner mockup; Cashier sees only Заказы + Стоп-лист) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#ECE6DE] px-2 pb-[env(safe-area-inset-bottom)] print:hidden">
        {staffRole === 'owner' ? (
          <div className="grid grid-cols-5 h-15">
            <button
              type="button"
              onClick={() => {
                setTab('orders');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                tab === 'orders' ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <Home size={19} strokeWidth={tab === 'orders' ? 2.2 : 1.7} />
              <span>Главная</span>
            </button>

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
              onClick={() => setTab('menu')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                tab === 'menu' ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <UtensilsCrossed size={19} strokeWidth={tab === 'menu' ? 2.2 : 1.7} />
              <span>Меню</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('payouts')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                tab === 'payouts' ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <Wallet size={19} strokeWidth={tab === 'payouts' ? 2.2 : 1.7} />
              <span>Финансы</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                tab === 'settings' ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <User size={19} strokeWidth={tab === 'settings' ? 2.2 : 1.7} />
              <span>Профиль</span>
            </button>
          </div>
        ) : (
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
              onClick={() => setTab('menu')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                tab === 'menu' ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <UtensilsCrossed size={19} strokeWidth={tab === 'menu' ? 2.2 : 1.7} />
              <span>Стоп-лист</span>
            </button>
          </div>
        )}
      </nav>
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
