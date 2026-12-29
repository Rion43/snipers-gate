# Visual Direction & Landmark Spec — TAÇ KAPMACA: Royal Sky-Citadel

- **Game:** SNIPER'S GATE — *TAÇ KAPMACA (King of the Crown)*
- **Owner:** Art Director (`team-level`)
- **Status:** Production Spec (v2.0 Redesign — replaces rejected v1 flat box arena)
- **Target Platform & Budget:** 60 FPS Mobile-First (WebGL / Three.js)
- **Design Mandate:** Transform the cramped, flat v1 box into a **vibrant, joyful, sunlit 3-Tier Mediterranean Royal Sky-Citadel** with unmistakable verticality, rich cover/escape pockets, crisp figure-ground readability, and postcard-worthy landmarks.

---

## 1. Visual Pillars & Reference Tone

**Reference Touchstones:** *Super Mario Odyssey* (Seaside / Tostarena sunlit warmth), *Fall Guys* (chunky toy-like readability & joyful saturation), *The Legend of Zelda: The Wind Waker* (bright azure sky, crisp sunlit stone, heroic silhouette contrast).

| Pillar | Visual Translation | Reject / Avoid |
| :--- | :--- | :--- |
| **Joyful Sunlit Grandeur** | Warm golden sunlight on ivory sandstone, terracotta roof accents, turquoise water, open panoramic sky vistas. | Enclosed gray concrete boxes, gloomy fog, muddy mid-tone palettes. |
| **Instant 3-Tier Readability** | Distinct color-and-material bands per elevation tier (Mosaic Courtyard -> Terracotta Ramparts -> Gilded Sky-Bridges & Crown Rotunda). | Uniform monochrome floor/wall textures that flatten depth perception. |
| **Heroic Figure-Ground Pop** | Players, the glowing Golden Crown, and sniper/projectile trails read at a glance against low-frequency stone surfaces. | High-frequency noisy textures or neon clutter competing with gameplay VFX. |
| **Escapable Architecture** | Rhythmic colonnades, hedge-planter alleys, terraced stairs, and sky-bridges that visually telegraph escape routes. | Bare open killing floors with zero sightline breaks. |

---

## 2. Color Palette & Value Hierarchy (60-30-10 Rule)

All materials use **sRGB** albedo (`THREE.SRGBColorSpace`) calibrated to avoid highlight clipping under golden directional light.

### 2.1 Environmental Palette (60% Primary / 30% Secondary / 10% Accent)

| Role | Name | Hex | Roughness | Metalness | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sky / Horizon** | Azure Sky Dome | `#7dd3fc` (zenith `#38bdf8`, horizon `#e0f2fe`) | — | — | Background sky, hemisphere sky color, open vista framing |
| **60% Base** | Warm Ivory Sandstone | `#f3e6cf` (shaded `#d9c5a3`) | `0.82` | `0.02` | Fortress walls, courtyard paving, rampart decks, `arenaColumn` harmony |
| **60% Base (Alt)** | Sun-Baked Limestone | `#e8d5b7` | `0.78` | `0.02` | Tier 1 walkway flagstones, merlons/crenellations, stairs |
| **30% Structural** | Mediterranean Terracotta | `#d96b43` (highlight `#e8845c`) | `0.72` | `0.04` | Corner pavilion roofs, watchtower caps, decorative trim courses |
| **30% Organic** | Lush Emerald Cypress | `#22a06b` (shadow `#15734b`) | `0.85` | `0.00` | Cypress trees, sculpted hedge planters, ivy accents |
| **30% Timber** | Sun-Bleached Cedar | `#a66e3f` (grain `#7d4e29`) | `0.80` | `0.03` | Wooden sky-bridges, sprint ramps, scaffolding, crates/barrels |
| **10% Royal Accent** | Royal Crimson | `#dc2626` | `0.68` | `0.05` | Team/citadel banners (`arenaBanner`), bridge rope tassels, carpet runners |
| **10% Royal Accent** | Royal Cobalt | `#2563eb` | `0.68` | `0.05` | Opposite-quadrant banners (`arenaBanner`), courtyard mosaic inlays |
| **10% Landmark** | Sparkling Fountain Water | `#22d3ee` (deep `#0891b2`) | `0.15` | `0.10` | Central courtyard fountain basin & water jets |
| **10% Landmark** | Burnished Brass / Gold | `#f59e0b` (emissive glow `#fbbf24`) | `0.28` | `0.85` | Glowing brass lanterns, Crown Rotunda trim, `trophy` centerpiece |

