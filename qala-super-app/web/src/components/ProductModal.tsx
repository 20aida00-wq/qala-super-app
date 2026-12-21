'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Minus, Plus, Check } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang, Product } from '@/lib/types';

export function ProductModal({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const { productModal, closeProductModal, addToCart, fetchStoreDetailCached } = useQala();

  const [quantity, setQuantity] = useState(1);
  const [radioChoices, setRadioChoices] = useState<Record<string, string>>({});
  const [checkboxChoices, setCheckboxChoices] = useState<Record<string, string[]>>({});
  const [snapshot, setSnapshot] = useState(productModal);
  const [upsells, setUpsells] = useState<Product[]>([]);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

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
      const initialRadios: Record<string, string> = {};
      for (const grp of productModal.product.modifiers || []) {
        if (grp.type === 'radio' && grp.options.length > 0) {
          initialRadios[grp.id] = grp.options[0].id;
        }
      }
      setRadioChoices(initialRadios);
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

  const toggleCheckbox = (groupId: string, optionId: string) => {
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
    <AnimatedOverlay open={Boolean(productModal)} onClose={closeProductModal} variant="modal" zIndexClass="z-[90]">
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
          className={`bg-[#FAF8F5] w-full md:max-w-[540px] rounded-t-[24px] md:rounded-[18px] border border-[#E5DFD7] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
            className="relative h-[220px] sm:h-[250px] bg-[#F3EFEA] shrink-0"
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
              onClick={closeProductModal}
              className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#FAF8F5]/92 backdrop-blur-sm border border-[#E5DFD7]/80 shadow-md flex items-center justify-center text-[#141414] hover:bg-[#FFFFFF] cursor-pointer transition-transform active:scale-90"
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
            {product.modifiers?.map((grp) => (
              <div key={grp.id} className="pt-3 border-t border-[#E5DFD7]">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-[15px] font-semibold text-[#141414]">
                    {pickText(lang, grp.titleRu, grp.titleKz)}
                  </h3>
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F3EFEA] text-[#6F6A63]">
                    {grp.required ? t.requiredChoice : t.optionalAddons}
                  </span>
                </div>

                <div className="space-y-2">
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
                          if (grp.type === 'radio') {
                            setRadioChoices((prev) => ({ ...prev, [grp.id]: opt.id }));
                          } else {
                            toggleCheckbox(grp.id, opt.id);
                          }
                        }}
                        className={`w-full flex items-center justify-between p-3 rounded-[12px] border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#141414] bg-[#F3EFEA]'
                            : 'border-[#E5DFD7] bg-[#FFFFFF] hover:border-[#141414]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-5 h-5 flex items-center justify-center border ${
                              grp.type === 'radio' ? 'rounded-full' : 'rounded-[6px]'
                            } ${
                              isSelected
                                ? 'bg-[#141414] border-[#141414] text-[#FFFFFF]'
                                : 'border-[#9C968E] bg-[#FFFFFF]'
                            }`}
                          >
                            {isSelected && <Check size={12} strokeWidth={2.5} />}
                          </span>
                          <span className="text-[14px] font-medium text-[#141414]">
                            {pickText(lang, opt.labelRu, opt.labelKz)}
                          </span>
                        </div>
                        <span className="text-[13px] font-semibold text-[#141414]">
                          {opt.price > 0 ? `+${formatTenge(opt.price)}` : '0 ₸'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Upsell Block ("С этим берут") per TZ Section 6 */}
            {upsells.length > 0 && (
              <div className="pt-3 border-t border-[#E5DFD7] space-y-2.5">
                <h3 className="text-[14.5px] font-bold text-[#141414]">
                  {lang === 'kz' ? 'Бұнымен бірге алады' : 'С этим берут'}
                </h3>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {upsells.map((item) => (
                    <div
                      key={item.id}
                      className="w-[152px] shrink-0 rounded-[14px] bg-[#FFFFFF] border border-[#E5DFD7] p-2 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1.5">
                        <img
                          src={item.image}
                          alt={pickText(lang, item.nameRu, item.nameKz)}
                          className="w-full h-[84px] rounded-[10px] object-cover"
                        />
                        <p className="text-[12.5px] font-semibold text-[#141414] line-clamp-2 leading-tight">
                          {pickText(lang, item.nameRu, item.nameKz)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-1.5 pt-1">
                        <span className="text-[12.5px] font-bold text-[#141414]">
                          {formatTenge(item.price)}
                        </span>
                        <button
                          type="button"
                          disabled={!store.isOpen}
                          onClick={() => addToCart(store, item, 1, item.price, [], [])}
                          className="w-7 h-7 rounded-[9px] bg-[#F3EFEA] hover:bg-[#141414] text-[#141414] hover:text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer qala-press"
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

          {/* Bottom Stepper (- 1 +) + Black CTA */}
          <div className="p-4 pb-[max(16px,env(safe-area-inset-bottom))] md:pb-4 border-t border-[#E5DFD7] bg-[#FAF8F5] flex items-center gap-3 shrink-0">
            {canAdd && (
              <div className="inline-flex items-center h-12 rounded-[13px] bg-[#F3EFEA] border border-[#E5DFD7] px-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-9 h-9 rounded-[10px] hover:bg-[#FFFFFF] flex items-center justify-center text-[#141414] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus size={16} strokeWidth={1.75} />
                </button>
                <span className="w-8 text-center text-[15px] font-bold text-[#141414]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="w-9 h-9 rounded-[10px] hover:bg-[#FFFFFF] flex items-center justify-center text-[#141414] cursor-pointer"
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
                addToCart(store, product, quantity, unitPrice, modsRu, modsKz);
                closeProductModal();
              }}
              className="qala-btn-primary qala-press flex-1 h-12 px-5 text-[15px]"
            >
              {!product.inStock
                ? t.outOfStock
                : !store.isOpen
                ? `${t.closedBadge}`
                : `${t.addToCart} • ${formatTenge(unitPrice * quantity)}`}
            </button>
          </div>
        </div>
      )}
    </AnimatedOverlay>
  );
}
