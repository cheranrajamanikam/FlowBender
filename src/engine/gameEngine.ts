import { AudioEngine } from './audio';
import { getBendScoreMultiplier, promoteProjectileBend, stepProjectiles } from './combat';
import { createEnemyFromSpawn, stepEnemies } from './enemies';
import {
  BIOME_PALETTES,
  generateEndlessWave,
  getBiomeForEndlessWave,
  getLevelById,
  LEVELS,
} from './levels';
import {
  BiomeId,
  BiomePalette,
  Difficulty,
  Enemy,
  FloatingPopup,
  GameMode,
  GamePhase,
  HudSnapshot,
  LightFlashEvent,
  Projectile,
  ProjectileKind,
  QualityTier,
  SaveData,
  ShardBurstEvent,
  ShockwaveEvent,
  SparkEvent,
  TutorialStep,
  UserSettings,
  WaveConfig,
  WaveSpawn,
} from './types';
import { VectorField } from './vectorField';

const SAVE_KEY = 'flowbender_save_v1';
const COMBO_DURATION = 5.2;

export interface DifficultyConfig {
  label: string;
  maxShields: number;
  enemySpeedMult: number;
  scoreMult: number;
  pulseCooldown: number;
  magnetAssist: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  chill: {
    label: 'Chill Flow',
    maxShields: 5,
    enemySpeedMult: 0.75,
    scoreMult: 1.0,
    pulseCooldown: 1.5,
    magnetAssist: 0.85,
  },
  arcade: {
    label: 'Arcade',
    maxShields: 3,
    enemySpeedMult: 1.0,
    scoreMult: 1.0,
    pulseCooldown: 2.2,
    magnetAssist: 0.42,
  },
  overdrive: {
    label: 'Overdrive',
    maxShields: 3,
    enemySpeedMult: 1.28,
    scoreMult: 2.0,
    pulseCooldown: 2.6,
    magnetAssist: 0.15,
  },
};

export interface QualityPreset {
  label: string;
  dprCap: number;
  emberCount: number;
  bloomScale: number;
  chromaticEnabled: boolean;
  maxDynamicLights: number;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  ultra: {
    label: 'Ultra',
    dprCap: 2,
    emberCount: 4500,
    bloomScale: 1.0,
    chromaticEnabled: true,
    maxDynamicLights: 6,
  },
  balanced: {
    label: 'Balanced',
    dprCap: 1.5,
    emberCount: 2800,
    bloomScale: 0.75,
    chromaticEnabled: true,
    maxDynamicLights: 4,
  },
  eco: {
    label: 'Eco',
    dprCap: 1.0,
    emberCount: 1200,
    bloomScale: 0.5,
    chromaticEnabled: false,
    maxDynamicLights: 2,
  },
};

function defaultSettings(): UserSettings {
  return {
    quality: 'ultra',
    reducedMotion: false,
    highContrast: false,
    sfxEnabled: true,
    musicEnabled: true,
  };
}

function defaultSave(): SaveData {
  return {
    stars: {},
    unlockedLevel: 1,
    highScores: {},
    endlessLeaderboard: [],
    difficulty: 'arcade',
    muted: false,
    settings: defaultSettings(),
  };
}

function loadSave(): SaveData {
  try {
    if (typeof localStorage === 'undefined') return defaultSave();
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const s = parsed.settings;
    const settings: UserSettings = {
      quality:
        s?.quality === 'ultra' || s?.quality === 'balanced' || s?.quality === 'eco'
          ? s.quality
          : 'ultra',
      reducedMotion: Boolean(s?.reducedMotion),
      highContrast: Boolean(s?.highContrast),
      sfxEnabled: s?.sfxEnabled !== false,
      musicEnabled: s?.musicEnabled !== false,
    };
    return {
      stars: parsed.stars ?? {},
      unlockedLevel: Math.max(1, Math.min(LEVELS.length, parsed.unlockedLevel ?? 1)),
      highScores: parsed.highScores ?? {},
      endlessLeaderboard: Array.isArray(parsed.endlessLeaderboard)
        ? parsed.endlessLeaderboard.slice(0, 5)
        : [],
      difficulty:
        parsed.difficulty === 'chill' ||
        parsed.difficulty === 'arcade' ||
        parsed.difficulty === 'overdrive'
          ? parsed.difficulty
          : 'arcade',
      muted: Boolean(parsed.muted),
      settings,
    };
  } catch {
    return defaultSave();
  }
}

