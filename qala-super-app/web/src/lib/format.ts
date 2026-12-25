import type { Lang } from './types';
import { translateRuToKzSync } from './kzTranslate';

/**
 * Formats integer amounts in Kazakhstani Tenge with non-breaking space thousand separator (e.g. "4 620 ₸")
 * per Section 3 of QALA Design System & Product Specification.
 */
export function formatTenge(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return `${formatted}\u00A0₸`;
}

export function pickText(lang: Lang, ru: string, kz: string): string {
  if (lang !== 'kz') return ru;
  const cleanKz = String(kz || '').trim();
  const cleanRu = String(ru || '').trim();
  if (cleanKz && cleanKz !== cleanRu) return cleanKz;
  return translateRuToKzSync(cleanRu) || cleanKz || cleanRu;
}

export function normalizeLang(param?: string): Lang {
  return param === 'kz' ? 'kz' : 'ru';
}

/**
 * Formats Kazakhstan phone numbers as "+7 (7XX) XXX-XX-XX" and caps at 10 national digits (11 total with 7).
 */
export function formatKzPhoneInput(raw: string): string {
  const trimmed = String(raw || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  let national: string;
  if (trimmed.startsWith('+7')) {
    national = digits.slice(1, 11);
  } else if (digits.length >= 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
    national = digits.slice(1, 11);
  } else if (digits.startsWith('8')) {
    national = digits.slice(1, 11);
  } else {
    national = digits.slice(0, 10);
  }

  if (national.length === 0) return '+7 ';
  if (national.length <= 3) return `+7 (${national}`;
  if (national.length <= 6) return `+7 (${national.slice(0, 3)}) ${national.slice(3)}`;
  if (national.length <= 8) {
    return `+7 (${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
  }
  return `+7 (${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6, 8)}-${national.slice(8, 10)}`;
}

export function isCompleteKzPhone(raw: string): boolean {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('7') || digits.startsWith('8')) {
    return digits.length === 11;
  }
  return digits.length === 10;
}

