# Sniper's Gate — UI/UX Polish, Ergonomics & Cross-Mode Consistency Audit

**Prepared by:** UX Designer (`team-ui` pass)  
**Target Viewports:** Mobile Landscape (`844×390`, plus iOS/Android safe areas) & Desktop (`1280×720`)  
**Files Audited:**
- `src/ui/MainMenu.tsx`
- `src/ui/HUD.tsx`
- `src/modes/sumo/SumoHUD.tsx`
- `src/modes/colorDrop/ColorDropHUD.tsx`
- `src/controls/MobileControls.tsx`

**Accessibility Baseline:** Because `design/accessibility-requirements.md` and `design/ux/interaction-patterns.md` are currently absent, this audit evaluates and specifies against an explicit **Standard** accessibility tier:
- Text & icon contrast **≥ 4.5:1** (≥ 3:1 for large display ≥ 24px / graphical UI components)
- **Non-color state cues** (shape, icon, pattern, or text alongside every color signal)
- Interactive touch targets **≥ 44×44 px** with **≥ 8 px** spacing
- Minimum legible font size **≥ 11 px** (micro-labels ≥ 10.5–11 px, body ≥ 12–13 px)
- **Skippable / reduced motion** (`prefers-reduced-motion` + settings toggle)
- **Keyboard & Gamepad navigability** with visible focus states, plus **subtitles/captions** for announcer speech

> **Role Boundary Note:** Visual token recommendations below standardize layout geometry, contrast ratios, hierarchy, and state clarity across screens. Final aesthetic styling (palette nuance, bevel/glow artistry, illustration style) defers to `art-director`; implementation code defers to `ui-programmer`; formal accessibility tier sign-off defers to `accessibility-specialist`.

---

## 1. Executive Summary & Severity Overview

Sniper's Gate has strong foundational ideas—a live 3D menu backdrop, distinct role telemetry, and responsive multi-mode party play—but suffers from **five P0 functional/ergonomic defects** on mobile landscape (`844×390`) and **fragmented visual identity** across its 4 UI surfaces:

| Severity | Finding | Affected Files | Primary Impact |
| :--- | :--- | :--- | :--- |
| **P0 — Critical** | **`ESC // MENÜ` is unclickable on mobile touch in Sniper/Runner mode** (`HUD.tsx` at `zIndex: 15` sits beneath `MobileControls.tsx` full-screen touch zones at `zIndex: 20`). | `HUD.tsx`, `MobileControls.tsx` | Mobile players cannot pause or exit to menu during Sniper/Runner matches. |
| **P0 — Critical** | **Sniper Mobile Controls bleed into Sumo & ColorDrop** when `role === 'sniper'` (missing `partyMode === 'sniper'` guard on the `else` branch), hiding the movement joystick. | `MobileControls.tsx` | Unplayable Sumo/ColorDrop on mobile if launched after a Sniper solo match. |
| **P0 — Critical** | **`MainMenu.tsx` overflows vertically on `844×390`** (header wraps to 2–3 rows, footer wraps via `flex: 1 1 520px`, total height > 415px inside 362px usable height with no scroll container). | `MainMenu.tsx` | Hero CTAs, Map cards, and Settings/Lobby drawers clip off-screen on phones. |
| **P0 — Critical** | **Touch/PC UI cross-contamination & one-way trap**: Sumo/ColorDrop show PC keybind strips *under* the mobile joystick AND show giant mobile action circles on Desktop PC; Sniper's `TOUCH UI` button on PC has no exit toggle and binds `TouchEvent`-only zones. | `SumoHUD.tsx`, `ColorDropHUD.tsx`, `MobileControls.tsx` | Broken ergonomics on both platforms; mouse users clicking `TOUCH UI` are trapped until reload. |
| **P0 — Critical** | **Hardcoded `520×520` scope SVG clips on `844×390`**, Podium overlays clip vertically (`~420px+` in `390px` viewport without scroll), and **0% safe-area inset support** for notch/home bar. | `HUD.tsx`, `SumoHUD.tsx`, `ColorDropHUD.tsx`, `MobileControls.tsx` | Cut-off scope reticle, clipped podium buttons, and notch/home-indicator overlap. |
| **P1 — High** | **4 disjointed visual languages** (Glassmorphic rounded pills in Menu vs 0px cold military wireframe in Sniper HUD vs hybrid rect + neon arcade circles in Sumo/ColorDrop) + mixed EN/TR copy. | All 5 files | Feels like 3 separate prototypes stitched together; hurts cognitive transfer between modes. |
| **P1 — High** | **Game-feel & readability gaps**: zero SVG radial cooldown rings, no reload progress bar, un-outlined crosshair/hitmarkers invisible on sunny maps, color-only ColorDrop target risk, dead bottom-right thumb slot in Runner grid. | `HUD.tsx`, `SumoHUD.tsx`, `ColorDropHUD.tsx`, `MobileControls.tsx` | Weak combat clarity, missed taps, poor accessibility on bright arenas and for colorblind players. |

---

## 2. Spatial Architecture, Z-Index Stack & Touch-Zone Collision Map

### 2.1 Current Z-Index & Pointer-Event Breakdown (Why Collisions Happen)

| Layer | Component | Current `zIndex` | Current Issue |
| :--- | :--- | :---: | :--- |
| Gameplay HUD (Sniper) | `HUD.tsx` | `15` | **Blocked** by `MobileControls` (`20`); `ESC // MENÜ` cannot be tapped on touch! |
| Touch & Keybind Layer | `MobileControls.tsx` | `20` | Full-height (`top: 0, height: 100%`) touch zones swallow top-bar taps; sits over `HUD.tsx`. |
| Party HUDs | `SumoHUD.tsx`, `ColorDropHUD.tsx` | `24` | Above `MobileControls`, so `ESC` works, but PC hint bar at bottom-left sits *above/over* joystick visuals! |
| Main Menu | `MainMenu.tsx` | `30` | Drawers (`width: 420`) lack `maxWidth`/`maxHeight` and collide with header/footer on `390px` height. |
| End Screens | `HUD.tsx` (`40` inside `15`!), Sumo/ColorDrop (`45`) | `15→40` / `45` | `HUD.tsx` end overlay is trapped inside a `zIndex: 15` stacking context. |

