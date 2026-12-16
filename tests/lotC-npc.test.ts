// Lot C — PNJ : fiches versionnées, sécurité (pas de clé dans les logs/prompt), rate limit, quota, fallback.
import { describe, expect, it } from 'vitest';
import { PERSONAS, buildLlmMessages, getPersona, localReply } from '../src/shared/world/personas/index';
import { NpcService, loadNpcConfig, npcIsNearby, type NpcConfig } from '../server/npc/npcService';

const baseCfg: NpcConfig = {
  llmEnabled: false,
  apiKey: null,
  model: 'ministral-3b-2512',
  minIntervalMs: 5000,
  maxPerHour: 3,
  dailyQuota: 2,
  maxReplyChars: 240,
};

describe('lot C — personas versionnées', () => {
  it('Tux, Linus, Clippy présents avec version + fighterId câblé', () => {
    for (const id of ['tux', 'linus', 'clippy']) {
      const p = getPersona(id);
      expect(p).not.toBeNull();
      expect(p!.version).toMatch(/^v\d+$/);
      expect(['tux', 'linus', 'clippy']).toContain(p!.fighterId);
      expect(p!.fallbackReplies.length).toBeGreaterThanOrEqual(2);
      expect(p!.systemPrompt.length).toBeGreaterThan(20);
    }
    expect(Object.keys(PERSONAS).sort()).toEqual(['clippy', 'linus', 'tux']);
  });

  it('buildLlmMessages : uniquement le texte adressé + contexte public (pas de chat général, pas de clé)', () => {
    const p = getPersona('tux')!;
    const msgs = buildLlmMessages(p, 'Où est la borne ?');
    expect(msgs).toHaveLength(2);
    expect(msgs[0].role).toBe('system');
    expect(msgs[1]).toEqual({ role: 'user', content: 'Où est la borne ?' });
    expect(JSON.stringify(msgs)).not.toMatch(/MISTRAL_API_KEY|apiKey|Bearer/);
    // texte tronqué à 200
    expect(buildLlmMessages(p, 'x'.repeat(500))[1].content.length).toBe(200);
  });

  it('localReply : sujet reconnu (borne/duel) ou fallback, en français', () => {
    const clippy = getPersona('clippy')!;
    expect(localReply(clippy, 'où est la borne arcade ?')).toMatch(/borne/i);
    expect(localReply(clippy, '???', () => 0)).toBe(clippy.fallbackReplies[0]);
    for (const id of ['tux', 'linus', 'clippy']) {
      const r = localReply(getPersona(id)!, 'salut');
      expect(r.length).toBeGreaterThan(10);
      expect(r.length).toBeLessThanOrEqual(400);
    }
  });
});

describe('lot C — NpcService (sans appel payant)', () => {
  it('LLM désactivé par défaut : aucun fetch, réplique locale generated=false', async () => {
    let fetchCalls = 0;
    const svc = new NpcService({ ...baseCfg }, (async () => { fetchCalls++; throw new Error('no network in tests'); }) as typeof fetch);
    const r = await svc.talk('u1', 'tux', 'salut', 1000);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.generated).toBe(false);
    expect(fetchCalls).toBe(0);
  });

  it('config par défaut : NPC_LLM_ENABLED non posé -> désactivé, pas d’appel payant', () => {
    const cfg = loadNpcConfig({} as NodeJS.ProcessEnv);
    expect(cfg.llmEnabled).toBe(false);
    expect(cfg.apiKey).toBeNull();
    expect(cfg.model).toBe('ministral-3b-2512');
  });

  it('rate limit : 2e message à moins de 5 s -> RATE', async () => {
    const svc = new NpcService({ ...baseCfg });
    const r1 = await svc.talk('u1', 'tux', 'salut', 1000);
    const r2 = await svc.talk('u1', 'tux', 'encore', 2000);
    expect(r1.ok).toBe(true);
    expect(r2).toEqual({ ok: false, error: 'RATE' });
    const r3 = await svc.talk('u1', 'tux', 'après 5 s', 7000);
    expect(r3.ok).toBe(true);
  });

  it('quota par joueur : maxPerHour dépassé -> QUOTA', async () => {
    const svc = new NpcService({ ...baseCfg, maxPerHour: 2, minIntervalMs: 0 });
    expect((await svc.talk('u1', 'linus', 'a', 1000)).ok).toBe(true);
    expect((await svc.talk('u1', 'linus', 'b', 2000)).ok).toBe(true);
    expect((await svc.talk('u1', 'linus', 'c', 3000))).toEqual({ ok: false, error: 'QUOTA' });
  });

  it('npc inconnu -> UNKNOWN_NPC, texte vide -> EMPTY', async () => {
    const svc = new NpcService({ ...baseCfg });
    expect((await svc.talk('u1', 'personne', 'salut', 1000))).toEqual({ ok: false, error: 'UNKNOWN_NPC' });
    expect((await svc.talk('u1', 'tux', '   ', 1000))).toEqual({ ok: false, error: 'EMPTY' });
  });

  it('LLM activé + clé + quota : appelle Mistral avec le modèle 3B, n\'expose jamais la clé dans le corps', async () => {
    let seen: { url: string; headers: Record<string, string>; body: string } | null = null;
    const fakeFetch = (async (url: any, init: any) => {
      seen = { url: String(url), headers: init.headers, body: init.body };
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Bienvenue au salon, voyageur du noyau. ' + 'x'.repeat(500) } }] }),
      } as Response;
    }) as typeof fetch;
    const svc = new NpcService({ ...baseCfg, llmEnabled: true, apiKey: 'sk-test-secret-123', dailyQuota: 5 }, fakeFetch);
    const r = await svc.talk('u1', 'clippy', 'où jouer ?', 1000);
    expect(r.ok && r.generated).toBe(true);
    expect(r.ok && r.text.length).toBeLessThanOrEqual(240); // tronquée
    expect(seen!.url).toBe('https://api.mistral.ai/v1/chat/completions');
    expect(seen!.headers.Authorization).toBe('Bearer sk-test-secret-123');
    expect(JSON.parse(seen!.body).model).toBe('ministral-3b-2512');
    expect(seen!.body).not.toContain('sk-test-secret-123'); // la clé n'est que dans le header
    // quota global atteint -> fallback local, plus d'appel
    const svc2 = new NpcService({ ...baseCfg, llmEnabled: true, apiKey: 'sk-test-secret-123', dailyQuota: 1 }, fakeFetch);
    await svc2.talk('u1', 'tux', 'a', 1000);
    const callsBefore = JSON.stringify(seen);
    const r2 = await svc2.talk('u2', 'tux', 'b', 2000);
    expect(r2.ok && r2.generated).toBe(false);
    expect(JSON.stringify(seen)).toBe(callsBefore); // aucun nouvel appel après quota
  });

  it('panne API -> fallback local silencieux', async () => {
    const fakeFetch = (async () => { throw new Error('panne'); }) as typeof fetch;
    const svc = new NpcService({ ...baseCfg, llmEnabled: true, apiKey: 'sk-test' }, fakeFetch);
    const r = await svc.talk('u1', 'tux', 'salut', 1000);
    expect(r.ok && r.generated).toBe(false);
    expect(r.ok && r.text.length).toBeGreaterThan(5);
  });
});

