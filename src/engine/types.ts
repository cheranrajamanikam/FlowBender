export const ARENA_HALF_W = 18;
export const ARENA_HALF_H = 10.5;
export const GRID_W = 72;
export const GRID_H = 42;
export const PLAYER_RADIUS = 1.15;

export interface Vec2 {
  x: number;
  z: number;
}

export type Difficulty = 'chill' | 'arcade' | 'overdrive';
export type QualityTier = 'ultra' | 'balanced' | 'eco';
export type GameMode = 'campaign' | 'endless';

export interface UserSettings {
  quality: QualityTier;
  reducedMotion: boolean;
  highContrast: boolean;
  sfxEnabled: boolean;
  musicEnabled: boolean;
}
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type BiomeId = 'obsidian_reef' | 'ultraviolet_forge' | 'solar_zenith';
export type TutorialStep = 'none' | 'drag' | 'swirl' | 'done';

export interface BiomePalette {
  id: BiomeId;
  name: string;
  bg: string;
  slab: string;
  grid: string;
  rim: string;
  primary: string;
  accent: string;
  fog: string;
}

export interface Vortex {
  id: number;
  x: number;
  z: number;
  spin: 1 | -1;
  radius: number;
  strength: number;
  age: number;
  duration: number;
  rotation: number;
}

export interface CounterCurrent {
  id: number;
  x: number;
  z: number;
  spin: 1 | -1;
  radius: number;
  strength: number;
  age: number;
  duration: number;
  rotation: number;
}

export interface CurrentRibbonPoint {
  x: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  maxAge: number;
  strength: number;
}

export interface CurrentRibbon {
  id: number;
  points: CurrentRibbonPoint[];
  lastUpdate: number;
  isVortexTint?: boolean;
}

export interface FieldSample {
  vx: number;
  vz: number;
  energy: number;
  vortex: number;
}

export type ProjectileKind = 'homing' | 'plasma_ring' | 'rail_slug' | 'micro_missile';

export interface TrailPoint {
  x: number;
  z: number;
}

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  baseSpeed: number;
  radius: number;
  bends: number;
  friendly: boolean;
  bendCooldown: number;
  turnAccum: number;
  heading: number;
  bankAngle: number;
  trail: TrailPoint[];
  pierceCount: number;
  hitIds: number[];
  inVortexId: number | null;
  vortexTime: number;
  age: number;
  maxAge: number;
}

export type EnemyKind = 'homing_turret' | 'plasma_emitter' | 'railgun_drone' | 'splitter_mine';
export type BossKind = 'prism_warden' | 'vortex_weaver' | 'solaris_core';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  bossKind?: BossKind;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  vx: number;
  vz: number;
  radius: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  fireInterval: number;
  chargeTimer: number;
  chargeDuration: number;
  chargeTarget?: Vec2;
  shieldAngles?: number[];
  shieldArcWidth?: number;
  armorPlatesIntact?: boolean[];
  phase: number;
  hitFlash: number;
  spawnAnim: number;
  recoil: number;
  recoilAngle: number;
  rotation: number;
  scoreValue: number;
  age: number;
  bobOffset: number;
  specialTimer: number;
}

export interface WaveSpawn {
  kind: EnemyKind;
  bossKind?: BossKind;
  x: number;
  z: number;
  hp?: number;
  fireDelay?: number;
}

export interface WaveConfig {
  spawns: WaveSpawn[];
}

export interface LevelConfig {
  id: number;
  name: string;
  biome: BiomeId;
  waves: WaveConfig[];
  isBoss: boolean;
  bossName?: string;
}

export interface ShockwaveEvent {
  id: number;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  color: string;
  age: number;
  duration: number;
  lineWidth: number;
}

export interface SparkEvent {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  age: number;
  duration: number;
  size: number;
}

export interface ShardBurstEvent {
  x: number;
  z: number;
  color: string;
  count: number;
  speed: number;
  scale: number;
}

export interface LightFlashEvent {
  x: number;
  z: number;
  color: string;
  intensity: number;
  duration: number;
}

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  scale: number;
  age: number;
  duration: number;
}

export interface EndlessEntry {
  score: number;
  wave: number;
  difficulty: Difficulty;
  date: string;
}

export interface SaveData {
  stars: Record<number, number>;
  unlockedLevel: number;
  highScores: Record<number, number>;
  endlessLeaderboard: EndlessEntry[];
  difficulty: Difficulty;
  muted: boolean;
  settings: UserSettings;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: Difficulty;
  levelId: number;
  levelName: string;
  biome: BiomeId;
  biomeName: string;
  waveIndex: number;
  totalWaves: number;
  score: number;
  shields: number;
  maxShields: number;
  comboMultiplier: number;
  comboTimer: number;
  comboDuration: number;
  comboTierLabel: string;
  peakCombo: number;
  maxBendAchieved: number;
  pulseReady: boolean;
  pulseCooldownRatio: number;
  muted: boolean;
  settings: UserSettings;
  tutorialStep: TutorialStep;
  earnedStars: number;
  isNewBest: boolean;
  endlessRank: number | null;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: number;
    totalPhases: number;
  } | null;
  save: SaveData;
}
