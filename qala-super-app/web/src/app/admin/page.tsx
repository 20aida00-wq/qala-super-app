'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Globe2,
  Megaphone,
  MessageSquare,
  Plus,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import { QalaLogo } from '@/components/QalaLogo';
import { StaffAccessGate } from '@/components/StaffAccessGate';
import { formatTenge } from '@/lib/format';
import type { Order } from '@/lib/types';

interface CityItem {
  slug: string;
  nameRu: string;
  nameKz: string;
  radiusKm: number;
  baseDeliveryFee: number;
  freeDeliveryFrom: number;
  serviceFee: number;
  commissionPct: number;
  isActive: boolean;
  polygon: number[][];
}

interface AdminDashboardData {
  metrics: {
    gmv: number;
    totalOrders: number;
    activeOrders: number;
    storesCount: number;
    usersCount: number;
    qalaPlusSubscribers: number;
    newLeadsCount: number;
  };
  cities: CityItem[];
  orders: Order[];
  promocodes: Array<{
    code: string;
    type: string;
    value: number;
    min_order: number;
    description_ru: string;
    is_active: number;
    usage_count: number;
  }>;
  banners: Array<{
    id: string;
    title_ru: string;
    subtitle_ru: string;
    promo_code: string;
    is_active: number;
  }>;
  users: Array<{
    id: string;
    phone: string;
    fullName: string;
    qalaPlusActive: boolean;
    bonusBalance: number;
  }>;
  leads: Array<{
    id: string;
    lead_type: string;
    name: string;
    phone: string;
    city: string;
    extra: string;
    comment: string;
    created_at: string;
  }>;
  whatsappLogs: Array<{
    id: string;
    user_phone: string;
    channel: string;
    title_ru: string;
    body_ru: string;
    created_at: string;
  }>;
  analytics?: {
    topCategories: Array<{ target: string; count: number }>;
    topStores: Array<{ target: string; count: number }>;
    emptySearches: Array<{ target: string; count: number }>;
    funnel: {
      categoryViews: number;
      storeViews: number;
      cartAdds: number;
      checkoutStarts: number;
    };
  };
}

