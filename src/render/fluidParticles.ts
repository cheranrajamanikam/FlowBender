import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';
import { ARENA_HALF_H, ARENA_HALF_W } from '../engine/types';

const EMBER_COUNT = 3600;
const MAX_RIBBON_VERTS = 4096;

const EMBER_VERTEX = `
attribute float aSize;
varying vec3 vColor;
void main() {
  vColor = color;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (280.0 / -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const EMBER_FRAGMENT = `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  if (d > 0.5) discard;
  float alpha = pow(1.0 - d * 2.0, 1.8);
  gl_FragColor = vec4(vColor, alpha * 0.9);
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
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly sizes: Float32Array;
  private readonly velX: Float32Array;
  private readonly velZ: Float32Array;
  private readonly geometry: THREE.BufferGeometry;

  private readonly ribbonPos: Float32Array;
  private readonly ribbonUv: Float32Array;
  private readonly ribbonLife: Float32Array;
  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly ribbonMat: THREE.ShaderMaterial;

  private readonly vortexGroup = new THREE.Group();
  private readonly vortexMeshes = new Map<number, THREE.Group>();
  private readonly counterMeshes = new Map<number, THREE.Group>();

  private readonly sampleOut = { vx: 0, vz: 0, energy: 0, vortex: 0 };

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(EMBER_COUNT * 3);
    this.colors = new Float32Array(EMBER_COUNT * 3);
    this.sizes = new Float32Array(EMBER_COUNT);
    this.velX = new Float32Array(EMBER_COUNT);
    this.velZ = new Float32Array(EMBER_COUNT);

    for (let i = 0; i < EMBER_COUNT; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * ARENA_HALF_W * 1.98;
      this.positions[i * 3 + 1] = 0.08 + Math.random() * 0.36;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * ARENA_HALF_H * 1.98;
      this.sizes[i] = 0.22 + Math.random() * 0.24;
      this.colors[i * 3] = 0.11;
      this.colors[i * 3 + 1] = 0.17;
      this.colors[i * 3 + 2] = 0.36;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: EMBER_VERTEX,
      fragmentShader: EMBER_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    const points = new THREE.Points(this.geometry, mat);
    points.frustumCulled = false;
    scene.add(points);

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

  private createSwirlVisual(colorHex: string, outerRadius: number): THREE.Group {
    const group = new THREE.Group();
    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(outerRadius * 0.42, outerRadius * 0.56, 40),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring1.rotation.x = -Math.PI / 2;

    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(outerRadius * 0.78, outerRadius * 0.92, 48),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring2.rotation.x = -Math.PI / 2;

    // Spiral arms inside vortex
    for (let arm = 0; arm < 3; arm++) {
      const pts: THREE.Vector3[] = [];
      const baseAng = (arm / 3) * Math.PI * 2;
      for (let s = 0; s <= 16; s++) {
        const t = s / 16;
        const ang = baseAng + t * 2.1;
        const r = outerRadius * (0.14 + t * 0.76);
        pts.push(new THREE.Vector3(Math.cos(ang) * r, 0.08, Math.sin(ang) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const armMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.065, 6, false),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      group.add(armMesh);
    }

    group.add(ring1, ring2);
    return group;
  }

  update(dt: number, engine: GameEngine): void {
    const t = engine.time;
    const damp = Math.exp(-3.2 * dt);

    // 1. Advect all 3,600 embers along live vector field
    for (let i = 0; i < EMBER_COUNT; i++) {
      const idx = i * 3;
      let x = this.positions[idx];
      let z = this.positions[idx + 2];

      engine.field.sample(x, z, this.sampleOut);
      const ambientX = Math.sin(z * 0.25 + t * 0.4 + i * 0.01) * 0.55;
      const ambientZ = Math.cos(x * 0.22 - t * 0.35 + i * 0.01) * 0.45;

      this.velX[i] = this.velX[i] * damp + (this.sampleOut.vx * 0.85 + ambientX) * dt * 3.6;
      this.velZ[i] = this.velZ[i] * damp + (this.sampleOut.vz * 0.85 + ambientZ) * dt * 3.6;

      x += this.velX[i] * dt;
      z += this.velZ[i] * dt;

      if (x > ARENA_HALF_W) x -= ARENA_HALF_W * 2;
      else if (x < -ARENA_HALF_W) x += ARENA_HALF_W * 2;
      if (z > ARENA_HALF_H) z -= ARENA_HALF_H * 2;
      else if (z < -ARENA_HALF_H) z += ARENA_HALF_H * 2;

      this.positions[idx] = x;
      this.positions[idx + 1] = 0.09 + Math.min(1.1, this.sampleOut.energy * 0.035);
      this.positions[idx + 2] = z;

      const energyNorm = Math.min(1, this.sampleOut.energy / 16);
      const vortexNorm = Math.min(1, this.sampleOut.vortex);

      // Deep indigo at rest -> Electric turquoise in jetstreams -> Violet in vortices -> White-gold at peak
      let r = 0.11 + energyNorm * 0.02 + vortexNorm * 0.65;
      let g = 0.17 + energyNorm * 0.82 - vortexNorm * 0.2;
      let b = 0.38 + energyNorm * 0.48 + vortexNorm * 0.58;
      if (energyNorm > 0.78) {
        const hot = (energyNorm - 0.78) / 0.22;
        r += hot * 0.88;
        g += hot * 0.25;
        b -= hot * 0.25;
      }

      this.colors[idx] = Math.min(1.2, r);
      this.colors[idx + 1] = Math.min(1.2, Math.max(0.08, g));
      this.colors[idx + 2] = Math.min(1.2, Math.max(0.15, b));
      this.sizes[i] = 0.2 + energyNorm * 0.32 + vortexNorm * 0.2;
    }

    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;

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

    // 3. Sync Vortex & Counter-Current visuals
    const liveVortexIds = new Set<number>();
    for (const v of engine.field.vortices) {
      liveVortexIds.add(v.id);
      let g = this.vortexMeshes.get(v.id);
      if (!g) {
        g = this.createSwirlVisual('#A855F7', v.radius);
        this.vortexGroup.add(g);
        this.vortexMeshes.set(v.id, g);
      }
      const fade = v.age > v.duration - 0.5 ? (v.duration - v.age) / 0.5 : 1;
      g.position.set(v.x, 0.08, v.z);
      g.rotation.y = -v.rotation;
      g.scale.setScalar(0.85 + Math.sin(engine.time * 6) * 0.04 * fade);
    }
    for (const [id, g] of this.vortexMeshes) {
      if (!liveVortexIds.has(id)) {
        this.vortexGroup.remove(g);
        this.vortexMeshes.delete(id);
      }
    }

    const liveCounterIds = new Set<number>();
    for (const cc of engine.field.counterCurrents) {
      liveCounterIds.add(cc.id);
      let g = this.counterMeshes.get(cc.id);
      if (!g) {
        g = this.createSwirlVisual('#FF3B5C', cc.radius);
        this.vortexGroup.add(g);
        this.counterMeshes.set(cc.id, g);
      }
      g.position.set(cc.x, 0.07, cc.z);
      g.rotation.y = -cc.rotation;
    }
    for (const [id, g] of this.counterMeshes) {
      if (!liveCounterIds.has(id)) {
        this.vortexGroup.remove(g);
        this.counterMeshes.delete(id);
      }
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.ribbonGeo.dispose();
    this.ribbonMat.dispose();
  }
}
