// Chat du salon repliable : état pur (pas de DOM) — testé dans tests/world-chat-panel.test.ts.
// Règles :
// - le panneau a un état ouvert/fermé + un compteur de non-lus ;
// - ouvrir le panneau remet le compteur à zéro ;
// - un message entrant augmente le compteur UNIQUEMENT si le panneau est fermé ;
// - à chaque changement de salle, le compteur repart à zéro (le contenu du chat
//   est remplacé par le chatLog de la nouvelle salle, envoyé par le serveur).

export interface ChatPanelState {
  open: boolean;
  unread: number;
  roomId: string | null;
}

export function initialChatPanel(roomId: string | null): ChatPanelState {
  return { open: true, unread: 0, roomId };
}

export function toggleChatPanel(state: ChatPanelState): ChatPanelState {
  const open = !state.open;
  return { ...state, open, unread: open ? 0 : state.unread };
}

/** Message de chat reçu : non-lu seulement si le panneau est fermé. */
export function onIncomingChat(state: ChatPanelState): ChatPanelState {
  if (state.open) return { ...state, unread: 0 };
  return { ...state, unread: state.unread + 1 };
}

/** Changement de salle : le chat de l'ancienne salle ne doit plus compter. */
export function onChatRoomChanged(state: ChatPanelState, roomId: string): ChatPanelState {
  if (state.roomId === roomId) return state;
  return { ...state, roomId, unread: 0 };
}
