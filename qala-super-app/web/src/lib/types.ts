export type Lang = 'ru' | 'kz';

export interface Category {
  slug: string;
  nameRu: string;
  nameKz: string;
  badgeRu: string;
  badgeKz: string;
  subtitleRu: string;
  subtitleKz: string;
  image: string;
  sortOrder: number;
  bentoFeatured: boolean;
}

export interface StoreLegalInfo {
  entityName?: string;
  iinBin?: string;
  ownerName?: string;
  ownerPhone?: string;
  legalAddress?: string;
  offerAcceptedAt?: string;
  offerVersion?: string;
  pendingImage?: string;
  kaspiPayUrl?: string;
  partnerPin?: string;
  cashierPin?: string;
  isBlocked?: boolean;
  blockedReason?: string;
  tariffMode?: 'pilot_free' | 'paid';
  pilotFreeUntil?: string;
  commissionPct?: number;
  monthlySubscriptionFee?: number;
  billingStatus?: 'paid' | 'due' | 'overdue';
  lastPaidAt?: string;
  topPinned?: boolean;
  topPinnedUntil?: string;
}

export interface Store {
  slug: string;
  citySlug: string;
  categorySlug: string;
  nameRu: string;
  nameKz: string;
  descriptionRu: string;
  descriptionKz: string;
  cuisineRu: string;
  cuisineKz: string;
  image: string;
  rating: number;
  reviewsCount: number;
  etaMin: number;
  etaMax: number;
  deliveryFee: number;
  freeDeliveryFrom: number;
  minOrder: number;
  workingHours: string;
  isOpen: boolean;
  opensAt: string;
  lat: number;
  lng: number;
  addressRu: string;
  addressKz: string;
  tags: string[];
  hasDiscount: boolean;
  discountLabelRu: string;
  discountLabelKz: string;
  topPinned?: boolean;
  legalInfo?: StoreLegalInfo;
  products?: Product[];
}

export interface ModifierOption {
  id: string;
  labelRu: string;
  labelKz: string;
  price: number;
}

export interface ModifierGroup {
  id: string;
  type: 'radio' | 'checkbox';
  required: boolean;
  titleRu: string;
  titleKz: string;
  options: ModifierOption[];
}

export interface Product {
  id: string;
  storeSlug: string;
  sectionRu: string;
  sectionKz: string;
  nameRu: string;
  nameKz: string;
  weightRu: string;
  weightKz: string;
  compositionRu: string;
  compositionKz: string;
  price: number;
  oldPrice: number | null;
  image: string;
  inStock: boolean;
  isPopular: boolean;
  moderationStatus?: 'approved' | 'pending' | 'rejected';
  dailyLimit?: number | null;
  modifiers: ModifierGroup[];
  // Optional enriched fields in live search
  storeNameRu?: string;
  storeNameKz?: string;
  storeEtaMin?: number;
  storeEtaMax?: number;
  storeIsOpen?: boolean;
}

export interface Banner {
  id: string;
  titleRu: string;
  titleKz: string;
  subtitleRu: string;
  subtitleKz: string;
  promoCode: string;
  ctaRu: string;
  ctaKz: string;
  targetUrl: string;
  image: string;
}

export interface DeliveryAddress {
  id?: string;
  city: string;
  label?: string;
  street: string;
  apartment: string;
  entrance: string;
  floor: string;
  intercom: string;
  lat: number;
  lng: number;
  eta?: string;
  inZone: boolean;
}

export interface CartLineItem {
  key: string; // unique product + modifiers hash
  productId: string;
  storeSlug: string;
  nameRu: string;
  nameKz: string;
  weightRu: string;
  weightKz: string;
  price: number; // unit price including selected modifiers
  quantity: number;
  image: string;
  selectedModifiersRu: string[];
  selectedModifiersKz: string[];
  comment?: string;
}

export interface StoreCartBucket {
  storeSlug: string;
  storeNameRu: string;
  storeNameKz: string;
  storeImage: string;
  deliveryFee: number;
  freeDeliveryFrom: number;
  minOrder: number;
  etaMin: number;
  etaMax: number;
  items: CartLineItem[];
  promoCode?: string;
  promoDiscount?: number;
  promoFreeDelivery?: boolean;
}

export interface SavedCard {
  id: string;
  brand: string;
  masked: string;
  expiry: string;
  isDefault: boolean;
}

export interface UserProfile {
  id: string;
  phone: string;
  fullName: string;
  qalaPlusActive: boolean;
  qalaPlusPlan: string;
  qalaPlusRenewsAt: string;
  bonusBalance: number;
  favorites: string[];
  addresses: DeliveryAddress[];
  cards: SavedCard[];
}

export interface Order {
  id: string;
  orderNumber: string;
  userPhone: string;
  userName: string;
  storeSlug: string;
  storeNameRu: string;
  storeNameKz: string;
  status: 'created' | 'cooking' | 'on_the_way' | 'at_door' | 'delivered' | 'cancelled';
  items: Array<{
    productId: string;
    nameRu: string;
    nameKz: string;
    price: number;
    quantity: number;
    image: string;
    selectedModifiers?: string[];
  }>;
  subtotal: number;
  discount: number;
  promoCode: string;
  bonusUsed: number;
  bonusEarned: number;
  deliveryFee: number;
  serviceFee: number;
  total: number;
  paymentMethod: 'kaspi' | 'kaspi_remote' | 'card' | 'apple_pay' | 'cash';
  paymentStatus: 'paid' | 'refunded' | 'awaiting_verification' | 'pay_on_delivery';
  address: DeliveryAddress;
  leaveAtDoor: boolean;
  deliveryTimeSlot: string;
  courierComment: string;
  cutleryCount: number;
  courierId: string;
  courierName: string;
  courierPhone: string;
  courierTransport: string;
  courierLat: number | null;
  courierLng: number | null;
  storeLat: number;
  storeLng: number;
  clientLat: number;
  clientLng: number;
  etaMinutes: number;
  ratingStore: number | null;
  ratingCourier: number | null;
  ratingReasons: string[];
  ratingComment: string;
  clientHash?: string;
  proofPhoto?: string;
  fulfillmentType?: 'delivery' | 'pickup';
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  orderId: string;
  channel: 'whatsapp' | 'sms' | 'web_push' | 'in_app';
  titleRu: string;
  titleKz: string;
  bodyRu: string;
  bodyKz: string;
  isRead: boolean;
  createdAt: string;
}
