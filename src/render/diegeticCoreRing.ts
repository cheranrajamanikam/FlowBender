import * as THREE from 'three';
import { GameEngine } from '../engine/gameEngine';

const RING_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RING_FRAGMENT = `
uniform float uPulseProgress;   // 0..1
uniform float uComboProgress;   // 0..1
uniform float uOpacity;
uniform float uTime;
uniform vec3 uComboColor;
varying vec2 vUv;

const float TWO_PI = 6.28318530718;

void main() {
  vec2 p = (vUv - 0.5) * 4.8; // world radius range 0..2.4
  float r = length(p);

  // Clockwise angle starting from top (12 o'clock)
  float ang = atan(p.x, -p.y);
  float normAng = mod(ang + TWO_PI, TWO_PI) / TWO_PI;

  // Inner arc: Pulse Cooldown (radius 1.66..1.84)
  float innerMask = smoothstep(1.63, 1.67, r) * (1.0 - smoothstep(1.83, 1.87, r));
  float innerFill = smoothstep(uPulseProgress + 0.015, uPulseProgress - 0.01, normAng);
  float readyGlow = uPulseProgress >= 0.999 ? (0.85 + 0.25 * sin(uTime * 6.5)) : 0.72;

  // Outer arc: Combo Decay (radius 1.98..2.22)
  float outerMask = smoothstep(1.95, 1.99, r) * (1.0 - smoothstep(2.20, 2.24, r));
  float outerFill = uComboProgress > 0.005
    ? smoothstep(uComboProgress + 0.015, uComboProgress - 0.01, normAng)
    : 0.0;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  // Subtle dark-glass tracks
  col += vec3(0.18, 0.26, 0.36) * (innerMask * 0.28 + outerMask * 0.22);
  alpha += innerMask * 0.22 + outerMask * 0.16;

  // Active pulse arc (electric turquoise)
  vec3 pulseCol = vec3(0.0, 0.96, 0.83) * readyGlow;
  col += pulseCol * innerMask * innerFill * 1.15;
  alpha += innerMask * innerFill * 0.82;

  // Active combo decay arc
  col += uComboColor * outerMask * outerFill * 1.35;
  alpha += outerMask * outerFill * 0.88;

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, min(1.0, alpha) * uOpacity);
}
`;

/**
 * Diegetic world-space 3D ring around the Player Core displaying
 * Pulse cooldown (inner arc) and Combo Decay (outer arc).
 */
export class DiegeticCoreRing {
  private readonly geo: THREE.PlaneGeometry;
  private readonly mat: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  private fade = 0;

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.PlaneGeometry(4.8, 4.8);
    this.geo.rotateX(-Math.PI / 2);

    this.mat = new THREE.ShaderMaterial({
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      uniforms: {
        uPulseProgress: { value: 1 },
        uComboProgress: { value: 0 },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uComboColor: { value: new THREE.Color('#00F5D4') },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.set(0, 0.22, 0);
    scene.add(this.mesh);
  }

  update(dt: number, engine: GameEngine): void {
    const targetFade = engine.phase === 'playing' ? 1 : 0;
    this.fade += (targetFade - this.fade) * Math.min(1, dt * 6);
    this.mesh.visible = this.fade > 0.01;
    if (!this.mesh.visible) return;

    const snap = engine.getSnapshot();
    const comboPct =
      snap.comboMultiplier > 1
        ? Math.max(0, Math.min(1, snap.comboTimer / snap.comboDuration))
        : 0;
    const comboHex =
      snap.comboMultiplier >= 8
        ? '#FFE066'
        : snap.comboMultiplier >= 4
          ? '#A855F7'
          : '#00F5D4';

    this.mat.uniforms.uPulseProgress.value = snap.pulseCooldownRatio;
    this.mat.uniforms.uComboProgress.value = comboPct;
    this.mat.uniforms.uOpacity.value = this.fade;
    this.mat.uniforms.uTime.value = engine.time;
    (this.mat.uniforms.uComboColor.value as THREE.Color).lerp(
      new THREE.Color(comboHex),
      Math.min(1, dt * 10)
    );
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
