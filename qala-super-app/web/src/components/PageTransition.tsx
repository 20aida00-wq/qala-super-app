'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const skipEnterAnim = pathname?.includes('/checkout') ?? false;
  return (
    <div key={pathname} className={skipEnterAnim ? undefined : 'qala-page-enter'}>
      {children}
    </div>
  );
}
