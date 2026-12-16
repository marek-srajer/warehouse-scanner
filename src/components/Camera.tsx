import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { getPref, primeAudio, setPref, signal } from '../lib/feedback';

type State = 'off' | 'starting' | 'live' | 'denied' | 'none' | 'insecure' | 'failed';
const WANTED = ['ean_13', 'ean_8', 'code_128'];

/** Camera preview that reads barcodes: BarcodeDetector where the browser has it, @zxing/browser otherwise (Safari). */
export default function Camera({ onCode }: { onCode: (code: string) => void }) {
  const [state, setState] = useState<State>('off');
  const [beep, setBeep] = useState(getPref('beep'));
  const [vib, setVib] = useState(getPref('vibrate'));
  const video = useRef<HTMLVideoElement>(null);
  const stopFn = useRef<() => void>(() => {});
  const last = useRef({ code: '', at: 0 });
  const mounted = useRef(true);
  const handler = useRef(onCode);
  useEffect(() => { handler.current = onCode; });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; stopFn.current(); }; }, []);

  const found = (code: string) => {
    const now = Date.now();
    if (code === last.current.code && now - last.current.at < 3000) return; // the same code stays in view
    last.current = { code, at: now };
    signal();
    handler.current(code);
  };

  const stop = () => { stopFn.current(); stopFn.current = () => {}; setState('off'); };

  const start = async () => {
    primeAudio();
    if (!navigator.mediaDevices?.getUserMedia) { setState(window.isSecureContext ? 'none' : 'insecure'); return; }
    setState('starting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) {
      const n = (e as { name?: string }).name;
      setState(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'NotReadableError' ? 'none' : 'failed');
      return;
    }
    const v = video.current;
    const release = () => { stream.getTracks().forEach((tr) => tr.stop()); if (v) v.srcObject = null; };
    if (!v || !mounted.current) { release(); return; }
    try {
      let native: string[] = [];
      if ('BarcodeDetector' in window) native = (await BarcodeDetector.getSupportedFormats()).filter((f) => WANTED.includes(f));
      if (native.length) {
        v.srcObject = stream;
        await v.play();
        const det = new BarcodeDetector({ formats: native });
        let busy = false;
        const timer = setInterval(async () => {
          if (busy || v.readyState < 2) return;
          busy = true;
          try { const r = await det.detect(v); if (r[0]) found(r[0].rawValue); } catch { /* frame not ready */ }
          busy = false;
        }, 250);
        stopFn.current = () => { clearInterval(timer); release(); };
      } else {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const controls = await new BrowserMultiFormatReader().decodeFromStream(stream, v, (res) => { if (res) found(res.getText()); });
        stopFn.current = () => { controls.stop(); release(); };
      }
      if (!mounted.current) { stopFn.current(); return; }
      setState('live');
    } catch {
      release();
      setState('failed');
    }
  };

  const msg = ({ denied: 'cam_denied', none: 'cam_none', insecure: 'cam_insecure', failed: 'cam_failed' } as const)[state as 'denied'];
  return (
    <div className="camera">
      <div className="viewport">
        <video ref={video} muted playsInline aria-hidden={state !== 'live'} className={state === 'live' ? 'on' : ''} />
        {state === 'live' && <div className="frame" aria-hidden="true"><i /></div>}
        {state !== 'live' && (
          <div className="placeholder">
            <button type="button" className="btn primary big" onClick={() => void start()} disabled={state === 'starting'}>
              {state === 'starting' ? t('cam_starting') : t('cam_on')}
            </button>
            {msg ? <p className="cam-msg" role="alert">{t(msg)}</p> : <p>{t('cam_hint')}</p>}
          </div>
        )}
      </div>
      <div className="cam-opts">
        <label><input type="checkbox" checked={beep} onChange={(e) => { setBeep(e.target.checked); setPref('beep', e.target.checked); }} /> {t('opt_beep')}</label>
        <label><input type="checkbox" checked={vib} onChange={(e) => { setVib(e.target.checked); setPref('vibrate', e.target.checked); }} /> {t('opt_vibrate')}</label>
        {state === 'live' && <button type="button" className="btn small" onClick={stop}>{t('cam_off')}</button>}
      </div>
    </div>
  );
}
