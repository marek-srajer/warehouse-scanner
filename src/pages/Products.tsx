import { useEffect, useState } from 'react';
import Async from '../components/Async';
import { getLang, t } from '../i18n';
import { formatNumber } from '../lib/format';
import { useSession } from '../lib/session';
import type { Product } from '../lib/types';
import { useApi } from '../lib/useApi';

export default function Products() {
  const s = useSession();
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [low, setLow] = useState(false);
  useEffect(() => { const h = setTimeout(() => setDq(q), 200); return () => clearTimeout(h); }, [q]);
  const { data, error, loading, reload } = useApi<Product[]>(`products?q=${encodeURIComponent(dq)}${low ? '&low=1' : ''}`);
  const lang = getLang();

  return (
    <section>
      <div className="head">
        <h1>{t('prod_title')}</h1>
        {s.role === 'manager' && <a className="btn primary" href="#/products/new">{t('prod_new')}</a>}
      </div>
      <div className="filters">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('prod_search')} aria-label={t('prod_search')} />
        <label className="check"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> {t('prod_low_only')}</label>
      </div>
      <Async loading={loading && !data} error={error} reload={reload}>
        {data && (
          <>
            <p className="muted">{t('prod_count', { n: data.length })}</p>
            {data.length === 0 ? <p>{t('prod_none')}</p> : (
              <ul className="plist">
                {data.map((p) => (
                  <li key={p.id}>
                    <a href={`#/products/${p.id}`}>
                      <span className="main"><span className="n">{p.name}</span><span className="sub">{p.ean} · {p.location}</span></span>
                      <span className={`qty${p.low ? ' low' : ''}`}>{formatNumber(p.qty, lang)} {t(`unit_${p.unit}`)}{p.low && <span className="badge low">{t('card_low')}</span>}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Async>
    </section>
  );
}
