'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, Minus, Plus, Check } from 'lucide-react';
import { useQala } from '@/context/QalaContext';
import { AnimatedOverlay } from './AnimatedOverlay';
import { formatTenge, pickText } from '@/lib/format';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

export function ProductModal({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const { productModal, closeProductModal, addToCart } = useQala();

  const [quantity, setQuantity] = useState(1);
  const [radioChoices, setRadioChoices] = useState<Record<string, string>>({});
  const [checkboxChoices, setCheckboxChoices] = useState<Record<string, string[]>>({});
  const [snapshot, setSnapshot] = useState(productModal);

  useEffect(() => {
    if (productModal) setSnapshot(productModal);
  }, [productModal]);

  useEffect(() => {
    if (!productModal) return;
    setQuantity(1);
    const initialRadios: Record<string, string> = {};
    for (const grp of productModal.product.modifiers || []) {
      if (grp.type === 'radio' && grp.options.length > 0) {
        initialRadios[grp.id] = grp.options[0].id;
      }
    }
    setRadioChoices(initialRadios);
    setCheckboxChoices({});
  }, [productModal]);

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

  if (!activeData) return null;
  const { product, store } = activeData;
  const canAdd = product.inStock && store.isOpen;

  return (
    <AnimatedOverlay open={Boolean(productModal)} onClose={closeProductModal} variant="modal" zIndexClass="z-[60]">
      {(visible) => (
        <div
          className={`bg-[#FFFFFF] w-full md:max-w-[540px] rounded-t-[20px] md:rounded-[16px] border border-[#E5E7EB] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            visible
              ? 'translate-y-0 md:scale-100 opacity-100'
              : 'translate-y-12 md:translate-y-3 md:scale-[0.95] opacity-0'
          }`}
        >
        {/* Top Photo */}
        <div className="relative h-[230px] sm:h-[260px] bg-[#F3F4F6] shrink-0">
          <img
            src={product.image}
            alt={pickText(lang, product.nameRu, product.nameKz)}
            className={`w-full h-full object-cover ${!product.inStock ? 'grayscale opacity-65' : ''}`}
          />
          <button
            type="button"
            onClick={closeProductModal}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#FFFFFF]/90 hover:bg-[#FFFFFF] text-[#111111] flex items-center justify-center shadow cursor-pointer transition-transform active:scale-90"
            aria-label="Close"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
          {product.oldPrice && (
            <span className="absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-[#111111] text-[#FFFFFF] text-[12px] font-bold">
              -{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
            </span>
          )}
        </div>

        {/* Scrollable Details & Modifiers */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[20px] font-bold text-[#111111] leading-snug">
                {pickText(lang, product.nameRu, product.nameKz)}
              </h2>
              <span className="text-[13px] font-medium text-[#6B7280] shrink-0">
                {pickText(lang, product.weightRu, product.weightKz)}
              </span>
            </div>
            <p className="text-[14px] text-[#6B7280] mt-2 leading-relaxed">
              {pickText(lang, product.compositionRu, product.compositionKz)}
            </p>
          </div>

          {/* Modifier Groups (Radio required & Checkbox add-ons per Section 5.4) */}
          {product.modifiers?.map((grp) => (
            <div key={grp.id} className="pt-3 border-t border-[#E5E7EB]">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[15px] font-semibold text-[#111111]">
                  {pickText(lang, grp.titleRu, grp.titleKz)}
                </h3>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F3F4F6] text-[#6B7280]">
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
                          ? 'border-[#111111] bg-[#F3F4F6]/60'
                          : 'border-[#E5E7EB] hover:border-[#111111]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-5 h-5 flex items-center justify-center border ${
                            grp.type === 'radio' ? 'rounded-full' : 'rounded-[6px]'
                          } ${
                            isSelected
                              ? 'bg-[#111111] border-[#111111] text-[#FFFFFF]'
                              : 'border-[#9CA3AF] bg-[#FFFFFF]'
                          }`}
                        >
                          {isSelected && <Check size={12} strokeWidth={2.5} />}
                        </span>
                        <span className="text-[14px] font-medium text-[#111111]">
                          {pickText(lang, opt.labelRu, opt.labelKz)}
                        </span>
                      </div>
                      <span className="text-[13px] font-semibold text-[#111111]">
                        {opt.price > 0 ? `+${formatTenge(opt.price)}` : '0 ₸'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Stepper (- 1 +) + Black CTA "Добавить • [цена] ₸" */}
        <div className="p-4 pb-[max(16px,env(safe-area-inset-bottom))] border-t border-[#E5E7EB] bg-[#FFFFFF] flex items-center gap-3">
          {canAdd && (
            <div className="inline-flex items-center h-12 rounded-[13px] bg-[#F3F4F6] px-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-9 h-9 rounded-[10px] hover:bg-[#FFFFFF] flex items-center justify-center text-[#111111] cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus size={16} strokeWidth={1.75} />
              </button>
              <span className="w-8 text-center text-[15px] font-bold text-[#111111]">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-9 h-9 rounded-[10px] hover:bg-[#FFFFFF] flex items-center justify-center text-[#111111] cursor-pointer"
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
