# SNIPER'S GATE — Sniper Rifle Audio Redesign Specification

**Author:** Sound Designer  
**Target Files (Implementation Handoff):**
- `src/audio/AudioManager.ts`
- `src/audio/soundEngine.ts`
- `src/game/SniperController.tsx` (verification only — trigger timing is already clean)

**Player-Reported Critical Issues:**
1. **Sniper Shot (`sniper_shot`):** *"Sniper'ın sesi bok gibi, zızt diye aşırı dipten uzaktan bir ses geliyor"* (sounds distant, thin, and buzzy instead of a close-up AWP crack).
2. **Bolt Cycle (`bolt_cycle`):** *"Ateş ettikten sonra sanki halı süpürülmüş gibi ses geliyor"* (sounds like vacuuming/sweeping a carpet immediately after firing).

---

## 1. Root-Cause Acoustic Diagnosis

Direct inspection of the audio routing (`AudioManager.ts`, `soundEngine.ts`, `SniperController.tsx`) and direct playback audit of the `.wav` assets in `public/audio/` revealed **both** broken source WAVs and flawed procedural fallbacks:

| Event | Trigger Location | Root Cause in WAV Asset | Secondary Issue in Synth Fallback (`soundEngine.ts`) |
|---|---|---|---|
| `sniper_shot` | `SniperController.tsx:170` (`audioManager.playSfx('sniper_shot', 0.85)`) | `public/audio/sniper_shot.wav` (~2.0s) is a **distant, heavily reverberant, thin/buzzy shot** with weak sub-bass and a washed-out tail. Once preloaded, `AudioManager.tryPlayCachedSfx()` always plays this WAV and never reaches `soundEngine.playSniperShot()`. | Even when falling back to `soundEngine.playSniperShot()` (L155–194): (1) Raw `highpass` (950 Hz) white noise into `tanh(3.2x)` waveshaper creates harsh buzzy intermodulation ("zızt"); (2) `crackGain` feeds unity gain directly into `reverbSend` (`0.48` into 1.85s IR); (3) Layers 3–4 send `0.95` and `0.80` to reverb, pushing the shot "far away." |
| `bolt_cycle` | `SniperController.tsx:318` (`soundEngine.playBoltCycle()`, fired `0.24s` post-shot) | `public/audio/bolt_cycle.wav` (~0.7s) is a **long broadband noisy swoosh/sweep** — literally a carpet-vacuuming hiss with zero metallic transient clicks. `soundEngine.playBoltCycle()` (L198) calls `tryPlayCachedSfx('bolt_cycle')` first, so this WAV always plays. | Fallback (L199–212) uses 6 `makeNoiseBurst` calls (`0.032–0.06s`, moderate Q `3.2–5.5`, reverb `0.10–0.15`), which still reads as filtered noise puffs rather than tight steel-on-steel clicks. |
| `reload` | `SniperController.tsx:113, 165, 326` (`soundEngine.playReload()`) | `public/audio/reload.wav` (~0.7s) is a **retro electronic bleep-bloop arcade chime**, completely breaking weapon realism. | `soundEngine.playReload()` (L217, L231) uses raw `setTimeout(() => this.playBoltCycle(), 1120)` — leaks across match end/mute and ignores `timeScale`. |
| `bullet_whizz` | `AudioManager.ts:62`, `soundEngine.ts:235` | `public/audio/bullet_whizz.wav` (~0.7s) is another **broadband noisy air swoosh** lacking a crisp supersonic crack. | Existing `soundEngine.playBulletWhizz()` (L235–245) is already cleaner than the WAV. |

*Audited & Acceptable WAVs:* `headshot.wav` (clean bright confirmation bell ding) and `body_hit.wav` (short dull impact thud) do not exhibit the harsh/mismatched artifacts above.

---

## 2. Routing & Bypass Architecture (`AudioManager.ts`)

Instead of deleting files from `public/audio/` or keeping single-key `if (key === 'powerup')` special cases, standardize synth-owned weapon/foley keys:

1. In `SFX_FILES` (`AudioManager.ts:46–82`), set empty strings (`''`) for bypassed keys so `unlock()` does not waste network/decode work on unused WAVs:
   - `sniper_shot: ''`
   - `bolt_cycle: ''`
   - `reload: ''`
   - `bullet_whizz: ''` *(recommended)*
   - `powerup: ''` *(already set)*
