# Sniper's Gate — Visual Direction & Art Audit (4 Daytime Maps)

**Scope:** `PoolPartyMap.tsx`, `CandyLandMap.tsx`, `KitchenMap.tsx`, `ToyRoomMap.tsx`
**Platform Target:** 3D Web (React Three Fiber + Three.js), Mobile Landscape 60 FPS
**Role:** Art Director (`team-level` pass)

---

## 1. Cross-Map Visual Audit Matrix

| Dimension | `PoolPartyMap.tsx` | `CandyLandMap.tsx` | `KitchenMap.tsx` | `ToyRoomMap.tsx` |
|---|---|---|---|---|
| **Environment Type** | Outdoor resort deck | Outdoor carnival boardwalk | Enclosed indoor kitchen | Enclosed indoor bedroom |
| **Lighting & Contrast** | Flat/washed out (`ambient 0.36` + `hemi 0.58` + bright IBL, no GI bounce) | Flat/washed out (`ambient 0.36` + `hemi 0.58`, pink-on-pink) | Strong contrast + sunbeam, **but 5 `pointLight`s** hurt mobile FPS | Best contrast + god-rays + motes, **but 6 `pointLight`s** hurt mobile FPS |
| **Figure-Ground (Sniper -> Runner)** | Good warm neutral deck, but saturated cover tints + `roughness 0.42` glare compete | **POOR** — pink/white checkerboard + neon covers + striped walls = chroma chaos | Good marble base, but red gingham runner (`10.5x84`) adds mid-lane pattern noise | Good parquet base, but rainbow `InstancedToyProps` scatter in mid-lane adds clutter |
| **Cover Affordance (Solid vs. Crouch vs. Breakable)** | **BROKEN** — `poolSandcastleGate` (`#e6be74`) used for *both* breakable & solid cover; parasols overhang colliders | **WEAK** — waffle tower distinct, but brown/gold blends with gingerbread/choco solid covers; no 2-HP fragility cue | **MIXED** — cookie tower distinct, but `kit-butter-r` looks gappier than collider; fallback white boxes | **BROKEN** — `cardboardMap` box used for *both* breakable towers & solid `toy-spawn-box` |
| **Sky / Horizon Depth** | **MISSING** — abrupt 13m wall cutoff, no sky dome/horizon, fog `92–210` too far | **MISSING** — abrupt 14m wall cutoff, no sky dome/horizon, fog `92–210` too far | Enclosed ceiling; flat emissive window pane; fog `88–190` slightly distant | Enclosed ceiling + beams; flat emissive window panes; fog `85–185` good |
| **Gate & Zone Landmarks** | **WEAK** — primitive box/cone lifeguard tower; **missing Safe Zone floor pad** | Good twin castle towers, plain box doors/platform; **missing Safe Zone floor pad** | **STRONG** — fridges, hood, sign, glowing `gateOpenRatio` floor pad | **STRONG** — bookcases, fairy arch, sign, glowing `gateOpenRatio` floor pad |
| **Mobile 60 FPS Discipline** | 32 non-instanced string-light meshes; `meshPhysicalMaterial` clearcoat on 2 huge pools | `meshPhysicalMaterial` clearcoat on rotating wheels; acceptable light count | **5 dynamic `pointLight`s** + `meshPhysicalMaterial` floor + inline `new THREE.Vector2()` | **6 dynamic `pointLight`s** + `meshPhysicalMaterial` floor + inline `new THREE.Vector2()` |

---

## 2. Global Visual Grammar Rules (Apply Across All 4 Maps)

