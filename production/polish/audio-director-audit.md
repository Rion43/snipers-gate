# SNIPER'S GATE — Audio Director Full SFX & DSP Audit

**Auditor:** Audio Director  
**Target Project:** `C:\Users\PC1\.gemini\antigravity\scratch\snipers-gate`  
**Trigger:** User report — *"Sniper sesi yine kötü!"* (Sniper shot still sounds bad after updating `soundEngine.ts` and `AudioManager.ts`)  
**Scope:** `src/audio/AudioManager.ts`, `src/audio/soundEngine.ts`, `src/game/SniperController.tsx`, `src/game/SniperAI.tsx`, `src/game/RunnerController.tsx`, `src/game/GameScene.tsx`, `src/game/IntroCameraDirector.tsx`, `src/modes/sumo/SumoScene.tsx`, `src/modes/sumo/crumblingArena.ts`, `src/modes/colorDrop/ColorDropScene.tsx`, `src/modes/crown/CrownScene.tsx`, `src/ui/ChaosRoulette.tsx`, `src/store/gameStore.ts`

---

## 1. Root Cause Analysis: Why `audioManager.playSfx('sniper_shot', 0.85)` STILL Sounds Bad

### Exact Call-Chain Verification
1. `SniperController.tsx:170` calls `audioManager.playSfx('sniper_shot', 0.85)`.
2. `AudioManager.ts:271` calls `tryPlayCachedSfx('sniper_shot', 0.85, 1.0, 0.04)`.
3. `AudioManager.ts:205–213` explicitly returns `false` for `'sniper_shot'` (and `'bolt_cycle'`, `'reload'`, `'bullet_whizz'`, `'powerup'`), and `SFX_FILES.sniper_shot` is `''`.
4. `AudioManager.ts:278` calls `this.playSynthFallback('sniper_shot', 1.0)` — **dropping the `volume` argument (`0.85`) completely** — which calls `soundEngine.playSniperShot()`.

So `playSfx('sniper_shot', 0.85)` **does** reach `soundEngine.playSniperShot()`. The reason it still sounds bad is **six compounding DSP & architectural flaws** inside `soundEngine.ts` and `AudioManager.ts`:

| # | Defect | Location | Audible Result |
|---|--------|----------|----------------|
| 1 | **Pure Sine Kick-Drum Body + Unused Saturator** | `soundEngine.ts:161–171`, `90–95` | `bodyOsc` is a pure `sine` sweeping `132Hz → 38Hz` over 140ms at `0.88` gain. That is an **808 electronic kick drum / laser thump**, not a supersonic rifle pressure wave. Meanwhile `this.saturatorCurve` (`tanh(x * 3.2)`) is allocated at lines 90–95 and **never connected anywhere**. |
| 2 | **Hollow Sweeping Bandpass White Noise** | `soundEngine.ts:177` | `makeNoiseBurst(..., 'bandpass', 950, 240, 0.85, 0.74, 0.24)` sweeps a resonant bandpass filter down over 160ms of raw white noise — creating a textbook **hollow PVC-tube / sci-fi blaster "phwoom"**. |
| 3 | **Slow-Attack Raw White Noise Crack** | `soundEngine.ts:140, 174` | `makeNoiseBurst` ramps from `0.0001` to peak over `4ms` (`Math.min(0.004, ...)`) and decays to `-80dB` in `28ms`. A real supersonic muzzle crack peaks in **< 0.5ms**; a 4ms linear ramp on high-passed raw white noise sounds like a **harsh hi-hat / radio static sneeze ("tsh!")**. |
| 4 | **Metallic 3-Spike `ConvolverNode` Reverb** | `soundEngine.ts:50–78` | The procedural 1.85s IR injects **three raw single-sample Dirac spikes** (`0.55`, `-0.275`, `0.183` at `32ms`, `67ms`, `118ms`) into un-diffused filtered white noise. Because `ConvolverNode.normalize` defaults to `true`, feeding `playSniperShot()` into `reverbSend (0.48)` produces a **metallic tin-can bathroom slapback rattle** (`tk-tk-tk-shhhh`) — even on bright open maps (Toy Room, Pool, Candy Land). |
| 5 | **Severe Bus Clipping & Compressor Pumping** | `soundEngine.ts:37–46, 167–180` | At `t = now`, Layer 1 (`0.88`) + Layer 2 (`0.92`) + Layer 3 (`0.74`) + Layer 4 (`0.36`) sum to **~2.9 linear (+9.2 dBFS)** into `DynamicsCompressor (-10dB, 6:1, 2ms attack, 160ms release)`. The compressor slams down ~14 dB on the attack, **squashing the crack**, then releases over 160ms, **pumping up the hollow sweep & metallic reverb tail**. |
| 6 | **Two Separate `AudioContext`s (Zero Shared Limiter/Ducking)** | `AudioManager.ts:107` vs `soundEngine.ts:33` | `AudioManager` and `SoundEngine` each spawn their own `AudioContext` and compressor. When a sniper shot lands a headshot (`sniper_shot` in `SoundEngine` + `headshot.wav` in `AudioManager` + `speechSynthesis`), all three sum directly in the OS mixer with zero ducking or shared peak limiting. |

