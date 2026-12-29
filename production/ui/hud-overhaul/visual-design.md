# SNIPER'S GATE — HUD Visual Design Specification (Anti-AI Overhaul)

> **Owner:** Art Director (`team-ui`)  
> **Status:** Production Spec (Supersedes v28 Frosted-Glass HUD)  
> **Scope:** Sniper vs Runners HUD, Giant Table Sumo HUD, Color & Symbol Drop HUD, Mode Intro Lower-Thirds, Round Countdown (`3-2-1`)

---

## 1. Visual Diagnosis & The Anti-AI Manifesto

### Why v28 Looked "AI-Generated" (Evidence Audit)
Inspection of `v28_hud_sniper.png`, `v28_hud_runner.png`, `v28_hud_sumo.png`, and `v28_hud_colordrop.png` reveals five textbook "LLM SaaS dashboard" anti-patterns:
1. **Uniform Frosted-Glass Pills:** Every widget across all 3 modes uses identical translucent dark slate (`rgba(15, 23, 42, 0.72)`), `backdrop-filter: blur()`, and `border-radius: 999px` / `16px`.
2. **Soft Neon Aura Halos:** Action buttons (`YUMRUK`, `ATIL`, `ZIPLA`, `İT / VUR`) and top scorebars rely on diffused outer `box-shadow: 0 0 18px ...` glows that clash violently with bright daylight and colorful toy/party 3D arenas.
3. **SaaS Toast & Modal Widgets:** Top-left ability cards (`AĞIR SIKLET`, `EKRAN KARIŞTIRICI`) look like web notification toasts; bottom-left control bars look like web-app `<kbd>` shortcut modals.
4. **Zero Genre Differentiation:** A tense tactical sniper duel and a chaotic Fall Guys–style sumo party share the exact same generic dark-UI chrome.
5. **Weak Figure-Ground Craft:** Blurry dark pills float awkwardly over bright Mediterranean sky (Sniper) and warm wooden toy rooms (Runner) instead of integrating crisply with the 3D scene.

### Hard Bans (Global — Zero Exceptions)
The following CSS patterns are **strictly prohibited** in all gameplay HUDs, intro overlays, and countdowns:
- `backdrop-filter: blur(...)` / `-webkit-backdrop-filter`
- `border-radius: 999px` / `9999px` on HUD panels, scoreboards, or info boxes (circular arcade push-buttons are allowed ONLY with thick solid ink borders and hard 3D bottom lips)
- Diffused neon outer glows (`box-shadow: 0 0 [blur > 0]px ...` on HUD chrome)
- Translucent dark-navy SaaS glass cards (`rgba(15, 23, 42, 0.5–0.8)`)
- Boxed `<kbd>` shortcut panels wrapping bottom-left controls

### Visual Design Strategy: Two Handcrafted Game Identities
Per **Gestalt Figure-Ground** and **Genre-Appropriate Affordance**, SNIPER'S GATE splits its HUD into two unmistakable video-game languages:
1. **Language A — Tactical Shooter (`Sniper vs Runners`):** Inspired by *CS2*, *Valorant*, and *Mirror's Edge*. Borderless floating typography with tight crisp drop-shadows + razor-sharp solid matte ink plates (`#141619`), 45° chamfered edges, and flat segmented telemetry.
2. **Language B — Arcade Party (`Sumo` & `Color Drop`):** Inspired by *Fall Guys*, *Splatoon*, *Mario Party*, and *Street Fighter 6*. Opaque cream (`#FFFDF5`) and punchy saturated color-blocked comic stickers, bold `3px solid #111318` ink outlines, zero-blur hard offset shadows (`0 4px 0 #111318`), dynamic `-5deg` tilt, and chunky 3D arcade push-buttons with thick bottom lips.

---

## 2. Typography & Font Loading

Update `index.html` Google Fonts link to include **`Barlow Condensed`** (full Turkish glyph support: `Ç Ğ İ Ö Ş Ü ç ğ ı ö ş ü`) alongside the existing **`Rubik`** and **`Plus Jakarta Sans`**:

