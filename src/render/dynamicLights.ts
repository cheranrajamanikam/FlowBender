import * as THREE from 'three';
import { isWhiteHot } from '../engine/combat';
import { GameEngine } from '../engine/gameEngine';

interface ActiveFlash {
  x: number;
  z: number;
  color: THREE.Color;
  intensity: number;
  age: number;
  duration: number;
}

const POOL_SIZE = 6;

/**
 * Recycled pool of dynamic THREE.PointLights that track White-Hot Piercing Beams
 * and explosive flashes, casting real shifting colored reflections across the obsidian slab.
 */
export class DynamicLightPool {
  private readonly lights: THREE.PointLight[] = [];
  private readonly flashes: ActiveFlash[] = [];
  private maxActiveLights = POOL_SIZE;

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < POOL_SIZE; i++) {
      const light = new THREE.PointLight('#FFE066', 0, 18, 1.6);
      light.position.set(0, 1.6, 0);
      scene.add(light);
      this.lights.push(light);
    }
  }

  setMaxActiveLights(count: number): void {
    this.maxActiveLights = Math.max(0, Math.min(POOL_SIZE, count));
    for (let i = this.maxActiveLights; i < POOL_SIZE; i++) {
      this.lights[i].intensity = 0;
    }
  }

  update(dt: number, engine: GameEngine): void {
    while (engine.lightFlashes.length > 0) {
      const ev = engine.lightFlashes.shift()!;
      this.flashes.push({
        x: ev.x,
        z: ev.z,
        color: new THREE.Color(ev.color),
        intensity: ev.intensity,
        age: 0,
        duration: ev.duration,
      });
      if (this.flashes.length > 8) {
        this.flashes.shift();
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].age += dt;
      if (this.flashes[i].age >= this.flashes[i].duration) {
        this.flashes.splice(i, 1);
      }
    }

    // Reserve up to 2 lights to follow live White-Hot Piercing Beams
    let used = 0;
    const whiteHotBudget = Math.min(2, this.maxActiveLights);
    for (let i = 0; i < engine.projectiles.length && used < whiteHotBudget; i++) {
      const p = engine.projectiles[i];
      if (!isWhiteHot(p.bends)) continue;
      const light = this.lights[used++];
      light.color.set('#FFE066');
      light.intensity = 22;
      light.position.set(p.x, 1.5, p.z);
    }

    // Remaining lights drive transient explosion/pulse/boss flashes
    for (let i = 0; i < this.flashes.length && used < this.maxActiveLights; i++) {
      const f = this.flashes[i];
      const life = Math.max(0, 1 - f.age / f.duration);
      const light = this.lights[used++];
      light.color.copy(f.color);
      light.intensity = f.intensity * life * life;
      light.position.set(f.x, 1.9, f.z);
    }

    for (let i = used; i < POOL_SIZE; i++) {
      this.lights[i].intensity = 0;
    }
  }

  dispose(): void {
    for (const light of this.lights) {
      light.removeFromParent();
    }
  }
}
