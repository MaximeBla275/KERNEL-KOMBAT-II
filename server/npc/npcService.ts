// Lot C — service PNJ côté serveur (prototype LLM, DÉSACTIVÉ PAR DÉFAUT).
//
// Règles de sécurité (ordre opérateur) :
// - MISTRAL_API_KEY uniquement côté serveur (variable d'environnement runtime Coolify),
//   jamais dans Git, jamais dans le JS navigateur, jamais dans les logs.
// - Aucun appel LLM tant que NPC_LLM_ENABLED=true n'est PAS posé explicitement (pas en prod sans GO).
// - On envoie UNIQUEMENT le texte adressé au PNJ + le contexte public du jeu.
// - Aucun outil, aucun contrôle du match : la réponse est affichée comme texte.
// - Limite par joueur + quota global ; réplique locale sinon (sans clé, panne, quota, désactivé).
import { buildLlmMessages, getPersona, localReply, type NpcPersona } from '../../src/shared/world/personas/index.ts';

export interface NpcConfig {
  llmEnabled: boolean;
  apiKey: string | null;
  model: string;
  endpoint: string;
  minIntervalMs: number; // anti-spam par joueur
  maxPerHour: number; // limite par joueur
  dailyQuota: number; // quota global de appels LLM/jour
  maxReplyChars: number;
}

export function loadNpcConfig(env: NodeJS.ProcessEnv = process.env): NpcConfig {
  return {
    llmEnabled: env.NPC_LLM_ENABLED === 'true', // défaut OFF : pas d'appel payant sans GO
    apiKey: env.MISTRAL_API_KEY && env.MISTRAL_API_KEY.length > 10 ? env.MISTRAL_API_KEY : null,
    model: env.NPC_MODEL || 'ministral-3b-2512',
    endpoint: env.NPC_ENDPOINT || 'https://api.mistral.ai/v1/chat/completions',
    minIntervalMs: Number(env.NPC_MIN_INTERVAL_MS || 5000),
    maxPerHour: Number(env.NPC_MAX_PER_HOUR || 12),
    dailyQuota: Number(env.NPC_DAILY_QUOTA || 100),
    maxReplyChars: Number(env.NPC_MAX_REPLY_CHARS || 240),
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
  private async callLlm(persona: NpcPersona, text: string, now: number): Promise<string | null> {
    if (!this.cfg.llmEnabled || !this.cfg.apiKey) return null;
    const today = new Date(now).toISOString().slice(0, 10);
    if (this.quotaDay !== today) {
      this.quotaDay = today;
      this.quotaUsed = 0;
    }
    if (this.quotaUsed >= this.cfg.dailyQuota) return null;
    try {
      const res = await this.fetchImpl(this.cfg.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: this.cfg.model,
          messages: buildLlmMessages(persona, text),
          max_tokens: 120,
          temperature: 0.7,
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) return null;
      this.quotaUsed += 1;
      return content.slice(0, this.cfg.maxReplyChars);
    } catch {
      return null; // panne réseau/API -> fallback local
    }
  }

  async talk(userId: string, npcId: string, rawText: string, now: number = Date.now()): Promise<NpcReply> {
    const persona = getPersona(npcId);
    if (!persona) return { ok: false, error: 'UNKNOWN_NPC' };
    const text = rawText.trim().slice(0, 200);
    if (!text) return { ok: false, error: 'EMPTY' };

    // limite par joueur : intervalle min + max/heure
    const win = this.windows.get(userId) ?? { stamps: [] };
    this.prune(now, win);
    const last = win.stamps[win.stamps.length - 1];
    if (last !== undefined && now - last < this.cfg.minIntervalMs) {
      this.windows.set(userId, win);
      return { ok: false, error: 'RATE' };
    }
    if (win.stamps.length >= this.cfg.maxPerHour) {
      this.windows.set(userId, win);
      return { ok: false, error: 'QUOTA' };
    }
    win.stamps.push(now);
    this.windows.set(userId, win);

    // LLM uniquement si activé + clé + quota ; sinon réplique locale
    const llm = await this.callLlm(persona, text, now);
    if (llm) return { ok: true, text: llm, generated: true };
    return { ok: true, text: localReply(persona, text).slice(0, this.cfg.maxReplyChars), generated: false };
  }
}

let singleton: NpcService | null = null;
export function getNpcService(): NpcService {
  if (!singleton) singleton = new NpcService();
  return singleton;
}
