import type { MoveType } from './types';

export const MAX_QTY = 1_000_000;

/** Whole number from the input field, or null. Client check only; the server decides. */
export function parseQty(raw: string): number | null {
  const s = raw.trim();
  if (!/^\d{1,7}$/.test(s)) return null;
  const n = Number(s);
  return n <= MAX_QTY ? n : null;
}

export type Check = { ok: true; qty: number } | { ok: false; error: 'qty_invalid' | 'insufficient' };

/** Quick check before sending: in/out need at least 1, a count may be 0, an issue cannot exceed the stock. */
export function checkMove(type: MoveType, raw: string, stock: number): Check {
  const qty = parseQty(raw);
  if (qty === null || (type !== 'count' && qty < 1)) return { ok: false, error: 'qty_invalid' };
  if (type === 'out' && qty > stock) return { ok: false, error: 'insufficient' };
  return { ok: true, qty };
}

/** The stepper buttons: adds step, never below the minimum or above the maximum; unreadable text counts as the minimum. */
export function stepQty(raw: string, step: number, min: number): string {
  const n = parseQty(raw) ?? min;
  return String(Math.min(MAX_QTY, Math.max(min, n + step)));
}
