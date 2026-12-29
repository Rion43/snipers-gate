# Performance Audit — SNIPER'S GATE
**Date:** 2026-12-28
**Target:** Mobile 60 FPS (`16.67 ms` frame budget) & smooth desktop browser gameplay
**Method:** Static rendering-pipeline, React reconciliation, GPU memory, and asset-loading audit (no live runtime trace captured yet — verify exact CPU/GPU ms deltas via Chrome DevTools / `r3f-perf` before and after fixes).

---

## Executive Summary

The codebase already has several solid foundations (`PerformanceMonitor` adaptive DPR, instanced particles with idle skip in `ParticleSystem.tsx`, instanced crumbling tiles in `CrumblingSumoArena.tsx`, and memoized static environments in `SumoScene` and `CrownScene`). However, **four systemic bottlenecks** will reliably drop mobile devices below 60 FPS, cause micro-stutters during matches, and risk WebGL OOM crashes across map switches:

1. **60 Hz React Re-Renders** across all three party modes (`ColorDrop`, `Sumo`, `Crown`) and the final 30 s of 4 Sniper maps (`ToyRoom`, `Kitchen`, `PoolParty`, `CandyLand`).
2. **Un-disposed GPU Materials & Singleton Textures** in `NormalizedModel`, `PartyHumanAvatar`, `RunnerAvatar`, and `textures.ts`.
3. **Excessive Draw Calls, Shadow Casters & Dynamic Lights** (`13` active `pointLight`s in `MapScene`, ~55 shadow-casting `NormalizedModel`s in `PoolPartyMap`/`CandyLandMap`, and uncapped `2048px` mobile shadow maps in 7 of 8 arenas).
4. **Per-Frame Allocations & Heavy Mobile Shaders** (`1024×512` `CanvasTexture` rebuilt 10×/sec in `ColorDrop`, `MeshPhysicalMaterial` clearcoat/sheen on every character & floor, and redundant `map.needsUpdate = true` texture re-uploads per `NormalizedModel` clone).

---

## Top 5 Bottlenecks (Prioritized)

### 1. 60 Hz React Reconciliation in Party Modes & Sniper Gate Closing [CRITICAL]
- **Where:**
  - `src/modes/colorDrop/ColorDropScene.tsx` (L242–246, L687–696, L783–833)
  - `src/modes/sumo/SumoScene.tsx` (L204–205, L976–988)
  - `src/modes/crown/CrownScene.tsx` (L623–624, L1399–1410)
  - `src/game/ToyRoomMap.tsx` (L324), `src/game/KitchenMap.tsx` (L201), `src/game/PoolPartyMap.tsx` (L203), `src/game/CandyLandMap.tsx` (L157)
- **Impact:**
  - `ColorDropScene` calls `useColorDropStore.setState({ tiles, players, waveTimeLeft, ... })` every frame **and** does not memoize its static studio environment, re-reconciling 36 tile `<mesh>`es, 6 `NormalizedModel` props, `<Environment>`, and all avatars 60×/sec. Additionally, `JumbotronScreen` (L122–179) allocates and uploads a brand-new `1024×512` `CanvasTexture` **10×/sec** (`tenth = Math.floor(timeLeft * 10)`).
  - `SumoScene` and `CrownScene` call `setState({ fighters: nextFighters, ... })` every frame, re-rendering every `PartyHumanAvatar` (and `GoldenCrownMesh`) at 60 Hz just to update `[x, y, z, yaw]`.
  - During the final 30 s of Sniper mode, `gameStore.tickMatch` updates `gateOpenRatio` every frame. Unlike `MapScene.tsx` (which isolates `gateOpenRatio` inside `<SafeGateStructure />`), the 4 newer maps subscribe to `gateOpenRatio` at the **root** of the map component, re-rendering the entire arena tree at 60 Hz.
- **Recommendations:**
  - **Sniper Maps (Quick Win):** Extract the gate doors + floor pad into a memoized `<SafeGateDoors />` subcomponent in `ToyRoomMap`, `KitchenMap`, `PoolPartyMap`, and `CandyLandMap` (matching `MapScene.tsx`).
  - **ColorDrop:** Reuse a single persistent `Canvas` + `CanvasTexture` in `JumbotronScreen` (redraw + `tex.needsUpdate = true` only when target or `Math.ceil(timeLeft)` changes, or throttle to 2–4 Hz); wrap static studio meshes in `React.memo`; move tile transforms/opacity into refs or `InstancedMesh` driven by `useFrame`.
  - **Sumo / Crown / ColorDrop Avatars:** Store high-frequency kinematic state (`x, y, z, yaw, vx, vz`) in a mutable ref/module array read inside `PartyHumanAvatar`'s `useFrame`, reserving Zustand `setState` for discrete HUD/gameplay events (scores, knockouts, phase/cooldown ticks at ≤ 10 Hz).
- **Owner:** `engine-programmer` / `gameplay-programmer`

---

