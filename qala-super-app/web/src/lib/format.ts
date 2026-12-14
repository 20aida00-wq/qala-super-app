import type { Lang } from './types';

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
  return lang === 'kz' ? kz || ru : ru;
}

export function normalizeLang(param?: string): Lang {
  return param === 'kz' ? 'kz' : 'ru';
}