### 2.1 Figure-Ground Value & Chroma Separation (Sniper Readability)
- **Ground Plane Ceiling:** Keep playable floor saturation **≤ 20%** and luminance between **55–78%** (`roughness: 0.62–0.80`) so bright, saturated Runners and dark cast shadows pop immediately from the `y ≈ 14m` Sniper perch.
- **No High-Frequency Mid-Lane Noise:** Reserve bold stripes, checkerboards, and scattered toys for the outer margins (`|x| > 10.5`) or perimeter walls. Keep the central sprint lane (`x ∈ [-10, +10]`) visually calm.
- **Baked Contact AO Everywhere:** `KitchenMap` (`L261-266`) and `ToyRoomMap` (`L386-391`) use dark translucent AO strips along wall seams. Bring this exact zero-cost technique to `PoolPartyMap` (along pool curbs) and `CandyLandMap` (along boardwalk edges), and add subtle dark contact shadow discs under static covers for `quality === 'low'` when `castShadow={false}`.

### 2.2 Universal 3-Tier Cover Affordance Language
Players must read cover class in < 200ms from both Runner (third-person) and Sniper (elevated scope) views:
1. **Solid Standing Cover (`h ≥ 2.4m`):** Grounded, heavy silhouettes; **never** reuse breakable asset models or textures (`poolSandcastleGate`, `cardboardMap`). Keep decorative overhangs (e.g., beach parasols) strictly outside cover footprints or aligned to collider bounds.
2. **Solid Crouch / Prone Cover (`h ≤ 1.6m`):** Distinct low-profile horizontal silhouettes with a **top-edge rim accent** (lighter top bevel or trim stripe) so Runners instantly read "crouch here" and Snipers know head-peeks are exposed.
3. **Breakable Cover (2 HP -> 1 HP -> Broken):**
   - **Never share a model or base texture with indestructible cover.**
   - **2 HP (Intact):** Add a subtle diagonal hazard/crack band or taped seam + warm amber specular rim so it reads as *destructible* before the first shot.
   - **1 HP (Damaged):** Shift tint to burnt amber/red (`#ea580c`) **plus** add a `6–8°` Z-tilt and a dark fracture/crack overlay decal (not just a color shift, which fails for colorblind players).

### 2.3 Consistent Safe-Gate & Zone Progression Feedback
- Every map MUST include the **`gateOpenRatio` emissive Safe Zone floor pad** (`9.4 × 3.8` at `y = 0.04, z = gateZ + 2.0`, already in `KitchenMap:586-594` and `ToyRoomMap:730-738`) so players have identical win-zone affordance across all 4 maps.
- Add **3 subtle floor distance chevrons / zone inlays** at `z = +20`, `z = 0`, `z = -24` (baked into floor `CanvasTexture` or 3 low-cost decals) so Runners feel forward momentum toward the gate.

### 2.4 Mobile 60 FPS Rendering Discipline
- **PointLight Cap:** Maximum **2 dynamic `pointLight`s per map** (prefer baked emissive fixtures + 1 hemisphere + 1 key directional + 1 unshadowed bounce directional). On `quality === 'low'`, disable all `pointLight`s.
- **Shadow Frustum & Precision:** Always set `shadow-camera-near={4}` and `shadow-camera-far={125}` on the key `directionalLight` (currently missing in `PoolPartyMap` and `CandyLandMap`).
- **Zero Per-Render Allocations:** Hoist all `new THREE.Vector2(...)` `normalScale` values to module-level constants (`KitchenMap` & `ToyRoomMap` re-allocate these on every `gateOpenRatio` frame).
- **Instance Repeated Props:** Any prop repeated ≥ 6 times (string lights, buoys, benches, dominoes, Legos, sugar cubes) must use `InstancedMesh` with `meshBasicMaterial` for unlit glowing bulbs.

---

## 3. Per-Map Concrete Recommendations

### 3.1 `src/game/PoolPartyMap.tsx` — Mediterranean Sunlit Resort
**Current Palette:** Limestone `#f1efe8`/`#e7e2d5`, cyan pools `#06b6d4`, terracotta/azure resort walls, chaotic rainbow cover tints.

