import { useEffect, useState } from 'react';
import Async from '../components/Async';
import { t } from '../i18n';
import { api, ApiError } from '../lib/api';
import { isValidEan13 } from '../lib/ean13';
import { errText } from '../lib/errors';
import { navigate } from '../lib/router';
import { useSession } from '../lib/session';
import type { Product, Unit } from '../lib/types';
import { useApi } from '../lib/useApi';

interface Form { ean: string; name: string; unit: Unit; rack: string; shelf: string; min: string }
const EMPTY: Form = { ean: '', name: '', unit: 'ks', rack: 'A', shelf: '1', min: '0' };

export default function ProductForm({ id, ean }: { id: number | null; ean: string | null }) {
  const s = useSession();
  const existing = useApi<Product>(id ? `products/${id}` : null);
  const [f, setF] = useState<Form>({ ...EMPTY, ean: ean ?? '' });
  const [errs, setErrs] = useState<Partial<Record<keyof Form, string>>>({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const p = existing.data;
    if (p) setF({ ean: p.ean, name: p.name, unit: p.unit, rack: p.location[0], shelf: p.location[2], min: String(p.min_qty) });
  }, [existing.data]);

  if (s.role !== 'manager') return <p className="notice">{t('e_forbidden')}</p>;
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const v: typeof errs = {};
    if (!isValidEan13(f.ean.trim())) v.ean = t('f_ean');
    if (!f.name.trim() || f.name.trim().length > 80) v.name = t('f_name');
    if (!/^\d{1,7}$/.test(f.min.trim()) || Number(f.min) > 1_000_000) v.min = t('f_min_qty');
    setErrs(v);
    setErr('');
    if (Object.keys(v).length) return;
    setBusy(true);
    const body = { ean: f.ean.trim(), name: f.name.trim(), unit: f.unit, location: `${f.rack}-${f.shelf}`, min_qty: Number(f.min) };
    try {
      if (id) { await api.send('PUT', `products/${id}`, body); navigate(`/products/${id}`); }
      else { const r = await api.send<{ id: number }>('POST', 'products', body); navigate(`/products/${r.id}`); }
    } catch (x) {
      if (x instanceof ApiError && x.field === 'ean') setErrs({ ean: errText(x) }); else setErr(errText(x));
    } finally { setBusy(false); }
  };

  return (
    <section>
      <p><a href={id ? `#/products/${id}` : '#/products'}>← {t('back_products')}</a></p>
      <h1>{id ? t('form_edit') : t('form_new')}</h1>
      <Async loading={!!id && existing.loading} error={existing.error} reload={existing.reload}>
        <form className="panel grid" onSubmit={(e) => void save(e)} noValidate>
          <label className="field wide"><span>{t('form_ean')}</span>
            <input value={f.ean} onChange={set('ean')} inputMode="numeric" maxLength={13} className={errs.ean ? 'invalid' : ''} autoComplete="off" />
            {errs.ean && <span className="fielderr" role="alert">{errs.ean}</span>}
          </label>
          <label className="field wide"><span>{t('form_name')}</span>
            <input value={f.name} onChange={set('name')} maxLength={80} className={errs.name ? 'invalid' : ''} autoComplete="off" />
            {errs.name && <span className="fielderr" role="alert">{errs.name}</span>}
          </label>
          <label className="field"><span>{t('form_unit')}</span>
            <select value={f.unit} onChange={set('unit')}>{(['ks', 'm', 'bal'] as Unit[]).map((u) => <option key={u} value={u}>{t(`unit_${u}`)}</option>)}</select>
          </label>
          <label className="field"><span>{t('form_min')}</span>
            <input value={f.min} onChange={set('min')} inputMode="numeric" className={errs.min ? 'invalid' : ''} />
            {errs.min && <span className="fielderr" role="alert">{errs.min}</span>}
          </label>
          <label className="field"><span>{t('form_rack')}</span>
            <select value={f.rack} onChange={set('rack')}>{['A', 'B', 'C', 'D'].map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <label className="field"><span>{t('form_shelf')}</span>
            <select value={f.shelf} onChange={set('shelf')}>{['1', '2', '3', '4', '5'].map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          {!id && <p className="muted wide">{t('form_hint_new')}</p>}
          {err && <p className="error wide" role="alert">{err}</p>}
          <div className="actions wide">
            <button type="submit" className="btn primary" disabled={busy}>{t('save')}</button>
            <a className="btn" href={id ? `#/products/${id}` : '#/products'}>{t('cancel')}</a>
          </div>
        </form>
      </Async>
    </section>
  );
}
