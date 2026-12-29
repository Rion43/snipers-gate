# SNIPER'S GATE — HUD UX Overhaul Specification

**Owner:** UX Designer (`team-ui`)  
**Target Viewports:** Mobile-First Landscape (`844×390`, primary) & Desktop (`1280×720`, secondary)  
**Scope:** `HUD.tsx` (Sniper & Runner), `SumoHUD.tsx`, `ColorDropHUD.tsx`, `MobileControls.tsx`, `ChaosAbilityHUD.tsx`, `IntroOverlay.tsx`  
**Audit Evidence:**
- `production/qa/evidence/v28_hud_sniper.png`
- `production/qa/evidence/v28_hud_runner.png`
- `production/qa/evidence/v28_hud_sumo.png`
- `production/qa/evidence/v28_hud_colordrop.png`

---

## 1. Accessibility Baseline & Assumed Tier

> **Missing Project Document Notice:** `design/accessibility-requirements.md` is **absent** from the repository. Until `accessibility-specialist` authors and ratifies project-specific criteria, this specification operates under the **Standard Accessibility Tier**:
> - **Contrast:** `>= 4.5:1` for normal text/labels, `>= 3:1` for large display numerals (`>= 24px` bold) and interactive UI boundaries against any 3D map backdrop (bright sunny Toy Room/Pool/Candy AND dark night Classic/Sumo/Color Drop).
> - **Touch Targets:** Minimum `44×44px` hit area for every interactive control (including icon-only menu/skip buttons and zoom pills), with `>= 8px` dead-space gap between adjacent touch targets.
> - **Non-Color Redundancy:** Every status, warning, target, and cooldown must pair color with shape, icon, or text (e.g., Color Drop target tile shows both swatch + symbol/text name; Runner low HP shows 1/2 pips + `YARALI` label + pulsing vignette; Sniper low ammo shows 1/5 pips + `R` badge).
> - **Input Parity:** Full keyboard/mouse playability on desktop (`ESC`, `WASD`, `Space`, `Shift`, `E`, `V`/`Q`, `R`, `T`, `1–3`) and full touch playability on mobile landscape without requiring hover states.
> - **Motion Safety:** All HUD pop/pulse animations (`chaos-count-pop`, blood vignette, ready flash) must degrade to clean opacity transitions under `prefers-reduced-motion: reduce`.

---

## 2. Diagnostic Audit: Why the Current HUD Feels "AI-Generated" & Cluttered

Inspecting all four v28 screenshots reveals five systemic UX anti-patterns:

1. **Uniform "Dashboard Pill" Overload:** Every HUD element—passive telemetry, role tags, ability paragraphs, leaderboards, and keycap lists—uses the same heavy boxed frosted pill (`blur(16px)` + accent left/top border + drop shadow). Commercial action games reserve boxed containers for interactive controls or urgent alerts, letting passive telemetry sit lightly over the viewport with clean typography and subtle scrims. *(Note: exact visual surface treatment is deferred to `art-director`; UX specifies density, grouping, and chrome reduction.)*
2. **Permanent Bottom-Left Keyboard Manuals:** All four modes lock a wide multi-key cheat sheet (`maxWidth: 490px`, wrapping to 2 rows in Sniper & Runner) into the bottom-left corner for the entire match, obscuring ~8–12% of the lower viewport.
3. **Desktop/Touch Control Leakage:** `SumoHUD.tsx` and `ColorDropHUD.tsx` render giant 64–82px circular mobile touch buttons (`YUMRUK`, `ZIPLA`, `ATIL`, `DEMİR MOD`, `İT / VUR`, `KARIŞTIRICI`) on **desktop PC** (`inputMode !== 'touch'`), duplicating the bottom-left PC keybind bar at the exact same time.
4. **Duplicated Ability Descriptions:** `SumoHUD.tsx`, `ColorDropHUD.tsx`, and `ChaosAbilityHUD.tsx` all pin a 230–290px multi-line prose card top-left for the entire match while simultaneously showing an ability button bottom-right. Players cannot read prose mid-brawl.
5. **Viewport Crowding on 844×390 Landscape:**
   - Top-center capsules are 58–74px tall (`ColorDropHUD` clips the top edge of the 3D jumbotron).
   - 4-row leaderboards (`170×115px`) eat nearly a third of the right-hand vertical height on mobile.
   - `ChaosAbilityHUD`'s hardcoded `right: 22, bottom: 158` button collides with Sniper's right-edge zoom pills (`top: 48%`) on 390px-tall screens.

