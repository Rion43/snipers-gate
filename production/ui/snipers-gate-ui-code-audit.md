# Sniper's Gate — UI Engineering, State & 60 FPS Performance Code Audit

**Role:** UI Programmer (`team-ui` pass)  
**Target Project:** `C:\Users\PC1\.gemini\antigravity\scratch\snipers-gate`  
**Scope (6 files inspected):**
- `src/ui/HUD.tsx`
- `src/ui/MainMenu.tsx`
- `src/modes/sumo/SumoHUD.tsx`
- `src/modes/colorDrop/ColorDropHUD.tsx`
- `src/controls/MobileControls.tsx`
- `src/ui/ChaosRoulette.tsx`

---

## 1. Executive Summary

The UI layer has **six P0 engineering defects** that directly cause 60 FPS full-tree React re-render storms, unclickable controls on mobile/touch, permanently stuck virtual joysticks across round transitions, frozen toast banners, and blocked 3D stage interaction in the main menu.

| Severity | Count | Key Categories |
|---|---:|---|
| **P0 — Critical** | 13 | 60 FPS Zustand re-render storms, CSS stacking context + `pointerEvents` traps, permanently stuck touch refs, `performance.now()` in render, uncancelled `setTimeout`, missing `ESC` handlers, missing `touch-action: none` |
| **P1 — High** | 14 | Mobile landscape overflow/clipping (unreachable Play CTA & Podium buttons), dual audio system (`soundEngine` vs `audioManager`), 120 Hz `setState` on `touchmove`, forced reflow in render, gameplay logic in UI, unmounted async callbacks |
| **P2 — Medium** | 9 | iOS Safari `<16px` input auto-zoom, `-webkit-backdrop-filter` fallback, negative timer formatting (`-1:-1`), `toUpperCase()` cursor jump, `Math.random()` in `useMemo`, hardcoded strings & missing `prefers-reduced-motion` |

---

## 2. Cross-Cutting Architectural Issues

### 2.1 Monolithic HUD Components Subscribing to 60 FPS Continuous Floats & Entity Maps
`HUD.tsx`, `SumoHUD.tsx`, `ColorDropHUD.tsx`, `MobileControls.tsx`, and `ChaosRoulette.tsx` all subscribe at the root component level to continuously mutating store fields (`timeLeft`, `runnerDistanceToGate`, `medkitProgress`, `gateOpenRatio`, `runners`, `fighters`, `players`, `waveTimeLeft`, `abilityCooldown`, `punchCooldown`, `dashCooldown`, `breathCooldown`, `thermalCooldown`, `freezeTimer`).
- **Impact:** Every physics tick (60 FPS) reconciles entire HUD trees, re-runs `.filter()` and `[...arr].sort()`, and recreates SVGs/inline style objects even when the displayed text (`Math.ceil(cooldown)`, `mm:ss`, `toFixed(1)`) has not changed.
- **Architectural Fix:** Extract high-frequency readouts into `React.memo` leaf widgets with quantized scalar selectors (e.g., `useGameStore((s) => Math.max(0, Math.floor(s.timeLeft)))` -> 1 Hz instead of 60 Hz; `useSumoStore((s) => s.punchCooldown > 0)` -> boolean instead of 60 Hz float).

### 2.2 Broken CSS Stacking Contexts & `pointerEvents` Traps
Current root `z-index` layering across the inspected files:
- `HUD.tsx:77` -> `position: fixed; zIndex: 15` (**creates a stacking context** trapping `ChaosRoulette` `zIndex: 35` and Match End overlay `zIndex: 40` at layer `15`)
- `MobileControls.tsx:245, 414` -> `position: fixed; zIndex: 20` (full-height `top: 0` `pointerEvents: 'auto'` touch zones paint **over** `HUD` layer `15`)
- `SumoHUD.tsx:33` / `ColorDropHUD.tsx:32` -> `position: fixed; zIndex: 24` (trapping their `zIndex: 45` podiums at layer `24`)
- `MainMenu.tsx:114` -> `position: fixed; zIndex: 30` (missing `pointerEvents: 'none'` on root, defeating child `pointerEvents: 'none'` at line 302)

**Result:** On touch devices (or desktop `TOUCH UI` mode), `MobileControls` (`zIndex: 20`) completely blocks `HUD.tsx`'s `ESC // MENÜ` button (`zIndex: 15`) and renders **on top of** `ChaosRoulette` (`zIndex: 35` trapped inside `HUD`'s `zIndex: 15`).

