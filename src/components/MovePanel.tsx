import { useState } from 'react';
import { t } from '../i18n';
import { api, ApiError } from '../lib/api';
import { errText } from '../lib/errors';
import { formatDelta, formatNumber } from '../lib/format';
import { checkMove, stepQty } from '../lib/movement';
import { getLang } from '../i18n';
import type { MoveType, Product } from '../lib/types';

const TYPES: MoveType[] = ['in', 'out', 'count'];

/** Receipt, issue or stocktake for one product. The server writes the movement and returns the new stock. */
export default function MovePanel({ product, onDone }: { product: Product; onDone: (p: Product) => void }) {
  const [type, setType] = useState<MoveType>('in');
  const [qty, setQty] = useState('1');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const unit = t(`unit_${product.unit}`);
  const min = type === 'count' ? 0 : 1;

  const pick = (ty: MoveType) => { setType(ty); setQty(ty === 'count' ? String(product.qty) : '1'); setErr(''); setOk(''); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErr(''); setOk('');
    const c = checkMove(type, qty, product.qty);
    if (!c.ok) {
      setErr(c.error === 'insufficient' ? t('e_insufficient', { stock: formatNumber(product.qty, getLang()), unit, qty: formatNumber(Number(qty), getLang()) }) : t(type === 'count' ? 'e_qty_count' : 'e_qty_in'));
      return;
    }
    setBusy(true);
    try {
      const r = await api.send<{ product: Product; before: number; after: number }>('POST', 'movements', { product_id: product.id, type, qty: c.qty, note });
      const lang = getLang();
      setOk(t('mv_done', { type: t(`type_${type}`), delta: formatDelta(r.after - r.before, lang), unit, qty: formatNumber(r.after, lang) }));
      setQty(type === 'count' ? String(r.after) : '1');
      setNote('');
      onDone(r.product);
    } catch (x) {
      if (x instanceof ApiError && x.code === 'insufficient') setErr(t('e_insufficient', { stock: formatNumber(Number(x.field), getLang()), unit, qty: formatNumber(c.qty, getLang()) }));
      else setErr(errText(x));
    } finally { setBusy(false); }
  };

  if (!product.active) return <p className="notice">{t('card_retired')}</p>;
  return (
    <form className="move" onSubmit={(e) => void submit(e)} noValidate>
      <div className="types" role="group" aria-label={t('mv_actions')}>
        {TYPES.map((ty) => (
          <button key={ty} type="button" className={`type ${ty}`} aria-pressed={type === ty} onClick={() => pick(ty)}>{t(`type_${ty}`)}</button>
        ))}
      </div>
      <label className="field" htmlFor="mv-qty"><span>{type === 'count' ? t('mv_qty_count') : t('mv_qty')} ({unit})</span></label>
      <div className="stepper">
        <button type="button" className="btn step" aria-label={t('mv_minus')} onClick={() => setQty(stepQty(qty, -1, min))}>−</button>
        <input id="mv-qty" inputMode="numeric" autoComplete="off" value={qty} onChange={(e) => setQty(e.target.value)} aria-invalid={!!err} />
        <button type="button" className="btn step" aria-label={t('mv_plus')} onClick={() => setQty(stepQty(qty, 1, min))}>+</button>
      </div>
      <label className="field"><span>{t('mv_note')}</span>
        <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
      </label>
      {err && <p className="error" role="alert">{err}</p>}
      {ok && <p className="ok-text" role="status">{ok}</p>}
      <button type="submit" className="btn primary big wide" disabled={busy}>{t(`mv_submit_${type}`)}</button>
    </form>
  );
}
