import { useEffect, useRef, useState, type ReactNode } from 'react';
import { readCommandDex } from '../../client/commandDex';
import { DEX_CARDS } from '../../shared/commandDexCatalog';
import { BESTIARY } from '../../shared/bestiary';
import { getPlayerAvatar } from '../../shared/playerAvatars';
import type { ClientMap } from '../../shared/world/tmj';
import type { DifficultyLevel, GameSettings } from '../../types/game';
import type { UserProfile } from '../../types/multiplayer';
import { CommandDex } from '../CommandDex';
import { HUNT_CREATURES, MASTERS, masterBlock, masterFor, type GradeProgress } from '../../shared/world/grades';
import { rpgHp, RPG_MAX_HP, type FoodInventory } from '../../shared/world/food';
import { ROUTE_MONSTERS } from '../../shared/world/hunt';
import { Award, BookOpen, Compass, DoorOpen, Heart, Map, Package, Settings2, X } from 'lucide-react';

export type WorldPanel = 'map' | 'inventory' | 'dex' | 'settings' | 'shop' | 'grades';
export const hudButton = 'inline-flex items-center gap-2 rounded border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300';
const panelTitles: Record<WorldPanel, string> = { map: 'Carte', inventory: 'Inventaire', dex: 'KernelDex', settings: 'Réglages du jeu', shop: 'Comptoir du Root Café', grades: 'Grades' };

export function WorldHudActions({ setPanel }: { setPanel: (panel: WorldPanel) => void }) {
  return <nav aria-label="Raccourcis du monde" className="flex flex-wrap gap-2">
    {([['inventory', Package], ['dex', BookOpen], ['map', Map], ['grades', Award]] as const).map(([id, Icon]) => (
      <button key={id} type="button" className={hudButton} aria-haspopup="dialog" onClick={() => setPanel(id)}>
        <Icon size={15} aria-hidden="true" />{panelTitles[id]}
      </button>
    ))}
  </nav>;
}

export function WorldTopBar({ inventory, roomName, online, status, onSettings }: { inventory?: FoodInventory; roomName: string; online: number; status: string; onSettings: () => void }) {
  const hp = inventory ? rpgHp(inventory) : undefined;
  const percent = hp === undefined ? 0 : hp / RPG_MAX_HP * 100;
  const color = percent <= 30 ? 'bg-red-500' : percent <= 60 ? 'bg-amber-400' : 'bg-emerald-500';
  return <div className="absolute left-2 right-2 top-2 z-10 grid grid-cols-[minmax(0,1fr)_minmax(108px,220px)_minmax(0,1fr)] items-start gap-2 sm:left-4 sm:right-4 sm:top-4 sm:gap-4">
    <p className="m-0 min-w-0 justify-self-start rounded border border-slate-600 bg-slate-950/95 px-2 py-1 text-[10px] text-amber-200 sm:px-2.5 sm:text-xs">
      <span className="block truncate" title={roomName}>{roomName}</span>
      <span className="block truncate text-slate-300">{online} en ligne{status && ' · ' + status}</span>
    </p>
    <div className="pointer-events-none rounded border border-slate-600 bg-slate-950/95 px-2 py-1.5 shadow-lg">
      <div className="mb-1 flex items-center justify-between gap-1 text-xs font-bold tabular-nums text-slate-100"><Heart size={14} className="text-red-400" aria-hidden="true" /><span>{hp ?? '—'} / {RPG_MAX_HP} PV</span></div>
      <div role="progressbar" aria-label="Vie RPG" aria-valuemin={0} aria-valuemax={RPG_MAX_HP} aria-valuenow={hp} className="h-2 overflow-hidden rounded-sm bg-slate-800">
        <div className={'h-full transition-[width] duration-300 ' + color} style={{width: percent + '%'}} />
      </div>
    </div>
    <button type="button" className={hudButton + ' justify-self-end !gap-1 sm:!gap-2'} aria-label="Réglages du jeu" aria-haspopup="dialog" onClick={onSettings}>
      <Settings2 size={17} aria-hidden="true" /><span className="hidden sm:inline">Réglages</span>
    </button>
  </div>;
}

