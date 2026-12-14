import React from 'react';

interface QalaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  inverted?: boolean;
  subtitle?: string;
}

/**
 * QALA Brand Emblem matching the reference mockup:
 * Bold geometric circular ring with crisp square terminal dot on bottom-right + QALA wordmark.
 */
export function QalaLogo({ size = 'md', showWordmark = true, inverted = false, subtitle }: QalaLogoProps) {
  const iconDim = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const textClass =
    size === 'sm' ? 'text-[17px]' : size === 'lg' ? 'text-[24px]' : 'text-[20px]';
  const fill = inverted ? '#FFFFFF' : '#111111';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="16.5" cy="17.5" r="11.5" stroke={fill} strokeWidth="5.2" />
        <rect x="26.5" y="25.5" width="5.5" height="5.5" rx="1.1" fill={fill} />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-extrabold tracking-[-0.03em] ${textClass}`}
            style={{ color: fill }}
          >
            QALA
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-[#6B7280] mt-0.5 tracking-normal">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
