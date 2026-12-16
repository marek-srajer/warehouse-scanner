// EAN-13 encoder, no library. 95 modules: guard, 6 left digits (L or G by the first digit), centre guard, 6 right digits (R), guard.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = L.map((s) => [...s].reverse().join(''));
const R = L.map((s) => [...s].map((c) => (c === '0' ? '1' : '0')).join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function checkDigit(d12: string): number {
  let s = 0;
  for (let i = 0; i < 12; i++) s += Number(d12[i]) * (i % 2 ? 3 : 1);
  return (10 - (s % 10)) % 10;
}

export function isValidEan13(e: string): boolean {
  return /^\d{13}$/.test(e) && checkDigit(e.slice(0, 12)) === Number(e[12]);
}

/** The 95 bars and spaces as a string of 0 and 1. Throws on an invalid code. */
export function encodeEan13(ean: string): string {
  if (!isValidEan13(ean)) throw new Error('invalid EAN-13');
  const par = PARITY[Number(ean[0])];
  let m = '101';
  for (let i = 1; i <= 6; i++) m += (par[i - 1] === 'L' ? L : G)[Number(ean[i])];
  m += '01010';
  for (let i = 7; i <= 12; i++) m += R[Number(ean[i])];
  return m + '101';
}

/** Runs of dark modules as [start, width] pairs, for drawing as rectangles. */
export function bars(modules: string): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < modules.length; ) {
    if (modules[i] === '1') { let j = i; while (modules[j] === '1') j++; out.push([i, j - i]); i = j; } else i++;
  }
  return out;
}
