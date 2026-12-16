import { describe, expect, it } from 'vitest';
import { cs } from './cs';
import { en } from './en';

const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

describe('dictionaries', () => {
  it('have the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(cs).sort());
  });
  it('have no empty texts and the same placeholders', () => {
    for (const k of Object.keys(cs) as (keyof typeof cs)[]) {
      expect(cs[k], k).not.toBe('');
      expect(en[k], k).not.toBe('');
      expect(ph(en[k]), k).toBe(ph(cs[k]));
    }
  });
});
