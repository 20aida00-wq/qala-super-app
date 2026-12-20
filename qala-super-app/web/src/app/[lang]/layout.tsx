import React from 'react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { MobileTabBar } from '@/components/MobileTabBar';
import { CartDrawer } from '@/components/CartDrawer';
import { AddressModal } from '@/components/AddressModal';
import { AuthModal } from '@/components/AuthModal';
import { ProductModal } from '@/components/ProductModal';
import { CategorySheet } from '@/components/CategorySheet';
import { SearchCatalogSheet } from '@/components/SearchCatalogSheet';
import { StoreSheet } from '@/components/StoreSheet';
import { PageTransition } from '@/components/PageTransition';
import { PwaBanner } from '@/components/PwaBanner';
import { ToastRack } from '@/components/ToastRack';
import { normalizeLang } from '@/lib/format';

export default async function LocalizedLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = normalizeLang(rawLang);

  return (
    <div className="min-h-dvh flex flex-col bg-[#FAF8F5]">
      <Header lang={lang} />
      <PwaBanner lang={lang} />
      <main className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer lang={lang} />
      <MobileTabBar lang={lang} />
      <SearchCatalogSheet lang={lang} />
      <CategorySheet lang={lang} />
      <StoreSheet lang={lang} />
      <CartDrawer lang={lang} />
      <AddressModal lang={lang} />
      <AuthModal lang={lang} />
      <ProductModal lang={lang} />
      <ToastRack />
    </div>
  );
}