describe('protections Mistral', () => {
  const key = 'key-test-not-a-real-secret';
  const cfg = { ...baseCfg, apiKey: key, llmEnabled: true, dailyQuota: 1 };

  it('impose le modèle, valide les limites et autorise un plafond à zéro', () => {
    const actual = loadNpcConfig({
      NPC_MODEL: 'autre-modele', NPC_MIN_INTERVAL_MS: '-1', NPC_MAX_PER_HOUR: 'NaN',
      NPC_DAILY_QUOTA: '0', NPC_MAX_REPLY_CHARS: 'Infinity',
    });
    expect(actual.model).toBe('ministral-3b-2512');
    expect(actual.minIntervalMs).toBe(5000);
    expect(actual.maxPerHour).toBe(12);
    expect(actual.dailyQuota).toBe(0);
    expect(actual.maxReplyChars).toBe(240);
  });

  it('réserve le quota avant une requête concurrente et compte les échecs', async () => {
    let calls = 0;
    let finish!: (response: Response) => void;
    const fakeFetch: typeof fetch = (url, init) => {
      calls++;
      expect(String(url)).toBe('https://api.mistral.ai/v1/chat/completions');
      expect(init?.redirect).toBe('error');
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Promise((resolve) => { finish = resolve; });
    };
    const svc = new NpcService(cfg, fakeFetch);
    const first = svc.talk('u1', 'tux', 'Où est la borne ?', 1000);
    expect(await svc.talk('u2', 'linus', 'Bonjour', 1000)).toMatchObject({ ok: true, generated: false });
    expect(calls).toBe(1);
    finish(new Response('', { status: 503 }));
    expect(await first).toMatchObject({ ok: true, generated: false });
    expect(await svc.talk('u3', 'clippy', 'Bonjour', 2000)).toMatchObject({ ok: true, generated: false });
    expect(calls).toBe(1);
  });

  it('ne transmet ni ne renvoie une clé reflétée', async () => {
    let calls = 0;
    const svc = new NpcService(cfg, async (_url, init) => {
      calls++;
      expect(String(init?.body)).not.toContain(key);
      return Response.json({ choices: [{ message: { content: key } }] });
    });
    const direct = await svc.talk('u1', 'linus', key, 1000);
    expect(JSON.stringify(direct)).not.toContain(key);
    expect(calls).toBe(0);
    const reflected = await svc.talk('u2', 'tux', 'Où est la borne ?', 2000);
    expect(reflected).toMatchObject({ ok: true, generated: false });
    expect(JSON.stringify(reflected)).not.toContain(key);
    expect(calls).toBe(1);
  });

  it('refuse un PNJ absent de la carte courante, inconnu ou hors de portée', () => {
    const npcs = [{ npcId: 'tux', x: 100, y: 120 }, { npcId: 'toString', x: 100, y: 120 }];
    expect(npcIsNearby({ x: 160, y: 120 }, npcs, 'tux')).toBe(true);
    expect(npcIsNearby({ x: 190, y: 120 }, npcs, 'tux')).toBe(false);
    expect(npcIsNearby({ x: 100, y: 120 }, [], 'tux')).toBe(false);
    expect(npcIsNearby({ x: 100, y: 120 }, npcs, 'toString')).toBe(false);
  });
});
