'use client';

import React from 'react';
import Link from 'next/link';
import { MessageCircle, ShieldCheck, Smartphone, ArrowUpRight } from 'lucide-react';
import { QalaLogo } from './QalaLogo';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

export function Footer({ lang }: { lang: Lang }) {
  const t = getDict(lang);

  return (
    <footer className="bg-[#FFFFFF] border-t border-[#E5E7EB] mt-14 pb-24 md:pb-10">
      <div className="qala-container py-10 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Column 1: Brand & PWA */}
          <div className="space-y-4">
            <QalaLogo size="md" subtitle={lang === 'kz' ? 'Абай қ. • Super App' : 'г. Абай • Super App'} />
            <p className="text-[13px] text-[#6B7280] leading-relaxed">{t.footerDesc}</p>
            <div className="inline-flex items-center gap-2 px-3 py-2 rounded-[12px] bg-[#F3F4F6] text-[12px] font-medium text-[#111111]">
              <Smartphone size={15} strokeWidth={1.5} />
              <span>PWA • iOS & Android Ready</span>
            </div>
          </div>

          {/* Column 2: Clients */}
          <div>
            <h3 className="text-[14px] font-bold text-[#111111] mb-3.5">{t.footerClients}</h3>
            <ul className="space-y-2.5 text-[13px] text-[#6B7280]">
              <li>
                <Link href={`/${lang}/categories`} className="hover:text-[#111111] transition-colors">
                  {t.aboutService}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/profile`} className="hover:text-[#111111] transition-colors font-medium text-[#111111]">
                  {t.qalaPlusTitle} (Кешбэк 5%)
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/profile`} className="hover:text-[#111111] transition-colors">
                  {t.faq}
                </Link>
              </li>
              <li>
                <a
                  href="https://wa.me/77015550142"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#111111] transition-colors"
                >
                  <MessageCircle size={14} strokeWidth={1.5} />
                  <span>{t.support247} (WhatsApp / Telegram)</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Partners & Ecosystem */}
          <div>
            <h3 className="text-[14px] font-bold text-[#111111] mb-3.5">{t.footerPartners}</h3>
            <ul className="space-y-2.5 text-[13px] text-[#6B7280]">
              <li>
                <Link href={`/${lang}/become-partner`} className="hover:text-[#111111] transition-colors">
                  {t.becomePartner}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/become-courier`} className="hover:text-[#111111] transition-colors">
                  {t.becomeCourier}
                </Link>
              </li>
              <li className="pt-1 border-t border-[#E5E7EB]">
                <Link href="/partner" className="inline-flex items-center gap-1 text-[#111111] font-medium hover:underline">
                  {t.partnerCabinet}
                  <ArrowUpRight size={13} strokeWidth={1.5} />
                </Link>
              </li>
              <li>
                <Link href="/courier" className="inline-flex items-center gap-1 text-[#111111] font-medium hover:underline">
                  {t.courierModule}
                  <ArrowUpRight size={13} strokeWidth={1.5} />
                </Link>
              </li>
              <li>
                <Link href="/admin" className="inline-flex items-center gap-1 text-[#111111] font-medium hover:underline">
                  {t.superAdmin}
                  <ArrowUpRight size={13} strokeWidth={1.5} />
                </Link>
              </li>
              <li>
                <a
                  href="/api/docs"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#6B7280] hover:text-[#111111]"
                >
                  OpenAPI / Swagger
                  <ArrowUpRight size={13} strokeWidth={1.5} />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal */}
          <div>
            <h3 className="text-[14px] font-bold text-[#111111] mb-3.5">{t.footerLegal}</h3>
            <ul className="space-y-2.5 text-[13px] text-[#6B7280]">
              <li>
                <Link href={`/${lang}/profile`} className="hover:text-[#111111] transition-colors">
                  {t.publicOffer}
                </Link>
              </li>
              <li>
                <Link href={`/${lang}/profile`} className="hover:text-[#111111] transition-colors">
                  {t.privacyPolicy}
                </Link>
              </li>
              <li className="pt-1 text-[12px] leading-relaxed">
                ТОО «QALA Tech Kazakhstan»
                <br />
                БИН: 261240018921
                <br />
                Республика Казахстан, Карагандинская обл., г. Абай, пр. Абая, 42
              </li>
              <li className="inline-flex items-center gap-1.5 text-[12px] text-[#111111] font-medium pt-1">
                <ShieldCheck size={15} strokeWidth={1.5} />
                <span>Kaspi Pay • Visa • Mastercard • PCI DSS</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#6B7280]">
          <span>© 2026 QALA Super App. Все права защищены.</span>
          <span>Версия 1.0 • Web & PWA</span>
        </div>
      </div>
    </footer>
  );
}