### Secondary Sniper Audio Issues
- **Electronic-Chirp Bolt & Reload (`soundEngine.ts:184–246`):** `scheduleMetallicClick` uses pitched `triangle` oscillators (`2350Hz + 3850Hz`, `2850Hz + 4200Hz`) sweeping down by `0.78x` over 28ms. Pitched triangle waves in the 2–4 kHz band sound like **sci-fi laser chirps**, not heavy machined steel.
- **Zero Distance Differentiation for AI Sniper (`SniperAI.tsx:169`):** In Runner Solo mode, the AI Sniper fires from 60–100m away on the tower yet calls `soundEngine.playSniperShot()` directly at 100% close-up volume/dryness (bypassing `audioManager`). Runners cannot audibly separate a distant tower shot from a close-up near-miss crack.

---

## 2. Cross-Mode Audio Audit (All 4 Modes)

### P0 — Critical Bugs (Immediate Fix)

1. **Sumo Mode Crumbling Tiles: `pitchJitter` Passed as `120` and `90` (`src/modes/sumo/crumblingArena.ts:195, 249`)**
   - Code:
     ```ts
     audioManager.playSfx('crate_break', 0.24, 0.72 + Math.random() * 0.25, 120); // line 195
     audioManager.playSfx('tile_drop',   0.58, 0.85 + Math.random() * 0.32, 90);  // line 249
     ```
   - Signature: `playSfx(key, volume, playbackRate, pitchJitter = 0.04)`.
   - The caller assumed the 4th parameter was a cooldown in ms, but `AudioManager.ts:238–239` computes `1 + (Math.random() * 2 - 1) * 120` and clamps `playbackRate` to `[0.4, 2.2]`.
   - **Audible Result:** Every crumbling tile in Sumo Mode randomly plays at either **0.4x demonic slow-mo rumble** or **2.2x ear-piercing chipmunk screech**!
   - **Fix:** Change `120` → `0.06` and `90` → `0.06`.

### P1 — High Severity (Annoying / Harsh / Listener Fatigue)

2. **Unthrottled Full-Volume Bot Spam in Sumo & Color Drop**
   - **Sumo (`SumoScene.tsx:481, 549, 761`):** Unlike `CrownScene.tsx` (which implements distance-attenuated `playCrownSfx` and mutes bot whiffs), `SumoScene.tsx` plays `punch` at `0.85–0.96` full volume and `whoosh` on whiffs for **every AI bot anywhere on the ring**.
   - **Color Drop (`ColorDropScene.tsx:534, 537, 650`):** Every bot shove plays `punch` (`0.78`) and `whoosh` (`0.35`) at full volume.
   - **Fix:** Port `CrownScene`'s distance-attenuated helper to Sumo and Color Drop; mute bot whiffs (`if (!landed && attacker.isLocal)`), and scale distant bot impacts by `0.35–0.50x`.

