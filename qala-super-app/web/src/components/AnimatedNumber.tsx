'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  format?: (n: number) => string;
  className?: string;
  durationMs?: number;
}

/**
 * Smoothly rolls numeric values up/down via requestAnimationFrame and triggers a subtle pop
 * whenever the target value changes so users clearly see quantities and totals changing.
 */
export function AnimatedNumber({
  value,
  format,
  className = '',
  durationMs = 240,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(value);
  const [bumping, setBumping] = useState(false);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = fromRef.current;
    if (startVal === value) return;

    const bumpTimer = setTimeout(() => setBumping(true), 0);
    const clearBumpTimer = setTimeout(() => setBumping(false), 260);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (value - startVal) * eased);
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        fromRef.current = value;
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      clearTimeout(bumpTimer);
      clearTimeout(clearBumpTimer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, durationMs]);

  return (
    <span
      className={`inline-block qala-nums transition-transform duration-200 ${
        bumping ? 'scale-115' : 'scale-100'
      } ${className}`}
    >
      {format ? format(display) : display}
    </span>
  );
}
