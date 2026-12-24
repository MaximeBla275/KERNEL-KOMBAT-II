import { useMemo, useRef, useState, type RefObject } from 'react';
import type { ModNoticeMsg, ModStateMsg, WorldSocket } from '../../client/net/socket';
import type { ReportReason } from '../../shared/moderation/reports';

export interface ModPlayer { id: string; username: string; displayName?: string }
export type ModView = { kind: 'players' } | { kind: 'rules' } | { kind: 'player'; player: ModPlayer };
export interface ModEntry extends ModNoticeMsg { id: string; at: number }
export interface ChatLine extends ModPlayer { userId: string; color: string; text: string; at: number }

const NO_STATE: ModStateMsg = { role: 'player', muted: null, ignored: [], renameRequired: false };
const BANNERS_MAX = 4;
const LINES_MAX = 20;

/** Un message privé long ou courant va dans le chat ; ce qui doit être vu va aussi en bandeau. */
const inChat = (notice: ModNoticeMsg) => ['info', 'error', 'report'].includes(notice.kind);

/** État de modération du joueur et fenêtres associées, branchés sur la connexion du monde. */
export function useModeration(sockRef: RefObject<WorldSocket | null>) {
  const [state, setState] = useState<ModStateMsg>(NO_STATE);
  const [lines, setLines] = useState<ModEntry[]>([]);
  const [banners, setBanners] = useState<ModEntry[]>([]);
  const [view, setView] = useState<ModView | null>(null);
  const nextId = useRef(0);

  // Stables : la connexion garde les fonctions reçues à son ouverture.
  const handlers = useMemo(() => ({
    onState: setState,
    /** `at` : heure du serveur, pour se ranger à sa place parmi les messages du chat. */
    onNotice(notice: ModNoticeMsg, at: number) {
      const entry = { ...notice, id: `mod-${nextId.current++}`, at };
      if (inChat(entry)) setLines((previous) => [...previous.slice(1 - LINES_MAX), entry]);
      setBanners((previous) => [...previous.slice(1 - BANNERS_MAX), entry]);
    },
    dismiss(id: string) { setBanners((previous) => previous.filter((banner) => banner.id !== id)); },
    setIgnored(player: ModPlayer, ignore: boolean) { sockRef.current?.sendIgnore(player.id, ignore); },
    report(player: ModPlayer, reason: ReportReason, details: string) { sockRef.current?.sendReport(player.id, reason, details); },
  }), [sockRef]);

  const isIgnored = (userId: string) => state.ignored.some(({ id }) => id === userId);
  return { ...handlers, state, lines, banners, view, setView, isIgnored, open: view !== null || state.renameRequired };
}

export type Moderation = ReturnType<typeof useModeration>;