function persistSave(save: SaveData): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}

export class GameEngine {
  readonly field = new VectorField();
  readonly audio = new AudioEngine();

  phase: GamePhase = 'title';
  mode: GameMode = 'campaign';
  difficulty: Difficulty = 'arcade';
  levelId = 1;
  biome: BiomeId = 'obsidian_reef';
  biomePalette: BiomePalette = BIOME_PALETTES.obsidian_reef;

  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  shockwaves: ShockwaveEvent[] = [];
  sparks: SparkEvent[] = [];
  shardEvents: ShardBurstEvent[] = [];
  lightFlashes: LightFlashEvent[] = [];
  popups: FloatingPopup[] = [];

  shields = 3;
  maxShields = 3;
  invulnTimer = 0;
  score = 0;
  comboMultiplier = 1;
  comboTimer = 0;
  peakCombo = 1;
  maxBendAchieved = 0;
  waveIndex = 0;
  totalWaves = 1;
  pulseCooldownTimer = 0;
  trauma = 0;
  perimeterFlash = 0;
  perimeterFlashColor = '#00F5D4';
  hitStopTimer = 0;
  slowMoTimer = 0;
  slowMoDuration = 0.35;
  timeScale = 1.0;
  chromaticPulse = 0;
  zoomPunch = 0;
  lastFloorImpact = { x: 0, z: 0, age: 99, intensity: 0 };
  time = 0;
  tutorialStep: TutorialStep = 'none';
  earnedStars = 0;
  isNewBest = false;
  endlessRank: number | null = null;
  cursorWorldX = 0;
  cursorWorldZ = 0;
  vortexHeld = false;

  save: SaveData;

  private nextEnemyId = 1;
  private nextProjectileId = 1;
  private nextEffectId = 1;
  private waveClearDelay = 0;
  private listeners = new Set<(snap: HudSnapshot) => void>();
  private notifyAccum = 0;
  private brushSpeedSmooth = 0;
  private takenDamageThisLevel = false;

  constructor() {
    this.save = loadSave();
    this.difficulty = this.save.difficulty;
    this.audio.setMuted(this.save.muted);
    this.audio.setSfxEnabled(this.save.settings.sfxEnabled);
    this.audio.setMusicEnabled(this.save.settings.musicEnabled);
    this.maxShields = DIFFICULTY_CONFIGS[this.difficulty].maxShields;
    this.shields = this.maxShields;
  }