### 2. Un-Disposed Cloned Materials & Persistent Procedural Textures [HIGH]
- **Where:**
  - `src/game/ModelAsset.tsx` (L228–315, L175–193)
  - `src/modes/PartyHumanAvatar.tsx` (L157–244) & `src/game/RunnerAvatar.tsx` (L51–134)
  - `src/game/textures.ts` (L28, L152–532) & `src/game/daytimeTextures.ts` (L108–530)
- **Impact:**
  - `NormalizedModel` calls `origMat.clone()` for every mesh in every GLB/GLTF and **never calls `.dispose()`** on unmount. Switching maps or replaying matches leaks dozens of materials per map (~40–55 `NormalizedModel`s in Kitchen/Pool/Candy).
  - `applyRetroMaterialFilter` (L175–193) mutates the **shared** GLTF `std.map` and sets `std.map.needsUpdate = true` on every clone, causing redundant GPU texture re-uploads whenever multiple instances of the same GLB mount.
  - `PartyHumanAvatar` and `RunnerAvatar` allocate `MeshPhysicalMaterial`s in `useMemo` and never dispose them on unmount.
  - `getProceduralTextures()` creates 22 textures (including two `1024×1024` maps + 3 Sobel normal maps, ~28 MB VRAM with mipmaps) with **no disposal hook**, keeping Classic textures in VRAM permanently even in other modes/maps.
  - `getDaytimeTextures()` synchronously builds **both** ToyRoom (14 textures) and Kitchen (13 textures) with 5 CPU Sobel passes on first entry, causing a main-thread hitch and ~2× unnecessary VRAM.
- **Recommendations:**
  - Add a `useEffect(() => () => clonedMats.forEach(m => m.dispose()), [clonedMats])` cleanup in `NormalizedModel`, `PartyHumanAvatar`, and `RunnerAvatar`.
  - Guard `applyRetroMaterialFilter` with a `texture.userData.retroFiltered` flag so `anisotropy` (cap to `4` on mobile) and `needsUpdate = true` run **once** per shared texture.
  - Add `disposeProceduralTextures()` in `textures.ts` (mirroring `disposeDaytimeTextures()` in `GameScene.tsx`) and split `daytimeTextures.ts` into lazy `getToyRoomTextures()` and `getKitchenTextures()`.
- **Owner:** `engine-programmer`

---

### 3. Excessive Draw Calls, Dynamic Lights & Uncapped Mobile Shadow Maps [HIGH]
- **Where:**
  - `src/game/MapScene.tsx` (L443–449, L610–627, L825–832, L918, L1074–1075)
  - `src/game/ModelAsset.tsx` (L223) + `PoolPartyMap.tsx` (L276–359) + `CandyLandMap.tsx` (L218–261)
  - `ToyRoomMap.tsx` (L326), `KitchenMap.tsx` (L203), `PoolPartyMap.tsx` (L204), `CandyLandMap.tsx` (L158), `SumoScene.tsx` (L999), `ColorDropScene.tsx` (L707), `CrownScene.tsx` (L1419)
- **Impact:**
  - **13 active `pointLight`s in Classic `MapScene`** (8 searchlights + 2 overhead + 1 backlight + 2 gate lights) plus 3 directional lights. Every PBR fragment evaluates all 13 point lights — severe mobile GPU fragment bottleneck.
  - **~120–180+ draw calls** in `PoolPartyMap` and `CandyLandMap` from 50+ individual `NormalizedModel` instances (plus 28 individual string-light `<mesh>` spheres in `PoolPartyMap` L308–326). Because `NormalizedModel` defaults to `castShadow = true`, decorative background villas, palm trees, rollercoaster loops, buoys, and wall props all double-render into the shadow pass.
  - **Uncapped Mobile Shadow Maps:** 7 of 8 arenas ignore `IS_MOBILE` and allocate `2048×2048` (`high`) / `1024×1024` (`medium`) shadow maps on phones (only `MapScene` caps mobile to `1024`/`512`).
- **Recommendations:**
  - In `MapScene.tsx`, cut `GuardSearchlight` `pointLight`s on mobile (keep volumetric beam + emissive bulb + 2–3 key yard lights; max 3–4 dynamic pointLights total on mobile).
  - Set `castShadow={false}` (and `receiveShadow={false}` where off-playfield) on background/scenic `NormalizedModel`s (villas, buildings, rollercoaster loops, buoys, banners, palms, speakers).
  - Instance repeated props (Pool string lights, palms/plants, Candy canes/lollipops/benches, ColorDrop 36 grid tiles).
  - Centralize a shared `getShadowMapSize(quality, IS_MOBILE)` helper: Mobile `512` (medium) / `1024` (high); Desktop `1024` (medium) / `2048` (high).
- **Owner:** `technical-artist` (shadows/lighting/instancing) & `engine-programmer` (shared helper)

---

