'use client';

import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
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
  const [installedNotice, setInstalledNotice] = useState(false);

  useEffect(() => {
    // Register QALA PWA Service Worker (Section 8)
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // ignore in dev
      });
    }

    const dismissed = localStorage.getItem('qala_pwa_dismissed');
    if (!dismissed) {
      setVisible(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!visible) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      setVisible(false);
    } else {
      setInstalledNotice(true);
      setTimeout(() => {
        setVisible(false);
        localStorage.setItem('qala_pwa_dismissed', '1');
      }, 2800);
    }
  };

  return (
    <div className="qala-container pt-3">
      <div className="bg-[#F3F4F6] border border-[#E5E7EB] rounded-[16px] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <QalaLogo size="sm" showWordmark={false} />
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[#111111] truncate">{t.pwaBannerTitle}</p>
            <p className="text-[12px] text-[#6B7280] line-clamp-1">
              {installedNotice
                ? 'Откройте меню браузера «Поделиться → На экран Домой» для установки PWA'
                : t.pwaBannerSub}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            id="pwa-install-btn"
            onClick={handleInstall}
            className="qala-btn-primary px-3.5 py-2 text-[12.5px] rounded-full"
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
            className="w-7 h-7 rounded-full hover:bg-[#E5E7EB] flex items-center justify-center text-[#6B7280] cursor-pointer"
          >
            <X size={15} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
