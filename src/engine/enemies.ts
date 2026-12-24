import { AudioEngine } from './audio';
import {
  ARENA_HALF_H,
  ARENA_HALF_W,
  Enemy,
  PLAYER_RADIUS,
  ProjectileKind,
  WaveSpawn,
} from './types';
import { VectorField } from './vectorField';

export interface EnemyAIContext {
  enemies: Enemy[];
  field: VectorField;
  audio: AudioEngine;
  enemySpeedMult: number;
  spawnProjectile: (
    kind: ProjectileKind,
    x: number,
    z: number,
    vx: number,
    vz: number,
    friendly?: boolean,
    bends?: number
  ) => void;
  spawnEscort: (spawn: WaveSpawn) => void;
  onPlayerHit: () => void;
  emitShockwave: (x: number, z: number, maxRadius: number, color: string, lineWidth?: number) => void;
  emitPopup: (x: number, z: number, text: string, color: string, scale?: number) => void;
  emitShards: (
    x: number,
    z: number,
    color: string,
    count?: number,
    speed?: number,
    scale?: number
  ) => void;
  emitLightFlash: (
    x: number,
    z: number,
    color: string,
    intensity?: number,
    duration?: number
  ) => void;
  onBossPhaseBreak: (boss: Enemy, color: string) => void;
}

export function createEnemyFromSpawn(id: number, spawn: WaveSpawn, speedMult: number): Enemy {
  if (spawn.bossKind === 'prism_warden') {
    const maxHp = spawn.hp ?? 24;
    return {
      id,
      kind: 'plasma_emitter',
      bossKind: 'prism_warden',
      x: spawn.x,
      z: spawn.z,
      targetX: 0,
      targetZ: -6.4,
      vx: 0,
      vz: 0,
      radius: 2.05,
      hp: maxHp,
      maxHp,
      fireTimer: spawn.fireDelay ?? 1.4,
      fireInterval: 2.1 / speedMult,
      chargeTimer: 0,
      chargeDuration: 1.1,
      shieldAngles: [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3],
      shieldArcWidth: 0.72,
      armorPlatesIntact: [true, true, true],
      phase: 1,
      hitFlash: 0,
      spawnAnim: 0,
      recoil: 0,
      recoilAngle: 0,
      rotation: 0,
      scoreValue: 2500,
      age: 0,
      bobOffset: 0,
      specialTimer: 4.5,
    };
  }

  if (spawn.bossKind === 'vortex_weaver') {
    const maxHp = spawn.hp ?? 34;
    return {
      id,
      kind: 'plasma_emitter',
      bossKind: 'vortex_weaver',
      x: spawn.x,
      z: spawn.z,
      targetX: 0,
      targetZ: -6.2,
      vx: 0,
      vz: 0,
      radius: 2.15,
      hp: maxHp,
      maxHp,
      fireTimer: spawn.fireDelay ?? 1.2,
      fireInterval: 1.85 / speedMult,
      chargeTimer: 0,
      chargeDuration: 1.05,
      armorPlatesIntact: [true, true],
      phase: 1,
      hitFlash: 0,
      spawnAnim: 0,
      recoil: 0,
      recoilAngle: 0,
      rotation: 0,
      scoreValue: 3500,
      age: 0,
      bobOffset: 0,
      specialTimer: 2.2,
    };
  }

  if (spawn.bossKind === 'solaris_core') {
    const maxHp = spawn.hp ?? 48;
    return {
      id,
      kind: 'plasma_emitter',
      bossKind: 'solaris_core',
      x: spawn.x,
      z: spawn.z,
      targetX: 0,
      targetZ: -5.8,
      vx: 0,
      vz: 0,
      radius: 2.35,
      hp: maxHp,
      maxHp,
      fireTimer: spawn.fireDelay ?? 1.0,
      fireInterval: 1.55 / speedMult,
      chargeTimer: 0,
      chargeDuration: 1.0,
      shieldAngles: [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5],
      shieldArcWidth: 0.54,
      armorPlatesIntact: [true, true, true, true],
      phase: 1,
      hitFlash: 0,
      spawnAnim: 0,
      recoil: 0,
      recoilAngle: 0,
      rotation: 0,
      scoreValue: 5000,
      age: 0,
      bobOffset: 0,
      specialTimer: 3.4,
    };
  }

  const baseStats: Record<
    Enemy['kind'],
    { hp: number; radius: number; interval: number; score: number }
  > = {
    homing_turret: { hp: 2, radius: 0.92, interval: 2.4, score: 150 },
    plasma_emitter: { hp: 3, radius: 1.02, interval: 2.85, score: 220 },
    railgun_drone: { hp: 2, radius: 0.95, interval: 3.3, score: 280 },
    splitter_mine: { hp: 1, radius: 0.86, interval: 99, score: 200 },
  };
  const st = baseStats[spawn.kind];
  const maxHp = spawn.hp ?? st.hp;

  return {
    id,
    kind: spawn.kind,
    x: spawn.x,
    z: spawn.z,
    targetX: spawn.x,
    targetZ: spawn.z,
    vx: 0,
    vz: 0,
    radius: st.radius,
    hp: maxHp,
    maxHp,
    fireTimer: spawn.fireDelay ?? 1.0 + Math.random() * 0.9,
    fireInterval: st.interval / speedMult,
    chargeTimer: 0,
    chargeDuration: 0.9,
    phase: 1,
    hitFlash: 0,
    spawnAnim: 0,
    recoil: 0,
    recoilAngle: 0,
    rotation: 0,
    scoreValue: st.score,
    age: 0,
    bobOffset: Math.random() * Math.PI * 2,
    specialTimer: 0,
  };
}

