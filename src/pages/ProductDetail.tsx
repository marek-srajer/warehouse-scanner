import { useState } from 'react';
import Async from '../components/Async';
import MovementsTable from '../components/MovementsTable';
import ProductCard from '../components/ProductCard';
import { t } from '../i18n';
import { api, ApiError } from '../lib/api';
import { errText } from '../lib/errors';
import { navigate } from '../lib/router';
import { useSession } from '../lib/session';
import type { ProductDetail as Detail } from '../lib/types';
import { useApi } from '../lib/useApi';

export default function ProductDetail({ id }: { id: number }) {
  const s = useSession();
  const { data, error, loading, reload } = useApi<Detail>(`products/${id}`);
  const [err, setErr] = useState('');
  const [canRetire, setCanRetire] = useState(false);

  const del = async () => {
    if (!data || !confirm(t('det_delete_confirm', { name: data.name }))) return;
    setErr('');
    try { await api.send('DELETE', `products/${id}`); navigate('/products'); }
    catch (e) { setErr(errText(e)); setCanRetire(e instanceof ApiError && e.code === 'has_movements'); }
  };
  const retire = async () => {
    if (!data || !confirm(t('det_retire_confirm', { name: data.name }))) return;
    setErr('');
    try { await api.send('POST', `products/${id}/retire`); reload(); } catch (e) { setErr(errText(e)); }
  };

  return (
    <section>
      <p><a href="#/products">← {t('back_products')}</a></p>
      <Async loading={loading} error={error} reload={reload}>
        {data && (
          <>
            <div className="panel">
              <ProductCard p={data} />
              {!data.active && <p className="notice">{t('det_retired')}</p>}
              <div className="actions">
                {data.active && <a className="btn primary" href={`#/scan/${data.ean}`}>{t('det_scan')}</a>}
                {s.role === 'manager' && data.active && <a className="btn" href={`#/products/${id}/edit`}>{t('edit')}</a>}
                {s.role === 'manager' && data.active && <button type="button" className="btn danger" onClick={() => void del()}>{t('delete')}</button>}
                {s.role === 'manager' && data.active && (canRetire || data.movements.length > 0) && <button type="button" className="btn" onClick={() => void retire()}>{t('det_retire')}</button>}
              </div>
              {err && <p className="error" role="alert">{err}</p>}
            </div>
            <h2>{t('det_moves')}</h2>
            {data.movements.length ? <MovementsTable rows={data.movements} showProduct={false} /> : <p className="muted">{t('det_no_moves')}</p>}
          </>
        )}
      </Async>
    </section>
  );
}
