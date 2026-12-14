'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Bell,
  Check,
  CreditCard,
  Globe,
  Headphones,
  Heart,
  LogOut,
  MapPin,
  Package,
  Pencil,
  RotateCcw,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { StoreCard } from '@/components/StoreCard';
import { EmptyState } from '@/components/EmptyState';
import { formatTenge, normalizeLang, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Order, Store } from '@/lib/types';

export default function ProfilePage() {
  const params = useParams<{ lang: string }>();
  const lang = normalizeLang(params?.lang);
  const t = getDict(lang);

  const {
    user,
    openAuthModal,
    signOut,
    refreshUser,
    repeatOrderToCart,
    setAddressModalOpen,
    notifications,
  } = useQala();

  const [orders, setOrders] = useState<Order[]>([]);
  const [allStores, setAllStores] = useState<Store[]>([]);
  const [activeTab, setActiveTab] = useState<
    'orders' | 'favorites' | 'addresses' | 'payments' | 'promos' | 'settings'
  >('orders');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [plusModalOpen, setPlusModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => r.json())
      .then((list) => setAllStores(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    setNameInput(user.fullName);
    fetch(`/api/v1/orders?userPhone=${encodeURIComponent(user.phone)}`)
      .then((r) => r.json())
      .then((list) => setOrders(list))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="qala-container py-12 max-w-xl">
        <EmptyState
          icon={User}
          title={t.signInTitle}
          description="Войдите по номеру телефона, чтобы управлять подпиской QALA Plus, бонусами и историей заказов."
          ctaLabel={t.signIn}
          onAction={() => openAuthModal()}
        />
      </div>
    );
  }

  const initials = user.fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const saveName = async () => {
    if (!nameInput.trim()) return;
    await fetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: nameInput.trim() }),
    });
    await refreshUser(user.phone);
    setEditingName(false);
  };

  const toggleQalaPlus = async (nextActive: boolean, plan = 'monthly') => {
    await fetch(`/api/v1/users/${encodeURIComponent(user.phone)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qalaPlusActive: nextActive, qalaPlusPlan: plan }),
    });
    await refreshUser(user.phone);
    setPlusModalOpen(false);
  };

  const favoriteStores = allStores.filter((s) => user.favorites.includes(s.slug));

  return (
    <div className="qala-container py-6 md:py-9 space-y-6">
      {/* Top Grid: User Profile Card + Dark Contrast QALA Plus Card (Section 5.9) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* User Card */}
        <div className="lg:col-span-5 qala-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#111111] text-[#FFFFFF] text-[18px] font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="qala-input py-1.5 text-[14px]"
                  />
                  <button
                    type="button"
                    onClick={saveName}
                    className="qala-btn-primary px-3 py-1.5 text-[12.5px]"
                  >
                    OK
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-[20px] font-bold text-[#111111] truncate">{user.fullName}</h1>
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="w-7 h-7 rounded-full hover:bg-[#F3F4F6] flex items-center justify-center text-[#6B7280] cursor-pointer"
                    aria-label="Edit name"
                  >
                    <Pencil size={14} strokeWidth={1.5} />
                  </button>
                </div>
              )}
              <p className="text-[14px] text-[#6B7280] mt-0.5">{user.phone}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E7EB]">
            {/* Mobile & Profile Language Switcher RU / KZ (Section 3 & 5.9) */}
            <div className="inline-flex items-center gap-1.5 text-[12.5px]">
              <Globe size={15} strokeWidth={1.5} className="text-[#6B7280]" />
              <Link
                href="/ru/profile"
                className={`px-2.5 py-1 rounded-[8px] font-semibold ${
                  lang === 'ru' ? 'bg-[#111111] text-[#FFFFFF]' : 'bg-[#F3F4F6] text-[#6B7280]'
                }`}
              >
                Русский
              </Link>
              <Link
                href="/kz/profile"
                className={`px-2.5 py-1 rounded-[8px] font-semibold ${
                  lang === 'kz' ? 'bg-[#111111] text-[#FFFFFF]' : 'bg-[#F3F4F6] text-[#6B7280]'
                }`}
              >
                Қазақша
              </Link>
            </div>

            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#DC2626] hover:underline cursor-pointer"
            >
              <LogOut size={15} strokeWidth={1.5} />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>

        {/* Dark Contrast QALA Plus Loyalty Card */}
        <div className="lg:col-span-7 rounded-[16px] bg-[#111111] text-[#FFFFFF] p-6 flex flex-col justify-between gap-5 relative overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-md">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF]/14 text-[12px] font-bold">
                <Sparkles size={14} strokeWidth={1.75} />
                <span>QALA PLUS • {user.qalaPlusActive ? 'АКТИВНА' : 'НЕ ПОДКЛЮЧЕНА'}</span>
              </div>
              <h2 className="text-[22px] font-bold leading-snug">{t.qalaPlusTitle}</h2>
              <p className="text-[13px] text-[#FFFFFF]/75 leading-relaxed">{t.qalaPlusPerks}</p>
            </div>

            <div className="bg-[#FFFFFF]/10 rounded-[14px] px-4 py-3 text-right shrink-0">
              <span className="block text-[11.5px] text-[#FFFFFF]/70">{t.bonusBalanceLabel}</span>
              <span className="text-[24px] font-extrabold">{formatTenge(user.bonusBalance)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#FFFFFF]/15">
            <span className="text-[12.5px] text-[#FFFFFF]/70">
              {user.qalaPlusActive
                ? `Тариф: 1 490 ₸/мес • Продление ${user.qalaPlusRenewsAt}`
                : 'Подключите бесплатную доставку и кешбэк 5% за 1 490 ₸/мес'}
            </span>
            <button
              type="button"
              onClick={() => setPlusModalOpen(true)}
              className="px-4 py-2 rounded-full bg-[#FFFFFF] hover:bg-[#F3F4F6] text-[#111111] text-[13px] font-bold cursor-pointer"
            >
              {user.qalaPlusActive ? 'Управление подпиской' : 'Подключить QALA Plus'}
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs across all Section 5.9 subsections */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'orders', label: `${t.myOrders} (${orders.length})`, icon: Package },
          { id: 'favorites', label: `${t.favorites} (${favoriteStores.length})`, icon: Heart },
          { id: 'addresses', label: t.savedAddresses, icon: MapPin },
          { id: 'payments', label: t.paymentMethods, icon: CreditCard },
          { id: 'promos', label: t.promosAndBonuses, icon: Tag },
          { id: 'settings', label: `${t.notifications} & 24/7`, icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`qala-chip px-4 py-2.5 text-[13.5px] ${active ? 'qala-chip-active' : ''}`}
            >
              <Icon size={15} strokeWidth={1.5} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MY ORDERS (Active order badge + Repeat Order button) */}
      {activeTab === 'orders' && (
        <div className="space-y-3.5">
          {orders.length === 0 ? (
            <EmptyState
              icon={Package}
              title={t.emptyOrdersTitle}
              description={t.emptyOrdersDesc}
              ctaLabel={t.backToCatalog}
              ctaHref={`/${lang}`}
            />
          ) : (
            orders.map((ord) => {
              const isActive = ['created', 'cooking', 'on_the_way', 'at_door'].includes(ord.status);
              return (
                <div
                  key={ord.id}
                  className="qala-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[16px] font-bold text-[#111111]">
                        {pickText(lang, ord.storeNameRu, ord.storeNameKz)}
                      </span>
                      <span className="text-[12.5px] text-[#6B7280]">• {ord.orderNumber}</span>
                      {isActive ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#111111] text-[#FFFFFF] text-[11.5px] font-bold">
                          {t.activeOrderInWay}
                        </span>
                      ) : ord.status === 'delivered' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#16A34A]/12 text-[#16A34A] text-[11.5px] font-semibold">
                          {t.orderStatusDelivered}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280] text-[11.5px] font-semibold">
                          {t.orderStatusCancelled}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#6B7280]">
                      {ord.items.map((i) => `${i.quantity}× ${pickText(lang, i.nameRu, i.nameKz)}`).join(', ')}
                    </p>
                    <p className="text-[14px] font-bold text-[#111111]">{formatTenge(ord.total)}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isActive ? (
                      <Link
                        href={`/${lang}/orders/${ord.id}`}
                        className="qala-btn-primary px-4 py-2.5 text-[13.5px]"
                      >
                        {t.trackOrder} →
                      </Link>
                    ) : (
                      <>
                        <Link
                          href={`/${lang}/orders/${ord.id}`}
                          className="qala-btn-secondary px-3.5 py-2.5 text-[13px]"
                        >
                          Детали
                        </Link>
                        <button
                          type="button"
                          onClick={() => repeatOrderToCart(ord)}
                          className="qala-btn-primary px-4 py-2.5 text-[13px]"
                        >
                          <RotateCcw size={14} strokeWidth={1.75} />
                          <span>{t.repeatOrder}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: FAVORITES */}
      {activeTab === 'favorites' && (
        <div>
          {favoriteStores.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="Список избранного пуст"
              description="Нажмите на иконку сердца на карточке любимого заведения, чтобы сохранить его здесь."
              ctaLabel={t.backToCatalog}
              ctaHref={`/${lang}`}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {favoriteStores.map((st) => (
                <StoreCard key={st.slug} store={st} lang={lang} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SAVED ADDRESSES */}
      {activeTab === 'addresses' && (
        <div className="qala-card p-5 space-y-4 max-w-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-[17px] font-bold text-[#111111]">{t.savedAddresses}</h3>
            <button
              type="button"
              onClick={() => setAddressModalOpen(true)}
              className="qala-btn-primary px-4 py-2 text-[13px]"
            >
              + Добавить на карте
            </button>
          </div>
          <div className="space-y-2.5">
            {user.addresses.map((a, idx) => (
              <div
                key={a.id || idx}
                className="p-3.5 rounded-[13px] bg-[#F3F4F6] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <MapPin size={18} strokeWidth={1.5} className="text-[#111111]" />
                  <div>
                    <p className="text-[14px] font-semibold text-[#111111]">
                      {a.label ? `${a.label} — ` : ''}{t.cityAbay}, {a.street}
                    </p>
                    <p className="text-[12px] text-[#6B7280]">
                      Кв. {a.apartment || '—'}, подъезд {a.entrance || '—'}, этаж {a.floor || '—'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENT METHODS */}
      {activeTab === 'payments' && (
        <div className="qala-card p-5 space-y-4 max-w-2xl">
          <h3 className="text-[17px] font-bold text-[#111111]">{t.paymentMethods}</h3>
          <div className="space-y-2.5">
            {user.cards.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-[13px] bg-[#F3F4F6] flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <CreditCard size={18} strokeWidth={1.5} className="text-[#111111]" />
                  <div>
                    <p className="text-[14px] font-semibold text-[#111111]">
                      {c.brand} {c.masked}
                    </p>
                    <p className="text-[12px] text-[#6B7280]">Срок {c.expiry}</p>
                  </div>
                </div>
                {c.isDefault && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#111111] text-[#FFFFFF] text-[11px] font-semibold">
                    Основная
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: PROMOCODES & BONUSES */}
      {activeTab === 'promos' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { code: 'QALA20', desc: 'Скидка 20% на заказ от 2 000 ₸' },
            { code: 'ABAY500', desc: 'Скидка 500 ₸ на любой заказ от 2 500 ₸ в г. Абай' },
            { code: 'FREEDEL', desc: 'Бесплатная доставка от 1 500 ₸' },
          ].map((pr) => (
            <div key={pr.code} className="qala-card p-5 flex flex-col justify-between gap-4">
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-[#111111] text-[#FFFFFF] font-mono text-[13px] font-bold">
                  {pr.code}
                </span>
                <p className="text-[13.5px] text-[#6B7280] mt-3">{pr.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(pr.code).catch(() => {});
                  setCopiedCode(pr.code);
                  setTimeout(() => setCopiedCode(''), 2000);
                }}
                className="qala-btn-secondary py-2 text-[13px]"
              >
                {copiedCode === pr.code ? (
                  <>
                    <Check size={14} strokeWidth={2} /> Скопировано
                  </>
                ) : (
                  'Скопировать промокод'
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: NOTIFICATIONS & SUPPORT 24/7 */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="qala-card p-5 space-y-3">
            <h3 className="text-[17px] font-bold text-[#111111]">
              История уведомлений (WhatsApp + Web)
            </h3>
            <div className="space-y-2 max-h-[280px] overflow-y-auto">
              {notifications.slice(0, 10).map((n) => (
                <div key={n.id} className="p-3 rounded-[12px] bg-[#F3F4F6] text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#111111]">
                      {pickText(lang, n.titleRu, n.titleKz)}
                    </span>
                    <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-[#FFFFFF] text-[#6B7280]">
                      {n.channel}
                    </span>
                  </div>
                  <p className="text-[#6B7280] text-[12px] mt-1">
                    {pickText(lang, n.bodyRu, n.bodyKz)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="qala-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <Headphones size={28} strokeWidth={1.5} className="text-[#111111]" />
              <h3 className="text-[18px] font-bold text-[#111111]">{t.support247}</h3>
              <p className="text-[13.5px] text-[#6B7280] leading-relaxed">
                Операторы службы заботы QALA в г. Абай отвечают в среднем за 45 секунд в WhatsApp и Telegram.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="https://wa.me/77015550142"
                target="_blank"
                rel="noreferrer"
                className="qala-btn-primary px-5 py-3 text-[13.5px]"
              >
                Написать в WhatsApp
              </a>
              <a
                href="https://t.me/qala_support"
                target="_blank"
                rel="noreferrer"
                className="qala-btn-secondary px-5 py-3 text-[13.5px]"
              >
                Telegram-бот
              </a>
            </div>
          </div>
        </div>
      )}

      {/* QALA Plus Subscription Management Modal */}
      {plusModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#111111]/55 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] w-full max-w-[440px] rounded-[16px] p-6 space-y-4">
            <h3 className="text-[20px] font-bold text-[#111111]">Управление QALA Plus</h3>
            <p className="text-[13.5px] text-[#6B7280]">
              0 ₸ за доставку заказов от 1 500 ₸, повышенный кешбэк 5% бонусами и закрытые акции партнёров в г. Абай.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => toggleQalaPlus(true, 'monthly')}
                className="w-full p-4 rounded-[13px] border border-[#111111] bg-[#F3F4F6] flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <p className="text-[15px] font-bold text-[#111111]">Месячный тариф</p>
                  <p className="text-[12px] text-[#6B7280]">Окупается за 3 доставки</p>
                </div>
                <span className="text-[16px] font-extrabold text-[#111111]">1 490 ₸ / мес</span>
              </button>
              <button
                type="button"
                onClick={() => toggleQalaPlus(true, 'yearly')}
                className="w-full p-4 rounded-[13px] border border-[#E5E7EB] hover:border-[#111111] flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <p className="text-[15px] font-bold text-[#111111]">Годовой тариф (-33%)</p>
                  <p className="text-[12px] text-[#6B7280]">990 ₸ в пересчёте на месяц</p>
                </div>
                <span className="text-[16px] font-extrabold text-[#111111]">11 900 ₸ / год</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              {user.qalaPlusActive && (
                <button
                  type="button"
                  onClick={() => toggleQalaPlus(false)}
                  className="text-[13px] text-[#DC2626] font-medium hover:underline cursor-pointer"
                >
                  Отменить автопродление
                </button>
              )}
              <button
                type="button"
                onClick={() => setPlusModalOpen(false)}
                className="qala-btn-secondary px-4 py-2 text-[13px] ml-auto"
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
