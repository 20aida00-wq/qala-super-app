'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Check, AlertTriangle, Search } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { QalaRealMap } from './QalaRealMap';
import { getDict } from '@/lib/i18n';
import type { DeliveryAddress, Lang } from '@/lib/types';

interface SuggestionItem {
  streetRu: string;
  streetKz: string;
  city: string;
  lat: number;
  lng: number;
  eta: string;
  inZone: boolean;
}

export function AddressModal({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const { address, setAddress, isAddressModalOpen, setAddressModalOpen, user } = useQala();

  const [street, setStreet] = useState(address.street);
  const [apartment, setApartment] = useState(address.apartment || '');
  const [entrance, setEntrance] = useState(address.entrance || '');
  const [floor, setFloor] = useState(address.floor || '');
  const [intercom, setIntercom] = useState(address.intercom || '');
  const [coords, setCoords] = useState({ lat: address.lat, lng: address.lng });
  const [eta, setEta] = useState(address.eta || '15–25');
  const [inZone, setInZone] = useState(address.inZone);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touchStartY = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const canDragRef = useRef(false);

  const handleFieldFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    setIsInputFocused(true);
    const el = e.currentTarget;
    setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  };

  const handleFieldBlur = () => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    blurTimerRef.current = setTimeout(() => {
      setIsInputFocused(false);
    }, 160);
  };

  useEffect(() => {
    if (!isAddressModalOpen) return;
    let hasSavedAddress = false;
    try {
      hasSavedAddress = Boolean(localStorage.getItem('qala_address'));
    } catch {
      // ignore
    }
    Promise.resolve().then(() => {
      setStreet(hasSavedAddress ? address.street : '');
      setApartment(address.apartment || '');
      setEntrance(address.entrance || '');
      setFloor(address.floor || '');
      setIntercom(address.intercom || '');
      setCoords({ lat: address.lat, lng: address.lng });
      setEta(address.eta || '15–25');
      setInZone(address.inZone);
    });
  }, [isAddressModalOpen, address]);

  useEffect(() => {
    if (!isAddressModalOpen) return;
    const load = async () => {
      try {
        const res = await fetch(`/api/v1/address-suggestions?q=${encodeURIComponent(street)}`);
        if (res.ok) setSuggestions(await res.json());
      } catch {
        // ignore
      }
    };
    void load();
  }, [street, isAddressModalOpen]);

  const verifyGeocode = async (nextStreet: string, nextLat?: number, nextLng?: number) => {
    try {
      const res = await fetch('/api/v1/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ street: nextStreet, lat: nextLat, lng: nextLng, city: 'abay' }),
      });
      if (res.ok) {
        const data = await res.json();
        setCoords({ lat: data.lat, lng: data.lng });
        setEta(data.eta);
        setInZone(data.inZone);
      }
    } catch {
      // ignore
    }
  };

  // Real street reverse-geocoding when dragging the interactive map over Abay
  const handleMapPanSettled = async (lat: number, lng: number) => {
    setCoords({ lat, lng });
    setResolvingAddress(true);
    let resolvedLabel = '';

    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=${lang === 'kz' ? 'kk' : 'ru'}`
      );
      if (nomRes.ok) {
        const nom = await nomRes.json();
        const road = nom.address?.road || nom.address?.pedestrian || nom.address?.suburb || '';
        const house = nom.address?.house_number || '';
        if (road) {
          resolvedLabel = house ? `${road}, ${house}` : road;
        }
      }
    } catch {
      // Fallback gracefully below
    }

    if (!resolvedLabel) {
      resolvedLabel =
        lang === 'kz'
          ? `Абай қ. (${lat.toFixed(4)}, ${lng.toFixed(4)})`
          : `г. Абай (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    }

    setStreet(resolvedLabel);
    await verifyGeocode(resolvedLabel, lat, lng);
    setResolvingAddress(false);
  };

  const handleConfirm = () => {
    const updated: DeliveryAddress = {
      city: 'abay',
      street: street.trim() || 'пр. Абая, 42',
      apartment,
      entrance,
      floor,
      intercom,
      lat: coords.lat,
      lng: coords.lng,
      eta,
      inZone,
    };
    setAddress(updated);
    setAddressModalOpen(false);
  };

  return (
    <AnimatedOverlay
      open={isAddressModalOpen}
      onClose={() => {
        setDragY(0);
        setDragging(false);
        setAddressModalOpen(false);
      }}
      variant="modal"
      zIndexClass="z-[95]"
      ariaLabelledBy="address-modal-title"
    >
      {(visible) => (
        <div
          onTouchStart={(e) => {
            if (window.innerWidth >= 768) return;
            const atTop = (scrollRef.current?.scrollTop ?? 0) <= 2;
            canDragRef.current = atTop;
            if (atTop) {
              touchStartY.current = e.touches[0].clientY;
            }
          }}
          onTouchMove={(e) => {
            if (!canDragRef.current || touchStartY.current === null) return;
            const dy = e.touches[0].clientY - touchStartY.current;
            if (dy > 6) {
              setDragging(true);
              setDragY(dy);
            }
          }}
          onTouchEnd={() => {
            if (!canDragRef.current) return;
            setDragging(false);
            if (dragY > 85) {
              setDragY(0);
              setAddressModalOpen(false);
            } else {
              setDragY(0);
            }
            touchStartY.current = null;
            canDragRef.current = false;
          }}
          style={
            visible && dragY > 0
              ? { transform: `translateY(${dragY}px)`, transition: dragging ? 'none' : undefined }
              : undefined
          }
          className={`bg-[#FAF8F5] w-full md:max-w-[600px] rounded-t-[28px] md:rounded-[22px] border border-[#ECE6DE] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col will-change-transform transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-full md:translate-y-6 md:scale-[0.94] opacity-0'
          }`}
        >
          {/* Header (swipe-down handle) */}
          <div
            onTouchStart={(e) => {
              if (window.innerWidth >= 768) return;
              e.stopPropagation();
              canDragRef.current = true;
              touchStartY.current = e.touches[0].clientY;
            }}
            className="px-5 pt-2.5 pb-4 md:pt-4 border-b border-[#ECE6DE]"
          >
            <div className="md:hidden w-10 h-1 rounded-full bg-[#D7D0C6] mx-auto mb-2.5" />
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="address-modal-title" className="text-[18px] font-bold text-[#141414]">
                  {t.selectAddressTitle}
                </h2>
                <p className="text-[12px] text-[#6F6A63]">
                  {t.cityAbay} • Передвигайте карту для точной точки
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddressModalOpen(false)}
                className="qala-icon-btn"
                aria-label="Close"
              >
                <X size={18} strokeWidth={1.9} />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="p-5 overflow-y-auto space-y-4">
            {/* Real Interactive Monochrome Street Map of Abay (shrinks smoothly when keyboard is open) */}
            <div className="transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
              <QalaRealMap
                mode="picker"
                centerLat={coords.lat}
                centerLng={coords.lng}
                zoom={15}
                heightClass={isInputFocused ? 'h-[112px] transition-all duration-300' : 'h-[235px] transition-all duration-300'}
                inZone={inZone}
                pinLabel={
                  resolvingAddress
                    ? 'Определяем адрес...'
                    : inZone
                    ? `${eta} ${t.deliveryMin}`
                    : 'Вне зоны'
                }
                onCenterChange={handleMapPanSettled}
              />
            </div>

            {/* Out-of-zone warning inside modal */}
            {!inZone && (
              <div className="p-3 rounded-[12px] bg-[#DC2626]/10 border border-[#DC2626]/30 flex items-start gap-2.5 text-[13px] text-[#DC2626] qala-animate-in">
                <AlertTriangle size={17} strokeWidth={1.5} className="shrink-0 mt-0.5" />
                <span>{t.outOfZoneWarning}</span>
              </div>
            )}

            {/* Saved addresses from profile */}
            {user && user.addresses.length > 0 && (
              <div>
                <span className="block text-[12px] font-semibold text-[#6F6A63] mb-2">
                  {t.savedAddresses}
                </span>
                <div className="flex flex-wrap gap-2">
                  {user.addresses.map((sa, idx) => (
                    <button
                      key={sa.id || idx}
                      type="button"
                      onClick={() => {
                        setStreet(sa.street);
                        setApartment(sa.apartment);
                        setEntrance(sa.entrance);
                        setFloor(sa.floor);
                        setIntercom(sa.intercom);
                        void verifyGeocode(sa.street, sa.lat, sa.lng);
                      }}
                      className={`qala-chip qala-press px-3 py-1.5 text-[12px] ${
                        street === sa.street ? 'qala-chip-active' : ''
                      }`}
                    >
                      <span>{sa.label ? `${sa.label}: ` : ''}{sa.street}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Street input with Search loupe + Clear X + Quick Directory Chips */}
            <div className="space-y-2">
              <div className="relative flex items-center">
                <Search
                  size={16}
                  strokeWidth={1.75}
                  className="absolute left-3.5 text-[#6F6A63] pointer-events-none"
                />
                <input
                  id="address-street-input"
                  type="text"
                  value={street}
                  onFocus={handleFieldFocus}
                  onBlur={handleFieldBlur}
                  onChange={(e) => {
                    setStreet(e.target.value);
                    void verifyGeocode(e.target.value);
                  }}
                  placeholder={
                    lang === 'kz'
                      ? 'Көше және үй нөмірі (мысалы, Абай даңғылы, 42)'
                      : 'Улица и номер дома (например, пр. Абая, 42)'
                  }
                  className="qala-input !pl-10 !pr-10"
                />
                {street.length > 0 && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setStreet('')}
                    aria-label="Очистить адрес"
                    className="absolute right-2.5 w-6 h-6 rounded-full bg-[#E5DFD7]/70 hover:bg-[#E5DFD7] flex items-center justify-center text-[#141414] cursor-pointer transition-colors"
                  >
                    <X size={13} strokeWidth={2.2} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.slice(0, 5).map((sug) => {
                  const label = lang === 'kz' ? sug.streetKz : sug.streetRu;
                  return (
                    <button
                      key={sug.streetRu}
                      type="button"
                      onClick={() => {
                        setStreet(label);
                        setCoords({ lat: sug.lat, lng: sug.lng });
                        setEta(sug.eta);
                        setInZone(sug.inZone);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[12px] border transition-all cursor-pointer qala-press ${
                        !sug.inZone
                          ? 'bg-[#FFF5F5] border-[#DC2626]/30 text-[#DC2626]'
                          : 'bg-[#F3EFEA] border-transparent hover:border-[#141414]/30 text-[#141414]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Detail Fields: Apartment, Entrance, Floor, Intercom */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={apartment}
                onFocus={handleFieldFocus}
                onBlur={handleFieldBlur}
                onChange={(e) => setApartment(e.target.value)}
                placeholder={t.apartment}
                className="qala-input text-[16px] md:text-[13px]"
              />
              <input
                type="text"
                value={entrance}
                onFocus={handleFieldFocus}
                onBlur={handleFieldBlur}
                onChange={(e) => setEntrance(e.target.value)}
                placeholder={t.entrance}
                className="qala-input text-[16px] md:text-[13px]"
              />
              <input
                type="text"
                value={floor}
                onFocus={handleFieldFocus}
                onBlur={handleFieldBlur}
                onChange={(e) => setFloor(e.target.value)}
                placeholder={t.floor}
                className="qala-input text-[16px] md:text-[13px]"
              />
              <input
                type="text"
                value={intercom}
                onFocus={handleFieldFocus}
                onBlur={handleFieldBlur}
                onChange={(e) => setIntercom(e.target.value)}
                placeholder={t.intercom}
                className="qala-input text-[16px] md:text-[13px]"
              />
            </div>
          </div>

          <div className="p-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] border-t border-[#ECE6DE]">
            <button
              type="button"
              id="confirm-address-btn"
              onClick={handleConfirm}
              className="qala-btn-primary qala-press w-full py-3.5 text-[15px]"
            >
              <Check size={18} strokeWidth={1.75} />
              <span>{t.confirmAddress}</span>
            </button>
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
