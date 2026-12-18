import { DEX_CARDS } from './commandDexCatalog';

export const DEX_INTENTS = {
  explain: 'Explique cette commande en une phrase simple.',
  example: 'Explique l’exemple exact fourni, sans le modifier.',
  options: 'Explique les options présentes dans l’exemple fourni, sans en ajouter.',
  mistake: 'Donne une confusion fréquente avec cette commande, sans ajouter de commande.',
} as const;

export type DexIntent = keyof typeof DEX_INTENTS;
type DexCard = typeof DEX_CARDS[number];

export function isDexIntent(value: unknown): value is DexIntent {
  return typeof value === 'string' && Object.hasOwn(DEX_INTENTS, value);
}

/** La question libre reste dans le navigateur ; seul cet intent fini est envoyé. */
export function detectDexIntent(question: string): DexIntent | null {
  const plain = question.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(erreur|erreurs|piege|confusion|attention)\b/.test(plain)) return 'mistake';
  if (/\b(option|options|parametre|parametres|argument|arguments|drapeau)\b/.test(plain)) return 'options';
  if (/\b(exemple|utiliser|usage|utilisation)\b/.test(plain)) return 'example';
  if (/\b(explique|expliquer|quoi|pourquoi|signifie|sert|role|fonctionne)\b/.test(plain)) return 'explain';
  return null;
}

export function localDexReply(card: DexCard, intent: DexIntent) {
  if (intent === 'example') return card.example ? 'Exemple de la fiche : ' + card.example + '. ' + card.explanation : card.explanation;
  if (intent === 'options') return card.example ? card.explanation + ' Exemple de la fiche : ' + card.example + '.' : 'Aucune option n’est détaillée dans cette fiche. ' + card.explanation;
  if (intent === 'mistake') return 'Vérifie le système et le contexte avant d’utiliser cette syntaxe. ' + card.explanation;
  return card.explanation;
}

export function buildDexMessages(card: DexCard, intent: DexIntent) {
  return [
    { role: 'system', content: 'Tu es le guide du Commande-Dex de Kernel Kombat II. Français, deux phrases courtes maximum, ton de prof TSSR. Réponds uniquement au sujet de la fiche d’apprentissage fournie ; ne propose jamais d’autre commande, cible, action offensive ou procédure d’intrusion. Ne donne pas d’instruction d’exécution réelle. Si une option ou un exemple manque, dis-le au lieu de l’inventer. Pas de markdown, pas de lien, pas d’outil.' },
    { role: 'user', content: JSON.stringify({ systeme: card.system, commande: card.command, exemple: card.example ?? null, note: card.explanation, demande: DEX_INTENTS[intent] }) },
  ];
}