3. **Robotic Turkish TTS Announcer Enabled by Default + Mid-Sentence Cutoffs (`gameStore.ts:510`, `AudioManager.ts:382–396`)**
   - `announcerEnabled: true` by default fires `window.speechSynthesis` (`tr-TR`, `rate = 1.15`) directly on top of `headshot`, `kill`, `sumo_ringout`, `color_drop`, `victory`, `swap`, `blind`, `intro`, and `countdown` with **zero audio ducking**.
   - During multi-KOs in Sumo or Color Drop, `speechSynthesis.cancel()` interrupts itself mid-word while multiple `fall_whistle` clips stack (`ColorDropScene.tsx:681`, `SumoScene.tsx:885`).
   - **Fix:** Default `announcerEnabled: false` (opt-in in Settings), add a 450ms cooldown on `fall_whistle` in `AudioManager.ts`, and gate `speechSynthesis` with a 1.8s minimum gap instead of hard-canceling mid-sentence.

4. **Tinnitus-Inducing 3850 Hz Flashbang Sine (`soundEngine.ts:588–602`)**
   - Pure `3850 Hz` sine wave lasting **1.9 seconds** at `0.09` gain sits right in the peak sensitivity band of human hearing (3.5–4 kHz) and causes genuine physical ear discomfort on headphones.
   - **Fix:** Lower frequency to `2350 Hz` (band-limited or gentle triangle/sine blend), cap peak gain at `0.032`, fade out over `1.1s` max, and route `/audio/flashbang.wav` through a 3.5 kHz low-pass if harsh.

5. **24-Repeat Lockdown Alarm Loop (`GameScene.tsx:74–80`, `soundEngine.ts:362–393`)**
   - Fires `playAlarmBeep()` every `1.25s` continuously for the entire final 30 seconds (24 consecutive alarms). Fallback is two detuned `sawtooth` waves routed straight into the 1.85s metallic reverb.
   - **Fix:** Play 3 warning pulses when crossing 30s (`timeLeft <= 30 && timeLeft > 26`), stay silent from 26s–10s, then pulse once every 2.0s at reduced gain (`0.28`) for the final 10s.

### P2 — Medium Severity (Broken Fallbacks, Ignored Volume, Missing Routing)

6. **Weak/Mismatched `AudioManager.playSynthFallback()` (`AudioManager.ts:282–350`)**
   - `volume` is **ignored** in `playSynthFallback(key, playbackRate)` — breaks `CrownScene`'s distance attenuation for `powerup` (which is permanently forced to synth fallback!).
   - `powerup` routes to `playAbilityReady()` (a weak `660Hz → 880Hz` sine microwave beep at `0.11` gain) for major abilities like Sumo Iron Body, Color Drop Tile Lock, and Crown Turbo Sprint.
   - `body_hit` and `crate_break` route to `playShockwave()` instead of the already-written `soundEngine.playBodyHit()` and `soundEngine.playCrateShatter()`.
   - `gate_escape` routes to `playAbilityUnlock(true)` instead of `soundEngine.playGateSuccess()`.
   - `fall_whistle` routes to `playBulletWhizz()` (a supersonic rifle crack for falling off a cartoon stage!).
   - `footstep_stone`, `footstep_soft`, `intro_riser`, `applause` have no fallback case.

---

## 3. Concrete Fix Recommendations

### Recommendation A (Best Quality — Hybrid CC0 + Upgraded DSP)
Pure Web Audio noise+sine synthesis will **always** struggle to match the micro-transient complexity of a real .338 Lapua / AWP bolt-action recording.

