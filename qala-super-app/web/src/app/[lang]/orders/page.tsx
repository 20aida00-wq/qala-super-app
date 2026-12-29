'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Package, RotateCcw, Star, Timer } from 'lucide-react';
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

function formatCountdown(createdAt: string, etaMinutes: number, nowMs: number, lang: Lang): string {
  const base = new Date(createdAt).getTime();
  const fallbackMins = etaMinutes || 15;
  if (Number.isNaN(base)) {
    return `${fallbackMins}:00`;
  }
  const targetMs = base + fallbackMins * 60_000;
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  if (diffSec <= 0) {
    return lang === 'kz' ? 'Жақында' : 'Скоро';
  }
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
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
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const hasActiveOrders = useMemo(
    () => orders.some((o) => ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)),
    [orders]
  );

  useEffect(() => {
    if (!hasActiveOrders) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [hasActiveOrders]);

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

  const activeOrders = useMemo(
    () =>
      filteredOrders.filter((o) =>
        ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)
      ),
    [filteredOrders]
  );

  const pastOrders = useMemo(
    () =>
      filteredOrders.filter(
        (o) => !['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)
      ),
    [filteredOrders]
  );

  const renderOrderCard = (ord: Order) => {
    const isActive = ['created', 'cooking', 'on_the_way', 'at_door'].includes(ord.status);
    const thumbImg = ord.items.find((i) => Boolean(i.image))?.image || storeImageMap[ord.storeSlug];
    const dateStr = formatOrderDate(ord.createdAt, lang);
    const itemsSummary =
      ord.items.length === 1
        ? pickText(lang, ord.items[0].nameRu, ord.items[0].nameKz)
        : ord.items.length === 2
        ? `${pickText(lang, ord.items[0].nameRu, ord.items[0].nameKz)}, ${pickText(
            lang,
            ord.items[1].nameRu,
            ord.items[1].nameKz
          )}`
        : `${pickText(lang, ord.items[0]?.nameRu || '', ord.items[0]?.nameKz || '')}, ${
            ord.items.length
          } ${lang === 'kz' ? 'позиция' : 'позиции'}`;

    const stepIdx =
      ord.status === 'at_door'
        ? 3
        : ord.status === 'on_the_way'
        ? 2
        : ord.status === 'cooking'
        ? 1
        : 0;
    const statusLabel =
      ord.fulfillmentType === 'pickup'
        ? ord.status === 'at_door'
          ? lang === 'kz'
            ? 'Алуға дайын'
            : 'Готов к выдаче'
          : lang === 'kz'
          ? 'Дайындалуда'
          : 'Готовится'
        : ord.status === 'on_the_way'
        ? lang === 'kz'
          ? 'Жолда'
          : 'В пути'
        : ord.status === 'cooking'
        ? lang === 'kz'
          ? 'Дайындалуда'
          : 'Готовится'
        : ord.status === 'at_door'
        ? lang === 'kz'
          ? 'Есікте'
          : 'У двери'
        : lang === 'kz'
        ? 'Қабылданды'
        : 'Принят';

    if (isActive) {
      return (
        <div
          key={ord.id}
          className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 space-y-3.5 shadow-[var(--shadow-soft)]"
        >
          {/* Top row: Yellow status pill with live countdown + Store name */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12px] font-bold shrink-0 qala-nums">
              <Timer size={12.5} strokeWidth={2.3} />
              <span>
                {ord.status === 'at_door'
                  ? statusLabel
                  : `${statusLabel} • ${formatCountdown(ord.createdAt, ord.etaMinutes, nowMs, lang)}`}
              </span>
            </span>
            <Link
              href={`/${lang}/orders/${ord.id}`}
              className="text-[16px] font-bold text-[#141414] truncate hover:underline"
            >
              {pickText(lang, ord.storeNameRu, ord.storeNameKz)}
            </Link>
          </div>

          {/* Middle row: Square photo + summary/price + 4-step progress */}
          <Link href={`/${lang}/orders/${ord.id}`} className="flex items-center gap-3.5 group">
            <div className="w-14 h-14 rounded-[14px] border border-[#ECE6DE] bg-[#FAF8F5] overflow-hidden shrink-0 flex items-center justify-center">
              {thumbImg ? (
                <img
                  src={thumbImg}
                  alt={pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package size={20} strokeWidth={1.6} className="text-[#6F6A63]" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[14px] font-medium text-[#141414] truncate">{itemsSummary}</p>
                <span className="text-[15px] font-bold text-[#141414] shrink-0 qala-nums">
                  {formatTenge(ord.total)}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 items-center">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`h-1 rounded-full transition-colors duration-300 ${
                      idx <= stepIdx ? 'bg-[#141414]' : 'bg-[#EFEAE3]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </Link>

          {/* Full-width Black Pill CTA */}
          <Link
            href={`/${lang}/orders/${ord.id}`}
            className="w-full h-11 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] text-[14px] font-semibold flex items-center justify-center transition-colors qala-press"
          >
            {t.trackOrder}
          </Link>
        </div>
      );
    }

    return (
      <div
        key={ord.id}
        className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 space-y-3 shadow-[var(--shadow-soft)]"
      >
        {/* Top row: Store name + Status pill & short date */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/${lang}/orders/${ord.id}`}
            className="text-[16px] font-bold text-[#141414] truncate hover:underline"
          >
            {pickText(lang, ord.storeNameRu, ord.storeNameKz)}
          </Link>
          <div className="flex items-center gap-1.5 shrink-0 text-[12px]">
            <span
              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                ord.status === 'delivered'
                  ? 'bg-[#FAF8F5] border border-[#ECE6DE] text-[#141414]'
                  : 'bg-[#F3EFEA] text-[#6F6A63]'
              }`}
            >
              {ord.status === 'delivered'
                ? ord.fulfillmentType === 'pickup'
                  ? lang === 'kz'
                    ? 'Берілді'
                    : 'Выдан'
                  : t.orderStatusDelivered
                : t.orderStatusCancelled}
            </span>
            {dateStr && <span className="text-[#6F6A63] qala-nums">• {dateStr.split(',')[0]}</span>}
          </div>
        </div>

        {/* Middle row: Square photo + summary/price + Повторить pill */}
        <div className="flex items-center gap-3.5">
          <Link
            href={`/${lang}/orders/${ord.id}`}
            className="w-14 h-14 rounded-[14px] border border-[#ECE6DE] bg-[#FAF8F5] overflow-hidden shrink-0 flex items-center justify-center"
          >
            {thumbImg ? (
              <img
                src={thumbImg}
                alt={pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Package size={20} strokeWidth={1.6} className="text-[#6F6A63]" />
            )}
          </Link>

          <div className="flex-1 min-w-0 space-y-2">
            <Link href={`/${lang}/orders/${ord.id}`} className="flex items-baseline justify-between gap-2">
              <p className="text-[14px] font-medium text-[#141414] truncate">{itemsSummary}</p>
              <span className="text-[15px] font-bold text-[#141414] shrink-0 qala-nums">
                {formatTenge(ord.total)}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => {
                void repeatOrderToCart(ord);
              }}
              className="w-full h-9 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] hover:bg-[#141414] hover:text-[#FFFFFF] hover:border-[#141414] text-[#141414] text-[13px] font-semibold transition-colors cursor-pointer qala-press"
            >
              {lang === 'kz' ? 'Қайталау' : 'Повторить'}
            </button>
          </div>
        </div>

        {/* Compact 1-tap rating only when delivered and not yet rated */}
        {ord.status === 'delivered' && !ord.ratingStore && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[14px] bg-[#FAF8F5] border border-[#ECE6DE]">
            <span className="text-[12.5px] font-medium text-[#6F6A63]">
              {lang === 'kz' ? 'Тапсырысты бағалаңыз:' : 'Оцените заказ:'}
            </span>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  disabled={ratingLoadingId === ord.id}
                  onClick={() => void rateOrderQuick(ord.id, star)}
                  aria-label={`${star} stars`}
                  className="p-1 rounded-full hover:bg-[#EFEAE3] transition-transform active:scale-125 cursor-pointer"
                >
                  <Star
                    size={16}
                    strokeWidth={1.6}
                    className="text-[#9C968E] hover:text-[#EAB308] hover:fill-[#FACC15] transition-colors"
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="qala-container pt-[max(12px,env(safe-area-inset-top))] md:pt-6 max-w-[760px] mx-auto pb-[calc(94px+env(safe-area-inset-bottom))] space-y-4">
      {/* Unified Top Bar */}
      <div className="flex items-center gap-3 h-11">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
          className="qala-icon-btn shrink-0"
        >
          <ArrowLeft size={18} strokeWidth={1.9} />
        </button>
        <h1 className="text-[20px] md:text-[22px] font-bold text-[#141414] tracking-[-0.02em]">
          {t.myOrders}
        </h1>
      </div>

      {/* Filter Pills: Все / Активные / Завершённые / Архив */}
      {user && (
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`qala-chip px-3.5 py-1.5 text-[13px] font-semibold shrink-0 ${
                  active ? 'qala-chip-active' : ''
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
          <div className="w-14 h-14 mx-auto rounded-full bg-[#F3EFEA] flex items-center justify-center text-[#141414]">
            <Package size={24} strokeWidth={1.6} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-[18px] font-bold text-[#141414]">
              {lang === 'kz' ? 'Тапсырыстарды көру үшін кіріңіз' : 'Войдите, чтобы видеть заказы'}
            </h2>
            <p className="text-[14px] text-[#6F6A63] max-w-[320px] mx-auto">
              {lang === 'kz'
                ? 'Телефон нөміріңіз арқылы кірген соң барлық белсенді және өткен тапсырыстар осында болады.'
                : 'После входа по номеру телефона здесь появятся ваши активные и прошлые заказы.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal(`/${lang}/orders`)}
            className="qala-btn-primary px-6 py-3 text-[15px]"
          >
            {t.signIn}
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-[168px] qala-skeleton rounded-[22px]" />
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
        <div key={filter} className="space-y-4 qala-animate-in">
          {activeOrders.length > 0 && (
            <div className="space-y-3">
              {activeOrders.map(renderOrderCard)}
            </div>
          )}

          {pastOrders.length > 0 && (
            <div className="space-y-3">
              {activeOrders.length > 0 && (
                <h2 className="text-[18px] font-bold text-[#141414] pt-1">
                  {lang === 'kz' ? 'Өткен тапсырыстар' : 'Прошлые заказы'}
                </h2>
              )}
              {pastOrders.map(renderOrderCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
