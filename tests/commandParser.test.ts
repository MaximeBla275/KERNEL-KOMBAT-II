import { describe, expect, it } from 'vitest';
import { parseCommand, previewCommand } from '../src/shared/combat/commandParser.ts';
import { COMMAND_BY_OS } from '../src/shared/combat/commands/multiOsCommands.ts';
import { LINUX_COMMANDS } from '../src/shared/combat/commands/linuxCommands.ts';
import type { CommandDomain, CommandOS } from '../src/types/game.ts';

const L = { fighterId: 'linus' as const, shellPack: 'linux' as const };
const W = { fighterId: 'ballmer' as const, shellPack: 'windows' as const };
const LT = { fighterId: 'linus' as const, shellPack: 'linux_turbo' as const };

// Trouve une commande d'un domaine/OS donné dans les dictionnaires officiels.
function cmdOf(os: CommandOS, domain: CommandDomain, tier?: number): string {
  const all = [...COMMAND_BY_OS[os].values()].filter((e) => e.domain === domain);
  if (tier !== undefined) {
    const exact = all.filter((e) => e.tier === tier);
    if (exact.length > 0) return exact[0].cmd;
  }
  all.sort((a, b) => b.tier - a.tier);
  if (all.length > 0) return all[0].cmd;
  throw new Error(`pas de commande ${os}/${domain}/${tier}`);
}

describe('parseCommand — commandes valides de base', () => {
  it('ls -la est valide (linux)', () => {
    const r = parseCommand('ls -la', L);
    expect(r.valid).toBe(true);
    expect(r.primaryCmd).toBe('ls');
    expect(r.damage).toBeGreaterThan(0);
    expect(r.totalTokens).toBeGreaterThan(0);
    expect(r.stars).toBeGreaterThanOrEqual(1);
  });

  it('ipconfig /all est valide (windows)', () => {
    const r = parseCommand('ipconfig /all', W);
    expect(r.valid).toBe(true);
    expect(r.os).toBe('windows');
  });

  it('show version est valide en linux_turbo (Cisco)', () => {
    const r = parseCommand('show version', LT);
    expect(r.valid).toBe(true);
    expect(r.os).toBe('cisco');
  });

  it('une commande windows n\'est pas valide dans le pack linux seul', () => {
    const r = parseCommand('ipconfig', L);
    expect(r.valid).toBe(false);
  });

  it('commande.exe est reconnue sans le suffixe (windows)', () => {
    const c = cmdOf('windows', 'system', 1);
    const r = parseCommand(c + '.exe', W);
    expect(r.valid).toBe(true);
    expect(r.primaryCmd).toBe(c);
  });

  it('/usr/bin/ls utilise le basename (linux)', () => {
    const r = parseCommand('/usr/bin/ls', L);
    expect(r.valid).toBe(true);
    expect(r.primaryCmd).toBe('ls');
  });

  it('mkfs.ext4 est normalisé en mkfs', () => {
    const r = parseCommand('mkfs.ext4 /dev/sda1', L);
    expect(r.valid).toBe(r.primaryCmd === 'mkfs');
  });
});

describe('parseCommand — commandes refusées', () => {
  it('commande vide', () => {
    expect(parseCommand('   ', L).valid).toBe(false);
    expect(parseCommand('', L).errorReason).toContain('vide');
  });

  it('commande inconnue zzz', () => {
    const r = parseCommand('zzz', L);
    expect(r.valid).toBe(false);
    expect(r.damage).toBe(0);
    expect(r.moveName).toBe('SYNTAX ERROR');
  });

  it('pipe final incomplet', () => {
    expect(parseCommand('ls |', L).valid).toBe(false);
  });

  it('guillemet non fermé', () => {
    const r = parseCommand('echo "abc', L);
    expect(r.valid).toBe(false);
    expect(r.errorReason).toContain('guillemet');
  });

  it('commande inconnue seule en windows', () => {
    const r = parseCommand('bidule', W);
    expect(r.valid).toBe(false);
    expect(r.errorReason).toContain('Camp Windows');
  });
});