export function WorldHudDialog({ panel, onClose, children }: { panel: WorldPanel; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} aria-label={panelTitles[panel]} onCancel={e => { e.preventDefault(); onClose(); }}
    className={'m-auto max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto border p-0 text-slate-100 shadow-2xl backdrop:bg-black/70 ' + (panel === 'shop' || panel === 'inventory'
      ? 'max-w-3xl rounded-sm border-[#a4774d] bg-[#0c1517]'
      : 'max-w-5xl rounded-xl border-cyan-400/70 bg-[#0b1325]')}>
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-700 bg-[#0b1325] px-4 py-3">
      <h2 className="font-mono text-lg font-bold text-amber-300">{panelTitles[panel]}</h2>
      <button type="button" onClick={onClose} className={hudButton}><X size={15} aria-hidden="true" />Fermer</button>
    </header>
    <div className="p-4 sm:p-6">{children}</div>
  </dialog>;
}

const doorNames: Record<string, string> = {
  central_hall: 'Root Café', hall: 'Hall d’accueil', linux_lab: 'Labo Linux', park: 'Parc des Daemons',
  arena: 'Carrefour du tournoi', temple_linux: 'Temple Linux', temple_windows: 'Temple Windows',
  cathedrale_linux: 'Cathédrale du Noyau', cathedrale_windows: 'Cathédrale du Système',
  sanctuaire: 'Sanctuaire', parvis: 'Parvis du campus', mine: 'Mine du campus',
  route_nord: 'Route 02 — Dorsale du Nord', route_est: 'Route 03 — Circuit du Levant',
  route_sud: 'Route 04 — Sentier des Daemons', route_ouest: 'Route 05 — Allée des Archives',
};

export function WorldRoomMap({ map, position }: { map?: ClientMap; position: { x: number; y: number } }) {
  const [overview, setOverview] = useState(false);
  return <div className="space-y-4">
    <nav className="flex flex-wrap gap-2" aria-label="Vues de la carte">
      <button type="button" aria-pressed={!overview} onClick={() => setOverview(false)} className={hudButton + ' aria-pressed:border-cyan-400'}>Salle actuelle</button>
      <button type="button" aria-pressed={overview} onClick={() => setOverview(true)} className={hudButton + ' aria-pressed:border-cyan-400'}>Carte du monde</button>
    </nav>
    {overview ? <CampusOverview roomId={map?.roomId} /> : map ? <RoomPlan map={map} position={position} /> : <p role="status" className="text-sm text-slate-300">La carte de la salle n’est pas encore disponible.</p>}
  </div>;
}

// Plan de navigation : le poster illustré reste une référence artistique,
// mais la ceinture ci-dessous représente les connexions réellement jouables.
function CampusOverview({ roomId }: { roomId?: string }) {
  const zone = (id: string, label: string, detail: string) => <div aria-current={roomId === id ? 'location' : undefined}
    className={'min-w-0 rounded-lg border px-2 py-3 text-center ' + (roomId === id
      ? 'border-cyan-300 bg-cyan-950 ring-2 ring-cyan-400/40' : 'border-emerald-700/80 bg-[#112a25]')}>
    <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">{label}</div>
    <div className="mt-1 break-words text-xs font-semibold text-slate-100">{detail}</div>
    {roomId === id && <div className="mt-1 text-[10px] text-cyan-200">Ta position</div>}
  </div>;
  const track = (className: string) => <div aria-hidden="true" className={'border-emerald-500/75 ' + className} />;
  return <section aria-label="Plan de la ceinture du campus" className="space-y-4">
    <div className="mx-auto max-w-2xl rounded-xl border border-emerald-800 bg-[#091a1a] p-3 sm:p-5">
      <div className="grid grid-cols-3 items-center gap-y-2">
        {track('h-6 self-end rounded-tl-md border-l-2 border-t-2 ml-[50%]')}
        {zone('route_nord', 'Route 02 · Nord', 'Dorsale du Nord')}
        {track('h-6 self-end rounded-tr-md border-r-2 border-t-2 mr-[50%]')}
        {track('h-5 w-0 justify-self-center border-l-2')}
        <div />
        {track('h-5 w-0 justify-self-center border-r-2')}
        {zone('route_ouest', 'Route 05 · Ouest', 'Allée des Archives')}
        <div className="mx-1 rounded border border-amber-700/80 bg-[#2c2118] p-2 text-center">
          <div className="text-xs font-bold text-amber-300">Root Café</div>
          <div className="mt-1 text-[10px] text-slate-300">Parvis · Parc</div>
          {['central_hall', 'park', 'parvis'].includes(roomId ?? '') && <div className="mt-1 text-[10px] text-cyan-200">Ta position : {doorNames[roomId ?? '']}</div>}
        </div>
        {zone('route_est', 'Route 03 · Est', 'Circuit du Levant')}
        {track('h-5 w-0 justify-self-center border-l-2')}
        <div />
        {track('h-5 w-0 justify-self-center border-r-2')}
        {track('h-6 self-start rounded-bl-md border-b-2 border-l-2 ml-[50%]')}
        {zone('route_sud', 'Route 04 · Sud', 'Sentier des Daemons')}
        {track('h-6 self-start rounded-br-md border-b-2 border-r-2 mr-[50%]')}
      </div>
      <p className="mt-4 text-center text-xs text-slate-300">Boucle extérieure : Nord ↔ Est ↔ Sud ↔ Ouest ↔ Nord.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded border border-slate-700 p-2"><strong className="text-amber-200">Parvis</strong><p className="mt-1 text-slate-300">Accès Nord et Ouest</p></div>
        <div className="rounded border border-slate-700 p-2"><strong className="text-amber-200">Parc</strong><p className="mt-1 text-slate-300">Accès Est et Sud</p></div>
      </div>
    </div>
    <details className="rounded border border-slate-700 p-3 text-sm text-slate-300">
      <summary className="cursor-pointer">Carte illustrée du campus</summary>
      <img src="/assets/sprites/carte_monde/sheet.png" alt="Poster historique du campus autour du Root Café" width={256} height={192} className="mx-auto mt-3 h-auto w-full max-w-[32rem] object-contain [image-rendering:pixelated]" />
    </details>
  </section>;
}

function RoomPlan({ map, position }: { map: ClientMap; position: { x: number; y: number } }) {
  const w = map.width * map.tileW;
  const h = map.height * map.tileH;
  const doors = map.objects.filter(o => o.type === 'door');
  const monsters = map.objects.filter(o => o.type === 'route_monster');
  const collisions = map.layers.find(layer => layer.name === 'collision');
  const walls = collisions?.data.map((gid, i) => {
    if (!gid) return '';
    const x = (i % collisions.width) * map.tileW;
    const y = Math.floor(i / collisions.width) * map.tileH;
    return 'M' + x + ' ' + y + 'h' + map.tileW + 'v' + map.tileH + 'h-' + map.tileW + 'z';
  }).join('') ?? '';
  const grid = Math.min(map.tileW, map.tileH);
  const marker = Math.max(grid / 2, Math.max(w, h) / 72);
  return <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
    <figure className="min-w-0">
      <figcaption className="mb-2 flex items-center gap-2 text-sm font-bold text-cyan-200"><Compass size={17} aria-hidden="true" />{map.displayName}</figcaption>
      <svg viewBox={'0 0 ' + w + ' ' + h} role="img" aria-label={'Plan de la salle ' + map.displayName}
        className="block h-auto max-h-[50dvh] w-full rounded-md border border-slate-600 bg-[#0a1e2c]">
        <defs><pattern id="world-hud-map-grid" width={map.tileW} height={map.tileH} patternUnits="userSpaceOnUse"><path d={'M0 ' + map.tileH + 'V0H' + map.tileW} fill="none" stroke="#28485b" strokeWidth="1.5" /></pattern></defs>
        <rect width={w} height={h} fill="url(#world-hud-map-grid)" />
        <path d={walls} fill="#293448" />
        {map.furniture?.map((f, i) => <rect key={i} x={f.left} y={f.top} width={f.right - f.left} height={f.bottom - f.top} fill="#a88259" />)}
        {doors.map((d, i) => {
          const x = d.x + d.width / 2;
          const y = d.y + d.height / 2;
          return <g key={i}><circle cx={x} cy={y} r={marker * 1.15} fill="#fbbf24" /><text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill="#14110a" fontSize={marker * 1.45} fontWeight="bold">{i + 1}</text></g>;
        })}
        {monsters.map((m, i) => <circle key={'monster-' + i} cx={m.x} cy={m.y} r={marker * .66} fill={masterFor(String(m.properties.monster)) ? "#c084fc" : "#fb7185"} stroke="#35141c" strokeWidth="2"><title>{String(m.properties.monster ?? 'Créature')}</title></circle>)}
        <circle data-player-marker cx={Math.max(marker, Math.min(w - marker, position.x))} cy={Math.max(marker, Math.min(h - marker, position.y))} r={marker * .78} fill="#67e8f9" stroke="#071322" strokeWidth="2" />
      </svg>
    </figure>
    <aside className="text-sm text-slate-300">
      <p className="mb-4"><span className="text-cyan-300">●</span> Ta position · <span className="text-amber-300">●</span> Sorties {monsters.length > 0 && <>· <span className="text-rose-400">●</span> Créatures ({monsters.filter(m => !masterFor(String(m.properties.monster))).length})</>}{monsters.some(m => masterFor(String(m.properties.monster))) && <> · <span className="text-purple-400">●</span> Maître</>}</p>
      <h3 className="flex items-center gap-2 font-semibold text-slate-100"><DoorOpen size={16} aria-hidden="true" /> Sorties de cette salle</h3>
      {doors.length ? <ol className="mt-2 list-decimal space-y-1 pl-5">
        {doors.map((d, i) => {
          const dest = String(d.properties.targetRoom ?? '');
          return <li key={i}>{doorNames[dest] ?? (dest || 'Destination inconnue')}</li>;
        })}
      </ol> : <p className="mt-2">Aucune sortie sur cette carte.</p>}
      <p className="mt-4 text-xs text-slate-400">Plan indicatif. Marche jusqu’à une porte pour changer de zone.</p>
    </aside>
  </div>;
}

export function WorldDex({ token, onClose }: { token: string; onClose: () => void }) {
  return <CommandDex token={token} onBack={onClose} backLabel="Retour au menu" />;
}

export function WorldInventory({ user }: { user: UserProfile }) {
  const ids = new Set(readCommandDex());
  const commands = DEX_CARDS.filter(c => ids.has(c.id)).length;
  const creatures = BESTIARY.filter(c => ids.has('monstre:' + c.id)).length;
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <section className="rounded border border-slate-700 bg-slate-950/60 p-4">
        <h3 className="font-semibold text-cyan-200">Équipement</h3>
        <dl className="mt-2 space-y-2 text-sm"><div><dt className="text-slate-400">Avatar de salon</dt><dd>{getPlayerAvatar(user.playerAvatarId).name}</dd></div><div><dt className="text-slate-400">Personnage</dt><dd>{user.displayName || user.username}</dd></div></dl>
      </section>
      <section className="rounded border border-slate-700 bg-slate-950/60 p-4">
        <h3 className="font-semibold text-amber-200">KernelDex</h3>
        <p className="my-2 text-sm">{commands} commandes et {creatures} créatures découvertes sur ce navigateur.</p>
      </section>
    </div>
  </div>;
}

const levels: readonly [DifficultyLevel, string][] = [['intern', 'Stagiaire'], ['sysadmin', 'Sysadmin'], ['guru', 'Kernel Guru']];
export function WorldSettings({ settings, onChange, audioEnabled, onToggleAudio }: {
  settings: GameSettings; onChange: (value: GameSettings) => void; audioEnabled: boolean; onToggleAudio: () => void;
}) {
  const field = 'rounded border border-slate-700 bg-slate-950/60 p-4';
  return <div className="grid gap-4 sm:grid-cols-2">
    <fieldset className={field + ' min-w-0 space-y-3'}>
      <legend className="px-1 font-bold text-cyan-200">Audio</legend>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={audioEnabled} onChange={onToggleAudio} /> Son général</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.musicEnabled} onChange={e => onChange({ ...settings, musicEnabled: e.target.checked })} /> Musique</label>
      <label className="block text-sm">Volume musique <span className="text-slate-400">{Math.round(settings.musicVolume * 100)} %</span>
        <input aria-label="Volume musique" type="range" min={0} max={1} step={0.05} value={settings.musicVolume} onChange={e => onChange({ ...settings, musicVolume: Number(e.target.value) })} className="mt-1 block w-full accent-amber-400" />
      </label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.sfxEnabled} onChange={e => onChange({ ...settings, sfxEnabled: e.target.checked })} /> Effets sonores</label>
    </fieldset>
    <fieldset className={field + ' min-w-0'}>
      <legend className="px-1 font-bold text-amber-200">Difficulté</legend>
      <label className="text-sm">Niveau de l’IA
        <select aria-label="Niveau de l’IA" value={settings.difficulty} onChange={e => {
          const next = levels.find(([id]) => id === e.target.value);
          if (next) onChange({ ...settings, difficulty: next[0] });
        }} className="mt-1 block w-full rounded border border-slate-600 bg-slate-900 p-2 text-white">
          {levels.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <p className="mt-3 text-xs text-slate-400">S’applique au solo et à l’expédition. Aucun effet sur les duels en ligne.</p>
    </fieldset>
  </div>;
}

