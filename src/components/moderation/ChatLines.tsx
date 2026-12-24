import { t } from '../../shared/content/i18n';
import type { ChatLine, Moderation } from './useModeration';

/** Messages de la salle et réponses privées de la modération, dans l'ordre d'arrivée. */
export function ChatLines({ chat, mod, selfId }: { chat: ChatLine[]; mod: Pick<Moderation, 'lines' | 'isIgnored' | 'setView'>; selfId: string }) {
  const entries = [
    ...chat.filter((line) => !mod.isIgnored(line.userId)).map((line) => ({ at: line.at, line })),
    ...mod.lines.map((notice) => ({ at: notice.at, notice })),
  ].sort((a, b) => a.at - b.at);
  return <>{entries.map((entry) => {
    if ('notice' in entry) {
      return <div key={entry.notice.id} className={'whitespace-pre-line break-words border-l-2 pl-2 ' + (entry.notice.kind === 'error'
        ? 'border-red-400 text-red-200' : 'border-amber-400 text-amber-100')}>{entry.notice.text}</div>;
    }
    const { line } = entry;
    const name = line.displayName ?? line.username;
    return <div key={line.id} className="break-words">
      {line.userId === selfId
        ? <span className="font-bold" style={{ color: line.color }}>{name}</span>
        : <button type="button" className="font-bold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
          style={{ color: line.color }} aria-haspopup="dialog" aria-label={t('mod.menu.open_player', { pseudo: name })}
          onClick={() => mod.setView({ kind: 'player', player: { id: line.userId, username: line.username, displayName: line.displayName } })}>{name}</button>}
      <span className="text-slate-200"> : {line.text}</span>
    </div>;
  })}</>;
}
