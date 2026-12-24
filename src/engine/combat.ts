import { AudioEngine } from './audio';
import {
  ARENA_HALF_H,
  ARENA_HALF_W,
  Enemy,
  PLAYER_RADIUS,
  Projectile,
  ProjectileKind,
} from './types';
import { VectorField } from './vectorField';

export interface CombatContext {
  field: VectorField;
  projectiles: Projectile[];
  enemies: Enemy[];
  audio: AudioEngine;
  magnetAssist: number;
  scoreMult: number;
  isInvulnerable: boolean;
  addScore: (points: number) => void;
  registerCombo: (bends: number) => void;
  onBendAchieved: (bends: number, proj: Projectile) => void;
  onPlayerHit: () => void;
  onEnemyKilled: (enemy: Enemy, whiteHot: boolean) => void;
  onHitStop: (seconds: number, trauma: number) => void;
  emitShockwave: (x: number, z: number, maxRadius: number, color: string, lineWidth?: number) => void;
  emitSparks: (x: number, z: number, color: string, count: number, speed?: number) => void;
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
  emitPopup: (x: number, z: number, text: string, color: string, scale?: number) => void;
  spawnProjectile: (
    kind: ProjectileKind,
    x: number,
    z: number,
    vx: number,
    vz: number,
    friendly?: boolean,
    bends?: number
  ) => Projectile;
}

export function getBendSpeedMultiplier(bends: number): number {
  if (bends <= 0) return 1.0;
  if (bends === 1) return 1.8;
  if (bends === 2) return 2.5;
  return 3.2;
}

export function getBendScoreMultiplier(bends: number): number {
  if (bends <= 0) return 1;
  if (bends === 1) return 2;
  if (bends === 2) return 4;
  if (bends === 3) return 8;
  return 16;
}

export function getBendDamage(bends: number, kind: ProjectileKind): number {
  const base = bends >= 3 ? 4 : bends === 2 ? 2 : 1;
  return kind === 'rail_slug' && bends >= 1 ? base + 1 : base;
}

export function isWhiteHot(bends: number): boolean {
  return bends >= 3;
}

export function getBendColor(bends: number): string {
  if (bends <= 0) return '#FF4D2E';
  if (bends === 1) return '#00F5D4';
  if (bends === 2) return '#A855F7';
  return '#FFE066';
}

