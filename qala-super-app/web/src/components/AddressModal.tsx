'use client';

import React, { useEffect, useState } from 'react';
import { X, MapPin, Check, AlertTriangle, Navigation } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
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

  useEffect(() => {
    if (!isAddressModalOpen) return;
    setStreet(address.street);
    setApartment(address.apartment || '');
    setEntrance(address.entrance || '');
    setFloor(address.floor || '');
    setIntercom(address.intercom || '');
    setCoords({ lat: address.lat, lng: address.lng });
    setEta(address.eta || '15–25');
    setInZone(address.inZone);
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

  if (!isAddressModalOpen) return null;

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

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width; // 0..1
    const relY = (e.clientY - rect.top) / rect.height; // 0..1
    const clickedLat = Number((49.652 - relY * 0.032).toFixed(5));
    const clickedLng = Number((72.842 + relX * 0.042).toFixed(5));

    // Snap label to nearest Abay avenue based on map region
    let label = lang === 'kz' ? 'Абай даңғ., 42' : 'пр. Абая, 42';
    if (relX > 0.88 || relY < 0.08) {
      label = lang === 'kz' ? 'Дубовка ауылы, Орталық к-сі, 10' : 'с. Дубовка, ул. Центральная, 10';
    } else if (relY < 0.35) {
      label = lang === 'kz' ? `Жеңіс даңғ., ${Math.max(2, Math.round(relX * 28))}` : `пр. Победы, ${Math.max(2, Math.round(relX * 28))}`;
    } else if (relX > 0.58) {
      label = lang === 'kz' ? `Курчатов к-сі, ${Math.max(3, Math.round(relY * 32))}` : `ул. Курчатова, ${Math.max(3, Math.round(relY * 32))}`;
    } else {
      label = lang === 'kz' ? `Абай даңғ., ${Math.max(10, Math.round(relX * 64))}` : `пр. Абая, ${Math.max(10, Math.round(relX * 64))}`;
    }
    setStreet(label);
    void verifyGeocode(label, clickedLat, clickedLng);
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

  // Convert coords to map percentage for interactive visual pin
  const pinX = Math.min(92, Math.max(8, ((coords.lng - 72.842) / 0.042) * 100));
  const pinY = Math.min(90, Math.max(10, ((49.652 - coords.lat) / 0.032) * 100));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/50 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="address-modal-title"
    >
      <div className="bg-[#FFFFFF] w-full md:max-w-[580px] rounded-t-[20px] md:rounded-[16px] border border-[#E5E7EB] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 id="address-modal-title" className="text-[18px] font-bold text-[#111111]">
              {t.selectAddressTitle}
            </h2>
            <p className="text-[12px] text-[#6B7280]">{t.cityAbay} • 2GIS / QALA Geo Sandbox</p>
          </div>
          <button
            type="button"
            onClick={() => setAddressModalOpen(false)}
            className="w-9 h-9 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center cursor-pointer"
            aria-label="Close"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Interactive Abay City Vector Map with Delivery Polygon & Center Black Pin */}
          <div
            onClick={handleMapClick}
            className="relative h-[200px] rounded-[16px] bg-[#F3F4F6] border border-[#E5E7EB] overflow-hidden cursor-crosshair select-none"
            title="Нажмите на карту г. Абай для выбора точки"
          >
            <svg className="w-full h-full" viewBox="0 0 540 200" preserveAspectRatio="none">
              <rect width="540" height="200" fill="#F3F4F6" />
              {/* Subtle blocks & park zones */}
              <rect x="40" y="25" width="120" height="55" rx="8" fill="#E9ECEF" />
              <rect x="185" y="25" width="150" height="55" rx="8" fill="#E5EFE8" />
              <rect x="360" y="30" width="110" height="50" rx="8" fill="#E9ECEF" />
              <rect x="45" y="105" width="145" height="68" rx="8" fill="#E9ECEF" />
              <rect x="215" y="105" width="135" height="68" rx="8" fill="#E9ECEF" />
              <rect x="375" y="108" width="95" height="65" rx="8" fill="#E9ECEF" />

              {/* Main streets of Abay */}
              <line x1="0" y1="92" x2="540" y2="92" stroke="#FFFFFF" strokeWidth="10" />
              <line x1="200" y1="0" x2="200" y2="200" stroke="#FFFFFF" strokeWidth="8" />
              <line x1="358" y1="0" x2="358" y2="200" stroke="#FFFFFF" strokeWidth="7" />
              <line x1="0" y1="42" x2="540" y2="42" stroke="#FFFFFF" strokeWidth="5" />

              {/* Delivery zone polygon outline */}
              <rect
                x="22"
                y="16"
                width="452"
                height="168"
                rx="16"
                fill="none"
                stroke="#111111"
                strokeWidth="1.5"
                strokeDasharray="6 4"
                opacity="0.45"
              />

              {/* Street Labels */}
              <text x="58" y="95" fill="#6B7280" fontSize="10" fontWeight="600">
                пр. Абая
              </text>
              <text x="206" y="65" fill="#6B7280" fontSize="9.5" fontWeight="500">
                ул. Курчатова
              </text>
              <text x="240" y="39" fill="#6B7280" fontSize="9.5" fontWeight="500">
                пр. Победы
              </text>
              <text x="480" y="28" fill="#DC2626" fontSize="9" fontWeight="600">
                Вне зоны →
              </text>
            </svg>

            {/* Black Map Pin */}
            <div
              className="absolute -translate-x-1/2 -translate-y-full transition-all duration-200 pointer-events-none"
              style={{ left: `${pinX}%`, top: `${pinY}%` }}
            >
              <div className="flex flex-col items-center">
                <span className="px-2.5 py-1 rounded-full bg-[#111111] text-[#FFFFFF] text-[11px] font-semibold shadow-md mb-1 whitespace-nowrap">
                  {inZone ? `${eta} ${t.deliveryMin}` : 'Вне зоны'}
                </span>
                <div className="w-8 h-8 rounded-full bg-[#111111] text-[#FFFFFF] flex items-center justify-center shadow-lg ring-4 ring-[#FFFFFF]">
                  <MapPin size={16} strokeWidth={2} />
                </div>
              </div>
            </div>

            <div className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded-full bg-[#FFFFFF]/90 border border-[#E5E7EB] text-[11px] font-medium text-[#111111] flex items-center gap-1.5">
              <Navigation size={11} strokeWidth={1.75} />
              <span>Нажмите на карту для перемещения пина</span>
            </div>
          </div>

          {/* Out-of-zone warning inside modal */}
          {!inZone && (
            <div className="p-3 rounded-[12px] bg-[#DC2626]/10 border border-[#DC2626]/30 flex items-start gap-2.5 text-[13px] text-[#DC2626]">
              <AlertTriangle size={17} strokeWidth={1.5} className="shrink-0 mt-0.5" />
              <span>{t.outOfZoneWarning}</span>
            </div>
          )}

          {/* Saved addresses from profile */}
          {user && user.addresses.length > 0 && (
            <div>
              <span className="block text-[12px] font-semibold text-[#6B7280] mb-2">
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
                    className={`qala-chip px-3 py-1.5 text-[12px] ${
                      street === sa.street ? 'qala-chip-active' : ''
                    }`}
                  >
                    <span>{sa.label ? `${sa.label}: ` : ''}{sa.street}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Street input + Quick Directory Chips */}
          <div className="space-y-2">
            <input
              id="address-street-input"
              type="text"
              value={street}
              onChange={(e) => {
                setStreet(e.target.value);
                void verifyGeocode(e.target.value);
              }}
              placeholder="Улица и номер дома (например, пр. Абая, 42)"
              className="qala-input"
            />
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
                    className={`px-2.5 py-1 rounded-full text-[12px] border transition-colors cursor-pointer ${
                      !sug.inZone
                        ? 'bg-[#FFF5F5] border-[#DC2626]/30 text-[#DC2626]'
                        : 'bg-[#F3F4F6] border-transparent hover:border-[#111111] text-[#111111]'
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
        </div>

        <div className="p-5 pt-3 border-t border-[#E5E7EB]">
          <button
            type="button"
            id="confirm-address-btn"
            onClick={handleConfirm}
            className="qala-btn-primary w-full py-3.5 text-[15px]"
          >
            <Check size={18} strokeWidth={1.75} />
            <span>{t.confirmAddress}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
