'use client';

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { userFetch } from '@/lib/authHeaders';
import type {
  CartLineItem,
  Category,
  DeliveryAddress,
  NotificationItem,
  Order,
  Product,
  Store,
  StoreCartBucket,
  UserProfile,
} from '@/lib/types';

interface ActiveProductModalState {
  product: Product;
  store: Pick<
    Store,
    | 'slug'
    | 'nameRu'
    | 'nameKz'
    | 'image'
    | 'deliveryFee'
    | 'freeDeliveryFrom'
    | 'minOrder'
    | 'etaMin'
    | 'etaMax'
    | 'isOpen'
  >;
}

interface QalaContextValue {
  user: UserProfile | null;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  refreshUser: (phoneOverride?: string) => Promise<void>;
  signOut: () => void;
  toggleFavoriteStore: (storeSlug: string) => Promise<void>;
  favoriteProductIds: string[];
  toggleFavoriteProduct: (productId: string) => void;

  address: DeliveryAddress;
  setAddress: (addr: DeliveryAddress) => void;

  // Multi-cart state (Section 5.5)
  carts: Record<string, StoreCartBucket>;
  cartBuckets: StoreCartBucket[];
  totalCartCount: number;
  totalCartAmount: number;
  addToCart: (
    store: ActiveProductModalState['store'],
    product: Product,
    quantity: number,
    unitPrice: number,
    selectedModifiersRu: string[],
    selectedModifiersKz: string[],
    comment?: string
  ) => void;
  updateItemQuantity: (storeSlug: string, itemKey: string, delta: number) => void;
  clearStoreCart: (storeSlug: string) => void;
  clearAllCarts: () => void;
  setStorePromo: (storeSlug: string, code: string, discount: number, freeDelivery: boolean) => void;
  repeatOrderToCart: (order: Order) => Promise<void>;

  // Modals & Drawers
  isCartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  isAuthModalOpen: boolean;
  openAuthModal: (onSuccessRedirect?: string) => void;
  closeAuthModal: () => void;
  prepareForNavigation: () => void;
  authRedirectTarget: string | null;
  isAddressModalOpen: boolean;
  setAddressModalOpen: (open: boolean) => void;
  productModal: ActiveProductModalState | null;
  openProductModal: (product: Product, store: ActiveProductModalState['store']) => void;
  closeProductModal: () => void;
  isSearchSheetOpen: boolean;
  openSearchSheet: () => void;
  closeSearchSheet: () => void;
  isCategorySheetOpen: boolean;
  categorySheetSlug: string | null;
  openCategorySheet: (slug?: string | null) => void;
  closeCategorySheet: () => void;
  setCategorySheetSlug: (slug: string | null) => void;
  storeSheetSlug: string | null;
  storeSheetPreview: Store | null;
  openStoreSheet: (slug: string, preview?: Store) => void;
  closeStoreSheet: () => void;
  closeAllSheets: () => void;

  // Live Orders & Notifications
  activeOrders: Order[];
  lastOrder: Order | null;
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  markAllNotificationsRead: () => Promise<void>;
  refreshActiveOrders: () => Promise<void>;

  // In-memory Caching & Analytics
  fetchCategoriesCached: () => Promise<Category[]>;
  fetchCategoryStoresCached: (slug: string | null) => Promise<Store[]>;
  fetchStoreDetailCached: (slug: string) => Promise<Store | null>;
  getCachedStoreDetail: (slug: string) => Store | null;
  trackEvent: (eventType: string, target?: string, meta?: Record<string, unknown>) => void;

  // Web Push Notifications
  pushPermission: NotificationPermission | 'unsupported';
  requestPushPermission: () => Promise<NotificationPermission | 'unsupported'>;

  // Smooth Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const DEFAULT_ADDRESS: DeliveryAddress = {
  city: 'abay',
  label: '',
  street: 'пр. Абая, 42',
  apartment: '',
  entrance: '',
  floor: '',
  intercom: '',
  lat: 49.6369,
  lng: 72.8619,
  eta: '15–25',
  inZone: true,
};

const QalaContext = createContext<QalaContextValue | null>(null);