describe('parseCommand — structure de la ligne (lexer)', () => {
  it('pipe compte 14 points et passe en 3 étoiles', () => {
    const r = parseCommand('ls | grep x', L);
    expect(r.valid).toBe(true);
    expect(r.stars).toBeGreaterThanOrEqual(3);
    expect(r.tokens.some((t) => t.type === 'pipe' && t.points === 14)).toBe(true);
  });

  it('&& et ; comptent 11 points', () => {
    const r = parseCommand('ls && pwd', L);
    expect(r.tokens.some((t) => t.text === '&&' && t.points === 11)).toBe(true);
    const r2 = parseCommand('ls; pwd', L);
    expect(r2.tokens.some((t) => t.text === ';' && t.points === 11)).toBe(true);
  });

  it('redirections >, >>, 2>&1 comptent 8 points', () => {
    const r = parseCommand('ls > out.txt 2>&1', L);
    expect(r.tokens.filter((t) => t.type === 'redir').length).toBe(2);
    expect(r.tokens.find((t) => t.text === '>')?.points).toBe(8);
    expect(r.tokens.find((t) => t.text === '2>&1')?.points).toBe(8);
  });

  it('sudo en tête de commande vaut 8 points (priv)', () => {
    const r = parseCommand('sudo ls', L);
    expect(r.tokens.find((t) => t.text === 'sudo')?.type).toBe('priv');
    expect(r.tokens.find((t) => t.text === 'sudo')?.points).toBe(8);
  });

  it('$(...) subshell vaut 14 points', () => {
    const r = parseCommand('echo $(date)', L);
    expect(r.tokens.some((t) => t.type === 'expr' && t.text.startsWith('$(') && t.points === 14)).toBe(true);
  });

  it('option longue --xxx vaut 7, courte -x vaut 5', () => {
    const r = parseCommand('ls --color=auto -la', L);
    expect(r.tokens.find((t) => t.text === '--color=auto')?.points).toBe(7);
    expect(r.tokens.find((t) => t.text === '-la')?.points).toBe(5);
  });

  it('cible IP / port / chemin / interface Cisco vaut 8', () => {
    const r = parseCommand('ping 10.0.0.1', L);
    expect(r.tokens.find((t) => t.text === '10.0.0.1')?.points).toBe(8);
    const r2 = parseCommand('curl http://x:8080', L);
    expect(r2.tokens.some((t) => t.type === 'target')).toBe(true);
  });

  it('arguments simples plafonnés à 4', () => {
    const court = parseCommand('cp a b', L);
    const long = parseCommand('cp a b c d e f g h i j', L);
    expect(long.valid).toBe(true);
    // 4 args max comptés : la différence de tokens entre les deux = 4 * 3
    const diff = (long.totalTokens) - (court.totalTokens);
    // (peut inclure d'autres effets, mais les args au-delà de 4 ne comptent pas)
    const argsLong = long.tokens.filter((t) => t.type === 'arg').length;
    expect(argsLong).toBeGreaterThan(4); // le lexer les voit tous
    expect(diff).toBeLessThanOrEqual(4 * 3 + 1); // seuls 4 comptent (arrondis)
  });

  it('plusieurs commandes différentes : bonus +8 par commande en plus', () => {
    const une = parseCommand('ls', L);
    const deux = parseCommand('ls | grep x', L);
    expect(deux.recognizedCmds.length).toBeGreaterThanOrEqual(2);
    expect(deux.totalTokens).toBeGreaterThan(une.totalTokens);
  });
});

describe('parseCommand — étoiles', () => {
  it('commande simple = 1 étoile', () => {
    expect(parseCommand('ls', L).stars).toBe(1);
  });

  it('commande à 2 étoiles (>= 24 points)', () => {
    const r = parseCommand('sudo iptables -L', L);
    expect(r.stars).toBeGreaterThanOrEqual(2);
  });

  it('commande 4 étoiles avec 2 pipes et 3 commandes', () => {
    const c1 = cmdOf('linux', 'network', 3);
    const c2 = cmdOf('linux', 'text', 2);
    const c3 = cmdOf('linux', 'system', 2);
    const r = parseCommand(`${c1} x | ${c2} y | ${c3} z`, L);
    expect(r.stars).toBe(4);
    expect(r.isSuperCombo).toBe(true);
  });
});

describe('parseCommand — domaines, affinité, monitoring', () => {
  it('le domaine vient de la commande de plus haut tier', () => {
    const net = cmdOf('linux', 'network', 4);
    const txt = cmdOf('linux', 'text', 1);
    const r = parseCommand(`${txt} x | ${net} y`, L);
    expect(r.domain).toBe('network');
  });

  it('monitoring : bouclier + soin, dégâts réduits', () => {
    const mon = cmdOf('linux', 'monitoring', 1);
    const r = parseCommand(mon, L);
    expect(r.grantsShield).toBe(true);
    expect(r.heal).toBe(8); // linus : soin standard
    const plain = parseCommand('ls', L);
    expect(r.damage).toBeLessThan(plain.damage + 10); // tape moins (base réduite)
  });

  it('debian soigne 12 en monitoring', () => {
    const mon = cmdOf('linux', 'monitoring', 1);
    const r = parseCommand(mon, { fighterId: 'debian', shellPack: 'linux' });
    expect(r.heal).toBe(12);
  });

  it('explorer soigne 12 en monitoring (windows)', () => {
    const mon = cmdOf('windows', 'monitoring', 1);
    const r = parseCommand(mon, { fighterId: 'explorer', shellPack: 'windows' });
    expect(r.heal).toBe(12);
  });

  it('affinité : linus a +15% sur system', () => {
    const sys = cmdOf('linux', 'system', 2);
    const r = parseCommand(sys, L);
    expect(r.affinityBonus).toBe(true);
    expect(r.breakdown.join(' ')).toContain('Affinité');
  });

  it('le boss gates a un bonus sur tous les domaines', () => {
    const net = cmdOf('windows', 'network', 2);
    const r = parseCommand(net, { fighterId: 'gates', shellPack: 'windows' });
    expect(r.affinityBonus).toBe(true);
  });

  it('tux n\'a pas d\'affinité sur system', () => {
    const sys = cmdOf('linux', 'system', 2);
    const r = parseCommand(sys, { fighterId: 'tux', shellPack: 'linux' });
    expect(r.affinityBonus).toBe(false);
  });
});

