# Technical Art Audit — SNIPER'S GATE

**Auditor:** Technical Artist
**Scope:** `ModelAsset.tsx`, `GameScene.tsx`, `MapScene.tsx`, `ToyRoomMap.tsx`, `KitchenMap.tsx`, `PoolPartyMap.tsx`, `CandyLandMap.tsx`, `TacticalItems.tsx`, `ChaosEntities.tsx`, `ParticleSystem.tsx`, `CrownScene.tsx`, `SumoScene.tsx`, `CrumblingSumoArena.tsx`, `ColorDropScene.tsx`, `SceneGraphics.tsx`
**Primary User Report:** *"Eşyalar meşyalar kayboluyor, geliyor, bir şey oluyor"* (props/items popping in and out / disappearing and reappearing).

---

## 1. Root Causes of Props Disappearing & Reappearing

### [P0 — CRITICAL] 12 `InstancedMesh` Batches Missing `frustumCulled={false}`
In Three.js, `InstancedMesh` frustum culling tests only the **base geometry's local bounding sphere at `(0, 0, 0)`** unless `frustumCulled={false}` is set or `computeBoundingSphere()` is called after populating instance matrices. Whenever world origin `(0, 0, 0)` leaves the camera frustum (e.g. walking past mid-map toward the Safe Gate, or looking at perimeter walls), **entire batches of props vanish at once and pop back in when `(0, 0, 0)` re-enters view**.

| File & Line | Component / Ref | Affected Props |
|---|---|---|
| `src/game/MapScene.tsx:148` | `PuddleRipples` (`rippleRef`) | 64 raindrop puddle ripples across `z ∈ [-42, 46]` |
| `src/game/MapScene.tsx:513` | `CompoundArchitecture` (`sandbagRef`) | All tactical sandbag cover clusters |
| `src/game/MapScene.tsx:525` | `CompoundArchitecture` (`rafterRef`) | 64 west awning steel roof rafters (`x = -21.35`) |
| `src/game/MapScene.tsx:531` | `CompoundArchitecture` (`razorRef`) | 108 perimeter razor-wire coils (`x = ±25`) |
| `src/game/ToyRoomMap.tsx:187` | `SunlitDustMotes` (`ref`) | 72 floating sunlit dust motes |
| `src/game/ToyRoomMap.tsx:267` | `InstancedToyProps` (`dominoRef`) | 18 dominoes (`z ∈ [2, 12.4]`) |
| `src/game/ToyRoomMap.tsx:271` | `InstancedToyProps` (`legoRef`) | 32 Lego bricks (`z ∈ [-28, 48]`) |
| `src/game/ToyRoomMap.tsx:275` | `InstancedToyProps` (`crayonRef`) | 12 crayons (`x ∈ [-8.5, 8.5]`) |
| `src/game/ToyRoomMap.tsx:279` | `InstancedToyProps` (`fairyRef`) | 22 Safe Gate fairy light bulbs at `z = -47` (vanish whenever approaching the gate!) |
| `src/game/KitchenMap.tsx:152` | `InstancedSugarCubes` (`sugarRef`) | 8 sugar cubes at `z ∈ [-43.5, -36.5]` (always culled when looking at them in final sprint!) |
| `src/modes/crown/CrownScene.tsx:424` | `RoyalSkyCitadelEnvironment` (`merlonsRef`) | 48 Tier-2 castle battlement merlons (`±16m`) |
| `src/modes/crown/CrownScene.tsx:428` | `RoyalSkyCitadelEnvironment` (`cypressRef`) | 15 Mediterranean cypress trees (`±7.6m` & `±22m`) |

**Fix:** Add `frustumCulled={false}` to all 12 `<instancedMesh>` elements (matching `MapScene.tsx:98`, `CrumblingSumoArena.tsx:185`, and `ParticleSystem.tsx:391,398`). For static instanced meshes, alternatively call `mesh.computeBoundingSphere()` once after `instanceMatrix.needsUpdate = true` to preserve valid frustum culling without false-culling.

---

### [P0 — CRITICAL] Shared `<React.Suspense fallback={null}>` Blanks the Entire Map on Lazy GLB Loads
- **Locations:** `src/game/GameScene.tsx:195-204` (Sniper maps + `ChaosEntities` + controllers) and `src/game/GameScene.tsx:168-187` (Sumo / ColorDrop / Crown).
- **Cause:** `src/game/ModelAsset.tsx:157-172` only preloads the 12 Classic models. None of the ToyRoom, Kitchen/KayKit, PoolParty, CandyLand, or Arena GLBs are preloaded. When any conditional `NormalizedModel` mounts mid-match for the first time (e.g. `BreakableSandcastle` breaking and mounting `poolSandBucket` at `PoolPartyMap.tsx:140`, or `ChaosEntities` mounting when `isInMatch` flips true), `useGLTF()` suspends up to the shared `<React.Suspense fallback={null}>`, **unmounting the entire arena, all props, and all physics colliders for several frames** until the fetch completes, then popping the whole scene back in.
- **Fix:**
  1. Isolate dynamic/conditional components (`ChaosEntities`, `TacticalItems`, `RunnerController`, `SniperController`, and breakable debris) inside their own `<React.Suspense fallback={null}>` boundaries separate from the static map.
  2. Add per-map `preloadMapModels(mapId)` / `preloadPartyModels(mode)` helpers in `ModelAsset.tsx` called on map/mode selection so no GLB suspends mid-match.

