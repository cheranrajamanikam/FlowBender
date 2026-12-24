import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';
import { ARENA_HALF_H, ARENA_HALF_W } from '../engine/types';
import { createVortexAccretionMaterial } from './vortexShader';

const MAX_EMBERS = 4500;
const MAX_RIBBON_VERTS = 4096;

const SPARK_VERTEX = `
attribute vec3 aColor;
varying vec2 vUv;
varying vec3 vColor;
void main() {
  vUv = uv;
  vColor = aColor;
  vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const SPARK_FRAGMENT = `
varying vec2 vUv;
varying vec3 vColor;
void main() {
  vec2 centered = vUv * 2.0 - 1.0;
  float rx = abs(centered.x);
  float ry = abs(centered.y);
  // Crisp tapered diamond spark streak
  float shape = max(0.0, 1.0 - rx) * pow(max(0.0, 1.0 - ry), 1.6);
  float core = exp(-rx * rx * 6.0 - ry * ry * 14.0);
  float alpha = shape * 0.65 + core * 0.95;
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(vColor * (1.0 + core * 0.55), alpha * 0.92);
}
`;

const RIBBON_VERTEX = `
attribute vec2 aUv;
attribute vec2 aLife;
varying vec2 vUv;
varying vec2 vLife;
void main() {
  vUv = aUv;
  vLife = aLife;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIBBON_FRAGMENT = `
uniform float uTime;
uniform vec3 uCoreColor;
uniform vec3 uEdgeColor;
varying vec2 vUv;
varying vec2 vLife;
void main() {
  float across = abs(vUv.y - 0.5) * 2.0;
  float body = pow(max(0.0, 1.0 - across), 1.45);
  float core = exp(-across * across * 9.0);
  // Animated directional chevrons flowing forward along ribbon length
  float chevronPhase = fract(vUv.x * 0.55 - uTime * 3.6 - across * 0.42);
  float chevron = smoothstep(0.0, 0.22, chevronPhase) * (1.0 - smoothstep(0.28, 0.65, chevronPhase));
  float alpha = (body * 0.55 + core * 0.65 + chevron * body * 0.85) * vLife.x * (0.45 + vLife.y * 0.55);
  vec3 col = mix(uEdgeColor, uCoreColor, core * 0.8 + chevron * 0.55);
  gl_FragColor = vec4(col * (1.1 + chevron * 0.65), alpha * 0.88);
}
`;

export class FluidParticleSystem {
  private readonly posX: Float32Array;
  private readonly posZ: Float32Array;
  private readonly velX: Float32Array;
  private readonly velZ: Float32Array;
  private readonly emberColors: Float32Array;
  private readonly colorAttr: THREE.InstancedBufferAttribute;
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparkGeo: THREE.PlaneGeometry;
  private readonly sparkMat: THREE.ShaderMaterial;
  private readonly dummy = new THREE.Object3D();
  private activeEmbers = 3600;

  private readonly ribbonPos: Float32Array;
  private readonly ribbonUv: Float32Array;
  private readonly ribbonLife: Float32Array;
  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly ribbonMat: THREE.ShaderMaterial;

  private readonly vortexGroup = new THREE.Group();
  private readonly vortexMeshes = new Map<number, { group: THREE.Group; mat: THREE.ShaderMaterial }>();
  private readonly counterMeshes = new Map<number, { group: THREE.Group; mat: THREE.ShaderMaterial }>();

  private readonly sampleOut = { vx: 0, vz: 0, energy: 0, vortex: 0 };

  constructor(scene: THREE.Scene) {
    this.posX = new Float32Array(MAX_EMBERS);
    this.posZ = new Float32Array(MAX_EMBERS);
    this.velX = new Float32Array(MAX_EMBERS);
    this.velZ = new Float32Array(MAX_EMBERS);
    this.emberColors = new Float32Array(MAX_EMBERS * 3);

    for (let i = 0; i < MAX_EMBERS; i++) {
      this.posX[i] = (Math.random() - 0.5) * ARENA_HALF_W * 1.98;
      this.posZ[i] = (Math.random() - 0.5) * ARENA_HALF_H * 1.98;
      this.emberColors[i * 3] = 0.09;
      this.emberColors[i * 3 + 1] = 0.15;
      this.emberColors[i * 3 + 2] = 0.32;
    }

    this.sparkGeo = new THREE.PlaneGeometry(0.28, 0.09);
    this.sparkGeo.rotateX(-Math.PI / 2);
    this.colorAttr = new THREE.InstancedBufferAttribute(this.emberColors, 3);
    this.sparkGeo.setAttribute('aColor', this.colorAttr);

    this.sparkMat = new THREE.ShaderMaterial({
      vertexShader: SPARK_VERTEX,
      fragmentShader: SPARK_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.sparkMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_EMBERS);
    this.sparkMesh.count = this.activeEmbers;
    this.sparkMesh.frustumCulled = false;
    scene.add(this.sparkMesh);

    // Painted current tapered 3D ribbons with animated directional flow GLSL
    this.ribbonPos = new Float32Array(MAX_RIBBON_VERTS * 3);
    this.ribbonUv = new Float32Array(MAX_RIBBON_VERTS * 2);
    this.ribbonLife = new Float32Array(MAX_RIBBON_VERTS * 2);
    this.ribbonGeo = new THREE.BufferGeometry();
    this.ribbonGeo.setAttribute('position', new THREE.BufferAttribute(this.ribbonPos, 3));
    this.ribbonGeo.setAttribute('aUv', new THREE.BufferAttribute(this.ribbonUv, 2));
    this.ribbonGeo.setAttribute('aLife', new THREE.BufferAttribute(this.ribbonLife, 2));
    this.ribbonGeo.setDrawRange(0, 0);

    this.ribbonMat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_VERTEX,
      fragmentShader: RIBBON_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uCoreColor: { value: new THREE.Color('#E6FFF9') },
        uEdgeColor: { value: new THREE.Color('#00F5D4') },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ribbonMesh = new THREE.Mesh(this.ribbonGeo, this.ribbonMat);
    ribbonMesh.frustumCulled = false;
    scene.add(ribbonMesh);

    scene.add(this.vortexGroup);
  }

  private createSwirlVisual(
    coreHex: string,
    outerHex: string,
    outerRadius: number,
    spin: 1 | -1
  ): { group: THREE.Group; mat: THREE.ShaderMaterial } {
    const group = new THREE.Group();
    const mat = createVortexAccretionMaterial(coreHex, outerHex, spin);
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(outerRadius * 2.15, outerRadius * 2.15), mat);
    disc.rotation.x = -Math.PI / 2;
    group.add(disc);

    // Two counter-rotating elevated 3D energy arc rings
    for (let r = 0; r < 2; r++) {
      const rad = outerRadius * (r === 0 ? 0.56 : 0.86);
      const arcGroup = new THREE.Group();
      arcGroup.name = r === 0 ? 'arcInner' : 'arcOuter';
      for (let k = 0; k < 2; k++) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(rad, 0.055, 8, 28, Math.PI * 0.65),
          new THREE.MeshBasicMaterial({
            color: r === 0 ? coreHex : outerHex,
            transparent: true,
            opacity: r === 0 ? 0.78 : 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        arc.rotation.x = Math.PI / 2;
        arc.rotation.z = k * Math.PI;
        arc.position.y = r === 0 ? 0.24 : 0.42;
        arcGroup.add(arc);
      }
      group.add(arcGroup);
    }

    // Inner event-horizon vertical singularity core halo
    const halo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.48, 1.35, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: coreHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.y = 0.68;
    group.add(halo);

    return { group, mat };
  }

  private disposeSwirlVisual(entry: { group: THREE.Group; mat: THREE.ShaderMaterial }): void {
    entry.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.vortexGroup.remove(entry.group);
  }

  update(dt: number, engine: GameEngine): void {
    const t = engine.time;
    const damp = Math.exp(-3.2 * dt);

    // 1. Advect velocity-stretched instanced GPU sparks along live vector field
    for (let i = 0; i < this.activeEmbers; i++) {
      let x = this.posX[i];
      let z = this.posZ[i];

      engine.field.sample(x, z, this.sampleOut);
      const ambientX = Math.sin(z * 0.25 + t * 0.4 + i * 0.01) * 0.55;
      const ambientZ = Math.cos(x * 0.22 - t * 0.35 + i * 0.01) * 0.45;

      const vx = this.velX[i] * damp + (this.sampleOut.vx * 0.88 + ambientX) * dt * 3.6;
      const vz = this.velZ[i] * damp + (this.sampleOut.vz * 0.88 + ambientZ) * dt * 3.6;
      this.velX[i] = vx;
      this.velZ[i] = vz;

      x += vx * dt;
      z += vz * dt;

      if (x > ARENA_HALF_W) x -= ARENA_HALF_W * 2;
      else if (x < -ARENA_HALF_W) x += ARENA_HALF_W * 2;
      if (z > ARENA_HALF_H) z -= ARENA_HALF_H * 2;
      else if (z < -ARENA_HALF_H) z += ARENA_HALF_H * 2;

      this.posX[i] = x;
      this.posZ[i] = z;

      const speed = Math.hypot(vx, vz);
      const energyNorm = Math.min(1, this.sampleOut.energy / 16);
      const vortexNorm = Math.min(1, this.sampleOut.vortex);

      // Velocity-stretched spark alignment along flow direction
      const angle = Math.atan2(vz, vx);
      const stretch = 1.0 + Math.min(4.2, speed * 0.26);
      const width = 0.85 + energyNorm * 0.75 + vortexNorm * 0.45;
      const y = 0.09 + Math.min(1.05, this.sampleOut.energy * 0.036);

      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, -angle, 0);
      this.dummy.scale.set(stretch, 1, width);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);

      // Deep indigo -> electric turquoise -> ultraviolet -> white-hot gold ramp
      let r = 0.09 + energyNorm * 0.04 + vortexNorm * 0.68;
      let g = 0.15 + energyNorm * 0.82 - vortexNorm * 0.22;
      let b = 0.34 + energyNorm * 0.52 + vortexNorm * 0.62;
      if (energyNorm > 0.72) {
        const hot = (energyNorm - 0.72) / 0.28;
        r += hot * 0.92;
        g += hot * 0.32;
        b -= hot * 0.18;
      }

      const ci = i * 3;
      this.emberColors[ci] = Math.min(1.4, r);
      this.emberColors[ci + 1] = Math.min(1.4, Math.max(0.08, g));
      this.emberColors[ci + 2] = Math.min(1.4, Math.max(0.14, b));
    }

    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.colorAttr.needsUpdate = true;

    // 2. Rebuild tapered 3D painted current ribbons with directional flow UVs
    this.ribbonMat.uniforms.uTime.value = t;
    (this.ribbonMat.uniforms.uEdgeColor.value as THREE.Color).lerp(
      new THREE.Color(engine.biomePalette.primary),
      Math.min(1, dt * 4)
    );
    let vertIdx = 0;
    for (let rIdx = 0; rIdx < engine.field.ribbons.length; rIdx++) {
      const ribbon = engine.field.ribbons[rIdx];
      const pts = ribbon.points;
      let along = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        if (vertIdx + 6 > MAX_RIBBON_VERTS) break;
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;

        const along0 = along;
        const along1 = along + len;
        along = along1;

        const life0 = Math.max(0, 1 - p0.age / p0.maxAge);
        const life1 = Math.max(0, 1 - p1.age / p1.maxAge);
        const t0 = i / Math.max(1, pts.length - 1);
        const t1 = (i + 1) / Math.max(1, pts.length - 1);
        const taper0 = Math.sin(Math.min(1, Math.max(0.06, t0)) * Math.PI);
        const taper1 = Math.sin(Math.min(1, Math.max(0.06, t1)) * Math.PI);
        const w0 = (0.14 + 0.42 * taper0) * life0 * (0.55 + p0.strength * 0.65);
        const w1 = (0.14 + 0.42 * taper1) * life1 * (0.55 + p1.strength * 0.65);
        const nx = -dz / len;
        const nz = dx / len;

        const y0 = 0.14 + taper0 * 0.12;
        const y1 = 0.14 + taper1 * 0.12;

        const writeV = (
          vx: number,
          vy: number,
          vz: number,
          uAlong: number,
          vAcross: number,
          life: number,
          strength: number
        ) => {
          const o3 = vertIdx * 3;
          const o2 = vertIdx * 2;
          this.ribbonPos[o3] = vx;
          this.ribbonPos[o3 + 1] = vy;
          this.ribbonPos[o3 + 2] = vz;
          this.ribbonUv[o2] = uAlong;
          this.ribbonUv[o2 + 1] = vAcross;
          this.ribbonLife[o2] = life;
          this.ribbonLife[o2 + 1] = strength;
          vertIdx++;
        };

        const ax = p0.x + nx * w0;
        const az = p0.z + nz * w0;
        const bx = p0.x - nx * w0;
        const bz = p0.z - nz * w0;
        const cx = p1.x + nx * w1;
        const cz = p1.z + nz * w1;
        const ex = p1.x - nx * w1;
        const ez = p1.z - nz * w1;

        writeV(ax, y0, az, along0, 0, life0, p0.strength);
        writeV(bx, y0, bz, along0, 1, life0, p0.strength);
        writeV(cx, y1, cz, along1, 0, life1, p1.strength);

        writeV(bx, y0, bz, along0, 1, life0, p0.strength);
        writeV(ex, y1, ez, along1, 1, life1, p1.strength);
        writeV(cx, y1, cz, along1, 0, life1, p1.strength);
      }
    }
    this.ribbonGeo.setDrawRange(0, vertIdx);
    (this.ribbonGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.ribbonGeo.getAttribute('aUv') as THREE.BufferAttribute).needsUpdate = true;
    (this.ribbonGeo.getAttribute('aLife') as THREE.BufferAttribute).needsUpdate = true;

    // 3. Sync Vortex & Counter-Current accretion discs
    const liveVortexIds = new Set<number>();
    for (const v of engine.field.vortices) {
      liveVortexIds.add(v.id);
      let entry = this.vortexMeshes.get(v.id);
      if (!entry) {
        entry = this.createSwirlVisual('#00F5D4', '#A855F7', v.radius, v.spin);
        this.vortexGroup.add(entry.group);
        this.vortexMeshes.set(v.id, entry);
      }
      const fade = v.age > v.duration - 0.5 ? (v.duration - v.age) / 0.5 : 1;
      entry.mat.uniforms.uTime.value = t;
      entry.mat.uniforms.uSpin.value = v.spin;
      entry.mat.uniforms.uFade.value = Math.max(0, fade);
      entry.group.position.set(v.x, 0.08, v.z);
      const inner = entry.group.getObjectByName('arcInner');
      const outer = entry.group.getObjectByName('arcOuter');
      if (inner) inner.rotation.y = -v.rotation * 1.3;
      if (outer) outer.rotation.y = v.rotation * 0.85;
      entry.group.scale.setScalar(0.92 + Math.sin(t * 6) * 0.03 * fade);
    }
    for (const [id, entry] of this.vortexMeshes) {
      if (!liveVortexIds.has(id)) {
        this.disposeSwirlVisual(entry);
        this.vortexMeshes.delete(id);
      }
    }

    const liveCounterIds = new Set<number>();
    for (const cc of engine.field.counterCurrents) {
      liveCounterIds.add(cc.id);
      let entry = this.counterMeshes.get(cc.id);
      if (!entry) {
        entry = this.createSwirlVisual('#FFE066', '#FF3B5C', cc.radius, cc.spin);
        this.vortexGroup.add(entry.group);
        this.counterMeshes.set(cc.id, entry);
      }
      const fade = cc.age > cc.duration - 0.6 ? (cc.duration - cc.age) / 0.6 : 1;
      entry.mat.uniforms.uTime.value = t;
      entry.mat.uniforms.uSpin.value = cc.spin;
      entry.mat.uniforms.uFade.value = Math.max(0, fade);
      entry.group.position.set(cc.x, 0.07, cc.z);
      const inner = entry.group.getObjectByName('arcInner');
      const outer = entry.group.getObjectByName('arcOuter');
      if (inner) inner.rotation.y = -cc.rotation * 1.1;
      if (outer) outer.rotation.y = cc.rotation * 0.7;
    }
    for (const [id, entry] of this.counterMeshes) {
      if (!liveCounterIds.has(id)) {
        this.disposeSwirlVisual(entry);
        this.counterMeshes.delete(id);
      }
    }
  }

  setEmberCount(count: number): void {
    this.activeEmbers = Math.max(400, Math.min(MAX_EMBERS, Math.floor(count)));
    this.sparkMesh.count = this.activeEmbers;
  }

  dispose(): void {
    this.vortexMeshes.forEach((e) => this.disposeSwirlVisual(e));
    this.vortexMeshes.clear();
    this.counterMeshes.forEach((e) => this.disposeSwirlVisual(e));
    this.counterMeshes.clear();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.ribbonGeo.dispose();
    this.ribbonMat.dispose();
  }
}
