import { BiomeId, BiomePalette, LevelConfig, WaveConfig, WaveSpawn } from './types';

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  obsidian_reef: {
    id: 'obsidian_reef',
    name: 'Obsidian Reef',
    bg: '#04060B',
    slab: '#080B14',
    grid: '#0E4C5C',
    rim: '#00F5D4',
    primary: '#00F5D4',
    accent: '#FF4D2E',
    fog: '#050912',
  },
  ultraviolet_forge: {
    id: 'ultraviolet_forge',
    name: 'Ultraviolet Forge',
    bg: '#07040E',
    slab: '#0B0716',
    grid: '#41236B',
    rim: '#A855F7',
    primary: '#A855F7',
    accent: '#F59E0B',
    fog: '#090514',
  },
  solar_zenith: {
    id: 'solar_zenith',
    name: 'Solar Zenith',
    bg: '#0B0407',
    slab: '#12080C',
    grid: '#5E1E2E',
    rim: '#FF3B5C',
    primary: '#FFE066',
    accent: '#FF3B5C',
    fog: '#100509',
  },
};

export const LEVELS: LevelConfig[] = [
  // === BIOME 1: OBSIDIAN REEF (L1–L4) ===
  {
    id: 1,
    name: 'First Current',
    biome: 'obsidian_reef',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'homing_turret', x: -12, z: -6, fireDelay: 1.0 },
          { kind: 'homing_turret', x: 12, z: -6, fireDelay: 1.9 },
        ],
      },
      {
        spawns: [
          { kind: 'homing_turret', x: -13.5, z: -4, fireDelay: 0.9 },
          { kind: 'plasma_emitter', x: 0, z: -8, fireDelay: 1.6 },
          { kind: 'homing_turret', x: 13.5, z: -4, fireDelay: 2.1 },
        ],
      },
      {
        spawns: [
          { kind: 'homing_turret', x: -14, z: -6.5, fireDelay: 0.8 },
          { kind: 'homing_turret', x: 14, z: -6.5, fireDelay: 1.5 },
          { kind: 'plasma_emitter', x: -7, z: -8, fireDelay: 2.0 },
          { kind: 'homing_turret', x: 8, z: 7, fireDelay: 2.4 },
        ],
      },
    ],
  },
  {
    id: 2,
    name: 'Tidal Arc',
    biome: 'obsidian_reef',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'plasma_emitter', x: -13, z: -6, fireDelay: 0.8 },
          { kind: 'plasma_emitter', x: 13, z: -6, fireDelay: 1.7 },
          { kind: 'homing_turret', x: 0, z: -8.2, fireDelay: 1.2 },
        ],
      },
      {
        spawns: [
          { kind: 'homing_turret', x: -14.5, z: 0, fireDelay: 0.7 },
          { kind: 'homing_turret', x: 14.5, z: 0, fireDelay: 1.2 },
          { kind: 'plasma_emitter', x: -8, z: 7.5, fireDelay: 1.5 },
          { kind: 'plasma_emitter', x: 8, z: -7.5, fireDelay: 2.1 },
        ],
      },
      {
        spawns: [
          { kind: 'homing_turret', x: -13, z: -7, fireDelay: 0.6 },
          { kind: 'homing_turret', x: 13, z: -7, fireDelay: 1.0 },
          { kind: 'homing_turret', x: -13, z: 7, fireDelay: 1.6 },
          { kind: 'plasma_emitter', x: 13, z: 7, fireDelay: 1.3 },
          { kind: 'plasma_emitter', x: 0, z: -8.4, fireDelay: 2.0 },
        ],
      },
    ],
  },
  {
    id: 3,
    name: 'Refraction Line',
    biome: 'obsidian_reef',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'railgun_drone', x: -14.5, z: -4.5, fireDelay: 1.2 },
          { kind: 'homing_turret', x: 13.5, z: -6, fireDelay: 0.9 },
          { kind: 'splitter_mine', x: 0, z: -8.4, fireDelay: 1.0 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: 14.5, z: -5, fireDelay: 1.0 },
          { kind: 'splitter_mine', x: -12, z: -7.5 },
          { kind: 'splitter_mine', x: 12, z: 7.2 },
          { kind: 'plasma_emitter', x: -13, z: 5.5, fireDelay: 1.4 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: 0, fireDelay: 0.9 },
          { kind: 'railgun_drone', x: 15, z: 0, fireDelay: 2.2 },
          { kind: 'homing_turret', x: -7, z: -8, fireDelay: 1.1 },
          { kind: 'homing_turret', x: 7, z: -8, fireDelay: 1.6 },
          { kind: 'splitter_mine', x: 0, z: 8.2 },
        ],
      },
    ],
  },
  {
    id: 4,
    name: 'Prism Warden',
    biome: 'obsidian_reef',
    isBoss: true,
    bossName: 'PRISM WARDEN',
    waves: [
      {
        spawns: [
          {
            kind: 'plasma_emitter',
            bossKind: 'prism_warden',
            x: 0,
            z: -6.8,
            hp: 24,
            fireDelay: 1.4,
          },
          { kind: 'homing_turret', x: -14, z: -5, fireDelay: 1.8 },
          { kind: 'homing_turret', x: 14, z: -5, fireDelay: 2.6 },
        ],
      },
    ],
  },

  // === BIOME 2: ULTRAVIOLET FORGE (L5–L8) ===
  {
    id: 5,
    name: 'Splitter Cascade',
    biome: 'ultraviolet_forge',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'splitter_mine', x: -13, z: -6 },
          { kind: 'splitter_mine', x: 13, z: -6 },
          { kind: 'homing_turret', x: -8, z: -8, fireDelay: 0.9 },
          { kind: 'homing_turret', x: 8, z: -8, fireDelay: 1.4 },
        ],
      },
      {
        spawns: [
          { kind: 'splitter_mine', x: -14, z: 0 },
          { kind: 'splitter_mine', x: 14, z: 0 },
          { kind: 'splitter_mine', x: 0, z: -8.3 },
          { kind: 'plasma_emitter', x: -10, z: 7.5, fireDelay: 1.2 },
          { kind: 'homing_turret', x: 10, z: 7.5, fireDelay: 1.6 },
        ],
      },
      {
        spawns: [
          { kind: 'splitter_mine', x: -14, z: -6.5 },
          { kind: 'splitter_mine', x: 14, z: -6.5 },
          { kind: 'splitter_mine', x: -14, z: 6.5 },
          { kind: 'homing_turret', x: 0, z: -8.4, fireDelay: 0.8 },
          { kind: 'plasma_emitter', x: 13, z: 6.5, fireDelay: 1.5 },
        ],
      },
    ],
  },
  {
    id: 6,
    name: 'Crossfire Kiln',
    biome: 'ultraviolet_forge',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: -5, fireDelay: 0.9 },
          { kind: 'railgun_drone', x: 15, z: 5, fireDelay: 2.0 },
          { kind: 'plasma_emitter', x: 0, z: -8.2, fireDelay: 1.2 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: 5, fireDelay: 0.8 },
          { kind: 'railgun_drone', x: 15, z: -5, fireDelay: 1.9 },
          { kind: 'plasma_emitter', x: -9, z: -8, fireDelay: 1.1 },
          { kind: 'plasma_emitter', x: 9, z: 8, fireDelay: 1.7 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: 0, fireDelay: 0.8 },
          { kind: 'railgun_drone', x: 15, z: 0, fireDelay: 1.5 },
          { kind: 'railgun_drone', x: 0, z: -8.4, fireDelay: 2.4 },
          { kind: 'homing_turret', x: -11, z: 7.5, fireDelay: 1.0 },
          { kind: 'homing_turret', x: 11, z: 7.5, fireDelay: 1.5 },
        ],
      },
    ],
  },
  {
    id: 7,
    name: 'Singularity Gauntlet',
    biome: 'ultraviolet_forge',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'homing_turret', x: -14, z: -6, fireDelay: 0.6 },
          { kind: 'homing_turret', x: 14, z: -6, fireDelay: 1.0 },
          { kind: 'plasma_emitter', x: 0, z: -8.2, fireDelay: 1.1 },
          { kind: 'splitter_mine', x: -11, z: 7.4 },
          { kind: 'splitter_mine', x: 11, z: 7.4 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: -3, fireDelay: 0.9 },
          { kind: 'railgun_drone', x: 15, z: 3, fireDelay: 1.8 },
          { kind: 'plasma_emitter', x: -8, z: -8, fireDelay: 1.2 },
          { kind: 'plasma_emitter', x: 8, z: -8, fireDelay: 1.7 },
          { kind: 'splitter_mine', x: 0, z: 8.2 },
        ],
      },
      {
        spawns: [
          { kind: 'homing_turret', x: -14.5, z: -6.5, fireDelay: 0.6 },
          { kind: 'homing_turret', x: 14.5, z: -6.5, fireDelay: 0.9 },
          { kind: 'railgun_drone', x: 0, z: -8.4, fireDelay: 1.4 },
          { kind: 'plasma_emitter', x: -14, z: 5.5, fireDelay: 1.1 },
          { kind: 'plasma_emitter', x: 14, z: 5.5, fireDelay: 1.5 },
          { kind: 'splitter_mine', x: -5, z: 8 },
        ],
      },
    ],
  },
  {
    id: 8,
    name: 'Vortex Weaver',
    biome: 'ultraviolet_forge',
    isBoss: true,
    bossName: 'VORTEX WEAVER',
    waves: [
      {
        spawns: [
          {
            kind: 'plasma_emitter',
            bossKind: 'vortex_weaver',
            x: 0,
            z: -6.5,
            hp: 34,
            fireDelay: 1.3,
          },
          { kind: 'homing_turret', x: -14, z: -5, fireDelay: 1.6 },
          { kind: 'splitter_mine', x: 14, z: 6.2 },
        ],
      },
    ],
  },

  // === BIOME 3: SOLAR ZENITH (L9–L12) ===
  {
    id: 9,
    name: 'Corona Barrage',
    biome: 'solar_zenith',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'homing_turret', x: -14.5, z: -6.5, fireDelay: 0.5 },
          { kind: 'homing_turret', x: 14.5, z: -6.5, fireDelay: 0.8 },
          { kind: 'homing_turret', x: -14.5, z: 6.5, fireDelay: 1.1 },
          { kind: 'homing_turret', x: 14.5, z: 6.5, fireDelay: 1.4 },
          { kind: 'railgun_drone', x: 0, z: -8.3, fireDelay: 1.5 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: -4, fireDelay: 0.8 },
          { kind: 'railgun_drone', x: 15, z: -4, fireDelay: 1.4 },
          { kind: 'railgun_drone', x: -15, z: 4, fireDelay: 2.1 },
          { kind: 'homing_turret', x: 0, z: -8.4, fireDelay: 0.7 },
          { kind: 'homing_turret', x: 0, z: 8.4, fireDelay: 1.3 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: -6, fireDelay: 0.8 },
          { kind: 'railgun_drone', x: 15, z: 6, fireDelay: 1.6 },
          { kind: 'homing_turret', x: 15, z: -6, fireDelay: 0.7 },
          { kind: 'homing_turret', x: -15, z: 6, fireDelay: 1.1 },
          { kind: 'plasma_emitter', x: -7, z: -8.2, fireDelay: 1.0 },
          { kind: 'plasma_emitter', x: 7, z: -8.2, fireDelay: 1.5 },
        ],
      },
    ],
  },
  {
    id: 10,
    name: 'Supernova Chain',
    biome: 'solar_zenith',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'splitter_mine', x: -14, z: -6.5 },
          { kind: 'splitter_mine', x: 14, z: -6.5 },
          { kind: 'splitter_mine', x: 0, z: -8.3 },
          { kind: 'plasma_emitter', x: -12, z: 6.8, fireDelay: 1.0 },
          { kind: 'plasma_emitter', x: 12, z: 6.8, fireDelay: 1.5 },
        ],
      },
      {
        spawns: [
          { kind: 'splitter_mine', x: -14.5, z: 0 },
          { kind: 'splitter_mine', x: 14.5, z: 0 },
          { kind: 'railgun_drone', x: -8, z: -8.2, fireDelay: 1.0 },
          { kind: 'railgun_drone', x: 8, z: -8.2, fireDelay: 1.9 },
          { kind: 'homing_turret', x: 0, z: 8.3, fireDelay: 0.9 },
        ],
      },
      {
        spawns: [
          { kind: 'splitter_mine', x: -14, z: -6 },
          { kind: 'splitter_mine', x: 14, z: -6 },
          { kind: 'splitter_mine', x: -14, z: 6 },
          { kind: 'splitter_mine', x: 14, z: 6 },
          { kind: 'railgun_drone', x: 0, z: -8.4, fireDelay: 1.2 },
          { kind: 'plasma_emitter', x: 0, z: 8.4, fireDelay: 1.3 },
        ],
      },
    ],
  },
  {
    id: 11,
    name: 'Apex Perimeter',
    biome: 'solar_zenith',
    isBoss: false,
    waves: [
      {
        spawns: [
          { kind: 'homing_turret', x: -14, z: -6.5, fireDelay: 0.5 },
          { kind: 'homing_turret', x: 14, z: -6.5, fireDelay: 0.9 },
          { kind: 'plasma_emitter', x: -14, z: 6.5, fireDelay: 1.1 },
          { kind: 'plasma_emitter', x: 14, z: 6.5, fireDelay: 1.5 },
          { kind: 'railgun_drone', x: 0, z: -8.4, fireDelay: 1.3 },
          { kind: 'splitter_mine', x: 0, z: 8.2 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: -4, fireDelay: 0.8 },
          { kind: 'railgun_drone', x: 15, z: -4, fireDelay: 1.5 },
          { kind: 'splitter_mine', x: -10, z: -8 },
          { kind: 'splitter_mine', x: 10, z: -8 },
          { kind: 'homing_turret', x: -12, z: 7.5, fireDelay: 0.8 },
          { kind: 'homing_turret', x: 12, z: 7.5, fireDelay: 1.1 },
          { kind: 'plasma_emitter', x: 0, z: 8.4, fireDelay: 1.4 },
        ],
      },
      {
        spawns: [
          { kind: 'railgun_drone', x: -15, z: 0, fireDelay: 0.7 },
          { kind: 'railgun_drone', x: 15, z: 0, fireDelay: 1.3 },
          { kind: 'homing_turret', x: -13, z: -7, fireDelay: 0.6 },
          { kind: 'homing_turret', x: 13, z: -7, fireDelay: 0.9 },
          { kind: 'plasma_emitter', x: -6, z: -8.4, fireDelay: 1.0 },
          { kind: 'plasma_emitter', x: 6, z: -8.4, fireDelay: 1.4 },
          { kind: 'splitter_mine', x: -9, z: 7.8 },
          { kind: 'splitter_mine', x: 9, z: 7.8 },
        ],
      },
    ],
  },
  {
    id: 12,
    name: 'Solaris Core',
    biome: 'solar_zenith',
    isBoss: true,
    bossName: 'SOLARIS CORE',
    waves: [
      {
        spawns: [
          {
            kind: 'plasma_emitter',
            bossKind: 'solaris_core',
            x: 0,
            z: -6.4,
            hp: 48,
            fireDelay: 1.1,
          },
          { kind: 'railgun_drone', x: -14.5, z: -4.5, fireDelay: 2.0 },
          { kind: 'railgun_drone', x: 14.5, z: -4.5, fireDelay: 3.1 },
        ],
      },
    ],
  },
];

