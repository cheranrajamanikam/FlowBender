import {
  ARENA_HALF_H,
  ARENA_HALF_W,
  CounterCurrent,
  CurrentRibbon,
  FieldSample,
  GRID_H,
  GRID_W,
  Vortex,
} from './types';

interface PointerSample {
  x: number;
  z: number;
  t: number;
}

const MAX_FIELD_SPEED = 28;
const DECAY_RATE = 1.55;
const MAX_VORTICES = 3;
const MAX_RIBBONS = 24;
const RIBBON_MAX_AGE = 0.85;

export class VectorField {
  readonly width = GRID_W;
  readonly height = GRID_H;
  readonly vx: Float32Array;
  readonly vz: Float32Array;
  readonly vortexEnergy: Float32Array;

  vortices: Vortex[] = [];
  counterCurrents: CounterCurrent[] = [];
  ribbons: CurrentRibbon[] = [];

  private nextVortexId = 1;
  private nextCounterId = 1;
  private nextRibbonId = 1;
  private activeRibbonId: number | null = null;
  private pointerHistory: PointerSample[] = [];
  private swirlCooldown = 0;

  constructor() {
    const size = this.width * this.height;
    this.vx = new Float32Array(size);
    this.vz = new Float32Array(size);
    this.vortexEnergy = new Float32Array(size);
  }

  worldToGrid(x: number, z: number): { gx: number; gz: number } {
    const u = (x + ARENA_HALF_W) / (ARENA_HALF_W * 2);
    const v = (z + ARENA_HALF_H) / (ARENA_HALF_H * 2);
    return {
      gx: u * (this.width - 1),
      gz: v * (this.height - 1),
    };
  }

  sample(x: number, z: number, out?: FieldSample): FieldSample {
    const target = out ?? { vx: 0, vz: 0, energy: 0, vortex: 0 };
    const u = (x + ARENA_HALF_W) / (ARENA_HALF_W * 2);
    const v = (z + ARENA_HALF_H) / (ARENA_HALF_H * 2);
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      target.vx = 0;
      target.vz = 0;
      target.energy = 0;
      target.vortex = 0;
      return target;
    }

    const gx = u * (this.width - 1);
    const gz = v * (this.height - 1);
    const x0 = Math.floor(gx);
    const z0 = Math.floor(gz);
    const x1 = Math.min(x0 + 1, this.width - 1);
    const z1 = Math.min(z0 + 1, this.height - 1);
    const fx = gx - x0;
    const fz = gz - z0;

    const i00 = z0 * this.width + x0;
    const i10 = z0 * this.width + x1;
    const i01 = z1 * this.width + x0;
    const i11 = z1 * this.width + x1;

    const w00 = (1 - fx) * (1 - fz);
    const w10 = fx * (1 - fz);
    const w01 = (1 - fx) * fz;
    const w11 = fx * fz;

    const vx = this.vx[i00] * w00 + this.vx[i10] * w10 + this.vx[i01] * w01 + this.vx[i11] * w11;
    const vz = this.vz[i00] * w00 + this.vz[i10] * w10 + this.vz[i01] * w01 + this.vz[i11] * w11;
    const vortex =
      this.vortexEnergy[i00] * w00 +
      this.vortexEnergy[i10] * w10 +
      this.vortexEnergy[i01] * w01 +
      this.vortexEnergy[i11] * w11;

