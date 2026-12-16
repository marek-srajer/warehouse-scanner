import { useState } from 'react';
import Async from '../components/Async';
import MovementsTable from '../components/MovementsTable';
import { t, useLang } from '../i18n';
import { useSession } from '../lib/session';
import type { Movement, MoveType } from '../lib/types';
import { useApi } from '../lib/useApi';

export default function Movements() {
  const s = useSession();
  const [lang] = useLang();
  const [type, setType] = useState<MoveType | ''>('');
  const [day, setDay] = useState('');
  const qs = `${type ? `&type=${type}` : ''}${day ? `&day=${day}` : ''}`;
  const { data, error, loading, reload } = useApi<Movement[]>(`movements?${qs.slice(1)}`);

  return (
    <section>
      <div className="head">
        <h1>{t('mov_title')}</h1>
        {s.role === 'manager' && <a className="btn" href={`api/index.php?r=export&lang=${lang}${qs}`} download>{t('mov_export')}</a>}
      </div>
      <div className="filters">
        <select value={type} onChange={(e) => setType(e.target.value as MoveType | '')} aria-label={t('th_type')}>
          <option value="">{t('type_all')}</option>
          {(['in', 'out', 'count'] as MoveType[]).map((ty) => <option key={ty} value={ty}>{t(`type_${ty}`)}</option>)}
        </select>
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label={t('mov_day')} />
        {(type || day) && <button type="button" className="btn" onClick={() => { setType(''); setDay(''); }}>{t('mov_clear')}</button>}
      </div>
      <Async loading={loading && !data} error={error} reload={reload}>
        {data && (data.length ? <><MovementsTable rows={data} showProduct /><p className="muted">{t('mov_limit')}</p></> : <p>{t('mov_none')}</p>)}
      </Async>
    </section>
  );
}
