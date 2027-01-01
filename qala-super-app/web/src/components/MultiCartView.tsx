'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Gift, MapPin, Minus, Plus, ShoppingBag, Star, Trash2, Tag, CheckCircle2, AlertCircle, X } from 'lucide-react';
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
  const [promoExpanded, setPromoExpanded] = useState(false);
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
  const totalCount = bucket.items.reduce((s, item) => s + item.quantity, 0);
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
  const finalTotal = Math.max(0, subtotal - discount + effectiveDeliveryFee);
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
        setPromoExpanded(false);
      }
    } catch {
      setPromoError('Ошибка проверки промокода');
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* 1. Store & Items Card */}
      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 shadow-[var(--shadow-soft)] space-y-3.5">
        {/* Store Header */}
        <div className="flex items-start justify-between gap-2.5 pb-2.5 border-b border-[#F3EFEA]">
          <Link
            href={`/${lang}/store/${bucket.storeSlug}`}
            className="min-w-0 group"
          >
            <h3 className="text-[17px] font-bold text-[#141414] truncate group-hover:underline leading-tight">
              {pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}
            </h3>
            <p className="text-[12px] text-[#6F6A63] mt-0.5 truncate">
              {storeDetail?.addressRu
                ? `${pickText(lang, storeDetail.addressRu, storeDetail.addressKz)} • ${pickText(lang, storeDetail.cuisineRu, storeDetail.cuisineKz)}`
                : `${bucket.etaMin}–${bucket.etaMax} ${t.deliveryMin} • ${
                    effectiveDeliveryFee === 0 ? t.freeDelivery : `${t.deliveryFrom} ${formatTenge(effectiveDeliveryFee)}`
                  }`}
            </p>
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            {storeDetail?.rating && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF9C3] text-[#A16207] text-[12px] font-bold qala-nums">
                <Star size={11} className="fill-[#F59E0B] text-[#F59E0B]" />
                <span>{storeDetail.rating.toFixed(1)}</span>
              </span>
            )}
            {cartBuckets.length > 1 && (
              <button
                type="button"
                onClick={() => clearStoreCart(bucket.storeSlug)}
                className="w-7 h-7 rounded-full hover:bg-[#F3EFEA] text-[#6F6A63] hover:text-[#141414] flex items-center justify-center cursor-pointer"
                aria-label={t.clearCart}
              >
                <Trash2 size={14} strokeWidth={1.6} />
              </button>
            )}
          </div>
        </div>

        {/* Items List with Pill Steppers */}
        <div className="divide-y divide-[#F3EFEA]">
          {bucket.items.map((item) => {
            const mods = lang === 'kz' ? item.selectedModifiersKz : item.selectedModifiersRu;
            return (
              <div key={item.key} className="py-3 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.image}
                    alt={pickText(lang, item.nameRu, item.nameKz)}
                    loading="lazy"
                    decoding="async"
                    className="w-15 h-15 rounded-[12px] object-cover shrink-0 bg-[#F3EFEA]"
                  />
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#141414] line-clamp-2 leading-snug">
                      {pickText(lang, item.nameRu, item.nameKz)}
                    </p>
                    {mods && mods.length > 0 ? (
                      <p className="text-[12px] text-[#6F6A63] leading-snug line-clamp-2 mt-0.5">
                        {mods.join(' • ')}
                      </p>
                    ) : (item.weightRu || item.weightKz) ? (
                      <p className="text-[12px] text-[#6F6A63] mt-0.5">
                        {pickText(lang, item.weightRu || '', item.weightKz || '')}
                      </p>
                    ) : null}
                    {item.comment && (
                      <p className="text-[12px] italic text-[#6F6A63] truncate mt-0.5">
                        «{item.comment}»
                      </p>
                    )}
                    <p className="text-[14px] font-bold text-[#141414] mt-1 qala-nums">
                      <AnimatedNumber value={item.price * item.quantity} format={formatTenge} />
                    </p>
                  </div>
                </div>

                <div className="inline-flex items-center h-8 rounded-full bg-[#FAF8F5] border border-[#ECE6DE] px-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateItemQuantity(bucket.storeSlug, item.key, -1)}
                    className="w-6 h-6 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center text-[#141414] cursor-pointer transition-colors qala-press"
                    aria-label={item.quantity <= 1 ? (lang === 'kz' ? 'Жою' : 'Удалить') : '−'}
                  >
                    {item.quantity <= 1 ? (
                      <Trash2 size={12} strokeWidth={1.75} className="text-[#6F6A63]" />
                    ) : (
                      <Minus size={13} strokeWidth={2} />
                    )}
                  </button>
                  <AnimatedNumber value={item.quantity} className="w-6 text-center text-[13px] font-bold text-[#141414] qala-nums" />
                  <button
                    type="button"
                    onClick={() => updateItemQuantity(bucket.storeSlug, item.key, 1)}
                    className="w-6 h-6 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center text-[#141414] cursor-pointer transition-colors qala-press"
                    aria-label="+"
                  >
                    <Plus size={13} strokeWidth={2} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Free Delivery Progress */}
        {remainingForFree > 0 && !qalaPlusActive && (
          <div className="pt-2.5 border-t border-[#F3EFEA] space-y-1.5">
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#6F6A63]">
              <Gift size={13} strokeWidth={1.7} className="shrink-0 text-[#EAB308]" />
              <span>{t.addMoreForFreeDelivery.replace('{amount}', formatTenge(remainingForFree))}</span>
            </div>
            <div className="h-1 w-full rounded-full bg-[#EFEAE3] overflow-hidden">
              <div
                className="w-full h-full rounded-full bg-[#141414] origin-left transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)]"
                style={{ transform: `scaleX(${Math.min(1, Math.max(0, progressPct / 100))})` }}
              />
            </div>
          </div>
        )}

        {/* Compact Quick Upsells */}
        {storeDetail && upsellItems.length > 0 && (
          <div className="pt-2.5 border-t border-[#F3EFEA] space-y-2">
            <p className="text-[13px] font-bold text-[#141414]">
              {lang === 'kz' ? 'Тапсырысқа қосу' : 'Добавить к заказу'}
            </p>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {upsellItems.map((item) => (
                <div
                  key={item.id}
                  className="w-[122px] shrink-0 rounded-[16px] bg-[#FAF8F5] border border-[#ECE6DE] p-2 flex flex-col justify-between gap-1.5"
                >
                  <div className="space-y-1">
                    <img
                      src={item.image}
                      alt={pickText(lang, item.nameRu, item.nameKz)}
                      className="w-full h-[62px] rounded-[12px] object-cover bg-[#F3EFEA]"
                    />
                    <p className="text-[12px] font-semibold text-[#141414] line-clamp-2 leading-tight">
                      {pickText(lang, item.nameRu, item.nameKz)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <span className="text-[12px] font-bold text-[#141414] qala-nums">
                      {formatTenge(item.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(storeDetail, item, 1, item.price, [], [])}
                      className="w-7 h-7 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer qala-press"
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
      </div>

      {/* 2. Separate Promocode Card */}
      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 shadow-[var(--shadow-soft)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-[15px] font-bold text-[#141414]">
            {lang === 'kz' ? 'Промокод' : 'Промокод'}
          </h4>
          {!bucket.promoCode && !promoExpanded && (
            <button
              type="button"
              onClick={() => setPromoExpanded(true)}
              className="text-[13px] font-semibold text-[#A16207] hover:underline cursor-pointer"
            >
              {lang === 'kz' ? '+ Енгізу' : '+ Ввести'}
            </button>
          )}
        </div>

        {bucket.promoCode ? (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2.5 py-1 rounded-[8px] bg-[#EAB308] text-[#FFFFFF] text-[12px] font-bold tracking-wide">
                {bucket.promoCode}
              </span>
              <span className="text-[12px] text-[#16A34A] font-medium flex items-center gap-1 truncate">
                <CheckCircle2 size={13} strokeWidth={2} className="shrink-0" />
                <span className="truncate">{promoSuccess || (lang === 'kz' ? 'Қолданылды' : 'Применён')}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {discount > 0 && (
                <span className="text-[13px] font-bold text-[#A16207] qala-nums">
                  −{formatTenge(discount)}
                </span>
              )}
              <button
                type="button"
                aria-label="Remove promocode"
                onClick={() => {
                  setStorePromo(bucket.storeSlug, '', 0, false);
                  setPromoInput('');
                  setPromoSuccess('');
                }}
                className="w-6 h-6 rounded-full bg-[#F3EFEA] hover:bg-[#E5DFD7] text-[#6F6A63] flex items-center justify-center cursor-pointer"
              >
                <X size={12} strokeWidth={2} />
              </button>
            </div>
          </div>
        ) : promoExpanded ? (
          <div className="space-y-2 qala-animate-in">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag
                  size={14}
                  strokeWidth={1.6}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]"
                />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder={lang === 'kz' ? 'Промокод енгізіңіз' : 'Введите промокод'}
                  className="qala-input !pl-9 py-2 text-[16px] md:text-[14px]"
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
            {promoError && (
              <p className="text-[12px] text-[#DC2626] flex items-center gap-1">
                <AlertCircle size={13} strokeWidth={1.75} />
                <span>{promoError}</span>
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPromoExpanded(true)}
            className="w-full px-3 py-2 rounded-[12px] bg-[#FAF8F5] hover:bg-[#F3EFEA] flex items-center gap-2 text-[13px] text-[#6F6A63] transition-colors cursor-pointer"
          >
            <Tag size={14} strokeWidth={1.7} />
            <span>{lang === 'kz' ? 'Жеңілдік кодын енгізу' : 'Есть промокод? Нажмите, чтобы ввести'}</span>
          </button>
        )}
      </div>

      {/* 3. Separate Totals Breakdown Card */}
      <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 shadow-[var(--shadow-soft)] space-y-2 text-[14px] qala-nums">
        <div className="flex items-center justify-between text-[#141414]">
          <span className="text-[#6F6A63]">
            {lang === 'kz' ? `Тауарлар (${totalCount})` : `Товары (${totalCount})`}
          </span>
          <span className="font-medium">{formatTenge(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-[#6F6A63]">
              {lang === 'kz' ? 'Промокод жеңілдігі' : 'Скидка по промокоду'}{' '}
              {bucket.promoCode && <span className="text-[#A16207] font-semibold">{bucket.promoCode}</span>}
            </span>
            <span className="font-semibold text-[#A16207]">−{formatTenge(discount)}</span>
          </div>
        )}
        <div className="flex items-center justify-between text-[#141414]">
          <span className="text-[#6F6A63]">
            {t.deliveryCost} • {bucket.etaMin}–{bucket.etaMax} {t.deliveryMin}
          </span>
          <span className={effectiveDeliveryFee === 0 ? 'font-semibold text-[#16A34A]' : 'font-medium'}>
            {effectiveDeliveryFee === 0 ? t.freeDelivery : formatTenge(effectiveDeliveryFee)}
          </span>
        </div>
        <div className="h-px bg-[#ECE6DE] my-1" />
        <div className="flex items-center justify-between text-[16px] font-bold text-[#141414] pt-0.5">
          <span>{lang === 'kz' ? 'Барлығы' : 'Итого'}</span>
          <span>{formatTenge(finalTotal)}</span>
        </div>
      </div>

      {/* Individual Checkout CTA per Store Card (when multi-store or standalone /cart page) */}
      {!hideCheckoutCta && (
        <div className="pt-1">
          {remainingForMinOrder > 0 ? (
            <button type="button" disabled className="qala-btn-primary w-full py-3.5 text-[14px]">
              {t.minOrderNotice.replace('{amount}', formatTenge(remainingForMinOrder))}
            </button>
          ) : (
            <button
              type="button"
              id={`checkout-store-${bucket.storeSlug}-btn`}
              onClick={() => onCheckoutClick(bucket.storeSlug)}
              className="qala-btn-primary w-full py-3 px-4 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <span className="text-[15px] font-bold leading-tight qala-nums">
                {lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'} • {formatTenge(finalTotal)}
              </span>
              <span className="text-[12px] font-normal text-[#FFFFFF]/65 leading-tight">
                {lang === 'kz' ? 'Жеткізу' : 'Доставка'} {bucket.etaMin}–{bucket.etaMax} {t.deliveryMin}
              </span>
            </button>
          )}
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
  const { cartBuckets, user, openAuthModal, address, setAddressModalOpen } = useQala();

  const handleCheckout = (storeSlug: string) => {
    const targetUrl = `/${lang}/checkout?store=${encodeURIComponent(storeSlug)}`;
    onAfterNavigate?.();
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
    <div className="space-y-3">
      {/* Delivery Address Pill Card */}
      <button
        type="button"
        onClick={() => setAddressModalOpen(true)}
        className="w-full bg-[#FFFFFF] border border-[#ECE6DE] rounded-[16px] px-3.5 py-2.5 shadow-[var(--shadow-soft)] flex items-center gap-2.5 text-left hover:bg-[#FAF8F5] transition-colors cursor-pointer qala-press"
      >
        <MapPin size={16} strokeWidth={2} className="text-[#EAB308] shrink-0" />
        <span className="text-[13px] font-medium text-[#141414] truncate">
          {lang === 'kz' ? 'Жеткізу' : 'Доставка'}: {address.street} • {address.eta || '15–25'} {t.deliveryMin}
        </span>
      </button>

      {cartBuckets.length > 1 && (
        <div className="p-3 rounded-[16px] bg-[#F3EFEA] text-[13px] text-[#6F6A63] leading-snug">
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
