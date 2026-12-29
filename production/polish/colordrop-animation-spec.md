# Technical Art Spec: Color Drop ("Renk & Sembol Düşüşü") Animation, VFX & Audio Overhaul

**Project:** SNIPER'S GATE (`three@^0.170.0`, `@react-three/fiber@^9.0.0`, `@react-three/drei@^10.0.0`)
**Scope:** `src/modes/colorDrop/ColorDropScene.tsx`, `src/modes/colorDrop/colorDropStore.ts`, `src/modes/colorDrop/ColorDropHUD.tsx`, `src/modes/PartyHumanAvatar.tsx`, `src/index.css`
**Status:** Implementation-Ready Technical Art Spec

---

## 1. Local Player Indicator (Overhead Chevron + `SEN` Tag)

### Removal of Ground Torus Ring
- **Remove** the 2-mesh ground `<torusGeometry>` ring in `PartyHumanAvatar.tsx` (`L342–359`) for Color Drop.
- Replace/extend the prop interface on `PartyHumanAvatar`:
  - Add `localIndicator?: 'none' | 'overhead_chevron'` (default `'none'`; Color Drop passes `localIndicator="overhead_chevron"` and `highlightLocalRing={false}`).
  - *Note:* `CrownScene.tsx` currently passes `highlightLocalRing={isHolder}`. Keeping `highlightLocalRing` separate avoids breaking Crown Mode while completely eliminating the ground ring in Color Drop.

### Overhead Indicator Geometry & Layout
- **Zero DOM `<Html>`:** Render as a single `@react-three/drei` `<Billboard follow>` plane using one pre-baked `256×256` `THREE.CanvasTexture` (1 draw call total, zero DOM reflow).
- **Vertical Stacking (World Space relative to avatar root):**
  - Mixamo avatar height: `1.82 m`
  - `HatAttachment`: `y ≈ 1.78 m`
  - `PlayerNameTag`: `y = 2.22 m` (plane `1.65 × 0.36 m`, top edge at `y = 2.40 m`)
  - **Overhead Local Indicator:** base `y = 2.74 m` (plane `0.76 × 0.76 m`, bottom tip clears `PlayerNameTag` by `~0.16 m`).
- **CanvasTexture Layout (`256×256`, transparent background):**
  - Top capsule pill (`y: 26..106`, `w: 156`, `r: 22`): dark ink border (`#111318`, `10px`), high-contrast fill (`#facc15` default; parameterized via `indicatorAccent` prop for Art Director tuning), bold centered label `SEN` (`900 48px "Barlow Condensed", "Rubik", sans-serif`, `#111318`).
  - Bottom downward pointer chevron `▼` (`y: 122..224`, centered at `x = 128`, width `88px`, height `82px`, `lineJoin = 'round'`): same fill (`#facc15`) with thick `#111318` (`10px`) outer stroke + subtle inner white highlight edge (`3px`, `rgba(255,255,255,0.65)`) so it pops against all 6 tile colors (`red`, `blue`, `yellow`, `green`, `purple`, `orange`) and dark studio walls.
- **Material Settings:**
  - `meshBasicMaterial` (or `meshStandardMaterial` with `emissiveMap` + `toneMapped={false}`) with `transparent: true`, `depthWrite: false`, `fog: false`, `toneMapped: false` so lighting shadows never muddy readability.
  - Dispose `CanvasTexture` on unmount (`useEffect(() => () => tex.dispose(), [tex])`).

### Frame-Rate Independent Bobbing & Visibility
- Driven in `useFrame(({ clock }) => ...)` via a `ref` on the `<Billboard>` child `<mesh>` (zero React re-renders):
  - **Vertical bob:** `y = 2.74 + Math.sin(t * 4.2) * 0.11` (`±0.11 m`, `1.50 s` period).
  - **Subtle squash/pulse at trough (pointing down):** `s = 1.0 + 0.05 * Math.sin(t * 4.2 - Math.PI / 2)` applied to `mesh.scale.setScalar(s)`.