  subscribe(listener: (snap: HudSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  emitSnapshot(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  getSnapshot(): HudSnapshot {
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    const lvl = getLevelById(this.levelId);
    const bossEnemy = this.enemies.find((e) => Boolean(e.bossKind));
    const comboTierLabel =
      this.comboMultiplier >= 16
        ? 'OVERLOAD!'
        : this.comboMultiplier >= 8
          ? 'WHITE-HOT!'
          : this.comboMultiplier >= 4
            ? 'ULTRAVIOLET'
            : this.comboMultiplier >= 2
              ? 'TURQUOISE'
              : 'FLOW';

    return {
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      levelId: this.levelId,
      levelName: this.mode === 'endless' ? `Wave ${this.waveIndex + 1}` : lvl.name,
      biome: this.biome,
      biomeName: this.biomePalette.name,
      waveIndex: this.waveIndex,
      totalWaves: this.mode === 'endless' ? 0 : this.totalWaves,
      score: this.score,
      shields: this.shields,
      maxShields: this.maxShields,
      comboMultiplier: this.comboMultiplier,
      comboTimer: this.comboTimer,
      comboDuration: COMBO_DURATION,
      comboTierLabel,
      peakCombo: this.peakCombo,
      maxBendAchieved: this.maxBendAchieved,
      pulseReady: this.pulseCooldownTimer <= 0,
      pulseCooldownRatio: Math.max(0, Math.min(1, 1 - this.pulseCooldownTimer / cfg.pulseCooldown)),
      muted: this.save.muted,
      settings: { ...this.save.settings },
      tutorialStep: this.tutorialStep,
      earnedStars: this.earnedStars,
      isNewBest: this.isNewBest,
      endlessRank: this.endlessRank,
      boss: bossEnemy
        ? {
            name:
              bossEnemy.bossKind === 'prism_warden'
                ? 'PRISM WARDEN'
                : bossEnemy.bossKind === 'vortex_weaver'
                  ? 'VORTEX WEAVER'
                  : 'SOLARIS CORE',
            hp: Math.max(0, bossEnemy.hp),
            maxHp: bossEnemy.maxHp,
            phase: bossEnemy.phase,
            totalPhases: bossEnemy.bossKind === 'solaris_core' ? 3 : 2,
          }
        : null,
      save: {
        ...this.save,
        stars: { ...this.save.stars },
        highScores: { ...this.save.highScores },
        endlessLeaderboard: [...this.save.endlessLeaderboard],
        settings: { ...this.save.settings },
      },
    };
  }

  startTitle(): void {
    this.phase = 'title';
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.sparks = [];
    this.shardEvents = [];
    this.lightFlashes = [];
    this.popups = [];
    this.tutorialStep = 'none';
    this.biome = 'obsidian_reef';
    this.biomePalette = BIOME_PALETTES.obsidian_reef;
    this.audio.setAmbientEnabled(false);
    this.emitSnapshot();
  }

  startLevel(levelId: number): void {
    const lvl = getLevelById(levelId);
    this.mode = 'campaign';
    this.levelId = lvl.id;
    this.biome = lvl.biome;
    this.biomePalette = BIOME_PALETTES[lvl.biome];
    this.totalWaves = lvl.waves.length;
    this.resetRunState();
    this.tutorialStep = lvl.id === 1 ? 'drag' : 'none';
    this.spawnWave(lvl.waves[0]);
    this.phase = 'playing';
    this.audio.unlock();
    this.audio.setAmbientEnabled(true);
    this.emitSnapshot();
  }

  startEndless(): void {
    this.mode = 'endless';
    this.levelId = 0;
    this.biome = getBiomeForEndlessWave(1);
    this.biomePalette = BIOME_PALETTES[this.biome];
    this.totalWaves = 0;
    this.resetRunState();
    this.tutorialStep = 'none';
    this.spawnWave(generateEndlessWave(1));
    this.phase = 'playing';
    this.audio.unlock();
    this.audio.setAmbientEnabled(true);
    this.emitSnapshot();
  }

  private resetRunState(): void {
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    this.field.clear();
    this.enemies = [];
    this.projectiles = [];
    this.shockwaves = [];
    this.sparks = [];
    this.shardEvents = [];
    this.lightFlashes = [];
    this.popups = [];
    this.shields = cfg.maxShields;
    this.maxShields = cfg.maxShields;
    this.invulnTimer = 0.6;
    this.score = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.peakCombo = 1;
    this.maxBendAchieved = 0;
    this.waveIndex = 0;
    this.waveClearDelay = 0;
    this.pulseCooldownTimer = 0;
    this.trauma = 0;
    this.hitStopTimer = 0;
    this.slowMoTimer = 0;
    this.timeScale = 1.0;
    this.earnedStars = 0;
    this.isNewBest = false;
    this.endlessRank = null;
    this.takenDamageThisLevel = false;
  }

  private spawnWave(wave: WaveConfig): void {
    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    for (const spawn of wave.spawns) {
      this.spawnEnemy(spawn, cfg.enemySpeedMult);
    }
  }

  private spawnEnemy(spawn: WaveSpawn, speedMult: number): void {
    const enemy = createEnemyFromSpawn(this.nextEnemyId++, spawn, speedMult);
    this.enemies.push(enemy);
    this.emitShockwave(spawn.x, spawn.z, 2.2, this.biomePalette.accent, 0.14);
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.updateBrushWhoosh(0);
      this.emitSnapshot();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitSnapshot();
    }
  }

  restart(): void {
    if (this.mode === 'endless') {
      this.startEndless();
    } else {
      this.startLevel(this.levelId);
    }
  }

  setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
    this.save.difficulty = difficulty;
    persistSave(this.save);
    if (this.phase === 'title') {
      this.maxShields = DIFFICULTY_CONFIGS[difficulty].maxShields;
      this.shields = this.maxShields;
    }
    this.emitSnapshot();
  }

  toggleMute(): void {
    const next = !this.save.muted;
    this.save.muted = next;
    this.audio.setMuted(next);
    persistSave(this.save);
    this.emitSnapshot();
  }

  updateSettings(patch: Partial<UserSettings>): void {
    this.save.settings = { ...this.save.settings, ...patch };
    this.audio.setSfxEnabled(this.save.settings.sfxEnabled);
    this.audio.setMusicEnabled(this.save.settings.musicEnabled);
    persistSave(this.save);
    this.emitSnapshot();
  }

  setCursorWorld(x: number, z: number): void {
    this.cursorWorldX = x;
    this.cursorWorldZ = z;
  }

  pointerDrag(x0: number, z0: number, x1: number, z1: number, nowSec: number): void {
    this.audio.unlock();
    this.cursorWorldX = x1;
    this.cursorWorldZ = z1;

    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'gameover') {
      return;
    }

    const strength = this.phase === 'title' ? 0.85 : 1.05;
    const speed = this.field.paintStroke(x0, z0, x1, z1, strength, nowSec);
    if (speed > 0) {
      this.brushSpeedSmooth = Math.max(this.brushSpeedSmooth, speed);
    }

    const vortex = this.field.recordPointerSample(x1, z1, nowSec);
    if (vortex) {
      this.onVortexSpawned(vortex.x, vortex.z);
    }
  }

