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

Every stroke paints directional velocity into a **`72 × 42` bilinearly interpolated 2D vector field** projected onto the 3D `Y = 0` obsidian arena, driving **3,600+ live embers**, glowing current ribbons, and enemy projectiles with smooth exponential decay.

| Deflection Tier | Visual | Speed | Score | Effect |
| --- | --- | --- | --- | --- |
| `0 bends` | Molten Coral `#FF4D2E` | `1.0×` | `1×` | Hostile projectile |
| `1 bend` | Electric Turquoise `#00F5D4` | `1.8×` | `2×` | Deflected — damages enemies |
| `2 bends` | Ultraviolet `#A855F7` | `2.5×` | `4×` | Breaks boss shield plates, pierces 1 |
| `3+ bends` | **White-Hot** `#FFFDF5` / `#FFE066` | `3.2×` | `8×–16×` | Pierces shields & lines, 38ms hit-stop, harmonic chord |

## 3 Biomes, 12 Sectors & 3 Multi-Phase Bosses

- **Obsidian Reef (S01–S04):** *Prism Warden* — rotating shield plates requiring `2+` curve shots or White-Hot beams.
- **Ultraviolet Forge (S05–S08):** *Vortex Weaver* — spawns opposing counter-currents and plasma ring volleys.
- **Solar Zenith (S09–S12):** *Solaris Core* — 3-phase orbital fortress combining railgun telegraphs, armor petals, and missile swarms.
- **Endless Flow Mode:** Escalating waves cycling all 3 biomes with mini-bosses every 5 waves and a `localStorage` leaderboard.

Includes **Chill Flow** (5 shields, gentle pace, strong magnet assist), **Arcade**, and **Overdrive** (2× score) modes.

## Tech Stack

- Vite + React 19 + TypeScript + Tailwind CSS v4
- Three.js (`EffectComposer`, `RenderPass`, `UnrealBloomPass`, custom additive ember shaders)
- Zero external assets: 100% procedural 3D geometry, `CanvasTexture` grid, and Web Audio API harmonic synth
- Vitest unit test suite & GitHub Pages CI/CD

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