- **Hide Condition:** Render only when `isLocal && alive && y > -0.5` (disappears cleanly the moment the local player drops into the pit).

---

## 2. Tile Fall & Vanish

### Runtime Fields per `GridTile` (or Ref Array)
Extend tile runtime state with:
```ts
state: 'rising' | 'solid' | 'shaking' | 'falling' | 'vanished';
fallY: number;      // 0 when solid
fallVelY: number;   // m/s, vertical velocity
tiltX: number;      // rad
tiltZ: number;      // rad
angVelX: number;    // rad/s
angVelZ: number;    // rad/s
scale: number;      // 0.01..1.0
opacity: number;    // 0.0..1.0
visible: boolean;   // false when vanished
```

### Exact Physics, Tumble & Vanish Curves
1. **On `shaking -> falling` transition (`phaseTimer <= 0`):**
   - `fallVelY = -1.8` (crisp initial drop kick)
   - `angVelX = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.6)` (`1.2–2.8 rad/s`)
   - `angVelZ = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.6)` (`1.2–2.8 rad/s`)
2. **Per-Frame Integration (`state === 'falling'`, clamped `dt = Math.min(rawDelta, 0.05)`):**
   - **Gravity:** `fallVelY -= 38.0 * dt`
   - **Position:** `fallY += fallVelY * dt` (reaches `y = -9.0` in `~0.64 s` — weighty, snappy drop)
   - **Tumble:** `tiltX = clamp(tiltX + angVelX * dt, -1.35, 1.35)` and `tiltZ = clamp(tiltZ + angVelZ * dt, -1.35, 1.35)`
3. **Fade & Shrink Window:**
   - `Y_FADE_START = -2.2` (tile stays 100% solid & full-scale for the first `2.2 m` so the opening pit reads sharply)
   - `Y_VANISH = -9.0` (hard vanish threshold, well clear of camera sightline into the pit)
   - Normalized progress: `u = THREE.MathUtils.clamp((-fallY - 2.2) / (9.0 - 2.2), 0, 1)`
   - **Scale-shrink (`easeInQuad`):** `scale = Math.max(0.01, 1.0 - 0.85 * u * u)` (`1.0 -> 0.15`)
   - **Opacity fade (`easeInCubic`):** `opacity = 1.0 - u * u * u` (`1.0 -> 0.0`)
4. **Hard Vanish Cutoff:**
   - When `fallY <= -9.0`:
     - `tile.state = 'vanished'`
     - `tile.visible = false` (`group.visible = false` in Three.js)
     - `tile.opacity = 0`
     - `tile.scale = 0.01`
     - Stop integrating this tile.
5. **Three.js Material Transparency Guardrail:**
   - Do **not** leave `transparent = true` on solid floor tiles (avoids depth-sorting artifacts with characters/shadows).
   - Flip `mat.transparent = true; mat.depthWrite = false; mat.needsUpdate = true` **once** when a tile crosses `fallY < -2.2`, and restore `mat.transparent = false; mat.depthWrite = true; mat.opacity = 1; mat.needsUpdate = true` **once** when resetting for `'rising'`. Never set `needsUpdate = true` every frame.

---

## 3. Wave-by-Wave Cascading Tile Rise + Ascending Audio

### State Machine Addition
- Add `'rising'` to `WavePhase` (`'round_countdown' | 'rising' | 'running' | 'shaking' | 'dropped'`).
- Triggered on **every new wave** (`beginNextWave`) and at the **start of every new round** (`startNextRound` / `initMatch`).

### Diagonal Wave Choreography (`6×6` Grid)
- **Band Index:** `band = tile.row + tile.col` (`0..10`, **11 diagonal wave bands** sweeping cleanly from back-left `(0,0)` to front-right `(5,5)`).
- **Timings:**
  - `BAND_STAGGER = 0.055 s` (`55 ms` per band; total stagger span = `10 × 0.055 = 0.55 s`)
  - `TILE_RISE_DUR = 0.36 s`
  - `TOTAL_RISE_DUR = 0.95 s` (`0.55 + 0.36 = 0.91 s` + `0.04 s` settle buffer)
