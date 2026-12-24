import { getFighterById } from '../fighters';
import { COMMAND_BY_OS } from './commands/multiOsCommands';
import {
  CommandDomain,
  CommandEntry,
  CommandOS,
  CommandToken,
  FighterId,
  ParsedCommandResult,
  ShellPack,
} from '../../types/game';

const MOVE_NAMES: Record<CommandOS, Record<CommandDomain, Record<1 | 2 | 3 | 4, string>>> = {
  linux: {
    network: { 1: 'PING JAB', 2: 'TCP BOLT', 3: 'PLASMA HADOKEN', 4: 'HYPER BGP CANNON!' },
    system: { 1: 'SUDO STRIKE', 2: 'KERNEL SLAM', 3: 'SUDO FIRE FIST!', 4: 'RM -RF APOCALYPSE!' },
    text: { 1: 'BYTE SLASH', 2: 'REGEX CUTTER', 3: 'PIPE BARRAGE', 4: 'AWK STORM COMBO!' },
    monitoring: { 1: 'CACHE GUARD', 2: 'HEX FIREWALL', 3: 'SYSCALL AEGIS', 4: 'ZERO-DAY FORTRESS!' },
  },
  windows: {
    network: { 1: 'NETBIOS PING', 2: 'NETSH BOLT', 3: 'BSOD POWER!', 4: 'AZURE HYPER BEAM!' },
    system: { 1: 'CMD STRIKE', 2: 'TASKKILL SLAM', 3: 'FORCED REBOOT!', 4: 'CRITICAL BSOD CRASH!' },
    text: { 1: 'DIR SLASH', 2: 'FINDSTR CUT', 3: 'ROBOCOPY STORM', 4: 'POWERSHELL PIPELINE!' },
    monitoring: { 1: 'DEFENDER GUARD', 2: 'BSOD SHIELD!', 3: 'EVENTLOG AEGIS', 4: 'MONOPOLY FORTRESS!' },
  },
  cisco: {
    network: { 1: 'VLAN JAB', 2: 'OSPF PULSE', 3: 'CISCO BGP BLAST!', 4: 'MPLS BACKBONE CANNON!' },
    system: { 1: 'EXEC STRIKE', 2: 'IOS OVERRIDE', 3: 'CRYPTO RSA SLAM!', 4: 'RELOAD NVRAM NUKE!' },
    text: { 1: 'MOTD SLASH', 2: 'PIPE INCLUDE', 3: 'CONFIG BARRAGE', 4: 'IOS REGEX STORM!' },
    monitoring: { 1: 'STP GUARD', 2: 'BPDU SHIELD!', 3: 'SHOW ROUTE AEGIS', 4: 'NOC TELEMETRY WALL!' },
  },
};

export function getOfficialSource(os: CommandOS, cmd: string): string {
  const low = cmd.toLowerCase();
  if (os === 'cisco') return 'Cisco IOS Command Reference (Officiel)';
  if (os === 'windows') {
    if (low.includes('-') || low === 'gps' || low === 'gci' || low === 'iwr' || low === 'irm' || low === 'tnc') {
      return 'Microsoft Learn — PowerShell 7 Docs';
    }
    return 'Microsoft Learn — Windows Commands Ref';
  }
  if (['ip', 'ss', 'tc', 'bridge', 'iptables', 'nft', 'tcpdump', 'nmap'].includes(low)) {
    return 'Linux man-pages / iproute2 & Netfilter';
  }
  if (['systemctl', 'journalctl', 'timedatectl', 'hostnamectl', 'loginctl', 'systemd-analyze'].includes(low)) {
    return 'freedesktop.org — systemd Manual';
  }
  return 'GNU Coreutils / Linux man-pages (POSIX)';
}

function lookupCommand(token: string, pack: ShellPack): CommandEntry | undefined {
  const clean = token.toLowerCase().replace(/\.exe$/i, '');
  const baseName = clean.includes('/') ? clean.split('/').pop() || clean : clean;
  const normalized = baseName.startsWith('mkfs.') ? 'mkfs' : baseName;

  if (pack === 'linux_turbo') {
    const inLinux = COMMAND_BY_OS.linux.get(normalized);
    const inCisco = COMMAND_BY_OS.cisco.get(normalized);
    if (inCisco && !inLinux) return inCisco;
    return inLinux ?? inCisco;
  }

  if (pack === 'windows_turbo') {
    const inWin = COMMAND_BY_OS.windows.get(normalized);
    const inCisco = COMMAND_BY_OS.cisco.get(normalized);
    if (inCisco && !inWin) return inCisco;
    return inWin ?? inCisco;
  }

  return COMMAND_BY_OS[pack].get(normalized);
}

