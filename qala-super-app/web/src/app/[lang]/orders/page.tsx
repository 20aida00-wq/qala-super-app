'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Package, RotateCcw } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { EmptyState } from '@/components/EmptyState';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Order } from '@/lib/types';

export default function OrdersPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const { user, openAuthModal, repeatOrderToCart } = useQala();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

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

    fetch(`/api/v1/orders?userPhone=${encodeURIComponent(user.phone)}`)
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

  return (
    <div className="qala-container py-5 md:py-8 max-w-[760px] mx-auto pb-[calc(92px+env(safe-area-inset-bottom))] space-y-5">
      {/* Top Bar — Back returns directly to previous page (not Profile) */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
          className="p-1.5 -ml-1.5 text-[#141414] hover:opacity-70 transition-opacity cursor-pointer"
        >
          <ArrowLeft size={22} strokeWidth={1.8} />
        </button>
        <h1 className="text-[22px] font-bold text-[#141414]">{t.myOrders}</h1>
      </div>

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
            <div key={n} className="h-[136px] qala-skeleton" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t.emptyOrdersTitle}
          description={t.emptyOrdersDesc}
          ctaLabel={t.backToCatalog}
          ctaHref={`/${lang}`}
        />
      ) : (
        <div className="space-y-3 qala-animate-in">
          {orders.map((ord) => {
            const isActive = ['created', 'cooking', 'on_the_way', 'at_door'].includes(ord.status);
            return (
              <div key={ord.id} className="qala-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[15.5px] font-bold text-[#141414]">
                      {pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                    </p>
                    <p className="text-[12px] text-[#6F6A63] qala-nums">{ord.orderNumber}</p>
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

                <div className="flex items-center justify-between pt-2.5 border-t border-[#E5DFD7]/70">
                  <span className="text-[15px] font-bold text-[#141414] qala-nums">
                    {formatTenge(ord.total)}
                  </span>
                  <div className="flex items-center gap-2">
                    {isActive ? (
                      <Link
                        href={`/${lang}/orders/${ord.id}`}
                        className="qala-btn-primary px-4 py-2 text-[13px]"
                      >
                        {t.trackOrder} →
                      </Link>
                    ) : (
                      <>
                        <Link
                          href={`/${lang}/orders/${ord.id}`}
                          className="qala-btn-secondary px-3 py-2 text-[12.5px]"
                        >
                          {lang === 'kz' ? 'Толығырақ' : 'Детали'}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            void repeatOrderToCart(ord);
                          }}
                          className="qala-btn-primary px-3.5 py-2 text-[12.5px]"
                        >
                          <RotateCcw size={13} strokeWidth={1.75} />
                          {t.repeatOrder}
                        </button>
                      </>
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
