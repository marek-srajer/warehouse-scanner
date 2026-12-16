import { ApiError } from './api';
import { hasKey, t } from '../i18n';

/** Message for a failed request: field errors first (f_<field>), then the error code (e_<code>). */
export function errText(e: unknown): string {
  if (!(e instanceof ApiError)) return t('e_server');
  if (e.status === 0) return t('e_network');
  if (e.status === 422 && e.field && hasKey(`f_${e.field}`)) return t(`f_${e.field}` as 'f_ean');
  const key = `e_${e.code}`;
  return hasKey(key) ? t(key) : t('e_server');
}
