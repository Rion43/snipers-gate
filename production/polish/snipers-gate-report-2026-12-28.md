# Performance Report — Sniper's Gate (`team-polish` Audit, 2026-12-28)

> **Scope & Method**: Static code and build-configuration performance audit of `vite.config.ts`, `src/game/GameScene.tsx`, `src/game/SceneGraphics.tsx`, and `src/game/ParticleSystem.tsx`, plus reported single-chunk JS bundle size (`4.77 MB`).
> **Live Profile Status**: **NOT YET CAPTURED** — runtime CPU/GPU/VRAM timings below are marked `UNMEASURED (needs live profile)` until a Chrome DevTools / WebGL frame trace is captured on target desktop and mid-range mobile hardware.

---

## Target Frame Time & Memory Budgets (Mobile 60 FPS Baseline)

### Frame Time Budget: `16.67 ms` (60 FPS target; `14.0 ms` safe headroom on mobile TBDR GPUs)

| Category | Target Budget | Measured Actual | Status | Primary Risk Observed in Audit |
|----------|---------------|-----------------|--------|--------------------------------|
| Gameplay Logic & React Reconciliation | 3.0 ms | *Unmeasured* | **CONCERN** | `RemoteRunners` re-renders via `useGameStore(s => s.runners)` at 60 Hz; `ParticleSystem` updates 600 matrices every frame even when idle. |
| Rendering (Scene + Post-Processing + Shadows) | 8.0 ms | *Unmeasured* | **CONCERN** | `EffectComposer` runs on ALL tiers including `low`; `shadows="soft"` + DPR up to `1.25` + Mipmap `Bloom` on mobile; redundant `gl={{ antialias: true }}`. |
| Physics (`@react-three/rapier`) | 2.5 ms | *Unmeasured* | **NOT ASSESSED** | `GameScene.tsx` couples `timeStep` prop to React state (`timeScale`), triggering full scene reconciliation on slow-mo transitions. |
| AI | 2.0 ms | *Unmeasured* | **NOT ASSESSED** | Out of file scope (`RunnerAI.tsx`, `SniperAI.tsx` not inspected). |
| Audio | 0.5 ms | *Unmeasured* | **NOT ASSESSED** | Out of file scope (`soundEngine.ts` not inspected). |

### Memory & Bundle Budget

| Category | Target Budget | Measured / Observed | Status | Notes |
|----------|---------------|---------------------|--------|-------|
| Initial JS Bundle (gzipped / raw) | <= 1.5 MB raw / <= 450 KB gz | **4.77 MB single JS chunk** | **OVER** | Zero `manualChunks` in `vite.config.ts`; all 5 maps + 2 party modes statically imported in `GameScene.tsx`. |
| GPU Swapchain & Post-Processing FBOs | <= 32 MB (mobile) | *Unmeasured* | **CONCERN** | `gl={{ antialias: true }}` allocates unused MSAA swapchain while `EffectComposer` allocates extra offscreen FBOs even on `low`. |
| Procedural / Daytime Textures | Disposed on map/mode exit | Partial disposal | **CONCERN** | `disposeDaytimeTextures()` only fires when `selectedMap === 'classic'`, leaking VRAM when switching to `sumo`/`colorDrop` or unmounting. |

---

## Prioritized Optimization List

### 1. [P0 — Load Time / TTI] Split 4.77 MB Monolithic Bundle & Lazy-Load Maps/Modes
- **Files**:
  - `vite.config.ts` (L4–13)
  - `src/game/GameScene.tsx` (L7–11, L23–24, L161–191)
- **Finding**:
  - `vite.config.ts` has no `build.rollupOptions.output.manualChunks`, forcing `three`, R3F/Drei/Postprocessing, Rapier WASM glue, React, and all game scenes into a single **4.77 MB** JS file. On mid-range mobile CPUs, parsing/compiling 4.77 MB of JS blocks Time-to-Interactive (TTI) by ~1.5–3.0 s and busts the entire browser cache on any gameplay code change.
  - `GameScene.tsx` statically imports all 5 Sniper maps (`MapScene`, `ToyRoomMap`, `KitchenMap`, `PoolPartyMap`, `CandyLandMap`) and both party modes (`SumoScene`, `ColorDropScene`) despite already wrapping them in `<React.Suspense fallback={null}>`.
- **Recommendation**:
  1. Add `build.rollupOptions.output.manualChunks` in `vite.config.ts`:
     ```ts
     build: {
       rollupOptions: {
         output: {
           manualChunks: {
             'vendor-react': ['react', 'react-dom', 'zustand'],
             'vendor-three': ['three'],
             'vendor-r3f': [
               '@react-three/fiber',
               '@react-three/drei',
               '@react-three/postprocessing',
               'postprocessing',
               'n8ao',
             ],
             'vendor-rapier': ['@react-three/rapier', '@dimforge/rapier3d-compat'],
           },
         },
       },
     }
     ```
  2. Convert the 5 map components and 2 party-mode scenes in `GameScene.tsx` to `React.lazy(() => import(...))` so only the active map/mode is downloaded and parsed.
