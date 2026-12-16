import type { Lang } from '../i18n';

export function formatNumber(n: number, lang: Lang): string {
  const s = String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'cs' ? ' ' : ',');
  return (n < 0 ? '−' : '') + s;
}

/** Signed change: +5 / −5 (true minus sign), 0 as "0". */
export function formatDelta(n: number, lang: Lang): string {
  return (n > 0 ? '+' : '') + formatNumber(n, lang);
}

export function formatDate(ts: number, lang: Lang): string {
  return new Date(ts * 1000).toLocaleDateString(lang === 'cs' ? 'cs-CZ' : 'en-GB', lang === 'cs' ? { day: 'numeric', month: 'numeric', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(ts: number, lang: Lang): string {
  const d = new Date(ts * 1000);
  return `${formatDate(ts, lang)} ${d.toLocaleTimeString(lang === 'cs' ? 'cs-CZ' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

/** EAN-13 grouped like it is printed under the bars: 8 590001 234006. */
export function formatEan(e: string): string {
  return e.length === 13 ? `${e[0]} ${e.slice(1, 7)} ${e.slice(7)}` : e;
}
