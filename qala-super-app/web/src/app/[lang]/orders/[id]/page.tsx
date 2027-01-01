'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Headphones,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  RotateCcw,
  Star,
  Timer,
  XCircle,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { userFetch } from '@/lib/authHeaders';
import { AnimatedOverlay } from '@/components/AnimatedOverlay';
import { QalaRealMap, type MapMarker } from '@/components/QalaRealMap';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Order, Store } from '@/lib/types';

export default function OrderTrackingPage() {
  const params = useParams<{ lang: string; id: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const orderId = String(params?.id || '');
  const t = getDict(lang);
  const { refreshActiveOrders, refreshUser, pushPermission, requestPushPermission, showToast } = useQala();

  const [order, setOrder] = useState<Order | null>(null);
  const [storeInfo, setStoreInfo] = useState<(Pick<Store, 'image' | 'addressRu' | 'addressKz'> & { kaspiPayUrl?: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [itemsExpanded, setItemsExpanded] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Post-order 5-star rating modal / bottom sheet (Section 5.7)
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [ratingStore, setRatingStore] = useState(5);
  const [ratingCourier, setRatingCourier] = useState(5);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitting, setRatingSubmitting] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const res = await userFetch(`/api/v1/orders/${encodeURIComponent(orderId)}`);
      if (res.ok) {
        const data: Order = await res.json();
        setOrder(data);
        if (data.status === 'delivered' && data.ratingStore === null) {
          setRatingModalOpen(true);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    queueMicrotask(() => void loadOrder());
  }, [loadOrder]);

  useEffect(() => {
    const slug = order?.storeSlug;
    if (!slug) return;
    let active = true;
    fetch(`/api/v1/stores/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Store | null) => {
        if (active && data) {
          setStoreInfo({
            image: data.image,
            addressRu: data.addressRu,
            addressKz: data.addressKz,
            kaspiPayUrl: String(data.legalInfo?.kaspiPayUrl || '').trim(),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [order?.storeSlug]);

  // Live WebSocket + 2.5s polling for instant courier telemetry & status updates
  useEffect(() => {
    const interval = setInterval(() => {
      void loadOrder();
      void refreshActiveOrders();
    }, 2500);
    return () => clearInterval(interval);
  }, [loadOrder, refreshActiveOrders]);

  const handleOneClickCancel = async () => {
    setCancelling(true);
    try {
      const res = await userFetch(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
      });
      if (res.ok) {
        const updated: Order = await res.json();
        setOrder(updated);
        setCancelConfirmOpen(false);
        await refreshActiveOrders();
        await refreshUser(updated.userPhone);
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitRating = async () => {
    setRatingSubmitting(true);
    try {
      const res = await userFetch(`/api/v1/orders/${encodeURIComponent(orderId)}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ratingStore,
          ratingCourier,
          reasons: selectedReasons,
          comment: ratingComment,
        }),
      });
      if (res.ok) {
        setOrder(await res.json());
        setRatingModalOpen(false);
      }
    } finally {
      setRatingSubmitting(false);
    }
  };

  if (loading || !order) {
    return (
      <div className="qala-container pt-[max(12px,env(safe-area-inset-top))] pb-8 md:py-8 max-w-2xl space-y-5">
        <div className="h-[280px] qala-skeleton" />
        <div className="h-[180px] qala-skeleton" />
      </div>
    );
  }

  const steps = [
    { key: 'created', label: t.orderStatusCreated },
    { key: 'cooking', label: t.orderStatusCooking },
    { key: 'on_the_way', label: t.orderStatusOnWay },
    { key: 'delivered', label: t.orderStatusDelivered },
  ];

  const statusOrderMap: Record<string, number> = {
    created: 0,
    cooking: 1,
    on_the_way: 2,
    at_door: 2,
    delivered: 3,
    cancelled: -1,
  };
  const currentStepIdx = statusOrderMap[order.status] ?? 0;

  const courierActive = ['on_the_way', 'at_door'].includes(order.status);
  const courierLat = order.courierLat ?? order.storeLat;
  const courierLng = order.courierLng ?? order.storeLng;

  const storeAddress = storeInfo ? pickText(lang, storeInfo.addressRu, storeInfo.addressKz) : undefined;

  const mapMarkers: MapMarker[] = [
    {
      id: 'store',
      lat: order.storeLat,
      lng: order.storeLng,
      kind: 'store',
      label: pickText(lang, order.storeNameRu, order.storeNameKz),
      sublabel: storeAddress,
      image: storeInfo?.image,
    },
    {
      id: 'client',
      lat: order.clientLat,
      lng: order.clientLng,
      kind: 'client',
      label: order.address.street,
    },
    ...(courierActive
      ? [
          {
            id: 'courier',
            lat: courierLat,
            lng: courierLng,
            kind: 'courier' as const,
            label: `${lang === 'kz' ? 'Курьер' : 'Курьер'} • ${order.etaMinutes} ${t.deliveryMin}`,
          },
        ]
      : []),
  ];

  const routePoints: [number, number][] = courierActive
    ? [
        [order.storeLat, order.storeLng],
        [courierLat, courierLng],
        [order.clientLat, order.clientLng],
      ]
    : [
        [order.storeLat, order.storeLng],
        [order.clientLat, order.clientLng],
      ];

  const distanceLabel = (() => {
    const R = 6371;
    const dLat = ((order.clientLat - order.storeLat) * Math.PI) / 180;
    const dLng = ((order.clientLng - order.storeLng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((order.storeLat * Math.PI) / 180) *
        Math.cos((order.clientLat * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const km = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (km < 1) return `~${Math.max(150, Math.round(km * 1000))} м`;
    return `~${km.toFixed(1)} ${lang === 'kz' ? 'км' : 'км'}`;
  })();

  const arrivalTimeLabel = (() => {
    try {
      const base = new Date(order.createdAt).getTime();
      if (Number.isNaN(base)) return '';
      const etaMs = (order.etaMinutes || 25) * 60000;
      const d = new Date(base + etaMs);
      return d.toLocaleTimeString(lang === 'kz' ? 'kk-KZ' : 'ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  })();

  const totalItemsCount = order.items.reduce((s, it) => s + it.quantity, 0);
  const itemsWord =
    lang === 'kz'
      ? 'тауар'
      : totalItemsCount === 1
      ? 'блюдо'
      : totalItemsCount >= 2 && totalItemsCount <= 4
      ? 'блюда'
      : 'блюд';

  const fulfillmentLabel =
    order.fulfillmentType === 'pickup'
      ? lang === 'kz'
        ? 'Өзім алып кетемін'
        : 'Самовывоз'
      : lang === 'kz'
      ? 'Курьермен'
      : 'Курьером';

  const reasonChips = [
    'Быстрая доставка',
    'Горячая и свежая еда',
    'Вежливый курьер',
    'Аккуратная упаковка',
    'Точно по комментарию',
  ];

  const statusSubtitle =
    order.status === 'cancelled'
      ? lang === 'kz'
        ? 'Тапсырыс тоқтатылды'
        : 'Заказ был отменён'
      : order.status === 'delivered'
      ? lang === 'kz'
        ? 'Асыңыз дәмді болсын!'
        : 'Приятного аппетита!'
      : order.status === 'at_door'
      ? lang === 'kz'
        ? 'Курьер есік алдында күтіп тұр'
        : 'Курьер уже ждёт вас у двери'
      : order.status === 'on_the_way'
      ? lang === 'kz'
        ? 'Курьер тапсырысыңызды жеткізіп келеді'
        : 'Курьер уже везёт ваш заказ'
      : order.status === 'cooking'
      ? lang === 'kz'
        ? 'Тапсырысыңыз ас үйде дайындалуда'
        : 'Ваш заказ готовится на кухне'
      : lang === 'kz'
      ? 'Мекеме тапсырысты қабылдады'
      : 'Заведение приняло заказ';

  const heroTitle =
    order.status === 'cancelled'
      ? t.orderStatusCancelled
      : order.status === 'delivered'
      ? t.orderStatusDelivered
      : order.status === 'at_door'
      ? `${t.orderStatusAtDoor}!`
      : arrivalTimeLabel
      ? order.fulfillmentType === 'pickup'
        ? lang === 'kz'
          ? `${arrivalTimeLabel} дейін дайын`
          : `Готов к ${arrivalTimeLabel}`
        : lang === 'kz'
        ? `${arrivalTimeLabel} шамасында`
        : `Приедет к ${arrivalTimeLabel}`
      : `${steps[currentStepIdx]?.label} · ~${order.etaMinutes} ${t.deliveryMin}`;

  return (
    <div className="min-h-dvh bg-[#FAF8F5] md:py-6">
      <div className="w-full md:max-w-2xl md:mx-auto">
        {/* Top Full-Bleed Map Hero (edge-to-edge on mobile, rounded on desktop) */}
        <div className="relative w-full">
          <QalaRealMap
            mode="tracking"
            fullBleed
            compactControls
            controlsBottomClass="bottom-10"
            centerLat={(order.storeLat + order.clientLat) / 2}
            centerLng={(order.storeLng + order.clientLng) / 2}
            zoom={15}
            heightClass="h-[46dvh] min-h-[300px] max-h-[410px] md:h-[340px]"
            markers={mapMarkers}
            routePoints={routePoints}
            routeBadge={order.fulfillmentType === 'pickup' ? undefined : distanceLabel}
          />

          {/* Subtle top gradient for status bar / floating pill readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#FAF8F5]/80 via-[#FAF8F5]/25 to-transparent z-20"
          />

          {/* Floating Top Bar over Map */}
          <div className="absolute inset-x-0 top-0 z-30 px-4 pt-[max(12px,env(safe-area-inset-top))] flex items-center gap-2.5 pointer-events-none">
            <button
              type="button"
              onClick={() => router.push(`/${lang}/orders`)}
              aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
              className="pointer-events-auto qala-icon-btn !bg-[#FFFFFF]/95 backdrop-blur-md !border-white/60 shadow-[0_4px_16px_rgba(20,20,20,0.12)] shrink-0"
            >
              <ArrowLeft size={18} strokeWidth={1.9} />
            </button>

            <div className="pointer-events-auto min-w-0 max-w-[calc(100%-56px)] px-3.5 h-10 rounded-full bg-[#FFFFFF]/92 backdrop-blur-md border border-white/60 shadow-[0_4px_16px_rgba(20,20,20,0.10)] flex items-center gap-1.5">
              <span className="text-[12.5px] font-bold text-[#141414] shrink-0 qala-nums">
                {order.orderNumber}
              </span>
              <span className="text-[#9C968E] shrink-0">•</span>
              <span className="text-[13px] font-medium text-[#6F6A63] truncate">
                {pickText(lang, order.storeNameRu, order.storeNameKz)}
              </span>
            </div>
          </div>
        </div>

        {/* Overlapping Cream Sheet Panel (Wolt / Yandex Eats style) */}
        <div className="relative z-20 -mt-7 rounded-t-[28px] bg-[#FAF8F5] px-4 pt-3 pb-[max(32px,env(safe-area-inset-bottom))] md:px-0 md:pt-5 space-y-3.5 shadow-[0_-12px_32px_-16px_rgba(20,20,20,0.12)] md:shadow-none">
          {/* Subtle Sheet Grab Handle */}
          <div className="w-10 h-1 rounded-full bg-[#DFD8CE] mx-auto md:hidden" />

          {/* 1. UNIFIED MAIN STATUS + ETA + STEPPER CARD */}
          <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[24px] p-4 sm:p-5 shadow-[var(--shadow-soft)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-[23px] sm:text-[26px] font-extrabold text-[#141414] tracking-[-0.025em] leading-tight">
                  {heroTitle}
                </h1>
                <p className="text-[13.5px] text-[#6F6A63] mt-1 font-medium">
                  {statusSubtitle}
                </p>
              </div>

              {order.status !== 'cancelled' && order.status !== 'delivered' && (
                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12.5px] font-bold shrink-0 qala-nums shadow-2xs">
                  <Timer size={13.5} strokeWidth={2.2} />
                  <span>~{order.etaMinutes} {t.deliveryMin}</span>
                </span>
              )}
            </div>

            {/* Integrated 4-Step Progress Stepper */}
            {order.status !== 'cancelled' && (
              <div className="pt-1">
                <div className="grid grid-cols-4 relative">
                  <div className="absolute top-[11px] left-[12.5%] right-[12.5%] h-[2.5px] bg-[#EFEAE3] rounded-full z-0 overflow-hidden">
                    <div
                      className="w-full h-full bg-[#EAB308] origin-left transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
                      style={{
                        transform: `scaleX(${Math.min(1, Math.max(0, currentStepIdx / 3))})`,
                      }}
                    />
                  </div>

                  {steps.map((st, idx) => {
                    const done = idx < currentStepIdx;
                    const active = idx === currentStepIdx;
                    return (
                      <div key={st.key} className="relative z-10 flex flex-col items-center text-center gap-1.5">
                        <div
                          className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-[background-color,color,box-shadow] duration-[300ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
                            active
                              ? 'bg-[#EAB308] text-[#FFFFFF] ring-4 ring-[#FEF9C3] shadow-xs'
                              : done
                              ? 'bg-[#141414] text-[#FFFFFF] shadow-xs'
                              : 'bg-[#FFFFFF] border-2 border-[#DFD8CE]'
                          }`}
                        >
                          {(done || active) && <Check size={12} strokeWidth={2.8} />}
                        </div>
                        <span
                          className={`text-[11.5px] font-semibold leading-tight ${
                            done || active ? 'text-[#141414]' : 'text-[#9C968E]'
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compact Payment + Address Footer Strip (no duplicate price) */}
            <div className="pt-3 border-t border-[#F3EFEA] flex items-center justify-between gap-3 text-[12.5px]">
              {order.paymentStatus === 'refunded' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#141414] shrink-0">
                  <RotateCcw size={13.5} strokeWidth={1.9} />
                  <span>{lang === 'kz' ? 'Автоқайтарым' : 'Автовозврат'}</span>
                </span>
              ) : order.paymentStatus === 'awaiting_verification' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] shrink-0">
                  <Timer size={13.5} strokeWidth={2} />
                  <span>{lang === 'kz' ? 'Төлем күтілуде' : 'Ожидает Kaspi'}</span>
                </span>
              ) : order.paymentStatus === 'pay_on_delivery' ? (
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  <span className="font-semibold text-[#141414]">
                    {order.paymentMethod === 'kaspi'
                      ? lang === 'kz'
                        ? 'Алған кезде Kaspi QR'
                        : 'Kaspi QR при получении'
                      : order.paymentMethod === 'card'
                      ? lang === 'kz'
                        ? 'Алған кезде картамен'
                        : 'Картой при получении'
                      : lang === 'kz'
                      ? 'Алған кезде қолма-қол'
                      : 'Наличные при получении'}
                  </span>
                  <span className="text-[#CFC7BC]">·</span>
                  <span className="text-[#6F6A63] font-medium">{fulfillmentLabel}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  <Check size={14} strokeWidth={2.5} className="text-[#16A34A]" />
                  <span className="font-semibold text-[#16A34A]">
                    {lang === 'kz' ? 'Төленді' : 'Оплачено'}
                  </span>
                  <span className="text-[#CFC7BC]">·</span>
                  <span className="text-[#6F6A63] font-medium">{fulfillmentLabel}</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-[#6F6A63] font-medium min-w-0">
                <MapPin size={13} strokeWidth={1.85} className="text-[#8C867E] shrink-0" />
                <span className="truncate">
                  {order.fulfillmentType === 'pickup'
                    ? storeAddress || pickText(lang, order.storeNameRu, order.storeNameKz)
                    : order.address.street}
                </span>
              </span>
            </div>
          </div>

          {/* Direct Kaspi Pay / Remote Bill Card while awaiting payment verification */}
          {order.paymentStatus === 'awaiting_verification' && order.status !== 'cancelled' && (
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[22px] p-4 space-y-3 shadow-2xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-bold text-[#92400E]">
                    {order.paymentMethod === 'kaspi_remote'
                      ? lang === 'kz'
                        ? 'Kaspi.kz шотын күтудеміз'
                        : 'Ожидаем счёт в Kaspi.kz'
                      : lang === 'kz'
                      ? 'Kaspi арқылы төлем'
                      : 'Оплатите заказ в Kaspi.kz'}
                  </p>
                  <p className="text-[13px] text-[#B45309] mt-0.5">
                    {order.paymentMethod === 'kaspi_remote'
                      ? lang === 'kz'
                        ? `Кассир нөміріңізді және ${formatTenge(order.total)} сомасын алды. Сізге Kaspi.kz-ке хабарлама келеді — 1 басумен төлеңіз.`
                        : `Кассир уже видит ваш номер и сумму ${formatTenge(order.total)}. Сейчас в Kaspi.kz придёт счёт на оплату — подтвердите его в 1 клик.`
                      : lang === 'kz'
                      ? `Ашылған бетте дәл соманы енгізіңіз: ${formatTenge(order.total)}. Төлем түскен соң мейрамхана тапсырысты бастайды.`
                      : `Если Kaspi попросит ввести сумму вручную — укажите ровно ${formatTenge(order.total)}. После перевода кассир сразу запустит заказ.`}
                  </p>
                </div>
                {order.paymentMethod !== 'kaspi_remote' && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        void navigator.clipboard.writeText(String(order.total));
                        setCopiedAmount(true);
                        setTimeout(() => setCopiedAmount(false), 1800);
                      } catch {
                        // ignore
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-[12px] bg-[#FFFFFF] border border-[#FDE68A] text-[#92400E] text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-[#FEF3C7]"
                  >
                    {copiedAmount ? <Check size={13} strokeWidth={2.4} /> : <Copy size={13} strokeWidth={1.8} />}
                    <span>{copiedAmount ? (lang === 'kz' ? 'Көшірілді' : 'Скопировано') : String(order.total)}</span>
                  </button>
                )}
              </div>
              {storeInfo?.kaspiPayUrl && order.paymentMethod !== 'kaspi_remote' && (
                <a
                  href={storeInfo.kaspiPayUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-[14px] bg-[#F14635] hover:bg-[#DC3828] text-[#FFFFFF] text-[14px] font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <span>
                    {lang === 'kz'
                      ? `Kaspi.kz ашу • ${formatTenge(order.total)}`
                      : `Открыть Kaspi.kz для оплаты • ${formatTenge(order.total)}`}
                  </span>
                  <ExternalLink size={15} strokeWidth={2} />
                </a>
              )}
            </div>
          )}

          {/* Contextual Card: Delivered Rating OR Active Courier */}
          {order.status === 'delivered' ? (
            <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3 shadow-[var(--shadow-soft)]">
              <div>
                <p className="text-[15px] font-bold text-[#16A34A]">
                  {lang === 'kz' ? 'Тапсырыс сәтті жеткізілді' : 'Заказ успешно доставлен'}
                </p>
                <p className="text-[13px] text-[#6F6A63] mt-0.5">
                  {order.ratingStore
                    ? `Ваша оценка: Заведение ${order.ratingStore}★ • Курьер ${order.ratingCourier}★`
                    : 'Оцените качество блюд и скорость курьера QALA'}
                </p>
              </div>
              {order.ratingStore === null && (
                <button
                  type="button"
                  id="open-rating-modal-btn"
                  onClick={() => setRatingModalOpen(true)}
                  className="qala-btn-primary px-4 py-2 text-[13px]"
                >
                  <Star size={14} className="fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{t.rateOrderTitle}</span>
                </button>
              )}
            </div>
          ) : order.courierName && order.status !== 'cancelled' ? (
            <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#141414] text-[#FFFFFF] font-bold flex items-center justify-center text-[15px]">
                  {order.courierName.slice(0, 1)}
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#141414]">{order.courierName}</p>
                  <p className="text-[12px] text-[#6F6A63]">{order.courierTransport}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${order.courierPhone}`}
                  className="qala-btn-secondary px-3 py-2 text-[13px]"
                >
                  <Phone size={14} strokeWidth={1.7} />
                  <span>{lang === 'kz' ? 'Қоңырау' : 'Позвонить'}</span>
                </a>
                <a
                  href="https://wa.me/77078123456"
                  target="_blank"
                  rel="noreferrer"
                  className="qala-btn-primary px-3 py-2 text-[13px]"
                >
                  <MessageCircle size={14} strokeWidth={1.7} />
                  <span>{lang === 'kz' ? 'Чат' : 'Чат'}</span>
                </a>
              </div>
            </div>
          ) : null}

          {/* 1-Tap Background Push Opt-In while order is active */}
          {pushPermission === 'default' &&
            order.status !== 'delivered' &&
            order.status !== 'cancelled' && (
              <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 flex items-center justify-between gap-3 shadow-[var(--shadow-soft)]">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                    <Bell size={17} strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#141414] leading-tight">
                      {lang === 'kz' ? 'Курьер туралы Push қосу' : 'Уведомления о курьере'}
                    </p>
                    <p className="text-[12px] text-[#6F6A63] mt-0.5 truncate">
                      {lang === 'kz'
                        ? 'Экран өшірулі болса да хабарлаймыз'
                        : 'Сообщим о статусе даже на экране блокировки'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const perm = await requestPushPermission();
                    if (perm === 'granted') {
                      showToast(
                        lang === 'kz' ? 'Push-хабарландырулар қосылды!' : 'Push-уведомления включены!'
                      );
                    }
                  }}
                  className="px-4 h-9 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] text-[#FFFFFF] text-[12.5px] font-semibold shrink-0 cursor-pointer qala-press"
                >
                  {lang === 'kz' ? 'Қосу' : 'Включить'}
                </button>
              </div>
            )}

          {/* 2. Collapsible Order Composition Accordion */}
          <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] overflow-hidden shadow-[var(--shadow-soft)]">
            <button
              type="button"
              onClick={() => setItemsExpanded((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F5]/60 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[#141414] min-w-0 truncate">
                <Receipt size={17} strokeWidth={1.8} className="text-[#141414] shrink-0" />
                <span className="truncate qala-nums">
                  {lang === 'kz' ? 'Тапсырыс құрамы' : 'Состав заказа'} · {totalItemsCount} {itemsWord} ·{' '}
                  {formatTenge(order.total)}
                </span>
              </span>
              <ChevronDown
                size={18}
                strokeWidth={1.8}
                className={`text-[#6F6A63] shrink-0 transition-transform duration-200 ${
                  itemsExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {itemsExpanded && (
              <div className="px-4 pb-4 pt-1 border-t border-[#F3EFEA] space-y-2.5 qala-page-enter">
                <div className="divide-y divide-[#F3EFEA]">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-[14px]">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={it.image}
                          alt={pickText(lang, it.nameRu, it.nameKz)}
                          loading="lazy"
                          decoding="async"
                          className="w-10 h-10 rounded-[12px] object-cover bg-[#F3EFEA] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-[#141414] truncate">
                            {it.quantity} × {pickText(lang, it.nameRu, it.nameKz)}
                          </p>
                          {it.selectedModifiers && it.selectedModifiers.length > 0 && (
                            <p className="text-[12px] text-[#6F6A63] truncate">
                              {it.selectedModifiers.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="font-semibold text-[#141414] shrink-0 qala-nums">
                        {formatTenge(it.price * it.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#ECE6DE] flex items-center justify-between text-[13px] text-[#6F6A63]">
                  <span>{lang === 'kz' ? 'Мекенжай' : 'Адрес'}</span>
                  <span className="font-medium text-[#141414]">{order.address.street}</span>
                </div>
                <div className="flex items-center justify-between text-[15px] font-bold text-[#141414] qala-nums">
                  <span>{t.totalToPay}</span>
                  <span>{formatTenge(order.total)}</span>
                </div>
              </div>
            )}
          </div>

          {/* 3. Calm Secondary Cancel Row (only while status === created, below order details) */}
          {order.status === 'created' && (
            <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[20px] px-4 py-3.5 shadow-[var(--shadow-soft)]">
              {!cancelConfirmOpen ? (
                <button
                  type="button"
                  id="cancel-order-trigger-btn"
                  onClick={() => setCancelConfirmOpen(true)}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer group"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#6F6A63] group-hover:text-[#141414] transition-colors">
                      {lang === 'kz' ? 'Тапсырыстан бас тарту' : 'Отменить заказ'}
                    </p>
                    <p className="text-[12px] text-[#8C867E] mt-0.5">
                      {order.paymentStatus === 'paid'
                        ? lang === 'kz'
                          ? 'Дайындау басталғанша автоқайтарыммен'
                          : 'Автовозврат до начала готовки'
                        : lang === 'kz'
                        ? 'Дайындау басталғанша тегін бас тарту'
                        : 'Бесплатная отмена до начала готовки'}
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] flex items-center justify-center text-[#8C867E] group-hover:text-[#DC2626] group-hover:border-[#DC2626]/30 transition-colors shrink-0">
                    <XCircle size={16} strokeWidth={1.8} />
                  </span>
                </button>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-[13.5px] font-semibold text-[#141414]">
                    {order.paymentStatus === 'paid'
                      ? lang === 'kz'
                        ? 'Тапсырыстан бас тартып, төлемді қайтарасыз ба?'
                        : 'Отменить заказ и вернуть оплату?'
                      : lang === 'kz'
                      ? 'Тапсырыстан бас тартқыңыз келе ме?'
                      : 'Отменить заказ?'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      id="confirm-cancel-order-btn"
                      disabled={cancelling}
                      onClick={handleOneClickCancel}
                      className="flex-1 h-10 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-[#FFFFFF] text-[13px] font-semibold cursor-pointer qala-press"
                    >
                      {lang === 'kz' ? 'Иә, бас тарту' : 'Да, отменить'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelConfirmOpen(false)}
                      className="flex-1 h-10 rounded-full bg-[#F3EFEA] hover:bg-[#EAE4DC] text-[#141414] text-[13px] font-semibold cursor-pointer qala-press"
                    >
                      {lang === 'kz' ? 'Жоқ, қалдыру' : 'Нет, оставить'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. Subtle Support Footer Link (plenty of bottom space, zero overlap) */}
          <div className="pt-2 pb-2 text-center">
            <a
              href="https://wa.me/77015550142"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium text-[#6F6A63] hover:text-[#141414] hover:bg-[#FFFFFF]/80 transition-colors"
            >
              <Headphones size={14} strokeWidth={1.75} />
              <span>
                {lang === 'kz'
                  ? 'Тапсырыс бойынша көмек · Қолдау қызметі'
                  : 'Нужна помощь с заказом? · Служба заботы QALA'}
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* Post-Order 5-Star Rating Modal / Bottom Sheet (Section 5.7) */}
      <AnimatedOverlay
        open={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        variant="modal"
      >
        {(visible) => (
          <div
            className={`bg-[#FAF8F5] w-full md:max-w-[480px] rounded-t-[28px] md:rounded-[22px] border border-[#ECE6DE] shadow-2xl p-6 pb-[max(24px,env(safe-area-inset-bottom))] space-y-5 will-change-transform transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              visible
                ? 'translate-y-0 md:scale-100 opacity-100'
                : 'translate-y-12 md:translate-y-3 md:scale-[0.95] opacity-0'
            }`}
          >
            <h2 className="text-[20px] font-bold text-[#141414]">{t.rateOrderTitle}</h2>

            {/* Store 5-star rating */}
            <div className="space-y-2">
              <p className="text-[14px] font-semibold text-[#141414]">
                {t.rateStoreLabel}: {pickText(lang, order.storeNameRu, order.storeNameKz)}
              </p>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingStore(star)}
                    className="p-1 cursor-pointer transition-transform active:scale-90"
                  >
                    <Star
                      size={30}
                      strokeWidth={1.5}
                      className={
                        star <= ratingStore
                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                          : 'text-[#D7D0C6]'
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Courier 5-star rating */}
            <div className="space-y-2">
              <p className="text-[14px] font-semibold text-[#141414]">
                {t.rateCourierLabel} {order.courierName ? `(${order.courierName})` : ''}
              </p>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatingCourier(star)}
                    className="p-1 cursor-pointer transition-transform active:scale-90"
                  >
                    <Star
                      size={30}
                      strokeWidth={1.5}
                      className={
                        star <= ratingCourier
                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                          : 'text-[#D7D0C6]'
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Reason Chips */}
            <div className="flex flex-wrap gap-2">
              {reasonChips.map((rc) => {
                const active = selectedReasons.includes(rc);
                return (
                  <button
                    key={rc}
                    type="button"
                    onClick={() =>
                      setSelectedReasons((prev) =>
                        prev.includes(rc) ? prev.filter((x) => x !== rc) : [...prev, rc]
                      )
                    }
                    className={`qala-chip px-3 py-1.5 text-[13px] ${
                      active ? 'qala-chip-active' : ''
                    }`}
                  >
                    {active && <Check size={12} strokeWidth={2.5} />}
                    <span>{rc}</span>
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder="Комментарий к заказу..."
              className="qala-input resize-none"
            />

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRatingModalOpen(false)}
                className="qala-btn-secondary px-4 py-3 text-[14px]"
              >
                Позже
              </button>
              <button
                type="button"
                id="submit-order-rating-btn"
                disabled={ratingSubmitting}
                onClick={handleSubmitRating}
                className="qala-btn-primary qala-press flex-1 py-3 text-[15px]"
              >
                {t.submitRating}
              </button>
            </div>
          </div>
        )}
      </AnimatedOverlay>
    </div>
  );
}
