'use client';

import Link from 'next/link';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import { buildPartnerOfferSections, PARTNER_OFFER_VERSION } from '@/lib/partnerOffer';

export default function PartnerOfferPage() {
  const sections = buildPartnerOfferSections();

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141414] pb-16">
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#ECE6DE] print:hidden">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/partner"
            className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full bg-white border border-[#ECE6DE] hover:bg-[#F3EFEA]"
          >
            <ArrowLeft className="w-4 h-4" />
            В кабинет партнёра
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full bg-[#141414] text-white"
          >
            <Printer className="w-3.5 h-3.5" />
            Печать / PDF
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6">
        <div className="bg-white rounded-[28px] border border-[#ECE6DE] p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 w-fit px-3 py-1 rounded-full mb-4">
            <ShieldCheck className="w-3.5 h-3.5" />
            Официальная оферта РК • {PARTNER_OFFER_VERSION}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">
            ПУБЛИЧНАЯ ОФЕРТА о подключении и сотрудничестве с платформой «QALA»
          </h1>
          <p className="text-xs text-[#6F6A63] mt-2">
            г. Абай, Карагандинская область, Республика Казахстан • Сайт: https://myqala.kz
          </p>

          <div className="mt-6 space-y-5">
            {sections.map((sec) => (
              <section key={sec.title} className="border-t border-[#F0EAE2] pt-4">
                <h2 className="text-sm font-extrabold text-[#141414] mb-2">{sec.title}</h2>
                <div className="space-y-2">
                  {sec.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-xs sm:text-[13px] leading-relaxed text-[#4A453F]">
                      {p}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
