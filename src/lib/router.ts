import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'entry' }
  | { name: 'scan'; ean: string | null }
  | { name: 'products' }
  | { name: 'product'; id: number }
  | { name: 'product-new'; ean: string | null }
  | { name: 'product-edit'; id: number }
  | { name: 'movements' }
  | { name: 'overview' }
  | { name: 'codes' };

export function parse(hash: string): Route {
  const p = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const id = Number(p[1]);
  const ean = /^\d{8,13}$/.test(p[2] ?? '') ? p[2] : null;
  switch (p[0]) {
    case 'scan': return { name: 'scan', ean: /^\d{8,13}$/.test(p[1] ?? '') ? p[1] : null };
    case 'products':
      if (p.length === 1) return { name: 'products' };
      if (p[1] === 'new') return { name: 'product-new', ean };
      if (Number.isInteger(id) && id > 0) {
        if (p.length === 2) return { name: 'product', id };
        if (p[2] === 'edit') return { name: 'product-edit', id };
      }
      return { name: 'entry' };
    case 'movements': return { name: 'movements' };
    case 'overview': return { name: 'overview' };
    case 'kody': case 'codes': return { name: 'codes' };
    default: return { name: 'entry' };
  }
}

export function navigate(path: string): void {
  location.hash = path;
}

export function useRoute(): Route {
  const hash = useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, () => location.hash);
  return parse(hash);
}
