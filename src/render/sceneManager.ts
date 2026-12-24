import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BiomePalette } from '../engine/types';
import { createPostFxPass } from './postFxPass';
import { createStudioEnvironment } from './studioEnvironment';

export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export class SceneManager {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly composer: EffectComposer;
  readonly bloomPass: UnrealBloomPass;
  readonly postFxPass: ShaderPass;
  readonly centerLight: THREE.PointLight;
  readonly rimLightA: THREE.DirectionalLight;
  readonly rimLightB: THREE.DirectionalLight;
  private readonly envRT: THREE.WebGLRenderTarget;

  private parallaxTargetX = 0;
  private parallaxTargetZ = 0;
  private parallaxX = 0;
  private parallaxZ = 0;
  private readonly baseCamPos = new THREE.Vector3(0, 27, 13.5);
  private readonly lookTarget = new THREE.Vector3(0, 0, 0.5);
  private shakeTime = 0;
  private orbitTime = 0;
  private orbitBlend = 0;
  private width = 1;
  private height = 1;
  private bloomScale = 1;

  constructor(container: HTMLElement) {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.width = width;
    this.height = height;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#04060B');
    this.scene.fog = new THREE.FogExp2('#050912', 0.014);

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.lookTarget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.envRT = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.88;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.72,
      0.44,
      0.3
    );
    this.composer.addPass(this.bloomPass);
    this.postFxPass = createPostFxPass();
    this.composer.addPass(this.postFxPass);
    this.composer.addPass(new OutputPass());

    // Studio-grade bioluminescent lighting
    const hemi = new THREE.HemisphereLight('#7DD3FC', '#0F172A', 0.65);
    this.scene.add(hemi);

    this.rimLightA = new THREE.DirectionalLight('#00F5D4', 1.15);
    this.rimLightA.position.set(-16, 18, -12);
    this.scene.add(this.rimLightA);

    this.rimLightB = new THREE.DirectionalLight('#A855F7', 0.85);
    this.rimLightB.position.set(16, 14, 14);
    this.scene.add(this.rimLightB);

    this.centerLight = new THREE.PointLight('#00F5D4', 18, 28, 1.5);
    this.centerLight.position.set(0, 3.2, 0);
    this.scene.add(this.centerLight);
  }

  applyBiomePalette(palette: BiomePalette, dt: number): void {
    const lerp = Math.min(1, dt * 3.0);
    const bg = this.scene.background as THREE.Color;
    bg.lerp(new THREE.Color(palette.bg), lerp);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(new THREE.Color(palette.fog), lerp);
    }
    this.centerLight.color.lerp(new THREE.Color(palette.primary), lerp);
    this.rimLightA.color.lerp(new THREE.Color(palette.primary), lerp);
    this.rimLightB.color.lerp(new THREE.Color(palette.accent), lerp);
  }

  setParallaxTarget(nx: number, nz: number): void {
    this.parallaxTargetX = Math.max(-1, Math.min(1, nx));
    this.parallaxTargetZ = Math.max(-1, Math.min(1, nz));
  }

  updateCamera(
    dt: number,
    trauma: number,
    zoomPunch = 0,
    isTitle = false,
    reducedMotion = false
  ): void {
    const damp = Math.min(1, dt * 4.5);
    this.parallaxX += (this.parallaxTargetX - this.parallaxX) * damp;
    this.parallaxZ += (this.parallaxTargetZ - this.parallaxZ) * damp;

    // Gentle orbital figure-8 drift on the live Title Screen
    const targetOrbit = isTitle && !reducedMotion ? 1 : 0;
    this.orbitBlend += (targetOrbit - this.orbitBlend) * Math.min(1, dt * 2.2);
    this.orbitTime += dt * 0.28;
    const orbitX = Math.sin(this.orbitTime) * 4.2 * this.orbitBlend;
    const orbitY = Math.sin(this.orbitTime * 0.7) * 1.15 * this.orbitBlend;
    const orbitZ = Math.cos(this.orbitTime * 0.9) * 2.3 * this.orbitBlend;

    this.shakeTime += dt * 42;
    const shakeAmt = trauma * trauma;
    const shakeX = Math.sin(this.shakeTime * 1.1) * 0.9 * shakeAmt;
    const shakeY = Math.cos(this.shakeTime * 1.43) * 0.55 * shakeAmt;
    const shakeZ = Math.sin(this.shakeTime * 0.87) * 0.65 * shakeAmt;
    const shakeRoll = Math.sin(this.shakeTime * 1.29) * 0.024 * shakeAmt;

    this.camera.position.set(
      this.baseCamPos.x + this.parallaxX * 1.15 + orbitX + shakeX,
      this.baseCamPos.y + orbitY + shakeY - zoomPunch * 1.35,
      this.baseCamPos.z + this.parallaxZ * 0.72 + orbitZ + shakeZ - zoomPunch * 0.65
    );
    this.camera.lookAt(
      this.lookTarget.x + this.parallaxX * 0.45 + orbitX * 0.16,
      this.lookTarget.y,
      this.lookTarget.z + this.parallaxZ * 0.35 + orbitZ * 0.12
    );
    this.camera.rotation.z += shakeRoll;
  }

  setAberration(amount: number): void {
    this.postFxPass.uniforms.uAberration.value = amount;
  }

  applyQuality(dprCap: number, bloomScale: number): void {
    this.bloomScale = bloomScale;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.bloomPass.setSize(
      Math.max(1, Math.floor(this.width * bloomScale)),
      Math.max(1, Math.floor(this.height * bloomScale))
    );
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(
      Math.max(1, Math.floor(w * this.bloomScale)),
      Math.max(1, Math.floor(h * this.bloomScale))
    );
  }

  render(): void {
    this.composer.render();
  }

  dispose(): void {
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.envRT.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