### 2.2 Standardized Z-Index & Safe-Zone Contract (Target Architecture)

Adopt a single deterministic layer stack across all 3 modes:

```mermaid
flowchart TB
    L1["z: 10 — Ambient & World Overlays (Rain Lens, Thermal Tint, Blood Vignette, Scope Mask, Crosshair, Hitmarker) — pointer-events: none"]
    L2["z: 15 — Full-Screen Touch Gesture Surfaces (Left Move Zone, Right Look Zone) — Starts at top: calc(56px + env(safe-area-inset-top))"]
    L3["z: 20 — Passive HUD Telemetry (Top Match Pill, Killfeed, Mini Leaderboard, Bottom Status Pill, Ability Info)"]
    L4["z: 25 — Interactive HUD Controls (Menu/Pause Button, Touch Action Clusters, Zoom Control, PC/Touch Toggle)"]
    L5["z: 35 — Main Menu & Slide-Over Drawers (Party, Settings, Lobby)"]
    L6["z: 45 — Modal Overlays (Slow-Mo Banner, Match End / Podium, Chaos Roulette)"]
    L1 --> L2 --> L3 --> L4 --> L5 --> L6
```

**Global Safe-Area Rule (Mandatory for `844×390` Mobile Landscape):**
- Every viewport-anchored container must offset by `env(safe-area-inset-top)`, `env(safe-area-inset-right)`, `env(safe-area-inset-bottom)`, and `env(safe-area-inset-left)` (with `max(12px, env(safe-area-inset-*))` fallbacks).
- Gesture capture surfaces (`Left Move Zone`, `Right Look Zone`) MUST begin at `top: calc(56px + env(safe-area-inset-top))` so top-bar controls (`MENÜ`, future quick-mute/help) are **100% immune** to gesture capture.

### 2.3 Mobile Landscape (`844×390`) Overlap Audit & Target Safe Zones

```text
+----------------------------------------------------------------------------------+
| [SAFE L]  [MENÜ 44x44]      [ CENTER MATCH TELEMETRY ]      [KILLFEED / TOP-3]  |  <- 0..56px (Top Bar; NO gesture capture)
+----------------------------------------------------------------------------------+
|                           [ CONTEXTUAL ALERT BANNER ]                            |  <- 60..92px (Max 1 line, auto-fades; never overlaps top-left)
|                                                                                  |
|  [LEFT GESTURE ZONE: x 0..42%]          (CLEAR 3D           [RIGHT LOOK ZONE]   |
|   Dynamic Joystick spawns on             SIGHTLINE)          Drag to aim/orbit   |
|   thumb-down inside safe pad                                 [ZOOM RAIL: Sniper] |
|                                                                                  |
|  [Floating Joystick Anchor]      [BOTTOM STATUS PILL]     [THUMB-ARC ACTIONS]   |  <- 255..378px
|  (or Sniper NEFES + TERMAL)      (HP+Stance / Ammo)       (Primary in BR corner)|
+----------------------------------------------------------------------------------+
```

**Concrete Overlaps Resolved by This Map:**
1. **Sumo/ColorDrop Top-Left Ability Card (`top: 58, left: 16`) vs Center Action Banner (`top: 84`):** Move active ability description into a 3.5s intro toast or compact icon-badge tucked into the bottom-right ability button itself (showing name on tap/hold or desktop hover), freeing the entire top-left quadrant!
2. **Sniper Killfeed (`top: 16, right: 18`) vs Right-Edge Zoom Control (`top: 50%, right: 18`):** Cap visible killfeed to **3 compact rows** (`maxHeight: 88px`) on mobile landscape (`<= 480px` height) and anchor Zoom Control below `y: 120px` with a minimum `24px` clear gap above the `ATEŞ` cluster.
3. **Sniper Left-Side Secondary `ATEŞ` (`top: 80, left: 18`) vs Top-Left HUD & Ergonomics:** Move Secondary Fire to **`left: max(20px, env(safe-area-inset-left))`, `bottom: 112px`** (natural left-thumb rest above `NEFES`/`TERMAL` triggers, matching PUBG/CODM ergonomic thumb-zone standards).
4. **Sumo/ColorDrop PC Hint Strip vs Mobile Joystick:** Gate PC keycap strips strictly behind `inputMode === 'desktop'`; gate touch circles strictly behind `inputMode === 'touch'`.

---

## 3. Screen-by-Screen UX Audit & Redesign Specifications

### 3.1 `MainMenu.tsx` — Lobby, Mode Switcher & Settings

#### Diagnosed Issues
1. **Severe `844×390` Vertical Overflow:** Header wraps (~105px) + Footer wraps because left dock has `flex: '1 1 520px'` (~310px stacked) inside a `362px` height viewport with no scroll fallback → CTAs and maps clip off-screen.
2. **Undersized Touch Targets (< 44px):**
   - `utilityPillStyle` (`L733`): ~27px tall
   - `MODE_TABS` (`L221`): ~32px tall
   - `chipBtn` (`L797`): ~26px tall
   - `secondaryPillStyle` (`L769`): ~31px tall
   - Player name `<input>` pill (`L155-192`): ~28px tall, `outline: 'none'` kills keyboard focus visibility, and lacks an edit icon affordance.
