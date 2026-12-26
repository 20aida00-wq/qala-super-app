'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  CreditCard,
  Gift,
  MapPin,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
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
        <div className="qala-container py-10 max-w-2xl">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols): Delivery Params & Payment Methods */}
        <div className="lg:col-span-7 space-y-4">
          {/* 1. Delivery / Pickup & Address Parameters */}
          <section className="bg-[#FFFFFF] rounded-[22px] p-4 sm:p-5 shadow-[0_2px_14px_rgba(20,20,20,0.04)] space-y-4">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F3EFEA]">
              <button
                type="button"
                onClick={() => setFulfillmentType('delivery')}
                className={`py-2.5 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
                  fulfillmentType === 'delivery'
                    ? 'bg-[#FFFFFF] text-[#141414] shadow-xs'
                    : 'text-[#6F6A63] hover:text-[#141414]'
                }`}
              >
                {lang === 'kz' ? 'Курьермен жеткізу' : 'Доставка курьером'}
              </button>
              <button
                type="button"
                onClick={() => setFulfillmentType('pickup')}
                className={`py-2.5 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
                  fulfillmentType === 'pickup'
                    ? 'bg-[#FFFFFF] text-[#141414] shadow-xs'
                    : 'text-[#6F6A63] hover:text-[#141414]'
                }`}
              >
                {lang === 'kz' ? 'Өзі алып кету (0 ₸)' : 'Самовывоз (0 ₸)'}
              </button>
            </div>

            {fulfillmentType === 'pickup' ? (
              <div className="p-4 rounded-[16px] bg-[#F0FDF4] space-y-1.5">
                <p className="text-[14px] font-extrabold text-[#15803D]">
                  {lang === 'kz'
                    ? `«${pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}» мекемесінен өзіңіз аласыз`
                    : `Заберёте сами из «${pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}»`}
                </p>
                <p className="text-[13px] text-[#141414] flex items-center gap-1.5">
                  <MapPin size={15} strokeWidth={1.8} />
                  <span>{storeAddress || (lang === 'kz' ? 'Абай қ., орталық' : 'г. Абай, центр')}</span>
                </p>
                <p className="text-[12px] text-[#6F6A63]">
                  {lang === 'kz'
                    ? 'Тапсырыс дайын болған кезде хабарлама жібереміз.'
                    : 'Мы пришлём уведомление, как только заказ будет готов к выдаче.'}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[16.5px] font-bold text-[#141414]">{t.deliveryDetails}</h2>
                  <button
                    type="button"
                    onClick={() => setAddressModalOpen(true)}
                    className="px-3 py-1 rounded-full bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[12.5px] font-semibold text-[#141414] cursor-pointer transition-colors"
                  >
                    {t.changeAddress}
                  </button>
                </div>

                {!address.inZone && (
                  <div className="p-3 rounded-[14px] bg-[#FEF2F2] flex items-center gap-2.5 text-[13px] text-[#DC2626]">
                    <AlertTriangle size={16} strokeWidth={1.75} className="shrink-0" />
                    <span>{t.outOfZoneWarning}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setAddressModalOpen(true)}
                  className="w-full text-left flex items-center gap-3 p-3.5 rounded-[16px] bg-[#FAF8F5] hover:bg-[#F3EFEA] transition-colors cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                    <MapPin size={16} strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold text-[#141414] truncate">
                      {t.cityAbay}, {address.street}
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
                      {bucket.etaMin}–{bucket.etaMax} {t.deliveryMin}
                    </p>
                  </div>
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={apartment}
                    onChange={(e) => setApartment(e.target.value)}
                    placeholder={t.apartment}
                    className="qala-input text-[13.5px]"
                  />
                  <input
                    type="text"
                    value={entrance}
                    onChange={(e) => setEntrance(e.target.value)}
                    placeholder={t.entrance}
                    className="qala-input text-[13.5px]"
                  />
                  <input
                    type="text"
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder={t.floor}
                    className="qala-input text-[13.5px]"
                  />
                  <input
                    type="text"
                    value={intercom}
                    onChange={(e) => setIntercom(e.target.value)}
                    placeholder={t.intercom}
                    className="qala-input text-[13.5px]"
                  />
                </div>

                {/* Leave at door toggle */}
                <div className="flex items-center justify-between p-3.5 rounded-[16px] bg-[#FAF8F5]">
                  <div>
                    <p className="text-[14px] font-semibold text-[#141414]">{t.leaveAtDoor}</p>
                    <p className="text-[12px] text-[#6F6A63]">{t.leaveAtDoorSub}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={leaveAtDoor}
                    onClick={() => setLeaveAtDoor((v) => !v)}
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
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
              </>
            )}

            {/* Delivery Time Choice */}
            <div className="space-y-2 pt-1">
              <label className="block text-[12.5px] font-semibold text-[#6F6A63]">
                {t.deliveryTime}
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'asap', label: `${t.asap} (${bucket.etaMin}–${bucket.etaMax} ${t.deliveryMin})` },
                  { id: '13:00–13:30', label: `${t.scheduled}: 13:00` },
                  { id: '18:30–19:00', label: `${t.scheduled}: 18:30` },
                ].map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setTimeSlot(slot.id)}
                    className={`qala-chip px-3.5 py-2 text-[13px] ${
                      timeSlot === slot.id ? 'qala-chip-active' : ''
                    }`}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cutlery count & Courier Comment */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[14px] font-semibold text-[#141414]">{t.cutlery}</span>
              <div className="inline-flex items-center h-9 rounded-full bg-[#F3EFEA] px-1">
                <button
                  type="button"
                  onClick={() => setCutleryCount((c) => Math.max(0, c - 1))}
                  className="w-7 h-7 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Minus size={14} strokeWidth={2} />
                </button>
                <span className="w-8 text-center text-[13.5px] font-bold">{cutleryCount}</span>
                <button
                  type="button"
                  onClick={() => setCutleryCount((c) => Math.min(8, c + 1))}
                  className="w-7 h-7 rounded-full hover:bg-[#FFFFFF] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Plus size={14} strokeWidth={2} />
                </button>
              </div>
            </div>

            <textarea
              rows={2}
              value={courierComment}
              onChange={(e) => setCourierComment(e.target.value)}
              placeholder={t.courierComment}
              className="qala-input resize-none"
            />

            {/* Gift / Order for another person — Flowers only */}
            {isFlowerStore && (
              <div className="rounded-[16px] bg-[#FAF8F5] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shrink-0">
                      <Gift size={16} strokeWidth={1.7} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#141414]">
                        {lang === 'kz' ? 'Басқа адамға тапсырыс беремін' : 'Заказываю другому человеку'}
                      </p>
                      <p className="text-[12px] text-[#6F6A63]">
                        {lang === 'kz'
                          ? 'Курьер сізге емес, алушыға қоңырау шалады'
                          : 'Курьер позвонит получателю, а не вам'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={forAnotherPerson}
                    onClick={() => setForAnotherPerson((v) => !v)}
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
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
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">
                          {lang === 'kz' ? 'Алушының аты' : 'Имя получателя'}
                        </label>
                        <input
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder={lang === 'kz' ? 'Мысалы: Аружан' : 'Например: Аружан'}
                          className="qala-input !bg-[#FFFFFF]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">
                          {lang === 'kz' ? 'Алушының телефоны' : 'Телефон получателя'}
                        </label>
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
                          className="qala-input !bg-[#FFFFFF]"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 cursor-pointer py-1">
                      <input
                        type="checkbox"
                        checked={hidePrice}
                        onChange={(e) => setHidePrice(e.target.checked)}
                        className="w-4 h-4 accent-[#141414] rounded cursor-pointer"
                      />
                      <span className="text-[13px] font-medium text-[#141414]">
                        {lang === 'kz'
                          ? 'Алушыдан бағасын жасыру'
                          : 'Скрыть цену от получателя'}
                      </span>
                    </label>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#6F6A63] mb-1">
                        {lang === 'kz' ? 'Ашықхат мәтіні' : 'Текст открытки'}
                      </label>
                      <textarea
                        rows={2}
                        value={giftCardText}
                        onChange={(e) => setGiftCardText(e.target.value)}
                        placeholder={
                          lang === 'kz'
                            ? 'Туған күніңмен! Бақыт пен қуаныш тілеймін...'
                            : 'С днём рождения! Пусть каждый день приносит улыбку...'
                        }
                        className="qala-input !bg-[#FFFFFF] resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Payment Methods */}
          <section className="bg-[#FFFFFF] rounded-[22px] p-4 sm:p-5 shadow-[0_2px_14px_rgba(20,20,20,0.04)] space-y-4">
            <h2 className="text-[16.5px] font-bold text-[#141414]">{t.paymentMethod}</h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('kaspi')}
                className={`p-3.5 rounded-[16px] text-left transition-all cursor-pointer ${
                  paymentMethod === 'kaspi'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <QrCode size={20} strokeWidth={1.6} className="mb-2" />
                <p className="text-[14px] font-bold">{t.kaspiPay}</p>
                <p className={`text-[11.5px] ${paymentMethod === 'kaspi' ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'}`}>
                  Kaspi QR / Gold
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3.5 rounded-[16px] text-left transition-all cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <CreditCard size={20} strokeWidth={1.6} className="mb-2" />
                <p className="text-[14px] font-bold">{lang === 'kz' ? 'Карта' : 'Карта'}</p>
                <p className={`text-[11.5px] ${paymentMethod === 'card' ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'}`}>
                  Visa / MC •••• 4400
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('apple_pay')}
                className={`p-3.5 rounded-[16px] text-left transition-all cursor-pointer ${
                  paymentMethod === 'apple_pay'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414]'
                }`}
              >
                <Smartphone size={20} strokeWidth={1.6} className="mb-2" />
                <p className="text-[14px] font-bold">Apple / GPay</p>
                <p className={`text-[11.5px] ${paymentMethod === 'apple_pay' ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'}`}>
                  {lang === 'kz' ? '1 рет түрту' : 'В 1 касание'}
                </p>
              </button>

              <button
                type="button"
                disabled={!cashAllowed}
                onClick={() => setPaymentMethod('cash')}
                className={`p-3.5 rounded-[16px] text-left transition-all ${
                  !cashAllowed
                    ? 'bg-[#FEF2F2]/70 opacity-60 cursor-not-allowed'
                    : paymentMethod === 'cash'
                    ? 'bg-[#141414] text-[#FFFFFF] shadow-sm cursor-pointer'
                    : 'bg-[#FAF8F5] hover:bg-[#F3EFEA] text-[#141414] cursor-pointer'
                }`}
              >
                <span className="text-[18px] block mb-1.5">💵</span>
                <p className="text-[14px] font-bold">{lang === 'kz' ? 'Қолма-қол' : 'Наличные'}</p>
                <p className={`text-[11.5px] ${paymentMethod === 'cash' ? 'text-[#FFFFFF]/75' : 'text-[#6F6A63]'}`}>
                  {cashAllowed ? (lang === 'kz' ? 'Алған кезде' : 'При получении') : (lang === 'kz' ? 'Қолжетімсіз' : 'Недоступно')}
                </p>
              </button>
            </div>

            {!cashAllowed && cashReason && (
              <div className="p-3 rounded-[12px] bg-[#FEF2F2] border border-[#FECACA] text-[12px] font-semibold text-[#DC2626]">
                ⚠ {cashReason}
              </div>
            )}

            {/* Kaspi Pay Specific View (Section 5.6: Desktop QR with timer / Mobile direct Kaspi button) */}
            {paymentMethod === 'kaspi' && (
              <div className="p-4 rounded-[14px] bg-[#F3EFEA] border border-[#E5DFD7]">
                {/* Desktop Kaspi QR with live countdown */}
                <div className="hidden md:flex items-center gap-5">
                  <div className="w-[116px] h-[116px] rounded-[12px] bg-[#FFFFFF] p-2.5 border border-[#E5DFD7] shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                      <rect x="4" y="4" width="28" height="28" rx="4" fill="none" stroke="#141414" strokeWidth="6" />
                      <rect x="12" y="12" width="12" height="12" fill="#141414" />
                      <rect x="68" y="4" width="28" height="28" rx="4" fill="none" stroke="#141414" strokeWidth="6" />
                      <rect x="76" y="12" width="12" height="12" fill="#141414" />
                      <rect x="4" y="68" width="28" height="28" rx="4" fill="none" stroke="#141414" strokeWidth="6" />
                      <rect x="12" y="76" width="12" height="12" fill="#141414" />
                      <rect x="42" y="10" width="8" height="8" fill="#141414" />
                      <rect x="54" y="18" width="8" height="8" fill="#141414" />
                      <rect x="40" y="38" width="20" height="20" rx="4" fill="#141414" />
                      <circle cx="50" cy="48" r="5" fill="#FFFFFF" />
                      <rect x="14" y="44" width="16" height="8" fill="#141414" />
                      <rect x="70" y="44" width="20" height="8" fill="#141414" />
                      <rect x="42" y="68" width="10" height="10" fill="#141414" />
                      <rect x="60" y="66" width="12" height="12" fill="#141414" />
                      <rect x="78" y="76" width="14" height="14" fill="#141414" />
                      <rect x="44" y="84" width="24" height="8" fill="#141414" />
                    </svg>
                  </div>
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11.5px] font-semibold">
                      <span>Kaspi QR</span>
                      <span>•</span>
                      <span className="font-mono">{mm}:{ss}</span>
                    </div>
                    <p className="text-[14px] font-semibold text-[#141414]">{t.kaspiQrDesc}</p>
                    <p className="text-[12px] text-[#6F6A63]">
                      Сумма к оплате: <strong className="text-[#141414]">{formatTenge(total)}</strong>. Нажмите кнопку «Оплатить» справа для мгновенного подтверждения в песочнице.
                    </p>
                  </div>
                </div>

                {/* Mobile Web Direct Kaspi App Button */}
                <div className="md:hidden space-y-2">
                  {storeKaspiPayUrl ? (
                    <>
                      <p className="text-[13px] font-medium text-[#141414]">
                        Оплатите <strong>{formatTenge(total)}</strong> по прямой ссылке Kaspi Pay заведения, затем нажмите «Оплатить» ниже — кассир подтвердит поступление за 1 минуту.
                      </p>
                      <a
                        href={storeKaspiPayUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 rounded-[12px] bg-[#141414] text-[#FFFFFF] text-[13.5px] font-semibold flex items-center justify-center"
                      >
                        Открыть Kaspi Pay заведения ({formatTenge(total)}) →
                      </a>
                    </>
                  ) : (
                    <>
                      <p className="text-[13px] font-medium text-[#141414]">
                        При нажатии откроется приложение Kaspi.kz с готовым счётом на{' '}
                        <strong>{formatTenge(total)}</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={handlePlaceOrder}
                        className="w-full py-3 rounded-[12px] bg-[#141414] text-[#FFFFFF] text-[13.5px] font-semibold cursor-pointer"
                      >
                        {t.kaspiMobileBtn}
                      </button>
                    </>
                  )}
                </div>

                {storeKaspiPayUrl && (
                  <div className="hidden md:flex items-center justify-between gap-3 pt-3 mt-3 border-t border-[#E5DFD7]">
                    <span className="text-[12px] text-[#6F6A63]">
                      Прямая ссылка Kaspi Pay заведения подключена (без передачи номера телефона):
                    </span>
                    <a
                      href={storeKaspiPayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-[#141414] text-[#FFFFFF] text-[12px] font-bold shrink-0"
                    >
                      Оплатить в Kaspi Pay →
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* QALA Plus Bonus Deduction Switch */}
            {user && (
              <div className="flex items-center justify-between p-3.5 rounded-[13px] bg-[#F3EFEA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center">
                    <Sparkles size={15} strokeWidth={1.5} />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-[#141414]">
                      {t.useQalaPlusBonuses}
                    </p>
                    <p className="text-[12px] text-[#6F6A63]">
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
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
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

        {/* RIGHT COLUMN (5 cols): Sticky Order Summary Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-[76px]">
          <div className="bg-[#FFFFFF] rounded-[22px] p-4 sm:p-5 shadow-[0_2px_14px_rgba(20,20,20,0.04)] space-y-4">
            <div className="flex items-center justify-between border-b border-[#F3EFEA] pb-3">
              <h2 className="text-[16.5px] font-bold text-[#141414]">{t.orderSummary}</h2>
              <span className="text-[12.5px] font-semibold text-[#6F6A63] truncate max-w-[180px]">
                {pickText(lang, bucket.storeNameRu, bucket.storeNameKz)}
              </span>
            </div>

            {/* Line Items */}
            <div className="divide-y divide-[#F3EFEA] max-h-[220px] overflow-y-auto pr-1">
              {bucket.items.map((it) => (
                <div key={it.key} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-[13.5px]">
                  <span className="text-[#141414]">
                    <span className="font-bold">{it.quantity} ×</span> {pickText(lang, it.nameRu, it.nameKz)}
                  </span>
                  <span className="font-semibold text-[#141414] shrink-0">
                    {formatTenge(it.price * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Promocode Box */}
            <div className="space-y-1.5 pt-2 border-t border-[#F3EFEA]">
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
                    className="qala-input !pl-9 py-2.5 text-[13px]"
                  />
                </div>
                <button
                  type="button"
                  id="checkout-apply-promo-btn"
                  onClick={handleValidatePromo}
                  className="qala-btn-secondary px-4 py-2.5 text-[13px] font-semibold rounded-[12px]"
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

            {/* Totals Breakdown */}
            <div className="space-y-2 pt-3 border-t border-[#F3EFEA] text-[14px]">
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
              <div className="flex justify-between text-[18px] font-bold text-[#141414] pt-2.5 border-t border-[#F3EFEA]">
                <span>{t.totalToPay}</span>
                <span>{formatTenge(total)}</span>
              </div>
            </div>

            <div ref={submitErrRef} className="space-y-2.5">
              {submitErr && (
                <p className="text-[13px] text-[#DC2626] font-semibold">{submitErr}</p>
              )}

              <label
                className={`flex items-start gap-2.5 p-3 rounded-[14px] cursor-pointer text-[12.5px] leading-snug text-[#141414] transition-colors ${
                  submitErr && !offerAccepted
                    ? 'bg-[#FEF2F2] ring-1 ring-[#DC2626]'
                    : 'bg-[#FAF8F5]'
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
                  className="font-bold underline text-[#141414] hover:opacity-75"
                >
                  {lang === 'kz' ? 'жария оферта шарттарымен' : 'публичной оферты QALA'}
                </Link>
                {lang === 'kz'
                  ? ' және ҚР аумағында дербес деректерді өңдеуге келісемін'
                  : ' и обработки персональных данных на территории РК'}
              </span>
              </label>
            </div>

            <div className="sticky bottom-0 z-20 -mx-4 px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] bg-[#FFFFFF]/95 backdrop-blur border-t border-[#F3EFEA] lg:static lg:mx-0 lg:p-0 lg:border-0 lg:bg-transparent">
              <button
                type="button"
                id="checkout-pay-submit-btn"
                disabled={submitting}
                onClick={handlePlaceOrder}
                className="qala-btn-primary w-full py-4 rounded-[16px] text-[16px] font-bold disabled:opacity-50"
              >
                {submitting
                  ? lang === 'kz' ? 'Төлем өңделуде...' : 'Обработка платежа...'
                  : `${t.payButton} ${formatTenge(total)}`}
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
