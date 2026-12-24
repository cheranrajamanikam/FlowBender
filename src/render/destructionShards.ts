import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';
import { ARENA_HALF_H, ARENA_HALF_W } from '../engine/types';

interface ShardInstance {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  age: number;
  duration: number;
  color: THREE.Color;
}

const MAX_SHARDS = 280;

/**
 * Instanced 3D metallic/emissive destruction shards that physically catch
 * the player's painted vector currents and swirl across the arena before dissolving.
 */
export class DestructionShardSystem {
  private readonly geo: THREE.TetrahedronGeometry;
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly mesh: THREE.InstancedMesh;
  private readonly shards: ShardInstance[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly sampleOut = { vx: 0, vz: 0, energy: 0, vortex: 0 };

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.TetrahedronGeometry(0.28, 0);
    this.mat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#334155',
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.85,
      envMapIntensity: 1.5,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_SHARDS);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(dt: number, engine: GameEngine): void {
    // Drain pending burst events from engine
    while (engine.shardEvents.length > 0) {
      const ev = engine.shardEvents.shift()!;
      const col = new THREE.Color(ev.color);
      for (let i = 0; i < ev.count; i++) {
        if (this.shards.length >= MAX_SHARDS) {
          this.shards.shift();
        }
        const ang = Math.random() * Math.PI * 2;
        const spd = ev.speed * (0.45 + Math.random() * 0.9);
        this.shards.push({
          x: ev.x + (Math.random() - 0.5) * 0.5,
          y: 0.45 + Math.random() * 0.75,
          z: ev.z + (Math.random() - 0.5) * 0.5,
          vx: Math.cos(ang) * spd,
          vy: 2.8 + Math.random() * 5.2,
          vz: Math.sin(ang) * spd,
          rx: Math.random() * Math.PI * 2,
          ry: Math.random() * Math.PI * 2,
          rz: Math.random() * Math.PI * 2,
          vrx: (Math.random() - 0.5) * 14,
          vry: (Math.random() - 0.5) * 14,
          vrz: (Math.random() - 0.5) * 14,
          scale: ev.scale * (0.65 + Math.random() * 0.9),
          age: 0,
          duration: 0.95 + Math.random() * 0.65,
          color: col.clone().multiplyScalar(0.85 + Math.random() * 0.55),
        });
      }
    }

    const drag = Math.exp(-1.4 * dt);
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.age += dt;
      if (s.age >= s.duration) {
        this.shards.splice(i, 1);
        continue;
      }

      // Physically advect shards by player vector field & vortices
      engine.field.sample(s.x, s.z, this.sampleOut);
      if (this.sampleOut.energy > 0.2) {
        s.vx += this.sampleOut.vx * 3.8 * dt;
        s.vz += this.sampleOut.vz * 3.8 * dt;
        s.vy += this.sampleOut.vortex * 2.2 * dt;
        s.vry += this.sampleOut.energy * 0.22 * dt;
      }

      s.vx *= drag;
      s.vz *= drag;
      s.vy -= 13.5 * dt;

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      // Soft bounce on obsidian floor
      if (s.y < 0.14) {
        s.y = 0.14;
        s.vy = Math.abs(s.vy) * 0.42;
        s.vx *= 0.88;
        s.vz *= 0.88;
      }

      // Gentle arena boundary containment bounce
      if (Math.abs(s.x) > ARENA_HALF_W - 0.4) {
        s.x = Math.sign(s.x) * (ARENA_HALF_W - 0.4);
        s.vx *= -0.6;
      }
      if (Math.abs(s.z) > ARENA_HALF_H - 0.4) {
        s.z = Math.sign(s.z) * (ARENA_HALF_H - 0.4);
        s.vz *= -0.6;
      }

      s.rx += s.vrx * dt;
      s.ry += s.vry * dt;
      s.rz += s.vrz * dt;

      const life = Math.max(0, 1 - s.age / s.duration);
      const shrink = life > 0.35 ? 1 : life / 0.35;

      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.rx, s.ry, s.rz);
      this.dummy.scale.setScalar(s.scale * shrink);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, s.color);
    }

    this.mesh.count = this.shards.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
