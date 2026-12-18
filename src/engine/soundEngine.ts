import { CommandDomain } from '../types/game';

export type MusicTrack =
  | 'none' | 'select' | 'battle' | 'turbo_battle' | 'boss' | 'lounge'
  // pistes 17/12 (BIBLIOTHEQUE-PROPRE-V2) :
  | 'boot' | 'cafe' | 'bugs' | 'pluie' | 'pierre_neon' | 'fantome_bsod' | 'double_credit' | 'neon_boot';

/**
 * Pistes MP3 livrées le 16/12 (public/assets/audio/, sources GAMMA consignées dans
 * tools/audio_16dec_sources.json). Si une piste n'a pas de MP3, le séquenceur synth
 * 16-bit existant fait repli.
 */
export const MP3_TRACKS: Partial<Record<MusicTrack, string>> = {
  select: '/assets/audio/cyberpunk_pulse.mp3', // accueil / menus
  lounge: '/assets/audio/warm_retro_pads.mp3', // salon en ligne (monde v2)
  battle: '/assets/audio/arcade_assault.mp3', // combat
  turbo_battle: '/assets/audio/arcade_assault.mp3', // combat turbo
  boss: '/assets/audio/boss_theme_drop.mp3', // boss
  // 17/12 — BIBLIOTHEQUE-PROPRE-V2 (racine)
  boot: '/assets/audio/boot_du_jeu.mp3',            // hall d'accueil
  cafe: '/assets/audio/cozy_cyber_cafe.mp3',         // Root Café (central_hall)
  bugs: '/assets/audio/balade_parmi_les_bugs.mp3',  // parc / extérieur
  pluie: '/assets/audio/la_pluie_de_commandes.mp3', // labo Linux
  pierre_neon: '/assets/audio/la_pierre_et_le_neon.mp3', // cathédrales
  fantome_bsod: '/assets/audio/le_fantome_bsod.mp3', // sanctuaire (boss final)
  double_credit: '/assets/audio/double_credit.mp3', // arène / résultats
  neon_boot: '/assets/audio/neon_boot_sequence.mp3',
};

/** Variantes B des mêmes morceaux (livraison 16/12, « (1) » côté GAMMA). */
export const MP3_TRACKS_B: Partial<Record<MusicTrack, string>> = {
  select: '/assets/audio/cyberpunk_pulse_b.mp3',
  lounge: '/assets/audio/warm_retro_pads_b.mp3',
  battle: '/assets/audio/arcade_assault_b.mp3',
  turbo_battle: '/assets/audio/arcade_assault_b.mp3',
  boss: '/assets/audio/boss_theme_drop_b.mp3',
  boot: '/assets/audio/boot_du_jeu_b.mp3',
  cafe: '/assets/audio/cozy_cyber_cafe_b.mp3',
  bugs: '/assets/audio/balade_parmi_les_bugs_b.mp3',
  pluie: '/assets/audio/la_pluie_de_commandes_b.mp3',
  pierre_neon: '/assets/audio/la_pierre_et_le_neon_b.mp3',
  fantome_bsod: '/assets/audio/le_fantome_bsod_b.mp3',
  double_credit: '/assets/audio/double_credit_b.mp3',
  neon_boot: '/assets/audio/neon_boot_sequence_b.mp3',
};

export type MusicVariant = 'a' | 'b' | 'alternate';

/**
 * Moteur Audio Arcade 16-bit Web Audio API (CPS-1 / Street Fighter II)
 * - Séquenceur musical 4 canaux (Lead Synth, Arpège, Basse FM, Batterie Kick/Snare/HiHat)
 * - Effets sonores complets (frappes live pendant la frappe, Hadoken, Fire Fist, BSOD, Overheat, K.O.)
 */
