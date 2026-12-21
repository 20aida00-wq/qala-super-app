'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, LayoutGrid, Package, User, ArrowRight, Navigation } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { getDict } from '@/lib/i18n';
import { pickText } from '@/lib/format';
import type { Lang } from '@/lib/types';

export function MobileTabBar({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const pathname = usePathname();
  const {
    activeOrders,
    user,
    openAuthModal,
    isSearchSheetOpen,
    openSearchSheet,
    isCategorySheetOpen,
    openCategorySheet,
    closeAllSheets,
    productModal,
  } = useQala();

  const isHome = pathname === `/${lang}` || pathname === `/${lang}/`;
  const isSearch = isSearchSheetOpen || pathname?.startsWith(`/${lang}/search`);
  const isCategories = isCategorySheetOpen || pathname?.startsWith(`/${lang}/categories`);
  const isOrders = !isCategorySheetOpen && !isSearchSheetOpen && (pathname?.startsWith(`/${lang}/orders`) ?? false);
  const isProfile = !isCategorySheetOpen && !isSearchSheetOpen && (pathname?.startsWith(`/${lang}/profile`) ?? false);
  const isTrackingPage = pathname?.startsWith(`/${lang}/orders/`) ?? false;

  const latestActiveOrder = activeOrders[0];

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'created':
        return t.orderStatusCreated;
      case 'cooking':
        return t.orderStatusCooking;
      case 'on_the_way':
        return t.orderStatusOnWay;
      case 'at_door':
        return t.orderStatusAtDoor;
      default:
        return t.activeOrderInWay;
    }
  };

  if (productModal) {
    return null;
  }

  return (
    <>
      {/* Floating Active Order Pill */}
      {latestActiveOrder && !isTrackingPage && (
        <Link
          href={`/${lang}/orders/${latestActiveOrder.id}`}
          id="floating-active-order-pill"
          className="fixed z-[74] left-4 right-4 bottom-[calc(86px+env(safe-area-inset-bottom))] md:left-auto md:right-6 md:bottom-6 md:w-[360px] bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] rounded-[16px] px-4 py-3 shadow-2xl flex items-center justify-between gap-3 transition-all qala-press"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#FFFFFF]/12 flex items-center justify-center shrink-0 relative">
              <Navigation size={16} strokeWidth={1.5} className="text-[#FFFFFF]" />
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#16A34A] ring-2 ring-[#141414]" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold truncate">
                {getStatusLabel(latestActiveOrder.status)} • {latestActiveOrder.etaMinutes}{' '}
                {t.deliveryMin}
              </p>
              <p className="text-[11px] text-[#9CA3AF] truncate">
                {pickText(lang, latestActiveOrder.storeNameRu, latestActiveOrder.storeNameKz)} •{' '}
                {latestActiveOrder.orderNumber}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold bg-[#FFFFFF] text-[#141414] px-3 py-1.5 rounded-full shrink-0">
            {t.trackOrder}
            <ArrowRight size={13} strokeWidth={1.75} />
          </span>
        </Link>
      )}

      {/* Mobile Bottom Tab Bar — ALWAYS visible across all funnel stages (TZ Section 1) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-[75] bg-[#FAF8F5]/98 backdrop-blur-md border-t border-[#E5DFD7] pb-[max(12px,env(safe-area-inset-bottom))]"
      >
        <div className="h-[62px] grid grid-cols-5 items-center px-2 pt-1">
          {/* 1. Home */}
          <Link
            href={`/${lang}`}
            id="tab-home"
            onClick={closeAllSheets}
            className={`flex flex-col items-center justify-center gap-0.5 ${
              isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Home
              size={21}
              strokeWidth={isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 2 : 1.5}
              className={isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 'fill-[#141414] text-[#141414]' : ''}
            />
            <span className="text-[10.5px] font-medium truncate max-w-full">{t.home}</span>
          </Link>

          {/* 2. Search */}
          <button
            type="button"
            id="tab-search"
            onClick={() => openSearchSheet()}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isSearch ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Search size={21} strokeWidth={isSearch ? 2 : 1.5} />
            <span className="text-[10.5px] font-medium truncate max-w-full">{t.search}</span>
          </button>

          {/* 3. Categories — Central raised button */}
          <button
            type="button"
            id="tab-categories-center"
            onClick={() => openCategorySheet(null)}
            className="flex flex-col items-center justify-center cursor-pointer"
          >
            <span
              className={`w-[48px] h-[48px] rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center -translate-y-2.5 shadow-lg ring-4 ring-[#FAF8F5] transition-transform active:scale-90 ${
                isCategories ? 'scale-105 ring-[#E5DFD7]' : ''
              }`}
            >
              <LayoutGrid size={21} strokeWidth={1.75} className="fill-[#FFFFFF]/15" />
            </span>
            <span className="text-[10.5px] font-semibold -mt-2 truncate max-w-full text-[#141414]">
              {t.categories}
            </span>
          </button>

          {/* 4. My Orders */}
          {user ? (
            <Link
              href={`/${lang}/orders`}
              id="tab-orders"
              onClick={closeAllSheets}
              className={`flex flex-col items-center justify-center gap-0.5 relative ${
                isOrders ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <span className="relative">
                <Package
                  size={21}
                  strokeWidth={isOrders ? 2.15 : 1.5}
                  className={isOrders ? 'text-[#141414]' : ''}
                />
                {latestActiveOrder && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#16A34A]" />
                )}
              </span>
              <span
                className={`text-[10px] whitespace-nowrap truncate max-w-full ${
                  isOrders ? 'font-semibold text-[#141414]' : 'font-medium'
                }`}
              >
                {lang === 'kz' ? 'Тапсырыстар' : 'Мои заказы'}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              id="tab-orders"
              onClick={() => {
                closeAllSheets();
                openAuthModal(`/${lang}/orders`);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                isOrders ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <Package
                size={21}
                strokeWidth={isOrders ? 2.15 : 1.5}
                className={isOrders ? 'text-[#141414]' : ''}
              />
              <span
                className={`text-[10px] whitespace-nowrap truncate max-w-full ${
                  isOrders ? 'font-semibold text-[#141414]' : 'font-medium'
                }`}
              >
                {lang === 'kz' ? 'Тапсырыстар' : 'Мои заказы'}
              </span>
            </button>
          )}

          {/* 5. Profile */}
          {user ? (
            <Link
              href={`/${lang}/profile`}
              id="tab-profile"
              onClick={closeAllSheets}
              className={`flex flex-col items-center justify-center gap-0.5 ${
                isProfile ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <User size={21} strokeWidth={isProfile ? 2 : 1.5} />
              <span className="text-[10.5px] font-medium truncate max-w-full">{t.profile}</span>
            </Link>
          ) : (
            <button
              type="button"
              id="tab-profile-guest"
              onClick={() => openAuthModal(`/${lang}/profile`)}
              className="flex flex-col items-center justify-center gap-0.5 text-[#6F6A63] cursor-pointer"
            >
              <User size={21} strokeWidth={1.5} />
              <span className="text-[10.5px] font-medium truncate max-w-full">{t.profile}</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