```html
<link
  href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,700;1,800&family=Plus+Jakarta+Sans:wght@600;700;800&family=Rubik:ital,wght@0,600;0,700;0,800;0,900;1,800;1,900&display=swap"
  rel="stylesheet"
/>
```

| Role | Tactical Shooter (Lang A) | Arcade Party (Lang B) |
| :--- | :--- | :--- |
| **Primary Display / Numerals** | `'Barlow Condensed', sans-serif` (800, `font-variant-numeric: tabular-nums`, uppercase) | `'Rubik', sans-serif` (900, italic optional on headers, `tabular-nums`, uppercase) |
| **Labels / Secondary** | `'Plus Jakarta Sans', sans-serif` (700, `letter-spacing: 0.08em`, uppercase) | `'Rubik', sans-serif` (700–800, `letter-spacing: 0.03em`) |
| **Legibility Treatment** | Crisp hard drop-shadow: `text-shadow: 0 2px 0 rgba(10, 12, 15, 0.9), 0 0 2px rgba(10, 12, 15, 0.6);` | Hard comic outline + drop: `-webkit-text-stroke: 2px #111318; paint-order: stroke fill; text-shadow: 0 3px 0 #111318;` (on display numerals & colored buttons) |

---

## 3. Visual Language A — Tactical Shooter HUD (`Sniper vs Runners`)

### 3.1 Exact CSS Design Tokens
```css
:root {
  /* Surfaces (100% opaque or near-solid matte — NEVER blurred) */
  --tac-ink: #141619;
  --tac-ink-elevated: #1e2228;
  --tac-ink-border: #2f3640;
  --tac-ink-translucent: rgba(20, 22, 25, 0.92); /* only for subtle keycap chips */

  /* Typography */
  --tac-white: #f5f7fa;
  --tac-muted: #9aa5b4;
  --tac-dim: #647080;

  /* Role & Semantic Accents */
  --tac-sniper: #f5b82e;       /* Tactical Amber-Gold */
  --tac-sniper-dark: #a67408;
  --tac-runner: #00d1ff;       /* Mirror's Edge Signal Cyan */
  --tac-safe: #12e088;         /* Safe Gate / Healthy Emerald */
  --tac-warn: #f59e0b;         /* Low Ammo / Caution */
  --tac-danger: #ef3e4a;       /* Critical / Eliminated / Urgent Timer */

  /* Sharp Geometry & Shadows */
  --tac-radius: 2px;
  --tac-chamfer-sm: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  --tac-chamfer-md: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
  --tac-shadow-hard: 0 2px 0 rgba(10, 12, 15, 0.92);
  --tac-drop-float: drop-shadow(0 2px 0 rgba(10, 12, 15, 0.92));
}
```

### 3.2 Core Component Recipes
- **Matte Tactical Plate (`.tac-plate`):**
  ```css
  background: var(--tac-ink);
  border: 1px solid var(--tac-ink-border);
  border-radius: var(--tac-radius);
  box-shadow: 0 3px 0 rgba(10, 12, 15, 0.65); /* crisp grounded step, ZERO blur */
  ```
- **Role Accent Blade (`.tac-blade`):**
  ```css
  background: var(--tac-ink);
  border-left: 4px solid var(--role-accent); /* #F5B82E sniper | #00D1FF runner */
  clip-path: polygon(0 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
  padding: 5px 16px 5px 10px;
  ```
- **Floating Borderless Telemetry (`.tac-float`):**
  No background box, no border. Relies on high-value `#F5F7FA` type + `filter: drop-shadow(0 2px 0 rgba(10, 12, 15, 0.92))` + a crisp `2px` underline bar where grouping is needed.
- **Unobtrusive Top-Left Exit (`.tac-exit`):**
  No pill! Bare crisp floating button (`opacity: 0.78`, `opacity: 1` on hover): `[ESC]` in a razor-sharp `18px` matte ink square (`border: 1px solid #3c4450`, `border-radius: 2px`) + `MENÜ` in `11px` `Plus Jakarta Sans` 700 `#F5F7FA` with `var(--tac-shadow-hard)`.

