import { t, getLang } from '../i18n';
import { formatEan, formatNumber } from '../lib/format';
import type { Product } from '../lib/types';

export default function ProductCard({ p }: { p: Product }) {
  const lang = getLang();
  const unit = t(`unit_${p.unit}`);
  return (
    <div className="pcard">
      <h2>{p.name}</h2>
      <div className={`stock${p.low ? ' low' : ''}`}>
        <span className="big-num">{formatNumber(p.qty, lang)}</span> <span className="unit">{unit}</span>
        {p.low && <span className="badge low">{t('card_low')}</span>}
      </div>
      <dl className="dl">
        <dt>{t('card_code')}</dt><dd>{formatEan(p.ean)}</dd>
        <dt>{t('card_loc')}</dt><dd>{p.location}</dd>
        <dt>{t('card_min')}</dt><dd>{formatNumber(p.min_qty, lang)} {unit}</dd>
      </dl>
    </div>
  );
}