  triggerVortex(x = this.cursorWorldX, z = this.cursorWorldZ): void {
    this.audio.unlock();
    if (this.phase !== 'playing' && this.phase !== 'title') return;
    const v = this.field.spawnVortex(x, z, 1, 2.7);
    this.onVortexSpawned(v.x, v.z);
  }

  private onVortexSpawned(x: number, z: number): void {
    this.audio.playVortexSpawn(x);
    this.emitShockwave(x, z, 4.8, '#A855F7', 0.22);
    this.perimeterFlash = Math.max(this.perimeterFlash, 0.35);
    this.perimeterFlashColor = '#A855F7';
    if (this.phase === 'playing' && this.tutorialStep === 'swirl') {
      this.tutorialStep = 'done';
      this.emitPopup(x, z, 'VORTEX MASTERED!', '#A855F7', 1.2);
      this.emitSnapshot();
    }
  }

  triggerPulse(): void {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.pulseCooldownTimer > 0) return;

    const cfg = DIFFICULTY_CONFIGS[this.difficulty];
    this.pulseCooldownTimer = cfg.pulseCooldown;
    this.field.emitRadialPulse(0, 0, 8.2, 28);
    this.audio.playPulse();
    this.trauma = Math.min(1, this.trauma + 0.32);
    this.perimeterFlash = 0.7;
    this.perimeterFlashColor = '#00F5D4';
    this.emitShockwave(0, 0, 8.6, '#00F5D4', 0.3);
    this.emitLightFlash(0, 0, '#00F5D4', 28, 0.38);

