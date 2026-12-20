'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { QalaLogo } from './QalaLogo';
import { getDict } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function PwaBanner({ lang }: { lang: Lang }) {
  const t = getDict(lang);
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // ignore in dev
      });
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);

    Promise.resolve().then(() => {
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

  if (!visible) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      setVisible(false);
    } else {
      setShowIosGuide((prev) => !prev);
    }
  };

  return (
    <div className="qala-container pt-3">
      <div className="bg-[#F3EFEA] border border-[#E5DFD7] rounded-[16px] px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <QalaLogo size="sm" showWordmark={false} />
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-[#141414] truncate">{t.pwaBannerTitle}</p>
              <p className="text-[12px] text-[#6F6A63] line-clamp-1">{t.pwaBannerSub}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="pwa-install-btn"
              onClick={handleInstall}
              className="bg-[#141414] hover:bg-[#262626] text-[#FFFFFF] px-3.5 py-2 text-[12.5px] font-semibold rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download size={14} strokeWidth={1.75} />
              <span>{t.pwaInstallBtn}</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss PWA banner"
              onClick={() => {
                setVisible(false);
                localStorage.setItem('qala_pwa_dismissed', '1');
              }}
              className="w-7 h-7 rounded-full hover:bg-[#E5DFD7]/60 flex items-center justify-center text-[#6F6A63] cursor-pointer"
            >
              <X size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {showIosGuide && (
          <div className="pt-2 border-t border-[#E5DFD7] flex items-center gap-2 text-[12px] text-[#141414]">
            <Share size={15} strokeWidth={1.75} className="shrink-0 text-[#141414]" />
            <span>
              {lang === 'kz'
                ? 'Safari мәзірінен «Бөлісу» батырмасын басып → «Басты экранға қосу» таңдаңыз'
                : 'Нажмите «Поделиться» внизу экрана (иконка со стрелкой) → «На экран Домой»'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
