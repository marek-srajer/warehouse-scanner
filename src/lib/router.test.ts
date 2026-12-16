import { describe, expect, it } from 'vitest';
import { parse } from './router';

describe('router', () => {
  it('knows the pages', () => {
    expect(parse('')).toEqual({ name: 'entry' });
    expect(parse('#/scan')).toEqual({ name: 'scan', ean: null });
    expect(parse('#/scan/8590001234006')).toEqual({ name: 'scan', ean: '8590001234006' });
    expect(parse('#/scan/abc')).toEqual({ name: 'scan', ean: null });
    expect(parse('#/products')).toEqual({ name: 'products' });
    expect(parse('#/products/7')).toEqual({ name: 'product', id: 7 });
    expect(parse('#/products/7/edit')).toEqual({ name: 'product-edit', id: 7 });
    expect(parse('#/products/new')).toEqual({ name: 'product-new', ean: null });
    expect(parse('#/products/new/8590001234006')).toEqual({ name: 'product-new', ean: '8590001234006' });
    expect(parse('#/movements')).toEqual({ name: 'movements' });
    expect(parse('#/overview')).toEqual({ name: 'overview' });
    expect(parse('#/kody')).toEqual({ name: 'codes' });
    expect(parse('#/codes')).toEqual({ name: 'codes' });
  });
  it('sends nonsense to the entry page', () => {
    expect(parse('#/products/x')).toEqual({ name: 'entry' });
    expect(parse('#/nope')).toEqual({ name: 'entry' });
  });
});
