# Mobile Touch UI & Sniper/Runner HUD — UX Audit

**Project:** Sniper's Gate  
**Auditor:** UX Designer (`team-ui`)  
**Target Viewports Audited:** iPhone Landscape (`844×390`, ~`320–340px` usable innerHeight in Safari) & Android Landscape (`915×412`)  
**Files Inspected:**
- `src/controls/MobileControls.tsx`
- `src/ui/ChaosAbilityHUD.tsx`
- `src/ui/HUD.tsx`
- `src/modes/sumo/SumoHUD.tsx`
- `src/modes/colorDrop/ColorDropHUD.tsx`
- `src/modes/crown/CrownHUD.tsx`
- `src/ui/uiTheme.ts`

---

## Executive Summary

The transparent circular touch-button aesthetic in `MobileControls.tsx` (Runner thumb-arc + Sniper bottom-right cluster) is a strong foundation with good Fitts's Law sizing (`54–74px`) and clean context-hiding for Runner Item and Sniper Reload. However, **three P0 layout collisions**, **desktop keybind leaks on touch screens**, and a **complete visual/functional divergence in Party Mode mobile controls** create real playability friction on `844×390` landscape phones.

| Severity | Count | Summary |
|---|---:|---|
| **P0 — Overlap / Broken Touch UX** | 5 | Bottom-center HUD collides with Runner Prone & Sniper Reload on 844px; `?touch=1` renders both desktop & mobile Chaos HUD; Sniper Left-Fire collides with Chaos Ability at `<=340px` height; Sniper Zoom Pills collide with Killfeed/Fire on short viewports |
| **P1 — Consistency & Clarity** | 6 | Party Modes use opaque `arcadePushBtn` (no transparency, no icons, no haptics, no `?touch=1`); desktop hotkeys (`[SHIFT]`, `[T]`, `[R]`, `[E]`, `[Z]`, `[V]`, `ESC`) leak onto mobile UI; Sniper Zoom Pills are opaque rectangles instead of transparent circles; Emote uses raw `👋` emoji |
| **P2 — Polish & Accessibility** | 4 | Missing `env(safe-area-inset-*)` for iPhone notch/home bar; missing `aria-label` on Breath/Thermal/Zoom/Chaos buttons; Thermal warning & Chaos toast share `top: 60–64px`; Top-center Runner bar can touch Killfeed when `alarmActive` |

---

## 1. Transparent Circular Mobile Controls (`MobileControls.tsx` & `ChaosAbilityHUD.tsx`)

### Verified Working
- **Thumb-arc sizing & spacing (Runner):** Jump (`70px`), Crouch (`58px`, 14px gap), Prone (`54px`, 10px gap), context-aware Item (`56px`, only renders when `inventory !== 'none'`, 14px above Crouch). All exceed the 44px minimum touch target.
- **Context-aware hiding:** Runner Item (`MobileControls.tsx:483`), Sniper Reload (`MobileControls.tsx:676`, only when `ammoInMag < 5 && ammoReserve > 0`), Sniper Zoom Pills (`MobileControls.tsx:617`, only when `scoped`), Chaos Ability (`ChaosAbilityHUD.tsx:190`, only when `def && freezeTimer <= 0`).
- **Menu clearance:** Touch zones start at `top: 56` (`MobileControls.tsx:336, 397, 541`), cleanly clearing the `42×42` menu button at `top: 12` (`y: 12..54`).

### Issues & Exact Fixes

1. **[P0] `?touch=1` renders BOTH Desktop Chaos Chip and Mobile Chaos Button simultaneously**
   - **Where:** `src/ui/ChaosAbilityHUD.tsx:108` vs `src/ui/ChaosAbilityHUD.tsx:190`
   - **Cause:** Line 108 checks `inputMode !== 'touch'` without checking `?touch=1`, while line 190 checks `inputMode === 'touch' || new URLSearchParams(...).get('touch') === '1'`. In touch preview, the desktop chip (`bottom: 16, right: 16`) sits directly on top of Runner Jump / Sniper Fire.
   - **Fix:** Extract a shared `isTouchMode` boolean (matching `MobileControls.tsx:10-12, 143`) and gate line 108 with `!isTouchMode` and line 190 with `isTouchMode`.

