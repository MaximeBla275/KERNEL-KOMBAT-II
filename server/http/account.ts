// « Mon compte » : récupération, mot de passe, export et suppression (docs/DONNEES_PERSONNELLES.md § 3-4).
import type { Express, Request, RequestHandler, Response } from 'express';
import { t } from '../../src/shared/content/i18n.ts';
import { DELETE_CONFIRMATION } from '../../src/shared/account.ts';
import { closeWorldSockets } from '../net/worldWs.ts';
import { banMessage } from '../moderation/service.ts';
import { clients, forgetChat } from '../net/state.ts';
import { getWorld } from '../world/world.ts';
import { consumeRecoveryCode, createRecovery } from '../store/recovery.ts';
import { DELETION_GRACE_MS, purgeDeletedAccounts } from '../store/deletion.ts';
import { getUsers, hashPassword, saveUsersToDisk, sanitizeText, signToken, verifyPassword, type StoredUser } from '../store/users.ts';
import { LoginGuard } from './loginGuard.ts';

export interface AccountRouteDeps {
  rateLimit: RequestHandler;
  guard: LoginGuard;
  getAuthUser: (req: Request) => StoredUser | null;
  toProfile: (user: StoredUser) => unknown;
}

export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 8 && value.length <= 64;
}

/** Enregistre la modification d'un compte ; la mémoire ne change que si le disque a accepté. */
export function updateUser(user: StoredUser, patch: Partial<StoredUser>): boolean {
  const updated = { ...user, ...patch };
  if (!saveUsersToDisk(getUsers().map((entry) => (entry === user ? updated : entry)))) return false;
  Object.assign(user, updated);
  return true;
}

function closeUserSockets(userId: string): void {
  closeWorldSockets(userId);
  for (const [ws, client] of clients) if (client.userId === userId) ws.terminate();
}

/** Liste explicite : un futur champ privé n'est jamais exporté par accident. */
export function exportAccount(user: StoredUser, now: number) {
  return {
    exportedAt: new Date(now).toISOString(),
    account: {
      id: user.id, username: user.username, createdAt: new Date(user.createdAt).toISOString(),
      displayName: user.displayName, playerAvatarId: user.playerAvatarId, avatarId: user.avatarId,
      title: user.title, bio: user.bio, color: user.color, preferredShell: user.preferredShell,
      trainingSystems: user.trainingSystems ?? [],
    },
    settings: user.accountSettings ?? null,
    stats: { wins: user.wins, losses: user.losses, commandsRun: user.commandsRun },
    recentTableMatches: (user.recentTableMatches ?? []).map(({ opponentId: _private, ...match }) => match),
    progress: {
      expedition: user.expedition ?? null, inventory: user.food ?? null,
      grades: user.gradeProgress ?? null, huntWinsAt: user.huntWinsAt ?? {},
    },
  };
}

export function registerAccountRoutes(app: Express, { rateLimit, guard, getAuthUser, toProfile }: AccountRouteDeps): void {
  // Compteur à part, par identifiant : les essais d'un inconnu sur la page de connexion
  // ne doivent pas empêcher le propriétaire, déjà connecté, de protéger son compte.
  const ownerGuard = new LoginGuard();
  const tooMany = (res: Response, minutes: number) => res.status(429).json({ error: t('auth.too_many', { n: minutes }) });
  const notSaved = (res: Response) => res.status(503).json({ error: t('account.not_saved') });

  /** Session valide ET mot de passe retapé : une session volée ne suffit pas pour ces actions. */
  function confirmOwner(req: Request, res: Response): StoredUser | null {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Non authentifié' });
      return null;
    }
    const now = Date.now();
    const wait = ownerGuard.waitMinutes(user.id, now);
    if (wait > 0) {
      tooMany(res, wait);
      return null;
    }
    const password = req.body?.password;
    if (typeof password !== 'string' || password.length > 64 || !verifyPassword(password, user.passwordHash)) {
      ownerGuard.fail(user.id, now);
      res.status(403).json({ error: t('account.wrong_password') });
      return null;
    }
    ownerGuard.succeed(user.id);
    return user;
  }

  app.post('/api/auth/recover', rateLimit, (req, res) => {
    res.set('Cache-Control', 'no-store');
    const now = Date.now();
    purgeDeletedAccounts(now);
    const username = sanitizeText(req.body?.username, 18);
    // Un mauvais code compte comme un échec de connexion, mais un compte bloqué reste récupérable :
    // sinon n'importe qui pourrait priver le propriétaire de ses codes. La limite par IP suffit ici.
    if (!validPassword(req.body?.newPassword)) return res.status(400).json({ error: t('account.password_length') });
    const user = getUsers().find((u) => u.username.toLowerCase() === username.toLowerCase());
    const recovery = consumeRecoveryCode(user?.recovery, req.body?.code);
    if (!user || !recovery) {
      guard.fail(username, now);
      return res.status(401).json({ error: t('account.bad_recovery') });
    }
    // Même règle qu'à la connexion ; le code n'est pas consommé.
    const banned = banMessage(user.id, now);
    if (banned) return res.status(403).json({ error: banned });
    const restored = user.deletionRequestedAt !== undefined;
    const saved = updateUser(user, {
      recovery, passwordHash: hashPassword(req.body.newPassword),
      sessionVersion: (user.sessionVersion ?? 0) + 1, deletionRequestedAt: undefined,
    });
    if (!saved) return notSaved(res);
    guard.succeed(username);
    closeUserSockets(user.id);
    return res.json({ token: signToken(user.id), user: toProfile(user), recoveryCodesLeft: recovery.hashes.length, ...(restored ? { restored } : {}) });
  });

  app.post('/api/account/recovery-codes', rateLimit, (req, res) => {
    const user = confirmOwner(req, res);
    if (!user) return;
    const { codes, stored } = createRecovery();
    if (!updateUser(user, { recovery: stored })) return notSaved(res);
    return res.json({ recoveryCodes: codes });
  });

  app.post('/api/account/password', rateLimit, (req, res) => {
    if (!validPassword(req.body?.newPassword)) {
      res.set('Cache-Control', 'no-store');
      return res.status(400).json({ error: t('account.password_length') });
    }
    const user = confirmOwner(req, res);
    if (!user) return;
    const saved = updateUser(user, {
      passwordHash: hashPassword(req.body.newPassword), sessionVersion: (user.sessionVersion ?? 0) + 1,
    });
    if (!saved) return notSaved(res);
    closeUserSockets(user.id); // les autres appareils doivent se reconnecter
    return res.json({ token: signToken(user.id) });
  });

  app.get('/api/account/export', rateLimit, (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    return res.json(exportAccount(user, Date.now()));
  });

  app.delete('/api/account', rateLimit, (req, res) => {
    if (req.body?.confirmation !== DELETE_CONFIRMATION) {
      res.set('Cache-Control', 'no-store');
      return res.status(400).json({ error: t('account.delete_confirm_error', { commande: DELETE_CONFIRMATION }) });
    }
    const user = confirmOwner(req, res);
    if (!user) return;
    const now = Date.now();
    const saved = updateUser(user, { deletionRequestedAt: now, sessionVersion: (user.sessionVersion ?? 0) + 1 });
    if (!saved) return notSaved(res);
    closeUserSockets(user.id);
    getWorld().forgetChat(user.id);
    forgetChat(user.id, user.username);
    return res.json({ erasedAt: now + DELETION_GRACE_MS });
  });
}
