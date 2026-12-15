'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ChevronRight, Percent, Search, SlidersHorizontal, Check } from 'lucide-react';
import { StoreCard } from '@/components/StoreCard';
import { useQala } from '@/context/QalaContext';
import { normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Banner, Category, Store } from '@/lib/types';

export default function HomePage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);
  const router = useRouter();
  const { openCategorySheet } = useQala();

  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState<string>('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [copiedPromo, setCopiedPromo] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await fetch('/api/v1/home');
        if (res.ok && mounted) {
          const data = await res.json();
          setCategories(data.categories || []);
          setBanners(data.banners || []);
          setStores(data.stores || []);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const quickTags = [
    { id: 'pizza', label: t.tags.pizza },
    { id: 'breakfast', label: t.tags.breakfast },
    { id: 'coffee', label: t.tags.coffee },
    { id: 'flowers', label: t.tags.flowers },
    { id: 'express', label: t.tags.express },
    { id: 'asian', label: t.tags.asian },
  ];

  // Circular Collections Carousel matching imageоо.jpeg
  const circularCollections = [
    {
      id: 'discounts',
      label: t.tags.discounts,
      image: '/images/food-pizza.jpg',
      href: `/${lang}/search?discount=true`,
      hasPercentBadge: true,
    },
    {
      id: 'breakfast',
      label: t.tags.breakfast,
      image: '/images/food-breakfast.jpg',
      href: `/${lang}/search?tag=breakfast`,
      hasPercentBadge: false,
    },
    {
      id: 'coffee',
      label: t.tags.coffee,
      image: '/images/bento-coffee.jpg',
      href: `/${lang}/coffee`,
      hasPercentBadge: false,
    },
    {
      id: 'pharmacy',
      label: lang === 'kz' ? 'Дәріхана' : 'Аптека',
      image: '/images/cat-pharmacy.jpg',
      href: `/${lang}/pharmacy`,
      hasPercentBadge: false,
    },
    {
      id: 'pets',
      label: lang === 'kz' ? 'Зоотауарлар' : 'Зоотовары',
      image: '/images/cat-pets.jpg',
      href: `/${lang}/pets`,
      hasPercentBadge: false,
    },
  ];

  const catBySlug = (slug: string) => categories.find((c) => c.slug === slug);
  const restaurantsCat = catBySlug('restaurants');
  const groceriesCat = catBySlug('groceries');
  const coffeeCat = catBySlug('coffee');
  const flowersCat = catBySlug('flowers');
  const pharmacyCat = catBySlug('pharmacy');
  const petsCat = catBySlug('pets');

  const filteredStores = activeTag
    ? stores.filter((s) => s.tags.includes(activeTag))
    : stores;

  const mainBanner = banners[0];

  return (
    <div className="qala-container py-4 md:py-7 space-y-6 md:space-y-8">
      <h1 className="sr-only">
        QALA — {lang === 'kz' ? 'Абай қаласында жедел жеткізу витринасы' : 'Городской сервис экспресс-доставки в г. Абай'}
      </h1>

      {/* MOBILE SEARCH BAR BELOW HEADER (Section 5.1 & imageоо.jpeg) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push(
            `/${lang}/search${mobileQuery.trim() ? `?q=${encodeURIComponent(mobileQuery.trim())}` : ''}`
          );
        }}
        className="md:hidden relative flex items-center"
      >
        <Search
          size={18}
          strokeWidth={1.5}
          className="absolute left-3.5 text-[#6B7280] pointer-events-none"
        />
        <input
          id="mobile-home-search-input"
          type="text"
          value={mobileQuery}
          onChange={(e) => setMobileQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full h-11 pl-10 pr-12 rounded-[14px] bg-[#F3F4F6] text-[16px] md:text-[14px] text-[#111111] placeholder-[#6B7280] focus:bg-[#FFFFFF] focus:border focus:border-[#111111] focus:outline-none"
        />
        <Link
          href={`/${lang}/search`}
          aria-label={t.filters}
          className="absolute right-2.5 pl-2.5 border-l border-[#D1D5DB] h-6 flex items-center justify-center text-[#111111]"
        >
          <SlidersHorizontal size={16} strokeWidth={1.6} />
        </Link>
      </form>

      {/* QUICK TAG CHIPS + CIRCULAR COLLECTIONS CAROUSEL (Section 5.1 & imageоо.jpeg) */}
      <section aria-label="Quick tags and collections" className="space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {quickTags.map((tag) => {
            const active = activeTag === tag.id;
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => setActiveTag((prev) => (prev === tag.id ? '' : tag.id))}
                className={`qala-chip px-3.5 py-2 text-[13.5px] shrink-0 ${
                  active ? 'qala-chip-active' : ''
                }`}
              >
                {tag.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => openCategorySheet(null)}
            className="hidden md:inline-flex qala-chip px-3.5 py-2 text-[13.5px] shrink-0 text-[#6B7280]"
          >
            <span>{t.allCategories}</span>
            <ChevronRight size={14} strokeWidth={1.5} />
          </button>
        </div>

        {/* Circular Collections Row */}
        <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-6 overflow-x-auto no-scrollbar pt-1">
          {circularCollections.map((col) => {
            const catMap: Record<string, string> = {
              coffee: 'coffee',
              pharmacy: 'pharmacy',
              pets: 'pets',
            };
            const targetCat = catMap[col.id];
            return (
              <Link
                key={col.id}
                href={col.href}
                onClick={(e) => {
                  if (targetCat) {
                    e.preventDefault();
                    openCategorySheet(targetCat);
                  }
                }}
                className="group flex flex-col items-center gap-1.5 shrink-0 w-[64px] sm:w-[74px] qala-press"
              >
              <div className="relative w-[62px] h-[62px] sm:w-[70px] sm:h-[70px] rounded-full p-[2.5px] border border-[#E5E7EB] group-hover:border-[#111111] transition-colors bg-[#FFFFFF]">
                <img
                  src={col.image}
                  alt={col.label}
                  className="w-full h-full rounded-full object-cover"
                />
                {col.hasPercentBadge && (
                  <span className="absolute top-1 left-1 w-6 h-6 rounded-full bg-[#111111] text-[#FFFFFF] flex items-center justify-center shadow">
                    <Percent size={12} strokeWidth={2.2} />
                  </span>
                )}
              </div>
              <span className="text-[12px] font-medium text-[#111111] truncate max-w-full">
                {col.label}
              </span>
            </Link>
            );
          })}
        </div>
      </section>

      {/* BENTO CATEGORY SHOWCASE (Section 5.1: Asymmetric on Mobile matching imageоо.jpeg, 4-col 2-row Bento on Desktop) */}
      <section aria-label={t.categories}>
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            <div className="col-span-2 h-[156px] md:h-[190px] qala-skeleton" />
            <div className="col-span-1 h-[156px] md:h-[190px] qala-skeleton" />
            <div className="col-span-1 h-[156px] md:h-[190px] qala-skeleton" />
            <div className="hidden md:block col-span-1 h-[190px] qala-skeleton" />
            <div className="hidden md:block col-span-1 h-[190px] qala-skeleton" />
            <div className="col-span-2 h-[146px] md:h-[190px] qala-skeleton" />
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 qala-animate-in">
            {/* 1. RESTAURANTS — Full-width on Mobile (col-span-2), 2 cols on Desktop */}
            {restaurantsCat && (
              <Link
                href={`/${lang}/restaurants`}
                id="bento-restaurants-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('restaurants');
                }}
                className="col-span-2 relative h-[154px] md:h-[196px] rounded-[16px] overflow-hidden group border border-[#E5E7EB] hover:border-[#111111] transition-all qala-press"
              >
                <img
                  src={restaurantsCat.image}
                  alt={pickText(lang, restaurantsCat.nameRu, restaurantsCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#111111]/75 via-[#111111]/30 to-transparent" />
                <div className="absolute inset-0 p-4 md:p-5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[20px] md:text-[23px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, restaurantsCat.nameRu, restaurantsCat.nameKz)}
                    </h2>
                    <span className="inline-block px-3 py-1 rounded-full bg-[#FFFFFF]/90 text-[#111111] text-[11.5px] font-semibold">
                      {pickText(lang, restaurantsCat.badgeRu, restaurantsCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12.5px] md:text-[13.5px] text-[#FFFFFF]/90 font-medium max-w-[260px]">
                    {pickText(lang, restaurantsCat.subtitleRu, restaurantsCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* 2. GROCERIES — Square card left on Mobile (light #F3F4F6 surface matching imageоо.jpeg!), 1 col on Desktop */}
            {groceriesCat && (
              <Link
                href={`/${lang}/groceries`}
                id="bento-groceries-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('groceries');
                }}
                className="col-span-1 relative h-[158px] md:h-[196px] rounded-[16px] overflow-hidden group bg-[#F3F4F6] border border-[#E5E7EB] hover:border-[#111111] transition-all qala-press"
              >
                <img
                  src={groceriesCat.image}
                  alt={pickText(lang, groceriesCat.nameRu, groceriesCat.nameKz)}
                  className="w-full h-full object-cover object-right-bottom transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 p-3.5 md:p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[18px] md:text-[20px] font-bold text-[#111111] leading-tight">
                      {pickText(lang, groceriesCat.nameRu, groceriesCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF] text-[#111111] text-[11px] font-semibold shadow-xs">
                      {pickText(lang, groceriesCat.badgeRu, groceriesCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6B7280] font-medium max-w-[108px] leading-snug">
                    {pickText(lang, groceriesCat.subtitleRu, groceriesCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* 3. COFFEE & DESSERTS — Square card right on Mobile, 1 col on Desktop */}
            {coffeeCat && (
              <Link
                href={`/${lang}/coffee`}
                id="bento-coffee-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('coffee');
                }}
                className="col-span-1 relative h-[158px] md:h-[196px] rounded-[16px] overflow-hidden group border border-[#E5E7EB] hover:border-[#111111] transition-all qala-press"
              >
                <img
                  src={coffeeCat.image}
                  alt={pickText(lang, coffeeCat.nameRu, coffeeCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#111111]/60 via-[#111111]/20 to-[#111111]/65" />
                <div className="absolute inset-0 p-3.5 md:p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[17px] md:text-[20px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, coffeeCat.nameRu, coffeeCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/90 text-[#111111] text-[11px] font-semibold">
                      {pickText(lang, coffeeCat.badgeRu, coffeeCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#FFFFFF]/90 font-medium max-w-[125px] leading-snug">
                    {pickText(lang, coffeeCat.subtitleRu, coffeeCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* Desktop Row 2 Extra Bento Tiles: Pharmacy (1 col) + Pets (1 col) */}
            {pharmacyCat && (
              <Link
                href={`/${lang}/pharmacy`}
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('pharmacy');
                }}
                className="hidden md:block col-span-1 relative h-[196px] rounded-[16px] overflow-hidden group bg-[#F3F4F6] border border-[#E5E7EB] hover:border-[#111111] transition-all qala-press"
              >
                <img
                  src={pharmacyCat.image}
                  alt={pickText(lang, pharmacyCat.nameRu, pharmacyCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/65 via-transparent to-[#111111]/35" />
                <div className="absolute inset-0 p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[20px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, pharmacyCat.nameRu, pharmacyCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/90 text-[#111111] text-[11px] font-semibold">
                      {pickText(lang, pharmacyCat.badgeRu, pharmacyCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#FFFFFF]/90 font-medium leading-snug">
                    {pickText(lang, pharmacyCat.subtitleRu, pharmacyCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {petsCat && (
              <Link
                href={`/${lang}/pets`}
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('pets');
                }}
                className="hidden md:block col-span-1 relative h-[196px] rounded-[16px] overflow-hidden group bg-[#F3F4F6] border border-[#E5E7EB] hover:border-[#111111] transition-all qala-press"
              >
                <img
                  src={petsCat.image}
                  alt={pickText(lang, petsCat.nameRu, petsCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/60 via-transparent to-[#111111]/30" />
                <div className="absolute inset-0 p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[20px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, petsCat.nameRu, petsCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/90 text-[#111111] text-[11px] font-semibold">
                      {pickText(lang, petsCat.badgeRu, petsCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#FFFFFF]/90 font-medium leading-snug">
                    {pickText(lang, petsCat.subtitleRu, petsCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* 4. FLOWERS & GIFTS — Full-width bottom on Mobile (col-span-2), 2 cols on Desktop */}
            {flowersCat && (
              <Link
                href={`/${lang}/flowers`}
                id="bento-flowers-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('flowers');
                }}
                className="col-span-2 relative h-[144px] md:h-[196px] rounded-[16px] overflow-hidden group border border-[#E5E7EB] hover:border-[#111111] transition-all qala-press"
              >
                <img
                  src={flowersCat.image}
                  alt={pickText(lang, flowersCat.nameRu, flowersCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#111111]/65 via-[#111111]/25 to-transparent" />
                <div className="absolute inset-0 p-4 md:p-5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[19px] md:text-[23px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, flowersCat.nameRu, flowersCat.nameKz)}
                    </h2>
                    <span className="inline-block px-3 py-1 rounded-full bg-[#FFFFFF]/90 text-[#111111] text-[11.5px] font-semibold">
                      {pickText(lang, flowersCat.badgeRu, flowersCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12.5px] md:text-[13.5px] text-[#FFFFFF]/95 font-medium max-w-[250px]">
                    {pickText(lang, flowersCat.subtitleRu, flowersCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}
          </div>
        )}
      </section>

      {/* HORIZONTAL PROMO BANNER (Section 5.1 & imageоо.jpeg: "Скидка 20% на первый заказ • Промокод: QALA20") */}
      {mainBanner && (
        <section aria-label="Promo">
          <div className="relative rounded-[16px] bg-[#F3F4F6] border border-[#E5E7EB] overflow-hidden flex items-center justify-between p-4 md:px-7 md:py-5 min-h-[88px] md:min-h-[116px]">
            <img
              src={mainBanner.image}
              alt="QALA Express Delivery"
              className="absolute right-0 top-0 h-full w-[52%] md:w-[42%] object-cover object-top opacity-90 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F3F4F6] via-[#F3F4F6]/95 to-transparent pointer-events-none" />

            <div className="relative z-10 max-w-[65%] sm:max-w-[68%]">
              <h2 className="text-[15.5px] md:text-[20px] font-bold text-[#111111] leading-snug">
                {pickText(lang, mainBanner.titleRu, mainBanner.titleKz)}
              </h2>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(mainBanner.promoCode).catch(() => {});
                  setCopiedPromo(true);
                  setTimeout(() => setCopiedPromo(false), 2000);
                }}
                className="text-[12px] md:text-[13.5px] text-[#6B7280] hover:text-[#111111] mt-1 inline-flex items-center gap-1.5 text-left cursor-pointer"
              >
                <span>{pickText(lang, mainBanner.subtitleRu, mainBanner.subtitleKz)}</span>
                {copiedPromo && (
                  <span className="inline-flex items-center gap-0.5 text-[#16A34A] font-semibold">
                    <Check size={13} strokeWidth={2} /> Скопировано
                  </span>
                )}
              </button>
            </div>

            <Link
              href={`/${lang}${mainBanner.targetUrl || '/restaurants'}`}
              id="promo-order-cta"
              className="relative z-10 px-4 md:px-6 py-2 md:py-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#111111] text-[#111111] hover:text-[#FFFFFF] border border-[#E5E7EB] hover:border-[#111111] text-[13px] md:text-[14px] font-semibold shadow-sm transition-all shrink-0"
            >
              {pickText(lang, mainBanner.ctaRu, mainBanner.ctaKz)}
            </Link>
          </div>
        </section>
      )}

      {/* RECOMMENDED FEED ("Рекомендуем вам" — 4 per row Desktop, 2 Tablet, 1–2 Mobile per Section 5.1) */}
      <section aria-labelledby="recommended-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h2 id="recommended-heading" className="text-[18px] md:text-[22px] font-bold text-[#111111]">
              {t.recommendedForYou}
            </h2>
            {activeTag && (
              <button
                type="button"
                onClick={() => setActiveTag('')}
                className="px-2.5 py-0.5 rounded-full bg-[#111111] text-[#FFFFFF] text-[11.5px] font-medium cursor-pointer"
              >
                × {quickTags.find((x) => x.id === activeTag)?.label}
              </button>
            )}
          </div>
          <Link
            href={`/${lang}/search`}
            className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[#6B7280] hover:text-[#111111]"
          >
            <span>{t.seeAll}</span>
            <ChevronRight size={16} strokeWidth={1.5} />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-[248px] qala-skeleton" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5 qala-animate-in">
            {filteredStores.map((st) => (
              <StoreCard key={st.slug} store={st} lang={lang} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
