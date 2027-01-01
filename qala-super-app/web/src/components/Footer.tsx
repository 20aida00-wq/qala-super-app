'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { QalaLogo } from './QalaLogo';
import { getDict } from '@/lib/i18n';
import { LEGAL_OPERATOR } from '@/lib/legal';
import type { Lang } from '@/lib/types';

export function Footer({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const pathname = usePathname();

  if (
    pathname?.includes('/orders') ||
    pathname?.includes('/checkout') ||
    pathname?.includes('/become-partner') ||
    pathname?.includes('/become-courier')
  ) {
    return null;
  }

  return (
    <footer className="bg-[#FAF8F5] border-t border-[#ECE6DE] mt-8 pb-[calc(86px+env(safe-area-inset-bottom))] md:pb-8">
      {/* Mobile: Minimal native-like 2-line legal & partner strip */}
      <div className="md:hidden qala-container py-5 text-center space-y-2">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-[#6F6A63]">
          <Link href="/offer" className="hover:text-[#141414] transition-colors">
            {t.publicOffer}
          </Link>
          <span>•</span>
          <Link href="/privacy" className="hover:text-[#141414] transition-colors">
            {t.privacyPolicy}
          </Link>
          <span>•</span>
          <Link href={`/${lang}/become-partner`} className="hover:text-[#141414] transition-colors">
            {t.becomePartner}
          </Link>
        </div>
        <p className="text-[11px] text-[#9C968E]">
          {lang === 'kz'
            ? `© 2027 ${LEGAL_OPERATOR.brandName} • ${LEGAL_OPERATOR.cityKz}`
            : `© 2027 ${LEGAL_OPERATOR.brandName} • ${LEGAL_OPERATOR.cityRu}`}
        </p>
      </div>

      {/* Desktop: Clean compact 3-column footer without internal/technical links */}
      <div className="hidden md:block qala-container py-10">
        <div className="grid grid-cols-3 gap-10">
          {/* Column 1: Brand */}
          <div className="space-y-3">
            <QalaLogo size="md" subtitle={lang === 'kz' ? 'Абай қ. • Super App' : 'г. Абай • Super App'} />
            <p className="text-[13px] text-[#6F6A63] leading-relaxed max-w-xs">{t.footerDesc}</p>
            <a
              href={`mailto:${LEGAL_OPERATOR.supportEmail}`}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#141414] hover:underline"
            >
              <span>{LEGAL_OPERATOR.supportEmail}</span>
            </a>
          </div>

          {/* Column 2: Clients & Partners */}
          <div>
            <h3 className="text-[14px] font-bold text-[#141414] mb-3">{t.footerClients}</h3>
            <ul className="space-y-2 text-[13px] text-[#6F6A63]">
              <li>
                <Link href={`/${lang}/categories`} className="hover:text-[#141414] transition-colors">
                  {t.aboutService}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/become-partner`} className="hover:text-[#141414] transition-colors">
                  {t.becomePartner}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/become-courier`} className="hover:text-[#141414] transition-colors">
                  {t.becomeCourier}
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Legal */}
          <div>
            <h3 className="text-[14px] font-bold text-[#141414] mb-3">{t.footerLegal}</h3>
            <ul className="space-y-2 text-[13px] text-[#6F6A63]">
              <li>
                <Link href="/offer" className="hover:text-[#141414] transition-colors">
                  {t.publicOffer}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#141414] transition-colors">
                  {t.privacyPolicy}
                </Link>
              </li>
              <li>
                <Link href="/partner-offer" className="hover:text-[#141414] transition-colors">
                  {lang === 'kz' ? 'Серіктестерге арналған оферта' : 'Оферта для партнёров'}
                </Link>
              </li>
              <li className="pt-1 text-[12px] leading-relaxed">
                {lang === 'kz' ? LEGAL_OPERATOR.operatorNameKz : LEGAL_OPERATOR.operatorNameRu}
                <br />
                {lang === 'kz' ? LEGAL_OPERATOR.cityKz : LEGAL_OPERATOR.cityRu}
              </li>
              <li className="inline-flex items-center gap-1.5 text-[12px] text-[#141414] font-medium pt-0.5">
                <ShieldCheck size={14} strokeWidth={1.6} />
                <span>Kaspi Pay • Kaspi QR • Visa / MC</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 pt-5 border-t border-[#ECE6DE] flex items-center justify-between text-[12px] text-[#6F6A63]">
          <span>
            {lang === 'kz'
              ? '© 2027 QALA Super App. Барлық құқықтар қорғалған.'
              : '© 2027 QALA Super App. Все права защищены.'}
          </span>
          <span>{lang === 'kz' ? 'Нұсқа 1.0 • Web & PWA' : 'Версия 1.0 • Web & PWA'}</span>
        </div>
      </div>
    </footer>
  );
}
