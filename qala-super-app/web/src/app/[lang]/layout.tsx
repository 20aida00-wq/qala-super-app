import React from 'react';
import type { Metadata } from 'next';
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = normalizeLang(rawLang);
  if (lang === 'kz') {
    return {
      title: 'QALA — Абай қаласының Super App сервисі | Жылдам жеткізу',
      description:
        'Абай қаласында тамақ, азық-түлік, гүлдер, кофе және дәрі-дәрмекті 15–35 минутта жеткізу. Kaspi Pay, бонустар және QALA Plus.',
    };
  }
  return {
    title: 'QALA — Городской Super App г. Абай | Быстрая доставка',
    description:
      'Быстрая доставка еды, продуктов, цветов, кофе и лекарств за 15–35 минут в городе Абай. Kaspi Pay, бонусы и QALA Plus.',
  };
}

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
      {/* Easter egg hidden behind iPhone Dynamic Island in standalone PWA mode (revealed on screenshots) */}
      <div
        aria-hidden="true"
        className="hidden [@media(display-mode:standalone)]:flex md:!hidden fixed top-[15px] left-1/2 -translate-x-1/2 z-[88] pointer-events-none select-none items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#141414]/90 text-[#FACC15] border border-[#FACC15]/30 text-[10px] font-bold tracking-tight whitespace-nowrap shadow-sm"
      >
        <span>👀</span>
        <span>Скринишь? · QALA</span>
      </div>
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
