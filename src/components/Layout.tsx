import type { ReactNode } from 'react';
import { t, useLang, type Lang } from '../i18n';
import { navigate, type Route } from '../lib/router';
import { resetSession, startSession, useSession } from '../lib/session';
import type { Role } from '../lib/types';

function LangSwitch() {
  const [lang, setLang] = useLang();
  return (
    <div className="seg" role="group" aria-label={t('lang_label')}>
      {(['cs', 'en'] as Lang[]).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}

function RoleSwitch({ route }: { route: Route }) {
  const s = useSession();
  const pick = async (role: Role) => {
    if (role === s.role) return;
    try { await startSession(role); } catch { return; }
    if (role === 'clerk' && route.name === 'overview') navigate('/scan');
    if (role === 'clerk' && (route.name === 'product-new' || route.name === 'product-edit')) navigate('/products');
  };
  return (
    <div className="seg" role="group" aria-label={t('role_label')}>
      {(['clerk', 'manager'] as Role[]).map((r) => (
        <button key={r} type="button" aria-pressed={s.role === r} onClick={() => void pick(r)}>{t(r === 'clerk' ? 'role_clerk' : 'role_manager')}</button>
      ))}
    </div>
  );
}

const SECTION: Record<Route['name'], string> = {
  entry: '', scan: 'scan', products: 'products', product: 'products', 'product-new': 'products', 'product-edit': 'products',
  movements: 'movements', overview: 'overview', codes: '',
};

export default function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const s = useSession();
  const [lang] = useLang();
  const staff = s.role !== null && route.name !== 'entry';
  const on = SECTION[route.name];
  const link = (path: string, key: 'nav_scan' | 'nav_products' | 'nav_movements' | 'nav_overview') => (
    <a href={`#/${path}`} className={on === path ? 'on' : ''} aria-current={on === path ? 'page' : undefined}>{t(key)}</a>
  );

  const restart = async () => {
    if (!confirm(t('restart_confirm'))) return;
    try { await resetSession(); } catch { /* the next request shows its own error */ }
    navigate(s.role === 'manager' ? '/overview' : '/scan');
  };

  return (
    <>
      <header className="top noprint">
        <div className="top-row wrap">
          <a className="logo" href={s.role ? '#/scan' : '#/'}>
            <span className="mark" aria-hidden="true" />
            <span className="logo-text">{t('app_name')}</span>
          </a>
          {s.role && <RoleSwitch route={route} />}
          <LangSwitch />
        </div>
        {staff && (
          <nav className="nav wrap" aria-label={t('nav_label')}>
            {link('scan', 'nav_scan')}
            {link('products', 'nav_products')}
            {link('movements', 'nav_movements')}
            {s.role === 'manager' && link('overview', 'nav_overview')}
          </nav>
        )}
      </header>
      <main className="wrap">{children}</main>
      <footer className="foot noprint">
        <div className="wrap">
          <p>
            {t('footer_pre')}
            <a href={lang === 'cs' ? 'https://mareksrajer.cz/' : 'https://mareksrajer.cz/en/'}>{t('footer_link')}</a>
          </p>
          <p>
            <a href="#/kody">{t('codes_link')}</a>
            {s.role && <> <button type="button" className="linkbtn" onClick={() => void restart()}>{t('restart')}</button></>}
          </p>
        </div>
      </footer>
    </>
  );
}
