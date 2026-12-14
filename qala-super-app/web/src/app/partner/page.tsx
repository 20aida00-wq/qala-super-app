'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BellRing,
  Check,
  Plus,
  UtensilsCrossed,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { formatTenge } from '@/lib/format';
import type { Order, Product, Store } from '@/lib/types';

function playPartnerChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Browser autoplay policy may block until user interacts
  }
}

export default function PartnerCabinetPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('dodo-pizza');
  const [storeDetail, setStoreDetail] = useState<(Store & { products: Product[] }) | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<'orders' | 'menu' | 'payouts'>('orders');
  const [soundAlertFlash, setSoundAlertFlash] = useState(false);

  // New menu item form
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState('Популярное');
  const [newWeight, setNewWeight] = useState('350 г');
  const [newPrice, setNewPrice] = useState('2490');
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});

  const loadStoreAndOrders = useCallback(async (slug: string) => {
    const [stRes, ordRes] = await Promise.all([
      fetch(`/api/v1/stores/${encodeURIComponent(slug)}`),
      fetch(`/api/v1/orders?storeSlug=${encodeURIComponent(slug)}`),
    ]);
    if (stRes.ok) {
      const detail = await stRes.json();
      setStoreDetail(detail);
      const priceMap: Record<string, string> = {};
      for (const p of detail.products || []) {
        priceMap[p.id] = String(p.price);
      }
      setEditingPrices(priceMap);
    }
    if (ordRes.ok) {
      setOrders(await ordRes.json());
    }
  }, []);

  useEffect(() => {
    fetch('/api/v1/stores')
      .then((r) => r.json())
      .then((list: Store[]) => setStores(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    void loadStoreAndOrders(selectedSlug);
  }, [selectedSlug, loadStoreAndOrders]);

  // Real-time incoming order polling every 3s
  useEffect(() => {
    const interval = setInterval(() => {
      void loadStoreAndOrders(selectedSlug);
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedSlug, loadStoreAndOrders]);

  const updateOrderStatus = async (orderId: string, status: string) => {
    await fetch(`/api/v1/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleStoreOpen = async () => {
    if (!storeDetail) return;
    await fetch(`/api/v1/partner/stores/${encodeURIComponent(storeDetail.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isOpen: !storeDetail.isOpen }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const toggleProductStopList = async (product: Product) => {
    await fetch(`/api/v1/partner/products/${encodeURIComponent(product.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inStock: !product.inStock }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const saveProductPrice = async (productId: string) => {
    const num = Number(editingPrices[productId]);
    if (!num || num < 0) return;
    await fetch(`/api/v1/partner/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ price: num }),
    });
    await loadStoreAndOrders(selectedSlug);
  };

  const handleAddDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await fetch('/api/v1/partner/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeSlug: selectedSlug,
        sectionRu: newSection,
        nameRu: newName.trim(),
        weightRu: newWeight,
        price: Number(newPrice) || 1990,
        image: storeDetail?.image || '/images/food-pizza.jpg',
      }),
    });
    setNewName('');
    await loadStoreAndOrders(selectedSlug);
  };

  const incomingCount = orders.filter((o) => o.status === 'created').length;
  const completedOrders = orders.filter((o) => o.status !== 'cancelled');
  const grossSales = completedOrders.reduce((s, o) => s + o.subtotal, 0);
  const commission = Math.round(grossSales * 0.15);
  const netPayout = grossSales - commission;

  return (
    <div className="min-h-dvh bg-[#F3F4F6]/60">
      {/* Partner Tablet Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E5E7EB]">
        <div className="qala-container h-[68px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <QalaLogo size="sm" subtitle="Кабинет партнёра" />
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="h-10 px-3 rounded-[11px] bg-[#F3F4F6] text-[13.5px] font-semibold text-[#111111] border border-transparent focus:border-[#111111]"
            >
              {stores.map((st) => (
                <option key={st.slug} value={st.slug}>
                  {st.nameRu}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={playPartnerChime}
              className="qala-btn-secondary px-3 py-2 text-[12.5px]"
              title="Тест звукового сигнала нового заказа"
            >
              <Volume2 size={15} strokeWidth={1.5} />
              <span className="hidden sm:inline">Тест звука</span>
            </button>

            {storeDetail && (
              <button
                type="button"
                onClick={toggleStoreOpen}
                className={`px-3.5 py-2 rounded-full text-[12.5px] font-bold cursor-pointer ${
                  storeDetail.isOpen
                    ? 'bg-[#16A34A]/15 text-[#16A34A]'
                    : 'bg-[#DC2626]/15 text-[#DC2626]'
                }`}
              >
                {storeDetail.isOpen ? '● Открыто' : '● На паузе (Закрыто)'}
              </button>
            )}

            <Link href="/ru" className="qala-btn-secondary px-3.5 py-2 text-[12.5px]">
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>На витрину</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="qala-container py-6 space-y-6">
        {soundAlertFlash && (
          <div className="p-4 rounded-[16px] bg-[#111111] text-[#FFFFFF] flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-3">
              <BellRing size={20} strokeWidth={1.75} />
              <span className="font-bold">Поступил новый заказ! Примите его в работу.</span>
            </div>
          </div>
        )}

        {/* Section Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'orders' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <BellRing size={15} strokeWidth={1.5} />
            <span>Входящие заказы ({incomingCount} новых / {orders.length} всего)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'menu' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <UtensilsCrossed size={15} strokeWidth={1.5} />
            <span>Стоп-лист и меню ({storeDetail?.products?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('payouts')}
            className={`qala-chip px-4 py-2.5 text-[13.5px] ${tab === 'payouts' ? 'qala-chip-active' : '!bg-[#FFFFFF]'}`}
          >
            <Wallet size={15} strokeWidth={1.5} />
            <span>История выплат</span>
          </button>
        </div>

        {/* TAB 1: INCOMING ORDERS */}
        {tab === 'orders' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.length === 0 ? (
              <div className="col-span-full qala-card p-10 text-center text-[#6B7280]">
                Пока нет заказов для выбранного заведения. Оформите заказ на витрине, и он мгновенно появится здесь со звуковым сигналом!
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="qala-card p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[17px] font-extrabold text-[#111111]">
                        {ord.orderNumber}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold ${
                          ord.status === 'created'
                            ? 'bg-[#111111] text-[#FFFFFF]'
                            : ord.status === 'cooking'
                            ? 'bg-[#F59E0B]/15 text-[#B45309]'
                            : ord.status === 'delivered'
                            ? 'bg-[#16A34A]/15 text-[#16A34A]'
                            : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                      >
                        {ord.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="text-[13px] text-[#6B7280]">
                      Клиент: <strong className="text-[#111111]">{ord.userName}</strong> ({ord.userPhone})
                      <br />
                      Приборов: {ord.cutleryCount} шт.{' '}
                      {ord.courierComment && `• «${ord.courierComment}»`}
                    </div>

                    <div className="border-t border-b border-[#F3F4F6] py-2.5 space-y-1.5 text-[13.5px]">
                      {ord.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span className="font-medium text-[#111111]">
                            {it.quantity} × {it.nameRu}
                          </span>
                          <span className="text-[#6B7280]">{formatTenge(it.price * it.quantity)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between text-[15px] font-bold text-[#111111]">
                      <span>Сумма кухни</span>
                      <span>{formatTenge(ord.subtotal)}</span>
                    </div>
                  </div>

                  {ord.status === 'created' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'cooking')}
                        className="qala-btn-primary flex-1 py-2.5 text-[13.5px]"
                      >
                        <Check size={16} strokeWidth={2} />
                        <span>Принять («Готовим»)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(ord.id, 'cancelled')}
                        className="px-3.5 py-2.5 rounded-[12px] border border-[#DC2626]/40 text-[#DC2626] hover:bg-[#DC2626] hover:text-[#FFFFFF] text-[13px] font-semibold cursor-pointer"
                      >
                        <X size={16} strokeWidth={1.75} />
                      </button>
                    </div>
                  )}

                  {ord.status === 'cooking' && (
                    <Link
                      href="/courier"
                      className="qala-btn-secondary w-full py-2.5 text-[13px] text-center"
                    >
                      Готово к выдаче → Открыть Модуль курьера
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: STOP-LIST & MENU PRICE EDITOR */}
        {tab === 'menu' && storeDetail && (
          <div className="space-y-6">
            {/* Add New Dish Form */}
            <form onSubmit={handleAddDish} className="qala-card p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#6B7280] mb-1">Название позиции</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Например: Пицца Маргарита Гурмэ"
                  className="qala-input"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#6B7280] mb-1">Раздел</label>
                <input
                  type="text"
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value)}
                  className="qala-input"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#6B7280] mb-1">Цена (₸)</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="qala-input"
                />
              </div>
              <button type="submit" className="qala-btn-primary h-[42px] px-4 text-[13.5px]">
                <Plus size={16} strokeWidth={1.75} />
                <span>Добавить в меню</span>
              </button>
            </form>

            {/* Product List with Stop-List Switch & Inline Price Update */}
            <div className="qala-card divide-y divide-[#E5E7EB]">
              {storeDetail.products?.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={p.image}
                      alt={p.nameRu}
                      className={`w-13 h-13 rounded-[11px] object-cover ${!p.inStock ? 'grayscale opacity-50' : ''}`}
                    />
                    <div>
                      <p className="text-[15px] font-bold text-[#111111]">{p.nameRu}</p>
                      <p className="text-[12.5px] text-[#6B7280]">
                        {p.sectionRu} • {p.weightRu}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        value={editingPrices[p.id] ?? p.price}
                        onChange={(e) =>
                          setEditingPrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="w-24 h-9 px-2.5 rounded-[10px] bg-[#F3F4F6] text-[13.5px] font-semibold text-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={() => saveProductPrice(p.id)}
                        className="qala-btn-secondary h-9 px-3 text-[12.5px]"
                      >
                        Сохранить ₸
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleProductStopList(p)}
                      className={`px-3.5 h-9 rounded-full text-[12.5px] font-bold cursor-pointer transition-colors ${
                        p.inStock
                          ? 'bg-[#16A34A]/15 text-[#16A34A]'
                          : 'bg-[#DC2626]/15 text-[#DC2626]'
                      }`}
                    >
                      {p.inStock ? 'В наличии' : 'В стоп-листе'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: PAYOUT HISTORY */}
        {tab === 'payouts' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="qala-card p-5">
              <span className="text-[12.5px] text-[#6B7280]">Валовая выручка заказов</span>
              <p className="text-[26px] font-extrabold text-[#111111] mt-1">{formatTenge(grossSales)}</p>
            </div>
            <div className="qala-card p-5">
              <span className="text-[12.5px] text-[#6B7280]">Комиссия платформы QALA (15%)</span>
              <p className="text-[26px] font-extrabold text-[#6B7280] mt-1">−{formatTenge(commission)}</p>
            </div>
            <div className="rounded-[16px] border border-[#111111] p-5 bg-[#111111] text-[#FFFFFF]">
              <span className="text-[12.5px] text-[#FFFFFF]/70">К выплате на расчётный счёт ИП/ТОО</span>
              <p className="text-[26px] font-extrabold mt-1">{formatTenge(netPayout)}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