    target.vx = vx;
    target.vz = vz;
    target.energy = Math.hypot(vx, vz);
    target.vortex = vortex;
    return target;
  }

  paintStroke(x0: number, z0: number, x1: number, z1: number, strengthMultiplier = 1, nowSec = 0): number {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.04) return 0;

    const nx = dx / dist;
    const nz = dz / dist;
    const speedMag = Math.min(26, 7.5 + dist * 16) * strengthMultiplier;
    const radius = 2.6;
    const cellW = (ARENA_HALF_W * 2) / (this.width - 1);
    const cellH = (ARENA_HALF_H * 2) / (this.height - 1);
    const radCellsX = Math.ceil(radius / cellW);
    const radCellsZ = Math.ceil(radius / cellH);

    const steps = Math.max(1, Math.ceil(dist / 0.45));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      const { gx, gz } = this.worldToGrid(sx, sz);
      const cx = Math.round(gx);
      const cz = Math.round(gz);

      const minX = Math.max(0, cx - radCellsX);
      const maxX = Math.min(this.width - 1, cx + radCellsX);
      const minZ = Math.max(0, cz - radCellsZ);
      const maxZ = Math.min(this.height - 1, cz + radCellsZ);

      for (let iz = minZ; iz <= maxZ; iz++) {
        const wz = -ARENA_HALF_H + iz * cellH;
        const offZ = wz - sz;
        const row = iz * this.width;
        for (let ix = minX; ix <= maxX; ix++) {
          const wx = -ARENA_HALF_W + ix * cellW;
          const offX = wx - sx;
          const d2 = offX * offX + offZ * offZ;
          if (d2 > radius * radius) continue;

          const falloff = Math.pow(1 - Math.sqrt(d2) / radius, 1.65);
          const idx = row + ix;
          const nvx = this.vx[idx] + nx * speedMag * falloff * 0.52;
          const nvz = this.vz[idx] + nz * speedMag * falloff * 0.52;
          const mag = Math.hypot(nvx, nvz);
          if (mag > MAX_FIELD_SPEED) {
            const scale = MAX_FIELD_SPEED / mag;
            this.vx[idx] = nvx * scale;
            this.vz[idx] = nvz * scale;
          } else {
            this.vx[idx] = nvx;
            this.vz[idx] = nvz;
          }
        }
      }
    }

    // Record ribbon trail for visual current lines
    let ribbon =
      this.activeRibbonId !== null
        ? this.ribbons.find((r) => r.id === this.activeRibbonId)
        : undefined;
    if (!ribbon || (nowSec > 0 && nowSec - ribbon.lastUpdate > 0.14) || ribbon.points.length > 44) {
      ribbon = {
        id: this.nextRibbonId++,
        points: [
          {
            x: x0,
            z: z0,
            vx: nx * speedMag,
            vz: nz * speedMag,
            age: 0,
            maxAge: RIBBON_MAX_AGE,
            strength: Math.min(1, speedMag / 22),
          },
        ],
        lastUpdate: nowSec,
      };
      this.ribbons.push(ribbon);
      this.activeRibbonId = ribbon.id;
      if (this.ribbons.length > MAX_RIBBONS) {
        this.ribbons.shift();
      }
    }

    ribbon.points.push({
      x: x1,
      z: z1,
      vx: nx * speedMag,
      vz: nz * speedMag,
      age: 0,
      maxAge: RIBBON_MAX_AGE,
      strength: Math.min(1, speedMag / 22),
    });
    ribbon.lastUpdate = nowSec;

    return speedMag;
  }

  recordPointerSample(x: number, z: number, nowSec: number): Vortex | null {
    const last = this.pointerHistory[this.pointerHistory.length - 1];
    if (!last || Math.hypot(x - last.x, z - last.z) >= 0.35) {
      this.pointerHistory.push({ x, z, t: nowSec });
    }

    // Retain samples within rolling 0.55s window
    const cutoff = nowSec - 0.55;
    while (this.pointerHistory.length > 0 && this.pointerHistory[0].t < cutoff) {
      this.pointerHistory.shift();
    }

    if (this.swirlCooldown > 0 || this.pointerHistory.length < 7) {
      return null;
    }

    // Compute cumulative signed turn angle across consecutive segments
    let cumAngle = 0;
    let prevAngle: number | null = null;
    let sumX = 0;
    let sumZ = 0;
    for (let i = 0; i < this.pointerHistory.length; i++) {
      sumX += this.pointerHistory[i].x;
      sumZ += this.pointerHistory[i].z;
      if (i > 0) {
        const dx = this.pointerHistory[i].x - this.pointerHistory[i - 1].x;
        const dz = this.pointerHistory[i].z - this.pointerHistory[i - 1].z;
        if (dx * dx + dz * dz < 0.04) continue;
        const ang = Math.atan2(dz, dx);
        if (prevAngle !== null) {
          let delta = ang - prevAngle;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          cumAngle += delta;
        }
        prevAngle = ang;
      }
    }

    if (Math.abs(cumAngle) < 1.3 * Math.PI) {
      return null;
    }

    const cx = sumX / this.pointerHistory.length;
    const cz = sumZ / this.pointerHistory.length;
    let avgRadius = 0;
    for (let i = 0; i < this.pointerHistory.length; i++) {
      avgRadius += Math.hypot(this.pointerHistory[i].x - cx, this.pointerHistory[i].z - cz);
    }
    avgRadius /= this.pointerHistory.length;

    if (avgRadius < 0.9 || avgRadius > 6.8) {
      return null;
    }

    const spin: 1 | -1 = cumAngle >= 0 ? 1 : -1;
    this.pointerHistory = [];
    this.swirlCooldown = 0.45;
    return this.spawnVortex(cx, cz, spin, 2.6);
  }

  spawnVortex(x: number, z: number, spin: 1 | -1 = 1, duration = 2.6): Vortex {
    const cx = Math.max(-ARENA_HALF_W + 1.5, Math.min(ARENA_HALF_W - 1.5, x));
    const cz = Math.max(-ARENA_HALF_H + 1.5, Math.min(ARENA_HALF_H - 1.5, z));

    const vortex: Vortex = {
      id: this.nextVortexId++,
      x: cx,
      z: cz,
      spin,
      radius: 4.4,
      strength: 22,
      age: 0,
      duration,
      rotation: 0,
    };
    this.vortices.push(vortex);
    if (this.vortices.length > MAX_VORTICES) {
      this.vortices.shift();
    }
    return vortex;
  }

  addCounterCurrent(x: number, z: number, spin: 1 | -1, radius: number, duration: number): CounterCurrent {
    const cc: CounterCurrent = {
      id: this.nextCounterId++,
      x,
      z,
      spin,
      radius,
      strength: 18,
      age: 0,
      duration,
      rotation: 0,
    };
    this.counterCurrents.push(cc);
    if (this.counterCurrents.length > 4) {
      this.counterCurrents.shift();
    }
    return cc;
  }

  emitRadialPulse(cx: number, cz: number, radius = 7.8, strength = 26): void {
    const cellW = (ARENA_HALF_W * 2) / (this.width - 1);
    const cellH = (ARENA_HALF_H * 2) / (this.height - 1);
    const { gx, gz } = this.worldToGrid(cx, cz);
    const centerX = Math.round(gx);
    const centerZ = Math.round(gz);
    const radCellsX = Math.ceil(radius / cellW);
    const radCellsZ = Math.ceil(radius / cellH);

    const minX = Math.max(0, centerX - radCellsX);
    const maxX = Math.min(this.width - 1, centerX + radCellsX);
    const minZ = Math.max(0, centerZ - radCellsZ);
    const maxZ = Math.min(this.height - 1, centerZ + radCellsZ);

    for (let iz = minZ; iz <= maxZ; iz++) {
      const wz = -ARENA_HALF_H + iz * cellH;
      const offZ = wz - cz;
      const row = iz * this.width;
      for (let ix = minX; ix <= maxX; ix++) {
        const wx = -ARENA_HALF_W + ix * cellW;
        const offX = wx - cx;
        const d = Math.hypot(offX, offZ);
        if (d < 0.001 || d > radius) continue;

        const falloff = 1 - d / radius;
        const nx = offX / d;
        const nz = offZ / d;
        const idx = row + ix;
        const nvx = this.vx[idx] + nx * strength * falloff;
        const nvz = this.vz[idx] + nz * strength * falloff;
        const mag = Math.hypot(nvx, nvz);
        if (mag > MAX_FIELD_SPEED) {
          const s = MAX_FIELD_SPEED / mag;
          this.vx[idx] = nvx * s;
          this.vz[idx] = nvz * s;
        } else {
          this.vx[idx] = nvx;
          this.vz[idx] = nvz;
        }
      }
    }
  }

  private injectSwirl(
    cx: number,
    cz: number,
    spin: 1 | -1,
    radius: number,
    strength: number,
    energyBoost: number,
    dt: number
  ): void {
    const cellW = (ARENA_HALF_W * 2) / (this.width - 1);
    const cellH = (ARENA_HALF_H * 2) / (this.height - 1);
    const { gx, gz } = this.worldToGrid(cx, cz);
    const rx = Math.ceil(radius / cellW);
    const rz = Math.ceil(radius / cellH);
    const minX = Math.max(0, Math.round(gx) - rx);
    const maxX = Math.min(this.width - 1, Math.round(gx) + rx);
    const minZ = Math.max(0, Math.round(gz) - rz);
    const maxZ = Math.min(this.height - 1, Math.round(gz) + rz);

    for (let iz = minZ; iz <= maxZ; iz++) {
      const wz = -ARENA_HALF_H + iz * cellH;
      const offZ = wz - cz;
      const row = iz * this.width;
      for (let ix = minX; ix <= maxX; ix++) {
        const wx = -ARENA_HALF_W + ix * cellW;
        const offX = wx - cx;
        const d = Math.hypot(offX, offZ);
        if (d < 0.08 || d > radius) continue;

        const norm = d / radius;
        const falloff = Math.sin(norm * Math.PI);
        const rxn = offX / d;
        const rzn = offZ / d;
        // Tangential + gentle inward pull
        const tx = -rzn * spin;
        const tz = rxn * spin;
        const idx = row + ix;
        const blend = Math.min(1, dt * 8);

        const targetVx = (tx - rxn * 0.28) * strength * falloff;
        const targetVz = (tz - rzn * 0.28) * strength * falloff;
        this.vx[idx] = this.vx[idx] * (1 - blend) + targetVx * blend;
        this.vz[idx] = this.vz[idx] * (1 - blend) + targetVz * blend;
        if (energyBoost > 0) {
          this.vortexEnergy[idx] = Math.min(1, this.vortexEnergy[idx] + falloff * energyBoost * dt * 4.5);
        }
      }
    }
  }

  step(dt: number): void {
    if (this.swirlCooldown > 0) {
      this.swirlCooldown = Math.max(0, this.swirlCooldown - dt);
    }

    const decay = Math.exp(-DECAY_RATE * dt);
    const vDecay = Math.exp(-2.4 * dt);
    for (let i = 0; i < this.vx.length; i++) {
      this.vx[i] *= decay;
      this.vz[i] *= decay;
      this.vortexEnergy[i] *= vDecay;
    }

    // Active player vortices
    for (let i = this.vortices.length - 1; i >= 0; i--) {
      const v = this.vortices[i];
      v.age += dt;
      v.rotation += dt * 6.5 * v.spin;
      if (v.age >= v.duration) {
        this.vortices.splice(i, 1);
        continue;
      }
      const lifeFade = v.age > v.duration - 0.5 ? (v.duration - v.age) / 0.5 : 1;
      this.injectSwirl(v.x, v.z, v.spin, v.radius, v.strength * lifeFade, lifeFade, dt);
    }

    // Boss counter-currents
    for (let i = this.counterCurrents.length - 1; i >= 0; i--) {
      const cc = this.counterCurrents[i];
      cc.age += dt;
      cc.rotation += dt * 4.2 * cc.spin;
      if (cc.age >= cc.duration) {
        this.counterCurrents.splice(i, 1);
        continue;
      }
      const lifeFade = cc.age > cc.duration - 0.6 ? (cc.duration - cc.age) / 0.6 : 1;
      this.injectSwirl(cc.x, cc.z, cc.spin, cc.radius, cc.strength * lifeFade, 0, dt);
    }

    // Age and prune ribbons
    for (let i = this.ribbons.length - 1; i >= 0; i--) {
      const ribbon = this.ribbons[i];
      for (let j = ribbon.points.length - 1; j >= 0; j--) {
        ribbon.points[j].age += dt;
        if (ribbon.points[j].age >= ribbon.points[j].maxAge) {
          ribbon.points.splice(j, 1);
        }
      }
      if (ribbon.points.length < 2) {
        if (this.activeRibbonId === ribbon.id) {
          this.activeRibbonId = null;
        }
        this.ribbons.splice(i, 1);
      }
    }
  }

  clear(): void {
    this.vx.fill(0);
    this.vz.fill(0);
    this.vortexEnergy.fill(0);
    this.vortices = [];
    this.counterCurrents = [];
    this.ribbons = [];
    this.activeRibbonId = null;
    this.pointerHistory = [];
    this.swirlCooldown = 0;
  }
}
