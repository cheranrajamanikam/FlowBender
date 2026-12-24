import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';
import { ARENA_HALF_H, ARENA_HALF_W, Vec2 } from '../engine/types';

function createHexGridTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 600;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Subtle hex lattice
  const r = 28;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.lineWidth = 1.25;

  for (let col = -1; col < w / dx + 2; col++) {
    for (let row = -1; row < h / dy + 2; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Concentric center core rings
  const midX = w * 0.5;
  const midY = h * 0.5;
  [54, 118, 210].forEach((radius, idx) => {
    ctx.beginPath();
    ctx.arc(midX, midY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = idx === 0 ? 2 : 1.2;
    ctx.stroke();
  });

  // Tactical crosshair axes
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(32, midY);
  ctx.lineTo(w - 32, midY);
  ctx.moveTo(midX, 24);
  ctx.lineTo(midX, h - 24);
  ctx.stroke();

  // Corner L-brackets
  const pad = 22;
  const arm = 36;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  const corners = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1],
  ];
  corners.forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * arm);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

export class ArenaRenderer {
  private readonly slabMat: THREE.MeshStandardMaterial;
  private readonly gridMat: THREE.MeshBasicMaterial;
  private readonly rimMat: THREE.MeshBasicMaterial;
  private readonly starPoints: THREE.Points;
  private readonly dragGuideGroup = new THREE.Group();
  private readonly swirlGuideGroup = new THREE.Group();
  private readonly dragDot: THREE.Mesh;
  private readonly swirlDot: THREE.Mesh;
  private readonly raycaster = new THREE.Raycaster();
  private readonly arenaPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly hitVec = new THREE.Vector3();
  private readonly ndcVec = new THREE.Vector2();

