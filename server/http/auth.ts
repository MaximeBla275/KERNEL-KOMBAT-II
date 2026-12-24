import { parseAccountSettings } from '../../src/shared/accountSettings.ts';
import { DEX_CARDS } from '../../src/shared/commandDexCatalog.ts';
import { buildDexMessages, isDexIntent, localDexReply } from '../../src/shared/dexTutor.ts';
import { getNpcService } from '../npc/npcService.ts';
import { isTrainingSystem, normalizeTrainingSystems } from '../../src/shared/trainingAffinities.ts';
// Routes HTTP d'authentification et de profil (v1) + limiteur de débit par IP.
import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import { CHAT_COLORS } from '../../src/types/multiplayer.ts';
import type { FighterId, ShellPack } from '../../src/types/game.ts';
import { getLobbySnapshot } from '../net/battle.ts';
import { broadcast, lobbyPlayers } from '../net/state.ts';
import {
  getUsers,
  hashPassword,
  normalizeShellPack,
  sanitizeText,
  saveUsersToDisk,
  signToken,
  toPublicProfile,
  VALID_AVATARS,
  VALID_SHELLS,
  verifyPassword,
  verifyToken,
  type StoredUser,
} from '../store/users.ts';
import { normalizeDisplayName, normalizePlayerAvatarId } from '../../src/shared/playerAvatars.ts';
import { refreshWorldUser } from '../net/worldWs.ts';
import { t } from '../../src/shared/content/i18n.ts';
import { registerAccountRoutes, updateUser } from './account.ts';
import { LoginGuard } from './loginGuard.ts';
import { createRecovery } from '../store/recovery.ts';
import { purgeDeletedAccounts } from '../store/deletion.ts';
import { displayNameProblem, profileTextProblem, usernameProblem, usernameTaken } from '../moderation/names.ts';
import { createRateLimit } from '../moderation/rateLimit.ts';
import { banMessage, recordLogin } from '../moderation/service.ts';
import { activeMute } from '../moderation/store.ts';
import { canSignUp, recordSignUp } from '../moderation/signupLimit.ts';

export function getAuthUser(req: Request): StoredUser | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const uid = verifyToken(token);
  if (!uid || banMessage(uid, Date.now())) return null; // un banni ne garde aucun accès avec son ancien jeton
  return getUsers().find((u) => u.id === uid) ?? null;
}

function toAuthenticatedProfile(user: StoredUser) {
  return { ...toPublicProfile(user), trainingSystems: normalizeTrainingSystems(user.trainingSystems), accountSettings: parseAccountSettings(user.accountSettings) };
}

