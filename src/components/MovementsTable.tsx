import { t, getLang } from '../i18n';
import { formatDateTime, formatDelta, formatNumber } from '../lib/format';
import type { Movement } from '../lib/types';

export default function MovementsTable({ rows, showProduct }: { rows: Movement[]; showProduct: boolean }) {
  const lang = getLang();
  return (
    <div className="tablewrap">
      <table className="stack">
        <thead>
          <tr>
            <th>{t('th_when')}</th><th>{t('th_type')}</th>{showProduct && <th>{t('th_product')}</th>}
            <th className="num">{t('th_change')}</th><th className="num">{t('th_state')}</th><th>{t('th_who')}</th><th>{t('th_note')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td data-label={t('th_when')}>{formatDateTime(m.at, lang)}</td>
              <td data-label={t('th_type')}><span className={`badge ${m.type}`}>{t(`type_${m.type}`)}</span></td>
              {showProduct && <td data-label={t('th_product')}><a className="rowlink" href={`#/products/${m.product_id}`}>{m.product}</a></td>}
              <td className="num" data-label={t('th_change')}>{formatDelta(m.delta, lang)} {t(`unit_${m.unit}`)}</td>
              <td className="num" data-label={t('th_state')}>{formatNumber(m.before, lang)} → {formatNumber(m.after, lang)}</td>
              <td data-label={t('th_who')}>{m.user}</td>
              <td data-label={t('th_note')}>{m.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
