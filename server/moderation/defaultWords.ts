// Liste de départ, utilisée tant que DATA_DIR/moderation/words.txt n'existe pas.
// Volontairement courte : des mots qui n'ont pas d'usage innocent dans un jeu de sysadmins.
// Absents exprès : « con » (périphérique Windows), « retard », « bite », « cul », « rape ».
export const DEFAULT_FORBIDDEN_WORDS: readonly string[] = [
  '*connard*', '*connass*', '*encule*', 'salope', 'salopard', 'salaud', 'pute', 'fdp', 'ntm', 'nique', 'niquer',
  'batard', 'enfoire', 'pede', 'gouine', '*bougnoul*', 'youpin', 'negre', '*nigger*', 'nigga', '*faggot*',
  'nazi', '*hitler*', '*pedophil*', 'porno', 'porn', '*fuck*', 'bitch', 'cunt', 'whore', 'slut',
];
