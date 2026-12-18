// Lot C — service PNJ côté serveur (prototype LLM, DÉSACTIVÉ PAR DÉFAUT).
//
// Règles de sécurité (ordre opérateur) :
// - MISTRAL_API_KEY uniquement côté serveur (variable d'environnement runtime Coolify),
//   jamais dans Git, jamais dans le JS navigateur, jamais dans les logs.
// - Aucun appel LLM tant que NPC_LLM_ENABLED=true n'est PAS posé explicitement (pas en prod sans GO).
// - On envoie UNIQUEMENT le texte adressé au PNJ + le contexte public du jeu.
// - Aucun outil, aucun contrôle du match : la réponse est affichée comme texte.
// - Limite par joueur + quota global ; réplique locale sinon (sans clé, panne, quota, désactivé).
import { buildLlmMessages, getPersona, localReply } from '../../src/shared/world/personas/index.ts';

export interface NpcConfig {
  dexEnabled?: boolean;
  llmEnabled: boolean;
  apiKey: string | null;
  model: string;
  minIntervalMs: number; // anti-spam par joueur
  maxPerHour: number; // limite par joueur
  dailyQuota: number; // quota global de appels LLM/jour
  maxReplyChars: number;
}

const MISTRAL_CHAT_URL = 'https://api.mistral.ai/v1/chat/completions';
const REQUEST_TIMEOUT_MS = 4000;

function envInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const n = value?.trim() ? Number(value) : NaN;
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
}

export function npcIsNearby(
  player: { x: number; y: number },
  npcs: ReadonlyArray<{ npcId: string; x: number; y: number }>,
  npcId: string,
): boolean {
  return getPersona(npcId) !== null && npcs.some(
    (npc) => npc.npcId === npcId && Math.hypot(player.x - npc.x, player.y - npc.y) < 90,
  );
}

export function loadNpcConfig(env: NodeJS.ProcessEnv = process.env): NpcConfig {
  const apiKey = env.MISTRAL_API_KEY?.trim() ?? '';
  return {
    dexEnabled: env.DEX_LLM_ENABLED === 'true',
    llmEnabled: env.NPC_LLM_ENABLED === 'true', // défaut OFF : pas d'appel payant sans GO
    apiKey: apiKey.length > 10 ? apiKey : null,
    model: 'ministral-3b-2512',
    minIntervalMs: envInt(env.NPC_MIN_INTERVAL_MS, 5000, 1000, 60_000),
    maxPerHour: envInt(env.NPC_MAX_PER_HOUR, 12, 1, 60),
    dailyQuota: envInt(env.NPC_DAILY_QUOTA, 100, 0, 1000),
    maxReplyChars: envInt(env.NPC_MAX_REPLY_CHARS, 240, 32, 400),
  };
}

export type NpcReply =
  | { ok: true; text: string; generated: boolean }
  | { ok: false; error: 'UNKNOWN_NPC' | 'RATE' | 'QUOTA' | 'EMPTY' };

interface PlayerWindow {
  stamps: number[];
}

export class NpcService {
  private cfg: NpcConfig;
  private windows = new Map<string, PlayerWindow>();
  private quotaDay = '';
  private quotaUsed = 0;

  constructor(cfg: NpcConfig = loadNpcConfig(), private fetchImpl: typeof fetch = fetch) {
    this.cfg = cfg;
  }

  /** Réinitialisable pour les tests. */
  resetForTests(): void {
    this.windows.clear();
    this.quotaDay = '';
    this.quotaUsed = 0;
  }

  private prune(now: number, win: PlayerWindow): number {
    const hourAgo = now - 3600_000;
    win.stamps = win.stamps.filter((t) => t > hourAgo);
    return win.stamps.length;
  }

  /** Appel LLM réel (Mistral). Ne logue JAMAIS la clé. Retourne null en cas d'échec quelconque. */
  private async callLlm(messages: readonly { role: string; content: string }[], now: number, enabled: boolean, temperature: number): Promise<string | null> {
    const apiKey = this.cfg.apiKey;
    if (!enabled || !apiKey) return null;
    const today = new Date(now).toISOString().slice(0, 10);
    if (this.quotaDay !== today) {
      this.quotaDay = today;
      this.quotaUsed = 0;
    }
    if (this.quotaUsed >= this.cfg.dailyQuota) return null;
    // Réserver avant le réseau : le plafond compte chaque tentative, même lente ou en échec.
    this.quotaUsed += 1;
    try {
      const res = await this.fetchImpl(MISTRAL_CHAT_URL, {
        redirect: 'error',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: this.cfg.model,
          messages,
          max_tokens: 120,
          temperature,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content || content.includes(apiKey)) return null;
      return content.slice(0, this.cfg.maxReplyChars);
    } catch {
      return null; // panne réseau/API -> fallback local
    }
  }

  private reserveTurn(userId: string, now: number): 'RATE' | 'QUOTA' | null {
    // limite par joueur : intervalle min + max/heure
    const win = this.windows.get(userId) ?? { stamps: [] };
    this.prune(now, win);
    const last = win.stamps[win.stamps.length - 1];
    if (last !== undefined && now - last < this.cfg.minIntervalMs) {
      this.windows.set(userId, win);
      return 'RATE';
    }
    if (win.stamps.length >= this.cfg.maxPerHour) {
      this.windows.set(userId, win);
      return 'QUOTA';
    }
    win.stamps.push(now);
    this.windows.set(userId, win);

    return null;
  }

  /** Partage le quota et la fenêtre par compte avec les PNJ. Aucun texte libre. */
  async explainDex(userId: string, messages: readonly { role: string; content: string }[], now = Date.now()): Promise<string | null> {
    if (!this.cfg.dexEnabled || !this.cfg.apiKey || this.reserveTurn(userId, now)) return null;
    return this.callLlm(messages, now, true, 0.2);
  }

  async talk(userId: string, npcId: string, rawText: string, now: number = Date.now()): Promise<NpcReply> {
    const persona = getPersona(npcId);
    if (!persona) return { ok: false, error: 'UNKNOWN_NPC' };
    if (this.cfg.apiKey && rawText.includes(this.cfg.apiKey)) {
      return { ok: true, text: localReply(persona, '').slice(0, this.cfg.maxReplyChars), generated: false };
    }
    const text = rawText.trim().slice(0, 200);
    if (!text) return { ok: false, error: 'EMPTY' };

    const rate = this.reserveTurn(userId, now);
    if (rate) return { ok: false, error: rate };

    // LLM uniquement si activé + clé + quota ; sinon réplique locale
    const llm = await this.callLlm(buildLlmMessages(persona, text), now, this.cfg.llmEnabled, 0.7);
    if (llm) return { ok: true, text: llm, generated: true };
    return { ok: true, text: localReply(persona, text).slice(0, this.cfg.maxReplyChars), generated: false };
  }
}

let singleton: NpcService | null = null;
export function getNpcService(): NpcService {
  if (!singleton) singleton = new NpcService();
  return singleton;
}
