import { useState } from 'react';
import { t } from '../i18n';
import { errText } from '../lib/errors';
import { navigate } from '../lib/router';
import { startSession } from '../lib/session';
import type { Role } from '../lib/types';

export default function Entry() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const enter = async (role: Role) => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try { await startSession(role); navigate(role === 'manager' ? '/overview' : '/scan'); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };

  return (
    <section className="entry">
      <h1>{t('entry_title')}</h1>
      <p className="lead">{t('entry_lead')}</p>
      <p>{t('entry_data')}</p>
      <h2>{t('entry_pick')}</h2>
      <ul className="roles">
        <li><button type="button" className="btn primary big" disabled={busy} onClick={() => void enter('clerk')}>{t('entry_clerk')}</button><span className="muted">{t('entry_clerk_hint')}</span></li>
        <li><button type="button" className="btn big" disabled={busy} onClick={() => void enter('manager')}>{t('entry_manager')}</button><span className="muted">{t('entry_manager_hint')}</span></li>
        <li><a className="btn big" href="#/kody">{t('entry_codes')}</a><span className="muted">{t('entry_codes_hint')}</span></li>
      </ul>
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}