function aimAngleToPlayer(enemy: Enemy): number {
  return Math.atan2(-enemy.z, -enemy.x);
}

export function stepEnemies(ctx: EnemyAIContext, dt: number): void {
  for (let i = ctx.enemies.length - 1; i >= 0; i--) {
    const e = ctx.enemies[i];
    if (e.hp <= 0) {
      ctx.enemies.splice(i, 1);
      continue;
    }

    e.age += dt;
    e.rotation += dt * (e.bossKind ? 0.9 : 1.35);
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.spawnAnim < 1) e.spawnAnim = Math.min(1, e.spawnAnim + dt / 0.45);
    if (e.recoil > 0) e.recoil = Math.max(0, e.recoil - dt * 5.2);

    if (e.bossKind) {
      stepBoss(ctx, e, dt);
      continue;
    }

    // Standard enemy movement
    if (e.kind === 'splitter_mine') {
      const dist = Math.hypot(e.x, e.z);
      const speed = 1.65 * ctx.enemySpeedMult;
      if (dist > 0.01) {
        e.vx = (-e.x / dist) * speed;
        e.vz = (-e.z / dist) * speed;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
      }
      if (dist < PLAYER_RADIUS + e.radius) {
        ctx.enemies.splice(i, 1);
        ctx.emitShockwave(e.x, e.z, 3.6, '#FF4D2E', 0.25);
        ctx.onPlayerHit();
      }
      continue;
    }

    // Gentle orbital/bobbing drift around anchor slot
    e.x = e.targetX + Math.sin(e.age * 1.1 + e.bobOffset) * 0.55;
    e.z = e.targetZ + Math.cos(e.age * 0.85 + e.bobOffset) * 0.35;
    e.x = Math.max(-ARENA_HALF_W + 1.5, Math.min(ARENA_HALF_W - 1.5, e.x));
    e.z = Math.max(-ARENA_HALF_H + 1.5, Math.min(ARENA_HALF_H - 1.5, e.z));

    // Railgun telegraph charge
    if (e.kind === 'railgun_drone' && e.chargeTimer > 0) {
      e.chargeTimer -= dt;
      if (e.chargeTimer <= 0) {
        const target = e.chargeTarget ?? { x: 0, z: 0 };
        const ang = Math.atan2(target.z - e.z, target.x - e.x);
        const slugSpeed = 13.5 * ctx.enemySpeedMult;
        ctx.spawnProjectile(
          'rail_slug',
          e.x + Math.cos(ang) * 1.15,
          e.z + Math.sin(ang) * 1.15,
          Math.cos(ang) * slugSpeed,
          Math.sin(ang) * slugSpeed
        );
        e.recoil = 1;
        e.recoilAngle = ang;
        e.chargeTarget = undefined;
        e.fireTimer = e.fireInterval;
      }
      continue;
    }

    e.fireTimer -= dt;
    if (e.fireTimer <= 0) {
      const ang = aimAngleToPlayer(e);
      if (e.kind === 'homing_turret') {
        const spd = 6.3 * ctx.enemySpeedMult;
        ctx.spawnProjectile(
          'homing',
          e.x + Math.cos(ang) * 1.0,
          e.z + Math.sin(ang) * 1.0,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd
        );
        e.recoil = 1;
        e.recoilAngle = ang;
        e.fireTimer = e.fireInterval;
      } else if (e.kind === 'plasma_emitter') {
        const spd = 5.4 * ctx.enemySpeedMult;
        ctx.spawnProjectile(
          'plasma_ring',
          e.x + Math.cos(ang) * 1.1,
          e.z + Math.sin(ang) * 1.1,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd
        );
        e.recoil = 0.85;
        e.recoilAngle = ang;
        e.fireTimer = e.fireInterval;
      } else if (e.kind === 'railgun_drone') {
        e.chargeTimer = e.chargeDuration;
        e.chargeTarget = { x: 0, z: 0 };
        ctx.audio.playRailgunCharge(e.x);
      }
    }
  }
}