  constructor(scene: THREE.Scene) {
    // Elevated beveled obsidian arena slab
    const shape = new THREE.Shape();
    const hw = ARENA_HALF_W;
    const hh = ARENA_HALF_H;
    const cr = 1.4;
    shape.moveTo(-hw + cr, -hh);
    shape.lineTo(hw - cr, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
    shape.lineTo(hw, hh - cr);
    shape.quadraticCurveTo(hw, hh, hw - cr, hh);
    shape.lineTo(-hw + cr, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
    shape.lineTo(-hw, -hh + cr);
    shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

    const slabGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.15,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.25,
      bevelSegments: 3,
    });
    slabGeo.rotateX(Math.PI / 2);
    slabGeo.translate(0, -0.22, 0);

    this.slabMat = new THREE.MeshStandardMaterial({
      color: '#080B14',
      roughness: 0.28,
      metalness: 0.78,
      envMapIntensity: 1.35,
    });
    const slab = new THREE.Mesh(slabGeo, this.slabMat);
    scene.add(slab);

    // Subtle hex grid overlay
    const gridTex = createHexGridTexture();
    const gridGeo = new THREE.PlaneGeometry(ARENA_HALF_W * 2, ARENA_HALF_H * 2);
    gridGeo.rotateX(-Math.PI / 2);
    this.gridMat = new THREE.MeshBasicMaterial({
      map: gridTex,
      color: '#00F5D4',
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gridMesh = new THREE.Mesh(gridGeo, this.gridMat);
    gridMesh.position.y = 0.02;
    scene.add(gridMesh);

    // Glowing perimeter border frame
    const pts: THREE.Vector3[] = [];
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const p = shape.getPoint(i / segs);
      pts.push(new THREE.Vector3(p.x, 0.08, p.y));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const rimGeo = new THREE.TubeGeometry(curve, 128, 0.11, 8, true);
    this.rimMat = new THREE.MeshBasicMaterial({
      color: '#00F5D4',
      transparent: true,
      opacity: 0.92,
    });
    const rimMesh = new THREE.Mesh(rimGeo, this.rimMat);
    scene.add(rimMesh);

    // Cosmic abyss starfield beneath slab
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 95;
      starPos[i * 3 + 1] = -4 - Math.random() * 18;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 65;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#64748B',
      size: 0.22,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    scene.add(this.starPoints);

    // Level 1 Tutorial Ghost Guide: Drag Arc
    const arcPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const x = -7.5 + t * 9.0;
      const z = -2.2 - Math.sin(t * Math.PI) * 3.4;
      arcPts.push(new THREE.Vector3(x, 0.1, z));
    }
    const arcCurve = new THREE.CatmullRomCurve3(arcPts);
    const arcMesh = new THREE.Mesh(
      new THREE.TubeGeometry(arcCurve, 40, 0.11, 8, false),
      new THREE.MeshBasicMaterial({
        color: '#00F5D4',
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.dragGuideGroup.add(arcMesh);
    this.dragDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#FFFDF5' })
    );
    this.dragGuideGroup.add(this.dragDot);
    this.dragGuideGroup.visible = false;
    scene.add(this.dragGuideGroup);

    // Level 1 Tutorial Ghost Guide: Swirl Circle
    const swirlPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const ang = t * Math.PI * 2.2;
      const rad = 2.1 + t * 1.1;
      swirlPts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.1, -2.5 + Math.sin(ang) * rad));
    }
    const swirlCurve = new THREE.CatmullRomCurve3(swirlPts);
    const swirlMesh = new THREE.Mesh(
      new THREE.TubeGeometry(swirlCurve, 56, 0.11, 8, false),
      new THREE.MeshBasicMaterial({
        color: '#A855F7',
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.swirlGuideGroup.add(swirlMesh);
    this.swirlDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#FFFDF5' })
    );
    this.swirlGuideGroup.add(this.swirlDot);
    this.swirlGuideGroup.visible = false;
    scene.add(this.swirlGuideGroup);
  }

  projectPointerToArena(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    out: Vec2
  ): Vec2 {
    this.ndcVec.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndcVec, camera);
    const hit = this.raycaster.ray.intersectPlane(this.arenaPlane, this.hitVec);
    if (hit) {
      out.x = Math.max(-ARENA_HALF_W + 0.3, Math.min(ARENA_HALF_W - 0.3, hit.x));
      out.z = Math.max(-ARENA_HALF_H + 0.3, Math.min(ARENA_HALF_H - 0.3, hit.z));
    }
    return out;
  }

  update(dt: number, engine: GameEngine): void {
    const pal = engine.biomePalette;
    const lerp = Math.min(1, dt * 3.0);
    this.slabMat.color.lerp(new THREE.Color(pal.slab), lerp);
    this.gridMat.color.lerp(new THREE.Color(pal.primary), lerp);

    const rimTarget =
      engine.perimeterFlash > 0.05
        ? new THREE.Color(engine.perimeterFlashColor)
        : new THREE.Color(pal.rim);
    this.rimMat.color.lerp(rimTarget, engine.perimeterFlash > 0.05 ? 0.35 : lerp);
    this.rimMat.opacity = 0.78 + engine.perimeterFlash * 0.22;

    this.starPoints.rotation.y += dt * 0.012;

    // Animated Level 1 ghost guides
    const showDrag = engine.phase === 'playing' && engine.tutorialStep === 'drag';
    this.dragGuideGroup.visible = showDrag;
    if (showDrag) {
      const t = (engine.time * 0.72) % 1;
      const x = -7.5 + t * 9.0;
      const z = -2.2 - Math.sin(t * Math.PI) * 3.4;
      this.dragDot.position.set(x, 0.14, z);
    }

    const showSwirl = engine.phase === 'playing' && engine.tutorialStep === 'swirl';
    this.swirlGuideGroup.visible = showSwirl;
    if (showSwirl) {
      const t = (engine.time * 0.95) % 1;
      const ang = t * Math.PI * 2.2;
      const rad = 2.1 + t * 1.1;
      this.swirlDot.position.set(Math.cos(ang) * rad, 0.14, -2.5 + Math.sin(ang) * rad);
    }
  }
}
