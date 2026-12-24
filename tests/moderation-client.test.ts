// I3 côté client : menu d'un joueur, chat, bandeaux et clic sur un avatar.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { worldCloseMessage } from '../src/client/net/socket';
import { ChatLines } from '../src/components/moderation/ChatLines';
import { ModerationBanners, PlayerActions, PlayerList } from '../src/components/moderation/ModerationLayer';
import { keepPrivateLines } from '../src/client/privateLines';
import { pickPlayer } from '../src/components/moderation/pickPlayer';
import type { ModStateMsg } from '../src/client/net/socket';

const noop = () => {};
const state: ModStateMsg = { role: 'player', muted: null, ignored: [], renameRequired: false };
const line = (id: string, userId: string, text: string, at: number) => ({ id, userId, username: userId, displayName: `Nom ${userId}`, color: '#fff', text, at });

describe('chat', () => {
  it('range les réponses privées à leur place et masque les joueurs ignorés', () => {
    const html = renderToStaticMarkup(createElement(ChatLines, {
      selfId: 'moi',
      chat: [line('1', 'moi', 'premier', 10), line('2', 'troll', 'pénible', 20), line('3', 'amie', 'dernier', 40)],
      mod: { lines: [{ id: 'n', kind: 'error', text: 'réponse privée', at: 30 }], isIgnored: (id) => id === 'troll', setView: noop },
    }));
    expect(html).not.toContain('pénible');
    expect(['premier', 'réponse privée', 'dernier'].map((text) => html.indexOf(text)).every((at, i, all) => at > (all[i - 1] ?? -1))).toBe(true);
    // Le nom d'un autre joueur est un vrai bouton ; le mien ne l'est pas.
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Actions sur Nom amie"');
  });
});

describe('menu d’un joueur', () => {
  it('propose ignorer et signaler avec un motif, sur des contrôles natifs', () => {
    const html = renderToStaticMarkup(createElement(PlayerActions, {
      player: { id: 'usr_1', username: 'troll42', displayName: 'Alice' }, ignored: false, onIgnore: noop, onReport: noop,
    }));
    expect(html).toContain('Pseudo de connexion : troll42'); // un nom affiché peut en copier un autre
    expect(html.match(/type="radio"/g)).toHaveLength(5);
    for (const text of ['Ignorer', 'Signaler', 'pseudo choquant', '20 derniers messages']) expect(html).toContain(text);
  });
  it('liste les présents et permet de ne plus ignorer un absent', () => {
    const html = renderToStaticMarkup(createElement(PlayerList, {
      players: [], mod: { state: { ...state, ignored: [{ id: 'usr_2', name: 'Parti' }] }, setView: noop, setIgnored: noop },
    }));
    expect(html).toContain('personne d&#x27;autre');
    expect(html).toContain('Parti');
    expect(html).toContain('Ne plus ignorer');
  });
});

describe('bandeaux', () => {
  const render = (muted: ModStateMsg['muted'], chatOpen = false) => renderToStaticMarkup(createElement(ModerationBanners, {
    chatOpen,
    mod: {
      state: { ...state, muted }, dismiss: noop,
      banners: [{ id: 'a', at: 0, kind: 'announce', text: 'Maintenance dans 10 min' }, { id: 'w', at: 0, kind: 'warning', text: 'Reste correct' },
        { id: 'i', at: 0, kind: 'info', text: 'Signalement envoyé' }],
    },
  }));
  it('montre muet, avertissement et annonce', () => {
    const html = render({ until: Date.now() + 5 * 60_000, reason: 'spam' });
    expect(html).toMatch(/Tu es muet jusqu.*Motif : spam/);
    expect(html).toContain('Annonce : Maintenance dans 10 min');
    expect(html).toMatch(/role="alert"[^>]*><p[^>]*>Reste correct/);
    expect(html).toContain('Signalement envoyé');
    expect(render(null, true)).not.toContain('Signalement envoyé');
  });
  it('retire le muet échu et annonce un muet définitif', () => {
    expect(render({ until: Date.now() - 1, reason: 'spam' })).not.toContain('muet');
    expect(render({ until: null, reason: 'insultes' })).toContain('muet définitivement');
  });
  it('ne tente pas de reconnexion après une expulsion ou un bannissement', () => {
    expect(worldCloseMessage(4004)).toContain('suspendu');
    expect(worldCloseMessage(4005)).toContain('Expulsé');
    expect(worldCloseMessage(1006)).toBeNull();
  });
});

describe('salon v1', () => {
  it('garde les réponses privées quand un instantané remplace le chat', () => {
    const at = (id: string, timestamp: number) => ({ id, timestamp });
    const ids = (previous: ReturnType<typeof at>[], next: ReturnType<typeof at>[]) => keepPrivateLines(previous, next).map(({ id }) => id);
    expect(ids([at('msg-1', 1), at('mod-a', 2), at('msg-2', 3)], [at('msg-1', 1), at('msg-2', 3), at('msg-3', 4)])).toEqual(['msg-1', 'mod-a', 'msg-2', 'msg-3']);
    expect(ids([at('msg-1', 1)], [at('msg-2', 2)])).toEqual(['msg-2']);
    expect(ids(Array.from({ length: 30 }, (_, i) => at(`mod-${i}`, i)), [])).toHaveLength(20);
  });
});

describe('clic sur un avatar', () => {
  const view = { box: { left: 100, top: 50, width: 480, height: 300 }, canvas: { width: 960, height: 600 }, world: { width: 2000, height: 1200 }, center: { x: 1000, y: 600 }, playerHeight: 80 };
  it('tient compte de l’échelle, de la caméra et du joueur de devant', () => {
    const back = { id: 'derrière', x: 1000, y: 600 };
    const front = { id: 'devant', x: 1005, y: 620 };
    // Centre du canvas = centre de la caméra ; 20 px écran = 40 px monde plus haut.
    expect(pickPlayer({ x: 340, y: 180 }, view, [front, back])?.id).toBe('devant');
    expect(pickPlayer({ x: 340, y: 180 }, view, [back])?.id).toBe('derrière');
    expect(pickPlayer({ x: 400, y: 180 }, view, [back, front])).toBeNull();
    // Au bord de la carte, la caméra s'arrête.
    expect(pickPlayer({ x: 110, y: 60 }, { ...view, center: { x: 0, y: 0 } }, [{ x: 20, y: 40 }])).not.toBeNull();
  });
});