---

## 3. Global Viewport Budget & Safe Zones

Target HUD coverage: **<= 12% of viewport area on Desktop (`1280×720`)** and **<= 16% on Mobile Landscape (`844×390`, excluding active thumb overlays)**.

| Zone | Coordinates (`844×390` Mobile / `1280×720` Desktop) | Allowed Content | Hard Constraints |
|---|---|---|---|
| **Top-Left** | `top: 10px, left: 12px` (`14px / 16px` desktop) | Compact Menu/Pause trigger ONLY | Max `44×44px` touch / `36×36px` desktop (no trailing role badges or stacked ability paragraphs). |
| **Top-Center** | `top: 10px`, centered | Single-row Match Telemetry strip | Height **<= 40px** (mobile) / **<= 44px** (desktop). Must never overlap Color Drop's 3D jumbotron. |
| **Top-Right** | `top: 10px, right: 12px` (`14px / 16px` desktop) | Killfeed (Sniper/Runner) OR Compact Rank Indicator (Sumo/Color Drop) | Max 2 rows on mobile (`<= 64px` tall), max 3 rows on desktop. |
| **Center Stage** | Center `40% × 40%` | Crosshair / Scope / Hitmarker / Transient Toasts / 3-2-1 Countdown | Zero persistent widgets. Toasts sit at `top: 58px` (below slim top bar), auto-dismiss `<= 2.2s`. |
| **Bottom-Left** | `left: 0..38%`, `bottom: 0..160px` | Touch: Floating Virtual Joystick ONLY. Desktop: Empty (or auto-fading 1-line micro-hint on match start). | Zero persistent multi-row keybind boxes. |
| **Bottom-Center** | `bottom: 12px`, centered | Runner Vitals/Stance OR Sniper Ammo + Flanking Cooldown Pips (PC) | Height **<= 34px**, width **<= 240px** so it never intrudes into mobile left/right thumb arcs. |
| **Bottom-Right** | `right: 0..38%`, `bottom: 0..180px` | Touch: Ergonomic Thumb-Arc Action Cluster. Desktop: Compact Cooldown-Only Action Dock (Sumo/Color Drop/Chaos). | All touch targets `>= 44×44px`, `>= 8px` spacing. Never render 82px touch circles on desktop. |

---

## 4. Removed / Merged Element Disposition (No Silent Goal Drops)