- **Expected Gain**: Shrinks initial app chunk from 4.77 MB to ~300–600 KB + parallel cached vendor chunks; **~40–60% faster repeat loads** and **~25–40% faster initial mobile TTI**.
- **Owner**: `devops-engineer` (`vite.config.ts`), `engine-programmer` (`GameScene.tsx`).

---

### 2. [P0 — Mobile GPU Fill-Rate & VRAM] Eliminate Redundant Post-Processing, Double MSAA/ToneMapping, and Heavy Mobile Shadows
- **Files**:
  - `src/game/SceneGraphics.tsx` (L40–80)
  - `src/game/GameScene.tsx` (L117, L123–133, L156–159)
- **Finding**:
  - **`low` quality still runs `EffectComposer`** (`SceneGraphics.tsx` L40–47) solely for `ToneMapping` + `Vignette`. This forces a full-screen offscreen FBO render + fullscreen blit every frame on low-end phones.
  - **Redundant MSAA + double tone-mapping config**: `GameScene.tsx` L128–131 enables `gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}` while `SceneGraphics.tsx` always mounts `<EffectComposer multisampling={0}>` with `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />`. When `EffectComposer` is active, default backbuffer MSAA (`antialias: true`) wastes swapchain VRAM/bandwidth without antialiasing the 3D scene.
  - **Mobile shadow & bloom pressure**: `GameScene.tsx` L124 enables `shadows="soft"` (`PCFSoftShadowMap`, 9 taps/pixel) for all `quality !== 'low'` tiers, while `IS_MOBILE` starts at `dpr = 1.1` (scaling up to `1.25`) and `SceneGraphics.tsx` L65 runs full default-level `mipmapBlur` Bloom on mobile medium. `PerformanceMonitor` only scales DPR and never sheds Bloom or soft shadows under sustained frame drops.
- **Recommendation**:
  1. On `quality === 'low'`, return `null` from `SceneGraphics` (bypass `EffectComposer` completely); rely on WebGL native `THREE.ACESFilmicToneMapping` and optionally render the subtle vignette via a cheap CSS `radial-gradient` overlay.
  2. Set `antialias: false` on `<Canvas gl={...}>` whenever `EffectComposer` is active (or toggle based on whether `EffectComposer` is mounted).
  3. On mobile `medium` (`useLightMobilePP`), cap Bloom mip levels (`levels={3}` or `4`) and use `shadows={quality === 'high' ? 'soft' : quality === 'medium' && !IS_MOBILE ? 'soft' : quality === 'medium' ? 'basic' : false}` (or disable shadows on mobile medium).
  4. Consolidate the duplicated `IS_MOBILE` check into a single shared module and allow `PerformanceMonitor` `onDecline` to step down post-processing if DPR hits its floor (`0.8`).
- **Expected Gain**: **~2.5–4.5 ms/frame GPU savings** on mobile `low` (and **~2–4 ms/frame** on mobile `medium`), plus **~15–35 MB VRAM saved** by eliminating unused swapchain MSAA and `low`-tier FBOs.
- **Owner**: `technical-artist` (`SceneGraphics.tsx`, shadow/bloom tuning), `engine-programmer` (`GameScene.tsx` `gl` config & `PerformanceMonitor` tier shedding).

---

### 3. [P1 — CPU/GPU Hot Path] Stop Updating & Uploading All 600 Idle Particles Every Frame; Lighten Particle Geometry & Material
- **File**: `src/game/ParticleSystem.tsx` (L296, L319–367, L393–410)
- **Finding**:
  - `useFrame` iterates all `MAX_PARTICLES = 600` slots every frame. Even for **inactive** particles (`!p.active`, L323–329), it recomputes `dummy.updateMatrix()` and calls `mesh.setMatrixAt(i, dummy.matrix)`.
  - Lines 365–366 unconditionally set `mesh.instanceMatrix.needsUpdate = true` and `mesh.instanceColor.needsUpdate = true` every frame, uploading ~45.6 KB/frame (~2.7 MB/s) to the GPU even when 0 particles are active.
  - Because `mesh.count` stays fixed at `600` with `frustumCulled={false}` and `<dodecahedronGeometry args={[1, 0]} />` (36 triangles/instance), the GPU submits **21,600 triangles every frame** through a full PBR `<meshStandardMaterial>` even when the scene is idle.
  - Line 296 allocates a new array via `Object.values(store.runners)` every 0.16 s.
  - Lines 399–410 render 22 large (`6.5–13 m`) transparent `<meshStandardMaterial>` mist billboards in Classic mode, creating heavy transparent overdraw on mobile TBDR GPUs.
