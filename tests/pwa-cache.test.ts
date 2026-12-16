import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'vitest';

const origin = 'https://jeu.test';
const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

function worker() {
  const handlers: Record<string, (event: any) => void> = {};
  const data = new Map<string, Response>();
  const deleted: string[] = [];
  const requested: { url: string; cache?: string }[] = [];
  let network: () => Response | Promise<Response> = () => new Response('neuf');
  const cache = {
    match: async (req: Request | string) => data.get(typeof req === 'string' ? req : req.url)?.clone(),
    put: async (req: Request, response: Response) => { data.set(req.url, response); },
    addAll: async () => {},
  };
  runInNewContext(source, {
    URL, Request, Response,
    self: {
      location: { origin },
      addEventListener: (type: string, handler: (event: any) => void) => { handlers[type] = handler; },
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
    },
    caches: {
      open: async () => cache,
      keys: async () => ['kk2-shell-v1', 'cache-autre-app'],
      delete: async (key: string) => { deleted.push(key); },
    },
    fetch: async (req: Request, options?: { cache?: string }) => {
      requested.push({ url: req.url, cache: options?.cache });
      return network();
    },
  });
  async function fire(type: string, request?: Request) {
    const pending: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    handlers[type]({
      request,
      waitUntil: (p: Promise<unknown>) => pending.push(p),
      respondWith: (p: Promise<Response>) => { response = p; },
    });
    const result = await response;
    await Promise.all(pending);
    return result;
  }
  return {
    fire, data, deleted, requested,
    setNetwork: (f: typeof network) => { network = f; },
    get: (path: string, init?: RequestInit) => fire('fetch', new Request(new URL(path, origin), init)),
    seed: (path: string, text: string) => data.set(new URL(path, origin).href, new Response(text)),
  };
}

test('le réseau remplace l’ancien accueil et l’ancienne carte, même s’ils sont déjà en cache', async () => {
  const w = worker();
  for (const path of ['/', '/assets/maps/hall.tmj']) {
    w.seed(path, 'ancien');
    assert.equal(await (await w.get(path))?.text(), 'neuf');
    assert.equal(await w.data.get(origin + path)?.text(), 'neuf');
  }
  assert.deepEqual(w.requested.map((r) => r.cache), ['no-cache', 'no-cache']);
});

test('en panne réseau le shell reste disponible, sans masquer une erreur HTTP en ligne', async () => {
  const w = worker();
  w.seed('/', 'hors ligne');
  w.setNetwork(() => { throw new Error('hors réseau'); });
  assert.equal(await (await w.get('/?mode=solo'))?.text(), 'hors ligne');
  assert.equal((await w.get('/mentions-legales.html'))?.status, 503);
  w.setNetwork(() => new Response('proxy', { status: 502 }));
  assert.equal((await w.get('/'))?.status, 502);
});

test('les bundles avec hash sont servis du cache, pas les ressources privées', async () => {
  const w = worker();
  w.seed('/assets/index-IjUfmewi.js', 'bundle');
  assert.equal(await (await w.get('/assets/index-IjUfmewi.js'))?.text(), 'bundle');
  assert.equal(await w.get('/api/auth/me'), undefined);
  assert.equal(await w.get('/ws'), undefined);
  assert.equal(await w.get('https://autre.test/assets/image.png'), undefined);
  assert.equal(await w.get('/assets/image.png', { headers: { Authorization: 'Bearer test' } }), undefined);
  assert.equal(w.requested.length, 0);
});

test('les réponses privées, no-store et les redirections ne sont pas mémorisées', async () => {
  const w = worker();
  for (const [i, response] of [
    new Response('non', { headers: { 'cache-control': 'private' } }),
    new Response('non', { headers: { 'cache-control': 'no-store' } }),
    Object.defineProperty(new Response('non'), 'redirected', { value: true }),
  ].entries()) {
    w.setNetwork(() => response);
    const path = '/assets/demo-' + i + '.png';
    assert.equal((await w.get(path))?.status, 200);
    assert.equal(w.data.has(origin + path), false);
  }
});

test('la migration supprime seulement les anciennes versions du cache du jeu', async () => {
  const w = worker();
  await w.fire('activate');
  assert.deepEqual(w.deleted, ['kk2-shell-v1']);
});