1. **Fix Breakable vs. Solid Sandcastle Conflict (P0 — Lines 126–158, 365–366, 401–405):**
   - Keep `MODEL_PATHS.poolSandcastleGate` **exclusively** for `BreakableSandcastle`. Add a red/white caution flag or taped crack band at 2 HP, and tilt the group `rotation={[0, 0, crate.hp === 1 ? 0.12 : 0]}` at 1 HP.
   - Replace solid cover `kit-mug-m` (`L366`, currently `poolSandcastleGate`) with `MODEL_PATHS.poolIceFreezer` or `MODEL_PATHS.poolCabanaCanopy` tinted cool slate/white (`#cbd5e1`).
   - Replace solid cover `kit-juice-l` (`L403`, currently `poolSandcastleWall`) with `MODEL_PATHS.poolHedge` (`#15803d`) or `MODEL_PATHS.poolCabanaTent` (`#0284c7`).
2. **Fix Parasol Collider-Visual Mismatch (P0 — Lines 358, 363, 377, 404):**
   - Remove tall `poolParasolA/B` (`uniformHeight={4.2}`) from inside low/medium cover groups (`kit-fruit-m` at `h=1.8m` looks like a 3.9m shelter). Move parasols to the **non-playable deck edges** (`x = ±12.8`) as framing props.
3. **Add Open-Sky Dome, Horizon Depth & Water Caustics (P1 — Lines 205, 233–238):**
   - Add `<color attach="background" args={['#7dd3fc']} />` plus a lightweight inverted sky hemisphere (`sphereGeometry args={[180, 16, 12]}`, `side={THREE.BackSide}`) with a 256×256 vertical gradient `CanvasTexture` (`#38bdf8` zenith -> `#bae6fd` mid -> `#fef3c7` warm coastal horizon) and 6 instanced flat low-poly clouds.
   - Tighten fog to `<fog attach="fog" args={['#cbeeff', 68, 165]} />` so the Sniper tower and far villas gain crisp aerial perspective.
   - Replace `meshPhysicalMaterial` (`clearcoat={1}`) on the two `13×120` side pools (`L236`) with `meshStandardMaterial` (`roughness: 0.18, metalness: 0.12`) + a scrolling 256×256 procedural caustic `CanvasTexture` (animate `tex.offset.y` in `useFrame`) — looks more alive *and* cuts mobile fill-rate cost.
4. **Upgrade Lighting Contrast & Deck Readability (P1 — Lines 206–226):**
   - Drop `ambientLight` from `0.36` -> `0.24` and `hemisphereLight` from `0.58` -> `0.42`; raise `directionalLight` intensity from `1.75` -> `1.95` (`color="#fff4d6"`) and add `shadow-camera-near={4}` `shadow-camera-far={130}` to deepen sunlit shadow contrast.
   - Add an unshadowed warm bounce directional light `<directionalLight position={[0, -10, 0]} intensity={0.28} color="#38bdf8" />` (turquoise pool bounce).
   - Raise deck `roughness` from `0.42` -> `0.68` (`L225`) to kill overhead `Lightformer` glare, and add baked AO contact strips (`#0c4a6e`, `opacity: 0.22`) along `x = ±13.6`.
5. **Upgrade Lifeguard Sniper Tower Landmark + Safe Floor Pad (P1 — Lines 432–459):**
   - Replace the bare box/cone tower framing with two `MODEL_PATHS.poolCabanaCanopy` / `poolVillaA` corner buttresses or add cross-bracing beams, railing posts, and a red/white striped awning texture on the cone roof so it doesn't read as greybox primitives.
   - Add the missing `gateOpenRatio` emissive Safe Zone floor pad (`#22d3ee` -> `#10b981`) at `[0, 0.04, 2.0]` inside the gate group.
6. **Instance Overhead String Lights (P2 — Lines 293–311):**
   - Replace the 28 sphere `<mesh>`es + 4 cylinder `<mesh>`es with **1 `InstancedMesh` (28 spheres, `meshBasicMaterial` + `toneMapped={false}` + `instanceColor`)** and **1 `InstancedMesh` (4 wires)** — saves 30 draw calls.

---

### 3.2 `src/game/CandyLandMap.tsx` — Pastel Carnival Boardwalk
**Current Palette:** Pink/white checkerboard (`#fff1f2`/`#fbcfe8`), mint lawns `#86efac`, striped pink/cream walls, neon rainbow covers.