2. In `AudioManager.tryPlayCachedSfx()` (`AudioManager.ts:205`), replace the hardcoded `'powerup'` check with:
   ```ts
   const SYNTH_ONLY_KEYS: ReadonlySet<SfxKey> = new Set([
     'powerup',
     'sniper_shot',
     'bolt_cycle',
     'reload',
     'bullet_whizz',
   ]);
   ```
   When `SYNTH_ONLY_KEYS.has(key)` is true, return `false` immediately so `playSfx()` routes directly to `playSynthFallback()` -> `soundEngine`, and direct `soundEngine.play*()` calls skip `tryPlayCachedSfx()` cleanly.

---

## 3. SFX Specification Sheets & WebAudio DSP Designs

### 3.1 `sniper_shot` — Close-Up .338 Lapua AWP Rifle Crack

- **Emotional Target:** Immediate, visceral, chest-thumping authority right in the player's hands — *CRACK-THOOM!* with zero distant buzz or cavern wash.
- **Reference Sounds:** CS2 AWP first-person shot, Insurgency: Sandstorm .338 bolt-action (dry close-mic transient + tight low-end kick + controlled courtyard slap).
- **Frequency Character:**
  - Sub-bass body: `130 Hz → 38 Hz` (tight chest kick, clean fundamental)
  - Muzzle bark: `260 Hz – 1.2 kHz` (warm explosive body)
  - Supersonic crack: `1.4 kHz – 5.5 kHz` (razor-sharp dry snap, zero waveshaper buzz)
- **Duration:** `0.16s` core shot body + `0.36s` clean courtyard tail (total perceptible length `~0.40s`, never a 2-second muddy wash).
- **Volume Range:** Master bus peak `-3 dBFS` to `-1 dBFS` (hits compressor lightly for broadcast glue).
- **Spatial Properties:** 2D first-person dry (panned center, `0.0` reverb on sub-bass, low `0.18–0.32` reverb send on mid/tail only so the gun sounds *in-hand*, not 50 meters away).
- **Variation Plan:** Per-shot micro-randomization: sub start freq `±3%`, crack bandpass center `±6%`, noise buffer start offset randomized (`0–1.5s`).
- **Concurrency & Cooldown:** Cooldown `60 ms`, max concurrent `2` (bolt cycle enforces `0.92s` normal / `0.14s` rapid-bolt gap).

#### Exact WebAudio DSP Graph (`soundEngine.playSniperShot`)

All times relative to `now = ctx.currentTime`. Let `j = 0.97 + Math.random() * 0.06` (pitch/freq jitter).

1. **Layer A — Tight Sub-Bass Chest Punch (`0–140 ms`, 100% DRY)**
   - `OscillatorNode`: `type = 'sine'` (clean fundamental — NO triangle into heavy waveshaper!)
   - Frequency: `130 * j` Hz at `now` -> `exponentialRampToValueAtTime(38, now + 0.115)`
   - `BiquadFilterNode`: `type = 'lowpass'`, `frequency = 220 Hz`, `Q = 0.7`
   - `GainNode`: `0.001` at `now` -> `linearRampToValueAtTime(0.95, now + 0.002)` -> `exponentialRampToValueAtTime(0.001, now + 0.14)`
   - Routing: `osc -> lp -> gain -> masterGain` (**NO `reverbSend`**).
   - Stop: `now + 0.15`.

2. **Layer B — Crisp Supersonic Transient Snap (`0–28 ms`, DRY-dominant)**
   - `AudioBufferSourceNode`: `whiteNoise`, random offset `0..1.5s`, duration `0.035s`
   - `BiquadFilterNode` (BP): `type = 'bandpass'`, `frequency: 2800 * j -> 1400` over `0.028s`, `Q = 0.85`
   - `BiquadFilterNode` (Presence Shelf): `type = 'highshelf'`, `frequency = 3500 Hz`, `gain = +4 dB`
   - **NO `WaveShaperNode`** on this layer (eliminates the "zızt" harsh buzz completely).
   - `GainNode`: `0.001` at `now` -> `linearRampToValueAtTime(1.05, now + 0.001)` -> `exponentialRampToValueAtTime(0.001, now + 0.028)`
   - Routing: `src -> bp -> shelf -> gain -> masterGain` AND `gain -> send(0.18) -> reverbSend`.

3. **Layer C — Close-Up Gunpowder Muzzle Bark (`3–160 ms`, Warm Soft-Clip)**
   - `AudioBufferSourceNode`: `whiteNoise`, random offset `0..1.5s`, duration `0.18s`
   - `BiquadFilterNode`: `type = 'bandpass'`, `frequency: 950 * j -> 260` over `0.15s`, `Q = 0.7`
   - `WaveShaperNode`: gentle soft-clip curve `Math.tanh(x * 1.6)` (NOT `3.2`!)
   - `GainNode`: `0.001` at `now + 0.003` -> `linearRampToValueAtTime(0.62, now + 0.008)` -> `exponentialRampToValueAtTime(0.001, now + 0.16)`
   - Routing: `src -> bp -> softShaper -> gain -> masterGain` AND `gain -> send(0.28) -> reverbSend`.