- **Recommendation**:
  1. Compact active particles into `0..activeCount - 1` (swap-with-last on expiration) and set `mesh.count = activeCount`. Skip matrix/color uploads completely when `activeCount === 0` and no particle expired this frame.
  2. Replace `<dodecahedronGeometry args={[1, 0]} />` (36 tris) with `<octahedronGeometry args={[1, 0]} />` (8 tris — **4.5x fewer triangles**) and `<meshStandardMaterial>` with `<meshLambertMaterial>` for particles and mist wisps (keeps lighting response without PBR Cook-Torrance overhead).
  3. Reduce `MIST_COUNT` on mobile (e.g., `10` instead of `22`) and replace `Object.values(store.runners)` with a `for (const key in store.runners)` loop.
- **Expected Gain**: **~0.8–1.8 ms/frame CPU** and **~1.0–2.5 ms/frame GPU** saved; eliminates 21,600 idle triangles/frame and ~2.7 MB/s unnecessary GPU buffer uploads.
- **Owner**: `engine-programmer` (active-count compaction & dirty-flag uploads), `technical-artist` (geometry/material/mist count).

---

### 4. [P1 — VRAM Leak & Lifecycle] Fix `disposeDaytimeTextures()` Lifecycle & Hoist Shared Scene Components
- **File**: `src/game/GameScene.tsx` (L109–113, L161–206)
- **Finding**:
  - `disposeDaytimeTextures()` is only called in `useEffect` when `selectedMap === 'classic'` (L109–113). Switching `partyMode` from `'sniper'` (on a daytime map) to `'sumo'` or `'colorDrop'`, or unmounting `GameScene`, never disposes cached daytime textures — leaving them resident in GPU VRAM.
  - `<ParticleSystem />`, `<MenuOrbitCamera />`, and `<IntroCameraDirector />` are duplicated inside all 3 branches of the `partyMode` ternary (L161–206). Every mode switch unmounts and remounts `ParticleSystem`, destroying and recreating its `InstancedMesh` buffers and `128x128` `CanvasTexture` while leaving stale particles in the module-level `pool` array.
- **Recommendation**:
  1. Update the `useEffect` dependency to `[partyMode, selectedMap]` and call `disposeDaytimeTextures()` whenever `partyMode !== 'sniper' || selectedMap === 'classic'`, plus in the unmount cleanup of `GameScene`.
  2. Hoist `<MenuOrbitCamera />`, `<IntroCameraDirector />`, and `<ParticleSystem />` once outside the `partyMode` ternary (and clear active particles in `pool` on mode/phase reset).
- **Expected Gain**: Prevents unbounded/retained daytime texture VRAM across party mode switches and eliminates mode-switch GPU buffer recreation hitches.
- **Owner**: `engine-programmer`.

---

### 5. [P2 — React Reconciliation / GC] Eliminate 60 Hz React Re-renders in `RemoteRunners` and `GameScene`
- **File**: `src/game/GameScene.tsx` (L82–98, L114, L177)
- **Finding**:
  - `RemoteRunners` subscribes to the full `runners` dictionary (`useGameStore((s) => s.runners)`), which mutates every frame in `MatchLoop` (`store.tickMatch(dt)`). This triggers `Object.values(runners).filter(...)`, React reconciliation, and new `[0, r.rotationY, 0]` array allocations 60 times/sec in multiplayer.
  - `GameScene` subscribes to `timeScale` (L114) to pass `timeStep` to `<Physics>` (L177), re-rendering the entire `<Canvas>` tree whenever slow-mo activates or ramps.
- **Recommendation**:
  1. In `RemoteRunners`, subscribe only to remote runner IDs (shallow-equal string array) and drive each remote `<group>`'s `position` and `rotation.y` imperatively inside `useFrame` via `useGameStore.getState().runners[id]`.
  2. Isolate `<Physics>` (or its `timeStep` wrapper) into a small child component so `timeScale` changes do not re-render `Canvas`, `SceneGraphics`, or `PerformanceMonitor`.
- **Expected Gain**: **~0.5–1.5 ms/frame CPU** saved and zero 60 Hz React/GC churn in multiplayer matches.
- **Owner**: `gameplay-programmer` / `engine-programmer`.

---

## Regressions Since Last Report
- Baseline report — no prior profile on record.

---

## BLOCKED / CONCERNS

1. **CONCERN — No Live Runtime Profile Captured**: All frame-time and VRAM estimates above are derived from static code analysis. Before tuning exact budgets or verifying mobile 60 FPS compliance, capture a 30-second Chrome DevTools Performance + WebGL draw-call trace (desktop + mid-range mobile) across Classic, a daytime map (e.g., ToyRoom/Pool), Sumo, and ColorDrop.
2. **CONCERN — Uninspected Scene & Asset Files**: This audit was scoped to 4 files. The 5 map components (`MapScene`, `ToyRoomMap`, `KitchenMap`, `PoolPartyMap`, `CandyLandMap`), `daytimeTextures.ts`, `ChaosEntities.tsx`, `SumoScene`, `ColorDropScene`, and AI controllers were not inspected; draw-call counts, per-map shadow casters, and geometry/texture disposal inside those maps remain **NOT ASSESSED** and should be profiled in the next pass.
