import { z } from 'zod';
import { normalizeKeymap } from './controls/localKeymap';
import type { GameSettings } from '../types/game';

const shell = z.enum(['linux', 'linux_turbo', 'windows', 'windows_turbo']);
export const accountSettingsSchema = z.strictObject({
  settings: z.strictObject({
    shellPack: shell, p1Shell: shell, p2Shell: shell,
    gameSpeed: z.union([z.literal(1), z.literal(1.25), z.literal(1.5)]),
    maxChain: z.union([z.literal(2), z.literal(3), z.literal(99)]),
    roundTimeSec: z.union([z.literal(60), z.literal(99), z.literal(0)]),
    baseHp: z.union([z.literal(100), z.literal(140), z.literal(200)]),
    difficulty: z.enum(['intern', 'sysadmin', 'guru']),
    musicEnabled: z.boolean(), sfxEnabled: z.boolean(),
    musicVolume: z.number().min(0).max(1), sfxVolume: z.number().min(0).max(1),
    musicVariant: z.enum(['a', 'b', 'alternate']).optional(),
    crtScanlines: z.boolean(), autoAssist: z.boolean(),
    localKeymap: z.strictObject({ p1: z.array(z.string().max(40)).max(80), p2: z.array(z.string().max(40)).max(80) }).optional(),
  }),
  audioEnabled: z.boolean(),
});
export interface AccountSettings { settings: GameSettings; audioEnabled: boolean }
export function parseAccountSettings(raw: unknown): AccountSettings | undefined {
  const result = accountSettingsSchema.safeParse(raw);
  if (!result.success) return undefined;
  return { ...result.data, settings: { ...result.data.settings, localKeymap: normalizeKeymap(result.data.settings.localKeymap) } };
}
