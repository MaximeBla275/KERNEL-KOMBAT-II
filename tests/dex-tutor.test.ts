import { expect, it, vi } from 'vitest';
import { DEX_CARDS } from '../src/shared/commandDexCatalog';
import { buildDexMessages, detectDexIntent, isDexIntent, localDexReply } from '../src/shared/dexTutor';
import { loadNpcConfig, NpcService } from '../server/npc/npcService';

const card = DEX_CARDS.find(entry => entry.id === 'atelier:macos-version')!;

it('ne transforme la question libre qu’en quatre demandes sûres', () => {
  expect(detectDexIntent('À quoi sert cette option ?')).toBe('options');
  expect(detectDexIntent('Un exemple ?')).toBe('example');
  expect(detectDexIntent('Quel est le piège ?')).toBe('mistake');
  expect(detectDexIntent('À quoi ça sert ?')).toBe('explain');
  expect(detectDexIntent('Autre sujet')).toBeNull();
  expect(isDexIntent('__proto__')).toBe(false);
  expect(buildDexMessages(card, 'example')[1].content).toContain('sw_vers -productVersion');
  expect(localDexReply(card, 'example')).toContain('sw_vers -productVersion');
});

it('emploie le Mistral serveur seulement après activation, avec plafond partagé et aucun outil', async () => {
  const mock = vi.fn(async (_url: string, _args: RequestInit) => new Response(JSON.stringify({
    choices: [{ message: { content: 'Affiche le numéro de version.' } }],
  })));
  const cfg = loadNpcConfig({ MISTRAL_API_KEY: 'test-cle-synthetique', NPC_LLM_ENABLED: 'true', NPC_DAILY_QUOTA: '1' });
  const messages = buildDexMessages(card, 'explain');
  expect(await new NpcService(cfg, mock as typeof fetch).explainDex('joueur-a', messages)).toBeNull();
  expect(mock).not.toHaveBeenCalled();
  const active = new NpcService({ ...cfg, dexEnabled: true }, mock as typeof fetch);
  expect(await active.explainDex('joueur-a', messages)).toBe('Affiche le numéro de version.');
  expect(await active.talk('joueur-b', 'tux', 'Salut')).toMatchObject({ generated: false });
  expect(mock).toHaveBeenCalledTimes(1);
  const [url, init] = mock.mock.calls[0];
  expect(url).toBe('https://api.mistral.ai/v1/chat/completions');
  expect(init.redirect).toBe('error');
  expect(init.signal).toBeDefined();
  const body = JSON.parse(String(init.body));
  expect(body).toMatchObject({ messages, max_tokens: 120 });
  expect(body).not.toHaveProperty('tools');
  expect(JSON.stringify(body)).not.toContain('test-cle-synthetique');
});