### 3.3 Per-HUD Visual Blueprint — Sniper (`v28_hud_sniper.png` Overhaul)
1. **Top-Left Zone:**
   - Unobtrusive `.tac-exit` (`[ESC] MENÜ`) stacked or inline with a compact `.tac-blade` (`KULE // SNIPER`, `#F5B82E` left slash, `Barlow Condensed` 800 `13px`).
2. **Top-Center Match Strip:**
   - Solid matte `#141619` chamfered center clock block (`1:59` in `Barlow Condensed` 800 `30px` `#F5F7FA`, `border-bottom: 3px solid #F5B82E`).
   - Directly attached left/right sharp matte wings (height `38px`, `background: #1E2228`, `border-top: 1px solid #2F3640`):
     - Left wing: `AKTİF` (`9px` `#9AA5B4`) + `7` (`20px` `Barlow Condensed` `#F5F7FA`).
     - Right wing: `KAÇAN` (`9px` `#9AA5B4`) + `0` (`20px` `Barlow Condensed` `#12E088`).
   - Zero pill radius, zero outer glow. Under `0:15`, timer numeral + bottom bar snap to `#EF3E4A`.
3. **Bottom-Center Ammo Telemetry (Borderless Floating):**
   - **No container box.** Floats cleanly over the lower-center viewport with `filter: var(--tac-drop-float)`.
   - Top row: 5–10 razor-sharp vertical slanted bullet bars (`width: 5px; height: 16px; transform: skewX(-12deg);`): loaded = `#F5B82E`, spent = `rgba(245, 247, 250, 0.22)`, last round = `#EF3E4A`.
   - Bottom row (or inline right): Monumental `5` (`Barlow Condensed` 800 `40px` `#F5F7FA`) + `/ 10` (`22px` `#9AA5B4`).
   - Subtle `2px` horizontal base rule (`rgba(245, 247, 250, 0.35)`) anchors the readout visually without boxing it.
4. **Bottom-Left Keybind Strip (Borderless):**
   - **No dark box.** Single compact horizontal row of floating crisp micro-prompts (`11px` `#F5F7FA` with `var(--tac-shadow-hard)`).
   - Each key (`LMB`, `RMB`, `1-3`, `SHIFT`, `T`, `R`) sits in a tiny solid matte square (`background: #141619; border: 1px solid #3C4450; border-radius: 2px; padding: 1px 5px; color: #F5B82E` for primary fire, `#F5F7FA` for others). Hidden on touch devices.
5. **Bottom-Right Touch Toggle:**
   - Compact razor-sharp `.tac-plate` (`DOKUNMATİK`, `10px` `Plus Jakarta Sans` 800, `padding: 6px 10px`, `border-radius: 2px`). Active state swaps to `background: #F5B82E; color: #141619;`.

### 3.4 Per-HUD Visual Blueprint — Runner (`v28_hud_runner.png` Overhaul)
1. **Top-Left Zone:**
   - Identical unobtrusive `.tac-exit` + `.tac-blade` (`KAÇAK // RUNNER`, `#00D1FF` left slash).
2. **Top-Center Match Strip:**
   - Identical matte chamfered clock (`border-bottom: 3px solid #00D1FF`) + `AKTİF` & `KAÇAN` wings + third right-hand matte block for **`SAFE GATE`** (`93M` in `Barlow Condensed` 800 `24px` `#12E088` with a crisp `▸` chevron).
3. **Bottom-Center Health & Stance Telemetry (Borderless Floating):**
   - **No glass pill.** Floats cleanly above the bottom edge with `filter: var(--tac-drop-float)`.
   - Left: Flat segmented skewed health bars (`width: 34px; height: 10px; transform: skewX(-14deg); border: 1px solid #141619;`) — healthy `#12E088`, injured `#F59E0B`, critical `#EF3E4A`, empty `rgba(20, 22, 25, 0.55)`.
   - Center: Crisp `SAĞLIKLI` label (`Barlow Condensed` 800 `16px` `#F5F7FA`).
   - Divider: Slanted `2px` hairline (`transform: skewX(-14deg); background: rgba(245, 247, 250, 0.4)`).
   - Right: Crisp flat stance silhouette icon + `AYAKTA` / `EĞİL` / `YAT` in `#00D1FF`.
