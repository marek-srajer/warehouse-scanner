// Vibration and a short tone after a code is read; both can be switched off and the choice is remembered.
const KEY = { beep: 'skl_beep', vibrate: 'skl_vibrate' } as const;

export function getPref(k: keyof typeof KEY): boolean {
  try { return localStorage.getItem(KEY[k]) !== '0'; } catch { return true; }
}
export function setPref(k: keyof typeof KEY, on: boolean): void {
  try { localStorage.setItem(KEY[k], on ? '1' : '0'); } catch { /* ignore */ }
}

let ctx: AudioContext | null = null;

/** Call from a click so the browser lets the audio context start. */
export function primeAudio(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC && !ctx) ctx = new AC();
    void ctx?.resume();
  } catch { /* no audio */ }
}

export function signal(): void {
  if (getPref('vibrate') && 'vibrate' in navigator) navigator.vibrate(60);
  if (!getPref('beep') || !ctx) return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.15);
  } catch { /* ignore */ }
}
