import React from 'react';

interface CourierBoxIconProps {
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Custom QALA courier thermal delivery box icon (backpack/box silhouette).
 */
export function CourierBoxIcon({
  size = 21,
  strokeWidth = 1.75,
  className = '',
}: CourierBoxIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Top carry handle */}
      <path d="M9 5V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1" />
      {/* Thermal box body */}
      <rect x="4" y="5" width="16" height="16" rx="3.5" />
      {/* Top lid zipper line */}
      <path d="M4 10.5h16" />
      {/* Center clasp / QALA thermal flap */}
      <path d="M10 10.5v2a2 2 0 0 0 4 0v-2" />
      {/* Subtle bottom base seam */}
      <path d="M7.5 17.5h9" />
    </svg>
  );
}