4. **Bottom-Left & Bottom-Right:**
   - Identical borderless keybind strip (`WASD`, `SHIFT`, `SPACE`, `C`, `Z`, `E`, `G`) and sharp `DOKUNMATİK` button.

---

## 4. Visual Language B — Arcade Party HUD (`Sumo` & `Color Drop`)

### 4.1 Exact CSS Design Tokens
```css
:root {
  /* Ink & Opaque Sticker Surfaces */
  --arc-ink: #111318;           /* Universal comic outline & hard shadow */
  --arc-cream: #fffdf5;         /* Primary warm sticker card face */
  --arc-cream-shade: #ebe4d1;   /* Subtle recessed panel strip */
  --arc-navy: #1b2234;          /* 100% opaque dark game-show plate */

  /* Punchy Saturated Arcade Accents (Face + 3D Bottom Lip) */
  --arc-gold: #ffd426;
  --arc-gold-lip: #c49000;

  --arc-red: #ff4b33;           /* Primary Action: YUMRUK */
  --arc-red-lip: #b52010;

  --arc-cyan: #1ec8ff;          /* Dash / Floor Count */
  --arc-cyan-lip: #007eb0;

  --arc-lime: #2ee66b;          /* Jump / Alive Count */
  --arc-lime-lip: #129940;

  --arc-purple: #9b51ff;        /* Special Ability: E */
  --arc-purple-lip: #5f1ec2;

  --arc-pink: #ff3b8d;          /* Color Drop Primary Push: İT / VUR */
  --arc-pink-lip: #b01256;

  /* Color Drop Target Swatches (Matched to 3D Arena Tiles) */
  --tile-mavi: #2d8cff;
  --tile-kirmizi: #ff4949;
  --tile-yesil: #2bd968;
  --tile-sari: #ffd92e;
  --tile-turuncu: #ff8a1e;
  --tile-mor: #a855f7;

  /* Comic Outline, Hard Offset Shadows (ZERO BLUR) & Tilt */
  --arc-border: 3px solid #111318;
  --arc-shadow-sm: 0 3px 0 #111318;
  --arc-shadow-md: 0 4px 0 #111318;
  --arc-shadow-lg: 0 6px 0 #111318;
  --arc-tilt: skewX(-5deg);
  --arc-untilt: skewX(5deg);
  --arc-radius: 10px;
}
```

### 4.2 Core Component Recipes
- **Opaque Arcade Sticker Plate (`.arc-sticker`):**
  ```css
  background: var(--arc-cream);
  color: var(--arc-ink);
  border: var(--arc-border);
  border-radius: var(--arc-radius);
  box-shadow: var(--arc-shadow-md);
  transform: var(--arc-tilt);
  ```
  *(Note: Inner text may stay slightly italic/tilted for kinetic energy or wrap in `.arc-untilt` for multi-line body copy like ability descriptions.)*
- **Chunky Arcade Menu Button (`.arc-menu-btn`):**
  ```css
  background: var(--arc-cream);
  color: var(--arc-ink);
  border: 3px solid var(--arc-ink);
  border-bottom-width: 6px;
  border-radius: 10px;
  font-family: 'Rubik', sans-serif;
  font-weight: 800;
  transition: transform 80ms ease, border-bottom-width 80ms ease;
  ```
  On `:active`: `transform: translateY(3px); border-bottom-width: 3px;`
