import React, { useRef, useState } from 'react';
import { downloadText } from '../../client/download';
import { DELETE_CONFIRMATION } from '../../shared/account';
import { t } from '../../shared/content/i18n';
import { RecoveryCodes } from '../RecoveryCodes';

type Action = 'codes' | 'password' | 'delete';

const field = 'mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm';
const button = 'rounded border border-slate-500 px-3 py-2 text-sm hover:bg-slate-800 disabled:opacity-50';

export function AccountPanel({ token, username, codesLeft, onCodesLeft, onLock, onToken, onDeleted }: {
  token: string;
  username: string;
  /** null tant que le serveur n'a pas répondu. */
  codesLeft: number | null;
  onCodesLeft: (count: number) => void;
  /** Vrai tant que des codes à usage unique sont demandés ou affichés : la fiche doit rester ouverte. */
  onLock: (locked: boolean) => void;
  /** Le changement de mot de passe remplace la session courante. */
  onToken: (token: string, previous: string) => void;
  onDeleted: () => void;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const renewButton = useRef<HTMLButtonElement>(null);

  function open(next: Action | null) {
    setAction(next);
    setPassword('');
    setNewPassword('');
    setConfirmation('');
    setError('');
    setDone('');
  }

  /** Réponse JSON du serveur, ou null après avoir affiché l'erreur. */
  async function call(url: string, method: string, body?: unknown): Promise<Record<string, unknown> | null> {
    setBusy(true);
    setError('');
    setDone('');
    try {
      const response = await fetch(url, {
        method,
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await response.json() as Record<string, unknown>;
      if (response.ok) return data;
      setError(typeof data.error === 'string' ? data.error : t('error.generic'));
    } catch {
      setError(t('account.network'));
    } finally {
      setBusy(false);
    }
    return null;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (action === 'codes') {
      onLock(true);
      const data = await call('/api/account/recovery-codes', 'POST', { password });
      if (!Array.isArray(data?.recoveryCodes)) return onLock(false);
      open(null);
      setCodes(data.recoveryCodes as string[]);
      onCodesLeft(data.recoveryCodes.length);
    } else if (action === 'password') {
      const data = await call('/api/account/password', 'POST', { password, newPassword });
      if (typeof data?.token !== 'string') return;
      open(null);
      setDone(t('account.password_done'));
      onToken(data.token, token);
    } else if (action === 'delete') {
      if (await call('/api/account', 'DELETE', { password, confirmation: confirmation.trim() })) onDeleted();
    }
  }

  async function exportData() {
    open(null);
    const data = await call('/api/account/export', 'GET');
    if (!data) return;
    downloadText(`kernel-kombat-${username}.json`, JSON.stringify(data, null, 2), 'application/json');
    setDone(t('account.export_done'));
  }

  const submitLabel = action === 'codes' ? t('account.codes_renew') : action === 'password' ? t('account.password_title') : t('account.delete_title');

  return (
    <section className="mt-5 border-t border-slate-800 pt-4" aria-labelledby="account-panel-title">
      <h3 id="account-panel-title" className="text-sm font-semibold">{t('account.title')}</h3>
      {codes ? <div className="mt-3"><RecoveryCodes codes={codes} username={username} onDone={() => {
        setCodes(null);
        onLock(false);
        requestAnimationFrame(() => renewButton.current?.focus());
      }} /></div> : <>
        {codesLeft !== null && <p className={`mt-1 text-xs ${codesLeft === 0 ? 'text-amber-300' : 'text-slate-400'}`}>
          {codesLeft === 0 ? t('account.codes_none') : t('account.codes_left', { n: codesLeft })}
        </p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button ref={renewButton} type="button" className={button} disabled={busy} aria-expanded={action === 'codes'} onClick={() => open(action === 'codes' ? null : 'codes')}>{t('account.codes_renew')}</button>
          <button type="button" className={button} disabled={busy} aria-expanded={action === 'password'} onClick={() => open(action === 'password' ? null : 'password')}>{t('account.password_title')}</button>
          <button type="button" className={button} disabled={busy} title={t('account.export_help')} onClick={() => void exportData()}>{t('account.export_title')}</button>
          <button type="button" className={`${button} border-red-500/70 text-red-200`} disabled={busy} aria-expanded={action === 'delete'} onClick={() => open(action === 'delete' ? null : 'delete')}>{t('account.delete_title')}</button>
        </div>
        {action && (
          <form key={action} onSubmit={submit} className="mt-3 space-y-3 rounded border border-slate-700 p-3" aria-busy={busy}>
            {action !== 'password' && <p className="text-sm text-slate-300">{action === 'codes' ? t('account.codes_renew_help') : t('account.delete_help')}</p>}
            <label className="block text-sm">{t('account.current_password')}
              <input autoFocus type="password" required maxLength={64} autoComplete="current-password" className={field}
                value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {action === 'password' && <label className="block text-sm">{t('account.new_password')}
              <input type="password" required minLength={8} maxLength={64} autoComplete="new-password" className={field}
                value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </label>}
            {action === 'delete' && <label className="block text-sm">{t('account.delete_confirm', { commande: DELETE_CONFIRMATION })}
              <input type="text" required autoComplete="off" autoCapitalize="none" spellCheck={false} className={`${field} font-mono`}
                value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
            </label>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || (action === 'delete' && confirmation.trim() !== DELETE_CONFIRMATION)}
                className={`rounded px-3 py-2 text-sm font-semibold disabled:opacity-50 ${action === 'delete' ? 'bg-red-600 text-white' : 'bg-amber-400 text-slate-950'}`}>
                {busy ? t('account.working') : submitLabel}
              </button>
              <button type="button" className={button} disabled={busy} onClick={() => open(null)}>{t('account.cancel')}</button>
            </div>
          </form>
        )}
      </>}
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
      {done && <p role="status" className="mt-2 text-sm text-emerald-300">{done}</p>}
    </section>
  );
}