1. **Fix Floor Figure-Ground Chaos (P0 — Lines 11–30, 183–186):**
   - Replace the high-frequency pink/white checkerboard on the central boardwalk (`makeCandyFloorTexture`) with **warm cream/biscuit boardwalk planks** (`#f5efe6` / `#ece3d5` with subtle `#d6c8b8` seams, `roughness: 0.72`). Keep pastel pink/mint accents as a **1.5m border trim** along `x = ±12.5`. This immediately makes both colourful Runners and bright candy covers pop from the Sniper scope.
   - Desaturate the carnival side walls (`L39`) slightly (`#f9a8d4` -> `#e9b4cc`, `#fef3c7` -> `#f6ebd4`) so peripheral walls don't fight mid-lane silhouettes.
2. **Strengthen Breakable Waffle Tower Affordance (P0 — Lines 115–139):**
   - At 2 HP, add a thin cream/butter frosting drip or golden-amber hazard rim and slightly stagger the 3 stacked waffles (`x = ±0.08`) so the stack reads as precarious/destructible.
   - At 1 HP, tint `#ea580c` and tilt the top two waffles (`rotation={[0.08, idx * 0.7, 0.14]}`).
   - Shift solid gingerbread covers (`kit-plates-l`, `L292-293`) to deeper espresso-ginger (`#7c2d12`) so they don't share the waffle's golden-brown hue.
3. **Add Pastel Sky Dome, Horizon Depth & Lighting Contrast (P1 — Lines 165–180):**
   - Add `<color attach="background" args={['#fbcfe8']} />` + inverted sky dome with cotton-candy vertical gradient (`#93c5fd` top -> `#fbcfe8` mid -> `#fef9c3` horizon).
   - Pull fog in to `<fog attach="fog" args={['#fce7f3', 66, 165]} />` so the `candyCoasterLoop`s and twin castle towers separate cleanly in depth.
   - Lower `ambientLight` (`0.36` -> `0.24`) and `hemisphereLight` (`0.58` -> `0.42`, args `['#bae6fd', '#f5d0fe', 0.42]`); raise `directionalLight` to `1.9` (`color="#fff7e6"`) and add `shadow-camera-near={4}` `shadow-camera-far={130}` + subtle warm bounce directional (`intensity={0.25}`, `#fbcfe8`).
   - Add baked AO strips (`#4c1d95`, `opacity: 0.18`) along `x = ±13.6`.
4. **Upgrade Castle Gate Landmark + Safe Floor Pad (P1 — Lines 332–353):**
   - Add the missing `gateOpenRatio` emissive Safe Zone floor pad (`#10b981`) at `[0, 0.04, 2.0]`.
   - Give the pink castle gate doors (`L345-352`) a striped candy-gate `CanvasTexture` or gold trim frame (`#facc15`) so they match the detail density of the adjacent CC0 `candyCastleTower`s.
5. **Mobile GPU Trim (P2 — Lines 84–87):**
   - Replace `meshPhysicalMaterial` (`clearcoat={0.85}`) on `RotatingCandyWheel` with `meshStandardMaterial` (`roughness: 0.22, metalness: 0.1`) — near-identical glossy candy look at half the shader cost.

---

### 3.3 `src/game/KitchenMap.tsx` — Morning Sunlit Countertop
**Current Palette:** Cool white-veined marble (`#d8dce0`), red gingham runner, warm oak/brass, subway tile backsplash, morning gold sunbeams. *(Strongest overall art direction alongside ToyRoom.)*

1. **Cut Dynamic `pointLight`s for Mobile 60 FPS (P0 — Lines 237–238, 274–282):**
   - Currently runs **5 `pointLight`s** (2 under-cabinet + 3 ceiling pendants) on top of a `meshPhysicalMaterial` clearcoat marble floor.
   - **Action:** Remove the 3 ceiling `pointLight`s (`L280`) — keep the emissive pendant lamp meshes (`emissiveIntensity={1.5}`) and let the hemisphere/IBL + key sun handle ambient fill. Keep at most **2 `pointLight`s** (or 0 on `quality === 'low'`).
   - Hoist `new THREE.Vector2(...)` (`L247, 293, 346, 356`) to module-level constants so `gateOpenRatio` updates don't allocate per frame.
