// Choix d'un nouveau pseudo après un renommage forcé par la modération (docs/MODERATION.md § 3).
import type { Express } from 'express';
import { z } from 'zod';
import { t } from '../../src/shared/content/i18n.ts';
import { getAuthUser } from '../http/auth.ts';
import { getUsers, saveUsersToDisk, type StoredUser } from '../store/users.ts';
import { usernameProblem, usernameTaken } from './names.ts';
import { refreshState } from './service.ts';
import { eachTransport } from './transports.ts';

const RenameBody = z.strictObject({ username: z.string().trim().regex(/^[a-zA-Z0-9_-]{3,18}$/) });

export function registerModerationRoutes(app: Express): void {
  app.post('/api/account/username', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    if (user.renamedFrom === undefined) return res.status(403).json({ error: t('auth.rename_not_needed') });
    const body = RenameBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: t('auth.name_format') });
    const { username } = body.data;
    const now = Date.now();
    if (usernameTaken(username, user)) return res.status(409).json({ error: t('auth.name_taken') });
    const problem = usernameProblem(username, now);
    if (problem) return res.status(400).json({ error: problem });

    const renamed: StoredUser = { ...user, username, displayName: username, renamedFrom: undefined };
    if (!saveUsersToDisk(getUsers().map((entry) => entry === user ? renamed : entry))) {
      return res.status(503).json({ error: t('mod.not_saved') });
    }
    Object.assign(user, renamed);
    for (const transport of eachTransport()) transport.renamed(user);
    refreshState(user, now);
    return res.json({ username });
  });
}
