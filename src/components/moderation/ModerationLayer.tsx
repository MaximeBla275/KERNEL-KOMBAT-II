// Bandeaux et fenêtres de modération du monde (docs/MODERATION.md § 2, 3 et 8).
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { t } from '../../shared/content/i18n';
import { REPORT_DETAILS_MAX, REPORT_REASONS, type ReportReason } from '../../shared/moderation/reports';
import { muteText } from '../../shared/moderation/sanctionText';
import { ConductRules } from './ConductRules';
import type { ModEntry, Moderation, ModPlayer } from './useModeration';

const button = 'inline-flex items-center gap-2 rounded border border-slate-500 bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-100 hover:border-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-60';
const primary = 'rounded bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:opacity-60';
const field = 'mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300';
const TOAST_MS = 8_000;

const nameOf = (player: ModPlayer) => player.displayName ?? player.username;

export function ModerationLayer({ mod, players, selfId, chatOpen, busy, token, username, onLogout }: {
  mod: Moderation;
  players: ModPlayer[];
  selfId: string;
  chatOpen: boolean;
  /** Combat en cours : aucune fenêtre par-dessus, seulement les bandeaux. */
  busy: boolean;
  token: string;
  username: string;
  onLogout: () => void;
}) {
  const { view, setView } = mod;
  useEffect(() => { if (busy) setView(null); }, [busy, setView]);
  const close = () => setView(null);
  const others = players.filter((player) => player.id !== selfId);
  return <>
    <ModerationBanners mod={mod} chatOpen={chatOpen} />
    {!busy && mod.state.renameRequired && <RenameDialog token={token} username={username} onLogout={onLogout} />}
    {!busy && !mod.state.renameRequired && view?.kind === 'rules' && <ModDialog title={t('conduct.title')} onClose={close}><ConductRules /></ModDialog>}
    {!busy && !mod.state.renameRequired && view?.kind === 'players' && <ModDialog title={t('mod.menu.title')} onClose={close}>
      <PlayerList mod={mod} players={others} />
    </ModDialog>}
    {!busy && !mod.state.renameRequired && view?.kind === 'player' && <ModDialog key={view.player.id} title={nameOf(view.player)} onClose={close}>
      <PlayerActions player={view.player} ignored={mod.isIgnored(view.player.id)}
        onIgnore={(ignore) => { mod.setIgnored(view.player, ignore); close(); }}
        onReport={(reason, details) => { mod.report(view.player, reason, details); close(); }} />
    </ModDialog>}
  </>;
}

