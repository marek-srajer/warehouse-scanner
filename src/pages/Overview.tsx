import Async from '../components/Async';
import { getLang, t } from '../i18n';
import { formatNumber } from '../lib/format';
import { useSession } from '../lib/session';
import type { Dashboard } from '../lib/types';
import { useApi } from '../lib/useApi';

export default function Overview() {
  const s = useSession();
  const { data, error, loading, reload } = useApi<Dashboard>(s.role === 'manager' ? 'dashboard' : null);
  const lang = getLang();
  if (s.role !== 'manager') return <p className="notice">{t('e_forbidden')}</p>;
  return (
    <section>
      <h1>{t('ov_title')}</h1>
      <Async loading={loading} error={error} reload={reload}>
        {data && (
          <>
            <div className="stats">
              <div><span className="v">{formatNumber(data.items, lang)}</span><span className="l">{t('ov_items')}</span></div>
              <div><span className="v">{formatNumber(data.low, lang)}</span><span className="l">{t('ov_low')}</span></div>
              <div><span className="v">{formatNumber(data.today, lang)}</span><span className="l">{t('ov_today')}</span></div>
            </div>
            <h2>{t('ov_reorder')}</h2>
            {data.reorder.length === 0 ? <p>{t('ov_reorder_none')}</p> : (
              <div className="tablewrap">
                <table className="stack">
                  <thead><tr><th>{t('th_name')}</th><th>{t('th_loc')}</th><th className="num">{t('th_stock')}</th><th className="num">{t('th_min')}</th><th className="num">{t('th_missing')}</th></tr></thead>
                  <tbody>
                    {data.reorder.map((p) => (
                      <tr key={p.id}>
                        <td><a className="rowlink" href={`#/products/${p.id}`}>{p.name}</a></td>
                        <td data-label={t('th_loc')}>{p.location}</td>
                        <td className="num" data-label={t('th_stock')}>{formatNumber(p.qty, lang)} {t(`unit_${p.unit}`)}</td>
                        <td className="num" data-label={t('th_min')}>{formatNumber(p.min_qty, lang)} {t(`unit_${p.unit}`)}</td>
                        <td className="num" data-label={t('th_missing')}><strong>{formatNumber(p.missing, lang)} {t(`unit_${p.unit}`)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Async>
    </section>
  );
}
