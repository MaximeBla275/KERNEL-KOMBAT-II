// Motifs de signalement (docs/MODERATION.md § 2).
import { foldText } from './textFilter.ts';

export const REPORT_REASONS = ['insultes', 'triche', 'pseudo', 'spam', 'autre'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_DETAILS_MAX = 100;
export const REPORT_CONTEXT_SIZE = 20;

/** Motif tapé dans `/report` : le premier mot choisit la catégorie, le texte entier est gardé. */
export function reportReasonFrom(text: string): ReportReason {
  const first = foldText(text).trim().split(/\s+/)[0] ?? '';
  return REPORT_REASONS.find((reason) => first === reason || `${first}s` === reason) ?? 'autre';
}
