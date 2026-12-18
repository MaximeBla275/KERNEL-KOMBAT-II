import type { Express } from 'express';
import { z } from 'zod';
import { getAuthUser } from './auth.ts';
import { getUsers, saveUsersToDisk } from '../store/users.ts';
import { getWorld } from '../world/world.ts';
import { isHuntActive } from '../world/huntActivity.ts';
import { consumeFood, applyFood, isFoodId, nearFood, startFood, type FoodId } from '../../src/shared/world/food.ts';

const point = z.string().regex(/^[a-z0-9-]{1,48}$/);
const input = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('acheter'), point, item: z.custom<FoodId>(isFoodId) }),
  z.strictObject({ kind: z.literal('vendre'), point, item: z.custom<FoodId>(isFoodId) }),
  z.strictObject({ kind: z.literal('ramasser'), point }),
  z.strictObject({ kind: z.literal('consommer'), item: z.custom<FoodId>(isFoodId) }),
]);

export function registerFoodRoutes(app: Express) {
  app.get('/api/food', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    return user ? res.json(user.food ?? startFood()) : res.status(401).json({ error: 'Connecte-toi au monde.' });
  });

  app.post('/api/food', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Connecte-toi au monde.' });
    const parsed = input.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Action invalide.' });
    const world = getWorld();
    const player = world.getPlayer(user.id);
    const action = parsed.data;
    let next;
    if (action.kind === 'consommer') {
      if (!player || player.seat || isHuntActive(user.id)) return res.status(409).json({ error: 'Tu peux te soigner uniquement hors combat.' });
      next = consumeFood(user.food ?? startFood(), action.item);
    } else {
      const target = player && world.mapOf(player.roomId).food?.find(p => p.id === action.point);
      if (!player || player.seat || !target || !nearFood(player, target)) {
        return res.status(409).json({ error: 'Approche-toi de l’objet et reste debout.' });
      }
      next = applyFood(user.food ?? startFood(), target, action);
    }
    if (typeof next === 'string') return res.status(409).json({ error: next });
    // Aucun await entre validation et sauvegarde : solde, quantités et ramassage
    // sont une seule transaction dans le stockage atomique du processus.
    if (!saveUsersToDisk(getUsers().map(entry => entry === user ? { ...user, food: next } : entry))) {
      return res.status(503).json({ error: 'Inventaire non enregistré. Réessaie plus tard.' });
    }
    user.food = next;
    return res.json(next);
  });
}
