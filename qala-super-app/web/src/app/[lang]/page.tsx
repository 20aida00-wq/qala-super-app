'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ChevronRight, Percent, RotateCcw, Search, SlidersHorizontal, Check, Star } from 'lucide-react';
import { StoriesViewer, type StoryItem } from '@/components/StoriesViewer';
import { useQala } from '@/context/QalaContext';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Banner, Category, Store } from '@/lib/types';

export default function HomePage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);
  const router = useRouter();
  const { openCategorySheet, openStoreSheet, openProductModal, lastOrder, repeatOrderToCart } = useQala();

  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState<string>('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [viewedStories, setViewedStories] = useState<Record<string, boolean>>({});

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

  // Instagram-style Circular Stories (each category has 3 slides; 3D cube rotates between categories)
  const stories: StoryItem[] = [
    {
      id: 'discounts',
      label: t.tags.discounts,
      image: '/images/food-pizza.jpg',
      hasPercentBadge: true,
      slides: [
        {
          id: 'discounts-1',
          image: '/images/food-pizza.jpg',
          href: `/${lang}/search?discount=true`,
          targetStoreSlug: 'dodo-pizza',
          targetProductId: 'p-dodo-1',
        },
        {
          id: 'discounts-2',
          image: '/images/bento-restaurants.jpg',
          href: `/${lang}/search?discount=true`,
          targetStoreSlug: 'dodo-pizza',
          targetProductId: 'p-dodo-4',
        },
        {
          id: 'discounts-3',
          image: '/images/food-asian.jpg',
          href: `/${lang}/search?discount=true`,
          targetStoreSlug: 'dodo-pizza',
          targetProductId: 'p-dodo-2',
        },
      ],
    },
    {
      id: 'breakfast',
      label: t.tags.breakfast,
      image: '/images/food-breakfast.jpg',
      hasPercentBadge: false,
      slides: [
        {
          id: 'breakfast-1',
          image: '/images/food-breakfast.jpg',
          href: `/${lang}/search?tag=breakfast`,
          targetStoreSlug: 'paul-bakery',
          targetProductId: 'p-paul-5',
        },
        {
          id: 'breakfast-2',
          image: '/images/food-bakery.jpg',
          href: `/${lang}/search?tag=breakfast`,
          targetStoreSlug: 'paul-bakery',
          targetProductId: 'p-paul-1',
        },
        {
          id: 'breakfast-3',
          image: '/images/bento-coffee.jpg',
          href: `/${lang}/search?tag=breakfast`,
          targetStoreSlug: 'paul-bakery',
          targetProductId: 'p-paul-2',
        },
      ],
    },
    {
      id: 'coffee',
      label: t.tags.coffee,
      image: '/images/bento-coffee.jpg',
      hasPercentBadge: false,
      slides: [
        {
          id: 'coffee-1',
          image: '/images/bento-coffee.jpg',
          href: `/${lang}/coffee`,
          targetStoreSlug: 'paul-bakery',
          targetProductId: 'p-paul-4',
        },
        {
          id: 'coffee-2',
          image: '/images/food-bakery.jpg',
          href: `/${lang}/coffee`,
          targetStoreSlug: 'paul-bakery',
          targetProductId: 'p-paul-3',
        },
        {
          id: 'coffee-3',
          image: '/images/food-breakfast.jpg',
          href: `/${lang}/coffee`,
          targetStoreSlug: 'paul-bakery',
          targetProductId: 'p-paul-1',
        },
      ],
    },
    {
      id: 'pharmacy',
      label: lang === 'kz' ? 'Дәріхана' : 'Аптека',
      image: '/images/cat-pharmacy.jpg',
      hasPercentBadge: false,
      slides: [
        {
          id: 'pharmacy-1',
          image: '/images/cat-pharmacy.jpg',
          href: `/${lang}/pharmacy`,
          targetStoreSlug: 'europharma',
          targetProductId: 'p-pharma-1',
        },
        {
          id: 'pharmacy-2',
          image: '/images/cat-cosmetics.jpg',
          href: `/${lang}/pharmacy`,
          targetStoreSlug: 'europharma',
          targetProductId: 'p-pharma-2',
        },
        {
          id: 'pharmacy-3',
          image: '/images/cat-market.jpg',
          href: `/${lang}/pharmacy`,
          targetCategory: 'pharmacy',
        },
      ],
    },
    {
      id: 'pets',
      label: lang === 'kz' ? 'Зоотауарлар' : 'Зоотовары',
      image: '/images/cat-pets.jpg',
      hasPercentBadge: false,
      slides: [
        {
          id: 'pets-1',
          image: '/images/cat-pets.jpg',
          href: `/${lang}/pets`,
          targetCategory: 'pets',
        },
        {
          id: 'pets-2',
          image: '/images/bento-groceries.jpg',
          href: `/${lang}/pets`,
          targetCategory: 'pets',
        },
        {
          id: 'pets-3',
          image: '/images/promo-courier.jpg',
          href: `/${lang}/pets`,
          targetCategory: 'pets',
        },
      ],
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
          className="w-full h-11 pl-10 pr-12 rounded-[14px] bg-[#F3EFEA] text-[16px] md:text-[14px] text-[#141414] placeholder-[#6F6A63] border border-[#E5DFD7]/70 focus:bg-[#FFFFFF] focus:border-[#141414] focus:outline-none"
        />
        <Link
          href={`/${lang}/search`}
          aria-label={t.filters}
          className="absolute right-2.5 pl-2.5 border-l border-[#D5CEC4] h-6 flex items-center justify-center text-[#141414]"
        >
          <SlidersHorizontal size={16} strokeWidth={1.6} />
        </Link>
      </form>

      {/* QUICK TAG CHIPS + CIRCULAR STORIES CAROUSEL */}
      <section aria-label="Quick tags and collections" className="space-y-4">
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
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
            className="hidden md:inline-flex qala-chip px-3.5 py-2 text-[13.5px] shrink-0 text-[#6F6A63]"
          >
            <span>{t.allCategories}</span>
            <ChevronRight size={14} strokeWidth={1.5} />
          </button>
        </div>

        {/* Circular Stories Row (Instagram-style with warm beige ring) */}
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center justify-start gap-4 sm:gap-6 overflow-x-auto no-scrollbar pt-1">
          {stories.map((story, idx) => {
            const isViewed = Boolean(viewedStories[story.id]);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => setActiveStoryIndex(idx)}
                className="group flex flex-col items-center gap-1.5 shrink-0 w-[68px] sm:w-[76px] cursor-pointer qala-press"
              >
                <div
                  className={`relative w-[66px] h-[66px] sm:w-[72px] sm:h-[72px] rounded-full p-[3px] bg-[#FAF8F5] transition-all ${
                    isViewed
                      ? 'ring-[1.5px] ring-[#E5DFD7]'
                      : 'ring-2 ring-[#CFC7BC]'
                  }`}
                >
                  <img
                    src={story.image}
                    alt={story.label}
                    className="w-full h-full rounded-full object-cover"
                  />
                  {story.hasPercentBadge && (
                    <span className="absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-[#141414] text-[#FFFFFF] flex items-center justify-center shadow">
                      <Percent size={12} strokeWidth={2.2} />
                    </span>
                  )}
                </div>
                <span className="text-[12px] font-medium text-[#141414] truncate max-w-full">
                  {story.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 1-TAP REPEAT LAST ORDER */}
      {lastOrder && (
        <section aria-label={lang === 'kz' ? 'Тапсырысты қайталау' : 'Повторить заказ'}>
          <button
            type="button"
            onClick={() => void repeatOrderToCart(lastOrder)}
            className="w-full rounded-[16px] bg-[#F3EFEA] border border-[#E5DFD7] hover:border-[#141414] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors qala-press cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[12px] bg-[#FAF8F5] border border-[#E5DFD7] flex items-center justify-center shrink-0 text-[#141414]">
                <RotateCcw size={18} strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#141414] truncate">
                  {lang === 'kz' ? 'Өткен тапсырысты қайталау' : 'Повторить прошлый заказ'}
                </p>
                <p className="text-[12px] text-[#6F6A63] truncate">
                  {lastOrder.storeNameRu} • {lastOrder.items.length}{' '}
                  {lang === 'kz' ? 'тауар' : 'поз.'} • {formatTenge(lastOrder.total)}
                </p>
              </div>
            </div>
            <span className="px-3.5 py-2 rounded-[11px] bg-[#141414] text-[#FFFFFF] text-[12.5px] font-semibold shrink-0">
              {lang === 'kz' ? 'Себетке' : 'В корзину'}
            </span>
          </button>
        </section>
      )}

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
                className="col-span-1 relative h-[158px] md:h-[196px] rounded-[16px] overflow-hidden group bg-[#F3EFEA] border border-[#E5DFD7] hover:border-[#141414] transition-all qala-press"
              >
                <img
                  src={groceriesCat.image}
                  alt={pickText(lang, groceriesCat.nameRu, groceriesCat.nameKz)}
                  className="w-full h-full object-cover object-right-bottom transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 p-3.5 md:p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[18px] md:text-[20px] font-bold text-[#141414] leading-tight">
                      {pickText(lang, groceriesCat.nameRu, groceriesCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF] text-[#141414] text-[11px] font-semibold shadow-xs">
                      {pickText(lang, groceriesCat.badgeRu, groceriesCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6F6A63] font-medium max-w-[108px] leading-snug">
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

      {/* HORIZONTAL PROMO BANNER */}
      {mainBanner && (
        <section aria-label="Promo">
          <div className="relative rounded-[16px] bg-[#F3EFEA] border border-[#E5DFD7] overflow-hidden flex items-center justify-between p-4 md:px-7 md:py-5 min-h-[88px] md:min-h-[116px]">
            <img
              src={mainBanner.image}
              alt="QALA Express Delivery"
              className="absolute right-0 top-0 h-full w-[52%] md:w-[42%] object-cover object-top opacity-90 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F3EFEA] via-[#F3EFEA]/95 to-transparent pointer-events-none" />

            <div className="relative z-10 max-w-[65%] sm:max-w-[68%]">
              <h2 className="text-[15.5px] md:text-[20px] font-bold text-[#141414] leading-snug">
                {pickText(lang, mainBanner.titleRu, mainBanner.titleKz)}
              </h2>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(mainBanner.promoCode).catch(() => {});
                  setCopiedPromo(true);
                  setTimeout(() => setCopiedPromo(false), 2000);
                }}
                className="text-[12px] md:text-[13.5px] text-[#6F6A63] hover:text-[#141414] mt-1 inline-flex items-center gap-1.5 text-left cursor-pointer"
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
              className="relative z-10 px-4 md:px-6 py-2 md:py-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#141414] text-[#141414] hover:text-[#FFFFFF] border border-[#E5DFD7] hover:border-[#141414] text-[13px] md:text-[14px] font-semibold shadow-sm transition-all shrink-0"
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
            <h2 id="recommended-heading" className="text-[18px] md:text-[22px] font-bold text-[#141414]">
              {t.recommendedForYou}
            </h2>
            {activeTag && (
              <button
                type="button"
                onClick={() => setActiveTag('')}
                className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11.5px] font-medium cursor-pointer"
              >
                × {quickTags.find((x) => x.id === activeTag)?.label}
              </button>
            )}
          </div>
          <Link
            href={`/${lang}/search`}
            className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[#6F6A63] hover:text-[#141414]"
          >
            <span>{t.seeAll}</span>
            <ChevronRight size={16} strokeWidth={1.5} />
          </Link>
        </div>

        {loading ? (
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="min-w-[242px] h-[68px] qala-skeleton shrink-0" />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-2 qala-animate-in">
            {filteredStores.map((st) => {
              const name = pickText(lang, st.nameRu, st.nameKz);
              const cuisine = pickText(lang, st.cuisineRu, st.cuisineKz);
              return (
                <Link
                  key={st.slug}
                  href={`/${lang}/store/${st.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    openStoreSheet(st.slug);
                  }}
                  className="min-w-[242px] sm:min-w-[260px] flex items-center gap-3 shrink-0 group qala-press"
                >
                  <div className="relative w-[64px] h-[64px] rounded-[13px] overflow-hidden shrink-0 bg-[#F3EFEA] border border-[#E5DFD7]">
                    <img
                      src={st.image}
                      alt={name}
                      loading="lazy"
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
                        !st.isOpen ? 'grayscale contrast-75 opacity-70' : ''
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold text-[#141414] truncate leading-tight">
                      {name}
                    </h3>
                    <p className="text-[12px] text-[#141414] flex items-center gap-1 mt-0.5 whitespace-nowrap">
                      <Star size={12} className="fill-[#F59E0B] text-[#F59E0B] shrink-0" />
                      <span className="font-semibold">{st.rating.toFixed(1)}</span>
                      <span className="text-[#6F6A63]">
                        • {st.etaMin} {t.deliveryMin} •{' '}
                        {st.deliveryFee === 0
                          ? t.freeDelivery
                          : `${t.deliveryFrom} ${formatTenge(st.deliveryFee)}`}
                      </span>
                    </p>
                    <p className="text-[12px] text-[#6F6A63] truncate mt-0.5">
                      {cuisine} • {t.minOrderFrom} {formatTenge(st.minOrder)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {activeStoryIndex !== null && (
        <StoriesViewer
          key={activeStoryIndex}
          stories={stories}
          initialIndex={activeStoryIndex}
          lang={lang}
          onClose={() => setActiveStoryIndex(null)}
          onViewed={(id) =>
            setViewedStories((prev) => (prev[id] ? prev : { ...prev, [id]: true }))
          }
          onAction={async (slide) => {
            if (slide.targetStoreSlug) {
              openStoreSheet(slide.targetStoreSlug);
              if (slide.targetProductId) {
                try {
                  const res = await fetch(`/api/v1/stores/${encodeURIComponent(slide.targetStoreSlug)}`);
                  if (res.ok) {
                    const stData = await res.json();
                    const prod = (stData.products || []).find(
                      (p: { id: string }) => p.id === slide.targetProductId
                    );
                    if (prod) {
                      openProductModal(prod, stData);
                    }
                  }
                } catch {
                  // StoreSheet is already open as fallback
                }
              }
            } else if (slide.targetCategory) {
              openCategorySheet(slide.targetCategory);
            } else {
              router.push(slide.href);
            }
          }}
        />
      )}
    </div>
  );
}