export function WorldGrades({ token }: { token: string }) {
  const [progress, setProgress] = useState<GradeProgress>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/hunt', { signal: controller.signal, headers: { Authorization: 'Bearer ' + token } })
      .then(async r => { if (!r.ok) throw new Error(); const data = await r.json() as GradeProgress; if (!controller.signal.aborted) setProgress(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [token]);
  if (!progress) return <p role="status">{error ? 'Progression indisponible. Ferme et rouvre les grades pour réessayer.' : 'Chargement des grades…'}</p>;
  return <section className="space-y-4">
    <div className="rounded border border-amber-700 bg-[#211d18] p-4">
      <div className="text-xs uppercase tracking-wide text-amber-300">Grade actuel</div>
      <h3 className="mt-1 text-xl font-bold">{MASTERS[progress.completed - 1]?.grade ?? 'Apprenti'}</h3>
      <progress className="mt-3 h-2 w-full accent-amber-400" value={progress.completed} max={MASTERS.length} aria-label="Grades obtenus" />
      <p className="mt-1 text-sm text-slate-300">{progress.completed} / {MASTERS.length} maîtres vaincus</p>
    </div>
    <ol className="space-y-2">
      {MASTERS.map((m, i) => {
        const done = i < progress.completed, active = i === progress.completed;
        const ready = active && !masterBlock(progress, m.id);
        return <li key={m.id} className={'rounded border p-3 ' + (active ? 'border-cyan-500 bg-cyan-950/30' : 'border-slate-700 bg-slate-950/40')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-slate-100">{m.place} · {ROUTE_MONSTERS[m.id].name}</h4>
            <span className={'text-xs ' + (done ? 'text-emerald-300' : ready ? 'text-amber-300' : 'text-slate-300')}>{done ? 'Obtenu' : ready ? 'Défi disponible' : active ? 'Quête active' : 'Verrouillé'}</span>
          </div>
          <p className="mt-1 text-sm text-amber-200">{m.grade}</p>
          {active && <div className="mt-3 space-y-2">
            {HUNT_CREATURES.filter(c => m.required[c] > 0).map(c => <div key={c} className="grid gap-1">
              <div className="flex justify-between gap-2 text-sm"><span>{ROUTE_MONSTERS[c].name}</span><span>{progress.kills[c]} / {m.required[c]}</span></div>
              <progress className="h-2 w-full accent-cyan-400" max={m.required[c]} value={progress.kills[c]} aria-label={ROUTE_MONSTERS[c].name} />
            </div>)}
            {ready && <p className="text-sm text-amber-200">Rends-toi dans ce lieu et approche le maître pour le défier.</p>}
          </div>}
        </li>;
      })}
    </ol>
    {progress.completed === MASTERS.length && <p className="font-bold text-emerald-300">Grade ultime obtenu !</p>}
  </section>;
}