/**
 * Real shell lexer splitting into syntax-aware chunks while keeping quoted strings,
 * operators (|, &&, ||, ;, >>, >, 2>&1), and $(...) intact.
 */
function lexShellInput(raw: string): { parts: string[]; unclosedQuote: boolean } {
  const parts: string[] = [];
  let buf = '';
  let quote: '"' | "'" | null = null;
  let parenDepth = 0;

  const flush = () => {
    if (buf.length > 0) {
      parts.push(buf);
      buf = '';
    }
  };

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (quote) {
      buf += ch;
      if (ch === quote && raw[i - 1] !== '\\') {
        quote = null;
      }
      continue;
    }

    if (ch === '$' && next === '(') {
      parenDepth++;
      buf += '$(';
      i++;
      continue;
    }
    if (parenDepth > 0) {
      buf += ch;
      if (ch === ')') parenDepth--;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }

    if (/\s/.test(ch)) {
      flush();
      continue;
    }

    // Operators
    if ((ch === '&' && next === '&') || (ch === '|' && next === '|') || (ch === '>' && next === '>')) {
      flush();
      parts.push(ch + next);
      i++;
      continue;
    }
    if (ch === '2' && raw.slice(i, i + 4) === '2>&1') {
      flush();
      parts.push('2>&1');
      i += 3;
      continue;
    }
    if (ch === '|' || ch === ';' || ch === '>' || ch === '<') {
      flush();
      parts.push(ch);
      continue;
    }

    buf += ch;
  }
  flush();

  return { parts, unclosedQuote: quote !== null };
}

export interface ParseOptions {
  fighterId: FighterId;
  shellPack: ShellPack;
  typingDurationMs?: number;
  usedGrimoire?: boolean;
  recentCommands?: string[];
  lastCommandOs?: CommandOS | null;
  superFull?: boolean;
  /** Version boss d'un perso (Linus « Kernel Panic ») : même bonus sur tous les domaines que Gates. */
  boss?: boolean;
}

