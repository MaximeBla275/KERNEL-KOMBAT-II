// Chat du salon repliable : règles pures (src/shared/world/chatPanel.ts).
import { describe, it, expect } from 'vitest';
import {
  initialChatPanel,
  toggleChatPanel,
  onIncomingChat,
  onChatRoomChanged,
} from '../src/shared/world/chatPanel';

describe('chatPanel repliable', () => {
  it('état initial : ouvert, zéro non-lu', () => {
    expect(initialChatPanel('hall')).toEqual({ open: true, unread: 0, roomId: 'hall' });
  });

  it('fermer puis rouvrir remet le compteur à zéro', () => {
    let s = initialChatPanel('hall');
    s = toggleChatPanel(s); // fermé
    expect(s.open).toBe(false);
    s = onIncomingChat(s);
    s = onIncomingChat(s);
    expect(s.unread).toBe(2);
    s = toggleChatPanel(s); // rouvert
    expect(s.open).toBe(true);
    expect(s.unread).toBe(0);
  });

  it('message entrant panneau ouvert -> pas de non-lu', () => {
    let s = initialChatPanel('hall');
    s = onIncomingChat(s);
    expect(s.unread).toBe(0);
  });

  it('message entrant panneau fermé -> non-lu incrémenté', () => {
    let s = toggleChatPanel(initialChatPanel('hall'));
    s = onIncomingChat(s);
    expect(s.unread).toBe(1);
  });

  it('changement de salle -> non-lus remis à zéro (hall -> labo)', () => {
    let s = toggleChatPanel(initialChatPanel('hall'));
    s = onIncomingChat(s);
    s = onIncomingChat(s);
    expect(s.unread).toBe(2);
    s = onChatRoomChanged(s, 'linux_lab');
    expect(s.roomId).toBe('linux_lab');
    expect(s.unread).toBe(0);
  });

  it('snapshot de la même salle ne touche pas au compteur', () => {
    let s = toggleChatPanel(initialChatPanel('hall'));
    s = onIncomingChat(s);
    const s2 = onChatRoomChanged(s, 'hall');
    expect(s2.unread).toBe(1);
  });
});