2. **[P0] Sniper Left-Side Fire vs Chaos Ability vertical collision on `<=340px` browser viewport**
   - **Where:** `src/controls/MobileControls.tsx:554-558` (`top: 84`, size `64` -> `y: 84..148`) and `src/ui/ChaosAbilityHUD.tsx:195` (`left: 18, bottom: 96`, total height `86px` -> `y: H-182..H-96`)
   - **Cause:** On `390px` height there is 60px clearance, but in mobile Safari/Chrome landscape with browser chrome (`innerHeight ≈ 320–340px`), Chaos Ability top reaches `y=138px`, overlapping Left-Side Fire (`y=148px`).
   - **Fix:**
     - Move Sniper Chaos Ability to `left: 92, bottom: 92` (forming a staggered arc above Breath/Thermal, clearing the left edge) **OR** move Left-Side Fire to `top: 66, left: 18` (`58px`) and remove the external rectangular label box below Chaos Ability (`ChaosAbilityHUD.tsx:276-290`), putting the short label inside the circle (`mobileMiniLabel`) to save `24px` of vertical height.

3. **[P0] Sniper Right-Edge Zoom Pills (`6X/4X/2X`) collide with Killfeed & Fire on short viewports + break transparent circular style**
   - **Where:** `src/controls/MobileControls.tsx:617-661`
   - **Cause:** 3× `46px` opaque dark rounded squares (`154px` tall) centered at `top: '48%'` (`y: 110..264` on 390px; `y: 81..235` on 330px). On 330px height, bottom edge (`235px`) nearly touches Fire (`y: 238..312`), while top edge collides with the Top-Right Killfeed (`HUD.tsx:395`, `top: 12, right: 14`).
   - **Fix:**
     - Convert Zoom Pills to compact `42×42` **transparent circular** pills (`borderRadius: '50%'`, `background: active ? 'rgba(250,204,21,0.22)' : 'rgba(8,12,20,0.32)'`, `backdropFilter: 'blur(6px)'`) arranged **horizontally** directly above Scope/Fire (`right: 20, bottom: 102, flexDirection: 'row', gap: 8`) — keeping the right thumb in one ergonomic zone and completely freeing the top-right Killfeed lane.

4. **[P1] Chaos Ability mobile button leaks desktop `[V]` hotkey and opaque box label**
   - **Where:** `src/ui/ChaosAbilityHUD.tsx:276-290`
   - **Cause:** Renders `{def.shortLabel} [V]` inside an opaque `TACTICAL_BG` rectangle underneath the transparent circle. Touch players have no `[V]` key.
   - **Fix:** Remove `[V]` in touch mode and render `{def.shortLabel}` as a compact translucent mini-label (or inside the bottom of the 62px circle like `mobileMiniLabel`), reducing vertical footprint by ~20px.

5. **[P1] Runner Emote button uses raw emoji `👋` instead of transparent SVG icon**
   - **Where:** `src/controls/MobileControls.tsx:506-524`
   - **Cause:** Every other Runner/Sniper button uses crisp white-stroke SVG silhouettes (`JumpSvg`, `CrouchSvg`, `ProneSvg`, `ItemSvg`), making the colored `👋` emoji visually jarring.
   - **Fix:** Replace `👋` with a minimal 20px white-stroke `EmoteSvg` (e.g., waving hand or speech/taunt silhouette) and keep consistent `opacity: 0.85`.

---

## 2. Sniper & Runner HUD (`HUD.tsx`)

### Issues & Exact Fixes

1. **[P0] Sniper Bottom-Center HUD directly overlaps Bottom-Right Reload (`ŞARJÖR`) button on `844×390` + duplicates touch controls**
   - **Where:** `src/ui/HUD.tsx:585-697`
   - **Cause:** `HUD.tsx` never reads `inputMode`. At `bottom: 18, left: 50%`, it renders `[SHIFT] NEFES`, `[T] TERMAL`, 5 round icons, `5 / 20`, and `[R] ŞARJÖR` (~`460px` wide -> `x: 192..652` on 844px). Sniper's bottom-right Reload+Scope+Fire cluster (`210px` wide at `right: 20`) starts at `x = 614px` -> **38px direct overlap**. Worse, `[SHIFT] NEFES`, `[T] TERMAL`, and `[R] ŞARJÖR` are 100% redundant on touch because those exact states already appear on the bottom-left/right circular touch buttons!
   - **Fix:** Read `isTouchMode` in `HUD.tsx`. When `isTouchMode`:
     - Hide the `[SHIFT] NEFES` & `[T] TERMAL` chips (`HUD.tsx:601-630`) and the `[R]` prefix (`HUD.tsx:685`, show `ŞARJÖR` or omit since the circular Reload button appears).
     - Keep only the ultra-compact 5-round silhouettes + `5 / 20` readout (~`135px` wide), which sits cleanly centered between the left (`x=144`) and right (`x=614`) touch clusters with >200px margin on both sides.