class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  public musicEnabled = true;
  public sfxEnabled = true;
  public musicVolume = 0.45;
  public sfxVolume = 0.75;
  public musicVariant: MusicVariant = 'alternate';
  private variantFlip = false;

  private currentTrack: MusicTrack = 'none';
  private musicTimer: number | null = null;
  private step = 0;
  private mp3El: HTMLAudioElement | null = null; // piste MP3 en cours (une seule à la fois)

  private ensureContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    this.applyMp3State();
  }

  public configure(opts: {
    musicEnabled: boolean;
    sfxEnabled: boolean;
    musicVolume: number;
    sfxVolume: number;
    musicVariant?: MusicVariant;
  }) {
    this.musicEnabled = opts.musicEnabled;
    this.sfxEnabled = opts.sfxEnabled;
    this.musicVolume = opts.musicVolume;
    this.sfxVolume = opts.sfxVolume;
    if (opts.musicVariant) this.musicVariant = opts.musicVariant;
    this.applyMp3State();
    if (!this.musicEnabled) {
      this.stopMusicLoop();
    } else if (this.currentTrack !== 'none' && !MP3_TRACKS[this.currentTrack] && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setMusicTrack(track: MusicTrack) {
    if (this.currentTrack === track && this.musicTimer !== null) return;
    if (this.currentTrack === track && this.mp3El) return;
    if (this.currentTrack !== track) this.variantFlip = !this.variantFlip; // 'alternate' : A puis B à chaque morceau
    this.currentTrack = track;
    this.step = 0;
    this.stopMusicLoop();
    this.applyMp3State();
    if (track !== 'none' && this.musicEnabled && !MP3_TRACKS[track]) {
      this.startMusicLoop();
    }
  }

  /** Joue/arrête la piste MP3 associée au morceau courant (repli synth si absente).
   *  Son coupé -> src vidée : aucun téléchargement tant que le volume/mute est off. */
  private applyMp3State() {
    const base = MP3_TRACKS[this.currentTrack];
    const src =
      base && this.musicVariant !== 'a'
        ? (this.musicVariant === 'b' ? MP3_TRACKS_B[this.currentTrack] : this.variantFlip ? MP3_TRACKS_B[this.currentTrack] : base) ?? base
        : base;
    const want = !!src && this.musicEnabled && this.currentTrack !== 'none' && typeof window !== 'undefined';
    if (!want) {
      this.stopMp3();
      return;
    }
    if (!this.mp3El) {
      this.mp3El = new Audio();
      this.mp3El.loop = true;
      this.mp3El.preload = 'auto';
    }
    if (this.mp3El.src !== new URL(src, window.location.origin).href) {
      this.mp3El.src = src;
    }
    this.mp3El.volume = Math.max(0, Math.min(1, this.musicVolume));
    this.mp3El.play().catch(() => { /* autoplay bloqué : reprise au prochain unlock() */ });
  }

  private stopMp3() {
    if (this.mp3El) {
      this.mp3El.pause();
      this.mp3El.src = '';
    }
  }

  private stopMusicLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicLoop() {
    this.stopMusicLoop();
    const bpmMap: Record<MusicTrack, number> = {
      none: 120,
      select: 132,
      battle: 152,
      turbo_battle: 174,
      boss: 164,
      lounge: 118, // repli synth si le MP3 n'est pas dispo
      boot: 100, cafe: 96, bugs: 110, pluie: 140,
      pierre_neon: 122, fantome_bsod: 150, double_credit: 128, neon_boot: 120,
    };
    const bpm = bpmMap[this.currentTrack];
    const stepMs = Math.round((60000 / bpm) / 4); // 16th notes

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || this.currentTrack === 'none') return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      this.playMusicStep(this.step);
      this.step = (this.step + 1) % 32;
    }, stepMs);
  }

  private playMusicStep(s: number) {
    const vol = this.musicVolume;
    if (vol <= 0.01) return;

    // 16-bit SF2-inspired heroic arcade grooves (notes in Hz)
    const SELECT_LEAD = [
      392, 0, 440, 0, 523.25, 0, 587.33, 523.25,
      440, 0, 392, 0, 329.63, 0, 392, 0,
      523.25, 0, 587.33, 0, 659.25, 0, 587.33, 523.25,
      440, 523.25, 587.33, 0, 659.25, 0, 587.33, 0,
    ];
    const SELECT_BASS = [
      130.8, 130.8, 0, 130.8, 146.8, 146.8, 0, 146.8,
      110, 110, 0, 110, 130.8, 130.8, 146.8, 0,
      174.6, 174.6, 0, 174.6, 196, 196, 0, 196,
      146.8, 146.8, 0, 146.8, 196, 0, 164.8, 0,
    ];

    const BATTLE_LEAD = [
      329.63, 0, 392, 440, 493.88, 0, 440, 392,
      329.63, 392, 440, 0, 587.33, 0, 523.25, 493.88,
      440, 0, 493.88, 523.25, 659.25, 0, 587.33, 523.25,
      493.88, 440, 392, 440, 493.88, 0, 659.25, 0,
    ];
    const BATTLE_BASS = [
      82.4, 82.4, 164.8, 82.4, 82.4, 82.4, 146.8, 82.4,
      98, 98, 196, 98, 110, 110, 220, 110,
      110, 110, 220, 110, 130.8, 130.8, 261.6, 130.8,
      123.5, 123.5, 246.9, 123.5, 146.8, 130.8, 123.5, 98,
    ];

    const BOSS_LEAD = [
      293.66, 311.13, 293.66, 0, 440, 0, 415.3, 392,
      293.66, 349.23, 440, 0, 587.33, 554.37, 523.25, 466.16,
      440, 0, 466.16, 440, 392, 349.23, 329.63, 293.66,
      587.33, 0, 523.25, 0, 659.25, 622.25, 587.33, 0,
    ];
    const BOSS_BASS = [
      73.4, 73.4, 146.8, 73.4, 77.8, 77.8, 155.6, 77.8,
      87.3, 87.3, 174.6, 87.3, 98, 98, 196, 98,
      110, 110, 220, 110, 103.8, 103.8, 207.7, 103.8,
      116.5, 116.5, 233.1, 116.5, 130.8, 116.5, 110, 98,
    ];

    const lead =
      this.currentTrack === 'select'
        ? SELECT_LEAD[s]
        : this.currentTrack === 'boss'
          ? BOSS_LEAD[s]
          : BATTLE_LEAD[s];
    const bass =
      this.currentTrack === 'select'
        ? SELECT_BASS[s]
        : this.currentTrack === 'boss'
          ? BOSS_BASS[s]
          : BATTLE_BASS[s];

    if (lead > 0) {
      this.playToneRaw(lead, lead, 0.11, 'square', 0.055 * vol, 0);
    }
    if (bass > 0) {
      this.playToneRaw(bass, bass, 0.1, 'sawtooth', 0.06 * vol, 0);
    }

    // 16-bit Arcade Drums: Kick on 0, 4, 8, 12; Snare on 4, 12; Hi-hat on odd steps
    const beat = s % 16;
    if (beat === 0 || beat === 6 || beat === 8 || beat === 14) {
      this.playToneRaw(125, 42, 0.07, 'triangle', 0.09 * vol, 0);
    }
    if (beat === 4 || beat === 12) {
      this.playNoiseRaw(0.06, 0.055 * vol, 0, 2400);
    } else if (beat % 2 === 1) {
      this.playNoiseRaw(0.025, 0.02 * vol, 0, 6500);
    }
  }

  private playToneRaw(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    delay: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(Math.max(0.0001, gainVal), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseRaw(duration: number, gainVal: number, delay: number, lowpassFreq: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpassFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, gainVal), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  private sfxTone(freq: number, endFreq: number, duration: number, type: OscillatorType = 'square', gain = 0.12, delay = 0) {
    if (!this.sfxEnabled) return;
    this.playToneRaw(freq, endFreq, duration, type, gain * this.sfxVolume, delay);
  }

  private sfxNoise(duration: number, gain = 0.14, delay = 0, lowpass = 1800) {
    if (!this.sfxEnabled) return;
    this.playNoiseRaw(duration, gain * this.sfxVolume, delay, lowpass);
  }

  public keyClick() {
    this.sfxTone(840, 580, 0.022, 'square', 0.03);
  }

  public liveTokenJab() {
    // Crisp arcade punch/spark when completing a token while typing!
    this.sfxTone(420, 170, 0.055, 'square', 0.075);
    this.sfxNoise(0.045, 0.06, 0, 2600);
  }

  public menuSelect() {
    this.sfxTone(520, 780, 0.07, 'square', 0.09);
    this.sfxTone(780, 1040, 0.09, 'square', 0.08, 0.06);
  }

  public menuMove() {
    this.sfxTone(360, 480, 0.04, 'square', 0.06);
  }

  public roundStart() {
    this.sfxTone(220, 220, 0.11, 'sawtooth', 0.11, 0);
    this.sfxTone(330, 330, 0.11, 'sawtooth', 0.11, 0.12);
    this.sfxTone(440, 550, 0.24, 'square', 0.13, 0.24);
  }

  public assistCall() {
    this.sfxTone(620, 930, 0.08, 'square', 0.1, 0);
    this.sfxTone(930, 1240, 0.12, 'triangle', 0.1, 0.07);
  }

  public attackLaunch(domain: CommandDomain, stars: number, isSuper: boolean) {
    if (isSuper) {
      this.sfxTone(880, 1760, 0.12, 'square', 0.15, 0);
      this.sfxTone(1320, 2200, 0.16, 'sawtooth', 0.13, 0.08);
      this.sfxNoise(0.24, 0.14, 0.05, 3200);
    }

    switch (domain) {
      case 'network':
        this.sfxTone(260, 740, 0.18, 'sawtooth', 0.13);
        this.sfxTone(520, 210, 0.22, 'triangle', 0.11, 0.05);
        break;
      case 'system':
        this.sfxTone(165, 48, 0.28, 'sawtooth', 0.17);
        this.sfxNoise(0.24, 0.18, 0, 900);
        break;
      case 'text':
        for (let i = 0; i < Math.min(4, stars + 1); i++) {
          this.sfxTone(1100 - i * 95, 380, 0.07, 'square', 0.09, i * 0.05);
        }
        break;
      case 'monitoring':
        this.sfxTone(440, 660, 0.15, 'triangle', 0.11, 0);
        this.sfxTone(660, 880, 0.18, 'sine', 0.1, 0.08);
        break;
    }
  }

  public hitImpact(stars: number) {
    const heavy = stars >= 3;
    this.sfxNoise(heavy ? 0.2 : 0.11, heavy ? 0.2 : 0.12, 0, heavy ? 1200 : 2200);
    this.sfxTone(heavy ? 140 : 210, 45, heavy ? 0.18 : 0.1, 'square', heavy ? 0.16 : 0.1);
  }

  public syntaxError() {
    this.sfxTone(190, 130, 0.11, 'sawtooth', 0.1);
    this.sfxTone(140, 95, 0.15, 'sawtooth', 0.1, 0.09);
  }

  public overheatAlarm() {
    this.sfxTone(680, 420, 0.1, 'square', 0.09, 0);
    this.sfxTone(680, 420, 0.12, 'square', 0.09, 0.13);
    this.sfxNoise(0.22, 0.08, 0.08, 3500);
  }

  public bsodCrash() {
    this.sfxTone(110, 108, 0.35, 'sawtooth', 0.15);
    this.sfxTone(82, 55, 0.45, 'square', 0.14, 0.1);
    this.sfxNoise(0.4, 0.18, 0.05, 1100);
  }

  public koBoom() {
    this.sfxNoise(0.55, 0.22, 0, 800);
    this.sfxTone(180, 36, 0.55, 'sawtooth', 0.18, 0);
    this.sfxTone(120, 30, 0.65, 'square', 0.14, 0.12);
  }

  public victoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.sfxTone(n, n, idx === 3 ? 0.35 : 0.11, 'square', 0.11, idx * 0.11);
    });
  }
}

export const soundEngine = new ArcadeSoundEngine();