---

### [P1 — HIGH] `NormalizedModel` Re-Clones Entire GLB on `tint`/`emissive` Change & Edge-Culls Scaled Static Meshes
- **Locations:** `src/game/ModelAsset.tsx:228-315`; callers `MapScene.tsx:748-753`, `KitchenMap.tsx:181-189`, `PoolPartyMap.tsx:156-169`, `CandyLandMap.tsx:129-137`.
- **Causes:**
  1. `useMemo` in `NormalizedModel` depends on `tint`, `emissive`, and `emissiveIntensity`. When a breakable crate/cookie/sandcastle/waffle drops from 2 HP → 1 HP and changes `tint`, React replaces the entire `<primitive object={cloned} />`. In `MapScene.tsx:747-754`, this sits inside `<RigidBody colliders="cuboid">`, forcing Rapier to tear down and rebuild the collider mid-frame, causing a visible 1-frame pop/flicker and leaking all previously cloned `MeshStandardMaterial`s (never disposed).
  2. `ModelAsset.tsx:272-274` only sets `mesh.frustumCulled = false` on `SkinnedMesh`. Static GLBs with offset pivots, non-uniform `targetSize` scaling (`lines 254-260`), or large `uniformHeight` (e.g., 12.5m `toyBedBunk`, 18.5m `kkFridgeDecorated`, 20m `candyCoasterLoop`, 36m `building2`) can prematurely frustum-cull at screen edges if sub-mesh geometry bounding spheres are stale.
- **Fix:**
  1. Move `tint`/`emissive`/`emissiveIntensity` updates into a `useEffect` that mutates the existing cloned materials in place instead of re-cloning the GLB; dispose cloned materials in a `useEffect` cleanup on unmount.
  2. In `NormalizedModel` traversal (`ModelAsset.tsx:268-274`), set `mesh.frustumCulled = false` (or call `mesh.geometry.computeBoundingSphere()` after normalization) so scaled/offset GLBs never pop at viewport edges.
  3. In `MapScene.tsx:747`, switch `DestructibleCrate` from `colliders="cuboid"` to explicit `colliders={false}` + `<CuboidCollider args={[crate.size[0]/2, crate.size[1]/2, crate.size[2]/2]} />` (matching the other 4 maps).

---

### [P1 — HIGH] Floor-Decal Clipping & Coplanar Z-Fighting (Props/Markings Flickering Into Floor)
- **`src/game/MapScene.tsx:932-944` vs `138`, `687`, `693`, `700`:** `tessellatedGroundGeo` displaces asphalt vertices by `±0.026m` around `y = 0.01` (peaks reach `y = +0.036m`). Meanwhile, puddle ripples (`y = 0.026`), drainage grates (`y = 0.024`), lane lines (`y = 0.020`), and crosswalk stripes (`y = 0.022`) sit **below** the displaced floor peaks, causing them to clip in and out of the ground as the camera moves.
  - **Fix:** Raise flat floor decals/ripples/grates above `y = 0.042` (or clamp displacement to `<= 0.012m` and apply `polygonOffset` on decal materials).
