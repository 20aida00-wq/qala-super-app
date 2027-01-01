'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Gift,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Smartphone,
  Tag,
  Utensils,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { userFetch } from '@/lib/authHeaders';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { EmptyState } from '@/components/EmptyState';
import { formatKzPhoneInput, formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';

function CheckoutInner() {
  const params = useParams<{ lang: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const {
    user,
    openAuthModal,
    address,
    setAddress,
    setAddressModalOpen,
    cartBuckets,
    carts,
    clearStoreCart,
    setStorePromo,
    refreshUser,
    refreshActiveOrders,
  } = useQala();

  const requestedStore = searchParams.get('store') || '';
  const [selectedStoreSlug, setSelectedStoreSlug] = useState(
    requestedStore || cartBuckets[0]?.storeSlug || ''
  );

  useEffect(() => {
    queueMicrotask(() => {
      if (requestedStore && carts[requestedStore]) {
        setSelectedStoreSlug(requestedStore);
      } else if (!carts[selectedStoreSlug] && cartBuckets.length > 0) {
        setSelectedStoreSlug(cartBuckets[0].storeSlug);
      }
    });
  }, [requestedStore, carts, cartBuckets, selectedStoreSlug]);

  // Delivery parameters (Section 5.6)
  const [apartment, setApartment] = useState(address.apartment || '18');
  const [entrance, setEntrance] = useState(address.entrance || '2');
  const [floor, setFloor] = useState(address.floor || '4');
  const [intercom, setIntercom] = useState(address.intercom || '18К');
  const [leaveAtDoor, setLeaveAtDoor] = useState(false);
  const timeSlot = 'asap';
  const [courierComment, setCourierComment] = useState('');
  const [cutleryCount, setCutleryCount] = useState(1);

  // Payment (remember last selected method)
  const [paymentMethod, setPaymentMethod] = useState<'kaspi' | 'kaspi_remote' | 'card' | 'cash'>(() => {
    if (typeof window === 'undefined') return 'kaspi';
    try {
      const saved = localStorage.getItem('qala_last_payment_method');
      if (saved === 'kaspi' || saved === 'kaspi_remote' || saved === 'card' || saved === 'cash') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'kaspi';
  });
  useEffect(() => {
    try {
      localStorage.setItem('qala_last_payment_method', paymentMethod);
    } catch {
      // ignore
    }
  }, [paymentMethod]);

  const [useBonuses, setUseBonuses] = useState(false);

  // Gift / Order for another person (flowers only)
  const [isFlowerStore, setIsFlowerStore] = useState(false);
  const [forAnotherPerson, setForAnotherPerson] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [hidePrice, setHidePrice] = useState(true);
  const [giftCardText, setGiftCardText] = useState('');

  // Promocode
  const bucket = carts[selectedStoreSlug] || cartBuckets[0];
  const [promoInput, setPromoInput] = useState(bucket?.promoCode || '');
  const [promoMsg, setPromoMsg] = useState('');
  const [promoErr, setPromoErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const submitErrRef = useRef<HTMLDivElement | null>(null);
  const [offerAccepted, setOfferAccepted] = useState(false);
  const [storeKaspiPayUrl, setStoreKaspiPayUrl] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [storeAddress, setStoreAddress] = useState('');
  const [cashAllowed, setCashAllowed] = useState(true);
  const [cashReason, setCashReason] = useState('');

  // Compact pro-delivery disclosure states
  const hasSavedAddress = Boolean(address.street && address.street.trim().length > 0);
  const [showAddressDetails, setShowAddressDetails] = useState(false);
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [showOrderItems, setShowOrderItems] = useState(false);
  const [showPromoBox, setShowPromoBox] = useState(Boolean(bucket?.promoCode));
  const [shakeOffer, setShakeOffer] = useState(false);
  const [shakePromo, setShakePromo] = useState(false);
  const [orderSuccessAnim, setOrderSuccessAnim] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    id: string;
    orderNumber: string;
    storeSlug: string;
    storeName: string;
    total: number;
    etaMin: number;
    etaMax: number;
    fulfillmentType: 'delivery' | 'pickup';
    addressText: string;
    itemsCount: number;
    bonusEarned: number;
  } | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const hapticTap = (ms = 10) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore
      }
    }
  };

  const handleSmartBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(bucket ? `/${lang}/store/${bucket.storeSlug}` : `/${lang}`);
  };

  useEffect(() => {
    let active = true;
    const phone = user?.phone;
    if (!phone) return;
    fetch(`/api/v1/users/cash-eligibility?phone=${encodeURIComponent(phone)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const ok = data.cashAllowed !== false;
        setCashAllowed(ok);
        setCashReason(String(data.reasonRu || ''));
        if (!ok) {
          setPaymentMethod((prev) => (prev === 'cash' ? 'kaspi' : prev));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.phone]);

  const currentStoreSlug = bucket?.storeSlug || '';
  useEffect(() => {
    let active = true;
    if (!currentStoreSlug) {
      Promise.resolve().then(() => {
        if (active) {
          setIsFlowerStore(false);
          setStoreKaspiPayUrl('');
          setStoreAddress('');
        }
      });
      return () => {
        active = false;
      };
    }
    fetch(`/api/v1/stores/${encodeURIComponent(currentStoreSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const cat = String(data?.categorySlug || '').toLowerCase();
        setIsFlowerStore(cat === 'flowers');
        setStoreKaspiPayUrl(String(data?.legalInfo?.kaspiPayUrl || '').trim());
        setStoreAddress(String(data?.addressRu || '').trim());
      })
      .catch(() => {
        if (active) {
          setIsFlowerStore(false);
          setStoreKaspiPayUrl('');
          setStoreAddress('');
        }
      });
    return () => {
      active = false;
    };
  }, [currentStoreSlug]);

  useEffect(() => {
    queueMicrotask(() => {
      setApartment(address.apartment || '');
      setEntrance(address.entrance || '');
      setFloor(address.floor || '');
      setIntercom(address.intercom || '');
    });
  }, [address]);

  const finishAndOpenTracking = () => {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    if (confirmedOrder) {
      clearStoreCart(confirmedOrder.storeSlug);
      router.push(`/${lang}/orders/${confirmedOrder.id}`);
    } else {
      router.push(`/${lang}/orders`);
    }
  };

  if (orderSuccessAnim) {
    return (
      <div className="fixed inset-0 z-[120] bg-[#FAF8F5] flex items-center justify-center p-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))] overflow-y-auto qala-page-enter">
        {/* Soft warm golden ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[360px] h-[360px] rounded-full bg-[#EAB308]/14 blur-3xl"
        />

        <div className="relative w-full max-w-[380px] bg-[#FFFFFF] border border-[#ECE6DE] rounded-[28px] p-6 sm:p-7 shadow-[0_24px_60px_-24px_rgba(20,20,20,0.18)] space-y-5 qala-animate-in">
          {/* Animated Emblem */}
          <div className="flex flex-col items-center text-center pt-1">
            <div className="relative w-[84px] h-[84px] flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-[#EAB308]/25 qala-success-ring" />
              <span className="absolute inset-1.5 rounded-full bg-[#FEF9C3] border border-[#EAB308]/30" />
              <div className="relative w-[64px] h-[64px] rounded-full bg-[#EAB308] text-[#FFFFFF] flex items-center justify-center shadow-[0_12px_28px_-8px_rgba(234,179,8,0.65)] qala-success-pop">
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M8.5 16.5L13.8 21.8L23.8 10.8"
                    stroke="#FFFFFF"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="qala-check-draw"
                  />
                </svg>
              </div>
            </div>

            {confirmedOrder?.orderNumber && (
              <span className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[12px] font-bold tracking-wide qala-nums shadow-2xs">
                <span>{lang === 'kz' ? 'Тапсырыс' : 'Заказ'} {confirmedOrder.orderNumber}</span>
              </span>
            )}

            <h2 className="mt-3 text-[24px] font-extrabold text-[#141414] tracking-[-0.025em] leading-tight">
              {lang === 'kz' ? 'Бәрі сәтті өтті!' : 'Всё получилось!'}
            </h2>
            <p className="mt-1.5 text-[14px] text-[#6F6A63] leading-relaxed">
              {confirmedOrder?.storeName
                ? lang === 'kz'
                  ? `«${confirmedOrder.storeName}» тапсырысыңызды қабылдады`
                  : `«${confirmedOrder.storeName}» уже получил ваш заказ`
                : lang === 'kz'
                ? 'Тапсырысыңыз мейрамханаға жіберілді'
                : 'Заказ уже отправлен в заведение'}
            </p>
          </div>

          {/* Order Receipt Summary Block */}
          {confirmedOrder && (
            <div className="rounded-[20px] bg-[#FAF8F5] border border-[#ECE6DE] p-4 space-y-3 text-[13.5px]">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[#6F6A63]">
                  <Clock size={15} strokeWidth={1.85} className="text-[#141414] shrink-0" />
                  <span>
                    {confirmedOrder.fulfillmentType === 'pickup'
                      ? lang === 'kz'
                        ? 'Өзі алып кету'
                        : 'Самовывоз'
                      : lang === 'kz'
                      ? 'Жеткізу уақыты'
                      : 'Время доставки'}
                  </span>
                </span>
                <span className="font-bold text-[#141414] qala-nums">
                  {confirmedOrder.fulfillmentType === 'pickup'
                    ? lang === 'kz'
                      ? '15–20 мин'
                      : '15–20 мин'
                    : `${confirmedOrder.etaMin}–${confirmedOrder.etaMax} ${t.deliveryMin}`}
                </span>
              </div>

              {confirmedOrder.addressText && (
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-[#6F6A63] shrink-0">
                    <MapPin size={15} strokeWidth={1.85} className="text-[#141414] shrink-0" />
                    <span>{lang === 'kz' ? 'Мекенжай' : 'Адрес'}</span>
                  </span>
                  <span className="font-semibold text-[#141414] text-right line-clamp-1">
                    {confirmedOrder.addressText}
                  </span>
                </div>
              )}

              <div className="pt-2.5 border-t border-[#ECE6DE] flex items-center justify-between gap-2">
                <span className="text-[#6F6A63] font-medium">
                  {lang === 'kz' ? 'Жиыны' : 'Итого'} ({confirmedOrder.itemsCount})
                </span>
                <div className="flex items-center gap-2">
                  {confirmedOrder.bonusEarned > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FEF9C3] border border-[#EAB308]/40 text-[#92400E] text-[11px] font-bold qala-nums">
                      +{formatTenge(confirmedOrder.bonusEarned)}
                    </span>
                  )}
                  <span className="text-[16px] font-extrabold text-[#141414] qala-nums">
                    {formatTenge(confirmedOrder.total)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Instant Action CTA + Smooth Auto-Redirect Bar */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={finishAndOpenTracking}
              className="w-full h-12 rounded-full bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_12px_24px_-10px_rgba(20,20,20,0.5)] cursor-pointer qala-press"
            >
              <span>{lang === 'kz' ? 'Тапсырысты қадағалау' : 'Отследить заказ'}</span>
              <ChevronRight size={18} strokeWidth={2.1} />
            </button>

            <div className="space-y-1.5">
              <div className="h-1 w-full rounded-full bg-[#EFEAE3] overflow-hidden">
                <div className="h-full w-full rounded-full bg-[#EAB308] qala-progress-fill" />
              </div>
              <p className="text-center text-[11.5px] text-[#8C867E]">
                {lang === 'kz'
                  ? 'Қадағалау экранына автоматты түрде өтудеміз...'
                  : 'Автоматически переходим к отслеживанию...'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!bucket) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5]">
        <div className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/95 backdrop-blur-xl border-b border-[#ECE6DE]">
          <div className="qala-container h-14 flex items-center gap-3">
            <button
              type="button"
              onClick={handleSmartBack}
              className="qala-icon-btn shrink-0"
              aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
            >
              <ChevronLeft size={20} strokeWidth={2} />
            </button>
            <h1 className="text-[18px] font-bold text-[#141414]">{t.checkoutTitle}</h1>
          </div>
        </div>
        <div className="qala-container py-10 !max-w-2xl">
          <EmptyState
            icon={ShoppingBag}
            title={t.emptyCartTitle}
            description={t.emptyCartDesc}
            ctaLabel={t.backToCatalog}
            ctaHref={`/${lang}`}
          />
        </div>
      </div>
    );
  }

  const subtotal = bucket.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const qalaPlusActive = Boolean(user?.qalaPlusActive);
  const effectiveDeliveryFee =
    fulfillmentType === 'pickup' || qalaPlusActive || bucket.promoFreeDelivery || subtotal >= (bucket.freeDeliveryFrom || 4000)
      ? 0
      : bucket.deliveryFee;
  const discount = bucket.promoDiscount || 0;
  const serviceFee = 0;
  const maxBonusDeductible = Math.max(0, subtotal - discount);
  const bonusUsed =
    useBonuses && user ? Math.min(user.bonusBalance, maxBonusDeductible) : 0;
  const total = Math.max(0, subtotal - discount - bonusUsed + effectiveDeliveryFee + serviceFee);
  const LARGE_ORDER_PREPAY_THRESHOLD = 15000;
  const isLargeOrder = total >= LARGE_ORDER_PREPAY_THRESHOLD;
  const effectivePaymentMethod: 'kaspi' | 'kaspi_remote' | 'card' | 'cash' =
    isLargeOrder &&
    (paymentMethod === 'cash' || paymentMethod === 'card' || (paymentMethod === 'kaspi' && !storeKaspiPayUrl))
      ? 'kaspi_remote'
      : paymentMethod;

  const handleValidatePromo = async () => {
    setPromoErr('');
    setPromoMsg('');
    if (!promoInput.trim()) return;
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
        setPromoErr(pickText(lang, data.errorRu, data.errorKz));
        setStorePromo(bucket.storeSlug, '', 0, false);
        setShakePromo(true);
        setTimeout(() => setShakePromo(false), 450);
        hapticTap(20);
      } else {
        setStorePromo(bucket.storeSlug, data.code, data.discount, Boolean(data.freeDelivery));
        setPromoMsg(pickText(lang, data.descriptionRu, data.descriptionKz));
        hapticTap(10);
      }
    } catch {
      setPromoErr('Ошибка проверки промокода');
      setShakePromo(true);
      setTimeout(() => setShakePromo(false), 450);
    }
  };

  const handlePlaceOrder = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    const showValidationErr = (msg: string) => {
      setSubmitErr(msg);
      setTimeout(() => submitErrRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    };

    if (fulfillmentType === 'delivery' && !address.inZone) {
      showValidationErr(t.outOfZoneWarning);
      return;
    }

    if (!offerAccepted) {
      setShakeOffer(true);
      setTimeout(() => setShakeOffer(false), 450);
      hapticTap(20);
      showValidationErr(
        lang === 'kz'
          ? 'Тапсырыс беру алдында жария офертамен келісіңіз'
          : 'Для оформления заказа подтвердите согласие с публичной офертой'
      );
      return;
    }

    if (isFlowerStore && forAnotherPerson && (!recipientName.trim() || !recipientPhone.trim())) {
      showValidationErr(
        lang === 'kz'
          ? 'Алушының аты мен телефонын енгізіңіз'
          : 'Укажите имя и телефон получателя подарка'
      );
      return;
    }

    setSubmitErr('');
    setSubmitting(true);
    const updatedAddr = {
      ...address,
      apartment,
      entrance,
      floor,
      intercom,
    };
    setAddress(updatedAddr);

    let finalComment = courierComment.trim();
    if (isFlowerStore && forAnotherPerson) {
      const parts: string[] = [
        `🎁 ПОДАРОК / ПОЛУЧАТЕЛЬ: ${recipientName.trim()} (${recipientPhone.trim()})`,
      ];
      if (hidePrice) parts.push('Скрыть цену и чек от получателя');
      if (giftCardText.trim()) parts.push(`Открытка: «${giftCardText.trim()}»`);
      finalComment = [parts.join(' · '), finalComment].filter(Boolean).join('\n');
    }

    try {
      const res = await userFetch('/api/v1/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userPhone: user.phone,
          userName: user.fullName,
          storeSlug: bucket.storeSlug,
          fulfillmentType,
          items: bucket.items.map((it) => ({
            productId: it.productId,
            nameRu: it.nameRu,
            nameKz: it.nameKz,
            price: it.price,
            quantity: it.quantity,
            image: it.image,
            selectedModifiers: it.selectedModifiersRu,
          })),
          promoCode: bucket.promoCode || '',
          useBonuses,
          paymentMethod: effectivePaymentMethod,
          paymentStatus:
            effectivePaymentMethod === 'kaspi_remote' || (effectivePaymentMethod === 'kaspi' && storeKaspiPayUrl)
              ? 'awaiting_verification'
              : 'pay_on_delivery',
          address: updatedAddr,
          leaveAtDoor: fulfillmentType === 'delivery' ? leaveAtDoor : false,
          deliveryTimeSlot: timeSlot,
          courierComment: finalComment,
          cutleryCount,
        }),
      });

      let data: { id?: string; orderNumber?: string; total?: number; error?: string } = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok) {
        if (res.status === 401) {
          openAuthModal();
        }
        showValidationErr(data.error || `Не удалось оформить заказ (${res.status})`);
      } else {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate([15, 30, 15]);
          } catch {
            // ignore
          }
        }
        if (fulfillmentType === 'delivery') {
          setAddress({ ...address, apartment, entrance, floor, intercom });
        }
        const placedStoreSlug = bucket.storeSlug;
        const placedOrderId = String(data.id || '');
        const placedTotal = Number(data.total ?? total);
        const itemsCount = bucket.items.reduce((sum, it) => sum + it.quantity, 0);
        setConfirmedOrder({
          id: placedOrderId,
          orderNumber: String(data.orderNumber || ''),
          storeSlug: placedStoreSlug,
          storeName: pickText(lang, bucket.storeNameRu, bucket.storeNameKz),
          total: placedTotal,
          etaMin: bucket.etaMin || 20,
          etaMax: bucket.etaMax || 35,
          fulfillmentType,
          addressText:
            fulfillmentType === 'pickup'
              ? storeAddress || (lang === 'kz' ? 'Мекемеден алып кету' : 'Из заведения')
              : updatedAddr.street,
          itemsCount,
          bonusEarned: qalaPlusActive ? Math.round(placedTotal * 0.05) : 0,
        });
        setOrderSuccessAnim(true);
        if (effectivePaymentMethod === 'kaspi' && storeKaspiPayUrl) {
          try {
            window.open(storeKaspiPayUrl, '_blank', 'noopener,noreferrer');
          } catch {
            // Popup blockers on iOS may block async open; tracking page also shows direct Kaspi button
          }
        }
        void refreshUser(user.phone).catch(() => {});
        void refreshActiveOrders().catch(() => {});
        if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = setTimeout(() => {
          clearStoreCart(placedStoreSlug);
          router.push(`/${lang}/orders/${placedOrderId}`);
        }, 2600);
      }
    } catch {
      showValidationErr('Ошибка соединения при оформлении заказа');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF8F5]">
      <div className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/92 backdrop-blur-xl border-b border-[#ECE6DE]">
        <div className="qala-container h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleSmartBack}
              className="qala-icon-btn shrink-0"
              aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
            >
              <ChevronLeft size={19} strokeWidth={2} />
            </button>
            <h1 className="text-[18px] md:text-[20px] font-bold text-[#141414] truncate">{t.checkoutTitle}</h1>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] text-[13px] font-semibold text-[#6F6A63] shadow-[var(--shadow-soft)] shrink-0">
            {pickText(lang, bucket.storeNameRu, bucket.storeNameKz)} • {bucket.etaMin}–{bucket.etaMax} {t.deliveryMin}
          </span>
        </div>
      </div>
      <div className="qala-container py-4 md:py-7 space-y-5">

      {/* Multi-cart switcher if user has items from 2+ establishments */}
      {cartBuckets.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {cartBuckets.map((b) => (
            <button
              key={b.storeSlug}
              type="button"
              onClick={() => {
                setSelectedStoreSlug(b.storeSlug);
                setPromoInput(b.promoCode || '');
              }}
              className={`qala-chip px-4 py-2 text-[13px] ${
                b.storeSlug === bucket.storeSlug ? 'qala-chip-active' : ''
              }`}
            >
              {pickText(lang, b.storeNameRu, b.storeNameKz)} ({b.items.length})
            </button>
          ))}
        </div>
      )}

      {/* Two-Column Desktop Layout (Section 5.6) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Delivery Params & Payment Methods */}
        <div className="lg:col-span-7 space-y-3.5">
          {/* 1. Delivery / Pickup & Address Parameters */}
          <section className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 shadow-[var(--shadow-soft)] space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F3EFEA]">
              <button
                type="button"
                onClick={() => setFulfillmentType('delivery')}
                className={`py-2 rounded-full text-[13px] font-bold transition-colors duration-200 cursor-pointer ${
                  fulfillmentType === 'delivery'
                    ? 'bg-[#FFFFFF] text-[#141414] shadow-xs'
                    : 'text-[#6F6A63] hover:text-[#141414]'
                }`}
              >
                {lang === 'kz' ? 'Жеткізу' : 'Доставка'}
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('pickup')}
                className={`py-2 rounded-full text-[13px] font-bold transition-colors duration-200 cursor-pointer ${
                  fulfillmentType === 'pickup'
                    ? 'bg-[#FFFFFF] text-[#141414] shadow-xs'
                    : 'text-[#6F6A63] hover:text-[#141414]'
                }`}
              >
                {lang === 'kz' ? 'Өзі алып кету • 0 ₸' : 'Самовывоз • 0 ₸'}
              </button>
            </div>

            {fulfillmentType === 'pickup' ? (
              <div className="p-3.5 rounded-[18px] bg-[#F0FDF4] space-y-1">
                <p className="text-[14px] font-bold text-[#15803D]">
                  {lang === 'kz'
                    ? `«${pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}»`
                    : `Заберёте сами • «${pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}»`}
                </p>
                <p className="text-[13px] text-[#141414] flex items-center gap-1.5">
                  <MapPin size={14} strokeWidth={1.8} />
                  <span>{storeAddress || (lang === 'kz' ? 'Абай қ., орталық' : 'г. Абай, центр')}</span>
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F3EFEA]">
                {!address.inZone && (
                  <div className="pb-3">
                    <div className="p-3 rounded-[18px] bg-[#FEF2F2] flex items-center gap-2.5 text-[13px] text-[#DC2626]">
                      <AlertTriangle size={16} strokeWidth={1.75} className="shrink-0" />
                      <span>{t.outOfZoneWarning}</span>
                    </div>
                  </div>
                )}

                {/* Address row */}
                <button
                  type="button"
                  onClick={() => setAddressModalOpen(true)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                      <MapPin size={16} strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-[#141414] truncate">
                        {t.cityAbay}, {address.street}
                      </p>
                      <p className="text-[12px] text-[#6F6A63] truncate">
                        {[
                          apartment ? `${lang === 'kz' ? 'пәтер' : 'кв.'} ${apartment}` : '',
                          entrance ? `${lang === 'kz' ? 'кіреберіс' : 'подъезд'} ${entrance}` : '',
                          floor ? `${floor} ${lang === 'kz' ? 'қабат' : 'эт.'}` : '',
                        ]
                          .filter(Boolean)
                          .join(', ') || (lang === 'kz' ? 'Мекенжайды өзгерту' : 'Изменить адрес')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-[#9C968E] group-hover:text-[#141414] shrink-0" />
                </button>

                {/* Collapsible apartment / entrance / floor / intercom (hidden when address already exists) */}
                {!hasSavedAddress && (
                  <div className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setShowAddressDetails((v) => !v)}
                      className="w-full flex items-center justify-between text-[13px] font-semibold text-[#141414] cursor-pointer"
                    >
                      <span>{lang === 'kz' ? 'Пәтер, кіреберіс, домофон' : 'Кв., подъезд, этаж, домофон'}</span>
                      <span className="text-[12px] text-[#6F6A63] flex items-center gap-1">
                        <span>{showAddressDetails ? (lang === 'kz' ? 'Жасыру' : 'Скрыть') : (lang === 'kz' ? 'Өзгерту' : 'Уточнить')}</span>
                        <ChevronDown size={15} className={`transition-transform ${showAddressDetails ? 'rotate-180' : ''}`} />
                      </span>
                    </button>
                    {showAddressDetails && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 qala-animate-in">
                        <input
                          type="text"
                          value={apartment}
                          onChange={(e) => setApartment(e.target.value)}
                          placeholder={t.apartment}
                          className="qala-input text-[16px] md:text-[13px]"
                        />
                        <input
                          type="text"
                          value={entrance}
                          onChange={(e) => setEntrance(e.target.value)}
                          placeholder={t.entrance}
                          className="qala-input text-[16px] md:text-[13px]"
                        />
                        <input
                          type="text"
                          value={floor}
                          onChange={(e) => setFloor(e.target.value)}
                          placeholder={t.floor}
                          className="qala-input text-[16px] md:text-[13px]"
                        />
                        <input
                          type="text"
                          value={intercom}
                          onChange={(e) => setIntercom(e.target.value)}
                          placeholder={t.intercom}
                          className="qala-input text-[16px] md:text-[13px]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Fixed ASAP delivery time (non-selectable) */}
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Clock size={16} strokeWidth={1.8} className="text-[#6F6A63] shrink-0" />
                    <span className="text-[14px] font-medium text-[#141414] truncate">
                      {t.asap} • {bucket.etaMin}–{bucket.etaMax} {t.deliveryMin}
                    </span>
                  </span>
                </div>

                {/* Leave at door */}
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[14px] font-medium text-[#141414]">{t.leaveAtDoor}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={leaveAtDoor}
                    onClick={() => setLeaveAtDoor((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      leaveAtDoor ? 'bg-[#141414]' : 'bg-[#D7D0C6]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#FFFFFF] transition-transform ${
                        leaveAtDoor ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Cutlery stepper */}
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 text-[14px] font-medium text-[#141414]">
                    <Utensils size={15} strokeWidth={1.8} className="text-[#6F6A63]" />
                    <span>{t.cutlery}</span>
                  </span>
                  <div className="inline-flex items-center h-8 rounded-full bg-[#F3EFEA] px-1">
                    <button
                      type="button"
                      onClick={() => setCutleryCount((c) => Math.max(0, c - 1))}
                      className="w-6 h-6 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={13} strokeWidth={2} />
                    </button>
                    <span className="w-7 text-center text-[13px] font-bold">{cutleryCount}</span>
                    <button
                      type="button"
                      onClick={() => setCutleryCount((c) => Math.min(8, c + 1))}
                      className="w-6 h-6 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={13} strokeWidth={2} />
                    </button>
                  </div>
                </div>

                {/* Courier comment */}
                <div className="pt-2.5">
                  {!showCommentBox && !courierComment ? (
                    <button
                      type="button"
                      onClick={() => setShowCommentBox(true)}
                      className="flex items-center gap-2 text-[13px] font-semibold text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                    >
                      <MessageSquare size={15} strokeWidth={1.8} />
                      <span>{lang === 'kz' ? '+ Курьерге түсініктеме' : '+ Комментарий курьеру'}</span>
                    </button>
                  ) : (
                    <textarea
                      rows={2}
                      value={courierComment}
                      onChange={(e) => setCourierComment(e.target.value)}
                      placeholder={t.courierComment}
                      className="qala-input resize-none text-[16px] md:text-[13px]"
                    />
                  )}
                </div>
              </div>
            )}

            {/* Gift / Order for another person — Flowers only */}
            {isFlowerStore && (
              <div className="rounded-[18px] bg-[#FAF8F5] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                      <Gift size={15} strokeWidth={1.7} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#141414]">
                        {lang === 'kz' ? 'Басқа адамға тапсырыс беремін' : 'Заказываю другому человеку'}
                      </p>
                      <p className="text-[12px] text-[#6F6A63]">
                        {lang === 'kz'
                          ? 'Курьер алушыға қоңырау шалады'
                          : 'Курьер позвонит получателю'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={forAnotherPerson}
                    onClick={() => setForAnotherPerson((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      forAnotherPerson ? 'bg-[#141414]' : 'bg-[#D7D0C6]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#FFFFFF] transition-transform ${
                        forAnotherPerson ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {forAnotherPerson && (
                  <div className="space-y-2.5 pt-1 border-t border-[#ECE6DE]/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      <input
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder={lang === 'kz' ? 'Алушының аты' : 'Имя получателя'}
                        className="qala-input !bg-[#FFFFFF] text-[16px] md:text-[13px]"
                      />
                      <input
                        type="tel"
                        inputMode="tel"
                        maxLength={18}
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(formatKzPhoneInput(e.target.value))}
                        onFocus={() => {
                          if (!recipientPhone) setRecipientPhone('+7 ');
                        }}
                        placeholder="+7 (700) 000-00-00"
                        className="qala-input !bg-[#FFFFFF] text-[16px] md:text-[13px]"
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hidePrice}
                        onChange={(e) => setHidePrice(e.target.checked)}
                        className="w-4 h-4 accent-[#141414] rounded cursor-pointer"
                      />
                      <span className="text-[13px] font-medium text-[#141414]">
                        {lang === 'kz' ? 'Бағасын жасыру' : 'Скрыть цену от получателя'}
                      </span>
                    </label>
                    <textarea
                      rows={2}
                      value={giftCardText}
                      onChange={(e) => setGiftCardText(e.target.value)}
                      placeholder={lang === 'kz' ? 'Ашықхат мәтіні...' : 'Текст открытки...'}
                      className="qala-input !bg-[#FFFFFF] resize-none text-[16px] md:text-[13px]"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Linear Payment Methods */}
          <section className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 shadow-[var(--shadow-soft)] space-y-2.5">
            <h2 className="text-[16px] font-bold text-[#141414]">{t.paymentMethod}</h2>

            <div className="divide-y divide-[#F3EFEA]">
              {/* 1. Kaspi QR on delivery (or direct Pay link if configured) */}
              <button
                type="button"
                disabled={isLargeOrder && !storeKaspiPayUrl}
                onClick={() => {
                  hapticTap(10);
                  setPaymentMethod('kaspi');
                }}
                className={`w-full py-2.5 flex items-center justify-between gap-3 text-left group ${
                  isLargeOrder && !storeKaspiPayUrl
                    ? 'opacity-45 cursor-not-allowed'
                    : 'cursor-pointer qala-press'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${effectivePaymentMethod === 'kaspi' ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#F3EFEA] text-[#141414]'}`}>
                    <QrCode size={18} strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#141414] leading-tight">
                      {storeKaspiPayUrl
                        ? t.kaspiPay
                        : lang === 'kz'
                        ? 'Алған кезде Kaspi QR'
                        : 'Kaspi QR при получении'}
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
                      {storeKaspiPayUrl
                        ? lang === 'kz'
                          ? 'Мекемеге тікелей Kaspi Pay'
                          : 'Прямой перевод заведению'
                        : isLargeOrder
                        ? lang === 'kz'
                          ? '15 000 ₸-ден жоғары тапсырыстар үшін қолжетімсіз'
                          : 'Недоступно для заказов от 15 000 ₸'
                        : fulfillmentType === 'pickup'
                        ? lang === 'kz'
                          ? 'Мекемеде Kaspi QR арқылы'
                          : 'В заведении по Kaspi QR'
                        : lang === 'kz'
                        ? 'Курьерге Kaspi QR арқылы'
                        : 'Курьеру по Kaspi QR'}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
                    effectivePaymentMethod === 'kaspi'
                      ? 'bg-[#141414] ring-4 ring-[#141414]/10'
                      : 'border-2 border-[#D7D0C6] group-hover:border-[#141414]/30'
                  }`}
                >
                  {effectivePaymentMethod === 'kaspi' && <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" />}
                </span>
              </button>

              {/* 2. Remote Kaspi.kz bill to customer phone */}
              <button
                type="button"
                onClick={() => {
                  hapticTap(10);
                  setPaymentMethod('kaspi_remote');
                }}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer group qala-press"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${effectivePaymentMethod === 'kaspi_remote' ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#F3EFEA] text-[#141414]'}`}>
                    <Smartphone size={18} strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#141414] leading-tight">
                      {lang === 'kz' ? 'Kaspi.kz арқылы шот (қашықтан)' : 'Счёт в Kaspi.kz (удалённо)'}
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
                      {lang === 'kz'
                        ? 'Кассир нөміріңізге Kaspi-ден шот жібереді'
                        : 'Кассир выставит счёт в Kaspi на ваш номер'}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
                    effectivePaymentMethod === 'kaspi_remote'
                      ? 'bg-[#141414] ring-4 ring-[#141414]/10'
                      : 'border-2 border-[#D7D0C6] group-hover:border-[#141414]/30'
                  }`}
                >
                  {effectivePaymentMethod === 'kaspi_remote' && <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" />}
                </span>
              </button>

              {/* 3. Card on delivery */}
              <button
                type="button"
                disabled={isLargeOrder}
                onClick={() => {
                  hapticTap(10);
                  setPaymentMethod('card');
                }}
                className={`w-full py-2.5 flex items-center justify-between gap-3 text-left group ${
                  isLargeOrder ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer qala-press'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${effectivePaymentMethod === 'card' ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#F3EFEA] text-[#141414]'}`}>
                    <CreditCard size={18} strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#141414] leading-tight">
                      {lang === 'kz' ? 'Алған кезде картамен' : 'Карта при получении'}
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
                      {isLargeOrder
                        ? lang === 'kz'
                          ? '15 000 ₸-ден жоғары тапсырыстар үшін қолжетімсіз'
                          : 'Недоступно для заказов от 15 000 ₸'
                        : 'POS-терминал • Visa / MC'}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
                    effectivePaymentMethod === 'card'
                      ? 'bg-[#141414] ring-4 ring-[#141414]/10'
                      : 'border-2 border-[#D7D0C6] group-hover:border-[#141414]/30'
                  }`}
                >
                  {effectivePaymentMethod === 'card' && <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" />}
                </span>
              </button>

              {/* 4. Cash on delivery */}
              <button
                type="button"
                disabled={!cashAllowed || isLargeOrder}
                onClick={() => {
                  hapticTap(10);
                  setPaymentMethod('cash');
                }}
                className={`w-full py-2.5 flex items-center justify-between gap-3 text-left group ${
                  !cashAllowed || isLargeOrder ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer qala-press'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${effectivePaymentMethod === 'cash' ? 'bg-[#141414] text-[#FFFFFF]' : 'bg-[#F3EFEA] text-[#141414]'}`}>
                    <Banknote size={18} strokeWidth={1.85} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#141414] leading-tight">
                      {lang === 'kz' ? 'Қолма-қол' : 'Наличные'}
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
                      {isLargeOrder
                        ? lang === 'kz'
                          ? '15 000 ₸-ден жоғары тапсырыстар үшін қолжетімсіз'
                          : 'Недоступно для заказов от 15 000 ₸'
                        : cashAllowed
                        ? fulfillmentType === 'pickup'
                          ? lang === 'kz'
                            ? 'Мекемеде алған кезде'
                            : 'В заведении при получении'
                          : lang === 'kz'
                          ? 'Курьерге алған кезде'
                          : 'Курьеру при получении'
                        : lang === 'kz'
                        ? 'Қолжетімсіз'
                        : 'Недоступно'}
                    </p>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors duration-200 ${
                    effectivePaymentMethod === 'cash'
                      ? 'bg-[#141414] ring-4 ring-[#141414]/10'
                      : 'border-2 border-[#D7D0C6]'
                  }`}
                >
                  {effectivePaymentMethod === 'cash' && <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" />}
                </span>
              </button>
            </div>

            {!cashAllowed && cashReason && (
              <p className="text-[12px] font-medium text-[#DC2626]">⚠ {cashReason}</p>
            )}

            {/* Direct-to-venue payment note (Variant 1) */}
            <div className="p-3 rounded-[16px] bg-[#FAF8F5] border border-[#ECE6DE] text-[12px] text-[#6F6A63] leading-relaxed space-y-1">
              {effectivePaymentMethod === 'kaspi_remote' ? (
                <p>
                  {isLargeOrder
                    ? lang === 'kz'
                      ? 'Ірі тапсырыстар (15 000 ₸ бастап) алдын ала төлеммен рәсімделеді: нөміріңіз кассирге беріледі, ол сізге Kaspi.kz арқылы шот жібереді.'
                      : 'Для крупных заказов (от 15 000 ₸) нужна предоплата: ваш номер передаётся кассиру, и он выставит счёт прямо в Kaspi.kz.'
                    : lang === 'kz'
                    ? 'Тапсырыс рәсімделген соң нөміріңіз кассирге түседі — ол Kaspi.kz-ке шот жібереді, сіз 1 басумен төлейсіз.'
                    : 'Ваш номер телефона передаётся кассиру — он выставит счёт в Kaspi.kz на точную сумму, и вам придёт пуш для оплаты.'}
                </p>
              ) : effectivePaymentMethod === 'kaspi' && storeKaspiPayUrl ? (
                <>
                  <p>
                    {lang === 'kz'
                      ? 'Тапсырыс рәсімделген соң мекеменің Kaspi Pay беті ашылады. Төлем тікелей мекемеге түседі.'
                      : 'После оформления откроется страница Kaspi Pay заведения — оплата уходит напрямую партнёру.'}
                  </p>
                  <p>
                    <a
                      href={storeKaspiPayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#141414] underline"
                    >
                      {lang === 'kz' ? 'Kaspi Pay сілтемесін ашу →' : 'Открыть ссылку Kaspi Pay заведения →'}
                    </a>
                  </p>
                </>
              ) : (
                <p>
                  {lang === 'kz'
                    ? 'Төлем тапсырысты алған кезде тікелей мекемеге (курьерге немесе кассада) жасалады.'
                    : 'Оплата напрямую заведению при получении заказа — без предоплаты на сайте.'}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): Compact Order Summary Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-[76px]">
          <div className="bg-[#FFFFFF] border border-[#ECE6DE] rounded-[22px] p-4 shadow-[var(--shadow-soft)] space-y-3">
            {/* Collapsible Order Items Summary */}
            <button
              type="button"
              onClick={() => setShowOrderItems((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-[#141414]">
                  {lang === 'kz' ? 'Сіздің тапсырысыңыз' : 'Ваш заказ'} • {bucket.items.reduce((s, i) => s + i.quantity, 0)} {lang === 'kz' ? 'дана' : 'поз.'}
                </p>
                <p className="text-[12px] text-[#6F6A63] truncate">
                  {pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}
                </p>
              </div>
              <span className="flex items-center gap-1.5 text-[14px] font-bold text-[#141414] shrink-0 qala-nums">
                <span>{formatTenge(subtotal)}</span>
                <ChevronDown size={16} className={`text-[#6F6A63] transition-transform ${showOrderItems ? 'rotate-180' : ''}`} />
              </span>
            </button>

            {showOrderItems && (
              <div className="divide-y divide-[#F3EFEA] max-h-[200px] overflow-y-auto pt-1 border-t border-[#F3EFEA] qala-animate-in">
                {bucket.items.map((it) => (
                  <div key={it.key} className="py-2 flex items-start justify-between gap-3 text-[13px]">
                    <span className="text-[#141414]">
                      <span className="font-bold">{it.quantity} ×</span> {pickText(lang, it.nameRu, it.nameKz)}
                    </span>
                    <span className="font-semibold text-[#141414] shrink-0 qala-nums">
                      {formatTenge(it.price * it.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Collapsible Promocode */}
            <div className="pt-2 border-t border-[#F3EFEA]">
              {!showPromoBox && !bucket.promoCode ? (
                <button
                  type="button"
                  onClick={() => setShowPromoBox(true)}
                  className="flex items-center gap-2 text-[13px] font-semibold text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                >
                  <Tag size={14} strokeWidth={1.8} />
                  <span>{lang === 'kz' ? '+ Промокод енгізу' : '+ У меня есть промокод'}</span>
                </button>
              ) : (
                <div className={`space-y-1.5 ${shakePromo ? 'qala-shake' : ''}`}>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag
                        size={14}
                        strokeWidth={1.6}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6F6A63]"
                      />
                      <input
                        id="checkout-promo-input"
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder={t.promoPlaceholder}
                        className="qala-input !pl-9 py-2 text-[16px] md:text-[13px]"
                      />
                    </div>
                    <button
                      type="button"
                      id="checkout-apply-promo-btn"
                      onClick={handleValidatePromo}
                      className="qala-btn-secondary px-3.5 py-2 text-[13px] font-semibold rounded-[12px]"
                    >
                      {t.apply}
                    </button>
                  </div>
                  {promoErr && <p className="text-[12px] text-[#DC2626] font-medium">{promoErr}</p>}
                  {(promoMsg || bucket.promoCode) && !promoErr && (
                    <p className="text-[12px] text-[#B45309] font-semibold flex items-center gap-1">
                      <CheckCircle2 size={13} strokeWidth={2} />
                      <span>{promoMsg || `Промокод ${bucket.promoCode} активен`}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Clean Totals Breakdown */}
            <div className="space-y-1.5 pt-2.5 border-t border-[#F3EFEA] text-[14px] qala-nums">
              <div className="flex justify-between text-[#6F6A63]">
                <span>{t.itemsTotal}</span>
                <span className="text-[#141414] font-medium">{formatTenge(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#B45309]">
                  <span>{t.discountLabel}</span>
                  <span className="font-semibold">−{formatTenge(discount)}</span>
                </div>
              )}
              {bonusUsed > 0 && (
                <div className="flex justify-between text-[#B45309]">
                  <span>{t.bonusesDeducted}</span>
                  <span className="font-semibold">−{formatTenge(bonusUsed)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6F6A63]">
                <span>{t.deliveryCost}</span>
                <span className="text-[#141414] font-medium">
                  {effectiveDeliveryFee === 0 ? '0 ₸' : formatTenge(effectiveDeliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-[#6F6A63]">
                <span>{t.serviceFee}</span>
                <span className={serviceFee === 0 ? 'text-[#B45309] font-semibold' : 'text-[#141414] font-medium'}>
                  {serviceFee === 0 ? '0 ₸' : formatTenge(serviceFee)}
                </span>
              </div>
              <div className="flex justify-between text-[18px] font-bold text-[#141414] pt-2 border-t border-[#F3EFEA]">
                <span>{t.totalToPay}</span>
                <AnimatedNumber value={total} format={formatTenge} />
              </div>
            </div>

            {/* Lightweight Offer Checkbox + Sticky Pay Button */}
            <div ref={submitErrRef} className="space-y-2 pt-1">
              {submitErr && (
                <p className="text-[13px] text-[#DC2626] font-semibold">{submitErr}</p>
              )}

              <label
                className={`flex items-start gap-2 cursor-pointer text-[12px] leading-snug ${
                  shakeOffer ? 'qala-shake' : ''
                } ${submitErr && !offerAccepted ? 'text-[#DC2626]' : 'text-[#6F6A63]'}`}
              >
                <input
                  type="checkbox"
                  checked={offerAccepted}
                  onChange={(e) => {
                    setOfferAccepted(e.target.checked);
                    if (e.target.checked) setSubmitErr('');
                  }}
                  className="w-4 h-4 mt-0.5 accent-[#141414] rounded shrink-0 cursor-pointer"
                />
                <span>
                  {lang === 'kz' ? 'Мен ' : 'Я согласен с условиями '}
                  <Link
                    href="/offer"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="font-semibold underline text-[#141414]"
                  >
                    {lang === 'kz' ? 'жария офертамен' : 'публичной оферты'}
                  </Link>
                  {lang === 'kz' ? ' келісемін' : ' и обработки данных'}
                </span>
              </label>
            </div>

            <div className="sticky bottom-0 z-20 -mx-4 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-[#FFFFFF]/95 backdrop-blur border-t border-[#ECE6DE] lg:static lg:mx-0 lg:p-0 lg:border-0 lg:bg-transparent">
              <button
                type="button"
                id="checkout-pay-submit-btn"
                disabled={submitting || orderSuccessAnim}
                onClick={handlePlaceOrder}
                className="qala-btn-primary w-full py-3.5 !rounded-full text-[15px] font-bold flex items-center justify-between px-5 disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {submitting
                    ? lang === 'kz'
                      ? 'Рәсімделуде...'
                      : 'Оформляем...'
                    : effectivePaymentMethod === 'kaspi_remote'
                    ? lang === 'kz'
                      ? 'Тапсырыс беріп, Kaspi-ге шот алу'
                      : 'Оформить и получить счёт в Kaspi'
                    : effectivePaymentMethod === 'kaspi' && storeKaspiPayUrl
                    ? lang === 'kz'
                      ? 'Тапсырыс беріп, Kaspi-ге өту'
                      : 'Оформить и перейти в Kaspi'
                    : lang === 'kz'
                    ? 'Тапсырыс беру'
                    : 'Оформить заказ'}
                </span>
                <AnimatedNumber value={total} format={formatTenge} />
              </button>
            </div>
          </div>
        </aside>
      </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="qala-container py-8"><div className="h-[340px] qala-skeleton" /></div>}>
      <CheckoutInner />
    </Suspense>
  );
}