3. **Contrast Failures (WCAG AA 4.5:1):**
   - `KAÇAK OYNA` (`L668`) & `YENİ ODA OLUŞTUR` (`L381`): `#ffffff` text on `#0284c7 → #38bdf8` drops to **2.11:1** on the cyan right side.
   - `ARENAYA GİR` (`L709`): `#ffffff` `10.5px` subtitle on `#7c3aed → #ec4899` drops to **3.57:1** on the pink side.
4. **Drawer & Lobby Clipping (`L305, L368`):** Fixed `width: 420` with no `maxWidth: 'calc(100vw - 32px)'`, no `maxHeight` / `overflowY: 'auto'`, no dimmed click-outside backdrop, and no `Escape` key handler.
5. **5-Map Grid Cramping (`L517`):** `repeat(5, minmax(0, 1fr))` forces long Turkish titles (`OYUNCAK ODASI`, `ŞEKER LUNAPARKI`) into narrow multi-line blocks on `844px`.

#### Concrete Redesign Improvements
- **Responsive Compact Landscape Header (`@media (max-height: 500px)` or `<= 960px` width):**
  - Keep the top bar strictly **single-row** (`height: 48px`, `flexWrap: 'nowrap'`):
    - Left: Compact brand mark (`SNIPER'S GATE`, `22px`) + editable profile chip (tapping opens quick name edit or inline input with pencil icon + `44px` hit height).
    - Center: 3-Mode segmented pill with **44px touch height**; hide secondary `5 HARİTA` / `PARTİ` sub-badges below `1024px` width so all 3 tabs fit effortlessly on `844px`.
    - Right: Icon+label utility buttons on Desktop (`>= 1024px`); **compact 44×44 icon buttons with tooltips** (`ODA`, `GÖRÜNÜM`, `SES`, `AYAR`) on mobile landscape (`<= 960px`).
- **Non-Wrapping Landscape Bottom Dock (`844×390`):**
  - Change footer to `flexWrap: 'nowrap'` on landscape (`alignItems: 'flex-end'`, `gap: 12px`):
    - Left (`flex: 1`, `minWidth: 0`):
      - **Sniper Mode:** Compact Character Strip (smaller height `56px` on compact viewports) + **horizontally scrollable snap-strip** (`overflowX: 'auto'`, `scrollSnapType: 'x mandatory'`) for the 5 Map cards (`minWidth: 118px` each) on `< 1024px`, switching to the 5-column grid on Desktop `1280×720`.
      - **Sumo / ColorDrop:** Compact glass card (`padding: '10px 14px'`, 1-line pitch on `< 500px` height) with `44px`-tall Round selector chips (`1`, `3`, `5 RAUND`).
    - Right (`flexShrink: 0`, `width: clamp(230px, 31vw, 320px)`):
      - **Kaos Modu** compact toggle card (`height: 48px` on mobile landscape, `64px` on desktop) with `aria-pressed={chaosMode}` and clear ON/OFF switch pill.
      - **Hero CTAs** (`minHeight: 54px` mobile / `64px` desktop) side-by-side (`KAÇAK` / `SNIPER`) with **AA-compliant contrast**: use dark `#090d16` text on bright cyan/gold gradients (`#38bdf8` → **9.5:1**, `#facc15` → **13.1:1**), OR darken the gradient stops (`#0369a1 → #0284c7`, `#6d28d9 → #be185d`) when keeping white `#ffffff` text (**> 5.2:1**).
- **Accessible Modal Drawers (`party`, `settings`, `lobby`):**
  - Render inside a full-screen click-to-dismiss dimmed backdrop (`rgba(5, 8, 16, 0.55)`), `width: min(440px, calc(100vw - 32px))`, `maxHeight: calc(100vh - 32px)`, `overflowY: 'auto'`, `Escape` key closes drawer, and add `aria-modal="true" role="dialog"`.
  - Add Standard Accessibility settings rows inside `OYUN AYARLARI`: **Altyazı / Spiker Metni** (Subtitles), **Azaltılmış Hareket** (Reduced Motion), **Yüksek Kontrast Nişangah** (High-Contrast Reticle), and **Arayüz Ölçeği** (`90% / 100% / 115%`).

---

### 3.2 `HUD.tsx` — Sniper vs Runners Gameplay HUD

#### Diagnosed Issues
1. **Menu Button Blocked on Mobile (`L77, L290`):** `zIndex: 15` sits below `MobileControls` (`20`). Also `ESC // MENÜ` is ~29px tall and displays `ESC` on mobile touch.
2. **Scope SVG Clips on `844×390` (`L153-193`):** Hardcoded `width="520" height="520"` overflows a `390px` viewport by 65px top & bottom; `OPTIC / ZERO 60M` sits at `bottom: '20%'` colliding near the ammo strip; `ZERO 60M` contradicts `100m–105m` map tags; no breath-duration progress bar.
3. **Daytime Readability Failure (`L198-216, L220-275`):** Unscoped crosshair (`1.2px` white lines) and hitmarkers have **zero dark outline/halo**—they vanish over Toy Room, Pool Party, and Candy Land skies/props.
4. **Micro-Typography & Contrast Failures (`L365, L379, L398, L627`):** `8.5px` uppercase labels (`AKTİF`, `KAÇAN`, `SAFE GATE`) at `rgba(241,239,232,0.5)` fail both minimum legibility and 4.5:1 contrast.
5. **Weak Reload, Low-Ammo & Hitmarker Feedback (`L220-275, L579-640`):**
   - Hitmarker has no pop animation and relies mainly on color (`#d9a441` vs `#ef4444`) to differentiate headshot vs body hit.
   - `isReloading` shows only static text `ŞARJÖR` with zero progress bar or reticle ring.
   - No low-ammo urgency state at `ammoInMag === 1` (only triggers red at `0`).