2. **[P0] Runner Bottom-Center HUD overlaps `YAT` (Prone) button when holding Smoke/Decoy on `844×390` + leaks `[E]` & `[Z]` hotkeys**
   - **Where:** `src/ui/HUD.tsx:459` (`[Z]`), `src/ui/HUD.tsx:499-580` (`[E] SİS BOMBASI`)
   - **Cause:** With `inventory !== 'none'`, the bottom-center bar (`100 HP | AYAKTA | [E] SİS BOMBASI`) is ~`390–410px` wide (`x: 217..627` on 844px), colliding with the Runner `YAT` (Prone) button (`right: 172..226` -> `x: 618..672`). On touch, the player already sees the context-aware Smoke/Decoy button AND active highlight on Crouch/Prone buttons.
   - **Fix:** When `isTouchMode`:
     - Hide the `[E] SİS BOMBASI / YEM TAŞI` badge (`HUD.tsx:562-579`) since the context-aware circular Item button already displays it. This trims the bar to ~`215px` (`x: 315..529`), giving ~90px clearance from Prone.
     - In `HUD.tsx:459`, strip `[Z]` on touch: `TERMAL TARAMA AKTİF · GİZLENMEK İÇİN YERE YAT`.

3. **[P1] Top-Left Menu button displays `ESC` on touch screens**
   - **Where:** `src/ui/HUD.tsx:322` (also `SumoHUD.tsx:82`, `ColorDropHUD.tsx:87`, `CrownHUD.tsx:70`)
   - **Fix:** Hide `ESC` (or render `MENÜ`) when `isTouchMode` is true.

4. **[P2] Thermal Warning Banner (`top: 60`) collides with Chaos Action Toast (`top: 64`)**
   - **Where:** `src/ui/HUD.tsx:444` vs `src/ui/ChaosAbilityHUD.tsx:89`
   - **Fix:** Offset Chaos Toast to `top: thermalActive && role === 'runner' ? 96 : 64` (or stack via a shared top-center toast slot).

5. **[P2] Top-Center Runner Match Bar can collide with Top-Right Killfeed on `844×390` when `alarmActive`**
   - **Where:** `src/ui/HUD.tsx:327-389` vs `src/ui/HUD.tsx:392-435`
   - **Fix:** On compact viewports (`isTouchMode`), reduce `HUD.tsx:336` padding from `0 22px` to `0 12px` and `gap` from `16` to `10`, and cap Killfeed to `max 2` visible entries (`killfeed.slice(0, 2)`) on mobile.

---

## 3. Party Mode Mobile Controls (`SumoHUD.tsx`, `ColorDropHUD.tsx`, `CrownHUD.tsx`)

**Verdict: NOT consistent and NOT transparent.**

1. **[P1] Opaque Arcade Buttons (`arcadePushBtn`) break transparent mobile control language**
   - **Where:** `src/ui/uiTheme.ts:108-134`, used in `SumoHUD.tsx:288-337`, `ColorDropHUD.tsx:318-342`, `CrownHUD.tsx:222-271`
   - **Cause:** All three Party Modes render 100% opaque solid circles with thick `3px solid #111318` borders and `5px` hard shadows (`156×156px` solid block in bottom-right for Sumo & Crown), obscuring falling tiles/opponents underneath. They also use text-only labels with **no SVG icons**.
   - **Fix:** Add a shared `mobileCircleBtn` helper (exported from `src/ui/uiTheme.ts` or `src/controls/MobileControls.tsx`) with translucent dark glass (`rgba(8,12,20,0.34)`, `backdropFilter: 'blur(6px)'`, colored accent ring) and crisp silhouette SVG icons for Punch, Dash, Jump, Push, and Ability. Keep the Party Mode accent colors (`#ef4444`, `#0ea5e9`, `#22c55e`, `#a855f7`, `#f59e0b`) as glowing border/icon tints so mode identity stays vibrant without blocking the 3D arena.