function stepBoss(ctx: EnemyAIContext, boss: Enemy, dt: number): void {
  const hpRatio = boss.hp / boss.maxHp;

  // Sweep across upper arena
  const sweepSpeed = boss.bossKind === 'solaris_core' ? 0.65 : 0.45;
  const sweepWidth = boss.bossKind === 'vortex_weaver' ? 8.2 : 6.4;
  boss.x = Math.sin(boss.age * sweepSpeed) * sweepWidth;
  boss.z = -5.8 + Math.cos(boss.age * sweepSpeed * 1.6) * 1.25;

  if (boss.bossKind === 'prism_warden') {
    // 2 phases
    if (boss.phase === 1 && hpRatio < 0.55) {
      boss.phase = 2;
      boss.fireInterval *= 0.8;
      if (boss.armorPlatesIntact) {
        boss.armorPlatesIntact[0] = false;
      }
      ctx.audio.playArmorShatter(boss.x);
      ctx.audio.playBossPhase(boss.x);
      ctx.emitShockwave(boss.x, boss.z, 10, '#00F5D4', 0.35);
      ctx.emitShockwave(boss.x, boss.z, 6.2, '#FFFDF5', 0.22);
      ctx.emitShards(boss.x, boss.z, '#00F5D4', 28, 14, 1.35);
      ctx.emitLightFlash(boss.x, boss.z, '#00F5D4', 44, 0.55);
      ctx.onBossPhaseBreak(boss, '#00F5D4');
      ctx.emitPopup(boss.x, boss.z, 'PHASE 2 — OVERLOAD', '#00F5D4', 1.4);
      ctx.spawnEscort({ kind: 'homing_turret', x: -13.5, z: -3, fireDelay: 1.4 });
      ctx.spawnEscort({ kind: 'homing_turret', x: 13.5, z: -3, fireDelay: 1.8 });
    }

    if (boss.shieldAngles) {
      const spin = boss.phase === 2 ? 1.65 : 1.05;
      for (let i = 0; i < boss.shieldAngles.length; i++) {
        boss.shieldAngles[i] += spin * dt;
      }
    }

    boss.fireTimer -= dt;
    if (boss.fireTimer <= 0) {
      const base = aimAngleToPlayer(boss);
      if (Math.floor(boss.age) % 2 === 0) {
        const fan = boss.phase === 2 ? 3 : 2;
        for (let k = 0; k < fan; k++) {
          const offset = (k - (fan - 1) / 2) * 0.28;
          const spd = 6.2 * ctx.enemySpeedMult;
          ctx.spawnProjectile(
            'homing',
            boss.x + Math.cos(base + offset) * 2.1,
            boss.z + Math.sin(base + offset) * 2.1,
            Math.cos(base + offset) * spd,
            Math.sin(base + offset) * spd
          );
        }
      } else {
        const spd = 5.4 * ctx.enemySpeedMult;
        ctx.spawnProjectile(
          'plasma_ring',
          boss.x + Math.cos(base) * 2.1,
          boss.z + Math.sin(base) * 2.1,
          Math.cos(base) * spd,
          Math.sin(base) * spd
        );
      }
      boss.fireTimer = boss.fireInterval;
    }
    return;
  }

  if (boss.bossKind === 'vortex_weaver') {
    if (boss.phase === 1 && hpRatio < 0.5) {
      boss.phase = 2;
      boss.fireInterval *= 0.78;
      if (boss.armorPlatesIntact) {
        boss.armorPlatesIntact[0] = false;
      }
      ctx.audio.playArmorShatter(boss.x);
      ctx.audio.playBossPhase(boss.x);
      ctx.emitShockwave(boss.x, boss.z, 11, '#A855F7', 0.38);
      ctx.emitShockwave(boss.x, boss.z, 7.0, '#F59E0B', 0.24);
      ctx.emitShards(boss.x, boss.z, '#A855F7', 30, 15, 1.4);
      ctx.emitLightFlash(boss.x, boss.z, '#A855F7', 46, 0.58);
      ctx.onBossPhaseBreak(boss, '#A855F7');
      ctx.emitPopup(boss.x, boss.z, 'PHASE 2 — MAELSTROM', '#A855F7', 1.4);
      ctx.spawnEscort({ kind: 'railgun_drone', x: -14.2, z: -2.5, fireDelay: 1.6 });
    }

    boss.specialTimer -= dt;
    if (boss.specialTimer <= 0) {
      const spin: 1 | -1 = Math.sin(boss.age) >= 0 ? 1 : -1;
      ctx.field.addCounterCurrent(-7.5, -1.5, spin, 4.6, 5.0);
      if (boss.phase === 2) {
        ctx.field.addCounterCurrent(7.5, -1.5, spin === 1 ? -1 : 1, 4.6, 5.0);
      }
      boss.specialTimer = boss.phase === 2 ? 4.4 : 5.6;
    }

    boss.fireTimer -= dt;
    if (boss.fireTimer <= 0) {
      const base = aimAngleToPlayer(boss);
      const count = boss.phase === 2 ? 3 : 2;
      for (let k = 0; k < count; k++) {
        const off = (k - (count - 1) / 2) * 0.42;
        const spd = 5.6 * ctx.enemySpeedMult;
        ctx.spawnProjectile(
          k === 1 && boss.phase === 2 ? 'rail_slug' : 'plasma_ring',
          boss.x + Math.cos(base + off) * 2.1,
          boss.z + Math.sin(base + off) * 2.1,
          Math.cos(base + off) * (k === 1 && boss.phase === 2 ? spd * 2.0 : spd),
          Math.sin(base + off) * (k === 1 && boss.phase === 2 ? spd * 2.0 : spd)
        );
      }
      boss.fireTimer = boss.fireInterval;
    }
    return;
  }

  // SOLARIS CORE — 3-phase orbital fortress
  if (boss.phase === 1 && hpRatio < 0.66) {
    boss.phase = 2;
    boss.fireInterval *= 0.85;
    if (boss.armorPlatesIntact) {
      boss.armorPlatesIntact[0] = false;
      boss.armorPlatesIntact[2] = false;
    }
    ctx.audio.playArmorShatter(boss.x);
    ctx.audio.playBossPhase(boss.x);
    ctx.emitShockwave(boss.x, boss.z, 12, '#FF3B5C', 0.4);
    ctx.emitShockwave(boss.x, boss.z, 7.5, '#FFE066', 0.25);
    ctx.emitShards(boss.x, boss.z, '#FFE066', 32, 16, 1.45);
    ctx.emitLightFlash(boss.x, boss.z, '#FF3B5C', 52, 0.62);
    ctx.onBossPhaseBreak(boss, '#FF3B5C');
    ctx.emitPopup(boss.x, boss.z, 'PHASE 2 — SOLAR FLARE', '#FFE066', 1.45);
    ctx.spawnEscort({ kind: 'splitter_mine', x: -12, z: -4 });
    ctx.spawnEscort({ kind: 'splitter_mine', x: 12, z: -4 });
  } else if (boss.phase === 2 && hpRatio < 0.33) {
    boss.phase = 3;
    boss.fireInterval *= 0.8;
    boss.shieldAngles = undefined; // Exposes overdrive core in final phase
    if (boss.armorPlatesIntact) {
      boss.armorPlatesIntact = [false, false, false, false];
    }
    ctx.audio.playArmorShatter(boss.x);
    ctx.audio.playBossPhase(boss.x);
    ctx.emitShockwave(boss.x, boss.z, 14, '#FFE066', 0.48);
    ctx.emitShockwave(boss.x, boss.z, 9.0, '#FFFDF5', 0.3);
    ctx.emitShards(boss.x, boss.z, '#FFE066', 44, 18, 1.6);
    ctx.emitLightFlash(boss.x, boss.z, '#FFE066', 64, 0.72);
    ctx.onBossPhaseBreak(boss, '#FFE066');
    ctx.emitPopup(boss.x, boss.z, 'PHASE 3 — SUPERNOVA', '#FFFDF5', 1.6);
  }

  if (boss.shieldAngles) {
    const spin = boss.phase === 2 ? 1.8 : 1.15;
    for (let i = 0; i < boss.shieldAngles.length; i++) {
      boss.shieldAngles[i] += spin * dt;
    }
  }

  if (boss.phase >= 2) {
    boss.specialTimer -= dt;
    if (boss.specialTimer <= 0) {
      ctx.field.addCounterCurrent(boss.x > 0 ? -7 : 7, -1, 1, 4.4, 4.2);
      boss.specialTimer = boss.phase === 3 ? 4.2 : 5.5;
    }
  }

  if (boss.chargeTimer > 0) {
    boss.chargeTimer -= dt;
    if (boss.chargeTimer <= 0) {
      const ang = aimAngleToPlayer(boss);
      const spd = 14.5 * ctx.enemySpeedMult;
      for (const off of boss.phase === 3 ? [-0.16, 0, 0.16] : [-0.1, 0.1]) {
        ctx.spawnProjectile(
          'rail_slug',
          boss.x + Math.cos(ang + off) * 2.3,
          boss.z + Math.sin(ang + off) * 2.3,
          Math.cos(ang + off) * spd,
          Math.sin(ang + off) * spd
        );
      }
      boss.chargeTarget = undefined;
      boss.fireTimer = boss.fireInterval;
    }
    return;
  }

  boss.fireTimer -= dt;
  if (boss.fireTimer <= 0) {
    const base = aimAngleToPlayer(boss);
    const cycle = Math.floor(boss.age * 0.8) % 3;
    if (cycle === 2 && boss.phase >= 2) {
      boss.chargeTimer = boss.chargeDuration;
      boss.chargeTarget = { x: 0, z: 0 };
      return;
    }
    const volley = boss.phase === 3 ? 4 : boss.phase === 2 ? 3 : 2;
    for (let k = 0; k < volley; k++) {
      const off = (k - (volley - 1) / 2) * 0.34;
      const kind: ProjectileKind = cycle === 1 ? 'plasma_ring' : 'homing';
      const spd = (kind === 'plasma_ring' ? 5.6 : 6.5) * ctx.enemySpeedMult;
      ctx.spawnProjectile(
        kind,
        boss.x + Math.cos(base + off) * 2.2,
        boss.z + Math.sin(base + off) * 2.2,
        Math.cos(base + off) * spd,
        Math.sin(base + off) * spd
      );
    }
    boss.fireTimer = boss.fireInterval;
  }
}