/** Muet : affiché tant que la sanction court. Le reste se masque à la main ou après quelques secondes. */
export function ModerationBanners({ mod, chatOpen }: { mod: Pick<Moderation, 'state' | 'banners' | 'dismiss'>; chatOpen: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const { muted } = mod.state;
  useEffect(() => {
    setNow(Date.now());
    if (!muted?.until) return;
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, [muted]);
  const muteLine = muted && (muted.until === null || muted.until > now) ? muteText(muted.until, muted.reason, now) : null;
  const { banners, dismiss } = mod;
  // Lue dans le chat ouvert, une réponse courante ne doit pas ressortir quand on le referme.
  useEffect(() => { if (chatOpen) banners.filter(isToast).forEach(({ id }) => dismiss(id)); }, [banners, chatOpen, dismiss]);
  // Le muet a déjà son propre bandeau.
  const shown = banners.filter((banner) => banner.text !== muteLine && !(chatOpen && isToast(banner)));
  if (!muteLine && !shown.length) return null;
  return <div className="pointer-events-none fixed left-1/2 top-20 z-50 grid w-[min(34rem,calc(100%-1rem))] -translate-x-1/2 gap-2">
    {muteLine && <p role="status" className="pointer-events-auto rounded border border-red-500 bg-red-950/95 px-3 py-2 text-sm text-red-100 shadow-lg">{muteLine}</p>}
    {shown.map((banner) => <Banner key={banner.id} banner={banner} onDismiss={() => dismiss(banner.id)} />)}
  </div>;
}

const isToast = (banner: ModEntry) => banner.kind === 'info' || banner.kind === 'error';

function Banner({ banner, onDismiss }: { banner: ModEntry; onDismiss: () => void }) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  const toast = isToast(banner);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => dismiss.current(), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const urgent = ['warning', 'kick', 'ban', 'error'].includes(banner.kind);
  return <div role={urgent ? 'alert' : 'status'} className={'pointer-events-auto flex items-start justify-between gap-3 rounded border px-3 py-2 text-sm shadow-lg '
    + (urgent ? 'border-red-500 bg-red-950/95 text-red-100' : 'border-amber-400 bg-[#2b2110]/95 text-amber-100')}>
    <p className="min-w-0 max-h-40 overflow-y-auto whitespace-pre-line break-words">{banner.kind === 'announce' ? t('mod.announce', { message: banner.text }) : banner.text}</p>
    <button type="button" onClick={onDismiss} aria-label={t('mod.menu.dismiss')} className="shrink-0 rounded p-1 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
      <X size={16} aria-hidden="true" />
    </button>
  </div>;
}

function ModDialog({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="moderation-dialog-title"
    onCancel={(event) => { event.preventDefault(); onClose?.(); }}
    // Certains navigateurs ferment au second Échap : une fenêtre obligatoire se rouvre.
    onClose={() => { if (!onClose && ref.current?.isConnected && !ref.current.open) ref.current.showModal(); }}
    className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg border border-cyan-500/70 bg-[#0b1325] p-4 text-slate-100 shadow-2xl backdrop:bg-black/70">
    <header className="mb-4 flex items-start justify-between gap-3">
      <h2 id="moderation-dialog-title" className="min-w-0 break-words text-lg font-bold text-amber-300">{title}</h2>
      {onClose && <button type="button" onClick={onClose} className={button}>{t('mod.menu.close')}</button>}
    </header>
    {children}
  </dialog>;
}

export function PlayerList({ mod, players }: { mod: Pick<Moderation, 'state' | 'setView' | 'setIgnored'>; players: ModPlayer[] }) {
  return <div className="space-y-5">
    {players.length === 0 ? <p className="text-sm text-slate-300">{t('mod.menu.empty')}</p>
      : <ul className="space-y-2">{players.map((player) => <li key={player.id}>
        <button type="button" className={button + ' w-full'} aria-label={t('mod.menu.open_player', { pseudo: nameOf(player) })}
          onClick={() => mod.setView({ kind: 'player', player })}><span className="min-w-0 truncate">{nameOf(player)}</span></button>
      </li>)}</ul>}
    {mod.state.ignored.length > 0 && <section aria-labelledby="ignored-players-title">
      <h3 id="ignored-players-title" className="mb-2 text-sm font-semibold text-slate-200">{t('mod.menu.ignored_title')}</h3>
      <ul className="space-y-2">{mod.state.ignored.map(({ id, name }) => <li key={id} className="flex items-center justify-between gap-3 text-sm">
        <span className="min-w-0 truncate">{name}</span>
        <button type="button" className={button} onClick={() => mod.setIgnored({ id, username: name }, false)}>{t('mod.menu.unignore')}</button>
      </li>)}</ul>
    </section>}
  </div>;
}

export function PlayerActions({ player, ignored, onIgnore, onReport }: {
  player: ModPlayer;
  ignored: boolean;
  onIgnore: (ignore: boolean) => void;
  onReport: (reason: ReportReason, details: string) => void;
}) {
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<ReportReason>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const reasons = useRef<HTMLFieldSetElement>(null);
  useEffect(() => { if (reporting) reasons.current?.querySelector('input')?.focus(); }, [reporting]);
  function submit(event: FormEvent) {
    event.preventDefault();
    onReport(reason, details.trim());
  }
  return <div className="space-y-4">
    <p className="break-words text-sm text-slate-300">{t('mod.menu.login', { pseudo: player.username })}</p>
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} aria-describedby="ignore-help" onClick={() => onIgnore(!ignored)}>{t(ignored ? 'mod.menu.unignore' : 'mod.menu.ignore')}</button>
        <button type="button" className={button} aria-expanded={reporting} aria-controls="report-form" onClick={() => setReporting(!reporting)}>{t('mod.menu.report')}</button>
      </div>
      <p id="ignore-help" className="mt-2 text-xs text-slate-300">{t('mod.menu.ignore_help')}</p>
    </div>
    <form id="report-form" hidden={!reporting} onSubmit={submit} className="space-y-3 border-t border-slate-700 pt-3">
      <fieldset ref={reasons}>
        <legend className="text-sm font-semibold">{t('mod.menu.report_reason')}</legend>
        {REPORT_REASONS.map((id) => <label key={id} className="mt-2 flex items-center gap-2 text-sm">
          <input type="radio" name="report-reason" value={id} checked={reason === id} onChange={() => setReason(id)} />{t(`mod.reasons.${id}`)}
        </label>)}
      </fieldset>
      <label className="block text-sm">{t('mod.menu.report_details')}
        <input type="text" value={details} maxLength={REPORT_DETAILS_MAX} autoComplete="off" onChange={(event) => setDetails(event.target.value)} className={field} />
      </label>
      <p className="text-xs text-slate-300">{t('mod.menu.report_help')}</p>
      <button type="submit" className={primary}>{t('mod.menu.report_send')}</button>
    </form>
  </div>;
}

function RenameDialog({ token, username, onLogout }: { token: string; username: string; onLogout: () => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/account/username', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: value.trim() }),
      });
      if (response.ok) return window.location.reload(); // la session reste valable, le profil est relu
      const data = await response.json() as { error?: string };
      setError(data.error ?? t('error.generic'));
    } catch {
      setError(t('error.generic'));
    }
    setSending(false);
  }
  return <ModDialog title={t('mod.rename_title')}>
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-slate-200">{t('mod.rename_help', { pseudo: username })}</p>
      <label className="block text-sm font-semibold">{t('mod.rename_label')}
        <input type="text" required minLength={3} maxLength={18} value={value} autoComplete="username" autoCapitalize="none" spellCheck={false}
          onChange={(event) => setValue(event.target.value)} className={field} aria-describedby="rename-format" />
      </label>
      <p id="rename-format" className="text-xs text-slate-300">{t('auth.name_format')}</p>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={sending} className={primary}>{t('mod.rename_send')}</button>
        <button type="button" onClick={onLogout} className={button}>{t('mod.menu.quit')}</button>
      </div>
    </form>
  </ModDialog>;
}