    // Deflect close-range hostile projectiles immediately
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      const dist = Math.hypot(p.x, p.z);
      if (dist < 7.8 && !p.friendly) {
        const nx = dist > 0.01 ? p.x / dist : 1;
        const nz = dist > 0.01 ? p.z / dist : 0;
        const speed = p.baseSpeed * 1.8;
        p.vx = nx * speed;
        p.vz = nz * speed;
        promoteProjectileBend(p, 1);
        this.registerCombo(p.bends);
        if (this.tutorialStep === 'drag') {
          this.tutorialStep = 'none';
        }
      }
    }
    this.emitSnapshot();
  }

  spawnProjectile(
    kind: ProjectileKind,
    x: number,
    z: number,
    vx: number,
    vz: number,
    friendly = false,
    bends = 0
  ): Projectile {
    const baseSpeed = Math.max(4, Math.hypot(vx, vz));
    const proj: Projectile = {
      id: this.nextProjectileId++,
      kind,
      x,
      z,
      vx,
      vz,
      baseSpeed,
      radius:
        kind === 'plasma_ring' ? 0.65 : kind === 'rail_slug' ? 0.48 : kind === 'micro_missile' ? 0.36 : 0.44,
      bends,
      friendly,
      bendCooldown: friendly ? 0.14 : 0,
      turnAccum: 0,
      heading: Math.atan2(vz, vx),
      bankAngle: 0,
      trail: [{ x, z }],
      pierceCount: bends >= 3 ? 6 : bends === 2 ? 1 : 0,
      hitIds: [],
      inVortexId: null,
      vortexTime: 0,
      age: 0,
      maxAge: kind === 'rail_slug' ? 5.5 : kind === 'micro_missile' ? 4.5 : 8.5,
    };
    this.projectiles.push(proj);
    return proj;
  }

  registerCombo(bends: number): void {
    const mult = getBendScoreMultiplier(bends);
    if (mult >= this.comboMultiplier) {
      this.comboMultiplier = mult;
    } else if (this.comboMultiplier < 16) {
      this.comboMultiplier = Math.max(this.comboMultiplier, mult);
    }
    this.comboTimer = COMBO_DURATION;
    if (this.comboMultiplier > this.peakCombo) {
      this.peakCombo = this.comboMultiplier;
    }
    if (bends > this.maxBendAchieved) {
      this.maxBendAchieved = bends;
    }
  }

  emitShockwave(x: number, z: number, maxRadius: number, color: string, lineWidth = 0.2): void {
    this.shockwaves.push({
      id: this.nextEffectId++,
      x,
      z,
      radius: 0.3,
      maxRadius,
      color,
      age: 0,
      duration: 0.48,
      lineWidth,
    });
  }

  emitSparks(x: number, z: number, color: string, count: number, speed = 12): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.sparks.push({
        id: this.nextEffectId++,
        x,
        y: 0.35,
        z,
        vx: Math.cos(ang) * spd,
        vy: 1.5 + Math.random() * 4.5,
        vz: Math.sin(ang) * spd,
        color,
        age: 0,
        duration: 0.28 + Math.random() * 0.28,
        size: 0.16 + Math.random() * 0.18,
      });
    }
    if (this.sparks.length > 260) {
      this.sparks.splice(0, this.sparks.length - 260);
    }
  }

  emitShards(x: number, z: number, color: string, count = 12, speed = 10, scale = 1): void {
    this.shardEvents.push({ x, z, color, count, speed, scale });
    if (this.shardEvents.length > 24) {
      this.shardEvents.shift();
    }
  }

  emitLightFlash(x: number, z: number, color: string, intensity = 24, duration = 0.32): void {
    this.lightFlashes.push({ x, z, color, intensity, duration });
    if (this.lightFlashes.length > 12) {
      this.lightFlashes.shift();
    }
  }

  triggerChromaticPulse(strength = 1.0): void {
    this.chromaticPulse = Math.max(this.chromaticPulse, Math.min(1.5, strength));
  }

  triggerZoomPunch(strength = 1.0): void {
    this.zoomPunch = Math.max(this.zoomPunch, Math.min(1.4, strength));
  }

  triggerSlowMo(duration = 0.35, minScale = 0.25): void {
    this.slowMoDuration = Math.max(0.1, duration);
    this.slowMoTimer = this.slowMoDuration;
    this.timeScale = Math.max(0.15, Math.min(1, minScale));
  }

  emitPopup(x: number, z: number, text: string, color: string, scale = 1): void {
    this.popups.push({
      id: this.nextEffectId++,
      x,
      y: 1.2,
      z,
      text,
      color,
      scale,
      age: 0,
      duration: 0.92,
    });
    if (this.popups.length > 18) {
      this.popups.shift();
    }
  }

  emitTitleRipple(x: number, z: number, strength = 1.0): void {
    if (this.phase !== 'title') return;
    this.field.emitRadialPulse(x, z, 4.4, 14 * strength);
    this.emitShockwave(x, z, 3.8 + strength * 1.4, '#00F5D4', 0.16);
    this.lastFloorImpact = { x, z, age: 0, intensity: 0.55 * strength };
    this.emitLightFlash(x, z, '#00F5D4', 18 * strength, 0.35);
  }

  private handlePlayerHit(): void {
    this.shields = Math.max(0, this.shields - 1);
    this.takenDamageThisLevel = true;
    this.invulnTimer = 1.25;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.trauma = Math.min(1, this.trauma + 0.72);
    this.perimeterFlash = 0.95;
    this.perimeterFlashColor = '#FF4D2E';
    this.lastFloorImpact = { x: 0, z: 0, age: 0, intensity: 1.0 };
    this.audio.playPlayerHit();
    this.emitShockwave(0, 0, 5.2, '#FF4D2E', 0.32);
    this.emitSparks(0, 0, '#FF4D2E', 20, 14);
    this.emitPopup(0, 0, 'SHIELD BREACH', '#FF4D2E', 1.25);

    if (this.shields <= 0) {
      this.triggerGameOver();
    } else {
      this.emitSnapshot();
    }
  }

  private handleVictory(): void {
    this.phase = 'victory';
    this.audio.playVictory();
    this.audio.setAmbientEnabled(false);

    // Compute 1–3 star rating
    let stars = 1;
    if (!this.takenDamageThisLevel || this.maxBendAchieved >= 3) {
      stars = 3;
    } else if (this.shields >= Math.min(2, this.maxShields)) {
      stars = 2;
    }
    this.earnedStars = stars;

    const prevStars = this.save.stars[this.levelId] ?? 0;
    if (stars > prevStars) this.save.stars[this.levelId] = stars;

    const prevHigh = this.save.highScores[this.levelId] ?? 0;
    if (this.score > prevHigh) {
      this.save.highScores[this.levelId] = this.score;
      this.isNewBest = true;
    }

    if (this.levelId >= this.save.unlockedLevel && this.levelId < LEVELS.length) {
      this.save.unlockedLevel = this.levelId + 1;
    }

    persistSave(this.save);
    this.emitSnapshot();
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.audio.playGameOver();
    this.audio.setAmbientEnabled(false);

    if (this.mode === 'endless') {
      const entry = {
        score: this.score,
        wave: this.waveIndex + 1,
        difficulty: this.difficulty,
        date: new Date().toISOString().slice(0, 10),
      };
      const board = [...this.save.endlessLeaderboard, entry].sort((a, b) => b.score - a.score);
      const rankIdx = board.indexOf(entry);
      this.endlessRank = rankIdx < 5 ? rankIdx + 1 : null;
      this.save.endlessLeaderboard = board.slice(0, 5);
      this.isNewBest = rankIdx === 0 && this.score > 0;
      persistSave(this.save);
    }

    this.emitSnapshot();
  }

  update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.time += dt;

    // Decay brush audio smoothly with stereo X panning
    this.brushSpeedSmooth *= Math.exp(-8 * dt);
    this.audio.updateBrushWhoosh(this.brushSpeedSmooth, this.cursorWorldX);

    // Trauma, chromatic pulse, zoom punch & perimeter flash always animate smoothly
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.perimeterFlash = Math.max(0, this.perimeterFlash - dt * 2.2);
    this.chromaticPulse = Math.max(0, this.chromaticPulse - dt * (1 / 0.12));
    this.zoomPunch = Math.max(0, this.zoomPunch - dt * 5.2);
    this.lastFloorImpact.age = Math.min(99, this.lastFloorImpact.age + dt);

    // Adaptive 112 BPM music escalation
    const hasBoss = this.enemies.some((e) => Boolean(e.bossKind));
    const musicTarget =
      this.phase === 'playing'
        ? this.comboMultiplier >= 4 || hasBoss
          ? 'intense'
          : 'combat'
        : 'calm';
    this.audio.stepMusic(dt, musicTarget);

    // Animate shockwaves, sparks & popups even during hit-stop
    this.stepEffects(dt);

    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'gameover') {
      return;
    }

    // Vector field stays alive on Title screen too
    this.field.step(dt);

    if (this.phase === 'title') {
      // Gentle living vortex orbit on title screen
      if (this.field.vortices.length === 0 && Math.sin(this.time * 0.45) > 0.96) {
        this.field.emitRadialPulse(Math.sin(this.time) * 8, Math.cos(this.time) * 4, 4.5, 10);
      }
      return;
    }

    // Hit-stop freeze frame (40ms punch on White-Hot hits)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Cinematic slow-motion easing (0.25x -> 1.0x over 350ms on boss breaks)
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      const t = 1 - this.slowMoTimer / this.slowMoDuration;
      this.timeScale = 0.25 + 0.75 * (t * t);
    } else {
      this.timeScale = 1.0;
    }
    const simDt = dt * this.timeScale;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.pulseCooldownTimer > 0) {
      this.pulseCooldownTimer = Math.max(0, this.pulseCooldownTimer - dt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.comboMultiplier = 1;
      }
    }

    const cfg = DIFFICULTY_CONFIGS[this.difficulty];

    // Enemies AI
    stepEnemies(
      {
        enemies: this.enemies,
        field: this.field,
        audio: this.audio,
        enemySpeedMult: cfg.enemySpeedMult,
        spawnProjectile: (kind, x, z, vx, vz, friendly, bends) => {
          this.spawnProjectile(kind, x, z, vx, vz, friendly, bends);
        },
        spawnEscort: (spawn) => this.spawnEnemy(spawn, cfg.enemySpeedMult),
        onPlayerHit: () => this.handlePlayerHit(),
        emitShockwave: (x, z, r, c, w) => this.emitShockwave(x, z, r, c, w),
        emitPopup: (x, z, t, c, s) => this.emitPopup(x, z, t, c, s),
        emitShards: (x, z, c, n, s, sc) => this.emitShards(x, z, c, n, s, sc),
        emitLightFlash: (x, z, c, i, d) => this.emitLightFlash(x, z, c, i, d),
        onBossPhaseBreak: (_boss, color) => {
          this.triggerSlowMo(0.35, 0.25);
          this.triggerChromaticPulse(1.0);
          this.triggerZoomPunch(0.95);
          this.trauma = Math.min(1, this.trauma + 0.75);
          this.perimeterFlash = 0.9;
          this.perimeterFlashColor = color;
        },
      },
      simDt
    );

    // Projectiles & Deflection Physics
    stepProjectiles(
      {
        field: this.field,
        projectiles: this.projectiles,
        enemies: this.enemies,
        audio: this.audio,
        magnetAssist: cfg.magnetAssist,
        scoreMult: cfg.scoreMult,
        isInvulnerable: this.invulnTimer > 0,
        addScore: (pts) => {
          this.score += pts;
        },
        registerCombo: (bends) => this.registerCombo(bends),
        onBendAchieved: (bends) => {
          if (bends >= 3) {
            this.perimeterFlash = 0.85;
            this.perimeterFlashColor = '#FFE066';
            this.triggerChromaticPulse(0.75);
            this.triggerZoomPunch(0.65);
          }
          if (this.tutorialStep === 'drag' && bends >= 1) {
            this.tutorialStep = 'none';
            this.emitSnapshot();
          }
        },
        onPlayerHit: () => this.handlePlayerHit(),
        onEnemyKilled: (enemy, whiteHot) => {
          this.lastFloorImpact = {
            x: enemy.x,
            z: enemy.z,
            age: 0,
            intensity: enemy.bossKind ? 1.3 : whiteHot ? 1.0 : 0.7,
          };
          if (enemy.bossKind) {
            this.audio.playBossShatter(enemy.x);
            this.trauma = 1.0;
            this.hitStopTimer = 0.08;
            this.triggerSlowMo(0.45, 0.22);
            this.perimeterFlash = 1.0;
            this.perimeterFlashColor = '#FFE066';
            this.triggerChromaticPulse(1.25);
            this.triggerZoomPunch(1.1);
            this.emitShockwave(enemy.x, enemy.z, 15, '#FFE066', 0.5);
            this.emitShockwave(enemy.x, enemy.z, 9.5, '#FFFDF5', 0.32);
            this.emitSparks(enemy.x, enemy.z, '#FFE066', 48, 22);
          } else {
            this.trauma = Math.min(1, this.trauma + (whiteHot ? 0.36 : 0.16));
            if (whiteHot) {
              this.triggerChromaticPulse(0.9);
              this.triggerZoomPunch(0.8);
            }
          }
          this.emitSnapshot();
        },
        onHitStop: (secs, tr) => {
          this.hitStopTimer = Math.max(this.hitStopTimer, secs);
          this.trauma = Math.min(1, this.trauma + tr);
          if (secs >= 0.038) {
            this.triggerChromaticPulse(0.85);
            this.triggerZoomPunch(0.7);
          }
        },
        emitShockwave: (x, z, r, c, w) => this.emitShockwave(x, z, r, c, w),
        emitSparks: (x, z, c, n, s) => this.emitSparks(x, z, c, n, s),
        emitShards: (x, z, c, n, s, sc) => this.emitShards(x, z, c, n, s, sc),
        emitLightFlash: (x, z, c, i, d) => this.emitLightFlash(x, z, c, i, d),
        emitPopup: (x, z, t, c, s) => this.emitPopup(x, z, t, c, s),
        spawnProjectile: (kind, x, z, vx, vz, friendly, bends) =>
          this.spawnProjectile(kind, x, z, vx, vz, friendly, bends),
      },
      simDt
    );

    // Wave progression check
    if (this.phase === 'playing' && this.enemies.length === 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 0.75) {
        this.waveClearDelay = 0;
        if (this.mode === 'endless') {
          this.waveIndex += 1;
          const nextBiome = getBiomeForEndlessWave(this.waveIndex + 1);
          this.biome = nextBiome;
          this.biomePalette = BIOME_PALETTES[nextBiome];
          this.spawnWave(generateEndlessWave(this.waveIndex + 1));
          this.emitPopup(0, -2.5, `WAVE ${this.waveIndex + 1}`, this.biomePalette.primary, 1.35);
          this.emitSnapshot();
        } else {
          const lvl = getLevelById(this.levelId);
          if (this.waveIndex + 1 < lvl.waves.length) {
            this.waveIndex += 1;
            this.spawnWave(lvl.waves[this.waveIndex]);
            if (lvl.id === 1 && this.waveIndex === 1) {
              this.tutorialStep = 'swirl';
            }
            this.emitPopup(0, -2.5, `WAVE ${this.waveIndex + 1}`, this.biomePalette.primary, 1.25);
            this.emitSnapshot();
          } else {
            this.handleVictory();
            return;
          }
        }
      }
    } else {
      this.waveClearDelay = 0;
    }

    // Throttled HUD updates (~15Hz)
    this.notifyAccum += dt;
    if (this.notifyAccum >= 0.065) {
      this.notifyAccum = 0;
      this.emitSnapshot();
    }
  }

  private stepEffects(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = Math.min(1, sw.age / sw.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      sw.radius = 0.25 + (sw.maxRadius - 0.25) * eased;
      if (sw.age >= sw.duration) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.age += dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      sp.vy -= 14 * dt;
      if (sp.y < 0.05) {
        sp.y = 0.05;
        sp.vy *= -0.35;
      }
      if (sp.age >= sp.duration) {
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.y += dt * 1.45;
      if (pop.age >= pop.duration) {
        this.popups.splice(i, 1);
      }
    }
  }
}
