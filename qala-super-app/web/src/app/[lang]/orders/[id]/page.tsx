'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Headphones,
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
  const { refreshActiveOrders, refreshUser } = useQala();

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

  return (
    <div className="qala-container pt-[max(12px,env(safe-area-inset-top))] pb-[calc(110px+env(safe-area-inset-bottom))] md:py-8 max-w-2xl space-y-4 qala-animate-in">
      {/* Compact Top Navigation Bar */}
      <div className="flex items-center gap-3 h-11">
        <button
          type="button"
          onClick={() => router.push(`/${lang}/orders`)}
          aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
          className="qala-icon-btn shrink-0"
        >
          <ArrowLeft size={18} strokeWidth={1.9} />
        </button>
        <span className="text-[14px] font-semibold text-[#6F6A63] truncate">
          {lang === 'kz' ? 'Тапсырыс' : 'Заказ'} {order.orderNumber} •{' '}
          {pickText(lang, order.storeNameRu, order.storeNameKz)}
        </span>
      </div>

      {/* Main Status + Arrival Time + Payment Pill */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[24px] md:text-[28px] font-extrabold text-[#141414] tracking-tight leading-tight">
            {order.status === 'cancelled'
              ? t.orderStatusCancelled
              : order.status === 'delivered'
              ? t.orderStatusDelivered
              : order.status === 'at_door'
              ? `${t.orderStatusAtDoor}!`
              : `${steps[currentStepIdx]?.label} • ~${order.etaMinutes} ${t.deliveryMin}`}
          </h1>

          {order.status !== 'cancelled' && order.status !== 'delivered' && arrivalTimeLabel && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12.5px] font-bold shrink-0">
              <Timer size={14} strokeWidth={2.2} />
              <span>
                {order.fulfillmentType === 'pickup'
                  ? lang === 'kz'
                    ? `${arrivalTimeLabel} дейін дайын`
                    : `Готов к ${arrivalTimeLabel}`
                  : lang === 'kz'
                  ? `${arrivalTimeLabel} шамасында`
                  : `Приедет к ${arrivalTimeLabel}`}
              </span>
            </span>
          )}
        </div>

        <div>
          {order.paymentStatus === 'refunded' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[#141414] text-[13px] font-semibold shadow-2xs">
              <RotateCcw size={13} strokeWidth={1.85} />
              <span>
                {lang === 'kz' ? 'Автоқайтарым' : 'Автовозврат'} {formatTenge(order.total)}
              </span>
            </span>
          ) : order.paymentStatus === 'awaiting_verification' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[13px] font-semibold shadow-2xs">
              <Timer size={13} strokeWidth={2} />
              <span>
                {lang === 'kz' ? 'Төлем күтілуде' : 'Ожидает оплаты в Kaspi'}
              </span>
              <span className="text-[#D97706]">•</span>
              <span>{formatTenge(order.total)}</span>
              <span className="text-[#D97706]">•</span>
              <span className="font-medium">{fulfillmentLabel}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[#141414] text-[13px] font-semibold text-[#141414] shadow-2xs">
              <Check size={13} strokeWidth={2.4} className="text-[#16A34A]" />
              <span className="text-[#16A34A]">
                {order.paymentMethod === 'cash'
                  ? lang === 'kz'
                    ? 'Қолма-қол'
                    : 'При получении'
                  : lang === 'kz'
                  ? 'Төленді'
                  : 'Оплачено'}
              </span>
              <span className="text-[#9C968E]">•</span>
              <span>{formatTenge(order.total)}</span>
              <span className="text-[#9C968E]">•</span>
              <span className="text-[#6F6A63] font-medium">{fulfillmentLabel}</span>
            </span>
          )}
        </div>
      </div>

      {/* Direct Kaspi Pay Card while awaiting payment verification */}
      {order.paymentStatus === 'awaiting_verification' && order.status !== 'cancelled' && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[22px] p-4 space-y-3 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[15px] font-bold text-[#92400E]">
                {lang === 'kz' ? 'Kaspi арқылы төлем' : 'Оплатите заказ в Kaspi.kz'}
              </p>
              <p className="text-[13px] text-[#B45309] mt-0.5">
                {lang === 'kz'
                  ? `Ашылған бетте дәл соманы енгізіңіз: ${formatTenge(order.total)}. Төлем түскен соң мейрамхана тапсырысты бастайды.`
                  : `Если Kaspi попросит ввести сумму вручную — укажите ровно ${formatTenge(order.total)}. После перевода кассир сразу запустит заказ.`}
              </p>
            </div>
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
          </div>
          {storeInfo?.kaspiPayUrl && (
            <a
              href={storeInfo.kaspiPayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-4 rounded-[12px] bg-[#F14635] hover:bg-[#DC3828] text-[#FFFFFF] text-[14px] font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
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

      {/* Interactive Street Map of Abay */}
      <QalaRealMap
        mode="tracking"
        centerLat={(order.storeLat + order.clientLat) / 2}
        centerLng={(order.storeLng + order.clientLng) / 2}
        zoom={15}
        heightClass="h-[245px] md:h-[300px]"
        markers={mapMarkers}
        routePoints={routePoints}
        routeBadge={order.fulfillmentType === 'pickup' ? undefined : distanceLabel}
      />

      {/* Minimalist 4-Step Progress Stepper */}
      {order.status !== 'cancelled' && (
        <div className="pt-1 pb-0.5 px-1">
          <div className="grid grid-cols-4 relative">
            {/* Connecting Line */}
            <div className="absolute top-[11px] left-[12.5%] right-[12.5%] h-[2px] bg-[#ECE6DE] z-0">
              <div
                className="h-full bg-[#EAB308] transition-[width] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
                style={{
                  width: `${Math.min(100, Math.max(0, (currentStepIdx / 3) * 100))}%`,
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
                        : 'bg-[#FAF8F5] border-2 border-[#D7D0C6]'
                    }`}
                  >
                    {(done || active) && <Check size={12} strokeWidth={2.8} />}
                  </div>
                  <span
                    className={`text-[12px] font-semibold leading-tight ${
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

      {/* Contextual Action Card: Kitchen / Cancel OR Courier OR Delivered Rating */}
      {order.status === 'created' ? (
        <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 space-y-3 shadow-2xs">
          <div>
            <p className="text-[15px] font-bold text-[#141414]">
              {lang === 'kz' ? 'Тапсырыс ас үйде' : 'Заказ на кухне'}
            </p>
            <p className="text-[13px] text-[#6F6A63] mt-0.5">
              {lang === 'kz'
                ? 'Дайындау басталғанша бір рет басып бас тартуға болады'
                : 'Можно отменить до начала готовки'}
            </p>
          </div>
          {!cancelConfirmOpen ? (
            <button
              type="button"
              id="cancel-order-trigger-btn"
              onClick={() => setCancelConfirmOpen(true)}
              className="px-3.5 py-2 rounded-full border border-[#DC2626]/35 bg-[#FAF8F5] text-[#DC2626] hover:bg-[#DC2626] hover:text-[#FFFFFF] text-[13px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <XCircle size={15} strokeWidth={1.8} />
              <span>
                {lang === 'kz' ? 'Тапсырыстан бас тарту • Автоқайтарым' : 'Отменить заказ • Автовозврат'}
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="confirm-cancel-order-btn"
                disabled={cancelling}
                onClick={handleOneClickCancel}
                className="px-4 py-2 rounded-full bg-[#DC2626] text-[#FFFFFF] text-[13px] font-semibold cursor-pointer"
              >
                {lang === 'kz' ? 'Бас тартуды растау' : 'Подтвердить отмену'}
              </button>
              <button
                type="button"
                onClick={() => setCancelConfirmOpen(false)}
                className="qala-btn-secondary px-3.5 py-2 text-[13px]"
              >
                {lang === 'kz' ? 'Жоқ' : 'Нет'}
              </button>
            </div>
          )}
        </div>
      ) : order.status === 'delivered' ? (
        <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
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
        <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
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

      {/* Collapsible Order Composition Accordion */}
      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] overflow-hidden shadow-2xs">
        <button
          type="button"
          onClick={() => setItemsExpanded((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F5]/60 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold text-[#141414] min-w-0 truncate">
            <Receipt size={17} strokeWidth={1.8} className="text-[#141414] shrink-0" />
            <span className="truncate">
              {lang === 'kz' ? 'Тапсырыс құрамы' : 'Состав заказа'} • {totalItemsCount} {itemsWord} •{' '}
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
          <div className="px-4 pb-4 pt-1 border-t border-[#F3EFEA] space-y-2.5 qala-animate-in">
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
                  <span className="font-semibold text-[#141414] shrink-0">
                    {formatTenge(it.price * it.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[#ECE6DE] flex items-center justify-between text-[13px] text-[#6F6A63]">
              <span>{lang === 'kz' ? 'Мекенжай' : 'Адрес'}</span>
              <span className="font-medium text-[#141414]">{order.address.street}</span>
            </div>
            <div className="flex items-center justify-between text-[15px] font-bold text-[#141414]">
              <span>{t.totalToPay}</span>
              <span>{formatTenge(order.total)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Support Footer Link */}
      <div className="pt-1 text-center">
        <a
          href="https://wa.me/77015550142"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6F6A63] hover:text-[#141414] transition-colors"
        >
          <Headphones size={13.5} strokeWidth={1.7} />
          <span>
            {lang === 'kz'
              ? 'Тапсырыс бойынша көмек керек пе? • Қолдау қызметі'
              : 'Нужна помощь с заказом? • Служба заботы QALA'}
          </span>
        </a>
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
