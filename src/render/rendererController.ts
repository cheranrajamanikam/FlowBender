import { GameEngine, QUALITY_PRESETS } from '../engine/gameEngine';
import { QualityTier, Vec2 } from '../engine/types';
import { ArenaRenderer } from './arenaRenderer';
import { DestructionShardSystem } from './destructionShards';
import { DiegeticCoreRing } from './diegeticCoreRing';
import { DynamicLightPool } from './dynamicLights';
import { EffectsRenderer, ScreenPopup } from './effectsRenderer';
import { EntityRenderer } from './entityRenderer';
import { FluidParticleSystem } from './fluidParticles';
import { SceneManager } from './sceneManager';

export class RendererController {
  readonly sceneManager: SceneManager;
  private readonly arena: ArenaRenderer;
  private readonly particles: FluidParticleSystem;
  private readonly shards: DestructionShardSystem;
  private readonly coreRing: DiegeticCoreRing;
  private readonly lightPool: DynamicLightPool;
  private readonly entities: EntityRenderer;
  private readonly effects: EffectsRenderer;
  private width: number;
  private height: number;
  private appliedQuality: QualityTier | null = null;

  constructor(container: HTMLElement) {
    this.width = Math.max(1, container.clientWidth);
    this.height = Math.max(1, container.clientHeight);
    this.sceneManager = new SceneManager(container);
    this.arena = new ArenaRenderer(this.sceneManager.scene);
    this.particles = new FluidParticleSystem(this.sceneManager.scene);
    this.shards = new DestructionShardSystem(this.sceneManager.scene);
    this.coreRing = new DiegeticCoreRing(this.sceneManager.scene);
    this.lightPool = new DynamicLightPool(this.sceneManager.scene);
    this.entities = new EntityRenderer(this.sceneManager.scene);
    this.effects = new EffectsRenderer(this.sceneManager.scene);
  }

  projectPointer(clientX: number, clientY: number, rect: DOMRect, out: Vec2): Vec2 {
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.sceneManager.setParallaxTarget(ndcX, -ndcY);
    return this.arena.projectPointerToArena(ndcX, ndcY, this.sceneManager.camera, out);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.sceneManager.resize(this.width, this.height);
  }

  render(dt: number, engine: GameEngine): ScreenPopup[] {
    const settings = engine.save.settings;
    const preset = QUALITY_PRESETS[settings.quality];
    if (this.appliedQuality !== settings.quality) {
      this.appliedQuality = settings.quality;
      this.sceneManager.applyQuality(preset.dprCap, preset.bloomScale);
      this.particles.setEmberCount(preset.emberCount);
      this.lightPool.setMaxActiveLights(preset.maxDynamicLights);
    }

    const trauma = settings.reducedMotion ? 0 : engine.trauma;
    const zoomPunch = settings.reducedMotion ? 0 : engine.zoomPunch;
    const aberration =
      settings.reducedMotion || !preset.chromaticEnabled ? 0 : engine.chromaticPulse * 0.014;

    this.sceneManager.applyBiomePalette(engine.biomePalette, dt);
    this.sceneManager.updateCamera(
      dt,
      trauma,
      zoomPunch,
      engine.phase === 'title',
      settings.reducedMotion
    );
    this.sceneManager.setAberration(aberration);
    this.arena.update(dt, engine);
    this.particles.update(dt, engine);
    this.shards.update(dt, engine);
    this.coreRing.update(dt, engine);
    this.lightPool.update(dt, engine);
    this.entities.update(dt, engine);
    this.effects.update(engine);
    this.sceneManager.render();
    return this.effects.projectPopupsToScreen(
      engine,
      this.sceneManager.camera,
      this.width,
      this.height
    );
  }

  dispose(): void {
    this.arena.dispose();
    this.particles.dispose();
    this.shards.dispose();
    this.coreRing.dispose();
    this.lightPool.dispose();
    this.sceneManager.dispose();
  }
}
