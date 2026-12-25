'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Package, RotateCcw, Star } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { userFetch } from '@/lib/authHeaders';
import { EmptyState } from '@/components/EmptyState';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Order, Store } from '@/lib/types';

type OrderFilter = 'all' | 'active' | 'completed' | 'archive';

function formatOrderDate(iso: string, lang: Lang): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(lang === 'kz' ? 'kk-KZ' : 'ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function OrdersPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const { user, openAuthModal, repeatOrderToCart } = useQala();
  const [orders, setOrders] = useState<Order[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [ratingLoadingId, setRatingLoadingId] = useState<string | null>(null);

  const rateOrderQuick = async (orderId: string, stars: number) => {
    setRatingLoadingId(orderId);
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, ratingStore: stars, ratingCourier: stars } : o))
    );
    try {
      await userFetch(`/api/v1/orders/${encodeURIComponent(orderId)}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ratingStore: stars, ratingCourier: stars }),
      });
    } catch {
      // ignore
    } finally {
      setRatingLoadingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/v1/stores')
      .then((r) => r.json())
      .then((list) => {
        if (active && Array.isArray(list)) setStores(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) {
      Promise.resolve().then(() => {
        if (active) {
          setOrders([]);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }

    userFetch(`/api/v1/orders?userPhone=${encodeURIComponent(user.phone)}`)
      .then((r) => r.json())
      .then((list) => {
        if (active && Array.isArray(list)) {
          setOrders(list);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const storeImageMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of stores) {
      if (s.slug && s.image) {
        map[s.slug] = s.image;
      }
    }
    return map;
  }, [stores]);

  const filteredOrders = useMemo(() => {
    if (filter === 'active') {
      return orders.filter((o) =>
        ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)
      );
    }
    if (filter === 'completed') {
      return orders.filter((o) => o.status === 'delivered');
    }
    if (filter === 'archive') {
      return orders.filter((o) => o.status === 'cancelled');
    }
    return orders;
  }, [orders, filter]);

  const filterTabs: Array<{ id: OrderFilter; label: string }> = [
    { id: 'all', label: lang === 'kz' ? 'Барлығы' : 'Все' },
    { id: 'active', label: lang === 'kz' ? 'Белсенді' : 'Активные' },
    { id: 'completed', label: lang === 'kz' ? 'Аяқталған' : 'Завершённые' },
    { id: 'archive', label: lang === 'kz' ? 'Мұрағат' : 'Архив' },
  ];

  return (
    <div className="qala-container pt-3 md:pt-6 max-w-[760px] mx-auto pb-[calc(94px+env(safe-area-inset-bottom))] space-y-4">
      {/* Clean Top Bar: Back arrow on left, "Мои заказы" centered */}
      <div className="relative flex items-center justify-center h-11">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
          className="absolute left-0 p-1.5 -ml-1.5 text-[#141414] hover:opacity-70 transition-opacity cursor-pointer"
        >
          <ArrowLeft size={22} strokeWidth={1.8} />
        </button>
        <h1 className="text-[19px] font-bold text-[#141414]">{t.myOrders}</h1>
      </div>

      {/* Filter Pills: Все / Активные / Завершённые / Архив */}
      {user && (
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-1.5 rounded-full text-[13px] font-medium border transition-colors shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                    : 'bg-[#FAF8F5] text-[#141414] border-[#E5DFD7] hover:border-[#141414]/40'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {!user ? (
        <div className="qala-card p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F3EFEA] border border-[#E5DFD7] flex items-center justify-center text-[#141414]">
            <Package size={24} strokeWidth={1.6} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[18px] font-bold text-[#141414]">
              {lang === 'kz' ? 'Тапсырыстарды көру үшін кіріңіз' : 'Войдите, чтобы видеть заказы'}
            </h2>
            <p className="text-[13.5px] text-[#6F6A63] max-w-[320px] mx-auto">
              {lang === 'kz'
                ? 'Телефон нөміріңіз арқылы кірген соң барлық белсенді және өткен тапсырыстар осында болады.'
                : 'После входа по номеру телефона здесь появятся ваши активные и прошлые заказы.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal(`/${lang}/orders`)}
            className="qala-btn-primary px-6 py-3 text-[14.5px]"
          >
            {t.signIn}
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-[168px] qala-skeleton rounded-[20px]" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={
            filter === 'all'
              ? t.emptyOrdersTitle
              : lang === 'kz'
                ? 'Бұл бөлімде тапсырыстар жоқ'
                : 'В этом разделе заказов пока нет'
          }
          description={t.emptyOrdersDesc}
          ctaLabel={t.backToCatalog}
          ctaHref={`/${lang}`}
        />
      ) : (
        <div className="space-y-3.5 qala-animate-in">
          {filteredOrders.map((ord) => {
            const isActive = ['created', 'cooking', 'on_the_way', 'at_door'].includes(ord.status);
            const storeImg = storeImageMap[ord.storeSlug];
            const dateStr = formatOrderDate(ord.createdAt, lang);
            const showItemRows = ord.items.length <= 2 && ord.items.some((i) => Boolean(i.image));

            return (
              <div
                key={ord.id}
                className="bg-[#FFFFFF] border border-[#E5DFD7] rounded-[20px] p-4 space-y-3.5 shadow-[0_1px_3px_rgba(20,20,20,0.03)]"
              >
                {/* Header: Store logo + Name + Order # & Date + Status Badge */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[12px] border border-[#E5DFD7] bg-[#FAF8F5] overflow-hidden shrink-0 flex items-center justify-center">
                      {storeImg ? (
                        <img
                          src={storeImg}
                          alt={pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package size={20} strokeWidth={1.6} className="text-[#6F6A63]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[16px] font-bold text-[#141414] leading-tight truncate">
                        {pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                      </p>
                      <p className="text-[12px] text-[#6F6A63] mt-0.5 qala-nums truncate">
                        {lang === 'kz' ? 'Тапсырыс' : 'Заказ'} {ord.orderNumber}
                        {dateStr ? ` • ${dateStr}` : ''}
                        {ord.fulfillmentType === 'pickup' ? (lang === 'kz' ? ' • 🏃 Өзі алып кету' : ' • 🏃 Самовывоз') : ''}
                      </p>
                    </div>
                  </div>

                  {isActive ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[11.5px] font-semibold shrink-0">
                      {ord.fulfillmentType === 'pickup'
                        ? ord.status === 'at_door'
                          ? lang === 'kz'
                            ? 'Алуға дайын'
                            : 'Готов к выдаче'
                          : lang === 'kz'
                          ? 'Дайындалуда'
                          : 'Готовится'
                        : t.activeOrderInWay}
                    </span>
                  ) : ord.status === 'delivered' ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#E8F7EE] text-[#16A34A] text-[11.5px] font-semibold inline-flex items-center gap-1 shrink-0">
                      <Check size={12} strokeWidth={2.5} />
                      {ord.fulfillmentType === 'pickup'
                        ? lang === 'kz'
                          ? 'Берілді'
                          : 'Выдан'
                        : t.orderStatusDelivered}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[#6F6A63] text-[11.5px] font-semibold shrink-0">
                      {t.orderStatusCancelled}
                    </span>
                  )}
                </div>

                {/* Live 4-Step Tracking Timeline for Active Orders */}
                {isActive && (() => {
                  const isPickup = ord.fulfillmentType === 'pickup';
                  const stepIdx =
                    ord.status === 'at_door'
                      ? 3
                      : ord.status === 'on_the_way'
                      ? 2
                      : ord.status === 'cooking'
                      ? 1
                      : 0;
                  const steps = isPickup
                    ? lang === 'kz'
                      ? ['Қабылданды', 'Дайындалуда', 'Жиналды', 'Алуға дайын']
                      : ['Принят', 'Готовится', 'Собран', 'Готов к выдаче']
                    : lang === 'kz'
                    ? ['Қабылданды', 'Дайындалуда', 'Жолда', 'Есікте']
                    : ['Принят', 'Готовится', 'В пути', 'У двери'];
                  return (
                    <div className="rounded-[14px] bg-[#FAF8F5] border border-[#E5DFD7] p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-bold text-[#141414]">
                          {steps[stepIdx]}
                          {ord.courierName ? ` • ${ord.courierName}` : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#141414] text-white text-[11px] font-bold">
                          ~{ord.etaMinutes || 20} {lang === 'kz' ? 'мин' : 'мин'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {steps.map((label, idx) => {
                          const done = idx <= stepIdx;
                          const current = idx === stepIdx;
                          return (
                            <div key={label} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-all ${
                                  done ? 'bg-[#141414]' : 'bg-[#E5DFD7]'
                                } ${current ? 'animate-pulse' : ''}`}
                              />
                              <p
                                className={`text-[10px] truncate ${
                                  done ? 'font-bold text-[#141414]' : 'font-medium text-[#9A948C]'
                                }`}
                              >
                                {label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Items: either thumbnail rows (1-2 items) or compact line (3+ items) */}
                {showItemRows ? (
                  <div className="space-y-2">
                    {ord.items.map((item, idx) => (
                      <div key={`${item.productId}-${idx}`} className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-[8px] border border-[#E5DFD7]/70 bg-[#FAF8F5] overflow-hidden shrink-0 flex items-center justify-center">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={pickText(lang, item.nameRu, item.nameKz)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package size={14} className="text-[#6F6A63]" />
                          )}
                        </div>
                        <span className="text-[13.5px] text-[#141414] truncate">
                          {item.quantity}× {pickText(lang, item.nameRu, item.nameKz)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13.5px] text-[#141414] leading-snug">
                    {ord.items
                      .map((i) => `${i.quantity}× ${pickText(lang, i.nameRu, i.nameKz)}`)
                      .join(', ')}
                  </p>
                )}

                {/* Proof of Delivery Photo from Courier */}
                {ord.proofPhoto && (
                  <div className="p-2.5 rounded-[12px] bg-[#FAF8F5] border border-[#E5DFD7] flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ord.proofPhoto}
                      alt="Фото заказа у двери"
                      className="w-14 h-14 rounded-[10px] object-cover border border-[#E5DFD7] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#141414]">
                        {lang === 'kz' ? 'Курьер тапсырысты фотоға түсірді' : 'Фотоотчёт курьера у двери'}
                      </p>
                      <p className="text-[11px] text-[#6F6A63]">
                        {lang === 'kz' ? 'Тапсырыс жеткізілді' : 'Заказ оставлен по адресу'}
                      </p>
                    </div>
                  </div>
                )}

                {/* 1-Tap 5-Star Rating for Delivered Orders */}
                {ord.status === 'delivered' && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-[#FAF8F5] border border-[#E5DFD7]/80">
                    {ord.ratingStore ? (
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#141414]">
                        <Star size={14} className="fill-[#F59E0B] text-[#F59E0B]" />
                        <span>
                          {lang === 'kz'
                            ? `Бағаланды: ${ord.ratingStore}/5`
                            : `Ваша оценка: ${ord.ratingStore}/5`}
                        </span>
                      </div>
                    ) : (
                      <>
                        <span className="text-[12.5px] font-medium text-[#6F6A63]">
                          {lang === 'kz' ? 'Тапсырысты бағалаңыз:' : 'Оцените заказ:'}
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              disabled={ratingLoadingId === ord.id}
                              onClick={() => void rateOrderQuick(ord.id, star)}
                              aria-label={`${star} stars`}
                              className="p-1 rounded-full hover:bg-[#F3EFEA] transition-transform active:scale-125 cursor-pointer"
                            >
                              <Star
                                size={18}
                                strokeWidth={1.6}
                                className="text-[#9C968E] hover:text-[#F59E0B] hover:fill-[#F59E0B] transition-colors"
                              />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Footer: Total + Детали + Повторить заказ / Отследить */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[16.5px] font-bold text-[#141414] qala-nums">
                    {formatTenge(ord.total)}
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/${lang}/orders/${ord.id}`}
                      className="px-4 py-2 rounded-full bg-[#F3EFEA] hover:bg-[#E5DFD7] text-[#141414] text-[13px] font-semibold transition-colors"
                    >
                      {lang === 'kz' ? 'Толығырақ' : 'Детали'}
                    </Link>
                    {isActive ? (
                      <Link
                        href={`/${lang}/orders/${ord.id}`}
                        className="px-4 py-2 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] text-[13px] font-semibold transition-colors"
                      >
                        {t.trackOrder} →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          void repeatOrderToCart(ord);
                        }}
                        className="px-4 py-2 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw size={13.5} strokeWidth={1.8} />
                        {t.repeatOrder}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