function SuperAdminPageInner() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [tab, setTab] = useState<'cities' | 'marketing' | 'customers' | 'whatsapp'>('cities');

  // New promo state
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState('percent');
  const [newVal, setNewVal] = useState('15');
  const [newMin, setNewMin] = useState('2000');

  // Banner edit state
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSub, setBannerSub] = useState('');
  const [bannerSaved, setBannerSaved] = useState(false);

  const loadDashboard = useCallback(async () => {
    const res = await fetch('/api/v1/admin/dashboard');
    if (res.ok) {
      const json: AdminDashboardData = await res.json();
      setData(json);
      if (json.banners[0] && !bannerTitle) {
        setBannerTitle(json.banners[0].title_ru);
        setBannerSub(json.banners[0].subtitle_ru);
      }
    }
  }, [bannerTitle]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const toggleCity = async (city: CityItem) => {
    await fetch(`/api/v1/admin/cities/${city.slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !city.isActive }),
    });
    await loadDashboard();
  };

  const updateCityTariff = async (slug: string, field: string, val: number) => {
    await fetch(`/api/v1/admin/cities/${slug}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: val }),
    });
    await loadDashboard();
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;
    await fetch('/api/v1/admin/promocodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: newCode.trim().toUpperCase(),
        type: newType,
        value: Number(newVal),
        minOrder: Number(newMin),
      }),
    });
    setNewCode('');
    await loadDashboard();
  };

  const togglePromo = async (code: string, currentActive: boolean) => {
    await fetch(`/api/v1/admin/promocodes/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !currentActive }),
    });
    await loadDashboard();
  };

  const saveBanner = async () => {
    if (!data?.banners[0]) return;
    await fetch(`/api/v1/admin/banners/${data.banners[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ titleRu: bannerTitle, subtitleRu: bannerSub }),
    });
    setBannerSaved(true);
    setTimeout(() => setBannerSaved(false), 2000);
    await loadDashboard();
  };

  return (
    <div className="min-h-dvh bg-[#F3EFEA]/60">
      <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E5DFD7]">
        <div className="qala-container h-[68px] flex items-center justify-between gap-4">
          <QalaLogo size="sm" subtitle="Супер-админка владельца (HQ)" />
          <div className="flex items-center gap-2">
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="qala-btn-secondary px-3.5 py-2 text-[12.5px]"
            >
              Swagger OpenAPI
            </a>
            <Link href="/ru" className="qala-btn-primary px-3.5 py-2 text-[12.5px]">
              <ArrowLeft size={14} strokeWidth={1.5} />
              <span>На витрину</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="qala-container py-6 space-y-6">
        {/* Top Executive KPI Cards */}
        {data && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="rounded-[16px] border border-[#141414] p-4 bg-[#141414] text-[#FFFFFF]">
              <span className="text-[12px] text-[#FFFFFF]/70">Оборот (GMV)</span>
              <p className="text-[22px] font-extrabold mt-1">{formatTenge(data.metrics.gmv)}</p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">Заказы (Активных)</span>
              <p className="text-[22px] font-extrabold text-[#141414] mt-1">
                {data.metrics.totalOrders}{' '}
                <span className="text-[13px] font-semibold text-[#16A34A]">
                  ({data.metrics.activeOrders} live)
                </span>
              </p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">Заведения в сети</span>
              <p className="text-[22px] font-extrabold text-[#141414] mt-1">{data.metrics.storesCount}</p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">Подписчики QALA Plus</span>
              <p className="text-[22px] font-extrabold text-[#141414] mt-1">
                {data.metrics.qalaPlusSubscribers} / {data.metrics.usersCount}
              </p>
            </div>
            <div className="qala-card p-4">
              <span className="text-[12px] text-[#6F6A63]">Новые заявки (Лиды)</span>
              <p className="text-[22px] font-extrabold text-[#141414] mt-1">{data.metrics.newLeadsCount}</p>
            </div>
          </div>
        )}

        {/* Mini Demand Analytics */}
        {data?.analytics && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="qala-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#6F6A63]">
                  Воронка (сессии)
                </span>
                <span className="text-[11px] text-[#6F6A63]">
                  Категории: {data.analytics.funnel.categoryViews} • Магазины: {data.analytics.funnel.storeViews}
                </span>
              </div>
              <p className="text-[13px] font-semibold text-[#141414]">Топ категорий</p>
              {data.analytics.topCategories.length === 0 ? (
                <p className="text-[12px] text-[#6F6A63]">Пока нет просмотров</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.analytics.topCategories.map((c) => (
                    <span
                      key={c.target}
                      className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[12px] font-medium text-[#141414]"
                    >
                      {c.target} ({c.count})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="qala-card p-4 space-y-2">
              <p className="text-[13px] font-semibold text-[#141414]">Топ заведений (клики)</p>
              {data.analytics.topStores.length === 0 ? (
                <p className="text-[12px] text-[#6F6A63]">Пока нет переходов</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.analytics.topStores.map((s) => (
                    <span
                      key={s.target}
                      className="px-2.5 py-1 rounded-full bg-[#F3EFEA] text-[12px] font-medium text-[#141414]"
                    >
                      {s.target} ({s.count})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="qala-card p-4 space-y-2">
              <p className="text-[13px] font-semibold text-[#141414]">Пустой поиск (чего не хватает)</p>
              {data.analytics.emptySearches.length === 0 ? (
                <p className="text-[12px] text-[#6F6A63]">Пустых запросов пока нет</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.analytics.emptySearches.map((q) => (
                    <span
                      key={q.target}
                      className="px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[12px] font-medium text-[#991B1B]"
                    >
                      «{q.target}» ({q.count})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'cities', label: 'Города, зоны доставки и тарифы', icon: Globe2 },
            { id: 'marketing', label: 'Баннеры и промокоды', icon: Tag },
            { id: 'customers', label: 'База клиентов, QALA Plus и Лиды', icon: Users },
            { id: 'whatsapp', label: 'Шлюз уведомлений WhatsApp / SMS', icon: MessageSquare },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`qala-chip px-4 py-2.5 text-[13.5px] ${
                  tab === item.id ? 'qala-chip-active' : '!bg-[#FFFFFF]'
                }`}
              >
                <Icon size={15} strokeWidth={1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: CITIES, DELIVERY POLYGONS & TARIFFS (Section 9.4) */}
        {tab === 'cities' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {data.cities.map((c) => (
              <div key={c.slug} className="qala-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[18px] font-bold text-[#141414]">г. {c.nameRu}</h3>
                    <p className="text-[12px] text-[#6F6A63]">Радиус полигона: {c.radiusKm} км</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCity(c)}
                    className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                      c.isActive ? 'bg-[#16A34A]/15 text-[#16A34A]' : 'bg-[#E5DFD7] text-[#6F6A63]'
                    }`}
                  >
                    {c.isActive ? 'Активен' : 'В плане запуска'}
                  </button>
                </div>

                {/* Polygon Mini-Map Visualization */}
                <div className="h-28 rounded-[12px] bg-[#F3EFEA] border border-[#E5DFD7] flex items-center justify-center relative overflow-hidden">
                  <svg viewBox="0 0 240 100" className="w-full h-full">
                    <line x1="0" y1="50" x2="240" y2="50" stroke="#FFFFFF" strokeWidth="5" />
                    <line x1="120" y1="0" x2="120" y2="100" stroke="#FFFFFF" strokeWidth="5" />
                    <polygon
                      points="45,18 195,16 205,82 38,84"
                      fill={c.isActive ? 'rgba(17,17,17,0.10)' : 'rgba(156,163,175,0.12)'}
                      stroke="#141414"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <circle cx="120" cy="50" r="4" fill="#141414" />
                  </svg>
                  <span className="absolute bottom-2 right-2.5 text-[10.5px] font-mono text-[#6F6A63]">
                    {c.polygon.length} точки полигона
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Базовая доставка (₸)</label>
                    <input
                      type="number"
                      defaultValue={c.baseDeliveryFee}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'baseDeliveryFee', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Бесплатно от (₸)</label>
                    <input
                      type="number"
                      defaultValue={c.freeDeliveryFrom}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'freeDeliveryFrom', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Сервисный сбор (₸)</label>
                    <input
                      type="number"
                      defaultValue={c.serviceFee}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'serviceFee', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[#6F6A63] block mb-1">Комиссия партнёра (%)</label>
                    <input
                      type="number"
                      defaultValue={c.commissionPct}
                      onBlur={(e) =>
                        updateCityTariff(c.slug, 'commissionPct', Number(e.target.value))
                      }
                      className="qala-input py-2 text-[13px] font-semibold"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: BANNERS & PROMOCODES */}
        {tab === 'marketing' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Home Promo Banner Editor */}
            <div className="lg:col-span-5 qala-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Megaphone size={18} strokeWidth={1.5} />
                <h3 className="text-[17px] font-bold text-[#141414]">Промо-баннер на Главной</h3>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-[12px] text-[#6F6A63] mb-1">Заголовок баннера</label>
                  <input
                    type="text"
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    className="qala-input"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#6F6A63] mb-1">Подзаголовок и промокод</label>
                  <input
                    type="text"
                    value={bannerSub}
                    onChange={(e) => setBannerSub(e.target.value)}
                    className="qala-input"
                  />
                </div>
                <button
                  type="button"
                  onClick={saveBanner}
                  className="qala-btn-primary w-full py-3 text-[13.5px]"
                >
                  {bannerSaved ? 'Сохранено на витрине ✓' : 'Обновить баннер'}
                </button>
              </div>
            </div>

            {/* Promocode Manager */}
            <div className="lg:col-span-7 qala-card p-5 space-y-4">
              <h3 className="text-[17px] font-bold text-[#141414]">Управление промокодами</h3>

              <form onSubmit={createPromo} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  placeholder="КОД"
                  className="qala-input text-[13px] font-mono"
                />
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="qala-input text-[13px]"
                >
                  <option value="percent">% скидка</option>
                  <option value="fixed">Сумма ₸</option>
                  <option value="free_delivery">Доставка 0 ₸</option>
                </select>
                <input
                  type="number"
                  value={newVal}
                  onChange={(e) => setNewVal(e.target.value)}
                  placeholder="Значение"
                  className="qala-input text-[13px]"
                />
                <input
                  type="number"
                  value={newMin}
                  onChange={(e) => setNewMin(e.target.value)}
                  placeholder="Мин. чек"
                  className="qala-input text-[13px]"
                />
                <button type="submit" className="qala-btn-primary px-3 py-2 text-[13px]">
                  <Plus size={15} /> Создать
                </button>
              </form>

              <div className="divide-y divide-[#F3EFEA]">
                {data.promocodes.map((p) => (
                  <div key={p.code} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono font-bold text-[14px] text-[#141414]">{p.code}</span>
                      <span className="text-[12.5px] text-[#6F6A63] ml-2">{p.description_ru}</span>
                      <span className="text-[11.5px] text-[#6F6A63] block">
                        Использований: {p.usage_count} • Мин. заказ {formatTenge(p.min_order)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => togglePromo(p.code, Boolean(p.is_active))}
                      className={`px-3 py-1 rounded-full text-[12px] font-bold cursor-pointer ${
                        p.is_active ? 'bg-[#16A34A]/15 text-[#16A34A]' : 'bg-[#E5DFD7] text-[#6F6A63]'
                      }`}
                    >
                      {p.is_active ? 'Активен' : 'Отключён'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CUSTOMERS, QALA PLUS & INCOMING LEADS */}
        {tab === 'customers' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="qala-card p-5 space-y-3">
              <h3 className="text-[17px] font-bold text-[#141414]">
                База клиентов и подписка QALA Plus ({data.users.length})
              </h3>
              <div className="divide-y divide-[#F3EFEA]">
                {data.users.map((u) => (
                  <div key={u.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="text-[14px] font-bold text-[#141414]">{u.fullName}</p>
                      <p className="text-[12.5px] text-[#6F6A63]">{u.phone}</p>
                    </div>
                    <div className="text-right">
                      {u.qalaPlusActive && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-bold">
                          <Sparkles size={11} /> QALA Plus
                        </span>
                      )}
                      <p className="text-[13px] font-semibold text-[#141414] mt-1">
                        Бонусы: {formatTenge(u.bonusBalance)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="qala-card p-5 space-y-3">
              <h3 className="text-[17px] font-bold text-[#141414]">
                Заявки партнёров и курьеров ({data.leads.length})
              </h3>
              <div className="space-y-2.5">
                {data.leads.map((l) => (
                  <div key={l.id} className="p-3.5 rounded-[13px] bg-[#F3EFEA] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[14px] font-bold text-[#141414]">{l.name}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#141414] text-[#FFFFFF] text-[11px] font-semibold uppercase">
                        {l.lead_type === 'partner' ? 'Партнёр' : 'Курьер'}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#141414]">
                      {l.phone} • г. {l.city} • {l.extra}
                    </p>
                    {l.comment && <p className="text-[12px] text-[#6F6A63]">«{l.comment}»</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: WHATSAPP BUSINESS API / SMS OUTBOUND LOG (Section 7) */}
        {tab === 'whatsapp' && data && (
          <div className="qala-card p-5 space-y-3">
            <h3 className="text-[17px] font-bold text-[#141414]">
              Журнал автоматических уведомлений WhatsApp Business API / SMS
            </h3>
            <div className="space-y-2">
              {data.whatsappLogs.length === 0 ? (
                <p className="text-[13.5px] text-[#6F6A63]">
                  Уведомления о статусах заказов («Принят», «Курьер в пути», «У двери», «Оцените заказ») логируются здесь в реальном времени.
                </p>
              ) : (
                data.whatsappLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-[13px] bg-[#F3EFEA] flex flex-wrap items-center justify-between gap-2 text-[13px]"
                  >
                    <div>
                      <span className="font-bold text-[#141414]">{log.title_ru}</span>
                      <span className="text-[#6F6A63] ml-2">→ {log.user_phone}</span>
                      <p className="text-[12px] text-[#6F6A63] mt-0.5">{log.body_ru}</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded bg-[#16A34A]/15 text-[#16A34A] text-[11px] font-bold uppercase">
                      {log.channel} SENT
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SuperAdminPage() {
  return (
    <StaffAccessGate role="admin">
      <SuperAdminPageInner />
    </StaffAccessGate>
  );
}