6. **Desktop-Hardcoded Warning (`L482`):** `TERMAL TARAMA AKTİF // GİZLENMEK İÇİN YERE YAT [Z]` shows `[Z]` on mobile touch.
7. **Mixed Language & Style Drift:** `SAFE GATE`, `OPTIC`, `ZERO 60M`, `STABILIZED`, `FINAL SHOT`, `AWP`, `HS` mixed into Turkish UI; `soundEngine` used instead of `audioManager`; sharp 0px tactical cards clash with `MainMenu`.

#### Concrete Redesign Improvements
- **Promote Interactive Menu/Pause Pill to `zIndex: 25`:**
  - `minHeight: 44px`, `minWidth: 44px`. Display `[ESC] MENÜ` on desktop, and a crisp `⏸ / MENÜ` icon pill on touch. Merge role badge cleanly alongside it with a subtle mode-accent left bar.
- **Responsive Tactical Scope (`min(86vmin, 520px)`):**
  - Replace hardcoded `520×520` with `width: 'min(86vmin, 520px)', height: 'min(86vmin, 520px)'` so the full mil-dot circle fits cleanly inside `390px` mobile height AND `720px` desktop.
  - Add a **curved SVG Breath Stability Arc** hugging the inner-left edge of the scope ring (cyan `#38bdf8` draining smoothly while `breathActive`, muted ticking arc while cooling down) + a **centered radial reload arc** around the reticle when `isReloading`.
  - Replace hardcoded `ZERO 60M` with live contextual telemetry: `ZOOM {zoomLevel.toFixed(1)}X · {ammoInMag}/5` (and `NEFES SABİT` when holding breath), anchored cleanly inside the lower scope rim (`bottom: calc(50% - min(43vmin, 260px) + 18px)`) so it never touches the bottom ammo pill.
- **High-Contrast Outlined Crosshair & Animated Multi-Cue Hitmarkers:**
  - Wrap every crosshair tick and hitmarker line in a `2px` dark outer stroke (`rgba(6, 10, 18, 0.85)`) underneath the crisp inner stroke so aim stays razor-sharp against bright white/pink/cyan arenas.
  - Upgrade Hitmarker with **non-color shape differentiation + 220ms snap-in animation**:
    - *Graze/Armor:* 4 crisp white diagonal ticks.
    - *Body Hit:* 4 bold red-orange ticks + subtle expanding shock pulse.
    - *Headshot / Elimination:* **Double-chevron gold (`#facc15`) X-ticks + center diamond/skull pip** + crisp localized label (`KAFA VURUŞU`, `ELENDİ`).
- **Ammo & Reload Telemetry Upgrade:**
  - Add a **1.6s animated horizontal reload progress fill** inside the Ammo pill (plus subtle pulse when `ammoInMag === 1`: amber warning + `SON MERMİ`, switching to red pulse + `ŞARJÖR [R]` / `ŞARJÖR` tap cue at `0`).
  - Raise all telemetry sub-labels from `8.5px @ 50% opacity` to **`10.5–11px @ #cbd5e1` (contrast > 9:1)**.
- **Runner Wounded & Thermal Clarity:**
  - Respect `prefers-reduced-motion` (and settings toggle): replace pulsing `blood-vignette` animation with a steady low-opacity edge tint + crisp pulsing-free `KRİTİK CAN · İLK YARDIM ARA` badge on the bottom status pill.
  - Dynamically adapt thermal warning copy by `inputMode`: `TERMAL TARAMA · GİZLENMEK İÇİN YAT [Z]` on desktop vs `TERMAL TARAMA · GİZLENMEK İÇİN "YAT"A BAS` on touch.
  - Upgrade Medkit bar from `3px` to `7px` rounded track with `"HAREKET ETME"` micro-cue.
- **Killfeed Polish (`L416-461`):**
  - Cap to **3 entries on mobile (`<= 500px` height)** / **4 on desktop**, add smooth slide-in/fade-out, highlight rows involving the local player with a brighter pill border, and unify Turkish/iconic badges (`KAFA`, `VURUŞ`, `KAÇTI` with crisp mini SVG icons instead of `AWP` / `HS`).

---

### 3.3 `SumoHUD.tsx` & `ColorDropHUD.tsx` — Party Mode HUDs

#### Diagnosed Issues
1. **Desktop vs Touch Leaks:**
   - Bottom-right circular touch buttons (`YUMRUK`, `ATIL`, `ZIPLA`, `YETENEK` / `İT / VUR`) **always render on Desktop PC**, cluttering 1280×720 with mobile thumb pads.
   - Bottom-left raw PC control strings (`WASD HAREKET...`) **always render on Mobile Touch**, sitting right behind/over the virtual joystick.
2. **Zero Cooldown Visualization:**
   - `YUMRUK` (`SumoHUD:270`) and `İT / VUR` (`ColorDropHUD:235`) give **no remaining cooldown readout or radial sweep**—just a muted dark circle.
   - `ATIL` and `YETENEK` only show flat numbers with no radial ring progress or "ready" pop feedback.
3. **Horizontal Row Action Layout (Poor Thumb Ergonomics):**
   - `SumoHUD` places 4 circles (`68 + 62 + 66 + 82 = 314px`) in a flat horizontal line (`right: 20, bottom: 22`). Reaching the leftmost `YETENEK` button requires stretching the right thumb ~260px inward across the screen!
4. **Banner & Leaderboard Collisions on `844×390`:**
   - Top-left Ability Badge (`top: 58, left: 16`) collides horizontally with centered Action Banner (`top: 84/86`).
   - Mini leaderboard (`minWidth: 156`) lacks `maxWidth` / `textOverflow: ellipsis`, so 16-char names expand and crush the center telemetry bar.
