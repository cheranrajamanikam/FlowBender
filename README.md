# FlowBender

A tactile 3D browser arcade game where you have **zero weapons** and bend incoming missiles back at enemies by painting glowing fluid force currents in real time.

**[Play Live on GitHub Pages →](https://cheranrajamanikam.github.io/FlowBender/)**

## Controls

| Action | Mouse / Touch | Keyboard |
| --- | --- | --- |
| **Paint Jetstream** | Drag / slash across the arena | — |
| **Spawn Neon Vortex** | Swirl in a circle (auto-detected curl), Right-Click, or 2-finger tap | `Space` |
| **Radial Pulse Deflect** | Double-tap | `Shift` |
| **Pause / Resume** | HUD button | `P` / `Esc` |
| **Restart Sector** | HUD button | `R` |
| **Mute Procedural Audio** | HUD button | `M` |

## Physics & Combo Escalation

Every stroke paints directional velocity into a **`72 × 42` bilinearly interpolated 2D vector field** packed each frame into a live GPU `DataTexture`, driving the reactive hexagonal floor, tapered chevron ribbons, **up to 4,500 velocity-stretched embers**, 3D destruction shards, and enemy projectiles with smooth exponential decay.

| Deflection Tier | Visual | Speed | Score | Effect |
| --- | --- | --- | --- | --- |
| `0 bends` | Molten Coral `#FF4D2E` | `1.0×` | `1×` | Hostile projectile |
| `1 bend` | Electric Turquoise `#00F5D4` | `1.8×` | `2×` | Deflected — damages enemies |
| `2 bends` | Ultraviolet `#A855F7` | `2.5×` | `4×` | Breaks boss shield plates, pierces 1 |
| `3+ bends` | **White-Hot** `#FFFDF5` / `#FFE066` | `3.2×` | `8×–16×` | Pierces shields & lines, 40ms hit-stop, twin shockwaves, chromatic pulse & harmonic chord |

## V2 Showcase Graphics, Shaders & Boss Choreography

- **Procedural PMREM Studio Reflections:** Code-generated cyan/coral/violet/ivory softbox environment map applied to `scene.environment` for crisp specular highlights on obsidian bevels, crystal cores, missiles, and boss armor.
- **Custom GLSL Reactive Obsidian Floor:** Anti-aliased hexagonal micro-grid driven by the live `72×42` RGBA `DataTexture`, illuminating active currents, emitting concentric vortex ripples, and flashing warm coral under impact zones.
- **Tapered Jetstream Ribbons & Vortex Accretion Discs:** Custom GLSL directional chevron ribbons and multi-ring swirling accretion discs with counter-rotating arcs and event-horizon halos.
- **Instanced Sparks & Vector-Advected Shards:** Velocity-stretched instanced GPU spark embers + spinning metallic 3D destruction shards that physically catch your painted jetstreams and swirl inside vortices before dissolving.
- **Dynamic PointLight Pool & Selective Post-FX:** Recycled pool of 6 dynamic `THREE.PointLight`s tracking White-Hot Piercing Beams and explosions, plus a custom vignette + 120ms radial chromatic-aberration `ShaderPass` after `UnrealBloomPass`.
- **Kinetic Animation & Diegetic HUD:** 450ms enemy warp-in beams, turret recoil, 0.9s Railgun charge ring & telegraph laser, missile roll banking, breakable boss armor plates with 350ms slow-motion phase transitions (`0.25× → 1.0×`), and a world-space 3D Player Core ring showing Pulse cooldown and Combo decay.

## Adaptive Procedural Web Audio (112 BPM)

- **Master Signal Chain:** `DynamicsCompressorNode` + procedural cross-fed stereo delay space (zero external files) preventing clipping during massive multi-missile chains.
- **Spatial Stereo Foley:** `StereoPannerNode` tied to arena X-position for brush whooshes, vortex hums, railgun charge whines, shield blocks, metallic armor shatters, and UI micro-tones.
- **Dynamic Synth Music Layer:** 112 BPM C-Dorian step sequencer evolving smoothly from warm sub-pad (`calm`) → syncopated bass pulse (`combat`) → shimmering arpeggio & noise ticks (`intense` at `4×+` combo or Boss fights), with separate `SFX` and `Music` toggles.

## 3 Biomes, 12 Sectors, Quality Tiers & Accessibility

- **Obsidian Reef (S01–S04):** *Prism Warden* — rotating shield plates requiring `2+` curve shots or White-Hot beams.
- **Ultraviolet Forge (S05–S08):** *Vortex Weaver* — spawns opposing counter-currents and plasma ring volleys.
- **Solar Zenith (S09–S12):** *Solaris Core* — 3-phase orbital fortress combining railgun telegraphs, armor petals, and missile swarms.
- **Endless Flow Mode:** Escalating waves cycling all 3 biomes with mini-bosses every 5 waves and a `localStorage` leaderboard.
- **Difficulty Modes:** `Chill Flow` (5 shields, gentle pace, strong magnet assist), `Arcade`, and `Overdrive` (`2×` score).
- **Graphics & Accessibility Settings (persisted):** `Ultra` (4,500 embers, DPR 2×), `Balanced` (2,800, DPR 1.5×), `Eco` (1,200, DPR 1×), plus `Reduced Motion` (disables shake, zoom-punch, orbit & aberration) and `High-Contrast Shots`.

## Tech Stack

- Vite + React 19 + TypeScript + Tailwind CSS v4
- Three.js (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, custom `ShaderPass`, `PMREMGenerator`, `InstancedMesh`, custom GLSL shaders)
- 100% procedural zero-asset audio & visuals + Vitest unit test suite + GitHub Pages CI/CD

## Run Locally

```bash
npm install
npm run dev
```

Build and test:

```bash
npm test -- --run
npm run build
```