### 2.2 Gameplay Readability & Contrast Rules
- **Value Separation by Tier:**
  - **Tier 0 (Courtyard):** Mid-light warm stone (`#e8d5b7`) + cool turquoise fountain anchor (`#22d3ee`) + dark emerald hedge islands (`#15734b`).
  - **Tier 1 (Battlements):** Slightly brighter sunlit ivory (`#f3e6cf`) framed by terracotta caps (`#d96b43`) so elevated edges read cleanly from ground level.
  - **Tier 2 (Sky-Bridges & Crown Dais):** Warm cedar timber (`#a66e3f`) + burnished gold trim (`#f59e0b`) silhouetted directly against `#7dd3fc` azure sky for maximum upward focal pull.
- **No Unlit Flat Colors:** **ZERO `MeshBasicMaterial`** anywhere in the arena. Emissive accents (lantern cores, crown beacon halo, fountain foam highlights) MUST use `MeshStandardMaterial` with `emissive` + `emissiveIntensity` (`0.6–1.4`) so they integrate smoothly with tone mapping and lighting.
- **HUD / UX Contrast Handoff:** Because the upper 35% of the viewport features bright `#7dd3fc` sky, white HUD text/icons over the sky require subtle dark drop shadows or translucent navy/slate pills (flag for `ux-designer`).

---

## 3. Lighting & Atmosphere Rig (Strict 60 FPS Budget)

Exact light budget: **4 dynamic lights total** (`1 directionalLight + 1 hemisphereLight + 2 pointLights`).

| Light | Type | Color | Intensity | Placement / Behavior | Shadow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sun Key** | `DirectionalLight` | `#fff2d6` (warm golden) | `2.2` | Azimuth ~35°, Elevation ~52° (diagonal across courtyard so every column, merlon, and sky-bridge casts crisp readable diagonal shadows) | `castShadow = true`, `1024x1024` shadow map (mobile-safe), tight frustum covering arena footprint, `bias = -0.0005` |
| **Sky / Bounce Fill** | `HemisphereLight` | Sky `#7dd3fc` / Ground `#d4a373` | `1.15` | Global ambient fill — lifts shadow sides with cool azure sky tint from above and warm sandstone bounce from below (eliminates harsh black shadows) | None |
| **Fountain Shimmer** | `PointLight` | `#67e8f9` (cool aqua) | `1.4` (`distance: 14, decay: 2`) | Centered at `(0, 2.2, 0)` above the Tier 0 fountain basin — casts subtle aquatic bounce onto surrounding courtyard columns | `castShadow = false` |
| **Crown Sanctum Glow** | `PointLight` | `#fbbf24` (warm gold) | `1.8` (`distance: 16, decay: 2`) | Centered at Tier 2 Crown Dais `(0, 7.6, 0)` — bathes the high-ground pavilion and `trophy` monument in a regal golden beacon | `castShadow = false` |

- **Atmospheric Fog:** Light exponential or linear distance fog (`#bae6fd`, `near: 55`, `far: 140`) softly blends distant floating clouds/sea horizon without washing out in-arena contrast.
- **Sky & Vista:** Open crenellated low outer walls (waist-to-chest height with wide arched embrasures) reveal floating stylized puffy clouds below and around the citadel rim — reinforcing the "Sky-Citadel" identity and erasing the v1 claustrophobic box feeling.

---

## 4. 3-Tier Architectural Landmarks & Sightline Hierarchy

Every quadrant of the arena uses **landmark triangulation**: from any spawn or cover pocket, the player immediately sees (1) the central fountain/crown axis, (2) a color-coded quadrant banner (`Crimson` vs `Cobalt`), and (3) a clear climb route (stone stairs or wooden sprint-ramp).

### Tier 0 — Sunlit Courtyard & Starlight Fountain Plaza (`Y = 0.0m`)
- **Primary Landmark — Starlight Fountain (Center):** Two-tiered octagonal ivory-marble basin with scalloped rim, sparkling turquoise water surface, central golden brass finial, and subtle rising water-arc droplets (instanced/particle). Serves as both a visual anchor and a mid-courtyard cover ring for juking pursuers.
- **Mosaic Compass Floor:** Radial sunburst cobblestone pattern inlaid in cream sandstone, terracotta, and cobalt tiles — lines of continuity naturally draw the eye from spawn alcoves toward the fountain and outward to the four corner climb staircases.
- **Escape Pockets & Colonnade Alcoves:** Four symmetrical corner garden clusters built from sculpted emerald hedge planters, cypress trees, and stacked `crate`/`barrel` supply nooks. Perimeter recessed arches lined with `arenaColumn` create quick-break-LOS (line-of-sight) running lanes around the outer courtyard.