2. **Improve Mid-Lane Figure-Ground & Cover Fidelity (P1 — Lines 255–258, 478–483, 515–522):**
   - Slightly desaturate/tint the red gingham runner (`L257`: add `color="#e8e2dc"`) so high-contrast red/white squares don't break up Runner silhouettes from the Sniper shelf.
   - `kit-butter-r` (`L478-483`): The `0.6m` cutting board + burger + knife visually reads much lower/thinner than its solid collider; add a `kkCrateCheese` or stacked bread loaf behind the cutting board, or scale the burger/board up to match the collider silhouette.
   - Replace the fallback primitive white boxes (`L515-522`, e.g., `kit-sugar-l` / `kit-sugar-r`) with `MODEL_PATHS.kkJarA` / `kkJarB` or a labeled sugar-canister `CanvasTexture` so Zone 4 doesn't drop to greybox cubes.
3. **Polish Breakable Cookie Tower & Steam Cloud (P2 — Lines 43–54, 160–194):**
   - `BreakableCookieTower`: Add a `10°` tilt on the top 2 cookies at `hp === 1` + darker burnt-amber tint (`#ea580c`) for unmistakable 1-HP damage readability.
   - `SteamingStoveStation` (`L43-54`): Replace the 2 large opaque-ish spheres (`opacity: 0.9/0.84`) with 4–5 staggered softer spheres (`opacity: 0.55–0.72`) and avoid React `setSteaming` state toggles by toggling `steamGroupRef.current.visible = active` directly inside `useFrame` (zero React re-renders).
4. **Window Exterior Hint & Fog Depth (P2 — Lines 215, 323–326):**
   - Pull fog slightly closer (`args={['#e8f0f6', 65, 165]}`) for deeper 105m corridor depth.
   - Give the West window pane (`L324`) a simple soft blue-to-warm-horizon `CanvasTexture` instead of flat `#e0f7ff` so the sunshaft feels grounded in an outdoor sky.

---

### 3.4 `src/game/ToyRoomMap.tsx` — Sunlit Kid's Bedroom
**Current Palette:** Warm oak parquet, colourful playmat, nursery wallpaper + white wainscoting, golden god-rays & floating dust motes. *(Best atmosphere & spatial landmarks of all 4 maps.)*

1. **Fix Breakable vs. Solid Cardboard Conflict (P0 — Lines 288–317, 641–642):**
   - `BreakableToyTower` (`L309-313`) and solid Zone 1 bunker `toy-spawn-box` (`L641-642`) **both** use `textures.cardboardMap` on a box!
   - **Action:** Re-skin solid `toy-spawn-box` as a heavy painted wooden toy chest (warm navy/oak `#1e3a5f` or `textures.abcBlockMap` / `wainscotMap` with wood trim) so `cardboardMap` is **100% reserved for breakable cover**.
   - On `BreakableToyTower` at `hp === 1`, add a `0.12 rad` Z-tilt + `#ea580c` tint so damaged crates read by silhouette as well as color.
2. **Cut Dynamic `pointLight`s for Mobile 60 FPS (P0 — Lines 360–362, 407–415):**
   - Currently runs **6 `pointLight`s** (3 GI/window + 3 ceiling) + 2 volumetric shaders + 72 animated dust motes + `meshPhysicalMaterial` clearcoat parquet floor.
   - **Action:** Remove the 3 ceiling `pointLight`s (`L413`) and the playmat `pointLight` (`L360`) — keep only the 2 window fill `pointLight`s (`L361-362`, disabled on `quality === 'low'`), and let the existing warm bounce directional light (`L359`) handle parquet bounce.
   - Hoist `new THREE.Vector2(...)` (`L372, 426, 436, 500, 509`) to module-level constants.