export function registerAuthRoutes(app: Express): void {
  // Simple in-memory rate limiter for auth routes
  const guard = new LoginGuard();
  const authAttempts = new Map<string, { count: number; resetAt: number }>();
  // Purge des entrées expirées toutes les minutes (évite une fuite mémoire lente).
  setInterval(() => {
    const now = Date.now();
    for (const [ip, rec] of authAttempts.entries()) {
      if (rec.resetAt < now) authAttempts.delete(ip);
    }
    guard.sweep(now);
  }, 60_000).unref();
  const authRateLimit = (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const rec = authAttempts.get(ip);
    if (!rec || rec.resetAt < now) {
      authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (rec.count >= 25) {
      return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 1 minute.' });
    }
    rec.count += 1;
    return next();
  };

  registerAccountRoutes(app, { rateLimit: authRateLimit, guard, getAuthUser, toProfile: toAuthenticatedProfile });

  // Register account (Username + Password + Character Sheet)
  app.post('/api/auth/register', authRateLimit, (req, res) => {
    const username = sanitizeText(req.body?.username, 18);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const avatarId: FighterId = VALID_AVATARS.has(req.body?.avatarId) ? req.body.avatarId : 'linus';
    const title = sanitizeText(req.body?.title, 28) || 'Sysadmin';
    const bio = sanitizeText(req.body?.bio, 100) || 'Prêt pour le terminal.';
    const color =
      typeof req.body?.color === 'string' && CHAT_COLORS.includes(req.body.color)
        ? req.body.color
        : CHAT_COLORS[Math.floor(Math.random() * CHAT_COLORS.length)];
    const preferredShell: ShellPack = normalizeShellPack(req.body?.preferredShell, avatarId);
    // Nom du personnage (affichage salon/chat, jamais pour l'auth) + avatar de salon
    const displayName = normalizeDisplayName(req.body?.displayName, username);
    const playerAvatarId = normalizePlayerAvatarId(req.body?.playerAvatarId);

    if (!/^[a-zA-Z0-9_-]{3,18}$/.test(username)) {
      return res.status(400).json({
        error: 'Le nom doit contenir entre 3 et 18 caractères (lettres, chiffres, _ ou -).',
      });
    }
    if (password.length < 8 || password.length > 64) {
      return res.status(400).json({
        error: 'Le mot de passe doit contenir entre 8 et 64 caractères.',
      });
    }
    purgeDeletedAccounts(Date.now()); // libère d'abord les pseudos des comptes effacés
    if (usernameTaken(username)) {
      return res.status(409).json({ error: 'Ce nom d\'utilisateur est déjà pris.' });
    }
    const now = Date.now();
    const problem = usernameProblem(username, now)
      ?? (displayName === username ? null : displayNameProblem(displayName, now))
      ?? profileTextProblem(title, now) ?? profileTextProblem(bio, now);
    if (problem) return res.status(400).json({ error: problem });
    if (req.body?.rulesAccepted !== true) {
      return res.status(400).json({ error: t('conduct.required') });
    }
    if (!canSignUp(req.ip, now)) {
      return res.status(429).json({ error: t('auth.signup_limit') });
    }

    const { codes: recoveryCodes, stored: recovery } = createRecovery();
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      username,
      passwordHash: hashPassword(password),
      avatarId,
      title,
      bio,
      color,
      preferredShell,
      wins: 0,
      losses: 0,
      commandsRun: 0,
      createdAt: now,
      displayName,
      playerAvatarId,
      recovery,
      rulesAcceptedAt: now,
      lastLoginAt: now,
    };
    if (!saveUsersToDisk([...getUsers(), newUser])) {
      return res.status(503).json({ error: 'Le compte n’a pas été enregistré. Réessaie plus tard.' });
    }
    getUsers().push(newUser);
    recordSignUp(req.ip, now);

    const token = signToken(newUser.id);
    // Seule occasion de lire les codes en clair : le serveur n'en garde que l'empreinte.
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ token, user: toAuthenticatedProfile(newUser), recoveryCodes });
  });

  // Login with Username + Password
  app.post('/api/auth/login', authRateLimit, (req, res) => {
    const username = sanitizeText(req.body?.username, 18);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const now = Date.now();
    const wait = guard.waitMinutes(username, now);
    if (wait > 0) return res.status(429).json({ error: t('auth.too_many', { n: wait }) });
    purgeDeletedAccounts(now);
    const named = (name: string | undefined) => name?.toLowerCase() === username.toLowerCase();
    // Après un renommage forcé, l'ancien pseudo sert encore à se connecter pour en choisir un autre.
    const user = getUsers().find((u) => named(u.username)) ?? getUsers().find((u) => named(u.renamedFrom));
    if (!user || !verifyPassword(password, user.passwordHash)) {
      guard.fail(username, now);
      return res.status(401).json({ error: 'Nom d\'utilisateur ou mot de passe incorrect.' });
    }
    guard.succeed(username);
    // Après le mot de passe seulement : la suspension d'un compte ne regarde que son titulaire.
    const banned = banMessage(user.id, now);
    if (banned) return res.status(403).json({ error: banned });
    // Se reconnecter dans les 7 jours annule la suppression demandée.
    const restored = user.deletionRequestedAt !== undefined;
    if (restored && !updateUser(user, { deletionRequestedAt: undefined })) {
      return res.status(503).json({ error: t('account.not_saved') });
    }
    recordLogin(user, now);
    const token = signToken(user.id);
    return res.json({ token, user: toAuthenticatedProfile(user), ...(restored ? { restored } : {}) });
  });

  // Current profile
  app.get('/api/auth/me', (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    res.set('Cache-Control', 'no-store');
    return res.json({ user: toAuthenticatedProfile(user), recentTableMatches: (user.recentTableMatches ?? []).map(({ opponentId: _private, ...match }) => match),
      recoveryCodesLeft: user.recovery?.hashes.length ?? 0 });
  });

  app.post('/api/commande-dex/expliquer', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    const { cardId, intent } = req.body ?? {};
    const card = typeof cardId === 'string' && DEX_CARDS.find(entry => entry.id === cardId);
    if (!card || !isDexIntent(intent) || Object.keys(req.body ?? {}).length !== 2) {
      return res.status(400).json({ error: 'Fiche ou question inconnue.' });
    }
    const answer = await getNpcService().explainDex(user.id, buildDexMessages(card, intent));
    return res.json({ text: answer ?? localDexReply(card, intent), generated: Boolean(answer) });
  });

  // Les réglages de confort et de solo sont privés au compte, pas aux autres joueurs.
  app.put('/api/account/settings', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    const accountSettings = parseAccountSettings(req.body);
    if (!accountSettings) return res.status(400).json({ error: 'Réglages invalides.' });
    if (!saveUsersToDisk(getUsers().map(entry => entry === user ? { ...user, accountSettings } : entry))) {
      return res.status(503).json({ error: 'Réglages non enregistrés. Réessaie plus tard.' });
    }
    user.accountSettings = accountSettings;
    return res.json(accountSettings);
  });

  const profileEdits = createRateLimit(15, 60_000);
  const nameChanges = createRateLimit(3, 10 * 60_000);

  // Update Character Sheet & Avatar
  app.patch('/api/profile', (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    const now = Date.now();
    if (!profileEdits.allowed(user.id, now)) return res.status(429).json({ error: t('mod.profile_limit') });
    profileEdits.record(user.id, now);

    const updated = { ...user };
    const trainingSystems: unknown = req.body?.trainingSystems;
    if (trainingSystems !== undefined) {
      if (!Array.isArray(trainingSystems) || trainingSystems.length > 12 || !trainingSystems.every(isTrainingSystem)) {
        return res.status(400).json({ error: 'Affinités système invalides.' });
      }
      updated.trainingSystems = normalizeTrainingSystems(trainingSystems);
    }
    if (VALID_AVATARS.has(req.body?.avatarId)) updated.avatarId = req.body.avatarId;
    if (typeof req.body?.displayName === 'string') {
      updated.displayName = normalizeDisplayName(req.body.displayName, user.username);
    }
    if (typeof req.body?.playerAvatarId === 'string') {
      updated.playerAvatarId = normalizePlayerAvatarId(req.body.playerAvatarId);
    }
    if (typeof req.body?.title === 'string') updated.title = sanitizeText(req.body.title, 28) || 'Sysadmin';
    if (typeof req.body?.bio === 'string') updated.bio = sanitizeText(req.body.bio, 100);
    if (typeof req.body?.color === 'string' && CHAT_COLORS.includes(req.body.color)) {
      updated.color = req.body.color;
    }
    if (VALID_SHELLS.has(req.body?.preferredShell)) updated.preferredShell = req.body.preferredShell;
    // Un nom ou un titre s'affiche chez toute la salle : ce serait un moyen d'écrire malgré le muet.
    const renamed = updated.displayName !== (user.displayName ?? user.username);
    if ((renamed || updated.title !== user.title || updated.bio !== user.bio)
      && (user.renamedFrom !== undefined || activeMute(user.id, now))) {
      return res.status(403).json({ error: t(user.renamedFrom !== undefined ? 'mod.profile_rename_first' : 'mod.profile_muted') });
    }
    if (renamed && !nameChanges.allowed(user.id, now)) return res.status(429).json({ error: t('mod.name_limit') });
    // Seuls les textes modifiés sont contrôlés : un ancien profil reste enregistrable.
    const problem = (renamed && updated.displayName !== user.username
      ? displayNameProblem(updated.displayName ?? '', now, user) : null)
      ?? (updated.title !== user.title ? profileTextProblem(updated.title, now) : null)
      ?? (updated.bio !== user.bio ? profileTextProblem(updated.bio, now) : null);
    if (problem) return res.status(400).json({ error: problem });

    if (!saveUsersToDisk(getUsers().map((entry) => entry === user ? updated : entry))) {
      return res.status(503).json({ error: 'Le profil n’a pas été enregistré. Réessaie plus tard.' });
    }
    Object.assign(user, updated);
    if (renamed) nameChanges.record(user.id, now);

    // Update live lobby sprite immediately!
    const live = lobbyPlayers.get(user.id);
    if (live) {
      live.avatarId = user.avatarId;
      live.title = user.title;
      live.color = user.color;
      live.preferredShell = user.preferredShell;
      broadcast('lobby:snapshot', getLobbySnapshot());
    }
    // Propage nom du personnage + avatar de salon vers le salon v2 (monde) s'il est connecté
    refreshWorldUser(user);

    return res.json({ user: toAuthenticatedProfile(user) });
  });


}