- **3D Arcade Push-Button Anatomy (`.arc-push-btn`):**
  Replaces the glowing neon circles in Sumo & Color Drop with physical arcade cabinet buttons:
  ```css
  position: relative;
  border-radius: 50%; /* or 18px chunky squircle for rectangular actions */
  background: var(--btn-face);
  border: 3px solid var(--arc-ink);
  box-shadow:
    inset 0 -6px 0 var(--btn-lip),       /* thick 3D colored lower bevel */
    inset 0 4px 0 rgba(255, 255, 255, 0.35), /* crisp comic top rim highlight */
    0 5px 0 var(--arc-ink);              /* hard ink drop shadow, ZERO blur */
  color: #ffffff;
  font-family: 'Rubik', sans-serif;
  font-weight: 900;
  text-shadow: 0 2px 0 var(--arc-ink);
  transition: transform 70ms ease, box-shadow 70ms ease;
  ```
  - **Pressed / `:active` state:**
    ```css
    transform: translateY(4px);
    box-shadow:
      inset 0 -2px 0 var(--btn-lip),
      inset 0 2px 0 rgba(255, 255, 255, 0.2),
      0 1px 0 var(--arc-ink);
    ```
  - **Cooldown state:** Desaturated `#586070` face, `#363C48` lip, solid opaque vertical fill curtain or bold countdown numeral (`3.2`) in `#FFFDF5` — no blurry glows.
  - **Keycap Stamp:** Small solid `#FFFDF5` badge (`border: 2px solid #111318`, `box-shadow: 0 2px 0 #111318`, `color: #111318`, `Rubik` 900 `11px`) pinned to the top-right rim of `[E]` ability buttons.

### 4.3 Per-HUD Visual Blueprint — Giant Table Sumo (`v28_hud_sumo.png` Overhaul)
1. **Top-Left Zone:**
   - Compact `.arc-menu-btn` (`← MENÜ` + tiny `#111318` `ESC` badge).
   - **Ability Sticker Card** (replaces SaaS toast): Opaque `#FFFDF5` card (`border: 3px solid #111318; box-shadow: 0 4px 0 #111318; border-radius: 10px; max-width: 230px;`).
     - Top header strip: Solid `#FFD426` (or `#9B51FF` with white text) separated by `2px solid #111318`, title `AĞIR SIKLET` (`Rubik` 900 `12px`) + chunky `[E]` keycap stamped right.
     - Body strip: `#FFFDF5` with `#111318` `11px` `Rubik` 600 description (`4 sn 3x ağırlık: kimse itemez, vurduğunu uçurursun!`).
2. **Top-Center Game-Show Scoreboard Banner:**
   - Skewed `-5deg` segmented opaque ribbon (`border: 3px solid #111318; box-shadow: 0 5px 0 #111318; border-radius: 10px; overflow: hidden; display: flex;`):
     - Block 1 (`#FFD426` bg, `#111318` text): `RAUND` (`9px` 800) / **`1/3`** (`22px` 900).
     - Block 2 (`#FFFDF5` bg, `#111318` text, `border-left: 3px solid #111318`): `AYAKTA` (`9px` `#5A6270`) / **`6/6`** (`22px` 900 `#111318`).
     - Block 3 (`#1EC8FF` bg, `#111318` text — shifts to `#FF4B33` white text when `< 25` tiles remain, `border-left: 3px solid #111318`): `SAĞLAM ZEMİN` (`9px` 800) / **`88/88`** (`22px` 900).
3. **Top-Right Arcade Rank Ticket:**
   - Opaque `#FFFDF5` card (`border: 3px solid #111318; box-shadow: 0 4px 0 #111318; border-radius: 10px; overflow: hidden;`).
   - `#1` leader row sits on a solid `#FFD426` band (`border-bottom: 2px solid #111318`) with `#111318` bold text; rows `#2–#4` alternate `#FFFDF5` / `#F3EDE0` with `#111318` names and solid `#111318` score pill badges.
4. **Bottom-Left Comic Key Strip:**
   - No dark glass container! Floating row of opaque `#FFFDF5` keycaps (`border: 2px solid #111318; box-shadow: 0 2px 0 #111318; border-radius: 5px; color: #111318; font-weight: 900`) paired with crisp white uppercase labels (`text-shadow: 0 2px 0 #111318`).
