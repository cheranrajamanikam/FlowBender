import { describe, expect, it } from 'vitest';
import { AudioEngine } from '../audio';
import {
  checkEnemyProjectileCollision,
  getBendScoreMultiplier,
  getBendSpeedMultiplier,
  isWhiteHot,
  promoteProjectileBend,
} from '../combat';
import { createEnemyFromSpawn } from '../enemies';
import { GameEngine, QUALITY_PRESETS } from '../gameEngine';
import { generateEndlessWave, getBiomeForEndlessWave, LEVELS } from '../levels';
import { packVectorFieldToRGBA } from '../../render/fieldTexture';
import { GRID_H, GRID_W, Projectile } from '../types';
import { VectorField } from '../vectorField';

function makeMockProjectile(overrides: Partial<Projectile> = {}): Projectile {
  return {
    id: 1,
    kind: 'homing',
    x: 0,
    z: 0,
    vx: 8,
    vz: 0,
    baseSpeed: 8,
    radius: 0.45,
    bends: 0,
    friendly: false,
    bendCooldown: 0,
    turnAccum: 0,
    heading: 0,
    bankAngle: 0,
    trail: [],
    pierceCount: 0,
    hitIds: [],
    inVortexId: null,
    vortexTime: 0,
    age: 0,
    maxAge: 8,
    ...overrides,
  };
}

describe('VectorField', () => {
  it('injects jetstream velocity, interpolates bilinearly, and decays exponentially', () => {
    const field = new VectorField();
    field.paintStroke(-4, 0, 4, 0, 1.0, 0.1);
    const center = field.sample(0, 0);
    expect(center.vx).toBeGreaterThan(2);
    expect(Math.abs(center.vz)).toBeLessThan(0.5);
    expect(center.energy).toBeGreaterThan(2);

    const beforeDecay = center.energy;
    field.step(0.5);
    const afterDecay = field.sample(0, 0).energy;
    expect(afterDecay).toBeLessThan(beforeDecay);
    expect(afterDecay).toBeGreaterThan(0);
  });

  it('auto-detects circular swirl curl gesture and spawns a Vortex at centroid', () => {
    const field = new VectorField();
    const cx = 3;
    const cz = -2;
    const r = 2.6;
    let spawned = null;
    for (let i = 0; i <= 16; i++) {
      const ang = (i / 16) * Math.PI * 1.9;
      const t = i * 0.025;
      const v = field.recordPointerSample(cx + Math.cos(ang) * r, cz + Math.sin(ang) * r, t);
      if (v) spawned = v;
    }
    expect(spawned).not.toBeNull();
    expect(field.vortices.length).toBe(1);
    expect(Math.hypot(spawned!.x - cx, spawned!.z - cz)).toBeLessThan(1.5);
  });
});

