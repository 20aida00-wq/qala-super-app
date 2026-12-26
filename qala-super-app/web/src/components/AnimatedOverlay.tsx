'use client';

import React, { useEffect, useState } from 'react';

interface AnimatedOverlayProps {
  open: boolean;
  onClose?: () => void;
  variant?: 'modal' | 'drawer-right' | 'sheet' | 'cart-sheet';
  zIndexClass?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  children: (visible: boolean) => React.ReactNode;
}

let activeOverlayCount = 0;

/**
 * Zero-dependency mount/unmount animator with spring easing (cubic-bezier(0.22, 1, 0.36, 1)).
 * Keeps DOM mounted during exit animation so closing modals, sheets, and drawers never snap abruptly.
 */
export function AnimatedOverlay({
  open,
  onClose,
  variant = 'modal',
  zIndexClass = 'z-50',
  ariaLabel,
  ariaLabelledBy,
  children,
}: AnimatedOverlayProps) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      let innerRaf = 0;
      queueMicrotask(() => setRendered(true));
      const raf1 = requestAnimationFrame(() => {
        innerRaf = requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (innerRaf) cancelAnimationFrame(innerRaf);
      };
    } else {
      queueMicrotask(() => setVisible(false));
      const timer = setTimeout(() => setRendered(false), 390);
      return () => clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    activeOverlayCount += 1;
    document.body.style.overflow = 'hidden';
    return () => {
      activeOverlayCount = Math.max(0, activeOverlayCount - 1);
      if (activeOverlayCount === 0) {
        document.body.style.overflow = '';
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!rendered) return null;

  const containerAlign =
    variant === 'drawer-right'
      ? 'flex justify-end'
      : variant === 'cart-sheet'
      ? 'flex items-end justify-center md:items-stretch md:justify-end'
      : variant === 'sheet'
      ? 'flex items-end justify-center'
      : 'flex items-end md:items-center justify-center p-0 md:p-4';

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} ${containerAlign} transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible && open
          ? 'bg-[#111111]/50 backdrop-blur-[3px]'
          : 'bg-[#111111]/0 backdrop-blur-none pointer-events-none'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) {
          onClose();
        }
      }}
    >
      {children(visible)}
    </div>
  );
}