4. **Layer D — Short Clean Courtyard Tail (`18–360 ms`, Controlled Slapback)**
   - `makeNoiseBurst(ctx, now + 0.018, 0.34, 'lowpass', 480, 150, 0.7, 0.26, 0.32)`
   - Replaces the old `0.42s` (`reverb 0.95`) + `0.55s` (`reverb 0.80`) muddy tails.

---

### 3.2 `bolt_cycle` — Crisp Metallic Bolt-Action Clack (2 Tight Clicks, ZERO Hiss)

- **Emotional Target:** Precision-machined steel receiver cycling right next to the sniper's ear — crisp *"clik—clack!"* rhythm that rewards every shot without any airy sweep or carpet-vacuuming noise.
- **Reference Sounds:** CS2 / Battlefield bolt-action metallic double-clack, dry close-mic steel latch.
- **Frequency Character:**
  - Modal steel ring: `1.8 kHz – 5.4 kHz` (inharmonic metallic partials, ultra-short `26–30 ms` decay)
  - Mechanical receiver thump: `240–310 Hz → 110–130 Hz` (subtle tactile weight)
  - **Zero broadband noise longer than `12 ms`** (guarantees zero hiss/carpet-sweep!).
- **Duration:** `0.19s` total span (Click 1 at `t+0.00s` for `0.030s`; silence gap `0.13s`; Click 2 at `t+0.16s` for `0.030s`).
- **Volume Range:** `-9 dBFS` to `-6 dBFS` (clearly audible tactical feedback, sits cleanly below `sniper_shot`).
- **Spatial Properties:** 2D first-person ultra-dry (`reverbSend = 0.04` max).
- **Variation Plan:** Per-event pitch jitter `±3.5%` on modal partials and micro-timing jitter `±8 ms` on Click 2 (`0.152s–0.168s`).
- **Concurrency & Cooldown:** Cooldown `120 ms`, max concurrent `1`.

#### Exact WebAudio DSP Graph (`soundEngine.scheduleBoltCycle(ctx, startTime)`)

Expose an internal helper `scheduleBoltCycle(ctx, startTime)` so both `playBoltCycle()` (`startTime = ctx.currentTime`) and `playReload()` (`startTime = ctx.currentTime + 1.15`) reuse it with **zero `setTimeout`**.

Let `j = 0.965 + Math.random() * 0.07`.

- **Click 1 — Bolt Unlock & Pull (`t1 = startTime`, duration `0.030s`):**
  1. **Steel Modal Partials:** 3 oscillators (`type = 'triangle'` / `'sine'`) at `[1820 * j, 3140 * j, 4890 * j]` Hz, gains `[0.16, 0.12, 0.07]`:
     - Attack: `0.001s` linear ramp to peak -> `exponentialRampToValueAtTime(0.0005, t1 + 0.028)`
     - Stop: `t1 + 0.032`
  2. **Micro-Transient Latch Tick (`0.010s`):**
     - `makeNoiseBurst(ctx, t1, 0.010, 'bandpass', 3800 * j, 3200 * j, 4.5, 0.26, 0.04)`
  3. **Receiver Body Thump (`0.022s`):**
     - `sine` `240 * j -> 110` Hz over `0.020s`, gain `0.15 -> 0.0005` at `t1 + 0.024`, DRY to `masterGain`.

- **Click 2 — Bolt Slam Forward & Lock (`t2 = startTime + 0.16 + (Math.random() * 0.016 - 0.008)`, duration `0.030s`):**
  1. **Steel Modal Partials:** 3 oscillators (`type = 'triangle'` / `'sine'`) at `[2150 * j, 3620 * j, 5420 * j]` Hz, gains `[0.18, 0.14, 0.08]`:
     - Attack: `0.001s` linear ramp to peak -> `exponentialRampToValueAtTime(0.0005, t2 + 0.030)`
     - Stop: `t2 + 0.034`
  2. **Micro-Transient Lock Snap (`0.012s`):**
     - `makeNoiseBurst(ctx, t2, 0.012, 'bandpass', 4400 * j, 3600 * j, 5.0, 0.30, 0.04)`
  3. **Firm Bolt-Seat Clunk (`0.025s`):**
     - `sine` `310 * j -> 130` Hz over `0.022s`, gain `0.20 -> 0.0005` at `t2 + 0.026`, DRY to `masterGain`.

---

### 3.3 `reload` — Mechanical Magazine Swap + Chamber Clack (Bypassing Arcade Bleep WAV)

