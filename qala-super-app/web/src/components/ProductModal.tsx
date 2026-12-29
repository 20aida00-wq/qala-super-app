'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Minus, Plus, Check } from 'lucide-react';
import { AnimatedHeart } from './AnimatedHeart';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { AnimatedNumber } from './AnimatedNumber';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Product } from '@/lib/types';

export function ProductModal({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const {
    productModal,
    closeProductModal,
    addToCart,
    fetchStoreDetailCached,
    favoriteProductIds,
    toggleFavoriteProduct,
  } = useQala();

  const [quantity, setQuantity] = useState(1);
  const [radioChoices, setRadioChoices] = useState<Record<string, string>>({});
  const [checkboxChoices, setCheckboxChoices] = useState<Record<string, string[]>>({});
  const [snapshot, setSnapshot] = useState(productModal);
  const [upsells, setUpsells] = useState<Product[]>([]);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [shakeMissing, setShakeMissing] = useState(false);
  const [hasStartedChoosing, setHasStartedChoosing] = useState(false);
  const [dishComment, setDishComment] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const canDragRef = useRef(false);

  useEffect(() => {
    if (!productModal) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setSnapshot(productModal);
      setQuantity(1);
      setDragY(0);
      setDragging(false);
      setShakeMissing(false);
      setHasStartedChoosing(false);
      setDishComment('');
      setRadioChoices({});
      setCheckboxChoices({});
    });

    fetchStoreDetailCached(productModal.store.slug)
      .then((detail) => {
        if (!active) return;
        const candidates = (detail?.products || [])
          .filter((p) => p.id !== productModal.product.id && p.inStock)
          .slice(0, 4);
        setUpsells(candidates);
      })
      .catch(() => {
        if (active) setUpsells([]);
      });

    return () => {
      active = false;
    };
  }, [productModal, fetchStoreDetailCached]);

  const activeData = productModal || snapshot;

  const { unitPrice, modsRu, modsKz } = useMemo(() => {
    if (!activeData) return { unitPrice: 0, modsRu: [], modsKz: [] };
    let extra = 0;
    const listRu: string[] = [];
    const listKz: string[] = [];

    for (const grp of activeData.product.modifiers || []) {
      if (grp.type === 'radio') {
        const chosenId = radioChoices[grp.id];
        const opt = grp.options.find((o) => o.id === chosenId);
        if (opt) {
          extra += opt.price;
          listRu.push(opt.labelRu);
          listKz.push(opt.labelKz);
        }
      } else {
        const chosenIds = checkboxChoices[grp.id] || [];
        for (const id of chosenIds) {
          const opt = grp.options.find((o) => o.id === id);
          if (opt) {
            extra += opt.price;
            listRu.push(opt.labelRu);
            listKz.push(opt.labelKz);
          }
        }
      }
    }

    return {
      unitPrice: activeData.product.price + extra,
      modsRu: listRu,
      modsKz: listKz,
    };
  }, [activeData, radioChoices, checkboxChoices]);

  const requiredGroups = useMemo(
    () => (activeData?.product.modifiers || []).filter((g) => g.required),
    [activeData]
  );

  const missingRequired = useMemo(
    () =>
      requiredGroups.filter((g) =>
        g.type === 'radio'
          ? !radioChoices[g.id]
          : (checkboxChoices[g.id]?.length || 0) === 0
      ),
    [requiredGroups, radioChoices, checkboxChoices]
  );

  const allRequiredSelected = missingRequired.length === 0;
  const activeStepGroup = missingRequired[0] || null;
  const completedRequiredCount = requiredGroups.length - missingRequired.length;

  const scrollToNextRequired = (nextRadios: Record<string, string>, nextCheckboxes: Record<string, string[]>) => {
    const nextMissing = requiredGroups.find((g) =>
      g.type === 'radio' ? !nextRadios[g.id] : (nextCheckboxes[g.id]?.length || 0) === 0
    );
    if (nextMissing) {
      setTimeout(() => {
        document
          .getElementById(`mod-group-${nextMissing.id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 110);
    }
  };

  const toggleCheckbox = (groupId: string, optionId: string) => {
    setHasStartedChoosing(true);
    setCheckboxChoices((prev) => {
      const cur = prev[groupId] || [];
      const next = cur.includes(optionId) ? cur.filter((x) => x !== optionId) : [...cur, optionId];
      return { ...prev, [groupId]: next };
    });
  };

  const handleTouchStart = (e: React.TouchEvent, fromPhoto: boolean) => {
    const touch = e.touches[0];
    const atTop = (scrollRef.current?.scrollTop ?? 0) <= 2;
    canDragRef.current = fromPhoto || atTop;
    if (canDragRef.current) {
      touchStartY.current = touch.clientY;
      touchStartX.current = touch.clientX;
    } else {
      touchStartY.current = null;
      touchStartX.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!canDragRef.current || touchStartY.current === null || touchStartX.current === null) return;
    const dy = e.touches[0].clientY - touchStartY.current;
    const dx = Math.abs(e.touches[0].clientX - touchStartX.current);
    if (dy > 6 && dy > dx) {
      setDragging(true);
      setDragY(dy);
    }
  };

  const handleTouchEnd = () => {
    if (!canDragRef.current) return;
    setDragging(false);
    if (dragY > 85) {
      setDragY(0);
      closeProductModal();
    } else {
      setDragY(0);
    }
    touchStartY.current = null;
    touchStartX.current = null;
    canDragRef.current = false;
  };

  if (!activeData) return null;
  const { product, store } = activeData;
  const canAdd = product.inStock && store.isOpen;

  return (
    <AnimatedOverlay open={Boolean(productModal)} onClose={closeProductModal} variant="modal" zIndexClass="z-[95]">
      {(visible) => (
        <div
          onTouchStart={(e) => handleTouchStart(e, false)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={
            visible && dragY > 0
              ? {
                  transform: `translateY(${dragY}px)`,
                  transition: dragging ? 'none' : undefined,
                }
              : undefined
          }
          className={`bg-[#FAF8F5] w-full md:max-w-[540px] rounded-t-[28px] md:rounded-[22px] border border-[#ECE6DE] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col will-change-transform transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-full md:translate-y-6 md:scale-[0.94] opacity-0'
          }`}
        >
          {/* Top Photo (swipe-down handle) */}
          <div
            onTouchStart={(e) => {
              e.stopPropagation();
              handleTouchStart(e, true);
            }}
            className="relative h-[220px] sm:h-[250px] bg-[#EFEAE3] shrink-0"
          >
            <span
              aria-hidden="true"
              className="md:hidden absolute top-2.5 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-[#FFFFFF]/85 shadow-sm z-10 pointer-events-none"
            />
            <img
              src={product.image}
              alt={pickText(lang, product.nameRu, product.nameKz)}
              className={`w-full h-full object-cover ${!product.inStock ? 'grayscale opacity-65' : ''}`}
            />
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                toggleFavoriteProduct(product.id);
              }}
              className="absolute top-3.5 right-14 w-9 h-9 rounded-full bg-[#FAF8F5]/92 backdrop-blur-sm border border-[#ECE6DE]/80 shadow-md flex items-center justify-center text-[#141414] hover:bg-[#FFFFFF] cursor-pointer z-10"
              aria-label={t.favorites}
            >
              <AnimatedHeart
                active={favoriteProductIds.includes(product.id)}
                size={18}
                strokeWidth={1.9}
              />
            </button>
            <button
              type="button"
              onClick={closeProductModal}
              className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#FAF8F5]/92 backdrop-blur-sm border border-[#ECE6DE]/80 shadow-md flex items-center justify-center text-[#141414] hover:bg-[#FFFFFF] cursor-pointer transition-transform active:scale-90"
              aria-label="Close"
            >
              <X size={19} strokeWidth={2} />
            </button>
            {product.oldPrice && (
              <span className="absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-[#141414] text-[#FFFFFF] text-[12px] font-bold">
                -{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
              </span>
            )}
          </div>

          {/* Scrollable Details, Modifiers & Upsell ("С этим берут") */}
          <div ref={scrollRef} className="p-5 overflow-y-auto space-y-5 flex-1">
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[20px] font-bold text-[#141414] leading-snug">
                  {pickText(lang, product.nameRu, product.nameKz)}
                </h2>
                <span className="text-[13px] font-medium text-[#6F6A63] shrink-0">
                  {pickText(lang, product.weightRu, product.weightKz)}
                </span>
              </div>
              <p className="text-[14px] text-[#6F6A63] mt-2 leading-relaxed">
                {pickText(lang, product.compositionRu, product.compositionKz)}
              </p>
            </div>

            {/* Modifier Groups */}
            {product.modifiers?.map((grp) => {
              const isMissing = missingRequired.some((m) => m.id === grp.id);
              return (
                <div
                  key={grp.id}
                  id={`mod-group-${grp.id}`}
                  className={`pt-3 border-t transition-colors ${
                    shakeMissing && isMissing
                      ? 'border-[#DC2626] qala-shake'
                      : 'border-[#ECE6DE]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="text-[15px] font-semibold text-[#141414]">
                      {pickText(lang, grp.titleRu, grp.titleKz)}
                    </h3>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition-colors ${
                        shakeMissing && isMissing
                          ? 'bg-[#DC2626]/15 text-[#DC2626]'
                          : grp.required
                          ? 'bg-[#141414]/10 text-[#141414]'
                          : 'bg-[#F3EFEA] text-[#6F6A63]'
                      }`}
                    >
                      {grp.required ? t.requiredChoice : t.optionalAddons}
                    </span>
                  </div>

                  <div
                    className={`grid gap-2.5 ${
                      grp.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                    }`}
                  >
                    {grp.options.map((opt) => {
                      const isSelected =
                        grp.type === 'radio'
                          ? radioChoices[grp.id] === opt.id
                          : (checkboxChoices[grp.id] || []).includes(opt.id);

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setHasStartedChoosing(true);
                            if (grp.type === 'radio') {
                              const nextRadios = { ...radioChoices, [grp.id]: opt.id };
                              setRadioChoices(nextRadios);
                              scrollToNextRequired(nextRadios, checkboxChoices);
                            } else {
                              toggleCheckbox(grp.id, opt.id);
                            }
                          }}
                          className={`relative flex flex-col items-center justify-center text-center px-3 py-3 rounded-[16px] border cursor-pointer qala-press ${
                            isSelected
                              ? 'border-[#EAB308] bg-[#FEF9C3]/75 ring-1 ring-[#EAB308]/35'
                              : shakeMissing && isMissing
                              ? 'border-[#DC2626]/55 bg-[#FFFFFF]'
                              : 'border-[#ECE6DE] bg-[#FFFFFF] hover:border-[#D5CEC4]'
                          }`}
                        >
                          <span
                            className={`text-[13.5px] leading-snug ${
                              isSelected ? 'font-semibold text-[#141414]' : 'font-medium text-[#141414]'
                            }`}
                          >
                            {pickText(lang, opt.labelRu, opt.labelKz)}
                          </span>
                          {opt.price > 0 ? (
                            <span
                              className={`mt-1 text-[12px] font-semibold qala-nums ${
                                isSelected ? 'text-[#A16207]' : 'text-[#6F6A63]'
                              }`}
                            >
                              +{formatTenge(opt.price)}
                            </span>
                          ) : (
                            <span className="mt-1 text-[11.5px] text-[#9C968E] qala-nums">
                              {lang === 'kz' ? 'Тегін' : 'Базовая'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Dish Comment ("Без лука", "Поострее", "Меньше льда") */}
            <div className="pt-3 border-t border-[#ECE6DE] space-y-2">
              <label
                htmlFor="product-dish-comment"
                className="block text-[14px] font-semibold text-[#141414]"
              >
                {lang === 'kz' ? 'Тағамға пікір' : 'Комментарий к блюду'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(lang === 'kz'
                  ? ['Пиязсыз', 'Ащырақ', 'Мұзсыз', 'Соуссыз']
                  : ['Без лука', 'Поострее', 'Меньше льда', 'Без соуса']
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      setDishComment((prev) =>
                        prev.includes(preset)
                          ? prev
                          : prev.trim()
                          ? `${prev.trim()}, ${preset}`
                          : preset
                      )
                    }
                    className="px-2.5 py-1 rounded-full bg-[#F3EFEA] hover:bg-[#E5DFD7] text-[12px] font-medium text-[#141414] cursor-pointer transition-colors"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <input
                id="product-dish-comment"
                type="text"
                value={dishComment}
                onChange={(e) => setDishComment(e.target.value)}
                placeholder={
                  lang === 'kz'
                    ? 'Мысалы: пияз қоспаңыз...'
                    : 'Например: без лука, нарезать на 8 кусков...'
                }
                className="qala-input text-[16px] md:text-[14px]"
              />
            </div>

            {/* Upsell Block ("С этим берут") per TZ Section 6 */}
            {upsells.length > 0 && (
              <div className="pt-3 border-t border-[#ECE6DE] space-y-2.5">
                <h3 className="text-[15px] font-bold text-[#141414]">
                  {lang === 'kz' ? 'Бұнымен бірге алады' : 'С этим берут'}
                </h3>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {upsells.map((item) => (
                    <div
                      key={item.id}
                      className="w-[152px] shrink-0 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] p-2 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1.5">
                        <img
                          src={item.image}
                          alt={pickText(lang, item.nameRu, item.nameKz)}
                          className="w-full h-[84px] rounded-[12px] object-cover"
                        />
                        <p className="text-[13px] font-semibold text-[#141414] line-clamp-2 leading-tight">
                          {pickText(lang, item.nameRu, item.nameKz)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-1.5 pt-1">
                        <span className="text-[13px] font-bold text-[#141414]">
                          {formatTenge(item.price)}
                        </span>
                        <button
                          type="button"
                          disabled={!store.isOpen}
                          onClick={() => addToCart(store, item, 1, item.price, [], [])}
                          className="w-7 h-7 rounded-[8px] bg-[#F3EFEA] hover:bg-[#141414] text-[#141414] hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer qala-press"
                          aria-label={`Add ${item.nameRu}`}
                        >
                          <Plus size={14} strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Step-by-Step Bottom Sheet Bar (slides up as soon as user starts choosing or taps Add with missing required options) */}
          {canAdd && requiredGroups.length > 0 && activeStepGroup && (hasStartedChoosing || shakeMissing) && (
            <div className="px-4 py-2.5 bg-[#F3EFEA] border-t border-[#ECE6DE] space-y-2 shrink-0 qala-animate-in">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-[#141414] truncate">
                  {lang === 'kz'
                    ? `Қадам ${completedRequiredCount + 1}/${requiredGroups.length}: ${pickText(lang, activeStepGroup.titleRu, activeStepGroup.titleKz)}`
                    : `Шаг ${completedRequiredCount + 1} из ${requiredGroups.length}: ${pickText(lang, activeStepGroup.titleRu, activeStepGroup.titleKz)}`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {requiredGroups.map((g, i) => (
                    <span
                      key={g.id}
                      className={`h-1.5 rounded-full transition-[width,background-color] duration-[300ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
                        i < completedRequiredCount
                          ? 'w-4 bg-[#EAB308]'
                          : i === completedRequiredCount
                          ? 'w-5 bg-[#141414]'
                          : 'w-2 bg-[#CFC7BC]'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {activeStepGroup.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setHasStartedChoosing(true);
                      if (activeStepGroup.type === 'radio') {
                        const nextRadios = { ...radioChoices, [activeStepGroup.id]: opt.id };
                        setRadioChoices(nextRadios);
                        scrollToNextRequired(nextRadios, checkboxChoices);
                      } else {
                        toggleCheckbox(activeStepGroup.id, opt.id);
                      }
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] hover:border-[#141414]/30 text-[12px] font-semibold text-[#141414] whitespace-nowrap shrink-0 cursor-pointer qala-press"
                  >
                    {pickText(lang, opt.labelRu, opt.labelKz)}
                    {opt.price > 0 ? ` +${formatTenge(opt.price)}` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Stepper (- 1 +) + Yellow CTA */}
          <div className="p-4 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-4 border-t border-[#ECE6DE] bg-[#FFFFFF] flex items-center gap-3 shrink-0">
            {canAdd && (
              <div className="inline-flex items-center h-12 rounded-full bg-[#FFFFFF] border border-[#ECE6DE] px-1.5 shrink-0 shadow-[0_2px_8px_rgba(20,20,20,0.03)]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 rounded-full hover:bg-[#FAF8F5] flex items-center justify-center text-[#141414] cursor-pointer transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus size={16} strokeWidth={1.75} />
                </button>
                <AnimatedNumber value={quantity} className="w-8 text-center text-[15px] font-bold text-[#141414]" />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-9 h-9 rounded-full hover:bg-[#FAF8F5] flex items-center justify-center text-[#141414] cursor-pointer transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus size={16} strokeWidth={1.75} />
                </button>
              </div>
            )}

            <button
              type="button"
              id="modal-add-to-cart-btn"
              disabled={!canAdd}
              onClick={() => {
                if (!allRequiredSelected && missingRequired[0]) {
                  setHasStartedChoosing(true);
                  setShakeMissing(true);
                  setTimeout(() => setShakeMissing(false), 500);
                  document
                    .getElementById(`mod-group-${missingRequired[0].id}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  return;
                }
                addToCart(store, product, quantity, unitPrice, modsRu, modsKz, dishComment);
                closeProductModal();
              }}
              className={`qala-press flex-1 h-12 px-5 text-[15px] rounded-full font-semibold cursor-pointer qala-nums inline-flex items-center justify-center gap-2 ${
                shakeMissing ? 'qala-shake' : ''
              } ${
                !canAdd
                  ? 'bg-[#E5DFD7] text-[#9C968E] cursor-not-allowed'
                  : !allRequiredSelected
                  ? 'bg-[#EAB308]/85 text-[#FFFFFF]'
                  : 'bg-[#EAB308] hover:bg-[#CA8A04] text-[#FFFFFF] shadow-[0_8px_20px_-8px_rgba(234,179,8,0.45)]'
              }`}
            >
              {!product.inStock ? (
                t.outOfStock
              ) : !store.isOpen ? (
                `${t.closedBadge}`
              ) : !allRequiredSelected ? (
                lang === 'kz' ? (
                  `Міндетті таңдау (${missingRequired.length})`
                ) : (
                  `Выберите опции (${missingRequired.length})`
                )
              ) : (
                <>
                  <span>
                    {t.addToCart} • <AnimatedNumber value={unitPrice * quantity} format={formatTenge} />
                  </span>
                  <Check size={16} strokeWidth={2.5} className="shrink-0 opacity-90" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
