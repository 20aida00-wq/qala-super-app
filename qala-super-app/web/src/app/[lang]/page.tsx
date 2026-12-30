'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Percent,
  Search,
  SlidersHorizontal,
  Star,
  Store as StoreIcon,
  Zap,
} from 'lucide-react';
import { StoriesViewer, type StoryItem, type StoryOriginRect } from '@/components/StoriesViewer';
import { ErrorRetryState } from '@/components/ErrorRetryState';
import { ComboOfDaySheet, type DailyDealItem } from '@/components/ComboOfDaySheet';
import {
  HomeFilterSheet,
  DEFAULT_HOME_FILTERS,
  applyHomeFilters,
  type HomeFilterState,
} from '@/components/HomeFilterSheet';
import { useQala } from '@/context/QalaContext';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Banner, Category, Store } from '@/lib/types';

export default function HomePage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);
  const router = useRouter();
  const {
    openSearchSheet,
    openCategorySheet,
    openStoreSheet,
    openProductModal,
    isCartDrawerOpen,
    isSearchSheetOpen,
    isCategorySheetOpen,
    storeSheetSlug,
  } = useQala();

  const [categories, setCategories] = useState<Category[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [dailyDeals, setDailyDeals] = useState<DailyDealItem[]>([]);
  const [comboPopupOpen, setComboPopupOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTag, setActiveTag] = useState<string>('');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [filters, setFilters] = useState<HomeFilterState>(DEFAULT_HOME_FILTERS);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [storyOriginRect, setStoryOriginRect] = useState<StoryOriginRect | null>(null);
  const storyCircleRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [viewedStories, setViewedStories] = useState<Record<string, boolean>>({});

  const getStoryOriginRect = (storyId: string): StoryOriginRect | null => {
    const el = storyCircleRefs.current[storyId];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (mounted) {
        setLoading(true);
        setLoadError(false);
      }
      try {
        const res = await fetch('/api/v1/home');
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        if (mounted) {
          setCategories(data.categories || []);
          setBanners(data.banners || []);
          setStores(data.stores || []);
          setDailyDeals(data.dailyDeals || []);
          setLoadError(false);
          setLoading(false);
        }
      } catch {
        if (mounted) {
          setLoadError(true);
          setLoading(false);
        }
      }
    };
    void load();
    window.addEventListener('online', load);
    return () => {
      mounted = false;
      window.removeEventListener('online', load);
    };
  }, [reloadKey]);

  useEffect(() => {
    if (loading || dailyDeals.length === 0) return;
    if (isCartDrawerOpen || isSearchSheetOpen || isCategorySheetOpen || Boolean(storeSheetSlug)) return;
    try {
      if (sessionStorage.getItem('qala_combo_popup_seen') === '1') return;
    } catch {
      // ignore
    }
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem('qala_combo_popup_seen', '1');
      } catch {
        // ignore
      }
      setComboPopupOpen(true);
    }, 750);
    return () => clearTimeout(timer);
  }, [loading, dailyDeals.length, isCartDrawerOpen, isSearchSheetOpen, isCategorySheetOpen, storeSheetSlug]);

  const quickTags = [
    { id: 'open_now', label: lang === 'kz' ? 'Қазір ашық' : 'Работают сейчас', Icon: CheckCircle2 },
    { id: 'under_30', label: lang === 'kz' ? '30 мин дейін' : 'До 30 мин', Icon: Zap },
    { id: 'discounts', label: lang === 'kz' ? 'Акциялар' : 'Акции', Icon: Percent },
    { id: 'pickup', label: lang === 'kz' ? 'Өзі алып кету' : 'Самовывоз', Icon: StoreIcon },
    { id: 'rating45', label: lang === 'kz' ? 'Рейтинг 4.5+' : 'Рейтинг 4.5+', Icon: Star, iconClass: 'fill-[#F59E0B] text-[#F59E0B]' },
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

  const activeFilterCount =
    (filters.maxEta !== 'any' ? 1 : 0) +
    filters.cuisines.length +
    (filters.openNow ? 1 : 0) +
    (filters.discount ? 1 : 0) +
    (filters.pickup ? 1 : 0) +
    (filters.rating45 ? 1 : 0);

  const [isNightHour] = useState(() => {
    const h = new Date().getHours();
    return h >= 23 || h < 7;
  });

  const filteredStores = applyHomeFilters(stores, filters)
    .filter((s) => {
      if (!activeTag) return true;
      if (activeTag === 'open_now') return s.isOpen;
      if (activeTag === 'under_30') return s.etaMax <= 30;
      if (activeTag === 'discounts') return s.hasDiscount;
      if (activeTag === 'pickup') return true;
      if (activeTag === 'rating45') return s.rating >= 4.5;
      return s.tags.includes(activeTag);
    })
    .sort((a, b) => {
      if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
      if (isNightHour) {
        const aNight = a.workingHours?.includes('24/7') || a.categorySlug === 'pharmacy' ? 1 : 0;
        const bNight = b.workingHours?.includes('24/7') || b.categorySlug === 'pharmacy' ? 1 : 0;
        if (aNight !== bNight) return bNight - aNight;
      }
      return 0;
    });

  const mainBanner = banners[0];

  return (
    <div className="qala-container pt-2.5 pb-[calc(86px+env(safe-area-inset-bottom))] md:py-7 space-y-3 md:space-y-7">
      <h1 className="sr-only">
        QALA — {lang === 'kz' ? 'Абай қаласында жедел жеткізу витринасы' : 'Городской сервис экспресс-доставки в г. Абай'}
      </h1>

      {/* MOBILE SEARCH BAR BELOW HEADER — opens Search & Kitchens Catalog (TZ Section 2: no duplicate Filter button) */}
      <button
        type="button"
        id="mobile-home-search-input"
        onClick={() => openSearchSheet()}
        className="md:hidden w-full h-11 px-4 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] flex items-center gap-2.5 text-left text-[14px] text-[#6F6A63] cursor-pointer qala-press"
      >
        <Search size={17} strokeWidth={1.7} className="text-[#6F6A63] shrink-0" />
        <span className="truncate">{t.searchPlaceholder}</span>
      </button>

      {/* QUICK TAG CHIPS + CIRCULAR STORIES CAROUSEL */}
      <section aria-label="Quick tags and collections" className="space-y-3 md:space-y-4">
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {/* 1st item: Circular Categories & Filters button */}
          <button
            type="button"
            id="home-circular-filter-btn"
            onClick={() => setFilterSheetOpen(true)}
            aria-label={lang === 'kz' ? 'Санаттар мен сүзгілер' : 'Категории и фильтры'}
            className={`relative w-9 h-9 rounded-full shrink-0 flex items-center justify-center border cursor-pointer qala-press ${
              activeFilterCount > 0
                ? 'bg-[#141414] text-[#FFFFFF] border-[#141414]'
                : 'bg-[#FFFFFF] text-[#141414] border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:bg-[#F3EFEA]'
            }`}
          >
            <SlidersHorizontal size={15} strokeWidth={1.85} />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] font-bold flex items-center justify-center ring-2 ring-[#FAF8F5]">
                {activeFilterCount}
              </span>
            )}
          </button>

          {quickTags.map((tag) => {
            const active = activeTag === tag.id;
            const TagIcon = tag.Icon;
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => setActiveTag((prev) => (prev === tag.id ? '' : tag.id))}
                className={`qala-chip px-3.5 py-1.5 md:px-4 md:py-2 text-[13px] md:text-[14px] shrink-0 inline-flex items-center gap-1.5 ${
                  active ? 'qala-chip-active' : ''
                }`}
              >
                <TagIcon
                  size={13}
                  strokeWidth={1.8}
                  className={`shrink-0 ${'iconClass' in tag && tag.iconClass ? tag.iconClass : ''}`}
                />
                <span>{tag.label}</span>
              </button>
            );
          })}
        </div>

        {/* Circular Stories Row (Instagram-style with warm beige ring) */}
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center justify-start gap-3.5 sm:gap-6 overflow-x-auto no-scrollbar pt-0.5">
          {stories.map((story, idx) => {
            const isViewed = Boolean(viewedStories[story.id]);
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => {
                  setStoryOriginRect(getStoryOriginRect(story.id));
                  setActiveStoryIndex(idx);
                }}
                className="group flex flex-col items-center gap-1.5 shrink-0 w-[62px] sm:w-[76px] cursor-pointer qala-press"
              >
                <div
                  ref={(el) => {
                    storyCircleRefs.current[story.id] = el;
                  }}
                  className={`relative w-[58px] h-[58px] sm:w-[72px] sm:h-[72px] rounded-full p-[2.5px] sm:p-[3px] bg-[#FAF8F5] transition-shadow duration-200 ${
                    isViewed
                      ? 'ring-[1.5px] ring-[#E5DFD7]'
                      : 'ring-[1.75px] ring-[#141414]/35 group-hover:ring-[#141414]/65'
                  }`}
                >
                  <img
                    src={story.image}
                    alt={story.label}
                    className="w-full h-full rounded-full object-cover"
                  />
                  {story.hasPercentBadge && (
                    <span className="absolute top-0 left-0 sm:top-0.5 sm:left-0.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#EAB308] text-[#FFFFFF] flex items-center justify-center shadow-xs ring-2 ring-[#FAF8F5]">
                      <Percent size={10} strokeWidth={2.4} />
                    </span>
                  )}
                </div>
                <span className="text-[11px] sm:text-[12px] font-medium text-[#141414] truncate max-w-full">
                  {story.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* BENTO CATEGORY SHOWCASE */}
      <section aria-label={t.categories}>
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-4">
            <div className="col-span-2 h-[120px] md:h-[196px] qala-skeleton !rounded-[22px]" />
            <div className="col-span-1 h-[124px] md:h-[196px] qala-skeleton !rounded-[22px]" />
            <div className="col-span-1 h-[124px] md:h-[196px] qala-skeleton !rounded-[22px]" />
            <div className="hidden md:block col-span-1 h-[196px] qala-skeleton !rounded-[22px]" />
            <div className="hidden md:block col-span-1 h-[196px] qala-skeleton !rounded-[22px]" />
            <div className="col-span-2 h-[112px] md:h-[196px] qala-skeleton !rounded-[22px]" />
          </div>
        ) : loadError ? (
          <ErrorRetryState lang={lang} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-4 qala-animate-in">
            {/* 1. RESTAURANTS */}
            {restaurantsCat && (
              <Link
                href={`/${lang}/restaurants`}
                id="bento-restaurants-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('restaurants');
                }}
                className="col-span-2 relative h-[120px] md:h-[196px] rounded-[22px] overflow-hidden group border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] qala-press"
              >
                <img
                  src={restaurantsCat.image}
                  alt={pickText(lang, restaurantsCat.nameRu, restaurantsCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#141414]/75 via-[#141414]/30 to-transparent" />
                <div className="absolute inset-0 p-3.5 md:p-5 flex flex-col justify-between">
                  <div className="space-y-1 md:space-y-1.5">
                    <h2 className="text-[18px] md:text-[22px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, restaurantsCat.nameRu, restaurantsCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 md:px-3 md:py-1 rounded-full bg-[#EAB308] text-[#FFFFFF] text-[11px] md:text-[12px] font-bold">
                      {pickText(lang, restaurantsCat.badgeRu, restaurantsCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12px] md:text-[14px] text-[#FFFFFF]/90 font-medium max-w-[260px]">
                    {pickText(lang, restaurantsCat.subtitleRu, restaurantsCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* 2. GROCERIES */}
            {groceriesCat && (
              <Link
                href={`/${lang}/groceries`}
                id="bento-groceries-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('groceries');
                }}
                className="col-span-1 relative h-[124px] md:h-[196px] rounded-[22px] overflow-hidden group bg-[#F3EFEA] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] qala-press"
              >
                <img
                  src={groceriesCat.image}
                  alt={pickText(lang, groceriesCat.nameRu, groceriesCat.nameKz)}
                  className="w-full h-full object-cover object-right-bottom transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 p-3 md:p-4 flex flex-col justify-between">
                  <div className="space-y-1 md:space-y-1.5">
                    <h2 className="text-[16px] md:text-[20px] font-bold text-[#141414] leading-tight">
                      {pickText(lang, groceriesCat.nameRu, groceriesCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/95 text-[#141414] text-[11px] font-semibold shadow-2xs">
                      {pickText(lang, groceriesCat.badgeRu, groceriesCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[11px] md:text-[12px] text-[#6F6A63] font-medium max-w-[108px] leading-snug">
                    {pickText(lang, groceriesCat.subtitleRu, groceriesCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* 3. COFFEE & DESSERTS */}
            {coffeeCat && (
              <Link
                href={`/${lang}/coffee`}
                id="bento-coffee-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('coffee');
                }}
                className="col-span-1 relative h-[124px] md:h-[196px] rounded-[22px] overflow-hidden group border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] qala-press"
              >
                <img
                  src={coffeeCat.image}
                  alt={pickText(lang, coffeeCat.nameRu, coffeeCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#141414]/60 via-[#141414]/20 to-[#141414]/65" />
                <div className="absolute inset-0 p-3 md:p-4 flex flex-col justify-between">
                  <div className="space-y-1 md:space-y-1.5">
                    <h2 className="text-[16px] md:text-[20px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, coffeeCat.nameRu, coffeeCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs text-[#141414] text-[11px] font-semibold">
                      {pickText(lang, coffeeCat.badgeRu, coffeeCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[11px] md:text-[12px] text-[#FFFFFF]/90 font-medium max-w-[125px] leading-snug">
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
                className="hidden md:block col-span-1 relative h-[196px] rounded-[22px] overflow-hidden group bg-[#F3EFEA] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] qala-press"
              >
                <img
                  src={pharmacyCat.image}
                  alt={pickText(lang, pharmacyCat.nameRu, pharmacyCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414]/65 via-transparent to-[#141414]/35" />
                <div className="absolute inset-0 p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[20px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, pharmacyCat.nameRu, pharmacyCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs text-[#141414] text-[11px] font-semibold">
                      {pickText(lang, pharmacyCat.badgeRu, pharmacyCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#FFFFFF]/90 font-medium leading-snug">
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
                className="hidden md:block col-span-1 relative h-[196px] rounded-[22px] overflow-hidden group bg-[#F3EFEA] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] qala-press"
              >
                <img
                  src={petsCat.image}
                  alt={pickText(lang, petsCat.nameRu, petsCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141414]/60 via-transparent to-[#141414]/30" />
                <div className="absolute inset-0 p-4 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <h2 className="text-[20px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, petsCat.nameRu, petsCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs text-[#141414] text-[11px] font-semibold">
                      {pickText(lang, petsCat.badgeRu, petsCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#FFFFFF]/90 font-medium leading-snug">
                    {pickText(lang, petsCat.subtitleRu, petsCat.subtitleKz)}
                  </p>
                </div>
              </Link>
            )}

            {/* 4. FLOWERS & GIFTS */}
            {flowersCat && (
              <Link
                href={`/${lang}/flowers`}
                id="bento-flowers-card"
                onClick={(e) => {
                  e.preventDefault();
                  openCategorySheet('flowers');
                }}
                className="col-span-2 relative h-[112px] md:h-[196px] rounded-[22px] overflow-hidden group border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] qala-press"
              >
                <img
                  src={flowersCat.image}
                  alt={pickText(lang, flowersCat.nameRu, flowersCat.nameKz)}
                  className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#141414]/65 via-[#141414]/25 to-transparent" />
                <div className="absolute inset-0 p-3.5 md:p-5 flex flex-col justify-between">
                  <div className="space-y-1 md:space-y-1.5">
                    <h2 className="text-[18px] md:text-[22px] font-bold text-[#FFFFFF] leading-tight">
                      {pickText(lang, flowersCat.nameRu, flowersCat.nameKz)}
                    </h2>
                    <span className="inline-block px-2.5 py-0.5 md:px-3 md:py-1 rounded-full bg-[#FFFFFF]/92 backdrop-blur-xs text-[#141414] text-[11px] md:text-[12px] font-semibold">
                      {pickText(lang, flowersCat.badgeRu, flowersCat.badgeKz)}
                    </span>
                  </div>
                  <p className="text-[12px] md:text-[14px] text-[#FFFFFF]/95 font-medium max-w-[250px]">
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
          <div className="relative rounded-[22px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] overflow-hidden flex items-center justify-between px-4 py-3.5 md:px-7 md:py-5 min-h-[76px] md:min-h-[116px]">
            <img
              src={mainBanner.image}
              alt="QALA Express Delivery"
              className="absolute right-0 top-0 h-full w-[52%] md:w-[42%] object-cover object-top opacity-90 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FFFFFF] via-[#FFFFFF]/95 to-transparent pointer-events-none" />

            <div className="relative z-10 max-w-[66%] sm:max-w-[68%]">
              <h2 className="text-[14px] md:text-[20px] font-bold text-[#141414] leading-snug">
                {pickText(lang, mainBanner.titleRu, mainBanner.titleKz)}
              </h2>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(mainBanner.promoCode).catch(() => {});
                  setCopiedPromo(true);
                  setTimeout(() => setCopiedPromo(false), 2000);
                }}
                className="text-[11px] md:text-[14px] text-[#6F6A63] hover:text-[#141414] mt-0.5 md:mt-1 inline-flex items-center gap-1.5 text-left cursor-pointer transition-colors"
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
              className="relative z-10 px-4 py-2 md:px-6 md:py-2.5 rounded-full bg-[#EAB308] hover:bg-[#CA8A04] text-[#FFFFFF] text-[13px] md:text-[14px] font-bold shadow-[var(--shadow-soft)] shrink-0 qala-press"
            >
              {pickText(lang, mainBanner.ctaRu, mainBanner.ctaKz)}
            </Link>
          </div>
        </section>
      )}

      {/* RECOMMENDED FEED */}
      <section aria-labelledby="recommended-heading" className="space-y-3 md:space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 id="recommended-heading" className="text-[18px] md:text-[22px] font-bold text-[#141414]">
              {t.recommendedForYou}
            </h2>
            {dailyDeals.length > 0 && (
              <button
                type="button"
                onClick={() => setComboPopupOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF9C3] border border-[#EAB308]/50 text-[#141414] hover:bg-[#FEF08A] px-3 py-1 text-[12px] font-bold cursor-pointer qala-press"
              >
                <Percent size={12} strokeWidth={2.2} className="text-[#A16207]" />
                <span>{lang === 'kz' ? 'Күн комбосы' : 'Комбо дня'}</span>
              </button>
            )}
            {activeTag && (
              <button
                type="button"
                onClick={() => setActiveTag('')}
                className="px-2.5 py-0.5 rounded-full bg-[#F3EFEA] border border-[#ECE6DE] text-[#141414] text-[12px] font-medium cursor-pointer"
              >
                × {quickTags.find((x) => x.id === activeTag)?.label}
              </button>
            )}
          </div>
          <Link
            href={`/${lang}/search`}
            className="inline-flex items-center gap-1 text-[13px] md:text-[14px] font-medium text-[#6F6A63] hover:text-[#141414] transition-colors"
          >
            <span>{t.seeAll}</span>
            <ChevronRight size={16} strokeWidth={1.6} />
          </Link>
        </div>

        {loading ? (
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="min-w-[258px] h-[82px] qala-skeleton !rounded-[18px] shrink-0" />
            ))}
          </div>
        ) : loadError ? null : (
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2 qala-animate-in">
            {filteredStores.map((st) => {
              const name = pickText(lang, st.nameRu, st.nameKz);
              const cuisine = pickText(lang, st.cuisineRu, st.cuisineKz);
              return (
                <Link
                  key={st.slug}
                  href={`/${lang}/store/${st.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    openStoreSheet(st.slug, st);
                  }}
                  className="min-w-[258px] sm:min-w-[276px] p-2.5 rounded-[18px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] hover:border-[#DFD8CE] hover:shadow-[var(--shadow-lift)] flex items-center gap-3 shrink-0 group qala-press"
                >
                  <div className="relative w-[62px] h-[62px] rounded-[12px] overflow-hidden shrink-0 bg-[#F3EFEA]">
                    <img
                      src={st.image}
                      alt={name}
                      loading="lazy"
                      className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:scale-[1.04] ${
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
          originRect={storyOriginRect}
          getOriginRect={getStoryOriginRect}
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
      <HomeFilterSheet
        open={filterSheetOpen}
        lang={lang}
        appliedFilters={filters}
        onClose={() => setFilterSheetOpen(false)}
        onApply={(next) => setFilters(next)}
      />
      <ComboOfDaySheet
        open={comboPopupOpen}
        onClose={() => setComboPopupOpen(false)}
        deals={dailyDeals}
        lang={lang}
      />
    </div>
  );
}
