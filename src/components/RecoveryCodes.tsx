import React, { useEffect, useRef } from 'react';
import { downloadText } from '../client/download';
import { t } from '../shared/content/i18n';

/** Codes de secours, montrés une seule fois : à l'inscription ou après régénération. */
export function RecoveryCodes({ codes, username, onDone }: { codes: string[]; username: string; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // Affichés une seule fois : le focus les annonce au lecteur d'écran et évite de les manquer au clavier.
  useEffect(() => { box.current?.focus(); }, []);
  return (
    <div ref={box} tabIndex={-1} role="group" aria-label={t('account.codes_title')} className="space-y-3 focus:outline-none">
      <p className="text-sm text-slate-200">{t('account.codes_help')}</p>
      <ul className="grid grid-cols-1 gap-1 rounded border border-amber-500/50 bg-[#080c15] p-3 text-center font-mono text-sm text-amber-200 min-[360px]:grid-cols-2">
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
      <p className="text-xs text-slate-300">{t('account.codes_once')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded border border-slate-500 px-3 py-2 text-sm hover:bg-slate-800"
          onClick={() => downloadText(`kernel-kombat-codes-${username}.txt`, `KERNEL KOMBAT II — ${username}\n${t('account.codes_title')}\n\n${codes.join('\n')}\n`)}>
          {t('account.codes_download')}
        </button>
        <button type="button" onClick={onDone} className="rounded bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300">
          {t('account.codes_done')}
        </button>
      </div>
    </div>
  );
}