- **Emotional Target:** Clean, grounded tactical magazine swap matching the `1.6s` reload timer in `SniperController.tsx:112, 164, 325`.
- **Duration:** `1.38s` total audio inside the `1.6s` reload window (finishes cleanly before rifle is ready to fire).
- **Exact WebAudio Timeline (strictly `ctx.currentTime` scheduled — REMOVE `setTimeout`):**
  - `now + 0.06s`: **Mag Release Latch Click** — `0.015s` bandpass noise `3400 Hz` (`Q = 5.0`, gain `0.18`, reverb `0.04`) + `220 → 120 Hz` sine tick (`0.02s`, gain `0.12`).
  - `now + 0.22s`: **Hollow Mag Pull-Out Clunk** — `0.045s` bandpass noise `680 → 420 Hz` (`Q = 2.8`, gain `0.18`, reverb `0.05`).
  - `now + 0.78s`: **Fresh Mag Firm Steel Seat Lock** — `0.022s` metallic modal pair (`1950 Hz` + `3400 Hz`, gain `0.14 / 0.10`) + `280 → 115 Hz` solid thump (`0.030s`, gain `0.26`, DRY).
  - `now + 1.15s`: **Chamber Round** — call `this.scheduleBoltCycle(ctx, now + 1.15)`.

---

## 4. Mixing, Bus & Timing Calibration

| Event | Relative Bus Gain | Reverb Send | Cooldown | Trigger Timing Notes |
|---|---|---|---|---|
| `sniper_shot` | `0.90–1.05` (peak layers) | Sub `0.0`, Crack `0.18`, Bark `0.28`, Tail `0.32` | `60 ms` | Triggered at `t = 0.00s` on fire (`SniperController.tsx:170`). |
| `bolt_cycle` | `0.26–0.30` (clicks) | `0.04` (ultra-dry) | `120 ms` | Triggered at `t = 0.24s` (`boltTimerRef <= 0.68` of `0.92s`, `SniperController.tsx:316`). Sits cleanly right as `sniper_shot`'s `0.16s` core fades and `0.36s` tail decays! |
| `reload` | `0.18–0.26` | `0.04–0.05` | `300 ms` | Triggered on `KeyR` or empty mag (`1.6s` duration). |
| `bullet_whizz` | `0.38` | `0.25` | `80 ms` | Bypass noisy WAV; use `soundEngine.playBulletWhizz()`. |

- **Saturator Curve Update (`soundEngine.ts:90–95`):** Add a secondary gentle soft-clip curve `softSaturatorCurve` (`Math.tanh(x * 1.6)`) for `sniper_shot` Layer C so we never overdrive noise into buzzing distortion.
- **No `SniperController.tsx` timing changes required:** `boltTimerRef` (`0.92s` -> bolt at `0.68s`, i.e., `240 ms` post-shot) and `rapidActive` (`boltSfxPlayedRef.current = rapidActive` skipping bolt during rapid-bolt buff) are already well-tuned for the new `0.36s` shot + `0.19s` double-clack bolt.

---

## 5. Implementation Handoff Checklist (`gameplay-programmer`)

1. **`src/audio/AudioManager.ts`**:
   - Set `sniper_shot`, `bolt_cycle`, `reload`, `bullet_whizz` to `''` in `SFX_FILES`.
   - Replace `if (key === 'powerup') return false;` with `SYNTH_ONLY_KEYS.has(key)` check in `tryPlayCachedSfx()`.
2. **`src/audio/soundEngine.ts`**:
   - Precompute `softSaturatorCurve` (`Math.tanh(x * 1.6)`) in `ensureContext()`.
   - Replace `playSniperShot()` body with the 4-layer DSP graph in §3.1 (remove `tryPlayCachedSfx('sniper_shot')` call).
   - Add private `scheduleBoltCycle(ctx, startTime)` implementing §3.2; have `playBoltCycle()` call `this.scheduleBoltCycle(ctx, ctx.currentTime)` (remove `tryPlayCachedSfx('bolt_cycle')`).
   - Replace `playReload()` body with §3.3 using `ctx.currentTime` scheduling and `this.scheduleBoltCycle(ctx, now + 1.15)` (remove `tryPlayCachedSfx('reload')` and remove `setTimeout`).
   - Remove `tryPlayCachedSfx('bullet_whizz')` in `playBulletWhizz()` so the clean synth crack+doppler plays.
3. **Verification:** Fire single shots, rapid-bolt shots, and full empty-mag reloads in live play; confirm zero buzz on shot, crisp 2-click steel clack on bolt with zero hiss, and zero leaked bolt clicks if exiting match mid-reload.
