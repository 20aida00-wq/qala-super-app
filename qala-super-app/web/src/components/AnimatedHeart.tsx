'use client';

import React from 'react';
import { Heart } from 'lucide-react';

interface AnimatedHeartProps {
  active: boolean;
  size?: number;
  strokeWidth?: number;
  idleClassName?: string;
}

export function AnimatedHeart({
  active,
  size = 18,
  strokeWidth = 1.8,
  idleClassName = 'text-[#141414]',
}: AnimatedHeartProps) {
  return (
    <span
      className="relative inline-flex items-center justify-center shrink-0 pointer-events-none"
      style={{ width: size, height: size }}
    >
      <Heart
        size={size}
        strokeWidth={strokeWidth}
        className={`transition-colors duration-200 ${active ? 'text-[#EF4444]' : idleClassName}`}
      />
      {active && (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[#EF4444]/30 qala-heart-ring pointer-events-none"
          />
          <Heart
            size={size}
            strokeWidth={strokeWidth}
            className="absolute inset-0 fill-[#EF4444] text-[#EF4444] qala-heart-fill pointer-events-none"
          />
        </>
      )}
    </span>
  );
}
