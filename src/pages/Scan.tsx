import { useCallback, useEffect, useRef, useState } from 'react';
import Camera from '../components/Camera';
import MovePanel from '../components/MovePanel';
import ProductCard from '../components/ProductCard';
import { getLang, t, useLang } from '../i18n';
import { api, ApiError } from '../lib/api';
import { errText } from '../lib/errors';
import { formatEan } from '../lib/format';
import { useSession } from '../lib/session';
import type { Code, Product } from '../lib/types';
import { useApi } from '../lib/useApi';

type Result = { s: 'idle' } | { s: 'loading' } | { s: 'found'; p: Product } | { s: 'unknown'; code: string } | { s: 'error'; msg: string };

export default function Scan({ ean }: { ean: string | null }) {
  const session = useSession();
  const [lang] = useLang();
  const [res, setRes] = useState<Result>({ s: 'idle' });
  const [manual, setManual] = useState('');
  const [demo, setDemo] = useState(false);
  const seq = useRef(0);
  const out = useRef<HTMLDivElement>(null);
  const codes = useApi<Code[]>(demo ? `codes?lang=${lang}` : null);

  const lookup = useCallback(async (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    const n = ++seq.current;
    setRes({ s: 'loading' });
    try {
      const p = await api.get<Product>(`products/ean/${encodeURIComponent(code)}`);
      if (n === seq.current) setRes({ s: 'found', p });
    } catch (e) {
      if (n !== seq.current) return;
      if (e instanceof ApiError && e.code === 'unknown_code') setRes({ s: 'unknown', code });
      else setRes({ s: 'error', msg: errText(e) });
    }
  }, []);

  useEffect(() => { if (ean) void lookup(ean); }, [ean, lookup]);
  useEffect(() => { if (res.s !== 'idle' && res.s !== 'loading') out.current?.scrollIntoView({ block: 'nearest' }); }, [res.s]);

  const next = () => { seq.current++; setRes({ s: 'idle' }); setManual(''); };

  return (
    <div className="scan">
      <h1 className="sr-only">{t('scan_title')}</h1>
      <div className="scan-left">
        <Camera onCode={(c) => void lookup(c)} />
        <form className="manual" onSubmit={(e) => { e.preventDefault(); void lookup(manual); }}>
          <label className="field" htmlFor="manual"><span>{t('manual_label')}</span></label>
          <div className="inline">
            <input id="manual" inputMode="numeric" autoComplete="off" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="8590001234006" />
            <button type="submit" className="btn primary" disabled={!manual.trim()}>{t('manual_go')}</button>
          </div>
        </form>
      </div>
      <div className="scan-right">
        <div ref={out} aria-live="polite">
          {res.s === 'loading' && <p className="muted">{t('scan_looking')}</p>}
          {res.s === 'error' && <p className="error" role="alert">{res.msg}</p>}
          {res.s === 'unknown' && (
            <div className="panel">
              <p className="error" role="alert">{t('scan_unknown', { code: res.code })}</p>
              {session.role === 'manager'
                ? <a className="btn primary big" href={`#/products/new/${/^\d{8,13}$/.test(res.code) ? res.code : ''}`}>{t('scan_unknown_new')}</a>
                : <p className="muted">{t('scan_unknown_clerk')}</p>}
              <button type="button" className="btn" onClick={next}>{t('scan_next')}</button>
            </div>
          )}
          {res.s === 'found' && (
            <div className="panel">
              <ProductCard p={res.p} />
              <MovePanel key={res.p.id} product={res.p} onDone={(p) => setRes({ s: 'found', p })} />
              <div className="actions">
                <button type="button" className="btn" onClick={next}>{t('scan_next')}</button>
                <a className="btn" href={`#/products/${res.p.id}`}>{t('det_moves')}</a>
              </div>
            </div>
          )}
        </div>
        <section className="demo">
          <h2>{t('demo_title')}</h2>
          <p className="muted">{t('demo_hint')}</p>
          {!demo && <button type="button" className="btn" onClick={() => setDemo(true)}>{t('demo_title')}</button>}
          {demo && (codes.loading ? <p className="muted">{t('loading')}</p> : codes.error ? <p className="error">{errText(codes.error)}</p> : (
            <ul className="democodes">
              {(codes.data ?? []).map((c) => (
                <li key={c.ean}>
                  <button type="button" onClick={() => { void lookup(c.ean); }}>
                    <span className="n">{c.name}</span><span className="e">{formatEan(c.ean)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
          <p><a href="#/kody">{t('demo_open')}</a></p>
        </section>
      </div>
    </div>
  );
}
