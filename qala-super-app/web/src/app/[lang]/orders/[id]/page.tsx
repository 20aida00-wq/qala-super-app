'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowUpRight,
  Bike,
  Check,
  Headphones,
  Home,
  MessageCircle,
  Phone,
  RotateCcw,
  Star,
  Store as StoreIcon,
  XCircle,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Order } from '@/lib/types';

export default function OrderTrackingPage() {
  const params = useParams<{ lang: string; id: string }>();
  const lang = normalizeLang(params?.lang);
  const orderId = String(params?.id || '');
  const t = getDict(lang);
  const { refreshActiveOrders, refreshUser } = useQala();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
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
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}`);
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
    void loadOrder();
  }, [loadOrder]);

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
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, {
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

  const handleSimulateNextStage = async (nextStatus: Order['status']) => {
    const res = await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const updated: Order = await res.json();
      setOrder(updated);
      await refreshActiveOrders();
      if (updated.status === 'delivered' && updated.ratingStore === null) {
        setRatingModalOpen(true);
      }
    }
  };

  const handleSubmitRating = async () => {
    setRatingSubmitting(true);
    try {
      const res = await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/rate`, {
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
      <div className="qala-container py-8 max-w-4xl space-y-5">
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

  // Map projection of Store, Client, and Live Courier positions in Abay
  const toMapXY = (lat: number, lng: number) => ({
    x: Math.min(88, Math.max(12, ((lng - 72.852) / 0.024) * 100)),
    y: Math.min(84, Math.max(16, ((49.644 - lat) / 0.016) * 100)),
  });

  const storePos = toMapXY(order.storeLat, order.storeLng);
  const clientPos = toMapXY(order.clientLat, order.clientLng);
  const courierPos = toMapXY(
    order.courierLat ?? order.storeLat,
    order.courierLng ?? order.storeLng
  );

  const reasonChips = [
    'Быстрая доставка',
    'Горячая и свежая еда',
    'Вежливый курьер',
    'Аккуратная упаковка',
    'Точно по комментарию',
  ];

  return (
    <div className="qala-container py-6 md:py-9 max-w-4xl space-y-6">
      {/* Top Status Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[12.5px] font-semibold text-[#6B7280]">
            Заказ {order.orderNumber} • {pickText(lang, order.storeNameRu, order.storeNameKz)}
          </span>
          <h1 className="text-[24px] md:text-[32px] font-bold text-[#111111] mt-0.5">
            {order.status === 'cancelled'
              ? t.orderStatusCancelled
              : order.status === 'delivered'
              ? t.orderStatusDelivered
              : order.status === 'at_door'
              ? `${t.orderStatusAtDoor}!`
              : `${steps[currentStepIdx]?.label} • ~${order.etaMinutes} ${t.deliveryMin}`}
          </h1>
        </div>

        {order.paymentStatus === 'refunded' ? (
          <span className="px-3.5 py-1.5 rounded-full bg-[#F3F4F6] text-[#111111] text-[13px] font-semibold inline-flex items-center gap-1.5">
            <RotateCcw size={14} strokeWidth={1.75} />
            Автовозврат {formatTenge(order.total)} выполнен
          </span>
        ) : (
          <span className="px-3.5 py-1.5 rounded-full bg-[#16A34A]/12 text-[#16A34A] text-[13px] font-semibold">
            Оплачено • {formatTenge(order.total)}
          </span>
        )}
      </div>

      {/* Interactive Live Map (Store, Client, Moving Courier GPS Pin per Section 5.7) */}
      <div className="relative h-[260px] md:h-[310px] rounded-[16px] bg-[#F3F4F6] border border-[#E5E7EB] overflow-hidden">
        <svg className="w-full h-full" viewBox="0 0 800 310" preserveAspectRatio="none">
          <rect width="800" height="310" fill="#F3F4F6" />
          <rect x="45" y="30" width="180" height="88" rx="12" fill="#E9ECEF" />
          <rect x="260" y="30" width="220" height="88" rx="12" fill="#E6EFE9" />
          <rect x="515" y="30" width="235" height="88" rx="12" fill="#E9ECEF" />
          <rect x="45" y="160" width="210" height="115" rx="12" fill="#E9ECEF" />
          <rect x="290" y="160" width="205" height="115" rx="12" fill="#E9ECEF" />
          <rect x="530" y="160" width="220" height="115" rx="12" fill="#E9ECEF" />

          {/* Abay Roads */}
          <line x1="0" y1="138" x2="800" y2="138" stroke="#FFFFFF" strokeWidth="16" />
          <line x1="272" y1="0" x2="272" y2="310" stroke="#FFFFFF" strokeWidth="12" />
          <line x1="510" y1="0" x2="510" y2="310" stroke="#FFFFFF" strokeWidth="12" />

          {/* Dashed Route Line from Store to Customer */}
          <line
            x1={`${storePos.x}%`}
            y1={`${storePos.y}%`}
            x2={`${clientPos.x}%`}
            y2={`${clientPos.y}%`}
            stroke="#111111"
            strokeWidth="2.5"
            strokeDasharray="7 6"
          />

          <text x="70" y="142" fill="#6B7280" fontSize="12" fontWeight="600">
            пр. Абая (г. Абай)
          </text>
          <text x="282" y="80" fill="#6B7280" fontSize="11" fontWeight="500">
            ул. Курчатова
          </text>
        </svg>

        {/* Store Marker */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${storePos.x}%`, top: `${storePos.y}%` }}
        >
          <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] shadow-xs mb-1 whitespace-nowrap">
            {pickText(lang, order.storeNameRu, order.storeNameKz)}
          </span>
          <div className="w-8 h-8 rounded-full bg-[#FFFFFF] border-2 border-[#111111] text-[#111111] flex items-center justify-center shadow">
            <StoreIcon size={15} strokeWidth={1.75} />
          </div>
        </div>

        {/* Client Home Marker */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          style={{ left: `${clientPos.x}%`, top: `${clientPos.y}%` }}
        >
          <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] text-[11px] font-semibold text-[#111111] shadow-xs mb-1 whitespace-nowrap">
            {order.address.street}
          </span>
          <div className="w-8 h-8 rounded-full bg-[#111111] text-[#FFFFFF] flex items-center justify-center shadow ring-4 ring-[#FFFFFF]">
            <Home size={15} strokeWidth={1.75} />
          </div>
        </div>

        {/* Live Moving Courier Marker */}
        {['on_the_way', 'at_door'].includes(order.status) && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-1000 ease-linear z-20 flex flex-col items-center"
            style={{ left: `${courierPos.x}%`, top: `${courierPos.y}%` }}
          >
            <span className="px-2.5 py-0.5 rounded-full bg-[#111111] text-[#FFFFFF] text-[11px] font-bold shadow mb-1 whitespace-nowrap">
              Курьер • {order.etaMinutes} мин
            </span>
            <div className="w-10 h-10 rounded-full bg-[#111111] text-[#FFFFFF] flex items-center justify-center shadow-xl ring-4 ring-[#16A34A]/35">
              <Bike size={18} strokeWidth={1.75} />
            </div>
          </div>
        )}
      </div>

      {/* Monochrome #111111 Progress Status Bar */}
      {order.status !== 'cancelled' && (
        <div className="qala-card p-5 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {steps.map((st, idx) => {
              const done = idx <= currentStepIdx;
              return (
                <div key={st.key} className="space-y-2">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      done ? 'bg-[#111111]' : 'bg-[#E5E7EB]'
                    }`}
                  />
                  <p
                    className={`text-[12px] md:text-[13px] font-semibold ${
                      done ? 'text-[#111111]' : 'text-[#9CA3AF]'
                    }`}
                  >
                    {st.label}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Courier Contact Row when assigned */}
          {order.courierName && (
            <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#111111] text-[#FFFFFF] font-bold flex items-center justify-center text-[15px]">
                  {order.courierName.slice(0, 1)}
                </div>
                <div>
                  <p className="text-[14.5px] font-bold text-[#111111]">{order.courierName}</p>
                  <p className="text-[12px] text-[#6B7280]">{order.courierTransport}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${order.courierPhone}`}
                  className="qala-btn-secondary px-3.5 py-2 text-[13px]"
                >
                  <Phone size={15} strokeWidth={1.5} />
                  <span>Позвонить</span>
                </a>
                <a
                  href="https://wa.me/77078123456"
                  target="_blank"
                  rel="noreferrer"
                  className="qala-btn-primary px-3.5 py-2 text-[13px]"
                >
                  <MessageCircle size={15} strokeWidth={1.5} />
                  <span>Чат</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cancellation vs Support Rule (Section 5.7: 1-click cancel ONLY before 'cooking') */}
      <div className="qala-card p-5 flex flex-wrap items-center justify-between gap-4">
        {order.status === 'created' ? (
          <>
            <div>
              <p className="text-[14.5px] font-semibold text-[#111111]">
                Заказ передан в заведение
              </p>
              <p className="text-[12.5px] text-[#6B7280]">
                До начала готовки доступна мгновенная отмена с автовозвратом средств.
              </p>
            </div>
            {!cancelConfirmOpen ? (
              <button
                type="button"
                id="cancel-order-trigger-btn"
                onClick={() => setCancelConfirmOpen(true)}
                className="px-4 py-2.5 rounded-[12px] border border-[#DC2626]/40 text-[#DC2626] hover:bg-[#DC2626] hover:text-[#FFFFFF] text-[13.5px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <XCircle size={16} strokeWidth={1.5} />
                <span>{t.cancelOrderOneClick}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="confirm-cancel-order-btn"
                  disabled={cancelling}
                  onClick={handleOneClickCancel}
                  className="px-4 py-2 rounded-[11px] bg-[#DC2626] text-[#FFFFFF] text-[13px] font-semibold cursor-pointer"
                >
                  Подтвердить отмену
                </button>
                <button
                  type="button"
                  onClick={() => setCancelConfirmOpen(false)}
                  className="qala-btn-secondary px-3 py-2 text-[13px]"
                >
                  Нет
                </button>
              </div>
            )}
          </>
        ) : order.status === 'delivered' ? (
          <>
            <div>
              <p className="text-[14.5px] font-semibold text-[#16A34A]">
                Заказ успешно доставлен
              </p>
              <p className="text-[12.5px] text-[#6B7280]">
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
                className="qala-btn-primary px-4 py-2.5 text-[13.5px]"
              >
                <Star size={15} className="fill-[#F59E0B] text-[#F59E0B]" />
                <span>{t.rateOrderTitle}</span>
              </button>
            )}
          </>
        ) : (
          <>
            <div>
              <p className="text-[14.5px] font-semibold text-[#111111]">
                Нужна помощь по заказу?
              </p>
              <p className="text-[12.5px] text-[#6B7280]">
                После начала готовки изменения и отмена оформляются через службу заботы QALA.
              </p>
            </div>
            <a
              href="https://wa.me/77015550142"
              target="_blank"
              rel="noreferrer"
              className="qala-btn-secondary px-4 py-2.5 text-[13.5px]"
            >
              <Headphones size={16} strokeWidth={1.5} />
              <span>{t.contactSupport}</span>
            </a>
          </>
        )}
      </div>

      {/* Interactive Ecosystem End-to-End Simulator Panel (plus direct links to Partner & Courier modules) */}
      {!['delivered', 'cancelled'].includes(order.status) && (
        <div className="p-4 rounded-[16px] bg-[#F3F4F6] border border-[#E5E7EB] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-bold text-[#111111] uppercase tracking-wider">
              Песочница сквозного теста экосистемы QALA
            </span>
            <div className="flex items-center gap-3 text-[12.5px]">
              <Link href="/partner" className="font-semibold text-[#111111] hover:underline inline-flex items-center gap-0.5">
                Открыть Кабинет партнёра <ArrowUpRight size={13} />
              </Link>
              <Link href="/courier" className="font-semibold text-[#111111] hover:underline inline-flex items-center gap-0.5">
                Открыть Модуль курьера <ArrowUpRight size={13} />
              </Link>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {order.status === 'created' && (
              <button
                type="button"
                id="sim-partner-accept-btn"
                onClick={() => handleSimulateNextStage('cooking')}
                className="qala-btn-primary px-3.5 py-2 text-[12.5px]"
              >
                1. Партнёр принял («Готовим»)
              </button>
            )}
            {['created', 'cooking'].includes(order.status) && (
              <button
                type="button"
                id="sim-courier-pickup-btn"
                onClick={() => handleSimulateNextStage('on_the_way')}
                className="qala-btn-primary px-3.5 py-2 text-[12.5px]"
              >
                2. Курьер забрал («Курьер в пути» + Live GPS)
              </button>
            )}
            {['cooking', 'on_the_way', 'at_door'].includes(order.status) && (
              <button
                type="button"
                id="sim-courier-deliver-btn"
                onClick={() => handleSimulateNextStage('delivered')}
                className="qala-btn-primary px-3.5 py-2 text-[12.5px]"
              >
                3. Курьер доставил («Доставлен» → Оценка)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Order Composition Receipt */}
      <div className="qala-card p-5 space-y-3">
        <h2 className="text-[17px] font-bold text-[#111111]">Состав заказа</h2>
        <div className="divide-y divide-[#F3F4F6]">
          {order.items.map((it, idx) => (
            <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-[14px]">
              <div className="flex items-center gap-3">
                <img
                  src={it.image}
                  alt={pickText(lang, it.nameRu, it.nameKz)}
                  className="w-11 h-11 rounded-[10px] object-cover bg-[#F3F4F6]"
                />
                <div>
                  <p className="font-medium text-[#111111]">
                    {it.quantity} × {pickText(lang, it.nameRu, it.nameKz)}
                  </p>
                  {it.selectedModifiers && it.selectedModifiers.length > 0 && (
                    <p className="text-[12px] text-[#6B7280]">{it.selectedModifiers.join(', ')}</p>
                  )}
                </div>
              </div>
              <span className="font-semibold text-[#111111]">
                {formatTenge(it.price * it.quantity)}
              </span>
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[16px] font-bold text-[#111111]">
          <span>{t.totalToPay}</span>
          <span>{formatTenge(order.total)}</span>
        </div>
      </div>

      {/* Post-Order 5-Star Rating Modal / Bottom Sheet (Section 5.7) */}
      {ratingModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111111]/55 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-[#FFFFFF] w-full md:max-w-[480px] rounded-t-[20px] md:rounded-[16px] border border-[#E5E7EB] shadow-2xl p-6 space-y-5">
            <h2 className="text-[20px] font-bold text-[#111111]">{t.rateOrderTitle}</h2>

            {/* Store 5-star rating */}
            <div className="space-y-2">
              <p className="text-[13.5px] font-semibold text-[#111111]">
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
                          : 'text-[#D1D5DB]'
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Courier 5-star rating */}
            <div className="space-y-2">
              <p className="text-[13.5px] font-semibold text-[#111111]">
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
                          : 'text-[#D1D5DB]'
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
                    className={`qala-chip px-3 py-1.5 text-[12.5px] ${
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
                className="qala-btn-primary flex-1 py-3 text-[14.5px]"
              >
                {t.submitRating}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