5. **ColorDrop Accessibility Hazard (`ColorDropHUD:80-95`):**
   - `HEDEF RENK` relies on coloring the text string with `target.accent`—no color swatch, no shape/symbol icon, and variable contrast against dark slate.
   - `waveTimeLeft < 2.0` lacks a countdown progress bar to convey pacing peripherally.
6. **Podium Vertical Clipping & Contrast Fail (`SumoHUD:312`, `ColorDropHUD:271, 325`):**
   - 6-row leaderboard + header + CTA buttons (~420px+) overflows `390px` mobile landscape height with no scroll container.
   - `ColorDropHUD` `TEKRAR OYNA` (`#ffffff` on `#a855f7`) fails 4.5:1 AA (**3.96:1**).
   - `ESC // MENÜ` (~29px) fails 44px touch target and plays no UI click SFX.

#### Concrete Redesign Improvements
- **Unify into a Shared `PartyHUD` Shell + Mode-Specific Telemetry Slot:**
  - Both Sumo and ColorDrop share identical Top Bar, Mini Leaderboard (compact 3 rows on mobile landscape with `maxWidth: 148px`, `overflow: hidden; textOverflow: ellipsis; whiteSpace: nowrap`), Contextual Banner (`top: 66px`, auto-clearing top bar), and Scrollable Podium Modal.