5. **Bottom-Right 3D Arcade Push-Buttons:**
   - Primary **`YUMRUK`** (`84px`, `--arc-red` / `--arc-red-lip`, tilted `-4deg` label).
   - Secondary **`ZIPLA`** (`64px`, `--arc-lime` / `--arc-lime-lip`).
   - Secondary **`ATIL`** (`64px`, `--arc-cyan` / `--arc-cyan-lip`).
   - Special **`DEMİR MOD`** (`64px`, `--arc-gold` / `--arc-gold-lip` with `#111318` text + `[E]` corner keycap).

### 4.4 Per-HUD Visual Blueprint — Color & Symbol Drop (`v28_hud_colordrop.png` Overhaul)
1. **Top-Left Zone:**
   - Identical `.arc-menu-btn` + **Ability Sticker Card** (`EKRAN KARIŞTIRICI [E]`, header in `--arc-purple` `#9B51FF` with `#FFFDF5` text, body in `#FFFDF5`).
2. **Top-Center Target Callout & Round Banner:**
   - Skewed `-5deg` opaque game-show banner (`border: 3px solid #111318; box-shadow: 0 5px 0 #111318; border-radius: 12px;`):
     - Left block (`#FFD426` bg): `RAUND` / **`1/3`**.
     - **Hero Center Swatch Block** (dynamically filled with the active target tile color, e.g. `#2D8CFF` for `MAVİ`, `border-inline: 3px solid #111318`):
       - Contains a crisp white-filled, `3px solid #111318`-outlined **symbol/shape icon** (circle, star, triangle, fruit — critical for colorblind readability!) next to `HEDEF RENK` (`9px`) + **`MAVİ`** (`24px` `Rubik` 900, white with `2px #111318` stroke; switches to `#111318` fill on bright yellow `SARI`!).
       - Bottom integrated solid progress bar (`height: 6px; background: #111318;`) with bright `#FFFDF5` fill shrinking smoothly — zero glow.
     - Right-mid block (`#FFFDF5` bg): `TUR 1` / **`7.0s`** (`22px` `Rubik` 900; snaps to `#FF4949` when `<= 2.0s`).
     - Far-right block (`#2EE66B` bg): `AYAKTA` / **`6/6`**.
3. **Top-Right Arcade Rank Ticket:**
   - Identical opaque `#FFFDF5` + `#FFD426` leader ticket as Sumo.
4. **Bottom-Left Comic Key Strip:**
   - Identical borderless opaque keycap row (`WASD`, `SOL TIK / SPACE`, `E`).
5. **Bottom-Right 3D Arcade Push-Buttons:**
   - Primary **`İT / VUR`** (`84px`, `--arc-pink` `#FF3B8D` / `--arc-pink-lip` `#B01256`).
   - Special **`KARIŞTIRICI`** (`64px`, `--arc-purple` `#9B51FF` / `--arc-purple-lip` `#5F1EC2` + `[E]` corner keycap).

---

## 5. Intro Overlay & Round Countdown (`3 - 2 - 1`)

### 5.1 Mode Intro Lower-Third (Zero Glass Modals)
- **Tactical Shooter (`Sniper vs Runners`):**
  - Anchored bottom-left (`left: 32px; bottom: 88px`), slides in horizontally (`translateX(-24px) -> 0`).
  - Solid `#141619` chamfered bar (`clip-path: var(--tac-chamfer-md)`), thick `6px` left accent slash (`#F5B82E` or `#00D1FF`).
  - Top kicker: `GÖREV BRİFİNGİ // KULE` (`11px` `Plus Jakarta Sans` 800, accent color).
  - Main title: `SNIPER'S GATE` (`32px` `Barlow Condensed` 800 `#F5F7FA`).
  - Objective line: 1 crisp sentence in `#C7D0DC` (`13px`).
- **Arcade Party (`Sumo` & `Color Drop`):**
  - Anchored lower-third (`left: 32px; bottom: 88px`), pops in with skewed `-5deg` comic energy.
  - Two-tier stacked opaque sticker banner (`border: 3px solid #111318; box-shadow: 0 6px 0 #111318`):
    - Upper ribbon (`#FFD426` bg, `#111318` text): `DEV MASA SUMO` / `RENK & SEMBOL DÜŞÜŞÜ` (`Rubik` 900 Italic `28px`).
    - Lower ribbon (`#FFFDF5` bg, `#111318` text): Short punchy rule (`13px` `Rubik` 700).