### Tier 1 — Terracotta Battlements & Corner Pavilions (`Y = 2.8m – 3.2m`)
- **Elevated Rampart Ring:** Continuous wide stone walkways (`~3.5–4.0m` wide for smooth mobile movement) ringing the citadel, broken by rhythmic sandstone crenellations (merlons) that offer crouch/peek cover without blocking panoramic sightlines.
- **Four Corner Watch-Pavilions:** Open-sided stone loggias topped with bright **Mediterranean terracotta pitched roofs** (`#d96b43`) and brass finials. Two diagonal corners fly **Royal Crimson** `arenaBanner` pairs; the opposite diagonal flies **Royal Cobalt** `arenaBanner` pairs — instant spatial orientation during frantic chases.
- **Vertical Climb Telegraphs:**
  - **Stone Grand Stairs:** Wide sandstone steps with warm terracotta side-trim and glowing brass post-lanterns marking the entry base (visual "climb here" beacon).
  - **Wooden Sprint Ramps:** Angled cedar timber ramps connecting courtyard flanks to mid-wall balconies, accented with crimson cloth pennants.

### Tier 2 — The Crown Rotunda & Wooden Sky-Bridges (`Y = 5.8m – 6.5m`)
- **Hero Silhouette Landmark — The Royal Crown Dais:** An open, airy 8-column sunlit rotunda (built with scaled `arenaColumn` pillars supporting a scalloped terracotta-and-gold open ring cornice) perched above the arena axis or primary citadel bastion, housing the gilded **`trophy`** monument at its focal pedestal.
- **Wooden Sky-Bridges:** Two to four arched **weathered cedar plank sky-bridges** spanning between the Tier 2 Crown Dais and corner lookout towers. Features timber guard-posts, sagging crimson rope-and-banner accents, and warm glowing brass lanterns at each bridgehead.
- **Visual Risk-Reward Cue:** Because Tier 2 sits open against the `#7dd3fc` azure sky with warm gold lighting, whoever holds the Crown up high is immediately legible as a heroic silhouette from everywhere on the map — inviting dramatic vertical pursuits.

---

## 5. Real 3D GLB Props (`MODEL_PATHS`) & Environmental Storytelling

All 5 specified GLB assets from `MODEL_PATHS` are integrated as intentional architectural and narrative props (never randomly scattered; always grouped in deliberate clusters of 2–3 with consistent ground contact and scale):

| `MODEL_PATHS` Key | Architectural / Storytelling Role | Placement Zones | Visual Cohesion Rule |
| :--- | :--- | :--- | :--- |
| `arenaColumn` | Structural colonnade pillars, Tier 0 arcade alcoves, Tier 2 Crown Rotunda ring | Perimeter courtyard arches (8–12x), Crown Rotunda (6–8x) | Tint/multiply or ensure albedo sits in ivory sandstone range (`#f3e6cf`), grounded on stone plinths (zero floating bases) |
| `arenaBanner` | Royal heraldry & quadrant color-coding (Crimson vs Cobalt) | Flanking Tier 1 pavilion arches, staircase entries, Tier 2 bridgeheads | Paired symmetrically on doorways/arches to frame climb routes; distinct crimson/cobalt accents for instant orientation |
| `crate` | Royal tournament supply caches & tactical waist-high cover | Courtyard garden corners, beneath staircases, Tier 1 rampart supply nooks | Grouped in L-shapes or 2-stack + 1-offset clusters with `barrel` to create believable juke/escape pockets |
| `barrel` | Courtyard wine/festival kegs & flank cover | Paired with `crate` near colonnade alcoves and ramp bases | Slight yaw variation (`±25°`) for handcrafted charm; never obstructs stairways or jump-pad trajectories |
| `trophy` | Sacred Royal Crown-Keeper Monument | Centered on Tier 2 Crown Dais pedestal (elevated hero prop, optional subtle slow Y-rotation or golden spotlight bath) | Framed by `arenaColumn` ring + warm `#fbbf24` PointLight so it gleams as the citadel's ultimate visual prize |

**Environmental Storytelling Micro-Vignettes:**
- *Royal Festival Courtyard:* Strings of small crimson/cobalt triangular pennants (low-poly instanced quads) draped between corner pavilions and sky-bridge posts give the arena a lively tournament-day atmosphere.
- *Sunlit Terraced Gardens:* Stone planter boxes brimming with sculpted emerald hedges and tapered cypress trees soften the fortress geometry and establish clear sightline dividers.
- *Warm Brass Lanterns:* Mounted at every stair entry, pavilion arch, and bridgehead — their warm `#fbbf24` emissive cores act as natural navigational breadcrumbs guiding players upward.

---

## 6. Procedural PBR `CanvasTexture` Specifications

To stay lightweight and load instantaneously on mobile without large external texture downloads, all architectural surfaces use **cached procedural PBR `CanvasTexture`** sets (`256x256` or `512x512`, `RepeatWrapping`, anisotropic filtering capped at `4`):