- **Strictly Gate Controls by Shared `inputMode`:**
  - **`inputMode === 'desktop'`:** Hide giant bottom-right mobile circles! Instead, show a sleek **bottom-center/bottom-right Ability & Action Cooldown Dock** (matching Sniper's clean keycap aesthetic: `[LMB/F] YUMRUK`, `[SHIFT] ATIL`, `[SPACE] ZIPLA`, `[E] YETENEK` with live radial/bar cooldown sweeps and active ability tooltip).
  - **`inputMode === 'touch'`:** Hide PC text hint strip! Replace the flat 4-button horizontal row with an **ergonomic Right-Thumb Radial Arc** (see Section 3.4 & Diagram below):
    - **Sumo:** Large `76×76` `YUMRUK` anchored in prime bottom-right corner (`right: 20, bottom: 20`), orbited at ~88px radius by `ATIL` (left-lower, `58px`), `ZIPLA` (upper-left, `58px`), and `YETENEK` (upper-right, `62px`). All 4 buttons fall inside a single natural thumb sweep!
    - **ColorDrop:** Large `76×76` `İT / VUR` in prime bottom-right, with `YETENEK` (`62px`) tucked diagonally upper-left (`~84px` center-to-center).
- **SVG Radial Cooldown Rings + Ready Pulse (All Action Buttons):**
  - Overlay a `strokeDasharray / strokeDashoffset` SVG progress ring (`3px` stroke) on every button (`YUMRUK`, `ATIL`, `YETENEK`, `İT / VUR`), showing remaining seconds (`0.8s`) when cooling down and triggering a subtle `200ms` scale+border flash when returning to ready.
- **ColorDrop Target Card Overhaul (Colorblind-Safe + Urgency Bar):**
  - Render a **prominent Target Chip** inside the center top pill: `[32×32 Color Swatch with embedded Pattern/Symbol Icon]` + high-contrast white `#f8fafc` label (`target.label`) + thin **full-width wave countdown progress bar** along the bottom edge of the pill (shifting smooth cyan → amber at `< 3s` → pulsing red + exclamation icon at `< 1.8s`).
- **Sumo Floor Collapse Telegraphing:**
  - When `shakingTiles > 0`, show an amber warning icon (`⚠`) + subtle pulsing border on the `SAĞLAM ZEMİN` counter (`ÇÖKÜYOR!` sub-tag), giving immediate spatial urgency before outer tiles drop.
- **Compact Landscape-Safe Podium Modal (`844×390` & `1280×720`):**
  - Use a responsive 2-column split on landscape mobile (`max-height: 480px`): Left side = Winner Champion badge + `TEKRAR OYNA` / `ANA MENÜ` CTAs; Right side = scrollable 6-player rankings list (`maxHeight: 260px, overflowY: 'auto'`). Fix `ColorDropHUD` `TEKRAR OYNA` contrast to `#ffffff` on `#7c3aed` (**5.7:1**) or `#090d16` on `#d8b4fe` (**10.8:1**), and route all button clicks through `audioManager.playSfx('ui_click')`.

---

### 3.4 `MobileControls.tsx` — Input Ergonomics & Touch/PC Parity

#### Diagnosed Issues
1. **Missing `partyMode === 'sniper'` Guard (`L413-613`):** When `isTouchMode` is true and `role === 'sniper'`, Sniper controls render inside Sumo and ColorDrop!
2. **One-Way `TOUCH UI` Trap & Broken Mouse Preview (`L50, L131-152, L158-240`):**
   - `isTouchMode` is trapped inside local component state (unavailable to `HUD`, `SumoHUD`, `ColorDropHUD`).
   - Clicking `TOUCH UI` on PC gives **no button to switch back to `PC UI`**, and because the joystick/look handlers only listen to `onTouchStart/Move/End` (not Pointer Events), mouse testing is completely non-functional.
3. **Top-Bar Swallowing (`L246-258, L306-319, L415-421`):** `top: 0, height: '100%'` at `zIndex: 20` steals taps from `ESC // MENÜ` in `HUD.tsx` (`zIndex: 15`).
4. **Runner Button Grid Violates Fitts's Law (`L324-405`):**
   - 5 buttons in a 3×2 grid leave the **prime bottom-right thumb corner EMPTY**!
   - `ZIPLA` (highest frequency) is in Row 1 Col 3; `ALAY` (lowest frequency vanity emote) sits in combat reach; all buttons display desktop letters (`G`, `E`, `Z`, `C`) instead of intuitive touch icons.
5. **Sniper Zoom Slider Ergonomics (`L509-544`):**
   - Native vertical `<input type="range">` has inconsistent touch dragging on mobile Safari/Chrome, thin hit width (< 44px), collides with Killfeed above, and sits only `25px` above the `ATEŞ` trigger.
6. **Simulation Timer Inside UI (`L567`):** `setTimeout(() => useGameStore.getState().finishReload(), 1600)` lives inside a button handler instead of store/weapon logic (risk of dangling reload state if player exits to menu mid-reload).

#### Concrete Redesign Improvements
- **Lift `inputMode: 'desktop' | 'touch'` into `useGameStore`:**
  - Auto-detect via `(pointer: coarse)` and first `touchstart`, while exposing a **reversible compact toggle pill** (or Settings option `DOKUNMATİK ÖNİZLEME`) so desktop testers can toggle `TOUCH UI ↔ PC UI` safely without reload.
  - Convert joystick and look zones to unified **Pointer Events (`onPointerDown/Move/Up/Cancel` with `setPointerCapture`)** so both multi-touch phones and desktop mouse preview work seamlessly!
- **Fix Mode Guard Immediately:**
  - In `MobileControls.tsx`, branch cleanly on `partyMode`:
    - `partyMode === 'sniper' && role === 'sniper'` → Sniper Touch Controls
    - `partyMode === 'sniper' && role === 'runner'` → Runner Touch Controls (Move + Look + Runner Thumb Arc)
    - `partyMode === 'sumo'` → Left Dynamic Joystick + Right Look Zone ONLY (SumoHUD renders the Sumo Thumb Arc)
    - `partyMode === 'colorDrop'` → Left Dynamic Joystick ONLY (ColorDropHUD renders the ColorDrop Thumb Arc)
- **Runner Right-Thumb Ergonomic Arc (Replacing 3×2 Grid):**
  - Anchor **`ZIPLA` (`68×68`, prominent emerald accent + Up-Arrow icon)** in the **prime bottom-right corner** (`right: 20, bottom: 20`).
  - Orbit combat-critical stance & item controls cleanly around it (all `>= 52×52 px` with crisp SVG icons + short Turkish labels—**NO `G/E/Z/C` keyboard letters on touch!**):
    - Inner-left (`right: 98, bottom: 22`): **`EĞİL`** (Crouch icon, active state highlight)
    - Upper-left (`right: 88, bottom: 88`): **`YAT`** (Prone icon, glows amber when `thermalActive`!)
    - Directly above Jump (`right: 22, bottom: 98`): **Item Slot (`SİS` / `YEM`)** — hidden or dimmed compact badge when empty (`inventory === 'none'`), glowing gold when carrying an item!
    - Move **`ALAY` (Emote)** out of the combat thumb cluster to a secondary `44×44` pill near the top-right (below killfeed) or bottom-center-left so players never accidentally emote mid-sprint!
- **Sniper Mobile Controls Polish:**
  - Move Left Secondary `ATEŞ` to natural thumb rest (`left: max(20px, env(safe-area-inset-left)), bottom: 108px`, `68×68`).
  - Replace native vertical `<input type="range">` zoom slider with **3 crisp tactile `44×44` Zoom Step Pills (`2X`, `4X`, `6X`)** stacked vertically on the right edge (starting at `top: 122px`, leaving ≥32px clearance from `ATEŞ` below and zero killfeed collision), OR a custom `48px`-wide touch-drag track with haptic detent ticks at `2X / 4X / 6X`.
  - Add radial cooldown sweeps to `NEFES` (`HOLD` → icon + `NEFES`) and `TERMAL` (`FLIR` → icon + `TERMAL`), and disable + pulse `ŞARJÖR` with progress arc while reloading.
  - Delegate the `1600ms` reload timer out of `MobileControls.tsx` into `gameStore` / weapon controller (`ui-programmer` handoff).
- **Virtual Joystick Affordance:**
  - Add a subtle directional outer sprint threshold ring (`78%` radius) and lock-on indicator so runners can *feel* the exact sprint engagement threshold; add `touch-action: none; user-select: none` globally on all touch zones.

---

## 4. Unified Visual Identity & Design Token System (Cross-Mode Cohesion)

Currently, moving from `MainMenu` → `Sniper HUD` → `SumoHUD` → `ColorDropHUD` feels like switching between 4 different games. We should unify all 4 screens into a single **"Arcade-Tactical Party"** UI language (retaining mode-specific accent color coding while harmonizing geometry, elevation, typography, and motion):

### 4.1 Shared Token Contract (For `art-director` Review & `ui-programmer` Implementation)

| Token Category | Current Fragmentation | Unified Standard |
| :--- | :--- | :--- |
| **Surface Base** | `#0a0f1c @ 0.84` (Menu) vs `#0a0d11 @ 0.76` (Sniper) vs `#0a0e16 @ 0.88` (Sumo/CD) | `--ui-surface: rgba(10, 15, 28, 0.84)` + `backdrop-filter: blur(10px)` (fallback solid `rgba(10, 15, 28, 0.94)` on `quality: 'low'`!) |
| **Corner Radii** | `999px / 16px` (Menu) vs `0px` (Sniper) vs `0px` + `50%` circles (Sumo/CD) | **HUD Strips & Pills:** `10px` (consistent crisp chamfered-feel rounded rect). **Cards/Modals:** `14px`. **Touch Action Pads:** `50%` circles with unified outer ring language. |
| **Border & Hairline** | `rgba(255,255,255,0.16)` vs `rgba(241,239,232,0.14)` | `--ui-border: rgba(248, 250, 252, 0.16)`; active/mode accent top/left bar `2.5px solid var(--mode-accent)`. |
| **Mode Accents** | Gold `#d9a441` (Sniper HUD) vs `#facc15` (Menu); `#f97316` (Sumo); `#a855f7` (CD) | **Sniper:** `#facc15` (Sniper role) / `#38bdf8` (Runner role). **Sumo:** `#f97316`. **ColorDrop:** `#c084fc` (high-contrast lavender on dark) / `#7c3aed` (for white-text CTAs). |
| **Typography Scale** | Mix of `8.5px`, `9px`, `10.5px`, `Rubik`, `Barlow Condensed` | **Display / Numbers:** `'Barlow Condensed'` (`tabular-nums` on ALL timers/scores!). **UI Labels / Body:** `'Rubik'`. **Floor:** Minimum `11px` for readable labels (`10.5px` uppercase bold with `>= 7:1` contrast only for compact keycaps). |
| **End / Podium Modal** | Sharp tactical box (`HUD`) vs unboxed full-screen list (`Sumo`/`CD`) | **Single shared `MatchSummaryModal`** component: glass card with mode-accent top bar, champion/winner hero banner, scrollable stats/podium list, unified primary/secondary CTA buttons. |
| **UI Audio Routing** | `audioManager` (Menu/Sumo/CD) vs `soundEngine` (HUD/MobileControls); silent buttons in Sumo/CD | Route **100% of UI clicks, toggles, cooldown-ready chimes, and modal opens** through central `audioManager` (with hover/press cooldown throttling). |
| **Language & Copy** | Mixed EN/TR (`SAFE GATE`, `FINAL SHOT`, `HOLD`, `FLIR`, `RELEASE-TO-FIRE`) | **100% consistent Turkish UI strings** (e.g., `KAÇIŞ KAPISI`, `SON ATIŞ`, `NEFES TUT`, `TERMAL`, `BIRAKINCA ATEŞ ET`, `DOKUNMATİK ARAYÜZ`, `KAFA VURUŞU`) extracted toward future localization table. |

---

## 5. Game-Feel & Micro-Interaction Specification

| Feedback Moment | Visual Cue | Audio / Haptic Pair | Accessibility Redundancy |
| :--- | :--- | :--- | :--- |
| **Sniper Hit / Headshot / Kill** | `220ms` snap-scale animated X-ticks with dark `2px` outline; **distinct double-chevron + diamond pip** for headshot; brief subtle label pop (`KAFA VURUŞU`, `VURUŞ`, `ELENDİ`). | Crisp tick (body) / metallic ding (headshot) + `haptics.hitConfirm()` / heavy pulse on kill. | Distinct geometry + text label (never color-only). |
| **Ability / Action Cooldowns** | **SVG radial progress ring** draining around every circular touch button & desktop ability slot; muted dim fill + crisp `0.8s` numeric countdown; **`200ms` bright ring pulse + subtle scale `1.08→1.0` on Ready!** | Soft mechanical click/chime when major ability (`TERMAL`, `NEFES`, `YETENEK`) becomes ready; light haptic tap. | Numeric countdown + progress arc + icon opacity. |
| **Low Ammo & Reload (Sniper)** | At `1/5` round: last bullet pip turns amber + subtle `SON MERMİ` tag. At `0/5`: red pulse + `ŞARJÖR` cue. During reload: **smooth 1.6s progress arc around crosshair + fill bar in Ammo pill**. | Distinct dry-fire click at 0 ammo; bolt/mag reload SFX synced to 1.6s bar. | Text label + bullet pip count + progress bar. |
| **Wounded / Healing (Runner)** | Steady crimson peripheral vignette (pulsing disabled under Reduced Motion) + `KRİTİK CAN` alert badge with heart-crack icon on bottom pill. Medkit: `7px` smooth emerald progress bar + `HAREKET ETME` cue. | Subtle heartbeat dampened audio + medkit completion chime + double haptic confirm. | Text status (`YARALI`) + segmented bar (`1/2`) + icon. |
| **ColorDrop Wave Urgency** | Target pill shows **color swatch + embedded shape icon + crisp white label** + bottom countdown progress bar shifting cyan → amber (`<3s`) → urgent red + `⚠` (`<1.8s`). | Escalating metronome ticks on final 2 seconds. | Pattern/shape icon + explicit color name + bar. |
| **Sumo Ring Collapse** | `SAĞLAM ZEMİN` pill flashes amber `⚠ ÇÖKÜYOR` when `shakingTiles > 0`; shifts to bold crimson `SON MERKEZ` at `0`. | Low rumble telegraph + warning horn chime. | Icon + text state change + counter (`intact/total`). |
| **Touch Button Press Feel** | Immediate `:active` / pointer-down `transform: scale(0.92)` + inner highlight flash (`60ms` spring back). | Central `audioManager` micro-tap (throttled) + `haptics.uiTap()`. | High-contrast pressed border state. |

---

## 6. Standard Accessibility Audit & Remediation Checklist

Evaluating all 5 files against the explicit **Standard** tier and UX Designer checklist:

| Requirement | Current Status | Specific Violations Found | Remediation |
| :--- | :---: | :--- | :--- |
| **Contrast ≥ 4.5:1** | **FAIL** | `MainMenu` (`L381, L668`: white on `#38bdf8` = **2.1:1**; `L709`: white on `#ec4899` = **3.6:1**); `ColorDropHUD` (`L325`: white on `#a855f7` = **3.96:1**; variable `target.accent` text); `HUD` (`L365-398`: 50% opacity `8.5px` text). | Dark `#090d16` text on bright cyan/gold/lavender fills, OR darken gradient stops to `#0369a1` / `#6d28d9`; raise all HUD muted labels to `#cbd5e1` (`>= 9:1`). |
| **Touch Targets ≥ 44×44 px** | **FAIL** | `MainMenu` pills/tabs/chips (`26–32px`), `ESC // MENÜ` across all 3 HUDs (`29px`), Sniper zoom slider track (`< 24px` wide). | Enforce `minHeight: 44px; minWidth: 44px` on every interactive button (using transparent hit-padding where visual pill needs to stay sleek). |
| **Non-Color State Cues** | **CONCERNS** | `ColorDropHUD` target lacks shape/pattern badge; Sniper hitmarker headshot vs body relies primarily on gold vs red; `TİTREŞİM` toggle (`MainMenu:460`) only changes background color (text stays `TİTREŞİM` with no `AÇIK/KAPALI` label!). | Add shape/pattern swatch to ColorDrop target; distinct double-chevron geometry for headshot; change vibration button text to `TİTREŞİM AÇIK` / `KAPALI`. |
| **Minimum Font Size** | **FAIL** | `HUD.tsx` uses `8.5px` and `9px` labels; `SumoHUD`/`ColorDropHUD`/`MobileControls` use `8.5px–9px` micro-text. | Set hard minimum `11px` for readable labels (`10.5px` uppercase bold max floor for secondary badges). |
| **Keyboard-Only Navigation** | **FAIL** | `MainMenu` removes focus ring (`outline: 'none'` on inputs `L185, L399`), no `:focus-visible` ring styles on buttons, no `Escape` to close drawers, no `role="tablist"` / `aria-pressed`. | Add global `:focus-visible` high-contrast ring (`2px solid #facc15; outline-offset: 2px`), `Escape` drawer dismissal, and ARIA semantics. |
| **Gamepad-Only Usability** | **NOT ASSESSED / GAP** | Zero gamepad focus management or button prompt mapping in any of the 5 files. | Coordinate with `ui-programmer` & `accessibility-specialist` to add roving tabindex + gamepad button-glyph switcher if gamepad is in scope for web release. |
| **Subtitles for Speech/VO** | **FAIL** | `MainMenu:469` enables `TÜRKÇE SPİKER` voice announcer, yet no subtitle bar or caption toggle exists in any HUD. | Add an optional compact bottom-top subtitle ticker (`zIndex: 22`) for all announcer callouts, controllable via `OYUN AYARLARI`. |
| **Skippable / Reduced Motion** | **CONCERNS** | Pulsing `blood-vignette`, `chaos-toast-pop`, and rain lens drops have no `prefers-reduced-motion` guard or toggle. | Honor `@media (prefers-reduced-motion: reduce)` + in-game `AZALTILMIŞ HAREKET` toggle to freeze pulsing overlays and simplify transitions. |
| **Safe Scaling (844×390 & 1280×720)** | **FAIL** | `MainMenu` overflows `844×390`; `HUD` scope `520×520` clips; `SumoHUD`/`ColorDropHUD` podiums clip; zero `env(safe-area-inset-*)` support. | Implement responsive landscape rules, `min(86vmin, 520px)` scope, scrollable podiums, and safe-area insets. |

---

## 7. Prioritized Action Plan & Cross-Role Handoffs

### Phase 1 — P0 Ship-Blockers (Fix Immediately)
1. **Unify `inputMode` (`desktop` | `touch`) in `useGameStore`** (`ui-programmer`): Gate Sumo/ColorDrop touch buttons and PC hint strips properly; add reversible `PC UI ↔ TOUCH UI` toggle; switch touch zones to Pointer Events.
2. **Fix Z-Index & Gesture Safe Top Margin** (`ui-programmer`): Restructure layers per Section 2.2 so `ESC // MENÜ` (`z: 25`, `>= 44×44`) sits above gesture zones (`z: 15`, `top: 56px+`), and add the missing `partyMode === 'sniper'` guard to Sniper touch controls.
3. **Fix `844×390` Layout Clipping & Safe Areas** (`ui-programmer`): Make `MainMenu` non-wrapping single-row header + compact horizontal-scroll map strip; change Sniper scope SVG to `min(86vmin, 520px)`; make Sumo/ColorDrop podiums scrollable/two-column; apply `env(safe-area-inset-*)` everywhere.

### Phase 2 — P1 High-Impact UX & Game-Feel Polish
4. **Ergonomic Right-Thumb Radial Arcs + Icon-First Touch Pads** (`ui-programmer` + `art-director`): Re-layout Runner (`ZIPLA` in prime bottom-right, `ALAY` moved out), Sumo (4-button thumb arc), and ColorDrop; remove keyboard letters (`G/E/Z/C`) from touch buttons; replace native Sniper vertical zoom slider with `2X/4X/6X` tactile pills.
5. **Visual Identity Unification & Contrast Fixes** (`art-director` + `ui-programmer`): Apply shared surface/radius/typography tokens, fix all AA contrast failures (`KAÇAK OYNA`, `ARENAYA GİR`, `ColorDrop TEKRAR OYNA`), unify `MatchSummaryModal`, standardize Turkish strings, and route all UI clicks through `audioManager`.
6. **Game-Feel Feedback Upgrade** (`ui-programmer` + `art-director`): Add SVG radial cooldown rings + ready flash on all abilities/actions, dark-outlined crosshairs + animated multi-cue hitmarkers, reload progress ring/bar + low-ammo warning, and ColorDrop colorblind-safe target swatch + urgency bar.

### Phase 3 — P2 Accessibility & Governance Depth
7. **Formalize Missing UX/A11y Specs** (`accessibility-specialist` + `ux-designer`): Author `design/accessibility-requirements.md` and `design/ux/interaction-patterns.md`; add announcer subtitles, reduced-motion mode, `:focus-visible` keyboard navigation, and decouple the `1600ms` reload `setTimeout` from `MobileControls.tsx` into weapon/store logic.