describe('Combat 3-curve supercharge & shield piercing', () => {
  it('scales speed, score multiplier, pierce count, and White-Hot status across bends', () => {
    const proj = makeMockProjectile();
    expect(getBendSpeedMultiplier(0)).toBe(1.0);
    expect(getBendScoreMultiplier(0)).toBe(1);
    expect(isWhiteHot(0)).toBe(false);

    promoteProjectileBend(proj, 1);
    expect(proj.bends).toBe(1);
    expect(proj.friendly).toBe(true);
    expect(getBendSpeedMultiplier(proj.bends)).toBe(1.8);
    expect(getBendScoreMultiplier(proj.bends)).toBe(2);
    expect(Math.hypot(proj.vx, proj.vz)).toBeCloseTo(8 * 1.8, 2);

    promoteProjectileBend(proj, 1);
    expect(proj.bends).toBe(2);
    expect(getBendSpeedMultiplier(proj.bends)).toBe(2.5);
    expect(getBendScoreMultiplier(proj.bends)).toBe(4);
    expect(proj.pierceCount).toBe(1);

    promoteProjectileBend(proj, 1);
    expect(proj.bends).toBe(3);
    expect(isWhiteHot(proj.bends)).toBe(true);
    expect(getBendSpeedMultiplier(proj.bends)).toBe(3.2);
    expect(getBendScoreMultiplier(proj.bends)).toBe(8);
    expect(getBendScoreMultiplier(4)).toBe(16);
    expect(proj.pierceCount).toBeGreaterThanOrEqual(4);
  });

  it('blocks 1-curve shots on Prism Warden shield plate but penetrates with 2+ curve shots', () => {
    const boss = createEnemyFromSpawn(
      10,
      { kind: 'plasma_emitter', bossKind: 'prism_warden', x: 0, z: 0, hp: 24 },
      1.0
    );
    boss.shieldAngles = [0]; // Shield facing +X

    const makeCtx = (proj: Projectile) => ({
      field: new VectorField(),
      projectiles: [proj],
      enemies: [boss],
      audio: new AudioEngine(),
      magnetAssist: 0.4,
      scoreMult: 1,
      isInvulnerable: false,
      addScore: () => {},
      registerCombo: () => {},
      onBendAchieved: () => {},
      onPlayerHit: () => {},
      onEnemyKilled: () => {},
      onHitStop: () => {},
      emitShockwave: () => {},
      emitSparks: () => {},
      emitShards: () => {},
      emitLightFlash: () => {},
      emitPopup: () => {},
      spawnProjectile: () => makeMockProjectile(),
    });

    const weakShot = makeMockProjectile({ x: 2.2, z: 0, vx: -12, vz: 0, bends: 1, friendly: true });
    expect(checkEnemyProjectileCollision(makeCtx(weakShot), weakShot, boss)).toBe('blocked');
    expect(boss.hp).toBe(24);

    const chargedShot = makeMockProjectile({
      x: 2.2,
      z: 0,
      vx: -20,
      vz: 0,
      bends: 2,
      friendly: true,
    });
    expect(checkEnemyProjectileCollision(makeCtx(chargedShot), chargedShot, boss)).toBe('hit');
    expect(boss.hp).toBe(22);

    const hotShot = makeMockProjectile({
      id: 2,
      x: 2.2,
      z: 0,
      vx: -25,
      vz: 0,
      bends: 3,
      friendly: true,
    });
    expect(checkEnemyProjectileCollision(makeCtx(hotShot), hotShot, boss)).toBe('hit');
    expect(boss.hp).toBe(18);
  });
});

describe('Levels & GameEngine progression', () => {
  it('contains 12 levels across 3 biomes with bosses on sectors 4, 8, and 12', () => {
    expect(LEVELS).toHaveLength(12);
    expect(LEVELS.filter((l) => l.biome === 'obsidian_reef')).toHaveLength(4);
    expect(LEVELS.filter((l) => l.biome === 'ultraviolet_forge')).toHaveLength(4);
    expect(LEVELS.filter((l) => l.biome === 'solar_zenith')).toHaveLength(4);
    expect(LEVELS.filter((l) => l.isBoss).map((l) => l.id)).toEqual([4, 8, 12]);
  });

  it('cycles biomes and spawns mini-bosses every 5 waves in Endless mode', () => {
    expect(getBiomeForEndlessWave(1)).toBe('obsidian_reef');
    expect(getBiomeForEndlessWave(5)).toBe('ultraviolet_forge');
    expect(getBiomeForEndlessWave(9)).toBe('solar_zenith');
    const wave5 = generateEndlessWave(5);
    expect(wave5.spawns.some((s) => Boolean(s.bossKind))).toBe(true);
  });

  it('clears waves, awards 3 stars, and unlocks next sector on victory', () => {
    const engine = new GameEngine();
    engine.startLevel(1);
    expect(engine.phase).toBe('playing');
    expect(engine.tutorialStep).toBe('drag');

    // Clear all 3 waves of Level 1 (update clamps dt to 0.05s per tick)
    const advance = (secs: number) => {
      const steps = Math.ceil(secs / 0.05);
      for (let i = 0; i < steps; i++) engine.update(0.05);
    };

    engine.enemies = [];
    advance(0.8);
    expect(engine.waveIndex).toBe(1);
    expect(engine.tutorialStep).toBe('swirl');

    engine.enemies = [];
    advance(0.8);
    expect(engine.waveIndex).toBe(2);

    engine.enemies = [];
    advance(0.8);
    expect(engine.phase).toBe('victory');
    expect(engine.earnedStars).toBe(3);
    expect(engine.save.unlockedLevel).toBeGreaterThanOrEqual(2);
  });
});