export function parseCommand(rawInput: string, options: ParseOptions): ParsedCommandResult {
  const raw = rawInput.trim();
  const fighter = getFighterById(options.fighterId);
  const pack = options.shellPack;

  if (!raw) {
    return {
      valid: false,
      raw,
      primaryCmd: '',
      recognizedCmds: [],
      os: pack === 'windows' || pack === 'windows_turbo' ? 'windows' : 'linux',
      officialSource: '',
      domain: 'text',
      stars: 1,
      tokens: [],
      totalTokens: 0,
      damage: 0,
      heal: 0,
      grantsShield: false,
      isSuperCombo: false,
      speedBonusPct: 0,
      affinityBonus: false,
      crossOsBonus: false,
      isStale: false,
      breakdown: [],
      errorReason: 'Commande vide',
      moveName: 'SYNTAX ERROR',
    };
  }

  const { parts, unclosedQuote } = lexShellInput(raw);
  const tokens: CommandToken[] = [];
  const recognizedEntries: CommandEntry[] = [];
  const recognizedCmds: string[] = [];

  let expectingCmd = true;
  let pipeCount = 0;
  let logicCount = 0;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const low = part.toLowerCase();

    // Pipe / Chain operators
    if (part === '|' || part === '&&' || part === '||' || part === ';') {
      if (part === '|') pipeCount++;
      else logicCount++;
      tokens.push({
        text: part,
        type: 'pipe',
        points: part === '|' ? 14 : 11,
        label: part === '|' ? 'PIPE' : 'CHAIN',
      });
      expectingCmd = true;
      continue;
    }

    // Redirections
    if (part === '>' || part === '>>' || part === '<' || part === '2>&1') {
      tokens.push({ text: part, type: 'redir', points: 8, label: 'REDIR' });
      continue;
    }

    // Privilege / modifier wrappers
    if (expectingCmd && ['sudo', 'doas', 'runas', 'no', 'time', 'nohup'].includes(low)) {
      const nextExists = i + 1 < parts.length && !['|', '&&', '||', ';'].includes(parts[i + 1]);
      if (nextExists) {
        tokens.push({ text: part, type: 'priv', points: 8, label: 'PRIV' });
        continue;
      }
    }

    // Command position check against official dictionaries
    if (expectingCmd) {
      // Cisco special: "ip route ..." when Turbo (+Cisco) is active
      let entry = lookupCommand(part, pack);
      const turboActive = pack === 'linux_turbo' || pack === 'windows_turbo';
      if (turboActive && low === 'ip' && parts[i + 1] && ['route', 'nat', 'access-group', 'helper-address', 'dhcp', 'ssh', 'address'].includes(parts[i + 1].toLowerCase())) {
        entry = COMMAND_BY_OS.cisco.get('ip') ?? entry;
      }

      if (entry) {
        recognizedEntries.push(entry);
        recognizedCmds.push(entry.cmd);
        const pts = 10 + entry.tier * 5; // 15, 20, 25, 30 TOK
        tokens.push({
          text: part,
          type: 'bin',
          points: pts,
          label: `${entry.os.toUpperCase()} BIN`,
        });
        expectingCmd = false;
        continue;
      } else {
        tokens.push({ text: part, type: 'unknown', points: 0, label: 'INCONNU' });
        expectingCmd = false;
        continue;
      }
    }

    // Subshell $(...)
    if (part.startsWith('$(') && part.endsWith(')')) {
      const innerFirst = part.slice(2, -1).trim().split(/\s+/)[0] ?? '';
      const subEntry = lookupCommand(innerFirst, pack);
      if (subEntry && !recognizedCmds.includes(subEntry.cmd)) {
        recognizedCmds.push(subEntry.cmd);
        recognizedEntries.push(subEntry);
      }
      tokens.push({ text: part, type: 'expr', points: 14, label: 'SUBSHELL' });
      continue;
    }

    // Flags (-la, --force, /MIR, -ComputerName)
    if ((part.startsWith('-') && part.length > 1) || (/^\/[A-Za-z0-9:]+$/.test(part) && part.length <= 12 && !part.includes('.'))) {
      const pts = part.startsWith('--') ? 7 : 5;
      tokens.push({ text: part, type: 'flag', points: pts, label: 'FLAG' });
      continue;
    }

    // Regex / Awk / PowerShell Script Block / Quoted expression
    if (
      (part.startsWith("'") && part.endsWith("'")) ||
      (part.startsWith('"') && part.endsWith('"')) ||
      part.includes('{') ||
      part.includes('$')
    ) {
      tokens.push({ text: part, type: 'expr', points: 9, label: 'EXPR' });
      continue;
    }

    // Target: IP, Port, Path, Cisco Interface
    if (
      /\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(part) ||
      /:\d{2,5}\b/.test(part) ||
      /^(?:\/|[A-Za-z]:\\)/.test(part) ||
      /^(?:Gi|Fa|Eth|GigabitEthernet|FastEthernet)\d/i.test(part)
    ) {
      tokens.push({ text: part, type: 'target', points: 8, label: 'TARGET' });
      continue;
    }

    // Standard argument
    tokens.push({ text: part, type: 'arg', points: 3, label: 'ARG' });
  }

  // Structural validation: reject dangling pipe or unclosed quote or zero official commands
  const lastPart = parts[parts.length - 1];
  const danglingOp = ['|', '&&', '||'].includes(lastPart);

  if (recognizedEntries.length === 0 || unclosedQuote || danglingOp) {
    const firstWord = parts[0] || raw;
    const errorReason = unclosedQuote
      ? 'Erreur syntaxe : guillemet non fermé'
      : danglingOp
        ? `Erreur syntaxe : opérateur '${lastPart}' incomplet`
        : pack === 'windows'
          ? `'${firstWord}' absent du Camp Windows (CMD/PS)`
          : pack === 'windows_turbo'
            ? `'${firstWord}' absent du Camp Windows + Cisco IOS`
            : pack === 'linux_turbo'
              ? `'${firstWord}' absent du Camp Linux + Cisco IOS`
              : `bash: ${firstWord}: absent du Camp Linux`;

    return {
      valid: false,
      raw,
      primaryCmd: firstWord,
      recognizedCmds,
      os: pack === 'windows' || pack === 'windows_turbo' ? 'windows' : 'linux',
      officialSource: '',
      domain: 'text',
      stars: 1,
      tokens,
      totalTokens: 0,
      damage: 0,
      heal: 0,
      grantsShield: false,
      isSuperCombo: false,
      speedBonusPct: 0,
      affinityBonus: false,
      crossOsBonus: false,
      isStale: false,
      breakdown: [],
      errorReason,
      moveName: 'SYNTAX ERROR',
    };
  }

  const primaryEntry = recognizedEntries[0];
  let domain: CommandDomain = primaryEntry.domain;
  let detectedOs: CommandOS = primaryEntry.os;

  if (recognizedEntries.length > 1) {
    const highestTier = [...recognizedEntries].sort((a, b) => b.tier - a.tier)[0];
    if (highestTier.tier > primaryEntry.tier) {
      domain = highestTier.domain;
      detectedOs = highestTier.os;
    }
  }

  // Sum token points (capped sensibly against garbage spam of 40 args)
  let rawTokenSum = 0;
  let argCount = 0;
  for (const t of tokens) {
    if (t.type === 'arg') {
      argCount++;
      if (argCount <= 4) rawTokenSum += t.points;
    } else {
      rawTokenSum += t.points;
    }
  }

  // Distinct official binaries bonus
  const uniqueCmds = new Set(recognizedCmds);
  if (uniqueCmds.size > 1) {
    rawTokenSum += (uniqueCmds.size - 1) * 8;
  }

  // Determine difficulty Stars (1..4) from totalTokens
  let stars: 1 | 2 | 3 | 4 = 1;
  if (rawTokenSum >= 68 || (pipeCount >= 2 && uniqueCmds.size >= 3)) {
    stars = 4;
  } else if (rawTokenSum >= 44 || pipeCount >= 1 || logicCount >= 1 || uniqueCmds.size >= 2) {
    stars = 3;
  } else if (rawTokenSum >= 24) {
    stars = 2;
  } else {
    stars = 1;
  }

  const breakdown: string[] = [`${rawTokenSum} TOKENS`];

  // Convert Token score into Combat Damage
  let baseDamage = Math.round(5 + rawTokenSum * 0.42);
  baseDamage = Math.max(8, Math.min(44, baseDamage));

  let heal = 0;
  let grantsShield = false;
  if (domain === 'monitoring') {
    grantsShield = true;
    heal = options.fighterId === 'debian' || options.fighterId === 'explorer' ? 12 : 8;
    baseDamage = Math.max(6, Math.round(baseDamage * 0.58));
    breakdown.push(`Bouclier -30% & +${heal} HP`);
  }

  // Typing speed bonus
  let speedBonusPct = 0;
  if (!options.usedGrimoire && options.typingDurationMs && options.typingDurationMs > 180 && raw.length >= 4) {
    const charsPerSec = raw.length / (options.typingDurationMs / 1000);
    if (charsPerSec >= 9.5) {
      speedBonusPct = 22;
      breakdown.push('Vitesse +22%');
    } else if (charsPerSec >= 6) {
      speedBonusPct = 14;
      breakdown.push('Rapide +14%');
    } else if (charsPerSec >= 3.8) {
      speedBonusPct = 7;
      breakdown.push('Fluide +7%');
    }
  }

  const attackScale = 0.8 + fighter.stats.attack * 0.032;
  const isBoss = Boolean(fighter.isBoss || options.boss);
  const affinityBonus = fighter.affinity === domain || isBoss;
  const affinityScale = isBoss ? 1.12 : affinityBonus ? 1.15 : 1.0;
  if (affinityBonus && domain !== 'monitoring') {
    breakdown.push(`Affinité +15%`);
  }

  // TURBO Cross-OS Synergy Bonus (Camp OS <-> Cisco IOS)!
  const crossOsBonus =
    (pack === 'linux_turbo' || pack === 'windows_turbo') &&
    Boolean(options.lastCommandOs) &&
    options.lastCommandOs !== detectedOs;
  const crossOsScale = crossOsBonus ? 1.25 : 1.0;
  if (crossOsBonus) {
    breakdown.push('TURBO +CISCO +25%');
  }

  const normalizedRaw = raw.toLowerCase().replace(/\s+/g, ' ');
  const recent = options.recentCommands ?? [];
  const isStale = recent.slice(-2).includes(normalizedRaw);
  const staleScale = isStale ? 0.65 : 1.0;
  if (isStale) {
    breakdown.push('Répétition -35%');
  }

  const isSuperCombo = stars === 4 || (Boolean(options.superFull) && stars >= 3);
  const superScale = options.superFull && stars >= 3 ? 1.25 : 1.0;
  if (options.superFull && stars >= 3) {
    breakdown.push('SUPER OVERDRIVE +25%');
  }

  const finalTokens = Math.round(rawTokenSum * crossOsScale * (1 + speedBonusPct / 100));
  const finalDamage = Math.max(
    5,
    Math.min(
      60,
      Math.round(
        baseDamage *
          attackScale *
          affinityScale *
          crossOsScale *
          (1 + speedBonusPct / 100) *
          staleScale *
          superScale
      )
    )
  );

  return {
    valid: true,
    raw,
    primaryCmd: primaryEntry.cmd,
    recognizedCmds,
    os: detectedOs,
    officialSource: getOfficialSource(detectedOs, primaryEntry.cmd),
    domain,
    stars,
    tokens,
    totalTokens: finalTokens,
    damage: finalDamage,
    heal,
    grantsShield,
    isSuperCombo,
    speedBonusPct,
    affinityBonus,
    crossOsBonus,
    isStale,
    breakdown,
    moveName: MOVE_NAMES[detectedOs][domain][stars],
  };
}

export function previewCommand(rawInput: string, fighterId: FighterId, shellPack: ShellPack) {
  if (!rawInput.trim()) return null;
  return parseCommand(rawInput, { fighterId, shellPack, usedGrimoire: true });
}
