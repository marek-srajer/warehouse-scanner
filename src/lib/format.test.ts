import { describe, expect, it } from 'vitest';
import { formatDelta, formatEan, formatNumber } from './format';

describe('format', () => {
  it('groups thousands per language', () => {
    expect(formatNumber(1234567, 'cs')).toBe('1 234 567');
    expect(formatNumber(1234567, 'en')).toBe('1,234,567');
    expect(formatNumber(0, 'cs')).toBe('0');
    expect(formatNumber(-1200, 'en')).toBe('−1,200');
  });
  it('shows signed changes', () => {
    expect(formatDelta(5, 'en')).toBe('+5');
    expect(formatDelta(-5, 'en')).toBe('−5');
    expect(formatDelta(0, 'en')).toBe('0');
  });
  it('groups an EAN-13 like the print', () => {
    expect(formatEan('8590001234006')).toBe('8 590001 234006');
    expect(formatEan('12345678')).toBe('12345678');
  });
});
