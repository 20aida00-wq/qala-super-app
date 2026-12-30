'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, ReceiptText, ShoppingCart, User } from 'lucide-react';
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
    isTrackingPage ||
    pathname?.includes('/become-partner') ||
    pathname?.includes('/become-courier')
  ) {
    return null;
  }

  return (
    <>
      {/* Persistent Floating Checkout Pill when outside StoreSheet (e.g. on Home / Categories) */}
      {totalCartCount > 0 && !storeSheetSlug && !isCartDrawerOpen && !isCheckoutPage && !isTrackingPage && (
        <button
          type="button"
          id="floating-cart-pill"
          onClick={() => setCartDrawerOpen(true)}
          className="md:hidden fixed z-[74] left-4 right-4 bottom-[calc(86px+env(safe-area-inset-bottom))] bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] rounded-full px-5 py-3.5 shadow-[0_14px_32px_-8px_rgba(20,20,20,0.45)] border border-white/10 flex items-center justify-between gap-3 cursor-pointer qala-animate-in qala-press"
        >
          <span className="flex items-center gap-2.5 text-[15px] font-semibold">
            <ShoppingCart size={18} strokeWidth={1.85} />
            <span>{lang === 'kz' ? 'Тапсырыс беру' : 'Оформить заказ'}</span>
          </span>
          <span className="text-[15px] font-bold qala-nums">
            <AnimatedNumber value={totalCartAmount} format={formatTenge} />
          </span>
        </button>
      )}

      {/* Mobile Bottom Tab Bar — Floating Pill Dock */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed left-3 right-3 bottom-[max(10px,env(safe-area-inset-bottom))] z-[75] rounded-full bg-[#FFFFFF]/95 backdrop-blur-xl border border-[#ECE6DE] shadow-[0_8px_28px_rgba(20,20,20,0.08)] px-2 py-1.5"
      >
        <div className="grid grid-cols-5 items-center gap-0.5">
          {/* 1. Home */}
          <Link
            href={`/${lang}`}
            replace={isOrders || isProfile}
            id="tab-home"
            onClick={(e) => {
              if (isHome && !isCategorySheetOpen && !isSearchSheetOpen) {
                e.preventDefault();
              }
              closeAllSheets();
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors ${
              isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 'text-[#141414]' : 'text-[#8C867E]'
            }`}
          >
            <Home
              size={20}
              strokeWidth={isHome && !isCategorySheetOpen && !isSearchSheetOpen ? 2.1 : 1.65}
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
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full cursor-pointer transition-colors ${
              isCategories ? 'text-[#141414]' : 'text-[#8C867E]'
            }`}
          >
            <LayoutGrid size={20} strokeWidth={isCategories ? 2.1 : 1.65} />
            <span className={`text-[11px] truncate max-w-full ${isCategories ? 'font-semibold' : 'font-medium'}`}>
              {t.categories}
            </span>
          </button>

          {/* 3. Cart — Central dark oval pill with yellow count badge */}
          <button
            type="button"
            id="tab-cart-center"
            onClick={() => {
              closeAllSheets();
              setCartDrawerOpen(true);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-full bg-[#141414] text-[#FFFFFF] shadow-[0_6px_16px_-4px_rgba(20,20,20,0.4)] cursor-pointer transition-transform duration-200 active:scale-95 ${
              isCartDrawerOpen ? 'scale-[1.03]' : ''
            }`}
          >
            <span className="relative inline-flex items-center justify-center">
              <ShoppingCart size={20} strokeWidth={1.85} />
              {totalCartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold flex items-center justify-center ring-2 ring-[#141414] qala-nums">
                  <AnimatedNumber value={totalCartCount} />
                </span>
              )}
            </span>
            <span className="text-[11px] font-semibold truncate max-w-full text-[#FFFFFF]">
              {t.cart}
            </span>
          </button>

          {/* 4. Orders */}
          {user ? (
            <Link
              href={`/${lang}/orders`}
              replace={isOrders || isProfile}
              id="tab-orders"
              onClick={(e) => {
                if (isOrders && !isTrackingPage) e.preventDefault();
                closeAllSheets();
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full relative transition-colors ${
                isOrders ? 'text-[#141414]' : 'text-[#8C867E]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <ReceiptText
                  size={20}
                  strokeWidth={isOrders ? 2.1 : 1.65}
                  className={isOrders ? 'text-[#141414]' : ''}
                />
                {latestActiveOrder && (
                  <span className="absolute -top-0.5 -right-1 w-2.5 h-2.5 rounded-full bg-[#16A34A] ring-2 ring-[#FFFFFF]" />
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
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full cursor-pointer transition-colors ${
                isOrders ? 'text-[#141414]' : 'text-[#8C867E]'
              }`}
            >
              <ReceiptText
                size={20}
                strokeWidth={isOrders ? 2.1 : 1.65}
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
              replace={isOrders || isProfile}
              id="tab-profile"
              onClick={(e) => {
                if (isProfile) e.preventDefault();
                closeAllSheets();
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors ${
                isProfile ? 'text-[#141414]' : 'text-[#8C867E]'
              }`}
            >
              <User size={20} strokeWidth={isProfile ? 2.1 : 1.65} />
              <span className={`text-[11px] truncate max-w-full ${isProfile ? 'font-semibold' : 'font-medium'}`}>
                {t.profile}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              id="tab-profile-guest"
              onClick={() => openAuthModal(`/${lang}/profile`)}
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full text-[#8C867E] cursor-pointer transition-colors"
            >
              <User size={20} strokeWidth={1.65} />
              <span className="text-[11px] font-medium truncate max-w-full">{t.profile}</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