3. **Fix Rainbow Fairy Lights `instanceColor` Bug (P1 — Lines 247–262, 279–282):**
   - `fairyRef` sets `instanceColor` on a `meshStandardMaterial` with `emissive="#fef08a"` (`emissiveIntensity={3.2}`), which washes out all per-instance colors to uniform yellow.
   - **Action:** Switch `fairyRef` material to `<meshBasicMaterial toneMapped={false} />` — instantly restores the intended 6-color rainbow arch over the Toy Castle gate *and* removes PBR lighting math from 22 spheres.
4. **De-Clutter Mid-Lane Floor Scatter (P1 — Lines 206–245):**
   - In `InstancedToyProps`, dominoes (`x ∈ [-10, +10], z ∈ [2, 12]`) and crayons (`x ∈ [-8.5, +8.5], z ≈ 3.6`) sit directly in the central sprint lane, competing with Runner silhouettes.
   - **Action:** Push dominoes and crayons toward the perimeter margins (`|x| ∈ [9.5, 13.0]`) alongside the Lego bricks, keeping the central playmat lane crisp for Sniper tracking.
5. **Polish Primitive Fallback Covers & Fog (P2 — Lines 338, 634–660):**
   - `toy-ball-r` (`L634-637`) and `containerRed/Blue/Yellow` (`L648-658`) use `meshPhysicalMaterial` with `clearcoat={0.5–0.8}`; swap to `meshStandardMaterial` (`roughness: 0.28`) to save mobile fragment cost while keeping a glossy plastic toy feel.
   - Pull fog slightly closer (`args={['#e2edf5', 68, 170]}`) to enhance depth from the Sniper bookcase shelf to the south spawn wall.

---

## 4. Priority Implementation Order

1. **P0 — Gameplay Readability & Mobile FPS Blockers:**
   - Resolve breakable vs. solid cover identity conflicts (`PoolPartyMap` sandcastles, `ToyRoomMap` cardboard spawn box) + remove `PoolPartyMap` parasols from inside cover footprints.
   - Replace `CandyLandMap` pink/white checkerboard with calm warm-cream planks so Runners pop.
   - Cut `pointLight` counts in `KitchenMap` (5 -> 2) and `ToyRoomMap` (6 -> 2) and hoist inline `new THREE.Vector2()` allocations.
2. **P1 — Outdoor Map Parity, Landmarks & Visual Polish:**
   - Add sky domes, horizon gradients, tighter fog (`66–165`), baked AO strips, and `gateOpenRatio` Safe Zone floor pads to `PoolPartyMap` and `CandyLandMap`.
   - Upgrade `PoolPartyMap` lifeguard tower framing and fix `ToyRoomMap` fairy-light `meshBasicMaterial` + mid-lane scatter margins.
3. **P2 — Draw-Call & Shader Polish:**
   - Instance `PoolPartyMap` string lights (32 -> 2 draw calls), replace pool/wheel `meshPhysicalMaterial` clearcoat, animate pool caustics, and remove React state toggles in `KitchenMap` `SteamingStoveStation`.

---

## 5. Concerns / Cross-Department Escalations

- **CONCERN (Level Design / Creative Director):** `PoolPartyMap` parasols (`L358, 363, 377, 404`) and `KitchenMap` `kit-butter-r` (`L478-483`) have visual silhouettes that disagree with their `CuboidCollider` bounds — confirm whether colliders or cover models should be adjusted so cover height matches player expectation.
- **CONCERN (UX / Accessibility):** Damaged breakable cover (`hp === 1`) currently relies solely on a warm tint shift (`#d97706` / `#f59e0b`) across all 4 maps; adding a silhouette tilt + crack overlay is required for colorblind readability.
- **CONCERN (Technical Art / Performance):** `KitchenMap` and `ToyRoomMap` currently run 5–6 dynamic `pointLight`s plus `meshPhysicalMaterial` clearcoat floors; verify mobile 60 FPS frame time after trimming to ≤ 2 `pointLight`s.
