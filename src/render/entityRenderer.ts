import * as THREE from 'three';
import { getBendColor, isWhiteHot } from '../engine/combat';
import { GameEngine } from '../engine/gameEngine';
import { Enemy, Projectile } from '../engine/types';

interface ProjectileVisual {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  coreBeamMesh: THREE.Mesh;
  trailGeo: THREE.BufferGeometry;
  trailMesh: THREE.Mesh;
  trailPos: Float32Array;
  trailCol: Float32Array;
}

interface EnemyVisual {
  group: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  shieldMeshes: THREE.Mesh[];
  warpBeam: THREE.Mesh;
  chargeRing?: THREE.Mesh;
  laserMesh?: THREE.Mesh;
}

const MAX_TRAIL_PTS = 24;

export class EntityRenderer {
  private readonly scene: THREE.Scene;
  private readonly playerGroup = new THREE.Group();
  private readonly playerCoreMesh: THREE.Mesh;
  private readonly shieldRings: THREE.Mesh[] = [];

  private readonly projVisuals = new Map<number, ProjectileVisual>();
  private readonly enemyVisuals = new Map<number, EnemyVisual>();

  private readonly dartGeo: THREE.ConeGeometry;
  private readonly plasmaGeo: THREE.TorusGeometry;
  private readonly slugGeo: THREE.BoxGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Shared projectile geometries
    this.dartGeo = new THREE.ConeGeometry(0.32, 1.05, 6);
    this.dartGeo.rotateX(Math.PI / 2);

    this.plasmaGeo = new THREE.TorusGeometry(0.62, 0.14, 10, 28);
    this.plasmaGeo.rotateX(Math.PI / 2);

    this.slugGeo = new THREE.BoxGeometry(0.24, 0.24, 1.65);

