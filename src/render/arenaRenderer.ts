import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';
import { ARENA_HALF_H, ARENA_HALF_W, Vec2 } from '../engine/types';
import { FieldDataTexture } from './fieldTexture';

const FLOOR_VERTEX = `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FLOOR_FRAGMENT = `
uniform sampler2D uFieldTex;
uniform float uTime;
uniform vec2 uHalfSize;
uniform vec3 uPrimaryColor;
uniform vec3 uAccentColor;
uniform vec3 uSlabColor;
uniform vec4 uImpact;       // x, z, intensity, age
uniform vec4 uVortices[3];  // x, z, radius, active

varying vec2 vUv;
varying vec3 vWorldPos;

float hexDist(vec2 p) {
  p = abs(p);
  float c = dot(p, normalize(vec2(1.0, 1.7320508)));
  return max(c, p.x);
}

float hexLine(vec2 p, float scale) {
  vec2 uv = p * scale;
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = length(a) < length(b) ? a : b;
  float edge = 0.5 - hexDist(gv);
  return 1.0 - smoothstep(0.025, 0.085, edge);
}

void main() {
  vec2 p = vWorldPos.xz;
  // DataTexture stores z from -halfH to +halfH matching world p.y
  vec2 fieldUv = clamp((p / (uHalfSize * 2.0)) + 0.5, 0.0, 1.0);
  vec4 f = texture2D(uFieldTex, fieldUv);
  float energy = f.b;
  float vortexE = f.a;

  // Anti-aliased procedural hexagonal micro-grid
  float hx = hexLine(p, 0.72);
  float fine = hexLine(p, 1.44);

  // Concentric center core rings
  float distC = length(p);
  float cRing1 = exp(-pow(abs(distC - 2.35) * 8.0, 2.0));
  float cRing2 = exp(-pow(abs(distC - 5.2) * 5.0, 2.0)) * 0.45;
  float cRing3 = exp(-pow(abs(distC - 9.0) * 3.5, 2.0)) * 0.25;

  // Ambient deep obsidian surface with gentle radial falloff
  vec3 col = uSlabColor * (0.65 + 0.35 * smoothstep(22.0, 4.0, distC));

  // Subtle base grid + dramatic live force-field illumination
  float baseHex = hx * 0.16 + fine * 0.04;
  float activeHex = hx * (pow(energy, 0.85) * 1.45 + vortexE * 1.25);
  col += uPrimaryColor * (baseHex + activeHex * 0.92);
  col += vec3(0.66, 0.33, 0.97) * hx * vortexE * 0.95;
  col += uPrimaryColor * (energy * 0.14);

  // Center rings
  col += uPrimaryColor * (cRing1 * 0.45 + cRing2 + cRing3);

  // Concentric energy ripples radiating around active vortices
  for (int i = 0; i < 3; i++) {
    vec4 v = uVortices[i];
    if (v.w > 0.5) {
      float dv = length(p - v.xy);
      float mask = smoothstep(v.z * 1.6, 0.2, dv);
      float ripple = sin(dv * 3.6 - uTime * 7.5) * 0.5 + 0.5;
      col += vec3(0.66, 0.33, 0.97) * pow(ripple, 3.0) * mask * (0.35 + hx * 0.6);
    }
  }

  // Warm coral flash beneath enemy impact zones
  if (uImpact.z > 0.01 && uImpact.w < 1.2) {
    float impFade = max(0.0, 1.0 - uImpact.w / 1.2);
    float impDist = length(p - uImpact.xy);
    float impWave = exp(-pow(impDist * 0.28 - uImpact.w * 2.2, 2.0)) * impFade;
    float impGlow = exp(-impDist * 0.32) * impFade;
    col += uAccentColor * (impGlow * 0.55 + impWave * (0.55 + hx * 0.8)) * uImpact.z;
  }

  // Soft corner / edge vignette blending seamlessly into bevel rim
  vec2 edgeDist = uHalfSize - abs(p);
  float edgeGlow = exp(-min(edgeDist.x, edgeDist.y) * 0.95);
  col += uPrimaryColor * edgeGlow * 0.16;

  // Crosshair micro-axis
  float axis = (exp(-abs(p.x) * 14.0) + exp(-abs(p.y) * 14.0)) * 0.06;
  col += uPrimaryColor * axis;

  gl_FragColor = vec4(col, 0.94);
}
`;

export class ArenaRenderer {
  private readonly slabMat: THREE.MeshStandardMaterial;
  private readonly floorMat: THREE.ShaderMaterial;
  private readonly floorGeo: THREE.PlaneGeometry;
  private readonly fieldTex: FieldDataTexture;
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

    // Custom GLSL reactive obsidian hex floor driven by live 72x42 DataTexture
    this.fieldTex = new FieldDataTexture();
    this.floorGeo = new THREE.PlaneGeometry(ARENA_HALF_W * 2 - 0.12, ARENA_HALF_H * 2 - 0.12);
    this.floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_VERTEX,
      fragmentShader: FLOOR_FRAGMENT,
      transparent: true,
      uniforms: {
        uFieldTex: { value: this.fieldTex.texture },
        uTime: { value: 0 },
        uHalfSize: { value: new THREE.Vector2(ARENA_HALF_W, ARENA_HALF_H) },
        uPrimaryColor: { value: new THREE.Color('#00F5D4') },
        uAccentColor: { value: new THREE.Color('#FF4D2E') },
        uSlabColor: { value: new THREE.Color('#080B14') },
        uImpact: { value: new THREE.Vector4(0, 0, 0, 99) },
        uVortices: {
          value: [
            new THREE.Vector4(0, 0, 4, 0),
            new THREE.Vector4(0, 0, 4, 0),
            new THREE.Vector4(0, 0, 4, 0),
          ],
        },
      },
    });
    const floorMesh = new THREE.Mesh(this.floorGeo, this.floorMat);
    floorMesh.position.y = 0.025;
    scene.add(floorMesh);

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

    // Push live vector field texture to GPU shader
    this.fieldTex.update(engine.field);
    this.floorMat.uniforms.uTime.value = engine.time;
    (this.floorMat.uniforms.uPrimaryColor.value as THREE.Color).lerp(
      new THREE.Color(pal.primary),
      lerp
    );
    (this.floorMat.uniforms.uAccentColor.value as THREE.Color).lerp(
      new THREE.Color(pal.accent),
      lerp
    );
    (this.floorMat.uniforms.uSlabColor.value as THREE.Color).lerp(
      new THREE.Color(pal.slab),
      lerp
    );
    (this.floorMat.uniforms.uImpact.value as THREE.Vector4).set(
      engine.lastFloorImpact.x,
      engine.lastFloorImpact.z,
      engine.lastFloorImpact.intensity,
      engine.lastFloorImpact.age
    );
    const vArr = this.floorMat.uniforms.uVortices.value as THREE.Vector4[];
    for (let i = 0; i < 3; i++) {
      const v = engine.field.vortices[i];
      if (v) {
        vArr[i].set(v.x, v.z, v.radius, 1);
      } else {
        vArr[i].set(0, 0, 4, 0);
      }
    }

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

  dispose(): void {
    this.fieldTex.dispose();
    this.floorGeo.dispose();
    this.floorMat.dispose();
  }
}