describe('V2 Upgrade: Field DataTexture, Quality Tiers, Adaptive Audio & Boss Armor', () => {
  it('packs 72x42 VectorField into RGBA bytes with velocity, energy, and vortex alpha', () => {
    const field = new VectorField();
    const zeroBuf = packVectorFieldToRGBA(field);
    expect(zeroBuf.length).toBe(GRID_W * GRID_H * 4);
    const centerIdx = (Math.floor(GRID_H / 2) * GRID_W + Math.floor(GRID_W / 2)) * 4;
    expect(zeroBuf[centerIdx]).toBe(128);
    expect(zeroBuf[centerIdx + 1]).toBe(128);
    expect(zeroBuf[centerIdx + 2]).toBe(0);
    expect(zeroBuf[centerIdx + 3]).toBe(0);

    field.paintStroke(-4, 0, 4, 0, 1.2, 0.1);
    const strokeBuf = packVectorFieldToRGBA(field);
    expect(strokeBuf[centerIdx]).toBeGreaterThan(140);
    expect(strokeBuf[centerIdx + 2]).toBeGreaterThan(30);

    field.spawnVortex(0, 0, 1, 2.5);
    field.step(0.05);
    const vortexBuf = packVectorFieldToRGBA(field);
    const ringIdx = (Math.floor(GRID_H / 2) * GRID_W + Math.floor(GRID_W / 2) + 4) * 4;
    expect(vortexBuf[ringIdx + 3]).toBeGreaterThan(0);
  });

  it('defines Ultra/Balanced/Eco presets and persists UserSettings changes', () => {
    expect(QUALITY_PRESETS.ultra.emberCount).toBe(4500);
    expect(QUALITY_PRESETS.balanced.emberCount).toBe(2800);
    expect(QUALITY_PRESETS.eco.emberCount).toBe(1200);
    expect(QUALITY_PRESETS.ultra.dprCap).toBe(2);
    expect(QUALITY_PRESETS.balanced.dprCap).toBe(1.5);
    expect(QUALITY_PRESETS.eco.dprCap).toBe(1.0);
    expect(QUALITY_PRESETS.eco.chromaticEnabled).toBe(false);

    const engine = new GameEngine();
    engine.updateSettings({
      quality: 'eco',
      reducedMotion: true,
      highContrast: true,
      sfxEnabled: false,
      musicEnabled: false,
    });
    const snap = engine.getSnapshot();
    expect(snap.settings.quality).toBe('eco');
    expect(snap.settings.reducedMotion).toBe(true);
    expect(snap.settings.highContrast).toBe(true);
    expect(engine.audio.isSfxEnabled()).toBe(false);
    expect(engine.audio.isMusicEnabled()).toBe(false);
  });

  it('escalates adaptive 112 BPM music from calm to combat to intense on combos and bosses', () => {
    const engine = new GameEngine();
    engine.update(0.05);
    expect(engine.audio.getMusicState()).toBe('calm');

    engine.startLevel(1);
    engine.update(0.05);
    expect(engine.audio.getMusicState()).toBe('combat');

    engine.comboMultiplier = 4;
    engine.update(0.05);
    expect(engine.audio.getMusicState()).toBe('intense');

    engine.startLevel(4); // Prism Warden boss
    engine.update(0.05);
    expect(engine.audio.getMusicState()).toBe('intense');

    engine.startTitle();
    engine.update(0.05);
    expect(engine.audio.getMusicState()).toBe('calm');
  });

  it('detaches boss armor plates and triggers slow-motion on Prism Warden phase break', () => {
    const engine = new GameEngine();
    engine.startLevel(4);
    const boss = engine.enemies.find((e) => e.bossKind === 'prism_warden');
    expect(boss).toBeDefined();
    expect(boss!.armorPlatesIntact).toEqual([true, true, true]);

    boss!.hp = Math.floor(boss!.maxHp * 0.45);
    engine.update(0.05);

    expect(boss!.phase).toBe(2);
    expect(boss!.armorPlatesIntact![0]).toBe(false);
    expect(engine.timeScale).toBeLessThan(0.5);
    expect(engine.shardEvents.length).toBeGreaterThan(0);
  });
});
