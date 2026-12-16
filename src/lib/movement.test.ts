import { describe, expect, it } from 'vitest';
import { checkMove, parseQty, stepQty } from './movement';

describe('parseQty', () => {
  it.each([['5', 5], [' 12 ', 12], ['0', 0], ['1000000', 1000000]])('%j -> %j', (s, n) => expect(parseQty(s)).toBe(n));
  it.each([[''], ['-1'], ['1.5'], ['1,5'], ['abc'], ['1000001'], ['99999999']])('%j is refused', (s) => expect(parseQty(s)).toBeNull());
});

describe('checkMove', () => {
  it('accepts a receipt and an issue within stock', () => {
    expect(checkMove('in', '10', 0)).toEqual({ ok: true, qty: 10 });
    expect(checkMove('out', '4', 4)).toEqual({ ok: true, qty: 4 });
  });
  it('refuses an issue below zero', () => {
    expect(checkMove('out', '5', 4)).toEqual({ ok: false, error: 'insufficient' });
    expect(checkMove('out', '1', 0)).toEqual({ ok: false, error: 'insufficient' });
  });
  it('needs at least 1 for receipt and issue, allows 0 for a count', () => {
    expect(checkMove('in', '0', 5)).toEqual({ ok: false, error: 'qty_invalid' });
    expect(checkMove('out', '0', 5)).toEqual({ ok: false, error: 'qty_invalid' });
    expect(checkMove('count', '0', 5)).toEqual({ ok: true, qty: 0 });
    expect(checkMove('count', '120', 5)).toEqual({ ok: true, qty: 120 });
  });
  it('refuses text and decimals', () => {
    expect(checkMove('in', 'x', 5)).toEqual({ ok: false, error: 'qty_invalid' });
    expect(checkMove('count', '2.5', 5)).toEqual({ ok: false, error: 'qty_invalid' });
  });
});

describe('stepQty', () => {
  it('adds and subtracts within the limits', () => {
    expect(stepQty('5', 1, 1)).toBe('6');
    expect(stepQty('5', -1, 1)).toBe('4');
    expect(stepQty('1', -1, 1)).toBe('1');
    expect(stepQty('0', -1, 0)).toBe('0');
    expect(stepQty('1000000', 1, 1)).toBe('1000000');
  });
  it('treats unreadable text as the minimum', () => {
    expect(stepQty('', 1, 1)).toBe('2');
    expect(stepQty('abc', 1, 0)).toBe('1');
  });
});
