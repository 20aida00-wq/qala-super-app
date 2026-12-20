import React, { useId } from 'react';

interface QalaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  inverted?: boolean;
  subtitle?: string;
}

export function QalaLogo({ size = 'md', showWordmark = true, inverted = false, subtitle }: QalaLogoProps) {
  const maskId = useId();
  const iconDim = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const wordmarkHeightClass =
    size === 'sm' ? 'h-[14px]' : size === 'lg' ? 'h-[20px]' : 'h-[16px]';
  const fill = inverted ? '#FFFFFF' : '#141414';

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
        <defs>
          <mask id={maskId}>
            <rect width="36" height="36" fill="white" />
            <path d="M18 19 L33 34" stroke="black" strokeWidth="7.8" strokeLinecap="butt" />
          </mask>
        </defs>
        <circle
          cx="16.2"
          cy="16.8"
          r="11.2"
          stroke={fill}
          strokeWidth="4.6"
          mask={`url(#${maskId})`}
        />
        <polygon points="18.2,21.4 21.4,18.2 33.4,30.6 27.6,30.6" fill={fill} />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <img
            src="/icons/qala-wordmark.png"
            alt="QALA"
            className={`${wordmarkHeightClass} w-auto object-contain object-left ${
              inverted ? 'brightness-0 invert' : ''
            }`}
          />
          {subtitle && (
            <span className="text-[11px] font-medium text-[#6F6A63] mt-1 tracking-normal">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