| Texture Asset ID (`[category]_[name]_[variant]_[size]`) | Res | Maps Generated | Visual Recipe |
| :--- | :--- | :--- | :--- |
| `env_sandstone_ashlar_512` | `512²` | Albedo (`sRGB`), Bump, Roughness | Staggered Mediterranean limestone blocks (`#f3e6cf` / `#e8d5b7`), warm recessed mortar lines (`#c4ae8c`), subtle sunlit edge bevels, low-frequency sponge grain (never noisy). |
| `env_courtyard_mosaic_512` | `512²` | Albedo (`sRGB`), Roughness | Geometric royal diamond-and-border flagstones in ivory, warm ochre, and muted cobalt inlays; crisp grout lines for ground-speed motion cues. |
| `env_terracotta_tiles_256` | `256²` | Albedo (`sRGB`), Bump | Overlapping scalloped Spanish/Mediterranean barrel roof tiles (`#d96b43` with `#b8502c` overlap shadow and `#f09a75` sun-kissed ridges). |
| `env_cedar_planks_256` | `256²` | Albedo (`sRGB`), Bump, Roughness | Parallel weathered cedar boards (`#a66e3f`), darker plank seams, subtle wood grain streaks, iron nail dots at plank ends for sky-bridges & ramps. |
| `env_foliage_cypress_256` | `256²` | Albedo (`sRGB`), Bump | Painterly overlapping emerald leaf tufts (`#22a06b` / `#15734b` / `#4ade80` sunlit tips) — stylized Wind Waker / Odyssey feel, zero photorealistic noise. |
| `env_water_fountain_256` | `256²` | Albedo (`sRGB`), Bump (UV-scrolled) | Bright turquoise gradient (`#22d3ee` -> `#0891b2`) with soft stylized caustic rings and white foam highlights; animate `offset.x/y` smoothly via clamped `dt`. |

---

## 7. Instancing & 60 FPS Mobile Performance Budget

| Instanced Group (`InstancedMesh`) | Target Count | Material | Shadow |
| :--- | :--- | :--- | :--- |
| Battlement Merlons & Stone Trim | 48–64 | `MeshStandardMaterial` (`env_sandstone_ashlar_512`) | Cast & Receive |
| Cypress Trees (trunk + 2-tier stylized cone/ellipsoid canopy) | 12–16 | `MeshStandardMaterial` (`env_foliage_cypress_256`) | Cast |
| Hedge Planter Blocks & Stone Borders | 16–24 | `MeshStandardMaterial` | Receive |
| Glowing Brass Lanterns (housing + emissive core) | 16–24 | `MeshStandardMaterial` (brass + `#fbbf24` emissive) | None |
| Sky-Bridge Planks & Guard Posts | 32–48 | `MeshStandardMaterial` (`env_cedar_planks_256`) | Cast & Receive |
| Festival Pennant Flags | 24–36 | `MeshStandardMaterial` (vertex/instance color crimson & cobalt) | None |

- **Total Arena Draw-Call Budget:** ≤ 45 draw calls for static + instanced environment (excluding players/VFX).
- **Material Rule:** 100% `MeshStandardMaterial` (shared/cached material instances per texture set). **ZERO `MeshBasicMaterial`**.
- **Geometry Discipline:** Reuse shared `BufferGeometry` instances across all instanced meshes; dispose cleanly on arena unmount.

---

## 8. Cross-Department Handoffs & Visual QA Checklist

- **To `level-designer`:** Ensure Tier 1 walkways (`≥ 3.5m` wide) and Tier 2 sky-bridges (`≥ 2.4m` wide) accommodate third-person camera clearance without clipping into terracotta roof eaves or `arenaColumn` capitals. Keep the central Starlight Fountain rim jumpable or cleanly navigable.
- **To `technical-artist`:** Implement the 6 procedural `CanvasTexture` generators with proper `SRGBColorSpace` on albedo maps, UV-scroll the fountain water texture frame-rate independently (`dt`), and enforce `1024x1024` shadow frustum tuning on the single `DirectionalLight`.
- **To `audio-director`:** Visual mood is *sunlit, festive Mediterranean tournament* — bright open-air courtyard acoustics, gentle water fountain sparkle at Tier 0, breezy sky-height openness at Tier 2.
- **Live Screenshot QA Checklist (before sign-off):**
  1. Zero floating props (`arenaColumn`, `crate`, `barrel`, `trophy`, `arenaBanner`, cypress planters all grounded flush).
  2. Immediate 3-tier vertical readability from default spawn camera (courtyard -> terracotta battlements -> golden Crown Dais & sky-bridges visible in one frame).
  3. Bright `#7dd3fc` azure sky open above perimeter crenellations (no enclosed box walls).
  4. Crisp diagonal sun shadows + warm/cool bounce contrast (no pitch-black crevices or blown-out white sandstone).
  5. Players and the Golden Crown maintain clear silhouette contrast across all 3 tiers.