| Element & Component | Action | What It Did for the Player | Where That Goal Now Lives |
|---|---|---|---|
| `KULE · SNIPER` / `KAÇAK · RUNNER` pill (`HUD.tsx`) | **REMOVE** | Reminded the player of their current role. | Redundant: 1st-person rifle + crosshair vs. 3rd-person runner + gate distance communicate role instantaneously; role is also announced in `IntroOverlay`. |
| `DOKUNMATİK` button (`MobileControls.tsx`) | **REMOVE from HUD** | Allowed desktop testers/hybrid laptop users to manually switch to touch controls. | Touch already auto-activates on `touchstart`. **Flagged Goal:** Add a "Touch Controls: Auto / On / Off" toggle inside the Main Menu / Pause Settings modal so hybrid-device users keep manual override without cluttering gameplay HUD. |
| Persistent bottom-left PC keycap bars (`MobileControls.tsx`, `SumoHUD.tsx`, `ColorDropHUD.tsx`) | **REPLACE / PROGRESSIVE DISCLOSURE** | Taught controls and showed Sniper Breath/Thermal cooldowns. | (1) Cooldown-bearing keys (`SHIFT` Breath, `T` Thermal, `E` Ability, `V` Chaos) move into compact status icons with inline keycaps. (2) Movement/core keybinds show as a subtle, single-line **auto-fading onboarding hint** for the first `6s` of Round 1, plus an on-demand `H` (Help) hold-to-peek trigger. |
| Persistent top-left Ability Description Cards (`SumoHUD.tsx`, `ColorDropHUD.tsx`, `ChaosAbilityHUD.tsx`) | **MERGE & COLLAPSE** | Told the player which random ability they rolled and what it does. | Shown prominently during the **3-second round countdown** (Sumo/Color Drop) or **5-second roulette reveal + 3s toast** (Chaos). During live play, only the single compact icon + cooldown ring + keycap/short label remains (desktop hover or touch long-press can reveal the 1-line tooltip if needed). |
| Giant 82px circular touch buttons on Desktop (`SumoHUD.tsx`, `ColorDropHUD.tsx`) | **SPLIT BY `inputMode`** | Gave visual feedback on punch/dash/ability cooldowns and clickable triggers. | On `inputMode === 'touch'`, keep the ergonomic thumb-arc circles. On `inputMode !== 'touch'`, replace with a sleek horizontal **compact cooldown dock** (38–42px icon tiles with keycap badges, bottom-right) — removing `ZIPLA` and `YUMRUK` giant circles while preserving cooldown visibility for `ATIL [SHIFT]` and `ABILITY [E]`. |
| `CANLI YAYIN` pill (`IntroOverlay.tsx`) | **REMOVE** | Decorative broadcast flavor. | Pure clutter; Arena name + countdown already establish broadcast framing. |
| `← MENÜ [ESC]` wide pill (All HUDs) | **SIMPLIFY** | Returned player to Main Menu. | Compact `44×44px` icon button (`←` or `≡`) top-left; desktop shows tiny `ESC` sub-tag only. |

---

## 5. Component-by-Component UX Specification

### 5.1 `HUD.tsx` (Sniper & Runner)

- **Top-Left:** Single compact Menu Exit icon button (`44×44px` touch, `36×36px` desktop + micro `ESC` tag). Remove `KULE · SNIPER` / `KAÇAK · RUNNER` badge.
- **Top-Center (Single-Row Telemetry, `<= 40px` tall):**
  - **Sniper:** `1:59  |  7 AKTİF · 0 KAÇAN` (inline label + value or ultra-tight stacked numerals, `tabular-nums`). When `alarmActive`, timer turns urgent red with inline `KAPI 45%` pill underneath (no height jump of the main bar).
  - **Runner:** `1:59  |  4 AKTİF  |  93M KAPI` — drop `KAÇAN` counter for Runner (low mid-sprint relevance compared to alive allies and gate distance; `KAÇTI` events already appear in the killfeed).
- **Top-Right (Killfeed):** Cap visible entries at **3 on desktop, 2 on mobile landscape**. Compact single-line format: `[Killer] [Icon/Tag: HS | AWP | KAÇTI] [Victim]`, auto-fade after `4s`.
- **Bottom-Center:**
  - **Sniper:** Compact ammo group — 5 `.338` bullet pips + `5 / 10` numerals + thin 3px reload progress bar when `isReloading`. On **Desktop (`!isTouchMode`)**, flank the ammo counter with two minimal status pills (`[SHIFT] NEFES` and `[T] TERMAL` showing active/cooldown seconds) so cooldown info is preserved after removing the bottom-left keycap box.
  - **Runner:** Slim horizontal vitals + stance indicator (`<= 32px` tall): 2 segmented HP pips (green when 2/2, pulsing red + `YARALI` text label when 1/2 for non-color redundancy) `|` Stance vector icon (drop `SAĞLIKLI` and `AYAKTA` text when standing at full HP; show brief `EĞİLME` / `YATIŞ` label or clear icon tint when crouched/prone).
- **Reticle, Scope & Warnings (Keep & Preserve):** High-contrast dark-outlined unscoped crosshair, mil-dot scope overlay, multi-shape colorblind-safe hitmarker (diamond headshot / X body), `TERMAL TARAMA AKTİF` top warning (repositioned to `top: 56px`), and `İLK YARDIM` progress bar (`bottom: 58px`) remain intact.

---

### 5.2 `SumoHUD.tsx` (Including New 3-Second Between-Round Countdown)