export function promoteProjectileBend(proj: Projectile, count = 1): void {
  proj.bends += count;
  proj.friendly = true;
  proj.pierceCount = proj.bends >= 3 ? 6 : proj.bends === 2 ? 1 : 0;

  const targetSpeed = proj.baseSpeed * getBendSpeedMultiplier(proj.bends);
  const currentSpeed = Math.hypot(proj.vx, proj.vz);
  if (currentSpeed > 0.001) {
    const scale = targetSpeed / currentSpeed;
    proj.vx *= scale;
    proj.vz *= scale;
  } else {
    proj.vx = Math.cos(proj.heading) * targetSpeed;
    proj.vz = Math.sin(proj.heading) * targetSpeed;
  }
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isBlockedByShield(enemy: Enemy, projX: number, projZ: number, proj: Projectile): boolean {
  if (!enemy.shieldAngles || enemy.shieldAngles.length === 0) return false;
  // 2+ curve shots or White-Hot beams punch straight through shield plates
  if (proj.bends >= 2 || isWhiteHot(proj.bends)) return false;

  const incomingAngle = Math.atan2(projZ - enemy.z, projX - enemy.x);
  const halfArc = (enemy.shieldArcWidth ?? 0.58) * 0.5;
  for (let i = 0; i < enemy.shieldAngles.length; i++) {
    const diff = Math.abs(normalizeAngle(incomingAngle - enemy.shieldAngles[i]));
    if (diff <= halfArc) return true;
  }
  return false;
}

export function checkEnemyProjectileCollision(
  ctx: CombatContext,
  proj: Projectile,
  enemy: Enemy
): 'miss' | 'blocked' | 'hit' {
  if (proj.hitIds.includes(enemy.id)) return 'miss';
  const dist = Math.hypot(proj.x - enemy.x, proj.z - enemy.z);
  if (dist >= proj.radius + enemy.radius) return 'miss';

  if (isBlockedByShield(enemy, proj.x, proj.z, proj)) {
    // Bounce back outward
    const nx = (proj.x - enemy.x) / (dist || 1);
    const nz = (proj.z - enemy.z) / (dist || 1);
    const speed = Math.hypot(proj.vx, proj.vz);
    proj.vx = nx * speed;
    proj.vz = nz * speed;
    proj.x = enemy.x + nx * (enemy.radius + proj.radius + 0.12);
    proj.z = enemy.z + nz * (enemy.radius + proj.radius + 0.12);
    proj.hitIds.push(enemy.id);
    ctx.audio.playShieldBlock(proj.x);
    ctx.emitSparks(proj.x, proj.z, '#94A3B8', 8, 9);
    ctx.emitPopup(enemy.x, enemy.z, 'BLOCKED — 2× CURVE', '#94A3B8', 0.85);
    return 'blocked';
  }

  const whiteHot = isWhiteHot(proj.bends);
  const damage = getBendDamage(proj.bends, proj.kind);
  enemy.hp -= damage;
  enemy.hitFlash = 0.2;
  proj.hitIds.push(enemy.id);

  const color = getBendColor(proj.bends);
  ctx.emitSparks(proj.x, proj.z, color, whiteHot ? 26 : 12, whiteHot ? 18 : 11);

  if (whiteHot) {
    ctx.onHitStop(0.04, 0.58);
    ctx.emitShockwave(enemy.x, enemy.z, 5.4, '#FFE066', 0.3);
    ctx.emitShockwave(enemy.x, enemy.z, 3.2, '#FFFDF5', 0.22);
    ctx.emitLightFlash(enemy.x, enemy.z, '#FFE066', 38, 0.44);
  } else {
    ctx.emitShockwave(enemy.x, enemy.z, 2.4, color, 0.16);
    ctx.emitLightFlash(enemy.x, enemy.z, color, 18, 0.24);
  }

  const killed = enemy.hp <= 0;
  ctx.audio.playEnemyHit(killed, whiteHot, enemy.x);

  if (killed) {
    const scoreGain = Math.round(
      enemy.scoreValue * getBendScoreMultiplier(proj.bends) * ctx.scoreMult
    );
    ctx.addScore(scoreGain);
    ctx.emitShards(
      enemy.x,
      enemy.z,
      color,
      enemy.bossKind ? 38 : whiteHot ? 18 : 12,
      enemy.bossKind ? 14 : 9,
      enemy.bossKind ? 1.55 : 1.0
    );
    ctx.emitPopup(
      enemy.x,
      enemy.z,
      whiteHot ? `WHITE-HOT +${scoreGain}` : `+${scoreGain}`,
      color,
      whiteHot ? 1.4 : 1.05
    );
    ctx.emitShockwave(
      enemy.x,
      enemy.z,
      enemy.bossKind ? 12 : 4.2,
      color,
      enemy.bossKind ? 0.45 : 0.24
    );
    ctx.emitLightFlash(
      enemy.x,
      enemy.z,
      color,
      enemy.bossKind ? 48 : 26,
      enemy.bossKind ? 0.65 : 0.34
    );
    ctx.onEnemyKilled(enemy, whiteHot);

    // Splitter Mine bursts into 4 friendly micro-missiles targeting remaining enemies
    if (enemy.kind === 'splitter_mine' && !enemy.bossKind) {
      const others = ctx.enemies.filter((e) => e.id !== enemy.id && e.hp > 0);
      for (let m = 0; m < 4; m++) {
        let dirAngle = (m / 4) * Math.PI * 2 + Math.PI * 0.25;
        if (others.length > 0) {
          const target = others[m % others.length];
          dirAngle = Math.atan2(target.z - enemy.z, target.x - enemy.x) + (m - 1.5) * 0.14;
        }
        const spd = 11.5;
        ctx.spawnProjectile(
          'micro_missile',
          enemy.x + Math.cos(dirAngle) * 0.7,
          enemy.z + Math.sin(dirAngle) * 0.7,
          Math.cos(dirAngle) * spd,
          Math.sin(dirAngle) * spd,
          true,
          Math.max(1, proj.bends)
        );
      }
    }
  } else {
    const hitPts = Math.round(60 * getBendScoreMultiplier(proj.bends) * ctx.scoreMult);
    ctx.addScore(hitPts);
    if (enemy.bossKind) {
      ctx.emitShards(proj.x, proj.z, color, 6, 8, 0.85);
    }
    ctx.emitPopup(enemy.x, enemy.z, `${damage} DMG`, color, whiteHot ? 1.25 : 0.9);
  }

  return 'hit';
}

function triggerBendFeedback(ctx: CombatContext, proj: Projectile): void {
  const color = getBendColor(proj.bends);
  ctx.audio.playDeflect(proj.bends, proj.x);
  ctx.registerCombo(proj.bends);
  ctx.onBendAchieved(proj.bends, proj);

  if (proj.bends === 1) {
    ctx.emitPopup(proj.x, proj.z, '1× DEFLECT', color, 0.95);
    ctx.emitShockwave(proj.x, proj.z, 1.8, color, 0.12);
  } else if (proj.bends === 2) {
    ctx.emitPopup(proj.x, proj.z, '2× CHARGED', color, 1.15);
    ctx.emitShockwave(proj.x, proj.z, 2.5, color, 0.16);
  } else if (proj.bends === 3) {
    ctx.emitPopup(proj.x, proj.z, '3× WHITE-HOT!', '#FFFDF5', 1.45);
    ctx.emitShockwave(proj.x, proj.z, 4.4, '#FFE066', 0.26);
    ctx.emitShockwave(proj.x, proj.z, 2.8, '#FFFDF5', 0.18);
    ctx.onHitStop(0.04, 0.46);
  } else {
    ctx.emitPopup(proj.x, proj.z, `${proj.bends}× OVERLOAD!`, '#FFE066', 1.55);
    ctx.emitShockwave(proj.x, proj.z, 4.8, '#FFE066', 0.26);
  }
}

export function stepProjectiles(ctx: CombatContext, dt: number): void {
  const sample = { vx: 0, vz: 0, energy: 0, vortex: 0 };

  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const p = ctx.projectiles[i];
    p.age += dt;
    if (p.bendCooldown > 0) p.bendCooldown = Math.max(0, p.bendCooldown - dt);

    if (p.age >= p.maxAge) {
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // Plasma rings gently expand as they travel
    if (p.kind === 'plasma_ring') {
      p.radius = Math.min(1.55, 0.62 + p.age * 0.24);
    }

    const prevHeading = p.heading;

    // 1. Active Vortex orbital capture & slingshot
    let capturedBy: number | null = null;
    for (let vi = 0; vi < ctx.field.vortices.length; vi++) {
      const v = ctx.field.vortices[vi];
      const dx = p.x - v.x;
      const dz = p.z - v.z;
      const dist = Math.hypot(dx, dz);
      if (dist < v.radius) {
        capturedBy = v.id;
        p.inVortexId = v.id;
        p.vortexTime += dt;

        const r = Math.max(0.45, dist);
        const rx = dx / r;
        const rz = dz / r;
        const tx = -rz * v.spin;
        const tz = rx * v.spin;

        const accel = 46;
        p.vx += (tx * accel - rx * 14) * dt;
        p.vz += (tz * accel - rz * 14) * dt;

        // After brief accelerating orbit, promote bend and fling outward at up to 3x speed
        if (p.vortexTime >= 0.32) {
          promoteProjectileBend(p, 1);
          const launchSpeed = Math.max(p.baseSpeed * 3.0, Math.hypot(p.vx, p.vz));
          // Aim fling toward nearest enemy if available, else tangential sling
          const nearest = findNearestEnemy(ctx.enemies, p.x, p.z);
          if (nearest) {
            const ang = Math.atan2(nearest.z - p.z, nearest.x - p.x);
            p.vx = Math.cos(ang) * launchSpeed;
            p.vz = Math.sin(ang) * launchSpeed;
          } else {
            p.vx = tx * launchSpeed;
            p.vz = tz * launchSpeed;
          }
          p.bendCooldown = 0.25;
          p.vortexTime = 0;
          p.inVortexId = null;
          p.turnAccum = 0;
          triggerBendFeedback(ctx, p);
        }
        break;
      }
    }

    if (capturedBy === null && p.inVortexId !== null) {
      // Slingshot exit boost
      if (p.bendCooldown <= 0) {
        promoteProjectileBend(p, 1);
        p.bendCooldown = 0.22;
        triggerBendFeedback(ctx, p);
      }
      p.inVortexId = null;
      p.vortexTime = 0;
    }

    // 2. Vector field steering & bend tracking
    ctx.field.sample(p.x, p.z, sample);
    if (sample.energy > 0.25 && capturedBy === null) {
      const steerFactor = p.kind === 'rail_slug' ? 2.5 : p.kind === 'plasma_ring' ? 3.8 : 4.6;
      p.vx += sample.vx * steerFactor * dt;
      p.vz += sample.vz * steerFactor * dt;
    }

    // 3. Homing dart tracks Player Core while hostile
    if (p.kind === 'homing' && !p.friendly && capturedBy === null) {
      const toCenterAngle = Math.atan2(-p.z, -p.x);
      const curAngle = Math.atan2(p.vz, p.vx);
      const diff = normalizeAngle(toCenterAngle - curAngle);
      const turnRate = 1.45 * dt;
      const newAngle = curAngle + Math.max(-turnRate, Math.min(turnRate, diff));
      const spd = Math.hypot(p.vx, p.vz);
      p.vx = Math.cos(newAngle) * spd;
      p.vz = Math.sin(newAngle) * spd;
    }

    // 4. Friendly magnet assist toward nearest enemy in front cone
    if (p.friendly && ctx.magnetAssist > 0 && capturedBy === null) {
      const curAngle = Math.atan2(p.vz, p.vx);
      let bestTarget: Enemy | null = null;
      let bestScore = Infinity;
      for (let ei = 0; ei < ctx.enemies.length; ei++) {
        const e = ctx.enemies[ei];
        if (e.hp <= 0 || p.hitIds.includes(e.id)) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const dist = Math.hypot(dx, dz);
        const angleDiff = Math.abs(normalizeAngle(Math.atan2(dz, dx) - curAngle));
        if (angleDiff < 0.85 && dist < bestScore) {
          bestScore = dist;
          bestTarget = e;
        }
      }
      if (bestTarget) {
        const targetAngle = Math.atan2(bestTarget.z - p.z, bestTarget.x - p.x);
        const diff = normalizeAngle(targetAngle - curAngle);
        const assistTurn = (1.6 + ctx.magnetAssist * 2.2) * dt;
        const newAngle = curAngle + Math.max(-assistTurn, Math.min(assistTurn, diff));
        const spd = Math.hypot(p.vx, p.vz);
        p.vx = Math.cos(newAngle) * spd;
        p.vz = Math.sin(newAngle) * spd;
      }
    }

    // Keep speed smoothly regulated around target tier speed
    const targetSpeed = p.baseSpeed * getBendSpeedMultiplier(p.bends);
    const curSpeed = Math.hypot(p.vx, p.vz);
    if (curSpeed > 0.001) {
      const blended = curSpeed + (targetSpeed - curSpeed) * Math.min(1, dt * 6);
      const scale = blended / curSpeed;
      p.vx *= scale;
      p.vz *= scale;
    }

    // Advance position & heading with smooth roll banking
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.heading = Math.atan2(p.vz, p.vx);
    const turnDelta = normalizeAngle(p.heading - prevHeading);
    const targetBank = Math.max(-0.85, Math.min(0.85, turnDelta * 9.5));
    p.bankAngle += (targetBank - p.bankAngle) * Math.min(1, dt * 10);

    // Measure bend accumulation when inside strong painted flow
    if (sample.energy > 1.8 && capturedBy === null && p.bendCooldown <= 0) {
      p.turnAccum += Math.abs(turnDelta);
      if (p.turnAccum >= 0.62) {
        p.turnAccum = 0;
        promoteProjectileBend(p, 1);
        p.bendCooldown = 0.22;
        triggerBendFeedback(ctx, p);
      }
    } else if (sample.energy <= 1.2) {
      p.turnAccum = Math.max(0, p.turnAccum - dt * 1.4);
    }

    // Update ribbon trail
    p.trail.push({ x: p.x, z: p.z });
    const maxTrail = isWhiteHot(p.bends) ? 22 : 16;
    if (p.trail.length > maxTrail) {
      p.trail.shift();
    }

    // Out-of-bounds cleanup
    if (Math.abs(p.x) > ARENA_HALF_W + 4 || Math.abs(p.z) > ARENA_HALF_H + 4) {
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // 5. Hostile projectile vs Player Core
    if (!p.friendly) {
      const distCenter = Math.hypot(p.x, p.z);
      if (distCenter < PLAYER_RADIUS + p.radius * 0.85) {
        ctx.projectiles.splice(i, 1);
        if (!ctx.isInvulnerable) {
          ctx.onPlayerHit();
        }
        continue;
      }
    } else {
      // 6. Friendly projectile vs Enemies / Boss
      let destroyed = false;
      for (let ei = ctx.enemies.length - 1; ei >= 0; ei--) {
        const enemy = ctx.enemies[ei];
        if (enemy.hp <= 0) continue;
        const result = checkEnemyProjectileCollision(ctx, p, enemy);
        if (result === 'hit') {
          if (p.pierceCount > 0) {
            p.pierceCount--;
          } else {
            destroyed = true;
            break;
          }
        }
      }
      if (destroyed) {
        ctx.projectiles.splice(i, 1);
      }
    }
  }
}

function findNearestEnemy(enemies: Enemy[], x: number, z: number): Enemy | null {
  let best: Enemy | null = null;
  let bestD = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}