export function QalaProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [favoriteProductIds, setFavoriteProductIds] = useState<string[]>([]);
  const [address, setAddressState] = useState<DeliveryAddress>(DEFAULT_ADDRESS);
  const [carts, setCarts] = useState<Record<string, StoreCartBucket>>({});
  const [hydrated, setHydrated] = useState(false);

  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authRedirectTarget, setAuthRedirectTarget] = useState<string | null>(null);
  const [isAddressModalOpen, setAddressModalOpen] = useState(false);
  const [productModal, setProductModal] = useState<ActiveProductModalState | null>(null);
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  const [categorySheetSlug, setCategorySheetSlug] = useState<string | null>(null);
  const [storeSheetSlug, setStoreSheetSlug] = useState<string | null>(null);
  const [storeSheetPreview, setStoreSheetPreview] = useState<Store | null>(null);
  const savedScrollYRef = useRef<number>(0);

  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const categoriesCacheRef = useRef<Category[] | null>(null);
  const categoryStoresCacheRef = useRef<Record<string, Store[]>>({});
  const storeDetailCacheRef = useRef<Record<string, Store>>({});
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const trackEvent = useCallback((eventType: string, target = '', meta?: Record<string, unknown>) => {
    try {
      fetch('/api/v1/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType, target, meta }),
      }).catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  const fetchCategoriesCached = useCallback(async (): Promise<Category[]> => {
    if (categoriesCacheRef.current) return categoriesCacheRef.current;
    const res = await fetch('/api/v1/categories');
    if (!res.ok) throw new Error('Network error');
    const data: Category[] = await res.json();
    categoriesCacheRef.current = data;
    return data;
  }, []);

  const fetchCategoryStoresCached = useCallback(async (slug: string | null): Promise<Store[]> => {
    const key = slug || '__all__';
    if (categoryStoresCacheRef.current[key]) return categoryStoresCacheRef.current[key];
    const url = slug ? `/api/v1/stores?category=${encodeURIComponent(slug)}` : '/api/v1/stores';
    const res = await fetch(url);
    if (!res.ok) throw new Error('Network error');
    const data: Store[] = await res.json();
    categoryStoresCacheRef.current[key] = data;
    return data;
  }, []);

  const getCachedStoreDetail = useCallback((slug: string): Store | null => {
    return storeDetailCacheRef.current[slug] || null;
  }, []);

  const fetchStoreDetailCached = useCallback(async (slug: string): Promise<Store | null> => {
    if (storeDetailCacheRef.current[slug]) return storeDetailCacheRef.current[slug];
    const res = await fetch(`/api/v1/stores/${encodeURIComponent(slug)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Network error');
    const data: Store = await res.json();
    storeDetailCacheRef.current[slug] = data;
    return data;
  }, []);

  const syncWebPushSubscription = useCallback(async (sendWelcomePush = false): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const token = localStorage.getItem('qala_user_token');
    if (!token) return false;

    try {
      const reg = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
      const keyRes = await fetch('/api/v1/push/vapid-public-key');
      if (!keyRes.ok) return false;
      const keyData = (await keyRes.json()) as { publicKey?: string };
      if (!keyData.publicKey) return false;

      const padding = '='.repeat((4 - (keyData.publicKey.length % 4)) % 4);
      const base64 = (keyData.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
      const raw = window.atob(base64);
      const applicationServerKey = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) {
        applicationServerKey[i] = raw.charCodeAt(i);
      }

      let sub = await reg.pushManager.getSubscription();
      if (sub && sub.options?.applicationServerKey) {
        const existing = new Uint8Array(sub.options.applicationServerKey);
        const mismatch =
          existing.length !== applicationServerKey.length ||
          existing.some((b, idx) => b !== applicationServerKey[idx]);
        if (mismatch) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      }

      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      const subJson = sub.toJSON();
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) return false;

      const currentLang = window.location.pathname.startsWith('/kz') ? 'kz' : 'ru';
      const saveRes = await userFetch('/api/v1/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
          lang: currentLang,
        }),
      });
      if (!saveRes.ok) return false;

      if (sendWelcomePush) {
        await userFetch('/api/v1/push/test', { method: 'POST' }).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const requestPushPermission = useCallback(async (): Promise<NotificationPermission | 'unsupported'> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      return 'unsupported';
    }
    const perm = await Notification.requestPermission();
    setPushPermission(perm);
    if (perm === 'granted') {
      await syncWebPushSubscription(true);
    }
    return perm;
  }, [syncWebPushSubscription]);

  useEffect(() => {
    Promise.resolve().then(() => {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        setPushPermission('unsupported');
      } else {
        setPushPermission(Notification.permission);
      }
    });
  }, []);

  // Automatically sync background Web Push subscription once signed in & granted
  useEffect(() => {
    if (user?.phone && pushPermission === 'granted') {
      void syncWebPushSubscription(false);
    }
  }, [user?.phone, pushPermission, syncWebPushSubscription]);

  const refreshUser = useCallback(async (phoneOverride?: string) => {
    const targetPhone = phoneOverride || localStorage.getItem('qala_user_phone');
    if (!targetPhone) return;
    try {
      const res = await userFetch(`/api/v1/users/${encodeURIComponent(targetPhone)}`);
      if (res.status === 401) {
        localStorage.removeItem('qala_user_phone');
        localStorage.removeItem('qala_user_token');
        setUser(null);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setUser({
        id: data.id,
        phone: data.phone,
        fullName: data.fullName,
        qalaPlusActive: data.qalaPlusActive,
        qalaPlusPlan: data.qalaPlusPlan,
        qalaPlusRenewsAt: data.qalaPlusRenewsAt,
        bonusBalance: data.bonusBalance,
        favorites: data.favorites || [],
        addresses: data.addresses || [],
        cards: data.cards || [],
      });
      if (Array.isArray(data.notifications)) {
        const incoming = data.notifications as NotificationItem[];
        if (seenNotificationIdsRef.current.size === 0) {
          for (const n of incoming) seenNotificationIdsRef.current.add(n.id);
        } else {
          for (const n of incoming) {
            if (!seenNotificationIdsRef.current.has(n.id)) {
              seenNotificationIdsRef.current.add(n.id);
              if (
                !n.isRead &&
                n.channel === 'in_app' &&
                typeof window !== 'undefined' &&
                'Notification' in window &&
                Notification.permission === 'granted' &&
                'serviceWorker' in navigator
              ) {
                const isKz = window.location.pathname.startsWith('/kz');
                const targetUrl = n.orderId
                  ? `/${isKz ? 'kz' : 'ru'}/orders/${n.orderId}`
                  : `/${isKz ? 'kz' : 'ru'}/orders`;
                navigator.serviceWorker.ready
                  .then((reg) =>
                    reg.showNotification((isKz ? n.titleKz : n.titleRu) || 'QALA', {
                      body: isKz ? n.bodyKz : n.bodyRu,
                      icon: '/icons/icon-192.png?v=3',
                      badge: '/icons/icon-192.png?v=3',
                      tag: n.orderId ? `qala-order-${n.orderId}` : 'qala-notification',
                      data: { url: targetUrl },
                    })
                  )
                  .catch(() => {});
              }
            }
          }
        }
        setNotifications(incoming);
      }
      if (Array.isArray(data.orders)) {
        setLastOrder(data.orders[0] || null);
        setActiveOrders(
          data.orders.filter((o: Order) =>
            ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status)
          )
        );
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const refreshActiveOrders = useCallback(async () => {
    const phone = user?.phone || localStorage.getItem('qala_user_phone');
    if (!phone) return;
    try {
      const res = await userFetch(`/api/v1/orders?userPhone=${encodeURIComponent(phone)}`);
      if (!res.ok) return;
      const list: Order[] = await res.json();
      setActiveOrders(
        list.filter((o) => ['created', 'cooking', 'on_the_way', 'at_door'].includes(o.status))
      );
    } catch {
      // ignore
    }
  }, [user?.phone]);

  // Hydrate from localStorage
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedAddr = localStorage.getItem('qala_address_v1');
        if (savedAddr) {
          setAddressState(JSON.parse(savedAddr));
        }
        const savedCart = localStorage.getItem('qala_multicart_v1');
        if (savedCart) {
          setCarts(JSON.parse(savedCart));
        }
        const savedPhone = localStorage.getItem('qala_user_phone');
        if (savedPhone) {
          void refreshUser(savedPhone);
        }
      } catch {
        // ignore malformed storage
      }
      setHydrated(true);
    });
  }, [refreshUser]);

  // Persist cart & address
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem('qala_multicart_v1', JSON.stringify(carts));
  }, [carts, hydrated]);

  const setAddress = useCallback((addr: DeliveryAddress) => {
    setAddressState(addr);
    try {
      localStorage.setItem('qala_address_v1', JSON.stringify(addr));
    } catch {
      // ignore
    }
  }, []);

  // Live WebSocket + lightweight JSON polling for real-time order tracking & notifications
  useEffect(() => {
    let ws: WebSocket | null = null;
    if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
      try {
        ws = new WebSocket('ws://localhost:4000/ws');
        ws.onmessage = () => {
          const savedPhone = localStorage.getItem('qala_user_phone');
          if (savedPhone) void refreshUser(savedPhone);
        };
        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        // fallback to interval polling below
      }
    }

    const interval = setInterval(() => {
      const savedPhone = localStorage.getItem('qala_user_phone');
      if (savedPhone) {
        void refreshUser(savedPhone);
      }
    }, 4000);

    return () => {
      clearInterval(interval);
      ws?.close();
    };
  }, [refreshUser]);

  const signOut = useCallback(() => {
    localStorage.removeItem('qala_user_phone');
    localStorage.removeItem('qala_user_token');
    setUser(null);
    setActiveOrders([]);
    setNotifications([]);
  }, []);

  const toggleFavoriteStore = useCallback(
    async (storeSlug: string) => {
      if (!user) {
        setIsAuthModalOpen(true);
        return;
      }
      const exists = user.favorites.includes(storeSlug);
      const nextFavs = exists
        ? user.favorites.filter((s) => s !== storeSlug)
        : [...user.favorites, storeSlug];
      setUser((prev) => (prev ? { ...prev, favorites: nextFavs } : prev));
      try {
        await userFetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ favorites: nextFavs }),
        });
      } catch {
        // ignore
      }
    },
    [user]
  );

  useEffect(() => {
    try {
      const savedFavs = localStorage.getItem('qala_fav_products');
      if (savedFavs) {
        const parsed = JSON.parse(savedFavs);
        if (Array.isArray(parsed)) {
          Promise.resolve().then(() => setFavoriteProductIds(parsed));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleFavoriteProduct = useCallback((productId: string) => {
    setFavoriteProductIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem('qala_fav_products', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const addToCart = useCallback(
    (
      store: ActiveProductModalState['store'],
      product: Product,
      quantity: number,
      unitPrice: number,
      selectedModifiersRu: string[],
      selectedModifiersKz: string[],
      comment?: string
    ) => {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(10);
        } catch {
          // ignore
        }
      }
      const cleanComment = (comment || '').trim();
      const key = cleanComment
        ? `${product.id}::${selectedModifiersRu.join('|')}::${cleanComment}`
        : `${product.id}::${selectedModifiersRu.join('|')}`;
      setCarts((prev) => {
        const existingBucket = prev[store.slug] || {
          storeSlug: store.slug,
          storeNameRu: store.nameRu,
          storeNameKz: store.nameKz,
          storeImage: store.image,
          deliveryFee: store.deliveryFee,
          freeDeliveryFrom: store.freeDeliveryFrom,
          minOrder: store.minOrder,
          etaMin: store.etaMin,
          etaMax: store.etaMax,
          items: [],
        };

        const existingIndex = existingBucket.items.findIndex((i) => i.key === key);
        let nextItems: CartLineItem[];
        if (existingIndex >= 0) {
          nextItems = existingBucket.items.map((item, idx) =>
            idx === existingIndex ? { ...item, quantity: item.quantity + quantity } : item
          );
        } else {
          nextItems = [
            ...existingBucket.items,
            {
              key,
              productId: product.id,
              storeSlug: store.slug,
              nameRu: product.nameRu,
              nameKz: product.nameKz,
              weightRu: product.weightRu,
              weightKz: product.weightKz,
              price: unitPrice,
              quantity,
              image: product.image,
              selectedModifiersRu,
              selectedModifiersKz,
              ...(cleanComment ? { comment: cleanComment } : {}),
            },
          ];
        }

        return {
          ...prev,
          [store.slug]: {
            ...existingBucket,
            items: nextItems,
          },
        };
      });
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(10);
        } catch {
          // ignore
        }
      }
      showToast(`${product.nameRu} в корзине`);
    },
    [showToast]
  );

  const updateItemQuantity = useCallback((storeSlug: string, itemKey: string, delta: number) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore
      }
    }
    setCarts((prev) => {
      const bucket = prev[storeSlug];
      if (!bucket) return prev;
      const nextItems = bucket.items
        .map((item) => (item.key === itemKey ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0);

      if (nextItems.length === 0) {
        const copy = { ...prev };
        delete copy[storeSlug];
        return copy;
      }
      return {
        ...prev,
        [storeSlug]: {
          ...bucket,
          items: nextItems,
        },
      };
    });
  }, []);

  const clearStoreCart = useCallback((storeSlug: string) => {
    setCarts((prev) => {
      const copy = { ...prev };
      delete copy[storeSlug];
      return copy;
    });
  }, []);

  const clearAllCarts = useCallback(() => {
    setCarts({});
  }, []);

  const setStorePromo = useCallback(
    (storeSlug: string, code: string, discount: number, freeDelivery: boolean) => {
      setCarts((prev) => {
        const bucket = prev[storeSlug];
        if (!bucket) return prev;
        return {
          ...prev,
          [storeSlug]: {
            ...bucket,
            promoCode: code,
            promoDiscount: discount,
            promoFreeDelivery: freeDelivery,
          },
        };
      });
    },
    []
  );

  const repeatOrderToCart = useCallback(async (order: Order) => {
    try {
      const res = await fetch(`/api/v1/stores/${encodeURIComponent(order.storeSlug)}`);
      if (!res.ok) return;
      const store: Store = await res.json();
      setCarts((prev) => ({
        ...prev,
        [store.slug]: {
          storeSlug: store.slug,
          storeNameRu: store.nameRu,
          storeNameKz: store.nameKz,
          storeImage: store.image,
          deliveryFee: store.deliveryFee,
          freeDeliveryFrom: store.freeDeliveryFrom,
          minOrder: store.minOrder,
          etaMin: store.etaMin,
          etaMax: store.etaMax,
          items: order.items.map((it, idx) => ({
            key: `${it.productId}::repeat-${idx}`,
            productId: it.productId,
            storeSlug: store.slug,
            nameRu: it.nameRu,
            nameKz: it.nameKz || it.nameRu,
            weightRu: '',
            weightKz: '',
            price: it.price,
            quantity: it.quantity,
            image: it.image,
            selectedModifiersRu: it.selectedModifiers || [],
            selectedModifiersKz: it.selectedModifiers || [],
          })),
        },
      }));
      setCartDrawerOpen(true);
    } catch {
      // ignore
    }
  }, []);

  const cartBuckets = useMemo(() => Object.values(carts), [carts]);
  const totalCartCount = useMemo(
    () =>
      cartBuckets.reduce(
        (sum, b) => sum + b.items.reduce((s, item) => s + item.quantity, 0),
        0
      ),
    [cartBuckets]
  );
  const totalCartAmount = useMemo(
    () =>
      cartBuckets.reduce(
        (sum, b) => sum + b.items.reduce((s, item) => s + item.price * item.quantity, 0),
        0
      ),
    [cartBuckets]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead && n.channel === 'in_app').length,
    [notifications]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await userFetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markNotificationsRead: true }),
      });
    } catch {
      // ignore
    }
  }, [user]);

  const openAuthModal = useCallback((onSuccessRedirect?: string) => {
    setAuthRedirectTarget(onSuccessRedirect || null);
    setIsAuthModalOpen(true);
  }, []);

  const skipHistoryGoRef = useRef(false);

  const prepareForNavigation = useCallback(() => {
    skipHistoryGoRef.current = true;
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    setAuthRedirectTarget(null);
  }, []);

  const openProductModal = useCallback(
    (product: Product, store: ActiveProductModalState['store']) => {
      setProductModal({ product, store });
    },
    []
  );

  const closeProductModal = useCallback(() => {
    setProductModal(null);
  }, []);

  const openSearchSheet = useCallback(() => {
    if (typeof window !== 'undefined' && !isSearchSheetOpen && !isCategorySheetOpen && !storeSheetSlug) {
      savedScrollYRef.current = window.scrollY;
    }
    setIsSearchSheetOpen(true);
  }, [isSearchSheetOpen, isCategorySheetOpen, storeSheetSlug]);

  const closeSearchSheet = useCallback(() => {
    setIsSearchSheetOpen(false);
    if (typeof window !== 'undefined' && !isCategorySheetOpen && !storeSheetSlug) {
      const y = savedScrollYRef.current;
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }));
    }
  }, [isCategorySheetOpen, storeSheetSlug]);

  const openCategorySheet = useCallback(
    (slug: string | null = null) => {
      if (typeof window !== 'undefined' && !isSearchSheetOpen && !isCategorySheetOpen && !storeSheetSlug) {
        savedScrollYRef.current = window.scrollY;
      }
      setCategorySheetSlug(slug);
      setIsCategorySheetOpen(true);
    },
    [isSearchSheetOpen, isCategorySheetOpen, storeSheetSlug]
  );

  const closeCategorySheet = useCallback(() => {
    setIsCategorySheetOpen(false);
    if (typeof window !== 'undefined' && !isSearchSheetOpen && !storeSheetSlug) {
      const y = savedScrollYRef.current;
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }));
    }
  }, [isSearchSheetOpen, storeSheetSlug]);

  const openStoreSheet = useCallback((slug: string, preview?: Store) => {
    let resolved: Store | null = preview || storeDetailCacheRef.current[slug] || null;
    if (!resolved) {
      for (const list of Object.values(categoryStoresCacheRef.current)) {
        const match = list.find((s) => s.slug === slug);
        if (match) {
          resolved = match;
          break;
        }
      }
    }
    setStoreSheetPreview(resolved);
    setStoreSheetSlug(slug);
  }, []);

  const closeStoreSheet = useCallback(() => {
    setStoreSheetSlug(null);
  }, []);

  const closeAllSheets = useCallback(() => {
    skipHistoryGoRef.current = true;
    setStoreSheetSlug(null);
    setIsCategorySheetOpen(false);
    setIsSearchSheetOpen(false);
    setCartDrawerOpen(false);
    setAddressModalOpen(false);
    setIsAuthModalOpen(false);
    setProductModal(null);
  }, []);

  const pushedCountRef = useRef(0);
  const ignoringPopCountRef = useRef(0);
  const isHandlingPopRef = useRef(false);
  const layersStateRef = useRef({
    productModal,
    isAddressModalOpen,
    isAuthModalOpen,
    isCartDrawerOpen,
    storeSheetSlug,
    isCategorySheetOpen,
    isSearchSheetOpen,
  });

  useEffect(() => {
    layersStateRef.current = {
      productModal,
      isAddressModalOpen,
      isAuthModalOpen,
      isCartDrawerOpen,
      storeSheetSlug,
      isCategorySheetOpen,
      isSearchSheetOpen,
    };
    const activeCount =
      (isSearchSheetOpen ? 1 : 0) +
      (isCategorySheetOpen ? 1 : 0) +
      (storeSheetSlug ? 1 : 0) +
      (isCartDrawerOpen ? 1 : 0) +
      (isAuthModalOpen ? 1 : 0) +
      (isAddressModalOpen ? 1 : 0) +
      (productModal ? 1 : 0);

    if (activeCount > pushedCountRef.current) {
      const diff = activeCount - pushedCountRef.current;
      for (let i = 0; i < diff; i++) {
        window.history.pushState({ qalaLayer: true }, '');
      }
      pushedCountRef.current = activeCount;
      skipHistoryGoRef.current = false;
    } else if (activeCount < pushedCountRef.current) {
      if (skipHistoryGoRef.current) {
        skipHistoryGoRef.current = false;
        pushedCountRef.current = activeCount;
      } else if (isHandlingPopRef.current) {
        isHandlingPopRef.current = false;
      } else {
        const diff = pushedCountRef.current - activeCount;
        pushedCountRef.current = activeCount;
        ignoringPopCountRef.current += diff;
        window.history.go(-diff);
      }
    } else {
      skipHistoryGoRef.current = false;
    }
  }, [productModal, isAddressModalOpen, isAuthModalOpen, isCartDrawerOpen, storeSheetSlug, isCategorySheetOpen, isSearchSheetOpen]);

  useEffect(() => {
    const onPopState = () => {
      if (ignoringPopCountRef.current > 0) {
        ignoringPopCountRef.current -= 1;
        return;
      }
      const s = layersStateRef.current;
      if (
        !s.productModal &&
        !s.isAddressModalOpen &&
        !s.isAuthModalOpen &&
        !s.isCartDrawerOpen &&
        !s.storeSheetSlug &&
        !s.isCategorySheetOpen &&
        !s.isSearchSheetOpen
      ) {
        return;
      }
      isHandlingPopRef.current = true;
      if (pushedCountRef.current > 0) pushedCountRef.current -= 1;

      if (s.productModal) setProductModal(null);
      else if (s.isAddressModalOpen) setAddressModalOpen(false);
      else if (s.isAuthModalOpen) setIsAuthModalOpen(false);
      else if (s.isCartDrawerOpen) setCartDrawerOpen(false);
      else if (s.storeSheetSlug) setStoreSheetSlug(null);
      else if (s.isCategorySheetOpen) closeCategorySheet();
      else if (s.isSearchSheetOpen) closeSearchSheet();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [closeCategorySheet, closeSearchSheet]);

  const value = useMemo<QalaContextValue>(
    () => ({
      user,
      setUser,
      refreshUser,
      signOut,
      toggleFavoriteStore,
      favoriteProductIds,
      toggleFavoriteProduct,
      address,
      setAddress,
      carts,
      cartBuckets,
      totalCartCount,
      totalCartAmount,
      addToCart,
      updateItemQuantity,
      clearStoreCart,
      clearAllCarts,
      setStorePromo,
      repeatOrderToCart,
      isCartDrawerOpen,
      setCartDrawerOpen,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      prepareForNavigation,
      authRedirectTarget,
      isAddressModalOpen,
      setAddressModalOpen,
      productModal,
      openProductModal,
      closeProductModal,
      isSearchSheetOpen,
      openSearchSheet,
      closeSearchSheet,
      isCategorySheetOpen,
      categorySheetSlug,
      openCategorySheet,
      closeCategorySheet,
      setCategorySheetSlug,
      storeSheetSlug,
      storeSheetPreview,
      openStoreSheet,
      closeStoreSheet,
      closeAllSheets,
      activeOrders,
      lastOrder,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      refreshActiveOrders,
      fetchCategoriesCached,
      fetchCategoryStoresCached,
      fetchStoreDetailCached,
      getCachedStoreDetail,
      trackEvent,
      pushPermission,
      requestPushPermission,
      toastMessage,
      showToast,
    }),
    [
      user,
      refreshUser,
      signOut,
      toggleFavoriteStore,
      favoriteProductIds,
      toggleFavoriteProduct,
      address,
      setAddress,
      carts,
      cartBuckets,
      totalCartCount,
      totalCartAmount,
      addToCart,
      updateItemQuantity,
      clearStoreCart,
      clearAllCarts,
      setStorePromo,
      repeatOrderToCart,
      isCartDrawerOpen,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      prepareForNavigation,
      authRedirectTarget,
      isAddressModalOpen,
      productModal,
      openProductModal,
      closeProductModal,
      isSearchSheetOpen,
      openSearchSheet,
      closeSearchSheet,
      isCategorySheetOpen,
      categorySheetSlug,
      openCategorySheet,
      closeCategorySheet,
      storeSheetSlug,
      storeSheetPreview,
      openStoreSheet,
      closeStoreSheet,
      closeAllSheets,
      activeOrders,
      lastOrder,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      refreshActiveOrders,
      fetchCategoriesCached,
      fetchCategoryStoresCached,
      fetchStoreDetailCached,
      getCachedStoreDetail,
      trackEvent,
      pushPermission,
      requestPushPermission,
      toastMessage,
      showToast,
    ]
  );

  return <QalaContext.Provider value={value}>{children}</QalaContext.Provider>;
}

export function useQala() {
  const ctx = useContext(QalaContext);
  if (!ctx) {
    throw new Error('useQala must be used inside QalaProvider');
  }
  return ctx;
}
