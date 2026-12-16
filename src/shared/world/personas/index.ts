// Lot C — registre des fiches de personnalité versionnées (PNJ du salon).
import { TUX_PERSONA } from './tux';
import { LINUS_PERSONA } from './linus';
import { CLIPPY_PERSONA } from './clippy';

export interface NpcTopic {
  match: readonly string[];
  reply: string;
}

export interface NpcPersona {
  readonly version: string;
  readonly npcId: string;
  readonly fighterId: string;
  readonly name: string;
  readonly role: string;
  readonly personality: string;
  readonly knownPlaces: readonly string[];
  readonly examples: readonly string[];
  readonly fallbackReplies: readonly string[];
  readonly topics: readonly NpcTopic[];
  readonly systemPrompt: string;
}

export const PERSONAS: Record<string, NpcPersona> = {
  tux: TUX_PERSONA,
  linus: LINUS_PERSONA,
  clippy: CLIPPY_PERSONA,
};

export function getPersona(npcId: string): NpcPersona | null {
  return PERSONAS[npcId] ?? null;
}

/** Réplique locale (hors ligne / sans clé / quota) : sujet si reconnu, sinon rotation des fallback. */
export function localReply(persona: NpcPersona, text: string, rng: () => number = Math.random): string {
  const lower = text.toLowerCase();
  for (const topic of persona.topics) {
    if (topic.match.some((m) => lower.includes(m))) return topic.reply;
  }
  const list = persona.fallbackReplies;
  return list[Math.floor(rng() * list.length)] ?? list[0];
}

/** Construit le prompt LLM : UNIQUEMENT le texte adressé au PNJ + le contexte public du jeu. */
export function buildLlmMessages(persona: NpcPersona, text: string): { role: string; content: string }[] {
  const context =
    'Contexte public du jeu : salon « KERNEL KOMBAT II », attaques = commandes shell validées, duels aux tables du labo (2 sièges), borne arcade dans le hall (touche E), chat par salle.';
  return [
    { role: 'system', content: persona.systemPrompt + ' ' + context },
    { role: 'user', content: text.slice(0, 200) },
  ];
}
