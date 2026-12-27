'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, Package, ShoppingBag, User } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedNumber } from './AnimatedNumber';
import { getDict } from '@/lib/i18n';
import { formatTenge } from '@/lib/format';
import type { Lang } from '@/lib/types';

export function MobileTabBar({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const pathname = usePathname();
  const {
    activeOrders,
    user,
    isAuthModalOpen,
    openAuthModal,
    isSearchSheetOpen,
    isCategorySheetOpen,
    openCategorySheet,
    closeAllSheets,
    productModal,
    totalCartCount,
    totalCartAmount,
    setCartDrawerOpen,
    isCartDrawerOpen,
    storeSheetSlug,
  } = useQala();

  const isHome = pathname === `/${lang}` || pathname === `/${lang}/`;
  const isCategories = isCategorySheetOpen || pathname?.startsWith(`/${lang}/categories`);
  const isOrders = !isCategorySheetOpen && !isSearchSheetOpen && (pathname?.startsWith(`/${lang}/orders`) ?? false);
  const isProfile = !isCategorySheetOpen && !isSearchSheetOpen && (pathname?.startsWith(`/${lang}/profile`) ?? false);
  const isTrackingPage = pathname?.startsWith(`/${lang}/orders/`) ?? false;
  const isCheckoutPage = pathname?.startsWith(`/${lang}/checkout`) || pathname?.startsWith(`/${lang}/cart`);

  const latestActiveOrder = activeOrders[0];

  if (
    productModal ||
    isCartDrawerOpen ||
    isAuthModalOpen ||
    isCheckoutPage ||
    pathname?.includes('/become-partner') ||
    pathname?.includes('/become-courier')
  ) {
    return null;
  }

  return (
    <>
      {/* Persistent Floating Cart Pill when outside StoreSheet (e.g. on Home / Categories) */}
      {totalCartCount > 0 && !storeSheetSlug && !isCartDrawerOpen && !isCheckoutPage && !isTrackingPage && (
        <button
          type="button"
          id="floating-cart-pill"
          onClick={() => setCartDrawerOpen(true)}
          className="md:hidden fixed z-[74] left-4 right-4 bottom-[calc(86px+env(safe-area-inset-bottom))] bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] rounded-[16px] px-4 py-3.5 shadow-[0_14px_32px_-8px_rgba(20,20,20,0.45)] border border-white/10 flex items-center justify-between gap-3 cursor-pointer transition-all qala-press"
        >
          <span className="flex items-center gap-2.5 text-[14px] font-semibold">
            <ShoppingBag size={18} strokeWidth={1.85} />
            <span>
              {t.cart} • <AnimatedNumber value={totalCartCount} />
            </span>
          </span>
          <span className="text-[14px] font-bold qala-nums">
            <AnimatedNumber value={totalCartAmount} format={formatTenge} /> →
          </span>
        </button>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-[75] bg-[#FAF8F5]/92 backdrop-blur-xl border-t border-[#ECE6DE] shadow-[0_-4px_20px_rgba(20,20,20,0.03)] pb-[max(12px,env(safe-area-inset-bottom))]"
      >
        <div className="h-[62px] grid grid-cols-5 items-center px-2 pt-1">
          {/* 1. Home */}
          <Link
            href={`/${lang}`}
            id="tab-home"
            onClick={closeAllSheets}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <Home
              size={21}
              strokeWidth={isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 2.1 : 1.6}
            />
            <span className={`text-[11px] truncate max-w-full ${isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 'font-semibold' : 'font-medium'}`}>
              {t.home}
            </span>
          </Link>

          {/* 2. Categories */}
          <button
            type="button"
            id="tab-categories"
            onClick={() => {
              closeAllSheets();
              openCategorySheet(null);
            }}
            className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
              isCategories ? 'text-[#141414]' : 'text-[#6F6A63]'
            }`}
          >
            <LayoutGrid size={21} strokeWidth={isCategories ? 2.1 : 1.6} />
            <span className={`text-[11px] truncate max-w-full ${isCategories ? 'font-semibold' : 'font-medium'}`}>
              {t.categories}
            </span>
          </button>

          {/* 3. Cart — Central raised button with live animated count */}
          <button
            type="button"
            id="tab-cart-center"
            onClick={() => {
              closeAllSheets();
              setCartDrawerOpen(true);
            }}
            className="flex flex-col items-center justify-center cursor-pointer"
          >
            <span
              className={`relative w-[48px] h-[48px] rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center -translate-y-2.5 shadow-[0_10px_22px_-6px_rgba(20,20,20,0.45)] ring-4 ring-[#FAF8F5] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-92 ${
                isCartDrawerOpen ? 'scale-105' : ''
              }`}
            >
              <ShoppingBag size={20} strokeWidth={1.85} />
              {totalCartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-[#F14635] text-[#FFFFFF] text-[11px] font-bold flex items-center justify-center ring-2 ring-[#FAF8F5] qala-nums">
                  <AnimatedNumber value={totalCartCount} />
                </span>
              )}
            </span>
            <span className="text-[11px] font-semibold -mt-2 truncate max-w-full text-[#141414]">
              {t.cart}
            </span>
          </button>

          {/* 4. Orders */}
          {user ? (
            <Link
              href={`/${lang}/orders`}
              id="tab-orders"
              onClick={closeAllSheets}
              className={`flex flex-col items-center justify-center gap-1 relative transition-colors ${
                isOrders ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Package
                  size={21}
                  strokeWidth={isOrders ? 2.1 : 1.6}
                  className={isOrders ? 'text-[#141414]' : ''}
                />
                {latestActiveOrder && (
                  <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-[#16A34A] ring-2 ring-[#FAF8F5]" />
                )}
              </span>
              <span
                className={`text-[11px] whitespace-nowrap truncate max-w-full ${
                  isOrders ? 'font-semibold text-[#141414]' : 'font-medium'
                }`}
              >
                {lang === 'kz' ? 'Тапсырыс' : 'Заказы'}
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
              className={`flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors ${
                isOrders ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <Package
                size={21}
                strokeWidth={isOrders ? 2.1 : 1.6}
                className={isOrders ? 'text-[#141414]' : ''}
              />
              <span
                className={`text-[11px] whitespace-nowrap truncate max-w-full ${
                  isOrders ? 'font-semibold text-[#141414]' : 'font-medium'
                }`}
              >
                {lang === 'kz' ? 'Тапсырыс' : 'Заказы'}
              </span>
            </button>
          )}

          {/* 5. Profile */}
          {user ? (
            <Link
              href={`/${lang}/profile`}
              id="tab-profile"
              onClick={closeAllSheets}
              className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                isProfile ? 'text-[#141414]' : 'text-[#6F6A63]'
              }`}
            >
              <User size={21} strokeWidth={isProfile ? 2.1 : 1.6} />
              <span className={`text-[11px] truncate max-w-full ${isProfile ? 'font-semibold' : 'font-medium'}`}>
                {t.profile}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              id="tab-profile-guest"
              onClick={() => openAuthModal(`/${lang}/profile`)}
              className="flex flex-col items-center justify-center gap-1 text-[#6F6A63] cursor-pointer transition-colors"
            >
              <User size={21} strokeWidth={1.6} />
              <span className="text-[11px] font-medium truncate max-w-full">{t.profile}</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
