import { describe, expect, it } from 'vitest';
import { bars, checkDigit, encodeEan13, isValidEan13 } from './ean13';

describe('EAN-13 check digit', () => {
  it.each([['590123412345', 7], ['400638133393', 1], ['978020137962', 4], ['859000123400', 6], ['000000000000', 0]])('%s -> %i', (d, c) => {
    expect(checkDigit(d)).toBe(c);
  });
  it('validates whole codes', () => {
    expect(isValidEan13('5901234123457')).toBe(true);
    expect(isValidEan13('5901234123458')).toBe(false);
    expect(isValidEan13('590123412345')).toBe(false);
    expect(isValidEan13('59012341234a7')).toBe(false);
  });
});

describe('EAN-13 bars', () => {
  it('matches a hand-built pattern for 4006381333931', () => {
    // 4 selects LGLLGG for the left half, the right half is always R
    const want = '101' + '0001101' + '1011000' + '0101111' + '0111101' + '1110110' + '1001100'
      + '01010' + '1000010' + '1000010' + '1000010' + '1110100' + '1000010' + '1100110' + '101';
    expect(encodeEan13('4006381333931')).toBe(want);
  });
  it('is 95 modules with guards in place', () => {
    const m = encodeEan13('5901234123457');
    expect(m).toHaveLength(95);
    expect(m.slice(0, 3)).toBe('101');
    expect(m.slice(45, 50)).toBe('01010');
    expect(m.slice(92)).toBe('101');
  });
  it('every digit has 7 modules with two bars on the left (odd parity L or G ends/starts correctly)', () => {
    // left digits start with 0 and end with 1 (L) or start with 1 and end with 0 (G); right digits (R) start with 1 and end with 0
    const m = encodeEan13('8590001234006');
    for (let i = 0; i < 6; i++) { const d = m.slice(3 + i * 7, 10 + i * 7); expect(d[0] !== d[6]).toBe(true); }
    for (let i = 0; i < 6; i++) { const d = m.slice(50 + i * 7, 57 + i * 7); expect(d[0]).toBe('1'); expect(d[6]).toBe('0'); }
  });
  it('refuses an invalid code', () => {
    expect(() => encodeEan13('5901234123458')).toThrow();
  });
  it('turns modules into runs of bars', () => {
    expect(bars('1101001')).toEqual([[0, 2], [3, 1], [6, 1]]);
    expect(bars('0000')).toEqual([]);
    const b = bars(encodeEan13('5901234123457'));
    expect(b.reduce((s, [, w]) => s + w, 0)).toBe([...encodeEan13('5901234123457')].filter((c) => c === '1').length);
  });
});