- **Easing Curve (`easeOutBack`, `c1 = 1.45`):**
  ```ts
  export function easeOutBack(t: number, c1 = 1.45): number {
    const x = Math.max(0, Math.min(1, t));
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
  ```
  - Peak overshoot is `~7.5%` (`+0.31 m` above `y = 0` from `Y_RISE_START = -4.2 m`) — juicy spring bounce without swallowing standing avatars.
- **Two Tile Behaviors During `'rising'`:**
  - **Previously fallen/vanished tiles (`wasFallen = true`):**
    - Before `elapsed >= band * 0.055`: `visible = false`, `fallY = -4.2`.
    - Active (`t = clamp((elapsed - band * 0.055) / 0.36, 0, 1)`):
      - `visible = true`, `opacity = 1.0`, `tiltX = 0`, `tiltZ = 0`
      - `fallY = THREE.MathUtils.lerp(-4.2, 0, easeOutBack(t, 1.45))`
      - `scale = THREE.MathUtils.lerp(0.65, 1.0, Math.min(1, t * 2.2))`
  - **Previously solid safe tiles (`wasFallen = false`):**
    - Stay `visible = true` (floor remains solid under surviving players!).
    - When their diagonal band passes (`t ∈ [0, 1]` over `0.24 s`), perform a crisp ripple hop:
      - `fallY = Math.sin(t * Math.PI) * 0.22`
      - `scale = 1.0 + Math.sin(t * Math.PI) * 0.04`
- **Floor Collision Safety:** While `wavePhase === 'rising'`, treat `hasFloor = true` for all alive players inside arena bounds so nobody falls through an incoming tile mid-cascade.

