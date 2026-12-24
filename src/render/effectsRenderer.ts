import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';

export interface ScreenPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  opacity: number;
}

const MAX_SPARKS = 260;

export class EffectsRenderer {
  private readonly scene: THREE.Scene;
  private readonly shockMeshes = new Map<number, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();
  private readonly sparkPos = new Float32Array(MAX_SPARKS * 3);
  private readonly sparkCol = new Float32Array(MAX_SPARKS * 3);
  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly projVec = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    this.sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
    this.sparkGeo.setDrawRange(0, 0);

    const sparkMat = new THREE.PointsMaterial({
      size: 0.36,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(this.sparkGeo, sparkMat);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  update(engine: GameEngine): void {
    // 1. Expanding shockwave rings
    const liveIds = new Set<number>();
    for (const sw of engine.shockwaves) {
      liveIds.add(sw.id);
      let entry = this.shockMeshes.get(sw.id);
      if (!entry) {
        const geo = new THREE.RingGeometry(0.88, 1.0, 48);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: sw.color,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        this.scene.add(mesh);
        entry = { mesh, mat };
        this.shockMeshes.set(sw.id, entry);
      }

      const life = Math.max(0, 1 - sw.age / sw.duration);
      entry.mesh.position.set(sw.x, 0.14, sw.z);
      entry.mesh.scale.setScalar(sw.radius);
      entry.mat.opacity = life * 0.85;
    }

    for (const [id, entry] of this.shockMeshes) {
      if (!liveIds.has(id)) {
        this.scene.remove(entry.mesh);
        entry.mesh.geometry.dispose();
        entry.mat.dispose();
        this.shockMeshes.delete(id);
      }
    }

    // 2. Impact sparks
    const count = Math.min(MAX_SPARKS, engine.sparks.length);
    const tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const sp = engine.sparks[i];
      const life = Math.max(0, 1 - sp.age / sp.duration);
      tmp.set(sp.color);
      this.sparkPos[i * 3] = sp.x;
      this.sparkPos[i * 3 + 1] = sp.y;
      this.sparkPos[i * 3 + 2] = sp.z;
      this.sparkCol[i * 3] = tmp.r * life;
      this.sparkCol[i * 3 + 1] = tmp.g * life;
      this.sparkCol[i * 3 + 2] = tmp.b * life;
    }
    this.sparkGeo.setDrawRange(0, count);
    (this.sparkGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  projectPopupsToScreen(
    engine: GameEngine,
    camera: THREE.Camera,
    width: number,
    height: number
  ): ScreenPopup[] {
    const out: ScreenPopup[] = [];
    for (const pop of engine.popups) {
      this.projVec.set(pop.x, pop.y, pop.z).project(camera);
      if (this.projVec.z > 1) continue;
      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;
      const life = Math.max(0, 1 - pop.age / pop.duration);
      out.push({
        id: pop.id,
        x: sx,
        y: sy,
        text: pop.text,
        color: pop.color,
        scale: pop.scale * (0.9 + Math.min(0.25, pop.age * 1.8)),
        opacity: Math.min(1, life * 1.6),
      });
    }
    return out;
  }
}
