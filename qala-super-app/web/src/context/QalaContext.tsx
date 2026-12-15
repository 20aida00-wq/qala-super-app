'use client';

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import type {
  CartLineItem,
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
    selectedModifiersKz: string[]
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
  authRedirectTarget: string | null;
  isAddressModalOpen: boolean;
  setAddressModalOpen: (open: boolean) => void;
  productModal: ActiveProductModalState | null;
  openProductModal: (product: Product, store: ActiveProductModalState['store']) => void;
  closeProductModal: () => void;
  isCategorySheetOpen: boolean;
  categorySheetSlug: string | null;
  openCategorySheet: (slug?: string | null) => void;
  closeCategorySheet: () => void;
  setCategorySheetSlug: (slug: string | null) => void;
  storeSheetSlug: string | null;
  openStoreSheet: (slug: string) => void;
  closeStoreSheet: () => void;
  closeAllSheets: () => void;

  // Live Orders & Notifications
  activeOrders: Order[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  markAllNotificationsRead: () => Promise<void>;
  refreshActiveOrders: () => Promise<void>;

  // Smooth Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const DEFAULT_ADDRESS: DeliveryAddress = {
  city: 'abay',
  label: 'Дом',
  street: 'пр. Абая, 42',
  apartment: '18',
  entrance: '2',
  floor: '4',
  intercom: '18К',
  lat: 49.6369,
  lng: 72.8619,
  eta: '15–25',
  inZone: true,
};

const QalaContext = createContext<QalaContextValue | null>(null);

export function QalaProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [address, setAddressState] = useState<DeliveryAddress>(DEFAULT_ADDRESS);
  const [carts, setCarts] = useState<Record<string, StoreCartBucket>>({});
  const [hydrated, setHydrated] = useState(false);

  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authRedirectTarget, setAuthRedirectTarget] = useState<string | null>(null);
  const [isAddressModalOpen, setAddressModalOpen] = useState(false);
  const [productModal, setProductModal] = useState<ActiveProductModalState | null>(null);
  const [isCategorySheetOpen, setIsCategorySheetOpen] = useState(false);
  const [categorySheetSlug, setCategorySheetSlug] = useState<string | null>(null);
  const [storeSheetSlug, setStoreSheetSlug] = useState<string | null>(null);

  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const refreshUser = useCallback(async (phoneOverride?: string) => {
    const targetPhone = phoneOverride || localStorage.getItem('qala_user_phone');
    if (!targetPhone) return;
    try {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(targetPhone)}`);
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
        setNotifications(data.notifications);
      }
      if (Array.isArray(data.orders)) {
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
      const res = await fetch(`/api/v1/orders?userPhone=${encodeURIComponent(phone)}`);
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
        await fetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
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

  const addToCart = useCallback(
    (
      store: ActiveProductModalState['store'],
      product: Product,
      quantity: number,
      unitPrice: number,
      selectedModifiersRu: string[],
      selectedModifiersKz: string[]
    ) => {
      const key = `${product.id}::${selectedModifiersRu.join('|')}`;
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
      showToast(`Добавлено: ${product.nameRu}`);
    },
    [showToast]
  );

  const updateItemQuantity = useCallback((storeSlug: string, itemKey: string, delta: number) => {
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
      await fetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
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

  const openCategorySheet = useCallback((slug: string | null = null) => {
    setCategorySheetSlug(slug);
    setIsCategorySheetOpen(true);
  }, []);

  const closeCategorySheet = useCallback(() => {
    setIsCategorySheetOpen(false);
  }, []);

  const openStoreSheet = useCallback((slug: string) => {
    setStoreSheetSlug(slug);
  }, []);

  const closeStoreSheet = useCallback(() => {
    setStoreSheetSlug(null);
  }, []);

  const closeAllSheets = useCallback(() => {
    setStoreSheetSlug(null);
    setIsCategorySheetOpen(false);
  }, []);

  const value = useMemo<QalaContextValue>(
    () => ({
      user,
      setUser,
      refreshUser,
      signOut,
      toggleFavoriteStore,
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
      authRedirectTarget,
      isAddressModalOpen,
      setAddressModalOpen,
      productModal,
      openProductModal,
      closeProductModal,
      isCategorySheetOpen,
      categorySheetSlug,
      openCategorySheet,
      closeCategorySheet,
      setCategorySheetSlug,
      storeSheetSlug,
      openStoreSheet,
      closeStoreSheet,
      closeAllSheets,
      activeOrders,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      refreshActiveOrders,
      toastMessage,
      showToast,
    }),
    [
      user,
      refreshUser,
      signOut,
      toggleFavoriteStore,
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
      authRedirectTarget,
      isAddressModalOpen,
      productModal,
      openProductModal,
      closeProductModal,
      isCategorySheetOpen,
      categorySheetSlug,
      openCategorySheet,
      closeCategorySheet,
      storeSheetSlug,
      openStoreSheet,
      closeStoreSheet,
      closeAllSheets,
      activeOrders,
      notifications,
      unreadNotificationsCount,
      markAllNotificationsRead,
      refreshActiveOrders,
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
