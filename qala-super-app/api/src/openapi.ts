export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'QALA Super App Universal API',
    version: '1.0.0',
    description:
      'Универсальный REST API + Real-Time WebSocket (ws://localhost:4000/ws) экосистемы доставки QALA (Web, PWA, iOS, Android, Кабинет партнёра, Модуль курьера и Супер-админка).',
  },
  servers: [
    { url: 'http://localhost:4000', description: 'QALA Backend Server' },
    { url: 'http://localhost:3000', description: 'QALA Web & PWA Proxy' },
  ],
  tags: [
    { name: 'Catalog & Geo', description: 'Витрина, категории, заведения, поиск и геокодинг зон доставки' },
    { name: 'Auth & Profile', description: 'Вход по SMS/WhatsApp OTP, профиль клиента и подписка QALA Plus' },
    { name: 'Orders & Tracking', description: 'Мультикорзина, промокоды, чекаут, отмена, трекинг и оценка' },
    { name: 'Partner Cabinet', description: 'Управление заказами заведения, стоп-листом, меню и выплатами' },
    { name: 'Courier Module', description: 'Доступные заказы курьера, статусы доставки, GPS и заработок' },
    { name: 'Super Admin', description: 'Города и полигоны доставки, тарифы, промокоды, баннеры и лиды' },
  ],
  paths: {
    '/api/v1/health': {
      get: {
        tags: ['Catalog & Geo'],
        summary: 'Проверка статуса API и WebSocket-сервера',
        responses: { '200': { description: 'Сервис активен' } },
      },
    },
    '/api/v1/home': {
      get: {
        tags: ['Catalog & Geo'],
        summary: 'Данные главной витрины QALA (категории Bento, баннеры, рекомендуемые заведения)',
        parameters: [{ name: 'city', in: 'query', schema: { type: 'string', default: 'abay' } }],
        responses: { '200': { description: 'Агрегированные данные витрины' } },
      },
    },
    '/api/v1/categories': {
      get: {
        tags: ['Catalog & Geo'],
        summary: 'Список всех 8 направлений доставки QALA (RU/KZ)',
        responses: { '200': { description: 'Массив категорий' } },
      },
    },
    '/api/v1/stores': {
      get: {
        tags: ['Catalog & Geo'],
        summary: 'Каталог заведений и магазинов с фильтрами и сортировкой',
        parameters: [
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'tag', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['rating', 'faster', 'cheaper'] } },
          { name: 'freeDelivery', in: 'query', schema: { type: 'boolean' } },
          { name: 'discount', in: 'query', schema: { type: 'boolean' } },
          { name: 'openNow', in: 'query', schema: { type: 'boolean' } },
          { name: 'rating45', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: { '200': { description: 'Список заведений' } },
      },
    },
    '/api/v1/stores/{slug}': {
      get: {
        tags: ['Catalog & Geo'],
        summary: 'Страница заведения с разделами меню, товарами и модификаторами',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Данные заведения и меню' }, '404': { description: 'Заведение не найдено' } },
      },
    },
    '/api/v1/search': {
      get: {
        tags: ['Catalog & Geo'],
        summary: 'Мгновенный поиск (Live Search) по заведениям и товарам от 2 символов',
        parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Найденные заведения и товары' } },
      },
    },
    '/api/v1/geocode': {
      post: {
        tags: ['Catalog & Geo'],
        summary: 'Геокодинг адреса и проверка вхождения в полигон зоны доставки (2GIS / Яндекс адаптер)',
        responses: { '200': { description: 'Координаты, расчётное время и флаг inZone' } },
      },
    },
    '/api/v1/auth/send-otp': {
      post: {
        tags: ['Auth & Profile'],
        summary: 'Отправка 4-значного кода авторизации через SMS или WhatsApp OTP',
        responses: { '200': { description: 'OTP отправлен' } },
      },
    },
    '/api/v1/auth/verify-otp': {
      post: {
        tags: ['Auth & Profile'],
        summary: 'Проверка 4-значного OTP кода и вход в аккаунт',
        responses: { '200': { description: 'Успешная авторизация' }, '400': { description: 'Неверный код' } },
      },
    },
    '/api/v1/users/{phone}': {
      get: {
        tags: ['Auth & Profile'],
        summary: 'Профиль пользователя, баланс бонусов QALA Plus, адреса, избранное и уведомления',
        parameters: [{ name: 'phone', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Данные профиля' } },
      },
      patch: {
        tags: ['Auth & Profile'],
        summary: 'Обновление профиля, адресов, избранного или подписки QALA Plus',
        parameters: [{ name: 'phone', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Профиль обновлён' } },
      },
    },
    '/api/v1/promocodes/validate': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Проверка промокода и расчёт скидки для корзины',
        responses: { '200': { description: 'Промокод применён' }, '400': { description: 'Ошибка промокода' } },
      },
    },
    '/api/v1/orders': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Список заказов (фильтрация по клиенту, заведению или статусу)',
        responses: { '200': { description: 'Список заказов' } },
      },
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Создание и оплата заказа (Kaspi Pay QR / Банковская карта / Apple Pay / QALA Plus бонусы)',
        responses: { '201': { description: 'Заказ создан и передан партнёру по WebSocket' } },
      },
    },
    '/api/v1/orders/{id}': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Детали заказа и текущая геопозиция курьера для live-трекинга',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Данные заказа' } },
      },
    },
    '/api/v1/orders/{id}/cancel': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Отмена заказа в один клик с автовозвратом средств (доступна до статуса «Готовим»)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Заказ отменён, возврат оформлен' } },
      },
    },
    '/api/v1/orders/{id}/status': {
      patch: {
        tags: ['Partner Cabinet', 'Courier Module'],
        summary: 'Смена статуса заказа партнёром или курьером с авто-уведомлением в WhatsApp/SMS и WebSocket',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Статус обновлён' } },
      },
    },
    '/api/v1/orders/{id}/rate': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Пост-заказная 5-звёздочная оценка заведения и курьера',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Оценка сохранена' } },
      },
    },
    '/api/v1/partner/products/{id}': {
      patch: {
        tags: ['Partner Cabinet'],
        summary: 'Управление стоп-листом (inStock) и редактирование цены/названия позиции меню',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Товар обновлён' } },
      },
    },
    '/api/v1/courier/summary': {
      get: {
        tags: ['Courier Module'],
        summary: 'Сводка курьера: доступные заказы, активная доставка и заработок за смену',
        responses: { '200': { description: 'Данные модуля курьера' } },
      },
    },
    '/api/v1/leads': {
      post: {
        tags: ['Super Admin'],
        summary: 'Отправка заявки со страниц «Стать партнёром» и «Стать курьером»',
        responses: { '201': { description: 'Заявка сохранена' } },
      },
    },
    '/api/v1/admin/dashboard': {
      get: {
        tags: ['Super Admin'],
        summary: 'Аналитика и управление экосистемой QALA (города, тарифы, промокоды, баннеры, база клиентов, лиды)',
        responses: { '200': { description: 'Данные супер-админки' } },
      },
    },
  },
};
