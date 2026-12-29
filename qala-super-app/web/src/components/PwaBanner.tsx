'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Download, ExternalLink, PlusSquare, Share, X } from 'lucide-react';
import { AnimatedOverlay } from './AnimatedOverlay';
import { QalaLogo } from './QalaLogo';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function PwaBanner({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showGuideSheet, setShowGuideSheet] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // ignore in dev
      });
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isInApp = /Instagram|FBAN|FBAV|WhatsApp|TikTok|BytedanceWebview|Musical_ly|Telegram/i.test(
      ua
    );
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);

    Promise.resolve().then(() => {
      setIsInAppBrowser(isInApp);
      if (isStandalone) return;
      const dismissed = localStorage.getItem('qala_pwa_dismissed');
      if (!dismissed) {
        setVisible(true);
      }
    });

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!isStandalone && !localStorage.getItem('qala_pwa_dismissed')) {
        setVisible(true);
      }
    };

    const handleInstalled = () => {
      setVisible(false);
      setShowGuideSheet(false);
      setDeferredPrompt(null);
      localStorage.setItem('qala_pwa_dismissed', '1');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (!visible || pathname?.includes('/orders') || pathname?.includes('/profile') || pathname?.includes('/checkout')) return null;

  const handleInstall = async () => {
    if (deferredPrompt && !isInAppBrowser) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      setVisible(false);
    } else {
      setShowGuideSheet(true);
    }
  };

  return (
    <>
      <div className="qala-container pt-2.5">
        <div className="bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] rounded-[16px] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <QalaLogo size="sm" showWordmark={false} />
            <div className="min-w-0">
              <p className="text-[13px] sm:text-[14px] font-semibold text-[#141414] leading-tight truncate">
                {t.pwaBannerTitle}
              </p>
              <p className="text-[11px] sm:text-[12px] text-[#6F6A63] leading-snug sm:line-clamp-1">
                <span className="sm:hidden">{lang === 'kz' ? '1 рет түрту арқылы кіру' : 'Вход в 1 касание'}</span>
                <span className="hidden sm:inline">{t.pwaBannerSub}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              id="pwa-install-btn"
              onClick={handleInstall}
              className="bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] px-3 py-1.5 text-[12px] font-semibold rounded-full inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors qala-press"
            >
              <Download size={13} strokeWidth={1.8} />
              <span>{t.pwaInstallBtn}</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss PWA banner"
              onClick={() => {
                setVisible(false);
                localStorage.setItem('qala_pwa_dismissed', '1');
              }}
              className="w-7 h-7 rounded-full hover:bg-[#F3EFEA] flex items-center justify-center text-[#6F6A63] hover:text-[#141414] transition-colors cursor-pointer"
            >
              <X size={15} strokeWidth={1.7} />
            </button>
          </div>
        </div>
      </div>

      {/* Smart 2-Step Install Guide Sheet for iOS Safari & In-App Browsers */}
      <AnimatedOverlay
        open={showGuideSheet}
        onClose={() => setShowGuideSheet(false)}
        variant="sheet"
        zIndexClass="z-[80]"
        ariaLabel={t.pwaBannerTitle}
      >
        {(sheetVisible) => (
          <div
            className={`w-full md:max-w-[460px] bg-[#FAF8F5] rounded-t-[28px] border-t border-[#ECE6DE] shadow-2xl p-5 pb-[calc(24px+env(safe-area-inset-bottom))] space-y-4 will-change-transform transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] ${
              sheetVisible ? 'translate-y-0' : 'translate-y-full'
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-[#D7D0C6] mx-auto -mt-1" />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <QalaLogo size="sm" showWordmark={false} />
                <div>
                  <h3 className="text-[16px] font-bold text-[#141414]">
                    {lang === 'kz'
                      ? 'QALA-ны басты экранға қосу'
                      : 'Добавить QALA на экран Домой'}
                  </h3>
                  <p className="text-[12px] text-[#6F6A63]">
                    {isInAppBrowser
                      ? lang === 'kz'
                        ? 'Кірістірілген браузерден шығу керек'
                        : 'Откройте в обычном браузере'
                      : lang === 'kz'
                      ? '2 қарапайым қадам — 5 секундта орнатылады'
                      : '2 простых шага — откроется как приложение'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideSheet(false)}
                className="qala-icon-btn"
                aria-label="Close"
              >
                <X size={18} strokeWidth={1.9} />
              </button>
            </div>

            {isInAppBrowser ? (
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] flex items-center gap-3">
                  <span className="w-8 h-8 rounded-[12px] bg-[#F3EFEA] flex items-center justify-center shrink-0 text-[13px] font-bold text-[#141414]">
                    1
                  </span>
                  <p className="text-[14px] text-[#141414]">
                    {lang === 'kz'
                      ? 'Экранның жоғарғы немесе төменгі бұрышындағы «⋯» немесе «Бөлісу» батырмасын басыңыз'
                      : 'Нажмите «⋯» или иконку меню в углу экрана (внутри Instagram / WhatsApp)'}
                  </p>
                </div>
                <div className="p-3.5 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] flex items-center gap-3">
                  <span className="w-8 h-8 rounded-[12px] bg-[#F3EFEA] flex items-center justify-center shrink-0 text-[#141414]">
                    <ExternalLink size={16} strokeWidth={1.8} />
                  </span>
                  <p className="text-[14px] text-[#141414]">
                    {lang === 'kz'
                      ? '«Браузерде ашу» (Safari / Chrome) таңдап, «Орнату» түймесін басыңыз'
                      : 'Выберите «Открыть в браузере» (Safari или Chrome) и нажмите «Установить»'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="p-3.5 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] flex items-center gap-3">
                  <span className="w-8 h-8 rounded-[12px] bg-[#F3EFEA] flex items-center justify-center shrink-0 text-[#141414]">
                    <Share size={16} strokeWidth={1.8} />
                  </span>
                  <p className="text-[14px] text-[#141414]">
                    {lang === 'kz'
                      ? '1. Төмендегі «Бөлісу» (көрсеткісі бар шаршы) батырмасын басыңыз'
                      : '1. Нажмите «Поделиться» в нижней панели браузера (квадрат со стрелкой вверх)'}
                  </p>
                </div>
                <div className="p-3.5 rounded-[16px] bg-[#FFFFFF] border border-[#ECE6DE] shadow-[var(--shadow-soft)] flex items-center gap-3">
                  <span className="w-8 h-8 rounded-[12px] bg-[#F3EFEA] flex items-center justify-center shrink-0 text-[#141414]">
                    <PlusSquare size={16} strokeWidth={1.8} />
                  </span>
                  <p className="text-[14px] text-[#141414]">
                    {lang === 'kz'
                      ? '2. Тізімнен «Басты экранға қосу» тармағын таңдап, «Қосу» батырмасын басыңыз'
                      : '2. Выберите «На экран Домой» и нажмите «Добавить» в правом верхнем углу'}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideSheet(false)}
              className="qala-btn-primary w-full h-11 text-[14px]"
            >
              {lang === 'kz' ? 'Түсінікті' : 'Понятно'}
            </button>
          </div>
        )}
      </AnimatedOverlay>
    </>
  );
}