- **`src/modes/crown/CrownScene.tsx:309-326`:** The two crimson carpets both sit at `y = 0.02` with height `0.04` (coplanar top faces at `y = 0.04`), intersecting at the center where the water pool (`y = 0.03`) and stone ring (`y = 0.05`) also overlap.
  - **Fix:** Offset one carpet by `0.002m` in Y (or split into 4 non-overlapping arms starting outside radius `2.65m` so they don't cut through the central water pool).

---

### [P2 — MEDIUM] Shadow Camera Clipping & `ColorDropScene` Tile Unmount/Remount Churn
- **Shadow Frustum Gaps:**
  - `src/game/ToyRoomMap.tsx:343-357`: `shadow-camera-left/right = ±24` with `position={[-28, 26, 14]}` clips shadows along the North-East wall (`x = +14, z = -50`). Expand `left/right` to `±34` and `far` to `135`.
  - `src/game/PoolPartyMap.tsx:223-235`, `src/game/CandyLandMap.tsx:171-183`, `src/modes/crown/CrownScene.tsx:284-296`: Missing explicit `shadow-camera-near` / `shadow-camera-far` (defaults `0.5..500` waste depth buffer precision, causing shadow shimmer). Set tight bounds (`near={4}`, `far={140}` for Pool/Candy; `near={4}`, `far={90}`, `left/right/top/bottom = ±28` for Crown).
  - `src/modes/sumo/SumoScene.tsx:108-118`: `spotLight` has no `shadow-camera-near/far` set; set `shadow-camera-near={6}` and `shadow-camera-far={42}`.
- **`src/modes/colorDrop/ColorDropScene.tsx:785-787`:** Fallen/rising tiles return `null`, unmounting and remounting 36 meshes/materials every wave. Toggle `visible={...}` on the `<group>` instead.
- **`src/modes/colorDrop/ColorDropScene.tsx:123-179`:** `JumbotronScreen` allocates and disposes a new `1024×512` `CanvasTexture` **10 times/second**, causing periodic GC/upload hitches. Reuse one persistent canvas + texture and redraw in `useEffect` with `texture.needsUpdate = true`.

---

## 2. Texture, Lighting & Material Flaws

### [P1 — HIGH] Missing `SRGBColorSpace` on 12 Inline Procedural `CanvasTexture`s
`textures.ts:54` and `daytimeTextures.ts:61` properly tag albedo maps with `THREE.SRGBColorSpace`, but all inline procedural textures omit it (defaulting to linear `NoColorSpace`), washing out colors and desaturating contrast under ACES Filmic:
- `src/game/PoolPartyMap.tsx:39-44, 70-74, 92-94` (`poolTex`, `wallTex`, `signTex`)
- `src/game/CandyLandMap.tsx:26-31, 51-55, 73-75` (`floorTex`, `wallTex`, `signTex`)
- `src/modes/crown/CrownScene.tsx:74-80, 101-107, 124-130` (`stoneTex`, `marbleTex`, `cedarTex`)
- `src/modes/sumo/SumoScene.tsx:41-45` (`marqueeTex`)
- `src/modes/sumo/CrumblingSumoArena.tsx:34-37, 59-64` (`woodTex`, `stoneTex`)
- `src/modes/colorDrop/ColorDropScene.tsx:112-115` (`buildTileTextureAtlas`)
- `src/modes/PartyHumanAvatar.tsx:79-82` (`getLocalPointerTexture`)

**Fix:** Set `tex.colorSpace = THREE.SRGBColorSpace;` on all albedo `CanvasTexture`s above.

### [P1 — HIGH] `applyRetroMaterialFilter` Forces Plastic Gloss on All GLBs & Re-Uploads Shared Textures
- **Location:** `src/game/ModelAsset.tsx:175-193`.
- **Issues:**
  1. `std.roughness = Math.min(std.roughness, 0.56)` clamps every GLB material across all maps — turning matte plush toys, waffles, sandcastles, wood crates, and stone columns artificially glossy under daytime IBL.
  2. Mutates `std.map.needsUpdate = true` and `std.roughnessMap.needsUpdate = true` on **shared** GLTF textures every time *any* `NormalizedModel` clones a mesh, causing redundant GPU texture re-uploads during scene mount.
- **Fix:** Guard texture filter setup with a `userData.__filtered` flag so each shared texture uploads only once, and remove the global `0.56` roughness clamp (or scope it only to Classic rainy-night wet surfaces).

### [P2 — MEDIUM] Dynamic Point-Light Budget Overrun in Classic Arena
- **Location:** `src/game/MapScene.tsx:443, 610-627, 825, 832, 918, 1074-1075` + `src/game/TacticalItems.tsx:96`.
- **Issue:** Classic Arena runs **14 simultaneous `pointLight`s** (8 wall searchlights + 2 gate lights + 1 floodlight + 2 courtyard fills + 1 medkit) on both desktop and mobile, inflating fragment shader cost and causing frame drops on mobile GPUs.
- **Fix:** Gate the 8 per-searchlight `pointLight`s in `GuardSearchlight` (`MapScene.tsx:443`) to `quality === 'high' && !IS_MOBILE` (relying on the existing emissive lens + volumetric GLSL cone + 2 courtyard fill lights on mobile/medium), cutting mobile dynamic point lights from 14 → 6.

### [P2 — MEDIUM] Per-Render `new THREE.Vector2` Allocations & Exposure Mismatch Across Quality Tiers
- **Inline `Vector2` churn:** `MapScene.tsx:243,1143,1157`, `ToyRoomMap.tsx:369,423,433,497,506`, `KitchenMap.tsx:245,291,344,354` allocate `new THREE.Vector2(...)` inside JSX on every re-render (including every frame while `gateOpenRatio` animates). Hoist module-level constant `Vector2`s.
- **Quality-tier exposure jump:** `GameScene.tsx:135` sets `toneMappingExposure: 1.08` on `<Canvas gl>`, which applies on `quality === 'low'` (when `SceneGraphics.tsx:41` returns `null`), whereas `medium`/`high` run `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />` inside `<EffectComposer>`. Verify brightness parity between Low and Medium/High when toggling settings.