export function getLevelById(id: number): LevelConfig {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}

export function getBiomeForEndlessWave(waveNumber: number): BiomeId {
  const cycle = Math.floor((Math.max(1, waveNumber) - 1) / 4) % 3;
  if (cycle === 0) return 'obsidian_reef';
  if (cycle === 1) return 'ultraviolet_forge';
  return 'solar_zenith';
}

export function generateEndlessWave(waveNumber: number): WaveConfig {
  const spawns: WaveSpawn[] = [];
  const isBossWave = waveNumber % 5 === 0;

  if (isBossWave) {
    const bossCycle = ((waveNumber / 5) - 1) % 3;
    const bossKind =
      bossCycle === 0 ? 'prism_warden' : bossCycle === 1 ? 'vortex_weaver' : 'solaris_core';
    spawns.push({
      kind: 'plasma_emitter',
      bossKind,
      x: 0,
      z: -6.5,
      hp: 20 + Math.floor(waveNumber * 2.5),
      fireDelay: 1.2,
    });
  }

  const count = Math.min(9, 2 + Math.floor(waveNumber * 0.65));
  const pool: WaveSpawn['kind'][] =
    waveNumber < 3
      ? ['homing_turret', 'plasma_emitter']
      : waveNumber < 5
        ? ['homing_turret', 'plasma_emitter', 'railgun_drone']
        : ['homing_turret', 'plasma_emitter', 'railgun_drone', 'splitter_mine'];

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + waveNumber * 0.45;
    const rx = 14.2;
    const rz = 8.1;
    const kind = pool[(i + waveNumber) % pool.length];
    spawns.push({
      kind,
      x: Math.cos(angle) * rx,
      z: Math.sin(angle) * rz,
      fireDelay: 0.6 + (i % 4) * 0.45,
    });
  }

  return { spawns };
}