**Architectural Fix:** Establish a shared `Z_LAYERS` token table and avoid putting `zIndex` on full-screen wrapper containers that hold mixed-layer modals (or mount modals/roulette as siblings / React Portals):
- `TOUCH_ZONES = 10` (below HUD buttons, `top: 64` or below HUD button layer)
- `HUD_TELEMETRY = 20`
- `HUD_ACTIONS = 25` (`ESC // MENÜ`, ability/fire buttons)
- `MAIN_MENU = 30`
- `CINEMATIC_OVERLAY = 35` (`ChaosRoulette` mounted outside `HUD`'s `zIndex: 15` container)
- `MODAL_END_PODIUM = 45` (mounted outside parent HUD stacking contexts)

### 2.3 Split Audio Layer (`soundEngine` vs `audioManager`)
- `HUD.tsx` (`line 3`), `MobileControls.tsx` (`line 4`), and `ChaosRoulette.tsx` (`line 9`) call `soundEngine` directly.
- `SumoHUD.tsx` (`line 5`) and `ColorDropHUD.tsx` (`line 5`) import `audioManager` (only calling `unlock()`, never playing click SFX on buttons).
- `MainMenu.tsx` (`lines 4-5`) imports **both**: buttons call `audioManager.playSfx(...)` while the mute button at `line 453` only calls `soundEngine.syncMute()`.
- **Fix:** Route **100%** of UI SFX and mute state through `audioManager` (single audio facade) and remove direct `soundEngine` imports from all UI/control components.

### 2.4 Missing `ESC` Keyboard Handler Across All Three Mode HUDs
All three gameplay HUDs label their top-left exit button `ESC // MENÜ` (`HUD.tsx:306`, `SumoHUD.tsx:61`, `ColorDropHUD.tsx:59`), yet **none of the HUD components** attach an `Escape` `keydown` listener (nor does `MainMenu.tsx` close its Party/Settings drawer on `Escape`). Even if Sniper mode handles `ESC` in an external scene controller, Sumo and Color Drop lack `ESC` menu return and all three should share a single `useEscapeToMenu` / pause hook.

---

## 3. File-by-File Detailed Audit

---

### 3.1 `src/controls/MobileControls.tsx`

#### [P0] `zIndex: 20` Full-Height Touch Zones Trap `HUD.tsx` (`zIndex: 15`) Controls & Paint Over `ChaosRoulette`
- **Lines:** `MobileControls.tsx:245-258`, `306-319`, `414-421` (interacting with `HUD.tsx:77, 279-307, 643`)
- **Cause:** Left joystick zone (`width: '48%', height: '100%', top: 0`), right look zone (`width: '52%', height: '100%', top: 0`), and sniper full-screen look zone (`inset: 0`) all have `pointerEvents: 'auto'` inside a `zIndex: 20` container. `HUD.tsx` is at `zIndex: 15`.
- **Impact:** On every mobile device (and desktop after pressing `TOUCH UI`), tapping `ESC // MENÜ` or `<ChaosAbilityHUD />` is intercepted by the joystick/look zone—players are trapped in Sniper/Runner matches until round end.
- **Fix:** Lower `MobileControls` touch-zone backdrop layer to `zIndex: 12` (below `HUD`'s `zIndex: 15`, or raise `HUD` interactive controls to `zIndex: 25`), and give touch action buttons their own `zIndex: 25` container.

#### [P0] Stuck Touch Refs & Movement Vector Across Phase/Round Transitions
- **Lines:** `MobileControls.tsx:60-73`, `160`, `189-191`, `212`
- **Cause:** `MobileControls` stays mounted when `phase !== 'playing'` (returning `null` at line 73). If a player's finger is on the joystick or look pad when a round ends (`playing` -> `slowmo`/`ended`/`menu`), the touch-zone `div` unmounts before `onTouchEnd`/`onTouchCancel` fires. `joyTouchIdRef.current` and `lookTouchIdRef.current` remain non-null, and `inputState.moveX`/`moveY`/`autoSprint` remain non-zero.
- **Impact:** On the next round, `if (joyTouchIdRef.current !== null) return;` (`line 160`) and `if (lookTouchIdRef.current !== null) return;` (`line 212`) **permanently disable joystick and camera aim until a full page reload**, while the character keeps running in the old direction.
- **Fix:** Reset all touch refs, `joyVisual`, and `inputState` in a cleanup effect whenever `phase !== 'playing'`, `partyMode`, or `role` changes:
  ```tsx
  useEffect(() => {
    if (phase === 'playing') return;
    joyTouchIdRef.current = null;
    lookTouchIdRef.current = null;
    inputState.moveX = 0;
    inputState.moveY = 0;
    inputState.autoSprint = false;
    setJoyVisual((prev) => (prev.active ? { ...prev, active: false, dx: 0, dy: 0, sprinting: false } : prev));
  }, [phase, partyMode, role]);
  ```

#### [P0] Missing `touchAction: 'none'` & `userSelect: 'none'` on Touch Zones and Fire Buttons
- **Lines:** `MobileControls.tsx:246-258`, `306-319`, `415-421`, `424-450`, `510-544`, `589-610`
- **Cause:** Only `tacTouchBtn` (`line 630`) sets `touchAction: 'none'`. Joystick zone, look zones, sniper `ATEŞ` buttons, and zoom slider omit `touchAction: 'none'`, `userSelect: 'none'`, and `WebkitTouchCallout: 'none'`.
- **Impact:** On Mobile Safari and Chrome Android, vertical joystick/aim drags trigger pull-to-refresh, rubber-band overscroll, or address bar resize -> fires `touchcancel` mid-combat. Rapid taps on `ATEŞ` trigger double-tap zoom or text selection.
- **Fix:** Apply `touchAction: 'none'`, `userSelect: 'none'`, `WebkitUserSelect: 'none'`, `WebkitTouchCallout: 'none'` to the root touch overlay and every touch zone/button.

#### [P0] Unmounted `setTimeout` Leak & Gameplay Logic Embedded in Reload Button
- **Lines:** `MobileControls.tsx:560-569`
- **Cause:** `setTimeout(() => useGameStore.getState().finishReload(), 1600)` is uncancelled on unmount/phase change and duplicates reload duration (`1600ms`) and mag size (`5`) in UI code.
- **Impact:** Starting a reload and immediately returning to menu or restarting fires `finishReload()` into the next state 1.6s later; also diverges from keyboard reload logic.
- **Fix:** Trigger `inputState.reloadRequested = true` (or a store command) and let the gameplay simulation tick reload progress via frame-rate-independent `dt`. Never schedule gameplay state transitions via uncancelled UI `setTimeout`.

#### [P0] Sniper Mobile Controls Lack `partyMode === 'sniper'` Guard
- **Lines:** `MobileControls.tsx:243`, `413`
- **Cause:** Line 243 checks `if (role === 'runner')`, and line 413 unconditionally renders Sniper mobile controls for any non-runner role without checking `partyMode === 'sniper'`.
- **Impact:** If `role` remains `'sniper'` when entering `sumo` or `colorDrop` on mobile, the player gets full-screen Sniper aim/scope/fire controls with **no movement joystick**, making the mode unplayable.
- **Fix:** Gate runner movement joystick on `partyMode !== 'sniper' || role === 'runner'`, and explicitly guard sniper controls with `if (partyMode !== 'sniper') return null;`.

#### [P1] 60–120 Hz React `setState` on Every `touchmove` Event + Continuous Cooldown Selectors
- **Lines:** `MobileControls.tsx:41`, `43`, `64-71`, `174-196`
- **Cause:** `onLeftZoneTouchMove` calls `setJoyVisual((prev) => ({ ...prev, dx, dy, sprinting }))` on every `touchmove` event (60–120 Hz on mobile), re-rendering the entire `MobileControls` component and all touch buttons every frame. `breathCooldown` and `thermalCooldown` also trigger 60 FPS re-renders despite displaying `Math.ceil(...)` seconds.
- **Impact:** Mobile frame drops and GC churn during simultaneous movement + aiming.
- **Fix:** Move joystick knob position to a direct DOM ref (`knobRef.current.style.transform = \`translate3d(\${dx}px, \${dy}px, 0)\``) and only call `setState` when `active` or `sprinting` boolean changes. Quantize cooldown selectors: `useGameStore((s) => Math.ceil(s.breathCooldown))`.

#### [P1] One-Way `TOUCH UI` Trap on Desktop / Hybrid Touchscreen Laptops
- **Lines:** `MobileControls.tsx:52-58`, `131-152`
- **Cause:** Clicking `TOUCH UI` (or accidentally tapping a touchscreen laptop screen via `window` `touchstart`) sets `isTouchMode = true` with **no button to exit back to desktop mode**, immediately overlaying full-screen touch pads that block mouse clicks and `ESC // MENÜ`.
- **Fix:** Add a compact `PC UI` exit toggle in touch mode (at `zIndex: 25`), or detect pointer type dynamically (`pointerType === 'touch'` vs `'mouse'`).

#### [P1] Vertical `<input type="range">` Zoom Slider Compatibility & Touch Scroll
- **Lines:** `MobileControls.tsx:509-544`
- **Cause:** `writingMode: 'vertical-lr'; direction: 'rtl'` on `<input type="range">` lacks `touchAction: 'none'` and behaves inconsistently on older iOS Safari (< 17.4). It also only stops `onPointerDown`, not `onTouchStart`.
- **Fix:** Replace with discrete `2X / 4X / 6X` tap buttons or a custom pointer-captured vertical track with `touchAction: 'none'` and `aria-label="Zoom"`.

#### [P1] Direct `soundEngine` Calls Bypassing `audioManager`
- **Lines:** `MobileControls.tsx:4`, `133`, `159`, `211`, `339`, `352`, `370`, `383`, `396`, `428`, `467`, `487`, `491`, `562`, `566`, `579`, `592`
- **Fix:** Replace all `soundEngine.*` calls with `audioManager.unlock()` / `audioManager.playSfx(...)`.

---

### 3.2 `src/ui/HUD.tsx`

#### [P0] 60 FPS Full-HUD Re-render Storm via 24 Root-Level Zustand Selectors
- **Lines:** `HUD.tsx:35-74`
- **Cause:** Root `HUD` subscribes directly to `timeLeft` (`line 40`), `gateOpenRatio` (`line 42`), `runners` (`line 43`), `runnerDistanceToGate` (`line 49`), and `medkitProgress` (`line 50`). Every frame it allocates `Object.values(runners)` + two `.filter()` arrays (`lines 68-70`), recreates the 6-element rain droplet array (`lines 91-98`), and reconciles the entire 779-line component including scope SVG, killfeed, `<ChaosRoulette />`, and `<ChaosAbilityHUD />`.
- **Fix:** Split `HUD` into memoized sub-components:
  - `MatchTimerPill`: subscribes to `Math.max(0, Math.floor(s.timeLeft))` (1 Hz) and `Math.round(s.gateOpenRatio * 100)` (integer %).
  - `RunnerStatusCounts`: subscribes to scalar `aliveCount` / `escapedCount` (or `useShallow`) instead of raw `runners` map.
  - `GateDistanceReadout`: subscribes to `Math.round(s.runnerDistanceToGate)`.
  - `MedkitProgressBar`: subscribes only to `s.medkitProgress`.
  - Hoist `RAIN_DROPS` constant array outside the component.

#### [P0] Stacking Context Bug Traps `ChaosRoulette` (`zIndex: 35`) & End Screen (`zIndex: 40`) Inside `zIndex: 15`
- **Lines:** `HUD.tsx:77`, `643`, `685`
- **Cause:** Root wrapper sets `position: 'fixed', zIndex: 15`, creating a stacking context. Children with `zIndex: 35` (`ChaosRoulette`) and `zIndex: 40` (Match End Overlay) cannot escape layer `15`, so `MobileControls` (`zIndex: 20`) paints over `ChaosRoulette` and blocks `ESC // MENÜ`.
- **Fix:** Remove `zIndex: 15` from the shared wrapper (or lift `ChaosRoulette` and `MatchEndOverlay` to sibling components at root level with their own explicit `zIndex` values).

#### [P1] Fixed `520×520` Scope Reticle & Top Bar Overflow on Mobile Landscape Viewports
- **Lines:** `HUD.tsx:153-193`, `279-425`, `520-640`
- **Cause:**
  - Sniper scope `<svg width="520" height="520">` (`lines 153-156`) exceeds mobile landscape viewport heights (`375px–390px`), clipping the outer ring and vertical mil-dots; `bottom: '20%'` optic text (`line 179`) overlaps the bottom ammo bar (`line 583`).
  - Top-left (`ESC // MENÜ` + role strip), top-center telemetry (`left: '50%'`), and top-right killfeed collide horizontally below `~720px` width.
  - No `env(safe-area-inset-left/right/top/bottom)` padding for iOS Dynamic Island / home bar.
- **Fix:** Size scope SVG with `width: 'min(520px, 82vmin)'`, `height: 'min(520px, 82vmin)'`. Use responsive `clamp(...)` font/padding and `max(16px, env(safe-area-inset-left))` safe-area offsets; hide or compact role tag on `< 640px` screens.

#### [P1] Direct `soundEngine` Calls & Missing `ESC` Key Handler
- **Lines:** `HUD.tsx:3`, `290-307`, `736`, `756`
- **Cause:** Calls `soundEngine.playUiClick()` directly instead of `audioManager.playSfx('ui_click')`. Button displays `ESC // MENÜ` with no `Escape` key handler inside `HUD.tsx`.
- **Fix:** Route through `audioManager` and verify/wire an `Escape` listener (respecting pointer-lock release semantics).

#### [P2] Negative Timer Formatting (`-1:-1`) & Dead Runner Health Label (`YARALI`)
- **Lines:** `HUD.tsx:72-74`, `115`, `558-561`
- **Cause:** If `timeLeft < 0` momentarily before match end, `Math.floor(timeLeft / 60)` yields `-1` -> `"-1:-1"`. At `hp === 0`, line 561 shows `'YARALI'` instead of eliminated/dead.
- **Fix:** `const clamped = Math.max(0, timeLeft);` and handle `hp <= 0` explicitly (`ELENDİ`).

---

### 3.3 `src/modes/sumo/SumoHUD.tsx`

#### [P0] 60 FPS Full-HUD Re-render Storm + Per-Frame Array Sort
- **Lines:** `SumoHUD.tsx:18`, `20-22`, `28-29`, `214`, `260`, `270`
- **Cause:** Subscribes at root level to `fighters` (entire fighter array) and raw continuous floats `abilityCooldown`, `punchCooldown`, `dashCooldown`. Runs `fighters.filter(...)` and `[...fighters].sort(...)` on every single tick, even though `abilityCooldown` displays integers (`Math.ceil`), `dashCooldown` displays `0.1s` steps (`toFixed(1)`), and `punchCooldown` is a pure boolean (`> 0`).
- **Fix:** Isolate `SumoActionButtons` with quantized selectors (`Math.ceil(s.abilityCooldown)`, `Math.ceil(s.dashCooldown * 10)`, `s.punchCooldown > 0`), and isolate `SumoLeaderboard` subscribing only to score/alive/knockout snapshots rather than full per-frame fighter transforms.

#### [P0] Impure `performance.now()` in Render Freezes Action Banners Permanently
- **Lines:** `SumoHUD.tsx:30`, `153-175`
- **Cause:** `const showBanner = banner && banner.until > performance.now();` is evaluated only when `SumoHUD` happens to re-render. Whenever store updates pause (idle state, round end, or once 60 FPS cooldown re-renders are fixed), the banner never expires and remains stuck on screen.
- **Fix:** Extract `<SumoBanner />` with a `useEffect` timer:
  ```tsx
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!banner) { setVisible(false); return; }
    const remaining = banner.until - performance.now();
    if (remaining <= 0) { setVisible(false); return; }
    setVisible(true);
    const id = window.setTimeout(() => setVisible(false), remaining);
    return () => window.clearTimeout(id);
  }, [banner]);
  ```

#### [P0] Missing `ESC` Keyboard Handler for Menu Return
- **Lines:** `SumoHUD.tsx:47-62`
- **Cause:** Renders `ESC // MENÜ` button with no `keydown` listener for `Escape`.
- **Fix:** Add a `useEffect` `window.addEventListener('keydown', ...)` listening for `e.key === 'Escape'` while `partyMode === 'sumo' && phase === 'playing'` (and clean up on unmount).

#### [P0] Missing `touchAction: 'none'` & `userSelect: 'none'` on Mobile Action Buttons
- **Lines:** `SumoHUD.tsx:191-291`
- **Cause:** All 4 circular thumb buttons (`[E]`, `ZIPLA`, `ATIL`, `YUMRUK`) omit `touchAction: 'none'`, `userSelect: 'none'`, and `WebkitTouchCallout: 'none'`.
- **Impact:** Rapid tapping `YUMRUK`/`ZIPLA` triggers iOS Safari double-tap zoom and text selection highlight.
- **Fix:** Add `touchAction: 'none'`, `userSelect: 'none'`, `WebkitUserSelect: 'none'`, `WebkitTouchCallout: 'none'` to the action cluster and buttons.

#### [P1] Mobile Layout Collisions & Clipped Unreachable Podium Buttons
- **Lines:** `SumoHUD.tsx:35-150`, `296-309`, `312-399`
- **Cause:**
  - PC Controls Hint (`lines 296-309`, ~550px wide at `left: 16, bottom: 16`) renders unconditionally on mobile, directly overlapping the virtual joystick (`MobileControls.tsx:263`) and colliding with bottom-right action buttons on `< 900px` viewports.
  - Final Podium overlay (`lines 312-399`) uses `position: fixed; inset: 0` with **no `overflowY: 'auto'`**; on `375px–390px` tall mobile landscape screens, the 6-row leaderboard pushes `TEKRAR OYNA` and `ANA MENÜ` off-screen.
  - Top bar 3-column layout + `top: 58` ability badge collide on `< 640px` width.
- **Fix:** Hide PC Controls Hint on touch devices (`(pointer: coarse)` / shared input-mode state). Add `overflowY: 'auto'` and compact `clamp(...)` spacing on the Podium overlay, and scale top bar items for compact viewports.

#### [P1] Direct Game-State Mutation & Missing Button Audio Feedback
- **Lines:** `SumoHUD.tsx:48`, `367-370`, `384`
- **Cause:** `TEKRAR OYNA` calls `useGameStore.setState({ phase: 'intro', introTimer: 5.0 })` directly from UI code instead of invoking `useGameStore.getState().startPartyMode('sumo')` (or a dedicated replay action), and `ESC // MENÜ`, `TEKRAR OYNA`, `ANA MENÜ` play no `audioManager.playSfx('ui_click')`.
- **Also (P2, line 85):** Hardcoded `{aliveCount}/6` instead of `{aliveCount}/{fighters.length || 6}`; line 339 renders blank if `sorted[0]` is undefined; line 33 `zIndex: 24` traps podium `zIndex: 45`.

---

### 3.4 `src/modes/colorDrop/ColorDropHUD.tsx`

#### [P0] 60 FPS Full-HUD Re-render Storm + Per-Frame Array Sort
- **Lines:** `ColorDropHUD.tsx:16`, `18`, `20-21`, `27-28`, `106`, `225`, `235`
- **Cause:** Subscribes at root level to raw float `waveTimeLeft`, full `players` array, `abilityCooldown`, and `punchCooldown`. Re-runs `players.filter(...)` and `[...players].sort(...)` at 60 FPS.
- **Fix:** Split `<WaveCountdown />` (`Math.max(0, Math.ceil(s.waveTimeLeft * 10))` -> 10 Hz), `<ColorDropLeaderboard />`, and memoized `<ColorDropActionButtons />` (`Math.ceil(s.abilityCooldown)`, `s.punchCooldown > 0`).

#### [P0] Impure `performance.now()` in Render Freezes Banners Permanently
- **Lines:** `ColorDropHUD.tsx:29`, `166-187`
- **Cause:** Same defect as `SumoHUD.tsx:30` (`banner && banner.until > performance.now()`).
- **Fix:** Replace with a dedicated `<TimedBanner />` component using a cleaned-up `useEffect` `setTimeout`.

#### [P0] Missing `ESC` Keyboard Handler & Missing `touchAction: 'none'` on Buttons
- **Lines:** `ColorDropHUD.tsx:45-60`, `202-251`
- **Cause:** `ESC // MENÜ` button has no `Escape` keydown listener. Action buttons (`[E]`, `İT / VUR`) lack `touchAction: 'none'`, `userSelect: 'none'`, `WebkitTouchCallout: 'none'`.
- **Fix:** Add `Escape` listener (shared hook with Sumo) and touch CSS guards on both buttons.

#### [P1] Mobile Overlap (PC Hint Over Joystick, Top Bar Overflow, Unscrollable Podium)
- **Lines:** `ColorDropHUD.tsx:34-164`, `255-268`, `271-351`
- **Cause:**
  - PC controls hint (`lines 255-268`) renders over the left mobile joystick on touch devices.
  - 4-column center target pill + `ESC // MENÜ` + 156px scoreboard overflows horizontally on `< 740px` viewports.
  - Final Podium (`lines 271-351`) lacks `overflowY: 'auto'`, clipping `TEKRAR OYNA` / `ANA MENÜ` off-screen in mobile landscape.
- **Fix:** Hide PC hint in touch mode, add `overflowY: 'auto'` to podium, make top bar compact/responsive with `clamp(...)` and safe-area insets.

#### [P1] Direct Store Mutation, Missing UI Click SFX, Negative Timer Edge Case & Colorblind Parity
- **Lines:** `ColorDropHUD.tsx:46`, `80-95`, `106`, `112`, `319-322`, `336`
- **Cause:** Line 321 mutates `useGameStore.setState({ phase: 'intro', introTimer: 5.0 })` directly; buttons omit `audioManager.playSfx('ui_click')`; line 106 can display `"-0.0s"` if `waveTimeLeft < 0`; line 112 hardcodes `/6`; lines 80-95 rely on color accent without a secondary colorblind symbol/swatch badge when `target.kind === 'color'`.
- **Fix:** Use a store action for replay, trigger `audioManager.playSfx('ui_click')`, clamp `Math.max(0, waveTimeLeft).toFixed(1)`, use `players.length || 6`, and render a distinct icon/pattern swatch alongside color targets.

---

### 3.5 `src/ui/MainMenu.tsx`

#### [P0] Root `pointerEvents` Trap Blocks All 3D Stage Interaction
- **Lines:** `MainMenu.tsx:114-129`, `302`
- **Cause:** Root wrapper `<div style={{ position: 'fixed', inset: 0, zIndex: 30, ... }}>` omits `pointerEvents: 'none'`. The child center area at line 302 explicitly sets `pointerEvents: 'none'` to expose the live 3D canvas behind the menu, but the parent root div intercepts 100% of mouse/touch/wheel events first.
- **Fix:** Add `pointerEvents: 'none'` to the root container (`line 114`) and `pointerEvents: 'auto'` to `<header>` (`line 131`) and `<footer>` (`line 495`) (lobby and drawer cards at lines 305 & 368 already have `pointerEvents: 'auto'`).

#### [P0] Unscrollable Fixed Viewport Clips Play CTA & Fixed `420px` Drawers Overflow Mobile Phones
- **Lines:** `MainMenu.tsx:114-128`, `305`, `368`, `505-558`, `661-716`
- **Cause:**
  - Root container is `position: fixed; inset: 0; display: flex; flexDirection: column` with **no `overflowY: 'auto'`**. On mobile landscape (`667×375` / `844×390`) or narrow portrait (`375×667`), the wrapped header + 3D character strip + 5-column map grid + Kaos Modu card + Play buttons exceed viewport height, pushing the **Play CTA off-screen with zero scrollability**.
  - Map strip (`line 517`) hardcodes `gridTemplateColumns: 'repeat(5, minmax(0, 1fr))'`, crushing cards to `~60px` wide on phones.
  - Lobby card (`line 305`) and Party/Settings drawer (`line 368`) hardcode `width: 420` without `maxWidth: '100%'`, overflowing `360px–390px` phone screens and clipping the `KAPAT` button.
- **Fix:** Add `overflowY: 'auto'` + `WebkitOverflowScrolling: 'touch'` on the menu scroll container (or responsive compact layout for `@media (max-height: 500px)`), change `width: 420` to `width: 'min(420px, 100%)'`, and switch the 5-map grid to `gridTemplateColumns: 'repeat(auto-fit, minmax(108px, 1fr))'` (or horizontal scroll strip on small viewports).

#### [P1] Dual Audio Facade Mute Desync & Missing `audioManager.unlock()` Before First SFX
- **Lines:** `MainMenu.tsx:4-5`, `450-454`, `523-526`, `579-582`, `598-601`
- **Cause:** Mute toggle at line 453 calls `soundEngine.syncMute()`, while buttons call `audioManager.playSfx(...)`. Map/round/Chaos buttons (`lines 524, 580, 599`) call `playSfx` without calling `audioManager.unlock()` first, failing silently on iOS Safari if tapped as the first user gesture.
- **Fix:** Sync mute inside `audioManager`, remove `soundEngine` import, and ensure `audioManager.playSfx` auto-unlocks on user gesture.

#### [P1] Unmounted Async Socket Callbacks & Missing In-Flight Lock on Create/Join Room
- **Lines:** `MainMenu.tsx:83-111`
- **Cause:** `socketClient.createRoom` / `joinRoom` callbacks invoke `setDrawer`, `setPartyError`, and `enterLobby` asynchronously without checking if the menu is still mounted or in `'menu'` phase, and without disabling buttons while pending.
- **Impact:** Double-tapping creates duplicate rooms; slow timeout response can pull a player who already started solo play back into a lobby.
- **Fix:** Track `isMountedRef` + `pendingRoomAction` state, disable buttons while pending, and guard `if (!isMountedRef.current || useGameStore.getState().phase !== 'menu') return;` inside the callback.

#### [P2] iOS Safari `<16px` Input Auto-Zoom, Cursor Jump on `.toUpperCase()`, Missing `ESC` Drawer Close & `WebkitBackdropFilter`
- **Lines:** `MainMenu.tsx:163`, `176-191`, `203`, `367-490`, `386-401`, `726`
- **Cause:**
  - Name input (`fontSize: 12`, line 187) and room code input (`line 390`) are `< 16px`, triggering iOS Safari auto-zoom on focus that breaks the fixed game viewport.
  - `setPlayerName(e.target.value.toUpperCase())` (`line 178`) resets caret to end on mid-string edits.
  - Party/Settings drawer has no `Escape` key or backdrop-click dismissal.
  - `backdropFilter` omits `WebkitBackdropFilter` for iOS Safari < 18.
- **Fix:** Use `fontSize: 16` on mobile inputs (or scale visually with `transform`), use CSS `textTransform: 'uppercase'` + normalize on blur, add `Escape` handler for `drawer !== 'none'`, and include `WebkitBackdropFilter`. Also split `MainMenu` into a thin phase-guard component so 12 Zustand subscriptions do not stay active during gameplay.

---

### 3.6 `src/ui/ChaosRoulette.tsx`

#### [P0] 60 FPS Reconciliation of 48 Cards + SVGs & Forced Layout Read (`.clientWidth`) in Render
- **Lines:** `ChaosRoulette.tsx:32`, `94-95`, `320-410`
- **Cause:**
  - Subscribing to `freezeTimer` (`line 32`) re-renders the entire component at 60 FPS for 5 seconds (~300 renders), reconciling all 48 cards and 48 `<AbilityIcon />` SVGs (`lines 320-410`) every single frame.
  - Line 94 reads `containerRef.current?.clientWidth || 980` **directly during render**. On frame 1 `containerRef.current` is `null`, so `translateX` uses `980`, then snaps to the real width on frame 2—causing a visible horizontal jump on mobile screens (`< 980px`). Reading `clientWidth` during render also forces synchronous layout on every tick.
- **Fix:**
  - Measure `containerWidth` via `ResizeObserver` on mount into a ref.
  - Drive the reel strip's `transform: translate3d(...)` directly via a `stripRef` inside a `useGameStore.subscribe` callback (zero React renders per pixel moved!).
  - Memoize the 48-card list (`React.memo`) and only trigger React state updates on discrete transitions (`activeCardIdx`, `countdownNum`, `stage: 'spin' | 'reveal' | 'glide'`).
  - Wrap `ChaosRoulette` in `React.memo` and mount it outside `HUD.tsx`'s `zIndex: 15` container so it doesn't re-render when `HUD` updates after the 5s freeze ends.

#### [P0] Fragile `freezeTimer >= 4.9` Reset Condition & 60 FPS Audio `useEffect` Churn
- **Lines:** `ChaosRoulette.tsx:55-60`, `70-87`
- **Cause:**
  - Resetting `lastTickCardRef` and `unlockPlayedRef` only when `freezeTimer >= 4.9` fails if initial frame delta exceeds `100ms` (common on mobile right after loading a 3D map!), leaving `unlockPlayedRef.current = true` and `lastTickCardRef.current = 38` permanently stale on subsequent rounds—silencing all roulette audio.
  - Lines 70-87 include `freezeTimer` and `spinProgress` in `useEffect` deps, tearing down and re-running the effect at 60 FPS.
- **Fix:** Reset refs when roulette activation transitions from `false -> true` (or on `assignedAbilityId` / match-start event). Separate tick effect (depends only on `activeCardIdx`) from unlock effect (depends only on `isRevealStage` boolean).

#### [P1] Mobile Landscape Vertical Clipping & Hardcoded Stage 3 Glide Coordinates
- **Lines:** `ChaosRoulette.tsx:164`, `230`, `423-432`, `467-540`
- **Cause:**
  - Stage 2 reveal (`countdown` + `marginTop: 34` + `126px` medallion + `clamp(40px, 6vw, 56px)` title + description bar) totals `~460–500px` tall, clipping severely off top and bottom on `375px–390px` mobile landscape viewports.
  - Stage 3 glide uses `translate3d(-39vw, -36vh, 0) scale(0.28)` (`line 430`), which misses the actual Top-Left Ability Dock on portrait or ultrawide aspect ratios.
- **Fix:** Scale vertical spacing/medallion size with `min(..., 22vh)` / `clamp(...)` on short landscape viewports; compute Stage 3 target delta from the actual ability dock `getBoundingClientRect()` (with safe fallback).

#### [P1] Direct `soundEngine` Calls, Non-Skippable Animation & Missing `prefers-reduced-motion`
- **Lines:** `ChaosRoulette.tsx:9`, `78`, `85`, `161`, `419`, `451`
- **Cause:** Calls `soundEngine.playRouletteTick` / `playAbilityUnlock` directly instead of `audioManager`. Spinning reel + rotating conic starburst (`chaos-starburst`) ignore `window.matchMedia('(prefers-reduced-motion: reduce)')` and cannot be skipped.
- **Fix:** Route audio through `audioManager`, disable starburst spin and swap fast slot scroll for a clean cross-fade when `prefers-reduced-motion: reduce` is active.

#### [P2] Impure `Math.random()` Inside `useMemo`
- **Lines:** `ChaosRoulette.tsx:41-53`
- **Fix:** Use a lightweight deterministic PRNG seeded by `(assignedAbilityId, role)` or generate the reel once inside the match-start store action.

---

## 4. Prioritized Fix Order & Verification Checklist

1. **Stacking Context & Touch Unblocking (P0):** Fix `HUD.tsx` stacking context + `MobileControls.tsx` `zIndex` ordering + `MainMenu.tsx` root `pointerEvents: 'none'` + `MobileControls` phase-change ref cleanup + `touchAction: 'none'` everywhere.
2. **Timer & State Correctness (P0):** Fix `performance.now()` banner timers in `SumoHUD`/`ColorDropHUD`, remove UI `setTimeout` reload in `MobileControls`, add `ESC` handlers to Sumo/ColorDrop/HUD, add `partyMode === 'sniper'` guard in `MobileControls`, fix `ChaosRoulette` ref reset.
3. **60 FPS Performance Pass (P0/P1):** Split monolithic HUD components into quantized-selector `React.memo` leaves, convert joystick knob movement and ChaosRoulette reel scroll to direct DOM ref transforms, remove per-frame `.filter()`/`.sort()` on 60 Hz renders.
4. **Mobile Landscape & Safari Polish (P1/P2):** Add `overflowY: 'auto'` to `MainMenu` and Sumo/ColorDrop podiums, fix `width: 420` drawers, hide PC control hints in touch mode, scale 520px sniper scope with `vmin`, set `<input>` `fontSize >= 16px` on mobile, add `env(safe-area-inset-*)`.
5. **Audio Unification (P1):** Consolidate all `soundEngine` calls in UI/controls into `audioManager` with single mute sync.

**Verification Gate (before closing):**
- React DevTools Profiler during 10s gameplay in Sniper, Runner, Sumo, and Color Drop: verify HUD root re-renders `<= 1–2 Hz` (0 re-renders on joystick drag).
- Live visual & interaction test on **375×667 portrait**, **667×375 / 844×390 mobile landscape**, and **1280×720 desktop** (including `TOUCH UI` toggle, `ESC // MENÜ`, Podium buttons, Chaos Roulette, and Menu 3D canvas drag).
- `tsc --noEmit` + production build green.

---

## 5. Open Concerns / Cross-File Dependencies (Outside Inspected 6 Files)

- **Global `ESC` / Pointer-Lock Handler:** Could not verify whether `App.tsx`, `SniperScene`, `SumoScene`, or `ColorDropScene` registers a global `Escape` listener; none exists in the 6 inspected UI files.
- **Role Reset on Party Mode Entry:** Could not verify in `gameStore.ts` whether `startPartyMode('sumo' | 'colorDrop')` resets `role` to `'runner'`; if not, `MobileControls.tsx:413` actively breaks Sumo/Color Drop on touch devices after a Sniper match.
- **Audio Facade Sync:** Could not verify in `AudioManager.ts` / `soundEngine.ts` whether `soundEngine.syncMute()` also mutes `audioManager`; `MainMenu.tsx` calls `soundEngine.syncMute()` while playing UI SFX through `audioManager`.
- **Store Mutation Frequency:** Could not verify in `sumoStore.ts` / `colorDropStore.ts` / `gameStore.ts` whether `fighters`, `players`, and `runners` arrays/maps are replaced every frame or only on discrete state transitions—their HUD selectors should be isolated regardless to guarantee immunity to 60 FPS updates.
- **CSS Definitions:** Could not inspect global CSS for `.lens-drop`, `.blood-vignette`, `.chaos-starburst`, `.chaos-toast-pop` to verify `prefers-reduced-motion` media queries or GPU-composited properties.