### 5.2 Center Round Countdown (`3` → `2` → `1` → `BAŞLA!`)
- **Zero background card, zero glass pill, zero blurred backdrop.** Floats directly over the 3D arena center.
- **Tactical Countdown:**
  - `Barlow Condensed` 800, `clamp(96px, 14vw, 156px)`, `#F5F7FA` (`BAŞLA!` in `#F5B82E` or `#12E088`).
  - `text-shadow: 0 6px 0 #141619, 0 0 2px #141619;`
  - Accompanied by a razor-sharp `3px` horizontal tactical accent line expanding from center (`scaleX(0) -> scaleX(1)`).
- **Arcade Party Countdown:**
  - `Rubik` 900 Italic, `clamp(104px, 15vw, 168px)`, tilted `-6deg`.
  - Color progression: `3` `#FFD426`, `2` `#FF8A1E`, `1` `#FF4B33`, `BAŞLA!` `#2EE66B`.
  - Thick comic ink outline + hard step shadow:
    ```css
    -webkit-text-stroke: 6px #111318;
    paint-order: stroke fill;
    text-shadow: 0 10px 0 #111318;
    ```
  - Pop animation: `scale(1.38) -> scale(0.94) -> scale(1)` over `240ms` crisp `cubic-bezier(0.2, 1.3, 0.4, 1)`.

---

## 6. Responsive, Accessibility & Visual Cohesion Notes

1. **Mobile Landscape (`max-height: 520px` / touch devices):**
   - Hide bottom-left desktop keybind strips completely to maximize arena visibility.
   - Scale top scoreboard bars down cleanly via `clamp()` (`font-size` and `padding`), keeping total top-bar height `<= 48px`.
   - Maintain `>= 56px` touch diameter on secondary arcade push-buttons and `>= 72px` on primary (`YUMRUK` / `İT / VUR`) with `12px` minimum gap so thumbs never misfire.
2. **Contrast & Colorblindness:**
   - Every opaque surface achieves `>= 7:1` contrast (`#111318` on `#FFFDF5` / `#FFD426`; `#F5F7FA` on `#141619`).
   - Color Drop target banner MUST render both the color name (`MAVİ`) and the black-outlined target symbol icon simultaneously.
   - Bright yellow swatch (`#FFD92E` `SARI`) MUST switch foreground text to `#111318` (never white on yellow).
3. **In-World 3D Nameplates (Cohesion Recommendation):**
   - In `v28_hud_runner.png` and `v28_hud_sumo.png`, floating 3D player nameplates (`LAZER-TİLKİ`, `KÖFTE-SUMO`) currently use rounded dark-glass pills with cyan borders. Recommend updating them in a follow-up pass to match each mode (borderless crisp shadowed text in Sniper/Runner; compact opaque cream/ink comic tags in Sumo/Color Drop).

---

## 7. Implementation Verification Checklist (For `ui-programmer` & `qa-tester`)

- [ ] **Zero `backdrop-filter`** anywhere in HUD or overlay CSS.
- [ ] **Zero `border-radius: 999px`** on scorebars, role tags, ammo/health containers, or menu panels.
- [ ] **Zero soft neon `box-shadow` halos** on buttons or HUD bars (all shadows have `0px` blur radius).
- [ ] **Sniper & Runner HUDs** use solid `#141619` matte ink plates, `Barlow Condensed` numerals, and borderless floating bottom telemetry.
- [ ] **Sumo & Color Drop HUDs** use opaque `#FFFDF5` + saturated color-blocked stickers, `3px solid #111318` ink borders, `0 4px 0 #111318` hard shadows, `-5deg` tilt, and 3D push-buttons with thick bottom lips that physically depress on press.
- [ ] **Intro overlays & `3-2-1` countdowns** render with zero rounded glass backdrops.
- [ ] Live browser screenshots captured for all 4 views (Sniper, Runner, Sumo, Color Drop) + countdown to confirm zero overlap, clipping, or legibility regressions.
