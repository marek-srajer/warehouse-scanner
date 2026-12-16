import Async from '../components/Async';
import { t, useLang } from '../i18n';
import { bars, encodeEan13 } from '../lib/ean13';
import { formatEan } from '../lib/format';
import type { Code } from '../lib/types';
import { useApi } from '../lib/useApi';

/** One EAN-13 as SVG: 95 modules plus quiet zones, digits under the bars. */
function Barcode({ ean }: { ean: string }) {
  const rects = bars(encodeEan13(ean));
  const x = (m: number) => 9 + m;
  return (
    <svg viewBox="0 0 113 66" role="img" aria-label={formatEan(ean)} className="barcode">
      <rect width="113" height="66" fill="#fff" />
      {rects.map(([s, w]) => <rect key={s} x={x(s)} y="4" width={w} height={s < 3 || (s >= 45 && s < 50) || s >= 92 ? 53 : 49} fill="#000" />)}
      <g fontFamily="'IBM Plex Mono', ui-monospace, Menlo, monospace" fontSize="8" fill="#000">
        <text x="3" y="64" textAnchor="middle">{ean[0]}</text>
        <text x={x(24)} y="64" textAnchor="middle" textLength="39">{ean.slice(1, 7)}</text>
        <text x={x(71)} y="64" textAnchor="middle" textLength="39">{ean.slice(7)}</text>
      </g>
    </svg>
  );
}

export default function Codes() {
  const [lang] = useLang();
  const { data, error, loading, reload } = useApi<Code[]>(`codes?lang=${lang}`);
  return (
    <section>
      <div className="head noprint">
        <h1>{t('codes_title')}</h1>
        <button type="button" className="btn" onClick={() => window.print()}>{t('codes_print')}</button>
      </div>
      <p className="lead noprint">{t('codes_lead')}</p>
      <Async loading={loading && !data} error={error} reload={reload}>
        <ul className="codes">
          {(data ?? []).map((c) => (
            <li key={c.ean}><Barcode ean={c.ean} /><span className="n">{c.name}</span><span className="sub">{c.location}</span></li>
          ))}
        </ul>
      </Async>
      <p className="noprint"><a href="#/">← {t('codes_back')}</a></p>
    </section>
  );
}
