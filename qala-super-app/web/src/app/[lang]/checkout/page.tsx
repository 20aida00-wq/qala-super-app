'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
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
  Sparkles,
  Tag,
  Utensils,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { userFetch } from '@/lib/authHeaders';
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
    if (requestedStore && carts[requestedStore]) {
      setSelectedStoreSlug(requestedStore);
    } else if (!carts[selectedStoreSlug] && cartBuckets.length > 0) {
      setSelectedStoreSlug(cartBuckets[0].storeSlug);
    }
  }, [requestedStore, carts, cartBuckets, selectedStoreSlug]);

  // Delivery parameters (Section 5.6)
  const [apartment, setApartment] = useState(address.apartment || '18');
  const [entrance, setEntrance] = useState(address.entrance || '2');
  const [floor, setFloor] = useState(address.floor || '4');
  const [intercom, setIntercom] = useState(address.intercom || '18К');
  const [leaveAtDoor, setLeaveAtDoor] = useState(false);
  const [timeSlot, setTimeSlot] = useState('asap');
  const [courierComment, setCourierComment] = useState('');
  const [cutleryCount, setCutleryCount] = useState(1);

  // Payment & Bonuses
  const [paymentMethod, setPaymentMethod] = useState<'kaspi' | 'card' | 'apple_pay' | 'cash'>('kaspi');
  const [useBonuses, setUseBonuses] = useState(false);
  const [kaspiTimer, setKaspiTimer] = useState(179); // 02:59 QR countdown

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
  const [showAddressDetails, setShowAddressDetails] = useState(false);
  const [showTimeSlots, setShowTimeSlots] = useState(false);
  const [showCommentBox, setShowCommentBox] = useState(false);
  const [showOrderItems, setShowOrderItems] = useState(false);
  const [showPromoBox, setShowPromoBox] = useState(Boolean(bucket?.promoCode));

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
    if (paymentMethod !== 'kaspi') return;
    const id = setInterval(() => {
      setKaspiTimer((prev) => (prev <= 1 ? 179 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [paymentMethod]);

  useEffect(() => {
    setApartment(address.apartment || '');
    setEntrance(address.entrance || '');
    setFloor(address.floor || '');
    setIntercom(address.intercom || '');
  }, [address]);

  if (!bucket) {
    return (
      <div className="min-h-dvh bg-[#FAF8F5]">
        <div className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
          <div className="qala-container h-14 flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="w-9 h-9 rounded-full bg-[#FFFFFF] border border-[#E5DFD7] flex items-center justify-center text-[#141414] hover:border-[#141414] cursor-pointer shrink-0"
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
  const serviceFee = 190;
  const maxBonusDeductible = Math.max(0, subtotal - discount);
  const bonusUsed =
    useBonuses && user ? Math.min(user.bonusBalance, maxBonusDeductible) : 0;
  const total = Math.max(0, subtotal - discount - bonusUsed + effectiveDeliveryFee + serviceFee);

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
      } else {
        setStorePromo(bucket.storeSlug, data.code, data.discount, Boolean(data.freeDelivery));
        setPromoMsg(pickText(lang, data.descriptionRu, data.descriptionKz));
      }
    } catch {
      setPromoErr('Ошибка проверки промокода');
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
          paymentMethod,
          paymentStatus: paymentMethod === 'kaspi' && storeKaspiPayUrl ? 'awaiting_verification' : 'paid',
          address: updatedAddr,
          leaveAtDoor: fulfillmentType === 'delivery' ? leaveAtDoor : false,
          deliveryTimeSlot: timeSlot,
          courierComment: finalComment,
          cutleryCount,
        }),
      });

      let data: { id?: string; error?: string } = {};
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
        clearStoreCart(bucket.storeSlug);
        void refreshUser(user.phone).catch(() => {});
        void refreshActiveOrders().catch(() => {});
        router.push(`/${lang}/orders/${data.id || ''}`);
      }
    } catch {
      showValidationErr('Ошибка соединения при оформлении заказа');
    } finally {
      setSubmitting(false);
    }
  };

  const mm = String(Math.floor(kaspiTimer / 60)).padStart(2, '0');
  const ss = String(kaspiTimer % 60).padStart(2, '0');

  return (
    <div className="min-h-dvh bg-[#FAF8F5]">
      <div className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#EFEAE3]">
        <div className="qala-container h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => router.back()}
              className="w-9 h-9 rounded-full bg-[#FFFFFF] shadow-xs flex items-center justify-center text-[#141414] hover:bg-[#F3EFEA] cursor-pointer shrink-0 transition-colors"
              aria-label={lang === 'kz' ? 'Артқа' : 'Назад'}
            >
              <ChevronLeft size={20} strokeWidth={2.1} />
            </button>
            <h1 className="text-[18px] md:text-[20px] font-bold text-[#141414] truncate">{t.checkoutTitle}</h1>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] text-[12.5px] font-semibold text-[#6F6A63] shadow-xs shrink-0">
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
          <section className="bg-[#FFFFFF] rounded-[22px] p-4 shadow-[0_2px_14px_rgba(20,20,20,0.04)] space-y-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F3EFEA]">
              <button
                type="button"
                onClick={() => setFulfillmentType('delivery')}
                className={`py-2 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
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
                className={`py-2 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
                  fulfillmentType === 'pickup'
                    ? 'bg-[#FFFFFF] text-[#141414] shadow-xs'
                    : 'text-[#6F6A63] hover:text-[#141414]'
                }`}
              >
                {lang === 'kz' ? 'Өзі алып кету • 0 ₸' : 'Самовывоз • 0 ₸'}
              </button>
            </div>

            {fulfillmentType === 'pickup' ? (
              <div className="p-3.5 rounded-[16px] bg-[#F0FDF4] space-y-1">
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
                    <div className="p-3 rounded-[14px] bg-[#FEF2F2] flex items-center gap-2.5 text-[13px] text-[#DC2626]">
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
                      <p className="text-[14.5px] font-semibold text-[#141414] truncate">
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

                {/* Collapsible apartment / entrance / floor / intercom */}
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
                        className="qala-input text-[13px]"
                      />
                      <input
                        type="text"
                        value={entrance}
                        onChange={(e) => setEntrance(e.target.value)}
                        placeholder={t.entrance}
                        className="qala-input text-[13px]"
                      />
                      <input
                        type="text"
                        value={floor}
                        onChange={(e) => setFloor(e.target.value)}
                        placeholder={t.floor}
                        className="qala-input text-[13px]"
                      />
                      <input
                        type="text"
                        value={intercom}
                        onChange={(e) => setIntercom(e.target.value)}
                        placeholder={t.intercom}
                        className="qala-input text-[13px]"
                      />
                    </div>
                  )}
                </div>

                {/* Delivery time row */}
                <div className="py-2.5">
                  <button
                    type="button"
                    onClick={() => setShowTimeSlots((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Clock size={16} strokeWidth={1.8} className="text-[#6F6A63] shrink-0" />
                      <span className="text-[13.5px] font-medium text-[#141414] truncate">
                        {timeSlot === 'asap'
                          ? `${t.asap} • ${bucket.etaMin}–${bucket.etaMax} ${t.deliveryMin}`
                          : `${t.scheduled}: ${timeSlot}`}
                      </span>
                    </span>
                    <span className="text-[12.5px] font-semibold text-[#6F6A63] shrink-0">
                      {lang === 'kz' ? 'Өзгерту' : 'Изменить'}
                    </span>
                  </button>
                  {showTimeSlots && (
                    <div className="flex flex-wrap gap-2 pt-2.5 qala-animate-in">
                      {[
                        { id: 'asap', label: `${t.asap} (${bucket.etaMin}–${bucket.etaMax} ${t.deliveryMin})` },
                        { id: '13:00–13:30', label: '13:00–13:30' },
                        { id: '18:30–19:00', label: '18:30–19:00' },
                      ].map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            setTimeSlot(slot.id);
                            setShowTimeSlots(false);
                          }}
                          className={`qala-chip px-3 py-1.5 text-[12.5px] ${
                            timeSlot === slot.id ? 'qala-chip-active' : ''
                          }`}
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Leave at door */}
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[13.5px] font-medium text-[#141414]">{t.leaveAtDoor}</span>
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
                  <span className="flex items-center gap-2.5 text-[13.5px] font-medium text-[#141414]">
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
                      className="qala-input resize-none text-[13px]"
                    />
                  )}
                </div>
              </div>
            )}

            {/* Gift / Order for another person — Flowers only */}
            {isFlowerStore && (
              <div className="rounded-[16px] bg-[#FAF8F5] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                      <Gift size={15} strokeWidth={1.7} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-[#141414]">
                        {lang === 'kz' ? 'Басқа адамға тапсырыс беремін' : 'Заказываю другому человеку'}
                      </p>
                      <p className="text-[11.5px] text-[#6F6A63]">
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
                  <div className="space-y-2.5 pt-1 border-t border-[#E5DFD7]/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      <input
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder={lang === 'kz' ? 'Алушының аты' : 'Имя получателя'}
                        className="qala-input !bg-[#FFFFFF] text-[13px]"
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
                        className="qala-input !bg-[#FFFFFF] text-[13px]"
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hidePrice}
                        onChange={(e) => setHidePrice(e.target.checked)}
                        className="w-4 h-4 accent-[#141414] rounded cursor-pointer"
                      />
                      <span className="text-[12.5px] font-medium text-[#141414]">
                        {lang === 'kz' ? 'Бағасын жасыру' : 'Скрыть цену от получателя'}
                      </span>
                    </label>
                    <textarea
                      rows={2}
                      value={giftCardText}
                      onChange={(e) => setGiftCardText(e.target.value)}
                      placeholder={lang === 'kz' ? 'Ашықхат мәтіні...' : 'Текст открытки...'}
                      className="qala-input !bg-[#FFFFFF] resize-none text-[13px]"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Compact Payment Methods */}
          <section className="bg-[#FFFFFF] rounded-[22px] p-4 shadow-[0_2px_14px_rgba(20,20,20,0.04)] space-y-3">
            <h2 className="text-[15.5px] font-bold text-[#141414]">{t.paymentMethod}</h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('kaspi')}
                className={`p-3 rounded-[14px] text-left transition-all cursor-pointer flex items-center sm:block gap-2.5 ${
                  paymentMethod === 'kaspi'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <QrCode size={18} strokeWidth={1.7} className="sm:mb-1.5 shrink-0" />
                <div>
                  <p className="text-[13.5px] font-bold leading-tight">{t.kaspiPay}</p>
                  <p className={`text-[11px] ${paymentMethod === 'kaspi' ? 'text-[#FFFFFF]/70' : 'text-[#6F6A63]'}`}>
                    Kaspi QR
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-[14px] text-left transition-all cursor-pointer flex items-center sm:block gap-2.5 ${
                  paymentMethod === 'card'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <CreditCard size={18} strokeWidth={1.7} className="sm:mb-1.5 shrink-0" />
                <div>
                  <p className="text-[13.5px] font-bold leading-tight">{lang === 'kz' ? 'Карта' : 'Карта'}</p>
                  <p className={`text-[11px] ${paymentMethod === 'card' ? 'text-[#FFFFFF]/70' : 'text-[#6F6A63]'}`}>
                    •••• 4400
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('apple_pay')}
                className={`p-3 rounded-[14px] text-left transition-all cursor-pointer flex items-center sm:block gap-2.5 ${
                  paymentMethod === 'apple_pay'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <Smartphone size={18} strokeWidth={1.7} className="sm:mb-1.5 shrink-0" />
                <div>
                  <p className="text-[13.5px] font-bold leading-tight">Apple / GPay</p>
                  <p className={`text-[11px] ${paymentMethod === 'apple_pay' ? 'text-[#FFFFFF]/70' : 'text-[#6F6A63]'}`}>
                    {lang === 'kz' ? '1 түрту' : 'В 1 клик'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={!cashAllowed}
                onClick={() => setPaymentMethod('cash')}
                className={`p-3 rounded-[14px] text-left transition-all flex items-center sm:block gap-2.5 ${
                  !cashAllowed
                    ? 'bg-[#FEF2F2]/70 opacity-60 cursor-not-allowed'
                    : paymentMethod === 'cash'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm cursor-pointer'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414] cursor-pointer'
                }`}
              >
                <span className="text-[16px] sm:block sm:mb-1 shrink-0">💵</span>
                <div>
                  <p className="text-[13.5px] font-bold leading-tight">{lang === 'kz' ? 'Қолма-қол' : 'Наличные'}</p>
                  <p className={`text-[11px] ${paymentMethod === 'cash' ? 'text-[#FFFFFF]/70' : 'text-[#6F6A63]'}`}>
                    {cashAllowed ? (lang === 'kz' ? 'Алған кезде' : 'Курьеру') : (lang === 'kz' ? 'Жоқ' : 'Недоступно')}
                  </p>
                </div>
              </button>
            </div>

            {!cashAllowed && cashReason && (
              <p className="text-[12px] font-medium text-[#DC2626]">⚠ {cashReason}</p>
            )}

            {/* Concise Kaspi Pay info (desktop QR + optional direct link without clutter) */}
            {paymentMethod === 'kaspi' && (
              <div className="p-3 rounded-[14px] bg-[#FAF8F5] space-y-2">
                <div className="hidden md:flex items-center gap-3.5">
                  <div className="w-[72px] h-[72px] rounded-[10px] bg-[#FFFFFF] p-1.5 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                      <rect x="4" y="4" width="28" height="28" rx="4" fill="none" stroke="#141414" strokeWidth="6" />
                      <rect x="12" y="12" width="12" height="12" fill="#141414" />
                      <rect x="68" y="4" width="28" height="28" rx="4" fill="none" stroke="#141414" strokeWidth="6" />
                      <rect x="76" y="12" width="12" height="12" fill="#141414" />
                      <rect x="4" y="68" width="28" height="28" rx="4" fill="none" stroke="#141414" strokeWidth="6" />
                      <rect x="12" y="76" width="12" height="12" fill="#141414" />
                      <rect x="40" y="38" width="20" height="20" rx="4" fill="#141414" />
                      <circle cx="50" cy="48" r="5" fill="#FFFFFF" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-[#141414]">
                      Kaspi QR • <span className="font-mono">{mm}:{ss}</span>
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
                      {lang === 'kz' ? 'Төлем сомасы:' : 'К оплате:'} <strong className="text-[#141414]">{formatTenge(total)}</strong>
                    </p>
                  </div>
                </div>
                <p className="md:hidden text-[12px] text-[#6F6A63]">
                  {storeKaspiPayUrl ? (
                    <a
                      href={storeKaspiPayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#141414] underline"
                    >
                      {lang === 'kz' ? 'Kaspi Pay сілтемесін ашу →' : 'Открыть ссылку Kaspi Pay заведения →'}
                    </a>
                  ) : lang === 'kz' ? (
                    '«Төлеу» батырмасын басқанда Kaspi.kz ашылады'
                  ) : (
                    'После нажатия «Оплатить» откроется счёт в Kaspi.kz'
                  )}
                </p>
              </div>
            )}

            {/* QALA Plus Bonus Deduction Switch */}
            {user && (
              <div className="flex items-center justify-between pt-2 border-t border-[#F3EFEA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center">
                    <Sparkles size={13} strokeWidth={1.7} />
                  </span>
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#141414]">{t.useQalaPlusBonuses}</p>
                    <p className="text-[11.5px] text-[#6F6A63]">
                      {t.availableBonuses}: {formatTenge(user.bonusBalance)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={useBonuses}
                  disabled={user.bonusBalance <= 0}
                  onClick={() => setUseBonuses((v) => !v)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    useBonuses ? 'bg-[#141414]' : 'bg-[#D7D0C6]'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-[#FFFFFF] transition-transform ${
                      useBonuses ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): Compact Order Summary Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-[76px]">
          <div className="bg-[#FFFFFF] rounded-[22px] p-4 shadow-[0_2px_14px_rgba(20,20,20,0.04)] space-y-3">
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
              <span className="flex items-center gap-1.5 text-[14px] font-bold text-[#141414] shrink-0">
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
                    <span className="font-semibold text-[#141414] shrink-0">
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
                <div className="space-y-1.5">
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
                        className="qala-input !pl-9 py-2 text-[13px]"
                      />
                    </div>
                    <button
                      type="button"
                      id="checkout-apply-promo-btn"
                      onClick={handleValidatePromo}
                      className="qala-btn-secondary px-3.5 py-2 text-[12.5px] font-semibold rounded-[12px]"
                    >
                      {t.apply}
                    </button>
                  </div>
                  {promoErr && <p className="text-[12px] text-[#DC2626] font-medium">{promoErr}</p>}
                  {(promoMsg || bucket.promoCode) && !promoErr && (
                    <p className="text-[12px] text-[#16A34A] font-medium flex items-center gap-1">
                      <CheckCircle2 size={13} strokeWidth={2} />
                      <span>{promoMsg || `Промокод ${bucket.promoCode} активен`}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Clean Totals Breakdown */}
            <div className="space-y-1.5 pt-2.5 border-t border-[#F3EFEA] text-[13.5px]">
              <div className="flex justify-between text-[#6F6A63]">
                <span>{t.itemsTotal}</span>
                <span className="text-[#141414] font-medium">{formatTenge(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#16A34A]">
                  <span>{t.discountLabel}</span>
                  <span className="font-semibold">−{formatTenge(discount)}</span>
                </div>
              )}
              {bonusUsed > 0 && (
                <div className="flex justify-between text-[#16A34A]">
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
                <span className="text-[#141414] font-medium">{formatTenge(serviceFee)}</span>
              </div>
              <div className="flex justify-between text-[17.5px] font-bold text-[#141414] pt-2 border-t border-[#F3EFEA]">
                <span>{t.totalToPay}</span>
                <span>{formatTenge(total)}</span>
              </div>
            </div>

            {/* Lightweight Offer Checkbox + Sticky Pay Button */}
            <div ref={submitErrRef} className="space-y-2 pt-1">
              {submitErr && (
                <p className="text-[12.5px] text-[#DC2626] font-semibold">{submitErr}</p>
              )}

              <label
                className={`flex items-start gap-2 cursor-pointer text-[12px] leading-snug ${
                  submitErr && !offerAccepted ? 'text-[#DC2626]' : 'text-[#6F6A63]'
                }`}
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

            <div className="sticky bottom-0 z-20 -mx-4 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-[#FFFFFF]/95 backdrop-blur border-t border-[#F3EFEA] lg:static lg:mx-0 lg:p-0 lg:border-0 lg:bg-transparent">
              <button
                type="button"
                id="checkout-pay-submit-btn"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="qala-btn-primary w-full py-4 rounded-[16px] text-[15.5px] font-bold flex items-center justify-between px-5 disabled:opacity-50 cursor-pointer"
              >
                <span>{submitting ? (lang === 'kz' ? 'Төлем өңделуде...' : 'Оформляем...') : t.payButton}</span>
                <span>{formatTenge(total)}</span>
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