1. **Source 3 Clean, Dry, Close-Mic'd CC0 Audio Files** (Kenney / Freesound CC0 / OpenGameArt, trimmed to zero leading silence, normalized to `-1.0 dBFS` peak / `-14 LUFS`, saved as `.ogg` or `.wav` in `public/audio/`):
   - `sfx_weapon_awp_shot_01.ogg` (close-up dry rifle crack + punch, ~0.6–0.9s, **no distant muddy echo**)
   - `sfx_weapon_awp_bolt_01.ogg` (tight 2-click steel bolt action, ~0.45s)
   - `sfx_weapon_awp_reload_01.ogg` (mag out / mag in / bolt rack, ~1.5s)
   - `sfx_ability_powerup_01.ogg` (warm punchy arcade chime + sub swell, ~0.45s — replaces the 660→880Hz sine beep)
2. **Unify `AudioContext`:** Make `SoundEngine` reuse `audioManager.getContext()` and `audioManager.getMasterBus()` so all CC0 buffers and procedural synth layers share **one master bus, one broadcast limiter, and one mute switch**.

### Recommendation B (Immediate Procedural DSP Overhaul for `soundEngine.ts`)
Whether used as the primary sniper shot OR as the zero-latency fallback before CC0 buffers decode, replace the current `playSniperShot()`, `reverb` IR, and `scheduleMetallicClick()` with the following exact DSP design:

#### 1. Replace White Noise with **Pink Noise Buffer** (for body/tail) + **White Noise Buffer** (only for 18ms crack)
Generate a 3-second Paul Kellet **pink noise** buffer (`-3 dB/octave` natural acoustic roll-off). Gunpowder blasts are broadband pressure explosions with energy weighted toward low-mids — raw white noise has +6 to +12 dB too much brittle 6–16 kHz fizz.

#### 2. Fix the Procedural Reverb IR (`soundEngine.ts:50–78`)
- **Remove the 3 raw single-sample Dirac spikes** (`data[sIdx] += ...`) that cause the tin-can slapback rattle.
- Shorten IR from `1.85s` to **`0.85s`** with a **smooth 18ms pre-delay / fade-in** (`Math.min(1, t / 0.018)`) and **progressive low-pass damping** (cutoff sweeping down naturally via two-pole smoothing) so it sounds like open air + distant concrete walls instead of a tiled bathroom.
- Lower `reverbSend.gain.value` from `0.48` to **`0.24`**.

#### 3. Redesign `playSniperShot(volume = 1.0, isDistant = false)` (Zero Sine Kick, Zero Bandpass Sweep, True Soft-Clipped Ballistic Crack)
Route all 4 layers through a dedicated per-shot `shotBus` with **`WaveShaperNode` soft saturation** (finally using `this.saturatorCurve`, tuned to `Math.tanh(x * 2.2)` with `oversample = '2x'`) and controlled headroom (`peak sum <= 0.95` before limiter):

- **Layer 1 — Mechanical Firing-Pin + Supersonic Crack (`0–22ms`):**
  - White noise → **static** `highpass @ 1800Hz (Q=0.6)` + `peaking +4dB @ 3200Hz`
  - **Sub-millisecond attack:** `0.0001 → 0.55 * volume` in **`0.0004s` (0.4ms!)**, fast exponential decay to `0.0001` at **`0.024s`**.
  - *If `isDistant` (SniperAI):* drop to `0.25 * volume` and low-pass at `4500Hz`.
- **Layer 2 — Broadband Gunpowder Bark (`0–110ms`, NO sweeping bandpass!):**
  - **Pink noise** → **static** `bandpass @ 480Hz (Q=0.55)` (wide, open, non-resonant!)
  - Attack `0.0008s` to `0.62 * volume`, exponential decay to `0.0001` at `0.115s`.
  - Feed through `WaveShaperNode` (`tanh(x * 2.2)`, `oversample = '2x'`) → creates authentic explosive harmonic grit without digital clipping.
