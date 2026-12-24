// Détection d'adresses web dans le chat (docs/MODERATION.md § 5), sans confondre avec les
// chemins et fichiers dont on parle tout le temps ici : `ls /var/log`, `systemd.service`, `main.py`.

const SURE_TLDS = 'com|net|org|fr|io|gg|eu|xyz|info|biz|online|site|website|shop|store|club|live|tv|ru|cn|click|'
  + 'tk|dev|co|ly|gd|tech|cloud|vip|icu|page|games|stream|chat|space|fun|gouv\\.fr';
// Aussi une extension de fichier, une unité systemd ou un mot courant : lien seulement avec `/chemin` ou `:port`.
const UNSURE_TLDS = 'sh|md|py|rs|pl|zip|mov|app|link|me|to|it|es|de|be|ch|ca|us|uk|pw|ws|so|ai|im|is|in|at|la|cc|tl|id|top|pro|win|ml|ga|cf|gq|su|nl|pt|jp|br';

const LABEL = '[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?';
const HOST = `(?<![\\p{L}\\p{N}._-])(?:${LABEL}\\.)+`;
const SCHEME = /(?:^|[^a-z])(?:h[tx]{2}ps?|ftp|wss?):\/{1,2}|^\/\/[\p{L}\p{N}-]+\./iu;
const WWW = /(?:^|[^\p{L}\p{N}])www\d?\.[\p{L}\p{N}-]+\.\p{L}{2,}/iu;
const SURE = new RegExp(`${HOST}(?:${SURE_TLDS})(?![\\p{L}\\p{N}_-]|\\.[\\p{L}\\p{N}])`, 'iu');
const UNSURE = new RegExp(`${HOST}(?:${UNSURE_TLDS})(?::\\d+)?/[\\p{L}\\p{N}]`, 'iu');
// Termes techniques qui ressemblent à un domaine : technologies, registres d'images, sélecteurs
// syslog, filtres Wireshark. Un domaine plus long (`docker.io.exemple.com`) n'en profite pas.
const NOT_LINKS = new RegExp('(?<![\\p{L}\\p{N}._-])(?:(?:asp|vb|ado|ml)\\.net|(?:docker|quay|ghcr|gcr|socket|java)\\.io'
  + '|(?:auth|authpriv|cron|daemon|kern|lpr|mail|news|syslog|user|uucp|local[0-7])\\.info(?!:\\d|/)'
  + '|(?:tcp|udp|quic|http2)\\.stream(?!:\\d|/))(?!\\.?[\\p{L}\\p{N}_-])', 'giu');
// `install.sh/run.sh` : deux scripts courants de même extension, pas une adresse.
const SCRIPT_PAIR = /^(?:install|run|build|start|stop|setup|deploy|test|main|init|backup|update|index|app|config|utils|readme)\.(sh|md|py|rs|pl)\/[\p{L}\p{N}_-]+\.\1$/iu;
// `/srv/www/exemple.com`, `~/x`, `./x`, `C:\x` : un chemin local, pas une adresse.
const LOCAL_PATH = /^(?:\/[\p{L}\p{N}_-]+\/|~\/|\.{1,2}\/|[a-z]:\\)/iu;

export function containsLink(input: string): boolean {
  const text = input
    .normalize('NFKC')
    .replace(/[\p{Cf}\u034f]/gu, '')
    .replace(/[。︒․]/g, '.')
    // « exemple[.]com », « exemple (point) com », « exemple .com » (sauf « .NET », qui est aussi un mot)
    .replace(/\s*[[({]\s*(?:\.|dot|point)\s*[\])}]\s*/giu, '.')
    .replace(/(?<=[\p{L}\p{N}])\s+\.(?=(?:com|org|fr|io|gg|xyz)(?![\p{L}\p{N}]))/giu, '.')
    .replace(NOT_LINKS, ' ');
  return text.split(/\s+/).some((token) => {
    const word = token.replace(/^[("'«<\[{]+/, '');
    if (SCHEME.test(word) || WWW.test(word)) return true;
    if (LOCAL_PATH.test(word) || SCRIPT_PAIR.test(word.replace(/[)\]}"'»>.,;:!?]+$/, ''))) return false;
    return SURE.test(word) || UNSURE.test(word);
  });
}