- **Top-Left:** Compact Menu Exit icon button ONLY. **Remove** the permanent top-left `localAbility` description card.
- **Top-Center (`<= 40px` tall):** Single-row telemetry: `R1/3  |  6/6 AYAKTA  |  88/88 ZEMİN` (switches to urgent `SON MERKEZ` when `intactTiles === 0`). Shortening `RAUND` → `R1/3` and `SAĞLAM ZEMİN` → `ZEMİN` prevents horizontal overflow on `844×390`.
- **Top-Right (Simplified Leaderboard):**
  - **Desktop (`1280×720`):** Compact 3-row transparent list (Top 3; if local player is #4–#6, show Top 2 + Local Player row), right-aligned, tabular scores, no heavy card border.
  - **Mobile (`844×390`):** Ultra-compact 2-row micro-strip (Leader `#1` + Local Player if not #1, else `#1` & `#2`), max width `132px`.
- **NEW: 3-Second Between-Round Countdown (`3 - 2 - 1`):**
  - **Trigger State:** Driven by existing `useSumoStore((s) => s.roundCountdownUntil)` (set to `performance.now() + 3000` in `startNextRound()`, and should also be triggered on Round 1 start if desired, or right after `IntroOverlay` ends).
  - **Layout & Hierarchy (Center Stage, `pointerEvents: 'none'`, `zIndex: 30`):**
    1. **Round Header (above numeral):** `RAUND {round} / {totalRounds}` — clean uppercase tracking, subtle dark text-shadow, no heavy box.
    2. **Hero Countdown Numeral:** `Math.ceil((roundCountdownUntil - now) / 1000)` clamped to `3 → 2 → 1`, followed by a brief `400ms` **`DÖVÜŞ!`** (or `BAŞLA!`) flash on `0` as controls unlock. Size: `clamp(64px, 12vw, 112px)` bold display font with high-contrast dark stroke (`>= 4.5:1` over arena floor).
    3. **New Ability Callout (below numeral):** Compact single-row preview of the newly rolled `localAbility`: `[Accent Dot/Icon] {localAbility.name} [E] — {localAbility.description}`. This replaces the removed permanent top-left paragraph card—giving players 3 full seconds of freeze-time to read their new ability before movement unlocks!
  - **Feedback Sync:** Play `countdown_tick` SFX + light haptic tap on each integer transition (`3`, `2`, `1`) and `countdown_go` SFX + medium haptic pulse on `0`.
  - **Input Guard:** During `roundCountdownUntil > now`, action buttons render at `0.45` opacity (`disabled`) so the player sees controls are locked until `DÖVÜŞ!`.
  - **Animation:** Scale-pop (`1.25 → 1.0`) per tick; under `prefers-reduced-motion: reduce`, use clean opacity fade.
  - **Re-render Note for `ui-programmer`:** `SumoHUD` needs a lightweight `requestAnimationFrame` or `100ms` interval tick while `roundCountdownUntil > performance.now()` so the `3 → 2 → 1` numeral updates smoothly even if other store slices are idle.
- **Bottom-Right Controls (Split by `inputMode`):**
  - **Touch (`inputMode === 'touch'`):** Keep the ergonomic right-thumb arc, slightly tightened for `844×390`:
    - Primary `YUMRUK` (`74×74px`, bottom-right corner)
    - `ATIL` (`56×56px` with SVG cooldown ring, left of Punch)
    - `ZIPLA` (`56×56px`, above Punch)
    - `localAbility.shortLabel` (`56×56px` with SVG cooldown ring, top-left diagonal of Punch — remove `[E]` text on touch!)
  - **Desktop (`inputMode !== 'touch'`):** Replace giant touch circles with a sleek **2-slot horizontal cooldown dock** (`bottom: 14px, right: 16px`, `gap: 8px`):
    - Slot 1: `ATIL [SHIFT]` (`42×42px` icon/label square with radial/fill cooldown)
    - Slot 2: `{localAbility.shortLabel} [E]` (`42×42px` accented tile with radial cooldown)
    - Remove `YUMRUK` and `ZIPLA` touch circles on desktop entirely.
- **Bottom-Left:** Remove permanent PC keycap bar. Show single-line auto-fading onboarding hint (`WASD · SOL TIK Yumruk · SPACE Zıpla · SHIFT Atıl · E Yetenek`) for `6s` on Round 1 only (fades to `0`, recallable while holding `H`).

---

### 5.3 `ColorDropHUD.tsx`

- **Top-Left:** Compact Menu Exit icon button ONLY. **Remove** the permanent top-left `localAbility` description card.
- **Top-Center (Slim Target & Wave Bar, `<= 42px` tall — Clears 3D Jumbotron!):**
  - Combine into one ultra-tight horizontal bar at `top: 10px`:
    - `R1/3` `|` **[16px Swatch/Shape Icon] `MAVİ`** `|` **`7.0s`** `|` `6/6`
    - 3px urgency bar flush along the bottom edge of the strip (turns `#ef4444` when `< 2.0s`).
  - **Remove** verbose micro-labels (`HEDEF RENK`, `TUR 1`, `AYAKTA`, `RAUND`) to cut vertical height from ~74px down to `<= 42px`, eliminating overlap with the 3D jumbotron directly behind it.
  - **Colorblind Redundancy:** When `target.kind === 'color'`, always display both the color swatch AND the high-contrast uppercase Turkish color name (`MAVİ`, `KIRMIZI`, etc.). When `target.kind === 'symbol'`, display the matching vector shape icon + symbol name.
- **Top-Right (Simplified Leaderboard):** Match `SumoHUD.tsx` — 3-row transparent list on desktop, 2-row micro-strip (`#1` + Local) on mobile landscape.
- **Between-Round / Ability Reveal Toast:** Use the existing center toast (`top: 58px`) for `2.6s` at round start to announce `RAUND {round} · {localAbility.name}: {localAbility.description}`, replacing the permanent top-left card.
- **Bottom-Right Controls (Split by `inputMode`):**
  - **Touch (`inputMode === 'touch'`):** `İT / VUR` (`74×74px`, bottom-right) + `{localAbility.shortLabel}` (`58×58px` with SVG cooldown ring, left of Push, no `[E]` keycap on touch).
  - **Desktop (`inputMode !== 'touch'`):** Single compact `{localAbility.shortLabel} [E]` cooldown tile (`44×44px`) at `bottom: 14px, right: 16px`. Remove giant `İT / VUR` touch circle on desktop.
- **Bottom-Left:** Remove permanent PC keycap bar; replace with `6s` auto-fading Round 1 onboarding micro-hint (recallable via `H`).

---

### 5.4 `MobileControls.tsx`

- **Desktop Branch (`!isTouchMode`):**
  - **Remove** the persistent 6–7 key bottom-left frosted pill box.
  - **Remove** the bottom-right `DOKUNMATİK` button from the gameplay HUD.
  - **Add** a lightweight, single-line **Auto-Fading Onboarding Strip** (bottom-left, `opacity: 1` for first `6s` of match, then fades to `0`; holding `H` brings it back at any time). For Runner, move the `E` inventory slot (`SİS` / `YEM`) into a tiny `38×38px` icon chip beside the bottom-center vitals bar so item possession is always visible without a 7-key bar.
- **Touch Branch (`isTouchMode`):**
  - **Left Floating Joystick:** Keep dynamic origin (`left: 0..48%`, `top: 56px..bottom`), resting opacity `0.38` (up to `0.9` on touch) so the arena breathes when idle.
  - **Runner Right-Thumb Arc (`844×390` ergonomics):** Replace the boxy 3×2 grid (`3 × 62px`) with a natural curved thumb arc (`gap: 8px`, `right: 14px, bottom: 14px`):
    - Prime corner: `ZIPLA` (`64×64px` circle)
    - Inner arc: `EĞİL` (`52×52px`), `YAT` (`52×52px`), `EŞYA` (`52×52px`, dimmed when empty)
    - Secondary top edge: `ALAY` (`44×44px`, replace waving-hand emoji `👋` with clean vector/text icon for visual consistency).
  - **Sniper Touch Controls:**
    - Keep `ATEŞ` primary right (`70×70px`) + secondary left (`60×60px` at `left: 14px, top: 68px` — ensures `>= 14px` clearance below the `44×44px` Menu button).
    - Keep `DÜRBÜN` (`58×58px`) and `ŞARJÖR` (`52×52px`) beside right `ATEŞ`.
    - Keep `NEFES` and `TERMAL` (`56×48px`, `gap: 8px`) at `left: 14px, bottom: 14px`.
    - Keep `2X / 4X / 6X` optical zoom pills (`44×44px`, `right: 14px`, vertically centered) when `scoped === true`.

---

### 5.5 `ChaosAbilityHUD.tsx`

- **Remove Top-Left Persistent Dock:** Eliminate the 290px top-left card (`top: 58px, left: 16px`) that duplicates the ability trigger and blocks the upper-left sightline.
- **Preserve Roulette + Transient Reveal:** After the 5s `ChaosRoulette` finishes, fire the existing `chaosToast` (`top: 58px`) for `3.0s` showing `{def.shortLabel} — {def.description}` so the player learns the ability effect once without permanent clutter.
- **Single Unified Ability Trigger (Zero Collision on `844×390`):**
  - **Desktop (`!isTouchMode`):** Compact `48×48px` circular/rounded icon + SVG cooldown ring + `[V]` (or `[Q]` for Runner) keycap badge at `bottom: 14px, right: 16px` (cleanly occupying the corner freed by removing `DOKUNMATİK`).
  - **Mobile Touch (`isTouchMode`):**
    - **Runner:** `56×56px` circular trigger with SVG cooldown ring positioned cleanly above the right-thumb arc (`right: 14px, bottom: 146px` — verified clear of the tightened 124px-tall Runner arc).
    - **Sniper:** Move to `left: 14px, bottom: 74px` (`56×56px`, directly above `NEFES`/`TERMAL`) so it **never** collides with the right-edge `2X / 4X / 6X` optical zoom pills on `390px`-tall screens!

---

### 5.6 `IntroOverlay.tsx`

- **Remove `CANLI YAYIN` pill** (top-left) — eliminates decorative AI-filler chrome.
- **Remove `HAZIRLANIYOR` pill wrapper** above player name and pill wrapper around `info.sub` — render clean tracked uppercase typography with subtle dark text-shadow directly over the cinematic camera sweep.
- **Top-Right Skip Button (`ATLA`):** Keep as the sole top-bar element during intro; ensure `>= 44×44px` touch target (`padding: 10px 18px`), showing `ATLA` on touch and `ATLA [SPACE]` on desktop.
- **Lighten Letterbox Vignettes:** Reduce top/bottom gradient height from `52px` to subtle `32px` edge scrims so the 3D arena tour shines.
- **Countdown Sync:** Keep the crisp center `3 - 2 - 1` display numerals (matching the exact typographic cadence of `SumoHUD`'s new between-round countdown for studio-wide consistency).

---

## 6. Mobile (`844×390`) & Desktop (`1280×720`) Verification Checklist

Before closing implementation, `qa-tester` and `ui-programmer` must verify on live browser screenshots at both `1280×720` and `844×390`:
- [ ] Top HUD strip height `<= 44px` across all 4 modes; `ColorDropHUD` does not overlap the 3D jumbotron.
- [ ] Zero giant circular touch buttons rendered when `inputMode !== 'touch'` (Desktop Sumo & Color Drop).
- [ ] Zero permanent multi-row PC keybind bars in bottom-left; `6s` onboarding hint fades cleanly and `H` hold-to-peek restores it.
- [ ] Zero permanent multi-line ability description cards in top-left across Sumo, Color Drop, and Chaos.
- [ ] `SumoHUD` displays `3 → 2 → 1 → DÖVÜŞ!` with new ability preview during `roundCountdownUntil`, locking action buttons until `0`.
- [ ] On `844×390` touch mode, `ChaosAbilityHUD` has `>= 12px` clearance from Sniper zoom pills and Runner thumb arc.
- [ ] Every interactive control meets `>= 44×44px` touch target and `>= 4.5:1` contrast (Standard Accessibility Tier).