### Ascending Audio Ticks
- Fire **1 SFX tick per diagonal band** (`band = 0..10`, 11 ticks total) the exact frame `elapsed >= band * 0.055` (tracked via `lastPlayedRiseBandRef`).
- **Why 1 per band (55 ms gap) instead of 1 per tile:** `AudioManager.tryPlayCachedSfx` enforces `minGapMs = 35 ms` for `pop` and `45 ms` for `ui_click`. A `55 ms` band stagger clears both cooldowns cleanly with zero dropped ticks and low voice polyphony (`≤ 4`).
- **Exact Pitch & Volume Escalation (within `AudioManager`'s `[0.4, 2.2]` rate clamp):**
  - `playbackRate = 0.78 + (band / 10) * 0.82` (linear musical sweep `0.78× -> 1.60×`)
  - `volume = 0.42 + (band / 10) * 0.14` (`0.42 -> 0.56`)
  - Call: `audioManager.playSfx('pop', volume, playbackRate, 0)` (**`pitchJitter = 0`** so the ascending staircase stays crisp and intentional).
  - **Completion Chime (`elapsed >= 0.91 s`, once):** `audioManager.playSfx('ability_ready', 0.48, 1.15, 0)` as tiles lock flat into `y = 0` and `wavePhase` transitions to `'running'`.

---

## 4. New Round Announcement & 3-2-1 Countdown

### Store State Additions (`colorDropStore.ts`)
- Add `wavePhase: 'round_countdown'` and `roundCountdownLeft: number` (starts at `3.00 s` on `startNextRound()`).
- Add `goStampUntil: number` (timestamp for the `0.55 s` non-blocking `BAŞLA!` stamp after countdown hits `0`).
- **Round 1 vs Round 2/3:** Round 1 already follows the global `IntroOverlay` 5s countdown, so `initMatch` can trigger `'rising'` (`0.95 s`) directly into `'running'`; **`startNextRound()` (Round 2 -> Round 3)** enters `'round_countdown'` (`3.00 s`).

### Exact Round Transition Timeline (`3.00 s` Total)

| Time (`t` from round start) | Visual (HUD + 3D) | Audio (`audioManager.playSfx`) | Gameplay State |
| :--- | :--- | :--- | :--- |
| **`0.00 s`** | Center arcade ribbon slams in (`.chaos-hero-reveal`): badge `YENİ RAUND` (or `FİNAL RAUNDU!` if `round === totalRounds`), title `RAUND {round} / {totalRounds}`, ability pill `{localAbility.shortLabel}`. Jumbotron displays `RAUND {round}` + `HAZIRLAN!` (target hidden to prevent pre-camping). **Diagonal Tile Rise (`0.95 s`) runs simultaneously.** | `intro_riser` (`vol 0.55`, `rate 1.05`, `jitter 0`) + 11 ascending `pop` ticks (`0.00–0.55 s`) | Players reset to spawn ring (`r = 3.8`), movement locked, `idle` anim. |
| **`0.90 s`** | Big center numeral **`3`** pops (`.chaos-count-pop`, `#ffffff`, `4px #111318` stroke). | `countdown_tick` (`vol 0.72`, `rate 0.95`, `jitter 0`) | Movement locked. |
| **`1.60 s`** | Big center numeral **`2`** pops (`.chaos-count-pop`, `#facc15`). | `countdown_tick` (`vol 0.78`, `rate 1.05`, `jitter 0`) | Movement locked. |
| **`2.30 s`** | Big center numeral **`1`** pops (`.chaos-count-pop`, `#f97316`). | `countdown_tick` (`vol 0.85`, `rate 1.18`, `jitter 0`) | Movement locked. |
| **`3.00 s`** | Ribbon exits; **`BAŞLA!`** arcade stamp pops (`0.55 s`, `#22c55e`, `pointer-events: none`). Jumbotron reveals Wave 1 target. Confetti/sparkle burst at `[0, 1.5, 0]`. | `countdown_go` (`vol 0.85`, `rate 1.0`, `jitter 0`) | `wavePhase = 'running'`, movement & timers active. |

- **Tempo:** `0.70 s` per countdown beat (`3 -> 2 -> 1 -> BAŞLA!`) keeps party-game pacing snappy while giving clear visual + audio separation between rounds.
- **HUD Styling:** Reuse existing `arcadeSticker`, `CREAM`, `INK`, `UI_FONT_DISPLAY`, `.chaos-hero-reveal`, and `.chaos-count-pop` from `src/ui/uiTheme.ts` and `src/index.css` (flex-centered wrapper so CSS `transform` animations never offset the ribbon).

---

## 5. Performance Budgets & Technical Guardrails

| Category | Current Baseline | Post-Overhaul Target | Notes / Trade-Offs |
| :--- | :--- | :--- | :--- |
| **Local Indicator Draw Calls** | 2 meshes (2× `torusGeometry`) | **1 mesh** (`Billboard` plane) | **-1 draw call**; `1 × 256×256` `CanvasTexture` (`256 KB` VRAM). |
| **Falling Tile Draw Calls** | 36 constant (never hidden) | **3–8** after `0.64 s` drop | Setting `visible = false` at `fallY <= -9.0` culls up to **33 draw calls/wave**. |
| **Audio Voice Polyphony** | 1 (`tile_drop`) | ≤ **4** peak during `0.55 s` rise | 11 `pop` ticks at `55 ms` spacing; clears `AudioManager`'s `35 ms` `pop` throttle. |
| **HUD Countdown Cost** | N/A | **0 ms** layout reflow | GPU-composited CSS `transform`/`opacity` only. |
| **Tile Animation React Cost** | 60fps full scene re-render (`setState({ tiles })` in `useFrame`) | **Phase-transition re-renders only** (recommended) | Mutate per-tile `group`/`material` refs directly in `useFrame` during `shaking`, `falling`, and `rising` to eliminate 60fps React reconciliation overhead. |