- **Layer 3 — Tight Sub-Bass Pressure Punch (`0–85ms`, NOT a 170ms 808 kick!):**
  - `triangle` (or `sine` into the same `WaveShaperNode`) sweeping **`95Hz → 42Hz` in `0.055s`** (half the duration!), gain `0.42 * volume` (not `0.88`!), decaying to `0.0001` by `0.095s`.
  - Gives visceral chest thump without sounding like a drum machine.
- **Layer 4 — Natural Outdoor Acoustic Tail (`0.015s–0.42s`):**
  - **Pink noise** → `lowpass` sweeping gently `750Hz → 180Hz` (`Q=0.5`), gain `0.22 * volume` (`0.32` if `isDistant`), reverb send `0.18` (`0.42` if `isDistant`).
- **Natural Per-Shot Variation:** Randomize `playbackRate` (`0.94–1.06`) and crack filter center (`±8%`) so consecutive shots never sound robotic.

#### 4. Fix Bolt-Action & Reload Metallic Foley (`scheduleMetallicClick`)
- **Remove the `triangle` oscillators** (`2350Hz / 3850Hz`).
- Replace with **two ultra-short inharmonic noise bursts** (`0.007s` bandpass @ `3800Hz, Q=4.5` + `0.014s` bandpass @ `1450Hz, Q=3.2`) plus a short `0.025s` low-passed steel chassis thump (`260Hz → 110Hz` sine @ `0.16` gain). This reads unmistakably as heavy steel latching into a rifle receiver.

---

## 4. Prioritized Fix Checklist

| Priority | File | Exact Fix |
|----------|------|-----------|
| **P0** | `src/modes/sumo/crumblingArena.ts:195, 249` | Replace invalid `pitchJitter` args `120` and `90` with `0.06`. |
| **P0** | `src/audio/soundEngine.ts:50–78, 155–246` | Add pink noise buffer; remove 3 Dirac spikes from reverb IR & shorten to 0.85s; rewrite `playSniperShot(volume, isDistant)` with `WaveShaperNode` soft-clipping, 0.4ms crack attack, non-sweeping pink-noise bark, short 55ms sub-punch; replace triangle-oscillator bolt clicks with filtered noise + steel thump. |
| **P0** | `public/audio/` + `src/audio/AudioManager.ts` | *(Recommended)* Add clean dry CC0 `sniper_shot`, `bolt_cycle`, `reload`, `powerup` `.ogg`/`.wav` assets, OR unify `AudioContext` + pass `volume` into `playSynthFallback(key, volume, rate)`. |
| **P1** | `src/game/SniperAI.tsx:169` | Call `soundEngine.playSniperShot(0.62, true)` (distant profile) instead of full-volume close-up shot. |
| **P1** | `src/modes/sumo/SumoScene.tsx` & `ColorDropScene.tsx` | Distance-attenuate bot punches/shoves and mute bot whiffs (matching `CrownScene.tsx`). |
| **P1** | `src/store/gameStore.ts:510` & `AudioManager.ts:382–396` | Set `announcerEnabled: false` by default; add 450ms cooldown to `fall_whistle` and 1.8s throttle to TTS. |
| **P1** | `src/audio/soundEngine.ts:588–602` & `GameScene.tsx:74–80` | Soften `playFlashbang()` ear-ringing (`3850Hz / 1.9s / 0.09` → `2350Hz / 1.1s / 0.032`); limit lockdown alarm to 3 warning pulses at 30s + gentle pulses under 10s. |
| **P2** | `src/audio/AudioManager.ts:282–350` | Fix mismatched `playSynthFallback()` routes (`body_hit` → `playBodyHit()`, `crate_break` → `playCrateShatter()`, `gate_escape` → `playGateSuccess()`, `fall_whistle` → descending pitch whistle instead of `playBulletWhizz()`). |