2. **[P1] Missing `?touch=1` preview support in all 3 Party Modes**
   - **Where:** `SumoHUD.tsx:271`, `ColorDropHUD.tsx:305`, `CrownHUD.tsx:206`
   - **Cause:** Only checks `inputMode === 'touch'`, ignoring `?touch=1`. Testing `?party=sumo&touch=1` shows the left touch joystick (`MobileControls.tsx`) alongside desktop right-side keycaps (`SumoHUD.tsx`)!
   - **Fix:** Export a single `isTouchPreview()` / `useIsTouchMode()` hook or helper and use it uniformly across `MobileControls.tsx`, `HUD.tsx`, `ChaosAbilityHUD.tsx`, `SumoHUD.tsx`, `ColorDropHUD.tsx`, and `CrownHUD.tsx`.

3. **[P1] Missing haptic feedback & touch-propagation guard on Party Mode touch containers**
   - **Where:** `SumoHUD.tsx:273-338`, `ColorDropHUD.tsx:306-343`, `CrownHUD.tsx:207-272`
   - **Cause:** None of the Party Mode buttons call `haptics.uiTap()`, and their wrapper divs omit `onTouchStart={(e) => e.stopPropagation()}`.
   - **Fix:** Add `onTouchStart={(e) => e.stopPropagation()}` on each Party Mode touch container and call `haptics.uiTap()` on every active button `onPointerDown`.

4. **[P1] Desktop `[E]` hotkey leaks into Touch Mode round countdowns**
   - **Where:** `SumoHUD.tsx:237` (`YETENEK [E]: ...`), `ColorDropHUD.tsx:268` (`YETENEK [E]: ...`)
   - **Fix:** Render `YETENEK: {localAbility.name.toUpperCase()}` when `isTouchMode` is true.

5. **[P2] Rigid 2×2 grid in Sumo & Crown vs ergonomic thumb arc**
   - **Where:** `SumoHUD.tsx:278-281`, `CrownHUD.tsx:212-215`
   - **Fix:** Arrange as a thumb arc matching Runner controls: Primary Punch/Vur (`74px`) at `right: 0, bottom: 0`; Dash (`58px`) at `right: 84, bottom: 6`; Jump (`58px`) at `right: 8, bottom: 84`; Ability (`56px`) at `right: 78, bottom: 76` — faster thumb travel (Fitts's Law) and smaller visual footprint.

---

## 4. Accessibility & Safe-Area Checklist

| Criterion | Status | Notes / Action |
|---|---|---|
| Minimum 44×44 touch targets | **PASS** | All buttons are `44–82px`. |
| Safe-area insets (iPhone notch / home bar) | **FAIL (P2)** | Apply `max(18px, env(safe-area-inset-left))`, `max(20px, env(safe-area-inset-right))`, `max(18px, env(safe-area-inset-bottom))` to all edge-anchored controls in `MobileControls.tsx`, `ChaosAbilityHUD.tsx`, `HUD.tsx`, and Party HUDs. |
| Screen-reader / `aria-label` coverage | **PARTIAL (P2)** | Add `aria-label` to Breath (`MobileControls.tsx:576`), Thermal (`MobileControls.tsx:594`), Zoom pills (`MobileControls.tsx:635`), Chaos button (`ChaosAbilityHUD.tsx:204`), and all Party Mode touch buttons. |
| Colorblind-safe indicators | **PASS** | Hitmarkers use distinct shapes (diamond/X/square); buttons pair icons/labels with color. |
| Keyboard + Touch separation | **FAIL (P0/P1)** | Desktop keybind strings (`[SHIFT]`, `[T]`, `[R]`, `[E]`, `[Z]`, `[V]`, `ESC`) still render in touch mode. |

---

## 5. Recommended Fix Order for `ui-programmer`

1. **Shared `useIsTouchMode()` helper** (fixes `?touch=1` divergence in `ChaosAbilityHUD.tsx:108`, `HUD.tsx`, and all 3 Party HUDs).
2. **`HUD.tsx` mobile cleanup** (hide redundant `[SHIFT]`/`[T]`/`[R]`/`[E]`/`[Z]`/`ESC` hints in touch mode -> eliminates both `844×390` bottom-center overlaps).
3. **Sniper touch layout polish** (`MobileControls.tsx:617-661` horizontal transparent circular Zoom pills above Scope/Fire; `ChaosAbilityHUD.tsx:195, 276-290` remove external `[V]` box and stagger Sniper Chaos button).
4. **Party Mode transparent circular controls** (`SumoHUD.tsx`, `ColorDropHUD.tsx`, `CrownHUD.tsx` -> adopt shared transparent `mobileCircleBtn` + SVGs + `haptics.uiTap()` + thumb-arc layout).
5. **Safe-area insets & `aria-label` pass** across all touch overlays.
