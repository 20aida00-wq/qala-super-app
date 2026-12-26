import React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
  onAction?: () => void;
}

/**
 * Unified Empty State template per Section 6 of QALA Specification:
 * 48px outline icon, strokeWidth 1.5px, #6F6A63, title, short caption, and #141414 CTA button.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  ctaLabel,
  ctaHref,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 bg-[#FFFFFF] border border-[#E5DFD7] rounded-[16px]">
      <div className="w-16 h-16 rounded-full bg-[#F3EFEA] flex items-center justify-center mb-4">
        <Icon size={48} strokeWidth={1.5} className="text-[#6F6A63] p-1.5" />
      </div>
      <h3 className="text-[18px] font-bold text-[#141414] mb-1.5">{title}</h3>
      <p className="text-[14px] text-[#6F6A63] max-w-md mb-6 leading-relaxed">{description}</p>
      {ctaLabel && ctaHref && (
        <Link href={ctaHref} onClick={onAction} className="qala-btn-primary px-6 py-3 text-[14px]">
          {ctaLabel}
        </Link>
      )}
      {ctaLabel && !ctaHref && onAction && (
        <button type="button" onClick={onAction} className="qala-btn-primary px-6 py-3 text-[14px]">
          {ctaLabel}
        </button>
      )}
    </div>
  );
}
