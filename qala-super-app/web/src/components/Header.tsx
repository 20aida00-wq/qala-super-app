'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  LayoutGrid,
  MapPin,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  User,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { QalaLogo } from './QalaLogo';
import { useQala } from '@/context/QalaContext';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Product, Store } from '@/lib/types';

export function Header({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    address,
    setAddress,
    setAddressModalOpen,
    totalCartCount,
    totalCartAmount,
    setCartDrawerOpen,
    openAuthModal,
    openProductModal,
    notifications,
    unreadNotificationsCount,
    markAllNotificationsRead,
    openCategorySheet,
    isCategorySheetOpen,
  } = useQala();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<{ stores: Store[]; products: Product[] }>({
    stores: [],
    products: [],
  });
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [addrOpen, setAddrOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const addrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('qala_recent_searches');
      if (saved) setRecentQueries(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (addrRef.current && !addrRef.current.contains(e.target as Node)) {
        setAddrOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Live search from 2+ characters (Section 5.3)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchResults({ stores: [], products: [] });
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          setSearchResults(await res.json());
        }
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const saveRecentQuery = (q: string) => {
    const clean = q.trim();
    if (clean.length < 2) return;
    const next = [clean, ...recentQueries.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
    setRecentQueries(next);
    try {
      localStorage.setItem('qala_recent_searches', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length >= 1) {
      saveRecentQuery(query);
      setSearchOpen(false);
      router.push(`/${lang}/search?q=${encodeURIComponent(query.trim())}`);
    } else {
      router.push(`/${lang}/search`);
    }
  };

  const isCategoriesActive = isCategorySheetOpen || pathname?.includes('/categories');
  const inAppNotifications = notifications.filter((n) => n.channel === 'in_app');

  if (pathname?.includes('/profile') || pathname?.includes('/orders')) {
    return null;
  }

  return (
    <>
      {/* Out-of-zone warning banner (Section 6 Edge Case) */}
      {!address.inZone && (
        <div className="bg-[#141414] text-[#FFFFFF] text-[13px] py-2.5 px-4">
          <div className="qala-container flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} strokeWidth={1.5} className="text-[#F59E0B] shrink-0" />
              <span>{t.outOfZoneWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setAddressModalOpen(true)}
              className="px-3 py-1 rounded-full bg-[#FFFFFF] text-[#141414] text-[12px] font-semibold hover:bg-[#F3EFEA] cursor-pointer"
            >
              {t.changeAddress}
            </button>
          </div>
        </div>
      )}

      {/* Main Sticky Header: 72px on Desktop, compact Native-like bar on Mobile (< 768px) */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5DFD7]">
        <div className="qala-container h-[60px] md:h-[72px] flex items-center justify-between gap-3 lg:gap-5">
          {/* LEFT: Logo + Categories (desktop) + Address selector */}
          <div ref={addrRef} className="relative flex items-center gap-2.5 lg:gap-4 min-w-0">
            <Link
              href={`/${lang}`}
              id="header-logo-link"
              className="shrink-0 flex items-center"
              aria-label="QALA Home"
            >
              <div className="md:hidden">
                <QalaLogo size="sm" showWordmark={false} />
              </div>
              <div className="hidden md:block">
                <QalaLogo size="md" />
              </div>
            </Link>

            {/* Mobile stacked Brand + Address (matches imageоо.jpeg reference!) */}
            <button
              type="button"
              id="mobile-address-btn"
              onClick={() => {
                if (user?.addresses && user.addresses.length > 0) {
                  setAddrOpen((o) => !o);
                } else {
                  setAddressModalOpen(true);
                }
              }}
              className="md:hidden flex flex-col items-start min-w-0 text-left cursor-pointer"
            >
              <img
                src="/icons/qala-wordmark.png"
                alt="QALA"
                className="h-[14px] w-auto object-contain mb-0.5"
              />
              <span className="flex items-center gap-1 text-[12px] text-[#6F6A63] max-w-[215px] truncate">
                <MapPin size={12} strokeWidth={1.75} className="text-[#141414] shrink-0" />
                <span className="truncate">
                  {address.street} • {address.eta || '15–25'} {t.deliveryMin}
                </span>
                <ChevronDown size={12} strokeWidth={1.75} className="shrink-0" />
              </span>
            </button>

            {/* Desktop Categories Button */}
            <button
              type="button"
              id="desktop-categories-btn"
              onClick={() => openCategorySheet(null)}
              className={`hidden md:inline-flex items-center gap-2 px-3.5 h-10 rounded-[12px] text-[14px] font-semibold transition-colors cursor-pointer qala-press ${
                isCategoriesActive
                  ? 'bg-[#141414] text-[#FFFFFF]'
                  : 'bg-[#F3EFEA] text-[#141414] hover:border hover:border-[#141414]'
              }`}
            >
              <LayoutGrid size={17} strokeWidth={1.5} />
              <span>{t.categories}</span>
            </button>

            {/* Desktop Address Selector */}
            <button
              type="button"
              id="desktop-address-btn"
              onClick={() => {
                if (user?.addresses && user.addresses.length > 0) {
                  setAddrOpen((o) => !o);
                } else {
                  setAddressModalOpen(true);
                }
              }}
              className="hidden lg:inline-flex items-center gap-2 px-3.5 h-10 rounded-[12px] bg-[#F3EFEA] hover:border hover:border-[#141414] text-[13px] font-medium text-[#141414] transition-all cursor-pointer max-w-[260px]"
            >
              <MapPin size={16} strokeWidth={1.5} className="shrink-0 text-[#141414]" />
              <span className="truncate">
                {address.street} • {address.eta || '15–25'} {t.deliveryMin}
              </span>
              <ChevronDown size={14} strokeWidth={1.5} className="shrink-0 text-[#6F6A63]" />
            </button>

            {/* Quick Saved-Address Dropdown */}
            {addrOpen && user?.addresses && user.addresses.length > 0 && (
              <div className="absolute left-0 top-[54px] md:top-[58px] w-[285px] bg-[#FAF8F5] border border-[#E5DFD7] rounded-[16px] shadow-xl p-2.5 z-50 space-y-1.5 qala-animate-in">
                <p className="px-2 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#6F6A63]">
                  {lang === 'kz' ? 'Сақталған мекенжайлар' : 'Сохранённые адреса'}
                </p>
                {user.addresses.map((a) => {
                  const isCurrent = a.street === address.street;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setAddress({
                          city: a.city || 'abay',
                          label: a.label,
                          street: a.street,
                          apartment: a.apartment,
                          entrance: a.entrance,
                          floor: a.floor,
                          intercom: a.intercom,
                          lat: a.lat,
                          lng: a.lng,
                          eta: '15–25',
                          inZone: true,
                        });
                        setAddrOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-[12px] text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#141414] text-[#FFFFFF]'
                          : 'bg-[#F3EFEA] text-[#141414] hover:bg-[#EAE3DA]'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {a.label ? `${a.label} — ` : ''}
                        {a.street}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setAddrOpen(false);
                    setAddressModalOpen(true);
                  }}
                  className="w-full mt-1 px-3 py-2 rounded-[12px] border border-[#E5DFD7] bg-[#FFFFFF] hover:border-[#141414] text-[12.5px] font-semibold text-[#141414] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <MapPin size={14} strokeWidth={1.75} />
                  <span>{lang === 'kz' ? 'Картадан таңдау' : 'Выбрать на карте'}</span>
                </button>
              </div>
            )}
          </div>

          {/* CENTER (Desktop): Live Search Bar with Autocomplete & Filters Button */}
          <div ref={searchRef} className="hidden md:block flex-1 max-w-xl relative">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <Search
                size={18}
                strokeWidth={1.5}
                className="absolute left-3.5 text-[#6F6A63] pointer-events-none"
              />
              <input
                id="desktop-live-search-input"
                type="text"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder={t.searchPlaceholder}
                className="w-full h-11 pl-10 pr-12 rounded-[13px] bg-[#F3EFEA] text-[14px] text-[#141414] placeholder-[#6F6A63] border border-transparent focus:bg-[#FFFFFF] focus:border-[#141414] focus:outline-none transition-all"
              />
              <Link
                href={`/${lang}/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`}
                onClick={() => setSearchOpen(false)}
                aria-label={t.filters}
                className="absolute right-2 w-8 h-8 rounded-[10px] flex items-center justify-center text-[#141414] hover:bg-[#E5DFD7] transition-colors"
              >
                <SlidersHorizontal size={16} strokeWidth={1.5} />
              </Link>
            </form>

            {/* Live Search Dropdown */}
            {searchOpen && (
              <div className="absolute left-0 right-0 top-[50px] bg-[#FFFFFF] border border-[#E5DFD7] rounded-[16px] shadow-xl p-4 z-50 max-h-[440px] overflow-y-auto qala-animate-in">
                {query.trim().length < 2 ? (
                  <div className="space-y-4">
                    {recentQueries.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[12px] font-semibold text-[#6F6A63] uppercase tracking-wider">
                            {t.recentSearches}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setRecentQueries([]);
                              localStorage.removeItem('qala_recent_searches');
                            }}
                            className="text-[12px] text-[#6F6A63] hover:text-[#141414] cursor-pointer"
                          >
                            {t.clearHistory}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {recentQueries.map((rq) => (
                            <button
                              key={rq}
                              type="button"
                              onClick={() => setQuery(rq)}
                              className="qala-chip px-3 py-1.5 text-[13px]"
                            >
                              <Clock size={13} strokeWidth={1.5} className="text-[#6F6A63]" />
                              <span>{rq}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div>
                      <span className="block text-[12px] font-semibold text-[#6F6A63] uppercase tracking-wider mb-2">
                        {t.popularNow}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {['Пепперони', 'Круассан', 'Авокадо', 'Пионы', 'Капучино', 'Филадельфия'].map((item) => (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setQuery(item)}
                            className="qala-chip px-3 py-1.5 text-[13px]"
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : searchResults.stores.length === 0 && searchResults.products.length === 0 ? (
                  <p className="text-[14px] text-[#6F6A63] py-4 text-center">{t.emptySearchTitle}</p>
                ) : (
                  <div className="space-y-4">
                    {searchResults.stores.length > 0 && (
                      <div>
                        <span className="block text-[12px] font-semibold text-[#6F6A63] mb-2">
                          {t.foundStores}
                        </span>
                        <div className="space-y-1.5">
                          {searchResults.stores.slice(0, 4).map((st) => (
                            <Link
                              key={st.slug}
                              href={`/${lang}/store/${st.slug}`}
                              onClick={() => {
                                saveRecentQuery(query);
                                setSearchOpen(false);
                              }}
                              className="flex items-center gap-3 p-2 rounded-[12px] hover:bg-[#F3EFEA] transition-colors"
                            >
                              <img
                                src={st.image}
                                alt={pickText(lang, st.nameRu, st.nameKz)}
                                className="w-11 h-11 rounded-[10px] object-cover shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[14px] font-semibold text-[#141414] truncate">
                                  {pickText(lang, st.nameRu, st.nameKz)}
                                </p>
                                <p className="text-[12px] text-[#6F6A63] flex items-center gap-1.5">
                                  <Star size={12} className="fill-[#F59E0B] text-[#F59E0B]" />
                                  <span>{st.rating}</span>
                                  <span>•</span>
                                  <span>
                                    {st.etaMin}–{st.etaMax} {t.deliveryMin}
                                  </span>
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {searchResults.products.length > 0 && (
                      <div>
                        <span className="block text-[12px] font-semibold text-[#6F6A63] mb-2">
                          {t.foundProducts}
                        </span>
                        <div className="space-y-1.5">
                          {searchResults.products.slice(0, 5).map((pr) => (
                            <button
                              key={pr.id}
                              type="button"
                              onClick={async () => {
                                saveRecentQuery(query);
                                setSearchOpen(false);
                                try {
                                  const res = await fetch(`/api/v1/stores/${pr.storeSlug}`);
                                  if (res.ok) {
                                    const st: Store = await res.json();
                                    openProductModal(pr, st);
                                  }
                                } catch {
                                  router.push(`/${lang}/store/${pr.storeSlug}`);
                                }
                              }}
                              className="w-full flex items-center justify-between gap-3 p-2 rounded-[12px] hover:bg-[#F3EFEA] transition-colors text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={pr.image}
                                  alt={pickText(lang, pr.nameRu, pr.nameKz)}
                                  className="w-11 h-11 rounded-[10px] object-cover shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-[14px] font-medium text-[#141414] truncate">
                                    {pickText(lang, pr.nameRu, pr.nameKz)}
                                  </p>
                                  <p className="text-[12px] text-[#6F6A63] truncate">
                                    {pickText(lang, pr.storeNameRu || '', pr.storeNameKz || '')}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[14px] font-semibold text-[#141414] shrink-0">
                                {formatTenge(pr.price)}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Cart (mobile next to bell) + Notifications Bell + Desktop controls */}
          <div className="flex items-center gap-1.5 lg:gap-3 shrink-0">
            {/* Mobile Cart Button next to Notification Bell (TZ Section 2) */}
            <button
              type="button"
              id="mobile-header-cart-btn"
              aria-label={t.cart}
              onClick={() => setCartDrawerOpen(true)}
              className="md:hidden w-10 h-10 rounded-full hover:bg-[#F3EFEA] flex items-center justify-center relative transition-colors cursor-pointer"
            >
              <ShoppingBag size={20} strokeWidth={1.6} className="text-[#141414]" />
              {totalCartCount > 0 && (
                <span
                  key={totalCartCount}
                  className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[10px] font-bold flex items-center justify-center qala-cart-bump"
                >
                  {totalCartCount}
                </span>
              )}
            </button>

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                id="header-notifications-btn"
                aria-label={t.notifications}
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  if (unreadNotificationsCount > 0) {
                    void markAllNotificationsRead();
                  }
                }}
                className="w-10 h-10 rounded-full hover:bg-[#F3EFEA] flex items-center justify-center relative transition-colors cursor-pointer"
              >
                <Bell size={21} strokeWidth={1.5} className="text-[#141414]" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[10px] font-bold flex items-center justify-center">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 w-[min(340px,calc(100vw-24px))] bg-[#FFFFFF] border border-[#E5DFD7] rounded-[16px] shadow-xl p-4 z-50 qala-animate-in">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[15px] font-bold text-[#141414]">{t.notifications}</span>
                    {user && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F3EFEA] text-[#6F6A63]">
                        WhatsApp + Web
                      </span>
                    )}
                  </div>
                  {inAppNotifications.length === 0 ? (
                    <p className="text-[13px] text-[#6F6A63] py-6 text-center">
                      {lang === 'kz'
                        ? 'Тапсырыс мәртебесі туралы хабарламалар осында пайда болады'
                        : 'Здесь появятся уведомления о статусах ваших заказов'}
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[320px] overflow-y-auto">
                      {inAppNotifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className="p-3 rounded-[12px] bg-[#F3EFEA] text-left space-y-1"
                        >
                          <p className="text-[13px] font-semibold text-[#141414]">
                            {pickText(lang, n.titleRu, n.titleKz)}
                          </p>
                          <p className="text-[12px] text-[#6F6A63] leading-snug">
                            {pickText(lang, n.bodyRu, n.bodyKz)}
                          </p>
                          {n.orderId && (
                            <Link
                              href={`/${lang}/orders/${n.orderId}`}
                              onClick={() => setNotifOpen(false)}
                              className="inline-block text-[12px] font-semibold text-[#141414] underline pt-0.5"
                            >
                              {t.trackOrder} →
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Desktop Profile / Sign In Button */}
            {user ? (
              <Link
                href={`/${lang}/profile`}
                id="desktop-profile-btn"
                className="hidden md:inline-flex items-center gap-2 px-3.5 h-10 rounded-[12px] bg-[#F3EFEA] hover:border hover:border-[#141414] text-[13px] font-semibold text-[#141414] transition-all"
              >
                <User size={17} strokeWidth={1.5} />
                <span className="max-w-[100px] truncate">{user.fullName.split(' ')[0]}</span>
                {user.qalaPlusActive && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[10px] font-bold">
                    PLUS
                  </span>
                )}
              </Link>
            ) : (
              <button
                type="button"
                id="desktop-signin-btn"
                onClick={() => openAuthModal()}
                className="hidden md:inline-flex items-center gap-2 px-3.5 h-10 rounded-[12px] bg-[#F3EFEA] hover:border hover:border-[#141414] text-[13px] font-semibold text-[#141414] transition-all cursor-pointer"
              >
                <User size={17} strokeWidth={1.5} />
                <span>{t.signIn}</span>
              </button>
            )}

            {/* Desktop Contrast Black Cart Button (opens 420px right Drawer per Section 4.1 & 5.5) */}
            <button
              type="button"
              id="desktop-cart-btn"
              onClick={() => setCartDrawerOpen(true)}
              className="hidden md:inline-flex items-center gap-2.5 px-4 h-10 rounded-[12px] bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] text-[13px] font-semibold transition-all qala-press cursor-pointer"
            >
              <ShoppingBag size={17} strokeWidth={1.5} />
              {totalCartCount > 0 ? (
                <>
                  <span>{formatTenge(totalCartAmount)}</span>
                  <span
                    key={totalCartCount}
                    className="px-2 py-0.5 rounded-full bg-[#FFFFFF]/18 text-[12px] font-bold qala-cart-bump"
                  >
                    {totalCartCount}
                  </span>
                </>
              ) : (
                <span>{t.cart}</span>
              )}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
