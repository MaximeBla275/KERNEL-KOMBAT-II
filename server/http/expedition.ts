import type { Express } from 'express';
import { z } from 'zod';
import { adventureSaveSchema, type AdventureSave } from '../../src/shared/adventure.ts';
import { getUsers, saveUsersToDisk } from '../store/users.ts';
import { getAuthUser } from './auth.ts';

export interface ExpeditionRecord {
  revision: number;
  save: AdventureSave;
}

const write = z.strictObject({ revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER - 1), save: adventureSaveSchema });

// L’Expédition est simulée sur le client. Ce registre est privé et séparé des
// crédits, des grades du monde et des scores de duel calculés par le serveur.
export function registerExpeditionRoutes(app: Express) {
  app.get('/api/account/expedition', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.sendStatus(401);
    return res.json(user.expedition ?? { revision: 0, save: null });
  });
  app.put('/api/account/expedition', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.sendStatus(401);
    const parsed = write.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const { revision, save } = parsed.data;
    const current = user.expedition?.revision ?? 0;
    if (revision !== current) {
      // Un accusé de réception perdu ne doit pas faire passer un rejeu identique pour un conflit.
      if (user.expedition && JSON.stringify(user.expedition.save) === JSON.stringify(save)) return res.json(user.expedition);
      return res.status(409).json({ error: 'Cette partie a changé dans un autre onglet.' });
    }
    const expedition = { revision: current + 1, save };
    if (!saveUsersToDisk(getUsers().map(entry => entry === user ? { ...user, expedition } : entry))) return res.sendStatus(503);
    user.expedition = expedition;
    return res.json(expedition);
  });
}