### 4. Per-Frame Allocations & Heavy Mobile Shaders / Post-Processing [MEDIUM-HIGH]
- **Where:**
  - `src/modes/PartyHumanAvatar.tsx` (L193–203, L331–367) & `src/game/RunnerAvatar.tsx` (L78–92)
  - `src/game/GameScene.tsx` (L128–136) & `src/game/SceneGraphics.tsx` (L37–66)
  - `src/game/MapScene.tsx` (L951), `ToyRoomMap.tsx` (L366), `KitchenMap.tsx` (L241), `PoolPartyMap.tsx` (L207–211, L251)
- **Impact:**
  - `PartyHumanAvatar.useFrame` allocates a new `THREE.Quaternion` every frame per avatar (`quaternion.clone().invert()` at L367), calls `updateMatrixWorld(true)` per avatar, and mutates `mat.color`/`mat.emissive` on every material every frame even when no ability/flash state changed.
  - `MeshPhysicalMaterial` with `clearcoat` + `sheen` is used on every avatar mesh and full-screen floors (`MapScene`, `ToyRoomMap`, `KitchenMap`), roughly doubling fragment shader cost on mobile tile-based GPUs compared to `MeshStandardMaterial`.
  - On mobile `medium` quality, `<Canvas gl={{ antialias: true }}>` allocates an MSAA backbuffer while `EffectComposer` renders offscreen with `Bloom` (multiple mipmap passes). Disabling `antialias` when `EffectComposer` is active (or skipping `EffectComposer` on mobile `medium`) saves significant fill-rate and memory bandwidth.
  - Inline `new THREE.Vector2(...)` in JSX props (`MapScene` L243/L1143/L1157, `ToyRoomMap` L369/L423/L433, `KitchenMap` L245/L291/L344/L354) allocates new objects on every re-render.
  - `PoolPartyMap.tsx` L208 (`Math.floor(clock.elapsedTime * 10) % 90 === 0`) triggers `playSfx('splash')` ~6 consecutive frames in a row every 9 seconds.
- **Recommendations:**
  - Use a module-level scratch `_invQ = new THREE.Quaternion()` in `PartyHumanAvatar` and dirty-check ability/hit state before updating `bodyMats`.
  - Downgrade `MeshPhysicalMaterial` to `MeshStandardMaterial` when `IS_MOBILE || quality !== 'high'` on avatars and arena floors.
  - Hoist constant `THREE.Vector2` normalScale instances to module scope; fix `PoolPartyMap` splash timer to use a ref accumulator.
  - Consider defaulting mobile `medium` quality to skip `EffectComposer` (or lower `dpr` ceiling to `1.0` on mobile) — escalate visual/FPS trade-off to `technical-director`.
- **Owner:** `engine-programmer` & `technical-artist`

---

### 5. Un-Preloaded Map GLBs Causing Pop-In & First-Frame Stutters [MEDIUM]
- **Where:** `src/game/ModelAsset.tsx` (L157–172), `src/game/GameScene.tsx` (L168–204)
- **Impact:**
  - Only 12 Classic-map GLBs are preloaded. Switching to ToyRoom, Kitchen (50+ models), PoolParty (29), CandyLand (30), or Party modes triggers on-demand network fetches + synchronous `SkeletonUtils.clone` + `Box3` bounds computation + WebGL shader compilation inside `<Suspense fallback={null}>`, producing visible pop-in and multi-hundred-millisecond hitches on first spawn.
- **Recommendations:**
  - Group `MODEL_PATHS` by map/mode and call `useGLTF.preload(...)` for the currently selected map/mode in the menu/lobby (before match start) rather than at match mount.
  - Cache normalized scale/offset (`Box3` size & center) per `url` in `ModelAsset.tsx` so repeated instances of the same GLB skip `Box3.setFromObject(root)` traversal on mount.
- **Owner:** `engine-programmer`

---

## Quick-Win Checklist (Highest FPS Gain per Hour)
1. Isolate `gateOpenRatio` into a child component in `ToyRoomMap`, `KitchenMap`, `PoolPartyMap`, `CandyLandMap` (eliminates 60 Hz full-map re-renders in final 30 s).
2. Add `.dispose()` for cloned materials in `NormalizedModel`, `PartyHumanAvatar`, `RunnerAvatar`, and guard `applyRetroMaterialFilter` against repeated `needsUpdate = true`.
3. Reuse one `CanvasTexture` in `ColorDropScene`'s `JumbotronScreen` and `React.memo` the static studio environment.
4. Cap shadow map size on mobile (`512` medium / `1024` high) across all 8 arenas and set `castShadow={false}` on non-gameplay background `NormalizedModel`s.
5. Trim `MapScene` `pointLight`s on mobile (13 → ≤ 4) and downgrade `MeshPhysicalMaterial` → `MeshStandardMaterial` on mobile.

---

## Next Verification Step
Run a live 60 s browser profile (desktop + Chrome DevTools mobile 4× CPU throttle / real phone) across **Classic**, **PoolParty**, **ColorDrop**, and **Sumo** using `renderer.info.render.calls`, `renderer.info.memory.textures`, and Performance frame-time timeline to establish baseline `ms` numbers and confirm locked 60 FPS after fixes.