    // Player Core
    const coreGeo = new THREE.OctahedronGeometry(0.82, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#E0F2FE',
      emissive: '#00F5D4',
      emissiveIntensity: 1.65,
      roughness: 0.12,
      metalness: 0.45,
      envMapIntensity: 1.6,
    });
    this.playerCoreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.playerCoreMesh.position.y = 0.85;
    this.playerGroup.add(this.playerCoreMesh);

    const innerGlow = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.45, 1),
      new THREE.MeshBasicMaterial({ color: '#FFFDF5' })
    );
    innerGlow.position.y = 0.85;
    this.playerGroup.add(innerGlow);

    // Up to 5 glowing rotating shield crystal rings
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.18 + i * 0.18, 0.045, 8, 40),
        new THREE.MeshBasicMaterial({
          color: '#00F5D4',
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
        })
      );
      ring.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.28 : -0.28);
      ring.position.y = 0.72;
      this.shieldRings.push(ring);
      this.playerGroup.add(ring);
    }
    this.scene.add(this.playerGroup);
  }

  private createProjectileVisual(p: Projectile): ProjectileVisual {
    const group = new THREE.Group();
    const color = getBendColor(p.bends);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: color,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.2,
    });

    let mesh: THREE.Mesh;
    if (p.kind === 'plasma_ring') {
      mesh = new THREE.Mesh(this.plasmaGeo, bodyMat);
    } else if (p.kind === 'rail_slug') {
      mesh = new THREE.Mesh(this.slugGeo, bodyMat);
    } else {
      mesh = new THREE.Mesh(this.dartGeo, bodyMat);
      if (p.kind === 'micro_missile') mesh.scale.setScalar(0.75);
    }
    group.add(mesh);

    // Incandescent White-Hot inner beam core halo (visible at 3+ bends)
    const coreBeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8),
      new THREE.MeshBasicMaterial({
        color: '#FFFDF5',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreBeamMesh.rotation.x = Math.PI / 2;
    coreBeamMesh.visible = false;
    group.add(coreBeamMesh);
    this.scene.add(group);

    // Ribbon trail geometry
    const maxVerts = MAX_TRAIL_PTS * 6;
    const trailPos = new Float32Array(maxVerts * 3);
    const trailCol = new Float32Array(maxVerts * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
    trailGeo.setDrawRange(0, 0);

    const trailMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const trailMesh = new THREE.Mesh(trailGeo, trailMat);
    trailMesh.frustumCulled = false;
    this.scene.add(trailMesh);

    return { group, bodyMesh: mesh, bodyMat, coreBeamMesh, trailGeo, trailMesh, trailPos, trailCol };
  }

  private createEnemyVisual(e: Enemy): EnemyVisual {
    const group = new THREE.Group();
    const shieldMeshes: THREE.Mesh[] = [];

    let color = '#FF4D2E';
    if (e.bossKind === 'prism_warden') color = '#00F5D4';
    else if (e.bossKind === 'vortex_weaver') color = '#A855F7';
    else if (e.bossKind === 'solaris_core') color = '#FFE066';
    else if (e.kind === 'plasma_emitter') color = '#F59E0B';
    else if (e.kind === 'railgun_drone') color = '#FF3B5C';
    else if (e.kind === 'splitter_mine') color = '#A855F7';

    const coreMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      emissive: color,
      emissiveIntensity: e.bossKind ? 1.55 : 1.15,
      roughness: 0.2,
      metalness: 0.78,
      envMapIntensity: 1.45,
    });

    if (e.bossKind === 'prism_warden') {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 0), coreMat);
      crystal.scale.set(1, 1.35, 1);
      crystal.position.y = 1.25;
      group.add(crystal);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.08, 8, 48),
        new THREE.MeshBasicMaterial({ color: '#00F5D4' })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.85;
      group.add(halo);

      // 3 curved rotating shield plates
      for (let i = 0; i < 3; i++) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(2.55, 0.16, 8, 16, 0.72),
          new THREE.MeshStandardMaterial({
            color: '#94A3B8',
            emissive: '#00F5D4',
            emissiveIntensity: 0.65,
            roughness: 0.2,
            metalness: 0.8,
          })
        );
        arc.rotation.x = Math.PI / 2;
        arc.position.y = 0.9;
        shieldMeshes.push(arc);
        group.add(arc);
      }
    } else if (e.bossKind === 'vortex_weaver') {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), coreMat);
      core.position.y = 1.25;
      group.add(core);
      for (let r = 0; r < 2; r++) {
        const gyro = new THREE.Mesh(
          new THREE.TorusGeometry(1.95 + r * 0.45, 0.14, 10, 48),
          new THREE.MeshBasicMaterial({ color: r === 0 ? '#A855F7' : '#F59E0B' })
        );
        gyro.position.y = 1.25;
        gyro.rotation.x = r === 0 ? 0.55 : -0.75;
        shieldMeshes.push(gyro);
        group.add(gyro);
      }
    } else if (e.bossKind === 'solaris_core') {
      const sun = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 1), coreMat);
      sun.position.y = 1.4;
      group.add(sun);

      for (let i = 0; i < 4; i++) {
        const petal = new THREE.Mesh(
          new THREE.TorusGeometry(2.7, 0.18, 8, 16, 0.54),
          new THREE.MeshStandardMaterial({
            color: '#FFE066',
            emissive: '#FF3B5C',
            emissiveIntensity: 0.9,
          })
        );
        petal.rotation.x = Math.PI / 2;
        petal.position.y = 1.1;
        shieldMeshes.push(petal);
        group.add(petal);
      }
    } else if (e.kind === 'homing_turret') {
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.35, 4), coreMat);
      body.position.y = 0.72;
      group.add(body);
    } else if (e.kind === 'plasma_emitter') {
      const core = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.24, 10, 20), coreMat);
      core.rotation.x = Math.PI / 2;
      core.position.y = 0.72;
      group.add(core);
    } else if (e.kind === 'railgun_drone') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.6, 1.45), coreMat);
      body.position.y = 0.76;
      group.add(body);
    } else {
      // splitter_mine
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), coreMat);
      body.position.y = 0.7;
      group.add(body);
    }

    // 450ms vertical holographic warp-in beam
    const warpBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(e.radius * 0.45, e.radius * 0.9, 14, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    warpBeam.position.y = 7;
    group.add(warpBeam);

    let laserMesh: THREE.Mesh | undefined;
    let chargeRing: THREE.Mesh | undefined;
    if (e.kind === 'railgun_drone' || e.bossKind === 'solaris_core') {
      laserMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.06, 1),
        new THREE.MeshBasicMaterial({
          color: '#FF3B5C',
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      laserMesh.visible = false;
      this.scene.add(laserMesh);

      chargeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.85, 1.0, 32),
        new THREE.MeshBasicMaterial({
          color: '#FFE066',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      chargeRing.rotation.x = -Math.PI / 2;
      chargeRing.position.y = 0.65;
      chargeRing.visible = false;
      group.add(chargeRing);
    }

    this.scene.add(group);
    return { group, coreMat, shieldMeshes, warpBeam, chargeRing, laserMesh };
  }

  update(dt: number, engine: GameEngine): void {
    // 1. Update Player Core
    this.playerGroup.visible = engine.phase !== 'title' || true;
    this.playerCoreMesh.rotation.y += dt * 1.4;
    this.playerCoreMesh.rotation.x = Math.sin(engine.time * 1.2) * 0.16;
    this.playerCoreMesh.position.y = 0.88 + Math.sin(engine.time * 2.4) * 0.12;
    const invulnFlicker = engine.invulnTimer > 0 && Math.floor(engine.time * 18) % 2 === 0;
    this.playerCoreMesh.visible = !invulnFlicker;

    this.shieldRings.forEach((ring, idx) => {
      ring.visible = idx < engine.shields;
      ring.rotation.z += dt * (idx % 2 === 0 ? 1.1 : -1.35);
      ring.rotation.y += dt * 0.35;
    });

    // 2. Sync Projectiles & Trails
    const liveProjIds = new Set<number>();
    for (const p of engine.projectiles) {
      liveProjIds.add(p.id);
      let vis = this.projVisuals.get(p.id);
      if (!vis) {
        vis = this.createProjectileVisual(p);
        this.projVisuals.set(p.id, vis);
      }

      vis.group.position.set(p.x, 0.65, p.z);
      vis.group.rotation.y = -p.heading + Math.PI / 2;
      vis.bodyMesh.rotation.z = p.kind === 'plasma_ring' ? 0 : p.bankAngle;

      const hot = isWhiteHot(p.bends);
      const highContrast = engine.save.settings.highContrast;
      vis.coreBeamMesh.visible = hot;
      if (hot) {
        vis.coreBeamMesh.scale.set(
          1 + Math.sin(engine.time * 42) * 0.2,
          1 + Math.sin(engine.time * 42) * 0.2,
          1.25
        );
      }
      const hex = highContrast
        ? p.bends <= 0
          ? '#FF2200'
          : p.bends === 1
            ? '#00FFE5'
            : p.bends === 2
              ? '#D946EF'
              : '#FFFF55'
        : getBendColor(p.bends);
      const color = new THREE.Color(hex);
      vis.bodyMat.emissive.copy(color);
      vis.bodyMat.emissiveIntensity =
        (hot ? 2.8 : p.bends === 2 ? 2.2 : 1.7) * (highContrast ? 1.35 : 1.0);

      const hcScale = highContrast ? 1.22 : 1.0;
      if (p.kind === 'plasma_ring') {
        const s = (p.radius / 0.62) * hcScale;
        vis.group.scale.set(s, 1, s);
      } else if (hot) {
        vis.group.scale.setScalar(1.38 * hcScale);
      } else {
        vis.group.scale.setScalar(hcScale);
      }

      // Update dynamic trail ribbon
      let vi = 0;
      const pts = p.trail;
      const widthBase = hot ? 0.44 : p.bends === 2 ? 0.32 : 0.22;
      for (let i = 0; i < pts.length - 1; i++) {
        if (vi + 6 > MAX_TRAIL_PTS * 6) break;
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;
        const nx = -dz / len;
        const nz = dx / len;
        const f0 = i / pts.length;
        const f1 = (i + 1) / pts.length;
        const w0 = widthBase * f0;
        const w1 = widthBase * f1;

        const put = (x: number, z: number, f: number) => {
          const o = vi * 3;
          vis!.trailPos[o] = x;
          vis!.trailPos[o + 1] = 0.62;
          vis!.trailPos[o + 2] = z;
          vis!.trailCol[o] = color.r * f;
          vis!.trailCol[o + 1] = color.g * f;
          vis!.trailCol[o + 2] = color.b * f;
          vi++;
        };
        put(p0.x + nx * w0, p0.z + nz * w0, f0);
        put(p0.x - nx * w0, p0.z - nz * w0, f0);
        put(p1.x + nx * w1, p1.z + nz * w1, f1);
        put(p0.x - nx * w0, p0.z - nz * w0, f0);
        put(p1.x - nx * w1, p1.z - nz * w1, f1);
        put(p1.x + nx * w1, p1.z + nz * w1, f1);
      }
      vis.trailGeo.setDrawRange(0, vi);
      (vis.trailGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (vis.trailGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }

    for (const [id, vis] of this.projVisuals) {
      if (!liveProjIds.has(id)) {
        this.scene.remove(vis.group);
        this.scene.remove(vis.trailMesh);
        vis.trailGeo.dispose();
        vis.bodyMat.dispose();
        this.projVisuals.delete(id);
      }
    }

    // 3. Sync Enemies & Bosses
    const liveEnemyIds = new Set<number>();
    for (const e of engine.enemies) {
      liveEnemyIds.add(e.id);
      let vis = this.enemyVisuals.get(e.id);
      if (!vis) {
        vis = this.createEnemyVisual(e);
        this.enemyVisuals.set(e.id, vis);
      }
      const recoilOffset = e.recoil * 0.42;
      vis.group.position.set(
        e.x - Math.cos(e.recoilAngle) * recoilOffset,
        0,
        e.z - Math.sin(e.recoilAngle) * recoilOffset
      );

      // Warp-in holographic beam & scale-spring overshoot bounce
      if (e.spawnAnim < 1) {
        const s = e.spawnAnim;
        const spring = 1 - Math.pow(1 - s, 3) * Math.cos(s * Math.PI * 1.4);
        vis.group.scale.setScalar(Math.max(0.05, spring));
        vis.warpBeam.visible = true;
        const wm = vis.warpBeam.material as THREE.MeshBasicMaterial;
        wm.opacity = (1 - s) * 0.72;
        vis.warpBeam.scale.set(1 - s * 0.5, 1, 1 - s * 0.5);
      } else {
        vis.warpBeam.visible = false;
        if (e.kind === 'splitter_mine' && !e.bossKind) {
          const distCenter = Math.hypot(e.x, e.z);
          const pulseFreq = 4 + Math.max(0, 12 - distCenter) * 0.9;
          vis.group.scale.setScalar(1 + Math.sin(engine.time * pulseFreq) * 0.14);
        } else {
          vis.group.scale.setScalar(1);
        }
      }

      if (e.hitFlash > 0) {
        vis.coreMat.emissive.set('#FFFDF5');
        vis.coreMat.emissiveIntensity = 3.2;
      } else {
        const baseColor =
          e.bossKind === 'prism_warden'
            ? '#00F5D4'
            : e.bossKind === 'vortex_weaver'
              ? '#A855F7'
              : e.bossKind === 'solaris_core'
                ? e.phase === 3
                  ? '#FFFDF5'
                  : '#FFE066'
                : e.kind === 'plasma_emitter'
                  ? '#F59E0B'
                  : e.kind === 'railgun_drone'
                    ? '#FF3B5C'
                    : e.kind === 'splitter_mine'
                      ? '#A855F7'
                      : '#FF4D2E';
        vis.coreMat.emissive.set(baseColor);
        vis.coreMat.emissiveIntensity = e.bossKind ? 1.55 : 1.15;
      }

      if (e.bossKind === 'vortex_weaver') {
        const speedMul = e.phase === 2 ? 1.75 : 1.0;
        vis.shieldMeshes[0].visible = !e.armorPlatesIntact || e.armorPlatesIntact[0] !== false;
        vis.shieldMeshes[1].visible = !e.armorPlatesIntact || e.armorPlatesIntact[1] !== false;
        vis.shieldMeshes[0].rotation.z += dt * 1.9 * speedMul;
        vis.shieldMeshes[1].rotation.y -= dt * 1.4 * speedMul;
        if (e.phase >= 2) {
          vis.coreMat.emissiveIntensity = 2.6 + Math.sin(engine.time * 10) * 0.45;
        }
      } else if (e.shieldAngles && vis.shieldMeshes.length > 0) {
        vis.shieldMeshes.forEach((m, i) => {
          const intact = !e.armorPlatesIntact || e.armorPlatesIntact[i] !== false;
          m.visible = intact && Boolean(e.shieldAngles && i < e.shieldAngles.length);
          if (e.shieldAngles && i < e.shieldAngles.length) {
            m.rotation.z = -e.shieldAngles[i] - (e.shieldArcWidth ?? 0.6) * 0.5;
          }
        });
        if (e.phase >= 2) {
          vis.coreMat.emissiveIntensity = 2.4 + Math.sin(engine.time * 9) * 0.4;
        }
      } else if (e.bossKind === 'solaris_core' && !e.shieldAngles) {
        vis.shieldMeshes.forEach((m) => {
          m.visible = false;
        });
        vis.coreMat.emissiveIntensity = 3.1 + Math.sin(engine.time * 14) * 0.6;
      } else {
        vis.group.rotation.y = e.rotation;
      }

      // Railgun telegraph laser + converging charge ring
      if (vis.laserMesh) {
        if (e.chargeTimer > 0 && e.chargeTarget) {
          const chargeProgress = Math.max(
            0,
            Math.min(1, 1 - e.chargeTimer / Math.max(0.1, e.chargeDuration))
          );
          vis.laserMesh.visible = true;
          const dx = e.chargeTarget.x - e.x;
          const dz = e.chargeTarget.z - e.z;
          const dist = Math.hypot(dx, dz) + 10;
          const ang = Math.atan2(dz, dx);
          const flicker = 0.75 + Math.sin(engine.time * 60) * 0.35;
          vis.laserMesh.scale.set(0.6 + chargeProgress * 1.3 * flicker, 1, dist);
          vis.laserMesh.position.set(
            e.x + Math.cos(ang) * dist * 0.5,
            0.7,
            e.z + Math.sin(ang) * dist * 0.5
          );
          vis.laserMesh.rotation.y = -ang + Math.PI / 2;
          const lm = vis.laserMesh.material as THREE.MeshBasicMaterial;
          lm.opacity = 0.35 + chargeProgress * 0.65 * flicker;

          if (vis.chargeRing) {
            vis.chargeRing.visible = true;
            vis.chargeRing.scale.setScalar(2.4 - chargeProgress * 1.65);
          }
        } else {
          vis.laserMesh.visible = false;
          if (vis.chargeRing) vis.chargeRing.visible = false;
        }
      }
    }

    for (const [id, vis] of this.enemyVisuals) {
      if (!liveEnemyIds.has(id)) {
        this.scene.remove(vis.group);
        if (vis.laserMesh) this.scene.remove(vis.laserMesh);
        vis.coreMat.dispose();
        this.enemyVisuals.delete(id);
      }
    }
  }
}
