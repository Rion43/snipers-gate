# Sniper's Gate — Audio Mix, Mute Sync & SFX Polish Audit

**Date:** 2026-12-28  
**Author:** Sound Designer (`team-polish`)  
**Scope Inspected:**
- [`src/audio/AudioManager.ts`](file:///C:/Users/PC1/.gemini/antigravity/scratch/snipers-gate/src/audio/AudioManager.ts)
- [`src/audio/soundEngine.ts`](file:///C:/Users/PC1/.gemini/antigravity/scratch/snipers-gate/src/audio/soundEngine.ts)

---

## 1. Executive Summary

Both `AudioManager` and `SoundEngine` have solid foundations (35 CC0 SFX slots, pitch jitter, procedural foley fallbacks, and a dynamics compressor), but **five structural audio defects** undermine polish across all 3 modes:

1. **Broken Mute Sync (High Severity):** `AudioManager` and `SoundEngine` run **two independent `AudioContext`s**. `soundEngine.syncMute()` only silences `soundEngine.masterGain`; `AudioManager` has **no `syncMute()`**, leaving active CC0 buffers, custom IndexedDB `HTMLAudioElement` voice clips, and active `speechSynthesis` utterances playing after mute.
2. **Split Headroom & Post-Compressor Clipping:** Summing two separate compressed `AudioContext`s plus uncompressed `new Audio()` voice clips (`volume: 0.95`) at the OS mixer causes hard digital clipping during busy combat/victory moments.
3. **Zero Cooldown / Voice Throttling:** Rapid events (`roulette_tick`, `tile_drop`, `footstep_*`, `bullet_whizz`, `body_hit`, `punch`, `ui_click`) stack unbounded overlapping voices, causing compressor pumping and transient mud.
4. **Harsh / Overdriven Synth Patches & Unfiltered Reverb:** `playFlashbang()` outputs a piercing **1.9 s, 3850 Hz** pure sine; `playSniperShot()` sums **> +9.5 dBFS** pre-compressor; `playIceFreeze()` uses a resonant `Q = 4.0` highpass at 6.5 kHz; the 1.85 s concrete reverb has no high-pass filter, muddying sub-bass explosions.
5. **Broken/Missing Synth Fallbacks:** `AudioManager.playSynthFallback()` routes `body_hit`, `crate_break`, `gate_escape`, and `heal_chime` to generic synths instead of `soundEngine`'s existing dedicated methods, and leaves `intro_riser`, `applause`, and `footstep_*` completely silent if uncached.

---

## 2. Mute & Settings Sync Audit

### Current Behavior (Broken)

| Audio Source | Owner | Gated on New Trigger? | Silenced Mid-Playback on Mute? |
|---|---|---|---|
| Procedural Web Audio SFX | `soundEngine.ts` (`masterGain`) | Yes (`ensureContext()`) | Yes, via `soundEngine.syncMute()` (L104–108) |
| Cached CC0 SFX Buffers | `AudioManager.ts` (`this.bus`) | Yes (`tryPlayCachedSfx` L176) | **NO** — `this.bus.gain` is never ramped to `0` |
| Custom Voice Studio Clips | `AudioManager.ts` (`new Audio()` L294) | Yes (`playVoiceEvent` L288) | **NO** — `HTMLAudioElement` is untracked and outside Web Audio |
| Turkish Web Speech Announcer | `AudioManager.ts` (`speechSynthesis` L319) | Yes (`playVoiceEvent` L288) | **NO** — `speechSynthesis.cancel()` is never called on mute |
| Delayed Reload Bolt Cycle | `soundEngine.ts` (`setTimeout` L217, L231) | Yes (when timer fires) | Timer is never cleared on mute/mode reset |

### Minimal Concrete Fixes

1. **Unify on ONE `AudioContext` and ONE Master Bus (`masterGain -> masterCompressor -> destination`):**
   - Have `AudioManager` own the singleton `AudioContext`, `masterGain`, and `DynamicsCompressorNode`, and expose `getAudioGraph(): { ctx, masterGain } | null` for `soundEngine` (eliminating the second `AudioContext` and the circular import ping-pong).
   - Add `audioManager.syncMute()` (and have `soundEngine.syncMute()` delegate to it, or subscribe directly once to `useGameStore` changes on `settings.soundEnabled`):
     - Ramp `masterGain.gain.setTargetAtTime(enabled ? 0.85 : 0, ctx.currentTime, 0.04)`.
     - If `!enabled`, call `window.speechSynthesis?.cancel()` and stop/pause any active voice playback.
     - Clear any pending `reloadBoltTimer` in `soundEngine`.
2. **Route Custom Voice Studio recordings through Web Audio (or track active `HTMLAudioElement`):**
   - Preferred minimal fix: decode custom voice `Blob` via `ctx.decodeAudioData(await blob.arrayBuffer())` into a `voiceBufferCache` and play it through `masterGain` (at `gain = 0.85`). It automatically obeys `masterGain` mute ramps and master compression with zero extra elements.
   - Fallback minimal fix: store `private activeVoiceAudio: HTMLAudioElement | null = null`, pause/clear it on new voice event and inside `syncMute()`.

---

## 3. Compressor, Reverb & Gain Balance Spec

### 3.1 Master Bus & Compressor Tuning

| Parameter | Current (`AudioManager` / `SoundEngine`) | Recommended Unified Master Bus | Rationale |
|---|---|---|---|
| `masterGain` | `0.92` / `0.92` (split across 2 contexts) | **`0.85`** (single shared bus) | Leaves ~1.4 dB headroom before threshold; prevents post-compressor OS clipping |
| `compressor.threshold` | `-12 dB` / `-10 dB` | **`-14 dB`** | Catches overlapping gunshots + UI + voice smoothly |
| `compressor.knee` | `14 dB` / `14 dB` | **`12 dB`** | Smooth transition without dulling transients |
| `compressor.ratio` | `5:1` / `6:1` | **`4:1`** | Punchy glue without audible pumping on rapid bursts |
| `compressor.attack` | `0.003 s` / `0.002 s` | **`0.003 s`** | Preserves initial gunshot/hit crack transient |
| `compressor.release` | `0.14 s` / `0.16 s` | **`0.15 s`** | Recovers cleanly between rapid shots/ticks |

### 3.2 Reverb Return Clarity (`soundEngine.ts` L72–78)

- **Issue:** `reverbSend` (`gain = 0.48`) feeds the 1.85 s concrete `ConvolverNode` straight into `masterGain` with **no high-pass filter**. Low-end energy from `playSniperShot` and `playShockwave` builds sub-150 Hz mud in the tail.
- **Fix:**
  - Insert a `BiquadFilterNode` (`type: 'highpass'`, `frequency: 200`, `Q: 0.7`) between `conv` and `masterGain`: `revSend -> conv -> revHp -> masterGain`.
  - Lower `revSend.gain.value` from `0.48` to **`0.32`** to keep the courtyard tail atmospheric without washing out combat clarity.

### 3.3 Tiered Mix Table & Per-Key Cooldowns (`AudioManager.ts`)

Currently `audioManager.playSfx(key)` defaults every key to `volume = 0.72` (making `ui_click` nearly as loud as `headshot`), and has zero cooldown throttling. Add `SFX_DEFAULT_VOLUME` and `SFX_COOLDOWN_MS` lookup maps:

| Mix Tier | Target Gain | Keys | Min Cooldown (ms) | Pitch Jitter |
|---|---|---|---|---|
| **Tier 1 — Hero Combat / Peak Moments** | `0.80–0.85` | `sniper_shot` (0.85), `headshot` (0.80), `explosion` (0.82), `gate_escape` (0.80), `victory` (0.78) | `sniper_shot`: 60, `headshot`: 50, `explosion`: 90, `gate_escape`: 200, `victory`: 300 | `0.02–0.04` |
| **Tier 2 — Gameplay Impacts & Abilities** | `0.60–0.72` | `body_hit` (0.70), `punch` (0.68), `slam` (0.70), `crate_break` (0.70), `ice_freeze` (0.66), `flashbang` (0.68), `ability_unlock` (0.70), `powerup` (0.66), `reload` (0.62), `bolt_cycle` (0.58), `spring` (0.64), `whoosh` (0.60), `tile_drop` (0.58) | `body_hit`/`punch`: 55, `tile_drop`: 65, `crate_break`: 60, `slam`: 80, others: 50 | `0.04–0.07` |
| **Tier 3 — Spatial / Status / Timers** | `0.45–0.56` | `bullet_whizz` (0.54), `heal_chime` (0.56), `ability_ready` (0.50), `alarm_beep` (0.46), `countdown_tick` (0.52), `countdown_go` (0.68), `roulette_tick` (0.48), `fall_whistle` (0.52), `splash` (0.54), `pop` (0.52), `confetti` (0.48), `intro_riser` (0.58) | `roulette_tick`: 35, `bullet_whizz`: 80, `pop`/`confetti`: 45, `alarm_beep`: 250 | `0.02–0.08` |
| **Tier 4 — UI / Crowd / Repetitive Foley** | `0.24–0.38` | `ui_click` (0.34), `ui_toggle` (0.36), `applause` (0.36), `footstep_stone` (0.28), `footstep_soft` (0.26) | `ui_click`/`ui_toggle`: 45, `footstep_*`: 95 | `0.05–0.12` |

> **Note:** Keep `playSfx(key, volume?, playbackRate?, pitchJitter?)` backward-compatible by defaulting `volume` to `SFX_DEFAULT_VOLUME[key]` when omitted.

---

## 4. Harsh SFX & Synth Fallback Fixes (`soundEngine.ts` & `AudioManager.ts`)

### 4.1 Harsh / Overdriven Synth Patches (`soundEngine.ts`)

1. **`playFlashbang()` (L565–579) — Ear-Fatigue Risk:**
   - *Problem:* Pure `3850 Hz` sine at `0.09` gain for `1.9 s` sits directly in the ear's painful 3–4 kHz sensitivity peak.
   - *Fix:* Change oscillator to `3050 Hz -> 2550 Hz` gentle downward drift, peak gain **`0.038`** (ramped in over `15 ms`), decay over **`1.05 s`**; trim noise burst peak from `0.65` to `0.50`.
2. **`playSniperShot()` (L155–194) — Severe Pre-Compressor Overdrive (> +9.5 dBFS):**
   - *Problem:* `crackGain = 1.15` + `bodyGain = 0.95` (through heavy `tanh(x * 3.2)`) + `0.85` & `0.55` noise bursts + `0.95`/`0.80` reverb sends slams the compressor into ~12 dB gain reduction.
   - *Fix:* Soften saturator curve to `Math.tanh(x * 1.9)`, set `crackGain = 0.65`, `bodyGain = 0.58`, mid-low roar `peakGain = 0.44` (`reverbAmt = 0.45`), lowpass tail `peakGain = 0.30` (`reverbAmt = 0.35`).
3. **`playIceFreeze()` (L618–624) — Piercing Resonance Spike:**
   - *Problem:* `highpass` sweeping `3200 -> 6500 Hz` with `Q = 4.0` at `0.32` gain creates a shrill metallic whistle.
   - *Fix:* Use `bandpass` `2600 -> 5000 Hz`, `Q = 1.8`, `peakGain = 0.22`, plus a short `0.045 s` crisp shatter transient (`bandpass` `4200 -> 1800 Hz`, `Q = 1.5`, `peakGain = 0.26`).
4. **`playThermalPulse()` (L397–429) — Slight Top-End Shrillness:**
   - *Fix:* Cap sine sweep at `720 -> 1900 Hz` (down from `2420 Hz`) and lower peak gain from `0.095` to `0.065`.
5. **Oscillator Onset Clicks Across Multiple Synths:**
   - *Problem:* `playSniperShot`, `playHeadshotDing`, `playBodyHit`, `playRouletteTick`, `playAbilityReady`, `playBubblePop`, `playBoing`, and `playShockwave` initialize `gain.setValueAtTime(nonZero, now)` instead of ramping from `0.0001`, causing micro-clicks.
   - *Fix:* Start at `0.0001` and `linearRampToValueAtTime(target, now + 0.003)` (3 ms attack).

### 4.2 Broken & Missing Fallback Mappings (`AudioManager.ts` L210–278)

| `SfxKey` | Current Fallback | Issue | Concrete Fix |
|---|---|---|---|
| `body_hit` | `playShockwave()` | Sounds like a 0.42 s bomb instead of a body thud | Route to existing `soundEngine.playBodyHit()` |
| `crate_break` | `playShockwave()` | Wastes existing wooden splinter synth | Route to existing `soundEngine.playCrateShatter()` |
| `gate_escape` | `playAbilityUnlock(true)` | Wastes existing blast door + chord synth | Route to existing `soundEngine.playGateSuccess()` |
| `heal_chime` | `playAbilityReady()` | Wastes existing pneumatic heal synth | Route to existing `soundEngine.playHealChime()` |
| `punch` / `tile_drop` / `slam` | `playShockwave()` | All three share a heavy 0.42 s sub-bass boom; rapid `tile_drop` muddies the mix | Route `punch` to `playBodyHit()`, `tile_drop` to a tighter `0.12 s` low-mid thud, keep `explosion`/`slam` on `playShockwave()` (trimmed to `0.48` sine / `0.38` noise) |
| `intro_riser` | *(none — silent)* | Silent if match starts before WAV decodes | Add short filtered noise + rising triangle swell fallback |
| `footstep_stone` / `footstep_soft` | *(none — silent)* | Silent if called via `audioManager.playSfx()` before load | Route to `soundEngine.playFootstep()` |
| `applause` | *(none — silent)* | Silent if uncached on victory | Acceptable to skip synth (synthesized applause sounds artificial), keep silent fallback |

### 4.3 Asymmetric CC0 Checks in `soundEngine.ts`

`playSwapWoosh()`, `playFlashbang()`, `playBubblePop()`, `playBoing()`, and `playShockwave()` skip `audioManager.tryPlayCachedSfx(...)` even though `'whoosh'`, `'flashbang'`, `'pop'`, `'spring'`, and `'explosion'` exist in `SFX_FILES`.
- **Fix:** Add `tryPlayCachedSfx` guards to those 5 methods (or route all callers through `audioManager.playSfx()` and make `soundEngine` purely the synth fallback layer, removing the circular dependency cleanly).

---

## 5. Open Concerns / Verification Items (Outside Inspected Files)

1. **CONCERN — Settings UI Wiring:** Only `AudioManager.ts` and `soundEngine.ts` were inspected. Verify that the Settings toggle (or a `useGameStore` subscriber) calls `audioManager.syncMute()` immediately when `settings.soundEnabled` flips, and check whether any volume slider exists in `settings` that is currently ignored.
2. **CONCERN — Missing Rain Ambience Bed:** `soundEngine.ts` L8 documents a *"Continuous stereo rain ambience bed that respects mute toggle cleanly"*, but no ambience bed exists in either file. Confirm with `audio-director` whether to remove the stale comment or add a subtle toggleable ambience layer.
3. **CONCERN — CC0 Asset Existence & Loudness Parity:** `SFX_FILES` references 35 files (header comment says 34). Verify all 35 files exist under `public/audio/` and spot-check their perceived loudness in-game after applying `SFX_DEFAULT_VOLUME`.
