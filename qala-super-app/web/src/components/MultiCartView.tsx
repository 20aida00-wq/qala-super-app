'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Gift, Minus, Plus, ShoppingBag, Trash2, Tag, CheckCircle2, AlertCircle } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { EmptyState } from './EmptyState';
import { AnimatedNumber } from './AnimatedNumber';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Product, Store, StoreCartBucket } from '@/lib/types';

function StoreBucketCard({
  bucket,
  lang,
  onCheckoutClick,
  hideCheckoutCta = false,
}: {
  bucket: StoreCartBucket;
  lang: Lang;
  onCheckoutClick: (storeSlug: string) => void;
  hideCheckoutCta?: boolean;
}) {
  const t = getDict(lang);
  const { user, cartBuckets, addToCart, updateItemQuantity, clearStoreCart, setStorePromo, fetchStoreDetailCached } = useQala();

  const [promoInput, setPromoInput] = useState(bucket.promoCode || '');
  const [promoExpanded, setPromoExpanded] = useState(Boolean(bucket.promoCode));
  const [promoError, setPromoError] = useState('');
  const [promoSuccess, setPromoSuccess] = useState(bucket.promoCode ? `${bucket.promoCode}` : '');
  const [validating, setValidating] = useState(false);
  const [storeDetail, setStoreDetail] = useState<Store | null>(null);

  useEffect(() => {
    let active = true;
    fetchStoreDetailCached(bucket.storeSlug)
      .then((detail) => {
        if (active && detail) setStoreDetail(detail);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [bucket.storeSlug, fetchStoreDetailCached]);

  const upsellItems = useMemo(() => {
    if (!storeDetail?.products) return [] as Product[];
    const inCartIds = new Set(bucket.items.map((i) => i.productId));
    return storeDetail.products
      .filter((p) => p.inStock && !inCartIds.has(p.id) && (!p.modifiers || p.modifiers.length === 0))
      .sort((a, b) => a.price - b.price)
      .slice(0, 5);
  }, [storeDetail, bucket.items]);

  const subtotal = bucket.items.reduce((s, item) => s + item.price * item.quantity, 0);
  const qalaPlusActive = Boolean(user?.qalaPlusActive);
  const freeThreshold = bucket.freeDeliveryFrom || 4000;
  const progressPct = qalaPlusActive
    ? 100
    : Math.min(100, Math.round((subtotal / freeThreshold) * 100));
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  const effectiveDeliveryFee =
    qalaPlusActive || bucket.promoFreeDelivery || subtotal >= freeThreshold
      ? 0
      : bucket.deliveryFee;
  const discount = bucket.promoDiscount || 0;
  const remainingForMinOrder = Math.max(0, bucket.minOrder - subtotal);

  const applyPromo = async () => {
    setPromoError('');
    setPromoSuccess('');
    if (!promoInput.trim()) return;
    setValidating(true);
    try {
      const res = await fetch('/api/v1/promocodes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: promoInput.trim(),
          subtotal,
          deliveryFee: bucket.deliveryFee,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPromoError(pickText(lang, data.errorRu || 'Неверный промокод', data.errorKz || 'Қате промокод'));
        setStorePromo(bucket.storeSlug, '', 0, false);
      } else {
        setStorePromo(bucket.storeSlug, data.code, data.discount, Boolean(data.freeDelivery));
        setPromoSuccess(pickText(lang, data.descriptionRu, data.descriptionKz));
      }
    } catch {
      setPromoError('Ошибка проверки промокода');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="bg-[#FFFFFF] rounded-[20px] p-4 shadow-[0_2px_12px_rgba(20,20,20,0.04)] space-y-3.5">
      {/* Store Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F3EFEA]">
        <Link
          href={`/${lang}/store/${bucket.storeSlug}`}
          className="flex items-center gap-3 min-w-0 group"
        >
          <img
            src={bucket.storeImage}
            alt={pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}
            loading="lazy"
            decoding="async"
            className="w-11 h-11 rounded-[12px] object-cover shrink-0 bg-[#F3EFEA]"
          />
          <div className="min-w-0">
            <h3 className="text-[15.5px] font-bold text-[#141414] truncate group-hover:underline">
              {pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}
            </h3>
            <p className="text-[12px] text-[#6F6A63]">
              {bucket.etaMin}–{bucket.etaMax} {t.deliveryMin} •{' '}
              {effectiveDeliveryFee === 0 ? t.freeDelivery : `${t.deliveryFrom} ${formatTenge(effectiveDeliveryFee)}`}
            </p>
          </div>
        </Link>
        {cartBuckets.length > 1 && (
          <button
            type="button"
            onClick={() => clearStoreCart(bucket.storeSlug)}
            className="w-8 h-8 rounded-full hover:bg-[#F3EFEA] text-[#6F6A63] hover:text-[#141414] flex items-center justify-center cursor-pointer"
            aria-label={t.clearCart}
          >
            <Trash2 size={15} strokeWidth={1.6} />
          </button>
        )}
      </div>

      {/* Compact Free Delivery Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-[12px] font-medium text-[#6F6A63]">
          <Gift size={14} strokeWidth={1.7} className="shrink-0 text-[#141414]" />
          <span className={remainingForFree === 0 || qalaPlusActive ? 'text-[#15803D] font-semibold' : ''}>
            {qalaPlusActive
              ? t.qalaPlusFreeDelivery
              : remainingForFree === 0
              ? t.freeDeliveryUnlocked
              : t.addMoreForFreeDelivery.replace('{amount}', formatTenge(remainingForFree))}
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-[#EFEAE3] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              remainingForFree === 0 || qalaPlusActive ? 'bg-[#16A34A]' : 'bg-[#141414]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Items List with Pill Steppers */}
      <div className="divide-y divide-[#F3EFEA]">
        {bucket.items.map((item) => {
          const mods = lang === 'kz' ? item.selectedModifiersKz : item.selectedModifiersRu;
          return (
            <div key={item.key} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={item.image}
                  alt={pickText(lang, item.nameRu, item.nameKz)}
                  loading="lazy"
                  decoding="async"
                  className="w-14 h-14 rounded-[13px] object-cover shrink-0 bg-[#F3EFEA]"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#141414] line-clamp-2 leading-snug">
                    {pickText(lang, item.nameRu, item.nameKz)}
                  </p>
                  {mods && mods.length > 0 && (
                    <p className="text-[11.5px] text-[#6F6A63] leading-snug line-clamp-2 mt-0.5">
                      {mods.join(' • ')}
                    </p>
                  )}
                  {item.comment && (
                    <p className="text-[11.5px] italic text-[#6F6A63] truncate mt-0.5">
                      «{item.comment}»
                    </p>
                  )}
                  <p className="text-[13.5px] font-bold text-[#141414] mt-1">
                    <AnimatedNumber value={item.price * item.quantity} format={formatTenge} />
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center h-8 rounded-full bg-[#F3EFEA] px-1 shrink-0">
                <button
                  type="button"
                  onClick={() => updateItemQuantity(bucket.storeSlug, item.key, -1)}
                  className="w-7 h-7 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center text-[#141414] cursor-pointer transition-colors qala-press"
                  aria-label={item.quantity <= 1 ? (lang === 'kz' ? 'Жою' : 'Удалить') : '-'}
                >
                  {item.quantity <= 1 ? (
                    <Trash2 size={13} strokeWidth={1.75} className="text-[#6F6A63]" />
                  ) : (
                    <Minus size={13} strokeWidth={2} />
                  )}
                </button>
                <AnimatedNumber value={item.quantity} className="w-6 text-center text-[13px] font-bold text-[#141414]" />
                <button
                  type="button"
                  onClick={() => updateItemQuantity(bucket.storeSlug, item.key, 1)}
                  className="w-7 h-7 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center text-[#141414] cursor-pointer transition-colors qala-press"
                  aria-label="+"
                >
                  <Plus size={13} strokeWidth={2} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Quick Upsells */}
      {storeDetail && upsellItems.length > 0 && (
        <div className="pt-2.5 border-t border-[#F3EFEA] space-y-2">
          <p className="text-[12.5px] font-bold text-[#141414]">
            {lang === 'kz' ? 'Тапсырысқа қосу' : 'Добавить к заказу'}
          </p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {upsellItems.map((item) => (
              <div
                key={item.id}
                className="w-[126px] shrink-0 rounded-[14px] bg-[#FAF8F5] p-2 flex flex-col justify-between gap-1.5"
              >
                <div className="space-y-1">
                  <img
                    src={item.image}
                    alt={pickText(lang, item.nameRu, item.nameKz)}
                    className="w-full h-[64px] rounded-[10px] object-cover bg-[#F3EFEA]"
                  />
                  <p className="text-[11.5px] font-semibold text-[#141414] line-clamp-2 leading-tight">
                    {pickText(lang, item.nameRu, item.nameKz)}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  <span className="text-[12px] font-bold text-[#141414]">
                    {formatTenge(item.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => addToCart(storeDetail, item, 1, item.price, [], [])}
                    className="w-7 h-7 rounded-full bg-[#FFFFFF] hover:bg-[#141414] text-[#141414] hover:text-[#FFFFFF] shadow-xs flex items-center justify-center transition-colors cursor-pointer qala-press"
                    aria-label={`Add ${item.nameRu}`}
                  >
                    <Plus size={14} strokeWidth={2} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compact Promocode Row */}
      <div className="space-y-2 pt-2 border-t border-[#F3EFEA]">
        {!promoExpanded ? (
          <button
            type="button"
            onClick={() => setPromoExpanded(true)}
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#FAF8F5] hover:bg-[#F3EFEA] flex items-center justify-between gap-2 text-[13px] font-medium text-[#141414] cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2">
              <Tag size={14} strokeWidth={1.7} className="text-[#6F6A63]" />
              <span>{lang === 'kz' ? 'Промокодыңыз бар ма?' : 'У вас есть промокод?'}</span>
            </span>
            <span className="text-[12px] font-semibold text-[#6F6A63]">
              {lang === 'kz' ? 'Енгізу' : 'Ввести'}
            </span>
          </button>
        ) : (
          <div className="flex gap-2 qala-animate-in">
            <div className="relative flex-1">
              <Tag
                size={15}
                strokeWidth={1.6}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]"
              />
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder={lang === 'kz' ? 'Промокод' : 'Промокод'}
                className="qala-input !pl-9 py-2 text-[13.5px]"
              />
            </div>
            <button
              type="button"
              disabled={validating || !promoInput.trim()}
              onClick={applyPromo}
              className="qala-btn-secondary px-3.5 py-2 text-[13px] font-semibold"
            >
              {t.apply}
            </button>
          </div>
        )}
        {promoError && (
          <p className="text-[12px] text-[#DC2626] flex items-center gap-1">
            <AlertCircle size={13} strokeWidth={1.75} />
            <span>{promoError}</span>
          </p>
        )}
        {promoSuccess && !promoError && (
          <p className="text-[12px] text-[#16A34A] flex items-center gap-1">
            <CheckCircle2 size={13} strokeWidth={1.75} />
            <span>{promoSuccess}</span>
          </p>
        )}
      </div>

      {/* Individual Checkout CTA per Store Card */}
      {!hideCheckoutCta && (
        <div className="pt-1">
          {remainingForMinOrder > 0 ? (
            <button type="button" disabled className="qala-btn-primary w-full py-3 text-[13.5px]">
              {t.minOrderNotice.replace('{amount}', formatTenge(remainingForMinOrder))}
            </button>
          ) : (
            <button
              type="button"
              id={`checkout-store-${bucket.storeSlug}-btn`}
              onClick={() => onCheckoutClick(bucket.storeSlug)}
              className="qala-btn-primary w-full py-3.5 text-[14px] flex items-center justify-between px-4"
            >
              <span>{t.proceedToCheckout}</span>
              <span>{formatTenge(Math.max(0, subtotal - discount + effectiveDeliveryFee))}</span>
            </button>
          )}
          <p className="text-[11px] text-[#6F6A63] text-center mt-2 leading-snug">
            {lang === 'kz' ? 'Тапсырыс бере отырып, ' : 'Оформляя заказ, вы принимаете условия '}
            <Link href="/offer" target="_blank" rel="noopener noreferrer" className="underline font-semibold text-[#141414]">
              {lang === 'kz' ? 'жария офертамен' : 'публичной оферты QALA'}
            </Link>
            {lang === 'kz' ? ' келісесіз' : ''}
          </p>
        </div>
      )}
    </div>
  );
}

export function MultiCartView({
  lang,
  onAfterNavigate,
  hideSingleCheckoutCta = false,
}: {
  lang: Lang;
  onAfterNavigate?: () => void;
  hideSingleCheckoutCta?: boolean;
}) {
  const t = getDict(lang);
  const router = useRouter();
  const { cartBuckets, user, openAuthModal } = useQala();

  const handleCheckout = (storeSlug: string) => {
    const targetUrl = `/${lang}/checkout?store=${encodeURIComponent(storeSlug)}`;
    onAfterNavigate?.();
    // Section 5.8: Guest cart building allowed; login requested only when proceeding to checkout or profile
    if (!user) {
      openAuthModal(targetUrl);
      return;
    }
    router.push(targetUrl);
  };

  if (cartBuckets.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title={t.emptyCartTitle}
        description={t.emptyCartDesc}
        ctaLabel={t.backToCatalog}
        ctaHref={`/${lang}/categories`}
        onAction={onAfterNavigate}
      />
    );
  }

  return (
    <div className="space-y-4">
      {cartBuckets.length > 1 && (
        <div className="p-3 rounded-[12px] bg-[#F3EFEA] text-[12.5px] text-[#6F6A63] leading-snug">
          {t.multiCartNote}
        </div>
      )}
      {cartBuckets.map((bucket) => (
        <StoreBucketCard
          key={bucket.storeSlug}
          bucket={bucket}
          lang={lang}
          onCheckoutClick={handleCheckout}
          hideCheckoutCta={Boolean(hideSingleCheckoutCta && cartBuckets.length === 1)}
        />
      ))}
    </div>
  );
}
