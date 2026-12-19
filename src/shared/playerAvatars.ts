// KERNEL KOMBAT II — avatars de salon des joueurs (mission MISSION-AVATARS-JOUEURS-SALON).
// Module PUR (client + serveur + tests) : catalogue des avatars de salon ORIGINALS
// (distincts des combattants d'arène), nom d'affichage libre, et normalisation.
// L'avatar de salon ne change JAMAIS avatarId (FighterId) utilisé par l'arène/le duel.

export interface PlayerAvatarDef {
  /** Identifiant stable (persisté côté serveur). */
  id: string;
  /** Nom d'origine du modèle (catalogue), affiché dans le sélecteur. */
  name: string;
  /** Feuille de sprites du monde (salon) : down/up/left/right 6f, sit_left/sit_right, arcade_*. */
  sheet: string;
  /** Feuille de portraits (sélecteur / fiche) : tag "portrait". */
  portraitSheet: string;
}

export const DEFAULT_PLAYER_AVATAR_ID = 'chibi';

export const PLAYER_AVATARS: readonly PlayerAvatarDef[] = [
  { id: 'chibi', name: 'Chibi', sheet: 'avatar_chibi', portraitSheet: 'avatar_chibi' },
  { id: 'nino', name: 'Nino', sheet: 'player_nino', portraitSheet: 'player_nino_portrait' },
  { id: 'sana', name: 'Sana', sheet: 'player_sana', portraitSheet: 'player_sana_portrait' },
  { id: 'mika', name: 'Mika', sheet: 'player_mika', portraitSheet: 'player_mika_portrait' },
  { id: 'enzo', name: 'Enzo', sheet: 'player_enzo', portraitSheet: 'player_enzo_portrait' },
  // Yann-Loïc et le joueur d'arcade générique partagent le même modèle (planches 16/12) :
  // Yann-Loïc a sa fiche portrait dédiée, le générique prend la planche idle comme portrait.
  { id: 'yann_loic', name: 'Yann-Loïc', sheet: 'player_arcade', portraitSheet: 'player_yann_loic_portrait' },
  { id: 'arcade', name: 'Joueur d’arcade', sheet: 'player_arcade', portraitSheet: 'player_arcade_portrait' },
  // Planches 17/12 (assets-src/planches-avatars/2026-12-17, déjà transparentes) :
  { id: 'jordy', name: 'Jordy', sheet: 'player_jordy', portraitSheet: 'player_jordy_portrait' },
  { id: 'julien', name: 'Julien', sheet: 'player_julien', portraitSheet: 'player_julien_portrait' },
  { id: 'pauline', name: 'Pauline', sheet: 'player_pauline', portraitSheet: 'player_pauline_portrait' },
  { id: 'touria', name: 'Touria', sheet: 'player_touria', portraitSheet: 'player_touria_portrait' },
  { id: 'nora', name: 'Nora', sheet: 'player_nora', portraitSheet: 'player_nora_portrait' },
];

export const PLAYER_AVATAR_IDS: ReadonlySet<string> = new Set(PLAYER_AVATARS.map((a) => a.id));

export function isPlayerAvatarId(v: unknown): v is string {
  return typeof v === 'string' && PLAYER_AVATAR_IDS.has(v);
}

/** Avatar de salon valide, sinon défaut (chibi). */
export function normalizePlayerAvatarId(raw: unknown): string {
  return isPlayerAvatarId(raw) ? raw : DEFAULT_PLAYER_AVATAR_ID;
}

export function getPlayerAvatar(id: string | undefined | null): PlayerAvatarDef {
  return PLAYER_AVATARS.find((a) => a.id === id) ?? PLAYER_AVATARS[0];
}

/** Feuille monde d'un avatar de salon (repli chibi si inconnu). */
export function playerAvatarSheet(id: string | undefined | null): string {
  return getPlayerAvatar(id ?? undefined).sheet;
}

const EXPEDITION_ART: ReadonlySet<string> = new Set([
  'enzo', 'nino', 'sana', 'mika', 'yann_loic', 'jordy', 'julien', 'pauline', 'touria', 'nora',
]);

/** Tient la liste des atlas contrôlés dans l’Expédition, sans modifier ceux du salon. */
export function expeditionAvatarSheets(id: string | undefined | null): string[] {
  const avatar = getPlayerAvatar(id);
  const primary = EXPEDITION_ART.has(avatar.id) ? 'rpg_' + avatar.id : avatar.sheet;
  return [...new Set([primary, avatar.sheet, 'avatar_chibi'])];
}

export const DISPLAY_NAME_MAX = 24;

/**
 * Nom du personnage (affichage salon/chat) : texte libre (accents, espaces, traits d'union
 * acceptés), caractères de contrôle retirés, normalisé NFC, borné à DISPLAY_NAME_MAX.
 * Jamais utilisé pour l'authentification ; si vide -> fallback (username).
 */
export function normalizeDisplayName(raw: unknown, fallback: string): string {
  const fb = fallback.slice(0, DISPLAY_NAME_MAX);
  if (typeof raw !== 'string') return fb;
  const cleaned = raw
    .normalize('NFC')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, DISPLAY_NAME_MAX);
  return cleaned || fb;
}