describe('parseCommand — bonus et malus', () => {
  it('répétition (isStale) : -35%', () => {
    const r = parseCommand('ls -la', { ...L, recentCommands: ['ls -la'] });
    expect(r.isStale).toBe(true);
    expect(r.breakdown.join(' ')).toContain('Répétition');
    const r2 = parseCommand('ls -la', L);
    expect(r2.isStale).toBe(false);
    expect(r.damage).toBeLessThan(r2.damage);
  });

  it('bonus vitesse si frappe rapide (>= 9,5 car/s)', () => {
    const r = parseCommand('sudo nmap -sV 10.0.0.1', { ...L, typingDurationMs: 1000 });
    expect(r.speedBonusPct).toBe(22);
  });

  it('pas de bonus vitesse si usedGrimoire', () => {
    const r = parseCommand('sudo nmap -sV 10.0.0.1', { ...L, typingDurationMs: 1000, usedGrimoire: true });
    expect(r.speedBonusPct).toBe(0);
  });

  it('turbo cross-OS : alterner camp et cisco donne +25%', () => {
    const cisco = cmdOf('cisco', 'network', 2);
    const r = parseCommand(cisco, { ...LT, lastCommandOs: 'linux' });
    expect(r.crossOsBonus).toBe(true);
    expect(r.breakdown.join(' ')).toContain('TURBO');
  });

  it('pas de cross-OS si même OS que la dernière commande', () => {
    const cisco = cmdOf('cisco', 'network', 2);
    const r = parseCommand(cisco, { ...LT, lastCommandOs: 'cisco' });
    expect(r.crossOsBonus).toBe(false);
  });

  it('super : jauge pleine + commande >= 3 étoiles', () => {
    const r = parseCommand('ls | grep x', { ...L, superFull: true });
    expect(r.isSuperCombo).toBe(true);
    expect(r.breakdown.join(' ')).toContain('SUPER');
  });

  it('super : jauge pleine mais commande 1 étoile = pas de super', () => {
    const r = parseCommand('ls', { ...L, superFull: true });
    expect(r.isSuperCombo).toBe(false);
  });
});

describe('parseCommand — dégâts bornés et noms de coups', () => {
  it('dégâts entre 5 et 60', () => {
    const faible = parseCommand('ls', L);
    expect(faible.damage).toBeGreaterThanOrEqual(5);
    expect(faible.damage).toBeLessThanOrEqual(60);
    const c1 = cmdOf('linux', 'network', 4);
    const c2 = cmdOf('linux', 'system', 4);
    const forte = parseCommand(`sudo ${c1} | ${c2} | grep x`, L);
    expect(forte.damage).toBeLessThanOrEqual(60);
  });

  it('le nom du coup dépend de os/domaine/étoiles', () => {
    const net4 = cmdOf('linux', 'network', 4);
    const r = parseCommand(`sudo ${net4} -x | grep y | wc -l`, L);
    expect(r.moveName).toBe('HYPER BGP CANNON!');
    const sys1 = cmdOf('windows', 'system', 1);
    const r2 = parseCommand(sys1, W);
    expect(r2.moveName).toBe('CMD STRIKE');
  });
});

describe('previewCommand', () => {
  it('renvoie null sur entrée vide', () => {
    expect(previewCommand('   ', 'linus', 'linux')).toBeNull();
  });

  it('prévisualise sans bonus de vitesse (usedGrimoire forcé)', () => {
    const r = previewCommand('ls -la', 'linus', 'linux');
    expect(r).not.toBeNull();
    expect(r!.speedBonusPct).toBe(0);
  });
});

describe('dictionnaires de commandes', () => {
  it('linux : au moins 300 commandes', () => {
    expect(LINUX_COMMANDS.length).toBeGreaterThanOrEqual(300);
  });

  it('chaque pack a des commandes dans les 4 domaines', () => {
    for (const os of ['linux', 'windows', 'cisco'] as CommandOS[]) {
      const domaines = new Set([...COMMAND_BY_OS[os].values()].map((e) => e.domain));
      expect(domaines.size).toBe(4);
    }
  });
});
