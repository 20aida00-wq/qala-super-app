import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'qala.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS cities (
    slug TEXT PRIMARY KEY,
    name_ru TEXT NOT NULL,
    name_kz TEXT NOT NULL,
    center_lat REAL NOT NULL,
    center_lng REAL NOT NULL,
    radius_km REAL NOT NULL,
    base_delivery_fee INTEGER NOT NULL,
    free_delivery_from INTEGER NOT NULL,
    service_fee INTEGER NOT NULL,
    commission_pct INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    polygon_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    slug TEXT PRIMARY KEY,
    name_ru TEXT NOT NULL,
    name_kz TEXT NOT NULL,
    badge_ru TEXT NOT NULL,
    badge_kz TEXT NOT NULL,
    subtitle_ru TEXT NOT NULL,
    subtitle_kz TEXT NOT NULL,
    image TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    bento_featured INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS stores (
    slug TEXT PRIMARY KEY,
    city_slug TEXT NOT NULL DEFAULT 'abay',
    category_slug TEXT NOT NULL,
    name_ru TEXT NOT NULL,
    name_kz TEXT NOT NULL,
    description_ru TEXT NOT NULL,
    description_kz TEXT NOT NULL,
    cuisine_ru TEXT NOT NULL,
    cuisine_kz TEXT NOT NULL,
    image TEXT NOT NULL,
    rating REAL NOT NULL DEFAULT 4.8,
    reviews_count INTEGER NOT NULL DEFAULT 120,
    eta_min INTEGER NOT NULL DEFAULT 15,
    eta_max INTEGER NOT NULL DEFAULT 25,
    delivery_fee INTEGER NOT NULL DEFAULT 0,
    free_delivery_from INTEGER NOT NULL DEFAULT 4000,
    min_order INTEGER NOT NULL DEFAULT 1500,
    working_hours TEXT NOT NULL DEFAULT '09:00 – 23:00',
    is_open INTEGER NOT NULL DEFAULT 1,
    opens_at TEXT NOT NULL DEFAULT '09:00',
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    address_ru TEXT NOT NULL,
    address_kz TEXT NOT NULL,
    tags_json TEXT NOT NULL DEFAULT '[]',
    has_discount INTEGER NOT NULL DEFAULT 0,
    discount_label_ru TEXT DEFAULT '',
    discount_label_kz TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    store_slug TEXT NOT NULL,
    section_ru TEXT NOT NULL,
    section_kz TEXT NOT NULL,
    name_ru TEXT NOT NULL,
    name_kz TEXT NOT NULL,
    weight_ru TEXT NOT NULL,
    weight_kz TEXT NOT NULL,
    composition_ru TEXT NOT NULL,
    composition_kz TEXT NOT NULL,
    price INTEGER NOT NULL,
    old_price INTEGER,
    image TEXT NOT NULL,
    in_stock INTEGER NOT NULL DEFAULT 1,
    is_popular INTEGER NOT NULL DEFAULT 0,
    modifiers_json TEXT NOT NULL DEFAULT '[]',
    FOREIGN KEY (store_slug) REFERENCES stores(slug) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS banners (
    id TEXT PRIMARY KEY,
    title_ru TEXT NOT NULL,
    title_kz TEXT NOT NULL,
    subtitle_ru TEXT NOT NULL,
    subtitle_kz TEXT NOT NULL,
    promo_code TEXT NOT NULL,
    cta_ru TEXT NOT NULL,
    cta_kz TEXT NOT NULL,
    target_url TEXT NOT NULL,
    image TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS promocodes (
    code TEXT PRIMARY KEY,
    type TEXT NOT NULL, -- 'percent' | 'fixed' | 'free_delivery'
    value INTEGER NOT NULL,
    min_order INTEGER NOT NULL DEFAULT 0,
    description_ru TEXT NOT NULL,
    description_kz TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    usage_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    phone TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    qala_plus_active INTEGER NOT NULL DEFAULT 0,
    qala_plus_plan TEXT DEFAULT 'monthly',
    qala_plus_renews_at TEXT DEFAULT '2027-01-14',
    bonus_balance INTEGER NOT NULL DEFAULT 0,
    favorites_json TEXT NOT NULL DEFAULT '[]',
    addresses_json TEXT NOT NULL DEFAULT '[]',
    cards_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    phone TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'whatsapp',
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL,
    user_phone TEXT NOT NULL,
    user_name TEXT NOT NULL,
    store_slug TEXT NOT NULL,
    store_name_ru TEXT NOT NULL,
    store_name_kz TEXT NOT NULL,
    status TEXT NOT NULL, -- 'created' | 'cooking' | 'on_the_way' | 'at_door' | 'delivered' | 'cancelled'
    items_json TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    discount INTEGER NOT NULL DEFAULT 0,
    promo_code TEXT DEFAULT '',
    bonus_used INTEGER NOT NULL DEFAULT 0,
    bonus_earned INTEGER NOT NULL DEFAULT 0,
    delivery_fee INTEGER NOT NULL DEFAULT 0,
    service_fee INTEGER NOT NULL DEFAULT 190,
    total INTEGER NOT NULL,
    payment_method TEXT NOT NULL, -- 'kaspi' | 'card' | 'apple_pay'
    payment_status TEXT NOT NULL DEFAULT 'paid', -- 'paid' | 'refunded'
    address_json TEXT NOT NULL,
    leave_at_door INTEGER NOT NULL DEFAULT 0,
    delivery_time_slot TEXT NOT NULL DEFAULT 'asap',
    courier_comment TEXT DEFAULT '',
    cutlery_count INTEGER NOT NULL DEFAULT 1,
    courier_id TEXT DEFAULT '',
    courier_name TEXT DEFAULT '',
    courier_phone TEXT DEFAULT '',
    courier_transport TEXT DEFAULT '',
    courier_lat REAL,
    courier_lng REAL,
    store_lat REAL NOT NULL,
    store_lng REAL NOT NULL,
    client_lat REAL NOT NULL,
    client_lng REAL NOT NULL,
    eta_minutes INTEGER NOT NULL DEFAULT 22,
    rating_store INTEGER,
    rating_courier INTEGER,
    rating_reasons_json TEXT DEFAULT '[]',
    rating_comment TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_phone TEXT NOT NULL,
    order_id TEXT DEFAULT '',
    channel TEXT NOT NULL, -- 'whatsapp' | 'sms' | 'web_push' | 'in_app'
    title_ru TEXT NOT NULL,
    title_kz TEXT NOT NULL,
    body_ru TEXT NOT NULL,
    body_kz TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS analytics_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    target TEXT NOT NULL DEFAULT '',
    meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    lead_type TEXT NOT NULL, -- 'partner' | 'courier'
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'Абай',
    extra TEXT NOT NULL, -- category or transport type
    comment TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL
  );
`);

function seedIfNeeded() {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  // 1. Seed Cities
  const insertCity = db.prepare(`
    INSERT INTO cities (slug, name_ru, name_kz, center_lat, center_lng, radius_km, base_delivery_fee, free_delivery_from, service_fee, commission_pct, is_active, polygon_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertCity.run(
    'abay',
    'Абай',
    'Абай',
    49.6369,
    72.8619,
    4.5,
    390,
    4500,
    190,
    15,
    1,
    JSON.stringify([
      [49.651, 72.842],
      [49.652, 72.881],
      [49.622, 72.883],
      [49.621, 72.841],
    ])
  );

  insertCity.run(
    'karaganda',
    'Караганда',
    'Қарағанды',
    49.8047,
    73.1094,
    12.0,
    490,
    5500,
    190,
    16,
    1,
    JSON.stringify([
      [49.845, 73.045],
      [49.845, 73.185],
      [49.765, 73.185],
      [49.765, 73.045],
    ])
  );

  insertCity.run(
    'shakhtinsk',
    'Шахтинск',
    'Шахтинск',
    49.7089,
    72.5912,
    5.0,
    390,
    4500,
    190,
    14,
    0,
    JSON.stringify([
      [49.725, 72.571],
      [49.725, 72.612],
      [49.692, 72.612],
      [49.692, 72.571],
    ])
  );

  // 2. Seed Categories (8 directions per Section 5.2)
  const insertCat = db.prepare(`
    INSERT INTO categories (slug, name_ru, name_kz, badge_ru, badge_kz, subtitle_ru, subtitle_kz, image, sort_order, bento_featured)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const categoriesSeed = [
    ['restaurants', 'Рестораны', 'Мейрамханалар', 'до 25 мин • скидки до 30%', '25 мин дейін • 30% жеңілдік', 'Любимая еда из 120+ заведений города', 'Қаланың 120+ мекемесінен сүйікті тағамдар', '/images/bento-restaurants.jpg', 1, 1],
    ['groceries', 'Продукты', 'Азық-түлік', '15 мин • Экспресс', '15 мин • Экспресс', 'Свежее к вашему столу', 'Дастарханыңызға балғын өнімдер', '/images/bento-groceries.jpg', 2, 1],
    ['coffee', 'Кофе и десерты', 'Кофе мен десерттер', 'от 12 мин', '12 минуттан', 'Горячие напитки и выпечка', 'Ыстық сусындар мен пісірмелер', '/images/bento-coffee.jpg', 3, 1],
    ['flowers', 'Цветы и подарки', 'Гүлдер мен сыйлықтар', 'от 30 мин', '30 минуттан', 'Букеты и подарки от флористов', 'Флористерден гүл шоқтары мен сыйлықтар', '/images/bento-flowers.jpg', 4, 1],
    ['pharmacy', 'Аптека', 'Дәріхана', 'от 15 мин', '15 минуттан', 'Лекарства, витамины и забота 24/7', 'Дәрі-дәрмек пен дәрумендер 24/7', '/images/cat-pharmacy.jpg', 5, 1],
    ['pets', 'Зоотовары', 'Зоотауарлар', 'от 25 мин', '25 минуттан', 'Корма и аксессуары для питомцев', 'Үй жануарларына арналған тауарлар', '/images/cat-pets.jpg', 6, 1],
    ['market', 'Маркет', 'Маркет', '20–30 мин', '20–30 мин', 'Повседневные товары для дома и быта', 'Үй мен тұрмысқа қажетті тауарлар', '/images/cat-market.jpg', 7, 0],
    ['cosmetics', 'Косметика', 'Косметика', '25–35 мин', '25–35 мин', 'Уходовая косметика и бьюти-боксы', 'Күтім косметикасы мен бьюти-бокстар', '/images/cat-cosmetics.jpg', 8, 0],
  ] as const;

  for (const c of categoriesSeed) {
    insertCat.run(...c);
  }

  // 3. Seed Stores
  const insertStore = db.prepare(`
    INSERT INTO stores (
      slug, city_slug, category_slug, name_ru, name_kz, description_ru, description_kz,
      cuisine_ru, cuisine_kz, image, rating, reviews_count, eta_min, eta_max,
      delivery_fee, free_delivery_from, min_order, working_hours, is_open, opens_at,
      lat, lng, address_ru, address_kz, tags_json, has_discount, discount_label_ru, discount_label_kz
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const storesSeed = [
    {
      slug: 'dodo-pizza',
      city: 'abay',
      cat: 'restaurants',
      nameRu: 'Додо Пицца',
      nameKz: 'Додо Пицца',
      descRu: 'Горячая пицца из печи с хрустящим бортиком и фирменными закусками за 25 минут.',
      descKz: 'Пештен шыққан ыстық пицца мен фирмалық тіскебасарлар 25 минутта.',
      cuisineRu: 'Пицца • Закуски',
      cuisineKz: 'Пицца • Тіскебасарлар',
      image: '/images/food-pizza.jpg',
      rating: 4.8,
      reviews: 418,
      etaMin: 20,
      etaMax: 25,
      fee: 0,
      freeFrom: 2500,
      minOrder: 1900,
      hours: '09:00 – 00:00',
      isOpen: 1,
      opensAt: '09:00',
      lat: 49.6392,
      lng: 72.8595,
      addrRu: 'г. Абай, пр. Абая, 34',
      addrKz: 'Абай қ., Абай даңғ., 34',
      tags: ['pizza', 'express', 'discounts'],
      hasDiscount: 1,
      discRu: '-20% на комбо',
      discKz: 'Комбоға -20%',
    },
    {
      slug: 'paul-bakery',
      city: 'abay',
      cat: 'coffee',
      nameRu: 'Пекарня Paul',
      nameKz: 'Paul наубайханасы',
      descRu: 'Ремесленные круассаны на сливочном масле, завтраки весь день и спешелти кофе.',
      descKz: 'Сары майға пісірілген круассандар, таңғы астар және спешелти кофе.',
      cuisineRu: 'Выпечка и кофе',
      cuisineKz: 'Пісірме мен кофе',
      image: '/images/food-bakery.jpg',
      rating: 4.7,
      reviews: 265,
      etaMin: 12,
      etaMax: 18,
      fee: 390,
      freeFrom: 4000,
      minOrder: 1200,
      hours: '07:30 – 22:00',
      isOpen: 1,
      opensAt: '07:30',
      lat: 49.6355,
      lng: 72.8642,
      addrRu: 'г. Абай, пр. Абая, 48',
      addrKz: 'Абай қ., Абай даңғ., 48',
      tags: ['breakfast', 'coffee', 'express'],
      hasDiscount: 0,
      discRu: '',
      discKz: '',
    },
    {
      slug: 'qala-lavka',
      city: 'abay',
      cat: 'groceries',
      nameRu: 'QALA Лавка Экспресс',
      nameKz: 'QALA Экспресс Дүкені',
      descRu: 'Даркстор у дома: фермерские овощи, фрукты, молочные продукты и готовая еда за 15 минут.',
      descKz: 'Үй жанындағы даркстор: балғын көкөністер, жемістер мен сүт өнімдері 15 минутта.',
      cuisineRu: 'Продукты • 15 мин',
      cuisineKz: 'Азық-түлік • 15 мин',
      image: '/images/bento-groceries.jpg',
      rating: 4.9,
      reviews: 612,
      etaMin: 12,
      etaMax: 15,
      fee: 0,
      freeFrom: 3000,
      minOrder: 1500,
      hours: '07:00 – 01:00',
      isOpen: 1,
      opensAt: '07:00',
      lat: 49.6378,
      lng: 72.8610,
      addrRu: 'г. Абай, ул. Курчатова, 11',
      addrKz: 'Абай қ., Курчатов к-сі, 11',
      tags: ['express', 'breakfast', 'discounts'],
      hasDiscount: 1,
      discRu: 'Скидки до 25%',
      discKz: '25% дейін жеңілдік',
    },
    {
      slug: 'sakura-asian',
      city: 'abay',
      cat: 'restaurants',
      nameRu: 'Sakura Asian Kitchen',
      nameKz: 'Sakura Азия асханасы',
      descRu: 'Авторские роллы с охлаждённым лососем, гавайские поке, рамен и вок.',
      descKz: 'Балғын албырт қосылған роллдар, поке, рамен және вок.',
      cuisineRu: 'Азиатская • Суши',
      cuisineKz: 'Азия асханасы • Суши',
      image: '/images/food-asian.jpg',
      rating: 4.8,
      reviews: 329,
      etaMin: 25,
      etaMax: 35,
      fee: 450,
      freeFrom: 5500,
      minOrder: 2500,
      hours: '10:00 – 23:30',
      isOpen: 1,
      opensAt: '10:00',
      lat: 49.6401,
      lng: 72.8660,
      addrRu: 'г. Абай, пр. Победы, 14',
      addrKz: 'Абай қ., Жеңіс даңғ., 14',
      tags: ['asian', 'discounts'],
      hasDiscount: 1,
      discRu: 'Подарок от 6 000 ₸',
      discKz: '6 000 ₸ бастап сыйлық',
    },
    {
      slug: 'amelie-flowers',
      city: 'abay',
      cat: 'flowers',
      nameRu: 'Amélie Flowers & Gifts',
      nameKz: 'Amélie Гүлдер мен сыйлықтар',
      descRu: 'Свежие пионы, садовые розы и подарочные боксы с фото букета перед отправкой.',
      descKz: 'Балғын таушымылдықтар, раушан гүлдері және жөнелту алдындағы фотоесеп.',
      cuisineRu: 'Букеты • Подарки',
      cuisineKz: 'Гүл шоқтары • Сыйлықтар',
      image: '/images/bento-flowers.jpg',
      rating: 4.9,
      reviews: 184,
      etaMin: 25,
      etaMax: 35,
      fee: 0,
      freeFrom: 5000,
      minOrder: 5500,
      hours: '08:00 – 23:00',
      isOpen: 1,
      opensAt: '08:00',
      lat: 49.6348,
      lng: 72.8580,
      addrRu: 'г. Абай, пр. Абая, 21',
      addrKz: 'Абай қ., Абай даңғ., 21',
      tags: ['flowers'],
      hasDiscount: 0,
      discRu: '',
      discKz: '',
    },
    {
      slug: 'qala-roastery',
      city: 'abay',
      cat: 'coffee',
      nameRu: 'QALA Roastery & Breakfast',
      nameKz: 'QALA Кофехана & Таңғы ас',
      descRu: 'Свежая обжарка арабики, тосты с авокадо и яйцом пашот, авторские рафы.',
      descKz: 'Жаңа қуырылған арабика, авокадо мен пашот тосттары, авторлық раф.',
      cuisineRu: 'Завтраки • Кофе',
      cuisineKz: 'Таңғы ас • Кофе',
      image: '/images/food-breakfast.jpg',
      rating: 4.9,
      reviews: 210,
      etaMin: 12,
      etaMax: 20,
      fee: 290,
      freeFrom: 3500,
      minOrder: 1100,
      hours: '08:00 – 22:00',
      isOpen: 1,
      opensAt: '08:00',
      lat: 49.6364,
      lng: 72.8628,
      addrRu: 'г. Абай, пр. Абая, 40',
      addrKz: 'Абай қ., Абай даңғ., 40',
      tags: ['breakfast', 'coffee', 'express'],
      hasDiscount: 0,
      discRu: '',
      discKz: '',
    },
    {
      slug: 'europharma',
      city: 'abay',
      cat: 'pharmacy',
      nameRu: 'Europharma 24/7',
      nameKz: 'Europharma 24/7 Дәріхана',
      descRu: 'Сертифицированные безрецептурные препараты, витамины и средства первой помощи.',
      descKz: 'Сертификатталған дәрі-дәрмектер, дәрумендер және алғашқы көмек құралдары.',
      cuisineRu: 'Аптека • Витамины',
      cuisineKz: 'Дәріхана • Дәрумендер',
      image: '/images/cat-pharmacy.jpg',
      rating: 4.8,
      reviews: 152,
      etaMin: 15,
      etaMax: 22,
      fee: 290,
      freeFrom: 4000,
      minOrder: 1000,
      hours: 'Круглосуточно',
      isOpen: 1,
      opensAt: '00:00',
      lat: 49.6384,
      lng: 72.8633,
      addrRu: 'г. Абай, 3-й мкр., 7',
      addrKz: 'Абай қ., 3-ші ш/а, 7',
      tags: ['express'],
      hasDiscount: 0,
      discRu: '',
      discKz: '',
    },
    {
      slug: 'zoo-planet',
      city: 'abay',
      cat: 'pets',
      nameRu: 'ZooPlanet',
      nameKz: 'ZooPlanet',
      descRu: 'Премиальные корма холистик, лакомства, наполнители и игрушки для кошек и собак.',
      descKz: 'Мысықтар мен иттерге арналған премиум жемдер, тәттілер мен ойыншықтар.',
      cuisineRu: 'Зоотовары',
      cuisineKz: 'Зоотауарлар',
      image: '/images/cat-pets.jpg',
      rating: 4.7,
      reviews: 94,
      etaMin: 25,
      etaMax: 35,
      fee: 450,
      freeFrom: 5000,
      minOrder: 2000,
      hours: '09:00 – 21:00',
      isOpen: 1,
      opensAt: '09:00',
      lat: 49.6335,
      lng: 72.8602,
      addrRu: 'г. Абай, ул. Карагандинская, 19',
      addrKz: 'Абай қ., Қарағанды к-сі, 19',
      tags: ['discounts'],
      hasDiscount: 1,
      discRu: '-15% на корма',
      discKz: 'Жемге -15%',
    },
    {
      slug: 'glow-cosmetics',
      city: 'abay',
      cat: 'cosmetics',
      nameRu: 'Glow Beauty & Care',
      nameKz: 'Glow Beauty & Care',
      descRu: 'Корейский и европейский уход за кожей, сыворотки, SPF и подарочные наборы.',
      descKz: 'Корей және еуропалық тері күтімі, сарысулар мен сыйлық жинақтары.',
      cuisineRu: 'Косметика • Уход',
      cuisineKz: 'Косметика • Күтім',
      image: '/images/cat-cosmetics.jpg',
      rating: 4.9,
      reviews: 118,
      etaMin: 25,
      etaMax: 40,
      fee: 0,
      freeFrom: 4500,
      minOrder: 3500,
      hours: '10:00 – 22:00',
      isOpen: 1,
      opensAt: '10:00',
      lat: 49.6371,
      lng: 72.8655,
      addrRu: 'г. Абай, пр. Абая, 52',
      addrKz: 'Абай қ., Абай даңғ., 52',
      tags: ['discounts'],
      hasDiscount: 1,
      discRu: '-10% новинки',
      discKz: 'Жаңа тауарға -10%',
    },
    {
      slug: 'qala-home-market',
      city: 'abay',
      cat: 'market',
      nameRu: 'QALA Маркет Дом',
      nameKz: 'QALA Үй Маркеті',
      descRu: 'Эко-средства для дома, текстиль, керамика и товары первой необходимости.',
      descKz: 'Үйге арналған эко-құралдар, тоқыма, керамика және күнделікті тауарлар.',
      cuisineRu: 'Дом и быт',
      cuisineKz: 'Үй мен тұрмыс',
      image: '/images/cat-market.jpg',
      rating: 4.8,
      reviews: 87,
      etaMin: 20,
      etaMax: 30,
      fee: 350,
      freeFrom: 4500,
      minOrder: 2000,
      hours: '09:00 – 22:00',
      isOpen: 1,
      opensAt: '09:00',
      lat: 49.6350,
      lng: 72.8670,
      addrRu: 'г. Абай, ул. Курчатова, 25',
      addrKz: 'Абай қ., Курчатов к-сі, 25',
      tags: [],
      hasDiscount: 0,
      discRu: '',
      discKz: '',
    },
    {
      slug: 'atelier-burger',
      city: 'abay',
      cat: 'restaurants',
      nameRu: 'Atelier Смэш-Бургер',
      nameKz: 'Atelier Смэш-Бургер',
      descRu: 'Крафтовые смэш-бургеры из мраморной говядины и паста ручной работы.',
      descKz: 'Мәрмәр сиыр етінен жасалған крафт бургерлер мен қолдан жасалған паста.',
      cuisineRu: 'Бургеры • Паста',
      cuisineKz: 'Бургерлер • Паста',
      image: '/images/bento-restaurants.jpg',
      rating: 4.6,
      reviews: 143,
      etaMin: 20,
      etaMax: 30,
      fee: 390,
      freeFrom: 4500,
      minOrder: 2200,
      hours: '09:00 – 23:00',
      isOpen: 0,
      opensAt: '09:00',
      lat: 49.6360,
      lng: 72.8590,
      addrRu: 'г. Абай, пр. Абая, 18',
      addrKz: 'Абай қ., Абай даңғ., 18',
      tags: ['discounts'],
      hasDiscount: 0,
      discRu: '',
      discKz: '',
    },
  ];

  for (const s of storesSeed) {
    insertStore.run(
      s.slug, s.city, s.cat, s.nameRu, s.nameKz, s.descRu, s.descKz,
      s.cuisineRu, s.cuisineKz, s.image, s.rating, s.reviews, s.etaMin, s.etaMax,
      s.fee, s.freeFrom, s.minOrder, s.hours, s.isOpen, s.opensAt,
      s.lat, s.lng, s.addrRu, s.addrKz, JSON.stringify(s.tags),
      s.hasDiscount, s.discRu, s.discKz
    );
  }

  // 4. Seed Products with modifiers (radio + checkbox) & an out-of-stock item for Edge Case 6
  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, store_slug, section_ru, section_kz, name_ru, name_kz,
      weight_ru, weight_kz, composition_ru, composition_kz,
      price, old_price, image, in_stock, is_popular, modifiers_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const pizzaModifiers = JSON.stringify([
    {
      id: 'size',
      type: 'radio',
      required: true,
      titleRu: 'Размер пиццы',
      titleKz: 'Пицца өлшемі',
      options: [
        { id: '25cm', labelRu: 'Маленькая 25 см', labelKz: 'Кіші 25 см', price: 0 },
        { id: '30cm', labelRu: 'Средняя 30 см', labelKz: 'Орташа 30 см', price: 700 },
        { id: '35cm', labelRu: 'Большая 35 см', labelKz: 'Үлкен 35 см', price: 1400 },
      ],
    },
    {
      id: 'dough',
      type: 'radio',
      required: true,
      titleRu: 'Тесто',
      titleKz: 'Қамыры',
      options: [
        { id: 'trad', labelRu: 'Традиционное пышное', labelKz: 'Дәстүрлі қалың', price: 0 },
        { id: 'thin', labelRu: 'Тонкое итальянское', labelKz: 'Жұқа италиялық', price: 0 },
      ],
    },
    {
      id: 'addons',
      type: 'checkbox',
      required: false,
      titleRu: 'Добавить по вкусу',
      titleKz: 'Қосымша қоспалар',
      options: [
        { id: 'cheese_rim', labelRu: 'Сырный бортик моцарелла', labelKz: 'Моцарелла ірімшік жиегі', price: 590 },
        { id: 'double_cheese', labelRu: 'Двойная моцарелла', labelKz: 'Қос моцарелла', price: 450 },
        { id: 'jalapeno', labelRu: 'Острый халапеньо', labelKz: 'Ащы халапеньо', price: 250 },
      ],
    },
  ]);

  const coffeeModifiers = JSON.stringify([
    {
      id: 'volume',
      type: 'radio',
      required: true,
      titleRu: 'Объём напитка',
      titleKz: 'Сусын көлемі',
      options: [
        { id: '250ml', labelRu: 'Стандарт 250 мл', labelKz: 'Стандарт 250 мл', price: 0 },
        { id: '350ml', labelRu: 'Большой 350 мл', labelKz: 'Үлкен 350 мл', price: 300 },
      ],
    },
    {
      id: 'milk',
      type: 'checkbox',
      required: false,
      titleRu: 'Альтернативное молоко и сиропы',
      titleKz: 'Балама сүт және шәрбаттар',
      options: [
        { id: 'oat', labelRu: 'На овсяном молоке Oatly', labelKz: 'Сұлы сүтімен', price: 350 },
        { id: 'vanilla', labelRu: 'Сироп Мадагаскарская ваниль', labelKz: 'Мадагаскар ванилі шәрбаты', price: 200 },
      ],
    },
  ]);

  const flowerModifiers = JSON.stringify([
    {
      id: 'size',
      type: 'radio',
      required: true,
      titleRu: 'Размер букета',
      titleKz: 'Гүл шоғының өлшемі',
      options: [
        { id: 's', labelRu: 'S — 9 пионов', labelKz: 'S — 9 таушымылдық', price: 0 },
        { id: 'm', labelRu: 'M — 15 пионов', labelKz: 'M — 15 таушымылдық', price: 6500 },
        { id: 'l', labelRu: 'L — 25 пионов VIP', labelKz: 'L — 25 таушымылдық VIP', price: 14500 },
      ],
    },
    {
      id: 'extras',
      type: 'checkbox',
      required: false,
      titleRu: 'Дополнить подарок',
      titleKz: 'Сыйлықты толықтыру',
      options: [
        { id: 'card', labelRu: 'Дизайнерская открытка QALA (бесплатно)', labelKz: 'QALA дизайнерлік ашықхаты (тегін)', price: 0 },
        { id: 'box', labelRu: 'Подарочный бокс макаронс', labelKz: 'Макаронс сыйлық қорабы', price: 3200 },
      ],
    },
  ]);

  const productsSeed = [
    // Dodo Pizza
    ['p-dodo-1', 'dodo-pizza', 'Популярное', 'Танымал', 'Пепперони Фреш из печи', 'Пештен шыққан Пепперони Фреш', '580 г', '580 г', 'Пикантная пепперони (халяль), увеличенная порция моцареллы, томатный соус и свежий базилик', 'Пикантты пепперони (халал), моцарелла ірімшігі, қызанақ тұздығы және балғын насыбайгүл', 2890, 3390, '/images/food-pizza.jpg', 1, 1, pizzaModifiers],
    ['p-dodo-2', 'dodo-pizza', 'Пицца', 'Пицца', 'Четыре сыра Премиум', 'Төрт ірімшік Премиум', '550 г', '550 г', 'Моцарелла, чеддер, пармезан, сливочный блю чиз и соус альфредо на тонком или пышном тесте', 'Моцарелла, чеддер, пармезан, блю чиз және альфредо тұздығы', 3290, null, '/images/food-pizza.jpg', 1, 1, pizzaModifiers],
    ['p-dodo-3', 'dodo-pizza', 'Пицца', 'Пицца', 'Двойной Цыплёнок Барбекю', 'Қос Тауық Барбекю', '610 г', '610 г', 'Нежное филе цыплёнка, красный лук, моцарелла, фирменный дымный соус барбекю', 'Нәзік тауық еті, қызыл пияз, моцарелла, фирмалық барбекю тұздығы', 3150, null, '/images/food-pizza.jpg', 1, 0, pizzaModifiers],
    ['p-dodo-4', 'dodo-pizza', 'Закуски', 'Тіскебасарлар', 'Додстер с цыплёнком и моцареллой', 'Тауық пен моцарелла қосылған Додстер', '210 г', '210 г', 'Горячая закуска в тонкой пшеничной лепёшке с цыплёнком, томатами и соусом ранч', 'Тауық еті, қызанақ және ранч тұздығы қосылған ыстық ролл', 1390, null, '/images/bento-restaurants.jpg', 1, 1, '[]'],
    ['p-dodo-5', 'dodo-pizza', 'Закуски', 'Тіскебасарлар', 'Трюфельная паста Альфредо', 'Трюфельді Альфредо пастасы', '340 г', '340 г', 'Паста тальятелле, сливочный трюфельный соус, выдержанный пармезан (временно раскуплено)', 'Тальятелле пастасы, кілегейлі трюфель тұздығы, пармезан', 2490, null, '/images/bento-restaurants.jpg', 0, 0, '[]'],
    ['p-dodo-6', 'dodo-pizza', 'Напитки', 'Сусындар', 'Айс-Кола с лимоном 0.5 л', 'Лимон қосылған Айс-Кола 0.5 л', '500 мл', '500 мл', 'Охлаждённый газированный напиток', 'Салқындатылған газдалған сусын', 650, null, '/images/bento-restaurants.jpg', 1, 0, '[]'],

    // Paul Bakery
    ['p-paul-1', 'paul-bakery', 'Популярное', 'Танымал', 'Французский круассан на сливочном масле', 'Сары майға пісірілген француз круассаны', '85 г', '85 г', 'Слоёное тесто ручной раскатки на фермерском масле 82.5% с золотистой корочкой', '82.5% фермерлік сары майға қолдан жайылған қатпарлы қамыр', 890, null, '/images/food-bakery.jpg', 1, 1, '[]'],
    ['p-paul-2', 'paul-bakery', 'Выпечка', 'Пісірмелер', 'Миндальный круассан с кремом франжипан', 'Франжипан кремді бадам круассаны', '135 г', '135 г', 'Хрустящий круассан с миндальным кремом, лепестками жареного миндаля и сахарной пудрой', 'Бадам кремі мен қуырылған бадам жапырақшалары қосылған круассан', 1350, null, '/images/food-bakery.jpg', 1, 1, '[]'],
    ['p-paul-3', 'paul-bakery', 'Выпечка', 'Пісірмелер', 'Пан-о-шоколя с бельгийским шоколадом', 'Бельгия шоколады қосылған пан-о-шоколя', '110 г', '110 г', 'Слоёная булочка с двумя палочками тёмного бельгийского шоколада 70%', '70% қара бельгиялық шоколад қосылған қатпарлы тоқаш', 1150, null, '/images/food-bakery.jpg', 1, 0, '[]'],
    ['p-paul-4', 'paul-bakery', 'Кофе', 'Кофе', 'Капучино Спешелти Арабика', 'Спешелти Арабика Капучиносы', '250 мл', '250 мл', 'Двойной эспрессо 100% арабика Бразилия Серрадо и бархатистая молочная пена', '100% Бразилия арабикасынан қос эспрессо және нәзік сүт көбігі', 1190, null, '/images/bento-coffee.jpg', 1, 1, coffeeModifiers],
    ['p-paul-5', 'paul-bakery', 'Завтраки', 'Таңғы ас', 'Тост Бриошь с авокадо и яйцом Бенедикт', 'Авокадо мен Бенедикт жұмыртқасы қосылған тост', '290 г', '290 г', 'Ремесленный хлеб на закваске, спелое авокадо Хасс, два яйца пашот и голландский соус', 'Ашытқы нан, Хасс авокадосы, екі пашот жұмыртқасы және голланд тұздығы', 2690, null, '/images/food-breakfast.jpg', 1, 1, '[]'],

    // QALA Lavka Express
    ['p-lavka-1', 'qala-lavka', 'Популярное', 'Танымал', 'Набор «Свежая корзина QALA»', '«QALA Балғын себеті» жинағы', '1.8 кг', '1.8 кг', 'Авокадо Хасс 2 шт, томаты черри на ветке, клубника, голубика, шпинат и фермерское молоко 1 л', 'Хасс авокадосы 2 дана, черри қызанағы, құлпынай, көкжидек, асжапырақ және фермерлік сүт 1 л', 4490, 5290, '/images/bento-groceries.jpg', 1, 1, '[]'],
    ['p-lavka-2', 'qala-lavka', 'Фрукты и овощи', 'Жемістер мен көкөністер', 'Авокадо Хасс спелое Ready-to-Eat (2 шт)', 'Піскен Хасс авокадосы (2 дана)', '360 г', '360 г', 'Отборное мягкое авокадо, готовое для тостов и салатов', 'Тосттар мен салаттарға дайын жұмсақ авокадо', 1590, null, '/images/bento-groceries.jpg', 1, 1, '[]'],
    ['p-lavka-3', 'qala-lavka', 'Молочное и завтраки', 'Сүт өнімдері', 'Молоко фермерское цельное 3.5% в стекле', 'Шыны бөтелкедегі фермерлік сүт 3.5%', '1 л', '1 л', 'Натуральное пастеризованное молоко утреннего удоя без сухого молока', 'Табиғи пастерленген балғын сүт', 890, null, '/images/bento-groceries.jpg', 1, 0, '[]'],
    ['p-lavka-4', 'qala-lavka', 'Молочное и завтраки', 'Сүт өнімдері', 'Яйца фермерские отборные С0 (10 шт)', 'С0 сұрыпты фермерлік жұмыртқа (10 дана)', '650 г', '650 г', 'Крупные фермерские яйца с ярким желтком', 'Сарыуызы қанық ірі фермерлік жұмыртқалар', 950, null, '/images/food-breakfast.jpg', 1, 0, '[]'],

    // Sakura Asian Kitchen
    ['p-sakura-1', 'sakura-asian', 'Популярное', 'Танымал', 'Филадельфия Люкс с охлаждённым лососем', 'Балғын албырт қосылған Филадельфия Люкс', '310 г • 8 шт', '310 г • 8 дана', 'Норвежский лосось, крем-чиз Cremette, спелое авокадо, японский рис и кунжут', 'Норвегиялық албырт, Cremette крем-ірімшігі, авокадо, жапон күріші', 3490, null, '/images/food-asian.jpg', 1, 1, '[]'],
    ['p-sakura-2', 'sakura-asian', 'Поке и боулы', 'Поке мен боулдар', 'Гавайский Поке-боул с лососем и эдамаме', 'Албырт пен эдамаме қосылған Поке-боул', '390 г', '390 г', 'Кубики свежего лосося, бобы эдамаме, авокадо, огурец, редис, нори и соус понзу', 'Албырт текшелері, эдамаме бұршағы, авокадо, қияр, нори және понзу тұздығы', 3690, 4190, '/images/food-asian.jpg', 1, 1, '[]'],

    // Amelie Flowers
    ['p-flowers-1', 'amelie-flowers', 'Популярное', 'Танымал', 'Букет пионов и садовых роз «Нежность Абая»', '«Абай нәзіктігі» таушымылдық пен раушан шоғы', '9–25 стеблей', '9–25 сабақ', 'Голландские розовые пионы, пионовидные розы Охара, эвкалипт цинерея в матовой упаковке', 'Голландиялық қызғылт таушымылдық, Охара раушаны және эвкалипт', 14900, 16900, '/images/bento-flowers.jpg', 1, 1, flowerModifiers],
    ['p-flowers-2', 'amelie-flowers', 'Подарочные наборы', 'Сыйлық жинақтары', 'Комбо «Цветы + Подарочный бокс с лентой»', '«Гүлдер + Таспалы сыйлық қорабы» комбосы', 'Набор', 'Жинақ', 'Авторская композиция из роз и эвкалипта + подарочный бокс со сладостями и свечой', 'Раушан гүл композициясы + тәттілер мен хош иісті шам салынған сыйлық қорабы', 19500, null, '/images/bento-flowers.jpg', 1, 1, '[]'],

    // QALA Roastery
    ['p-roast-1', 'qala-roastery', 'Популярное', 'Танымал', 'Авокадо-тост с яйцами Бенедикт + Эспрессо', 'Бенедикт авокадо-тосты + Эспрессо', '350 г', '350 г', 'Комплексный завтрак: ремесленный тартин с гуакамоле, яйцами пашот и шотом 100% арабики', 'Кешенді таңғы ас: гуакамоле мен пашот қосылған тартин және 100% арабика эспрессосы', 2950, null, '/images/food-breakfast.jpg', 1, 1, coffeeModifiers],
    ['p-roast-2', 'qala-roastery', 'Кофе', 'Кофе', 'Айс-Латте Солёная Карамель', 'Тұзды Карамель Айс-Латте', '350 мл', '350 мл', 'Охлаждённый эспрессо со свежим молоком, льдом и домашней солёной карамелью', 'Салқындатылған эспрессо, балғын сүт, мұз және үй карамелі', 1390, null, '/images/bento-coffee.jpg', 1, 1, coffeeModifiers],

    // Europharma
    ['p-pharma-1', 'europharma', 'Популярное', 'Танымал', 'Комплекс Омега-3 + Витамин D3 2000 МЕ', 'Омега-3 + D3 2000 ХБ дәрумендер кешені', '60 капсул', '60 капсула', 'Ежедневная поддержка иммунитета, сосудов и энергии в мягких желатиновых капсулах', 'Иммунитет пен қуатты күнделікті қолдауға арналған капсулалар', 4290, null, '/images/cat-pharmacy.jpg', 1, 1, '[]'],
    ['p-pharma-2', 'europharma', 'Аптечка', 'Дәрі қобдишасы', 'Домашняя экспресс-аптечка первой помощи', 'Үйге арналған жедел алғашқы көмек жинағы', '1 набор', '1 жинақ', 'Антисептик, пластыри, бинт, термометр электронный и витамин С шипучий', 'Антисептик, жабыстырғыштар, электронды термометр және С дәрумені', 3850, null, '/images/cat-pharmacy.jpg', 1, 0, '[]'],

    // ZooPlanet
    ['p-zoo-1', 'zoo-planet', 'Популярное', 'Танымал', 'Сухой корм Холистик Ягнёнок и Рис', 'Қозы еті мен күріш қосылған Холистик жем', '2 кг', '2 кг', 'Сбалансированный беззерновой рацион супер-премиум класса для взрослых собак и щенков', 'Ересек иттер мен күшіктерге арналған теңгерімді супер-премиум рацион', 6490, 7490, '/images/cat-pets.jpg', 1, 1, '[]'],
    ['p-zoo-2', 'zoo-planet', 'Аксессуары', 'Аксессуарлар', 'Ортопедическая лежанка из натурального льна', 'Табиғи зығырдан жасалған жұмсақ төсек', '65 × 65 см', '65 × 65 см', 'Съёмный чехол для стирки, гипоаллергенный наполнитель', 'Жууға ыңғайлы алмалы тыс, гипоаллергенді толтырғыш', 11900, null, '/images/cat-pets.jpg', 1, 0, '[]'],

    // Glow Cosmetics
    ['p-glow-1', 'glow-cosmetics', 'Популярное', 'Танымал', 'Увлажняющая сыворотка с гиалуроновой кислотой', 'Гиалурон қышқылы қосылған ылғалдандырғыш сарысу', '30 мл', '30 мл', 'Глубокое увлажнение, сияние и восстановление защитного барьера кожи', 'Теріні терең ылғалдандыру және қорғаныс қабатын қалпына келтіру', 5890, 6490, '/images/cat-cosmetics.jpg', 1, 1, '[]'],
    ['p-glow-2', 'glow-cosmetics', 'Уход за лицом', 'Бет күтімі', 'Питательный крем-барьер с церамидами', 'Церамидтер қосылған нәрлендіргіш крем', '50 мл', '50 мл', 'Нежная текстура без отдушек для чувствительной кожи', 'Сезімтал теріге арналған хош иіссіз нәзік крем', 6900, null, '/images/cat-cosmetics.jpg', 1, 1, '[]'],

    // QALA Home Market
    ['p-home-1', 'qala-home-market', 'Популярное', 'Танымал', 'Набор минималистичной керамической посуды (3 предмета)', 'Минималистік керамикалық ыдыстар жинағы (3 дана)', '1.4 кг', '1.4 кг', 'Тарелка плоская, глубокий боул и стакан ручной глазури в матовом молочном оттенке', 'Тегіс тәрелке, терең боул және күңгірт сүтті түсті стақан', 7900, null, '/images/cat-market.jpg', 1, 1, '[]'],
    ['p-home-2', 'qala-home-market', 'Эко-дом', 'Эко-үй', 'Натуральное жидкое мыло в стеклянном диспенсере', 'Шыны диспенсердегі табиғи сұйық сабын', '450 мл', '450 мл', 'Эфирные масла белого чая и бергамота, биоразлагаемая формула', 'Ақ шай мен бергамот эфир майлары, эко-формула', 2490, null, '/images/cat-market.jpg', 1, 0, '[]'],

    // Atelier Burger (closed store)
    ['p-atelier-1', 'atelier-burger', 'Популярное', 'Танымал', 'Двойной Смэш-Чизбургер Бриошь', 'Қос Смэш-Чизбургер Бриошь', '340 г', '340 г', 'Две котлеты из мраморной говядины, двойной чеддер, маринованные огурчики, трюфельный айоли', 'Мәрмәр сиыр етінен екі котлет, қос чеддер, трюфельді айоли', 2790, null, '/images/bento-restaurants.jpg', 1, 1, '[]'],
  ] as const;

  for (const p of productsSeed) {
    insertProduct.run(...p);
  }

  // 5. Seed Banners
  db.prepare(`
    INSERT INTO banners (id, title_ru, title_kz, subtitle_ru, subtitle_kz, promo_code, cta_ru, cta_kz, target_url, image, is_active, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'banner-first-order',
    'Скидка 20% на первый заказ',
    'Алғашқы тапсырысқа 20% жеңілдік',
    'Промокод: QALA20 • доставка от 15 мин',
    'Промокод: QALA20 • жеткізу 15 минуттан',
    'QALA20',
    'Заказать',
    'Тапсырыс беру',
    '/restaurants',
    '/images/promo-courier.jpg',
    1,
    1
  );

  // 6. Seed Promocodes
  const insertPromo = db.prepare(`
    INSERT INTO promocodes (code, type, value, min_order, description_ru, description_kz, is_active, usage_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertPromo.run('QALA20', 'percent', 20, 2000, 'Скидка 20% на заказ от 2 000 ₸', '2 000 ₸ бастап тапсырысқа 20% жеңілдік', 1, 42);
  insertPromo.run('ABAY500', 'fixed', 500, 2500, 'Скидка 500 ₸ для жителей г. Абай', 'Абай қ. тұрғындарына 500 ₸ жеңілдік', 1, 19);
  insertPromo.run('FREEDEL', 'free_delivery', 100, 1500, 'Бесплатная доставка на любой заказ', 'Кез келген тапсырысқа тегін жеткізу', 1, 27);

  // 7. Seed Demo User (+77015550142) with QALA Plus & past order
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (id, phone, full_name, qala_plus_active, qala_plus_plan, qala_plus_renews_at, bonus_balance, favorites_json, addresses_json, cards_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'u-demo-1',
    '+77015550142',
    'Алихан Сейтказин',
    1,
    'monthly',
    '2027-01-14',
    1850,
    JSON.stringify(['dodo-pizza', 'qala-lavka', 'amelie-flowers']),
    JSON.stringify([
      {
        id: 'addr-1',
        city: 'abay',
        label: 'Дом',
        street: 'пр. Абая, 42',
        apartment: '18',
        entrance: '2',
        floor: '4',
        intercom: '18К',
        lat: 49.6369,
        lng: 72.8619,
        inZone: true,
      },
      {
        id: 'addr-2',
        city: 'abay',
        label: 'Офис',
        street: 'ул. Курчатова, 15',
        apartment: '204',
        entrance: '1',
        floor: '2',
        intercom: '204',
        lat: 49.6388,
        lng: 72.8639,
        inZone: true,
      },
    ]),
    JSON.stringify([
      { id: 'card-1', brand: 'Kaspi Gold', masked: '•••• 4400', expiry: '09/29', isDefault: true },
      { id: 'card-2', brand: 'Visa Freedom', masked: '•••• 8192', expiry: '11/28', isDefault: false },
    ]),
    nowIso
  );

  // Seed 1 historical delivered order so "Повторить заказ" in Profile works immediately
  db.prepare(`
    INSERT INTO orders (
      id, order_number, user_phone, user_name, store_slug, store_name_ru, store_name_kz,
      status, items_json, subtotal, discount, promo_code, bonus_used, bonus_earned,
      delivery_fee, service_fee, total, payment_method, payment_status,
      address_json, leave_at_door, delivery_time_slot, courier_comment, cutlery_count,
      courier_id, courier_name, courier_phone, courier_transport,
      courier_lat, courier_lng, store_lat, store_lng, client_lat, client_lng,
      eta_minutes, rating_store, rating_courier, rating_reasons_json, rating_comment,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'ord-demo-past',
    'QL-1042',
    '+77015550142',
    'Алихан Сейтказин',
    'dodo-pizza',
    'Додо Пицца',
    'Додо Пицца',
    'delivered',
    JSON.stringify([
      {
        productId: 'p-dodo-1',
        nameRu: 'Пепперони Фреш из печи',
        nameKz: 'Пештен шыққан Пепперони Фреш',
        price: 3590,
        quantity: 1,
        image: '/images/food-pizza.jpg',
        selectedModifiers: ['Средняя 30 см', 'Традиционное пышное'],
      },
      {
        productId: 'p-dodo-4',
        nameRu: 'Додстер с цыплёнком и моцареллой',
        nameKz: 'Тауық пен моцарелла қосылған Додстер',
        price: 1390,
        quantity: 1,
        image: '/images/bento-restaurants.jpg',
        selectedModifiers: [],
      },
    ]),
    4980,
    0,
    '',
    0,
    249,
    0,
    190,
    5170,
    'kaspi',
    'paid',
    JSON.stringify({
      city: 'abay',
      street: 'пр. Абая, 42',
      apartment: '18',
      entrance: '2',
      floor: '4',
      intercom: '18К',
      lat: 49.6369,
      lng: 72.8619,
    }),
    0,
    'asap',
    'Позвоните за 2 минуты',
    2,
    'cour-1',
    'Дамир Ахметов',
    '+7 707 812 34 56',
    'Электровелосипед QALA #07',
    49.6369,
    72.8619,
    49.6392,
    72.8595,
    49.6369,
    72.8619,
    0,
    5,
    5,
    JSON.stringify(['Быстрая доставка', 'Горячая еда']),
    'Привезли за 18 минут, пицца супер горячая!',
    new Date(Date.now() - 86400000).toISOString(),
    new Date(Date.now() - 84000000).toISOString()
  );

  // Seed initial notification & partner lead
  db.prepare(`
    INSERT INTO notifications (id, user_phone, order_id, channel, title_ru, title_kz, body_ru, body_kz, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'notif-welcome',
    '+77015550142',
    '',
    'in_app',
    'Добро пожаловать в QALA Plus',
    'QALA Plus бағдарламасына қош келдіңіз',
    'Вам доступна бесплатная доставка и кешбэк 5% бонусами на все заказы в г. Абай.',
    'Сізге Абай қаласында барлық тапсырыстарға тегін жеткізу және 5% бонус қолжетімді.',
    0,
    nowIso
  );

  db.prepare(`
    INSERT INTO leads (id, lead_type, name, phone, city, extra, comment, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'lead-demo-1',
    'partner',
    'Кофейня Steppe Brew',
    '+7 702 441 90 12',
    'Абай',
    'Кофе и десерты',
    'Хотим подключиться к доставке QALA с собственной кухней',
    'new',
    nowIso
  );
}

seedIfNeeded();

function seedLaunchCatalog() {
  // Enforce launch-period 0% commission & 0 ₸ city-wide free delivery
  db.prepare(`UPDATE cities SET base_delivery_fee = 0, service_fee = 0, commission_pct = 0 WHERE slug = 'abay'`).run();
  db.prepare(`UPDATE stores SET delivery_fee = 0`).run();

  const insertStore = db.prepare(`
    INSERT OR IGNORE INTO stores (
      slug, city_slug, category_slug, name_ru, name_kz, description_ru, description_kz,
      cuisine_ru, cuisine_kz, image, rating, reviews_count, eta_min, eta_max,
      delivery_fee, free_delivery_from, min_order, working_hours, is_open, opens_at,
      lat, lng, address_ru, address_kz, tags_json, has_discount, discount_label_ru, discount_label_kz
    ) VALUES (?, 'abay', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 1, '09:00', ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertProd = db.prepare(`
    INSERT OR IGNORE INTO products (
      id, store_slug, section_ru, section_kz, name_ru, name_kz, weight_ru, weight_kz,
      composition_ru, composition_kz, price, old_price, image, in_stock, is_popular, modifiers_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, '[]')
  `);

  // 1. Flowers
  insertStore.run(
    'abai-gulderi',
    'flowers',
    'Абай Гүлдері',
    'Абай Гүлдері',
    'Свежие букеты роз, пионов и подарочные боксы с доставкой за 25 минут',
    '25 минутта жеткізілетін балғын раушандар мен сыйлық бокстары',
    'Цветы • Подарки',
    'Гүлдер • Сыйлықтар',
    'https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=900&q=80',
    4.9, 148, 20, 30, 3000, '08:00 – 23:00', 49.6378, 72.8634,
    'пр. Абая, 31', 'Абай даңғ., 31', JSON.stringify(['flowers', 'express']), 1, 'Открытка 0 ₸', 'Ашықхат 0 ₸'
  );
  insertProd.run(
    'fl-ag-1', 'abai-gulderi', 'Букеты', 'Букеттер',
    'Букет «25 красных роз»', '«25 қызыл раушан» букеті', '50 см', '50 см',
    'Свежие эквадорские розы в крафтовой упаковке с лентой', 'Крафт орамындағы балғын эквадор раушандары',
    14900, 16900, 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'fl-ag-2', 'abai-gulderi', 'Букеты', 'Букеттер',
    'Нежный микс «Пионы и эустома»', '«Пион мен эустома» нәзік миксі', '45 см', '45 см',
    'Авторский весенний букет в пастельных тонах', 'Пастель реңкті авторлық букет',
    11500, null, 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'fl-ag-3', 'abai-gulderi', 'Подарки', 'Сыйлықтар',
    'Коробка с гипсофилой и макаронс', 'Гипсофила мен макаронс қорабы', '1 шт', '1 дана',
    'Шляпная коробка с цветами и 6 свежими макаронс', 'Гүлдер және 6 балғын макаронс салынған қорап',
    9800, null, 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=700&q=80', 0
  );

  // 2. Pharmacy
  insertStore.run(
    'apteka-366-abay',
    'pharmacy',
    'Аптека 36.6 • Абай',
    '36.6 Дәріханасы • Абай',
    'Лекарства, витамины, тонометры и уходовая косметика круглосуточно',
    'Дәрілер, дәрумендер және күтім тауарлары тәулік бойы',
    'Аптека 24/7 • Здоровье',
    'Дәріхана 24/7 • Денсаулық',
    'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=900&q=80',
    4.9, 210, 15, 25, 1000, '00:00 – 24:00', 49.6359, 72.8602,
    'ул. Токтарова, 12', 'Тоқтаров көш., 12', JSON.stringify(['express']), 0, '', ''
  );
  insertProd.run(
    'ph-366-1', 'apteka-366-abay', 'Витамины', 'Дәрумендер',
    'Витамин D3 2000 МЕ (60 капсул)', 'D3 дәрумені 2000 ХБ (60 капсула)', '60 капс', '60 капс',
    'Поддержка иммунитета и костной ткани для всей семьи', 'Бүкіл отбасының иммунитетін қолдау',
    3490, null, 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'ph-366-2', 'apteka-366-abay', 'Первая помощь', 'Алғашқы көмек',
    'Домашняя аптечка (набор 18 предметов)', 'Үй дәрі қобдишасы (18 зат)', '1 уп', '1 жиынтық',
    'Бинты, пластыри, антисептик и термометр в компактном кейсе', 'Бинт, жабыстырғыш, антисептик және термометр',
    4200, 4900, 'https://images.unsplash.com/photo-1603398938378-e54eab446dde?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'ph-366-3', 'apteka-366-abay', 'Уход', 'Күтім',
    'Термальная вода La Roche-Posay 150 мл', 'La Roche-Posay термалды суы 150 мл', '150 мл', '150 мл',
    'Успокаивающая и увлажняющая термальная вода для чувствительной кожи', 'Сезімтал теріге арналған тыныштандыратын су',
    5100, null, 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=700&q=80', 0
  );

  // 3. Grocery / Market
  insertStore.run(
    'qala-market-24',
    'groceries',
    'QALA Маркет 24/7',
    'QALA Маркет 24/7',
    'Свежие овощи, фрукты, молочная продукция, хлеб и напитки у дома',
    'Балғын көкөністер, жемістер, сүт өнімдері және сусындар',
    'Продукты • Супермаркет',
    'Азық-түлік • Супермаркет',
    'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80',
    4.8, 320, 15, 20, 1500, '00:00 – 24:00', 49.6382, 72.8615,
    'пр. Абая, 55', 'Абай даңғ., 55', JSON.stringify(['express', 'discounts']), 1, 'Свежее утро', 'Таңғы өнімдер'
  );
  insertProd.run(
    'gr-qm-1', 'qala-market-24', 'Молочные продукты', 'Сүт өнімдері',
    'Молоко «Родина» 3.2% (1 л)', '«Родина» сүті 3.2% (1 л)', '1 л', '1 л',
    'Свежее пастеризованное цельное молоко высшего качества', 'Жоғары сапалы балғын сүт',
    620, null, 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'gr-qm-2', 'qala-market-24', 'Фрукты и овощи', 'Жеміс-жидек',
    'Сладкие бананы Эквадор (1 кг)', 'Тәтті банандар (1 кг)', '1 кг', '1 кг',
    'Спелые отборные бананы', 'Піскен іріктелген банандар',
    990, 1190, 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'gr-qm-3', 'qala-market-24', 'Выпечка', 'Нан өнімдері',
    'Хрустящий багет из печи', 'Пештен шыққан қытырлақ багет', '280 г', '280 г',
    'Свежая утренняя выпечка на пшеничной закваске', 'Таңғы балғын багет',
    450, null, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'gr-qm-4', 'qala-market-24', 'Напитки', 'Сусындар',
    'Апельсиновый сок свежевыжатый 1 л', 'Жаңа сығылған апельсин шырыны 1 л', '1 л', '1 л',
    '100% натуральный сок без добавления сахара', 'Қантсыз 100% табиғи шырын',
    1650, null, 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=700&q=80', 0
  );

  // 4. Restaurants / Deliveries
  insertStore.run(
    'shashlyk-no1-abay',
    'restaurants',
    'Шашлычная №1 • Абай',
    '№1 Кәуапхана • Абай',
    'Сочный шашлык на углях, люля-кебаб, горячие лепёшки и соусы',
    'Көмірдегі шырынды кәуап, люля-кебаб және ыстық тандыр нан',
    'Гриль • Шашлыки',
    'Гриль • Кәуаптар',
    'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',
    4.9, 195, 25, 35, 2000, '11:00 – 23:30', 49.6345, 72.8648,
    'ул. Абая, 18', 'Абай көш., 18', JSON.stringify(['express', 'discounts']), 1, '-15% на сеты', 'Сеттерге -15%'
  );
  insertProd.run(
    'rs-sh-1', 'shashlyk-no1-abay', 'Шашлыки', 'Кәуаптар',
    'Шашлык из баранины (мякоть)', 'Қой етінен кәуап', '250 г', '250 г',
    'Нежная баранина на мангале с маринованным луком и лавашом', 'Маринадталған пияз бен лаваш қосылған қой кәуабы',
    2600, null, 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'rs-sh-2', 'shashlyk-no1-abay', 'Шашлыки', 'Кәуаптар',
    'Люля-кебаб из говядины', 'Сиыр етінен люля-кебаб', '220 г', '220 г',
    'Рубленая говядина со специями, томатным соусом и зеленью', 'Дәмдеуіштер мен қызанақ соусы қосылған люля-кебаб',
    2100, 2400, 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=700&q=80', 1
  );

  insertStore.run(
    'sushi-wok-abay',
    'restaurants',
    'Sushi & Wok • Абай',
    'Sushi & Wok • Абай',
    'Роллы Филадельфия, тёплые сеты и лапша удон в коробочках',
    'Филадельфия роллдары, ыстық сеттер және удон кеспесі',
    'Суши • Азиатская',
    'Суши • Азия асханасы',
    'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=900&q=80',
    4.8, 260, 20, 30, 2000, '10:00 – 23:00', 49.6391, 72.8588,
    'ул. Курчатова, 7', 'Курчатов көш., 7', JSON.stringify(['asian', 'express']), 1, 'Ролл в подарок', 'Ролл сыйлыққа'
  );
  insertProd.run(
    'rs-sw-1', 'sushi-wok-abay', 'Роллы', 'Роллдар',
    'Филадельфия классик (8 шт)', 'Филадельфия классик (8 дана)', '260 г', '260 г',
    'Свежий лосось, сливочный сыр Cremette, огурец и рис', 'Балғын ақсерке, кілегейлі ірімшік және қияр',
    2950, null, 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?auto=format&fit=crop&w=700&q=80', 1
  );
  insertProd.run(
    'rs-sw-2', 'sushi-wok-abay', 'Wok', 'Wok',
    'Удон с курицей терияки', 'Терияки тауық етімен удон', '340 г', '340 г',
    'Пшеничная лапша удон, филе курицы, овощи и кунжут', 'Удон кеспесі, тауық еті және көкөністер',
    2250, null, 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=700&q=80', 1
  );
}

seedLaunchCatalog();
