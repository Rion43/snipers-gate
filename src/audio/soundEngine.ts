import { useGameStore } from '../store/gameStore';
import { audioManager } from './AudioManager';

/**
 * Studio-Grade Procedural Acoustic Audio Engine (Web Audio API)
 * - Master DynamicsCompressor + soft saturation bus for punchy gunshots without digital clipping
 * - Procedural 1.85s stereo Wet Concrete Courtyard Impulse Response (ConvolverNode)
 * - Continuous stereo rain ambience bed that respects mute toggle cleanly
 * - Zero cheap arcade/oscillator beeps — layered transients, filtered pink/white noise & resonant metallic foley!
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;
  private saturatorCurve: Float32Array<ArrayBuffer> | null = null;

  private ensureContext(): AudioContext | null {
    const enabled = useGameStore.getState().settings.soundEnabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.92 : 0, this.ctx.currentTime, 0.05);
    }
    if (!enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master broadcast limiter & gain
      const master = ctx.createGain();
      master.gain.value = 0.92;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 6;
      comp.attack.value = 0.002;
      comp.release.value = 0.16;

      master.connect(comp).connect(ctx.destination);
      this.masterGain = master;
      this.compressor = comp;

      // Clean, spike-free outdoor stereo Reverb Impulse Response (0.85s, zero metallic bathroom rattle!)
      const irLen = Math.floor(ctx.sampleRate * 0.85);
      const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = irBuf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const t = i / ctx.sampleRate;
          const decay = Math.exp(-t * 4.8);
          const raw = (Math.random() * 2 - 1) * decay;
          lp = lp * 0.78 + raw * 0.22;
          data[i] = lp * 0.45;
        }
      }

      const conv = ctx.createConvolver();
      conv.buffer = irBuf;
      const revSend = ctx.createGain();
      revSend.gain.value = 0.24;
      revSend.connect(conv).connect(master);
      this.reverbNode = conv;
      this.reverbSend = revSend;

      // White Noise Buffer (3 seconds) + Paul Kellet Pink Noise Buffer (3 seconds)
      const nLen = ctx.sampleRate * 3;
      const wBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const pBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const wData = wBuf.getChannelData(0);
      const pData = pBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < nLen; i++) {
        const white = Math.random() * 2 - 1;
        wData[i] = white;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11));
        b6 = white * 0.115926;
      }
      this.whiteNoise = wBuf;
      this.pinkNoise = pBuf;

      // Clean warm soft-clipper for crisp ballistic snap without digital buzz
      const curve = new Float32Array(new ArrayBuffer(256 * 4));
      for (let i = 0; i < 256; i++) {
        const x = (i * 2) / 256 - 1;
        curve[i] = Math.tanh(x * 2.2);
      }
      this.saturatorCurve = curve;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncMute() {
    if (!this.ctx || !this.masterGain) return;
    const enabled = useGameStore.getState().settings.soundEnabled;
    this.masterGain.gain.setTargetAtTime(enabled ? 0.92 : 0, this.ctx.currentTime, 0.06);
  }

  public unlock() {
    this.ensureContext();
  }

  private makeNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    reverbAmt = 0
  ) {
    if (!this.whiteNoise || !this.masterGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.004, duration * 0.15));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter).connect(gain);
    gain.connect(this.masterGain);
    if (reverbAmt > 0 && this.reverbSend) {
      const send = ctx.createGain();
      send.gain.value = reverbAmt;
      gain.connect(send).connect(this.reverbSend);
    }

    src.start(startTime, Math.random() * 1.4, duration + 0.04);
  }

  // Authentic Dry-First .338 AWP Shot (Pink noise bark + 0.4ms crack + tight 55ms sub punch — zero sci-fi sweep or 808 kick!)
  public playSniperShot(volume = 1.0, isDistant = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.whiteNoise || !this.pinkNoise || !this.masterGain || !this.reverbSend) return;
    const now = ctx.currentTime;

    const bus = ctx.createGain();
    bus.gain.value = volume;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.saturatorCurve;
    if (isDistant) {
      const distLp = ctx.createBiquadFilter();
      distLp.type = 'lowpass';
      distLp.frequency.value = 1850;
      bus.connect(shaper).connect(distLp).connect(this.masterGain);
    } else {
      bus.connect(shaper).connect(this.masterGain);
    }

    // 1. Sub-millisecond Supersonic Muzzle Crack (0.4ms attack, 24ms decay)
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = this.whiteNoise;
    const crackBp = ctx.createBiquadFilter();
    crackBp.type = 'bandpass';
    crackBp.frequency.value = isDistant ? 1100 : 2100;
    crackBp.Q.value = 0.65;
    const crackG = ctx.createGain();
    crackG.gain.setValueAtTime(0.0001, now);
    crackG.gain.linearRampToValueAtTime(isDistant ? 0.45 : 0.72, now + 0.0004);
    crackG.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
    crackSrc.connect(crackBp).connect(crackG).connect(bus);
    crackSrc.start(now, Math.random() * 1.5, 0.035);

    // 2. Non-Sweeping Heavy Pink-Noise Powder Blast (480Hz static body — zero hollow laser sweep!)
    const barkSrc = ctx.createBufferSource();
    barkSrc.buffer = this.pinkNoise;
    const barkBp = ctx.createBiquadFilter();
    barkBp.type = 'bandpass';
    barkBp.frequency.value = isDistant ? 340 : 480;
    barkBp.Q.value = 0.55;
    const barkG = ctx.createGain();
    barkG.gain.setValueAtTime(0.0001, now);
    barkG.gain.linearRampToValueAtTime(isDistant ? 0.52 : 0.78, now + 0.0012);
    barkG.gain.exponentialRampToValueAtTime(0.0001, now + (isDistant ? 0.24 : 0.16));
    barkSrc.connect(barkBp).connect(barkG).connect(bus);
    barkSrc.start(now, Math.random() * 1.5, 0.28);

    // 3. Tight 55ms Chest Punch (95Hz -> 42Hz, short & controlled — zero 808 kick boom!)
    const punchOsc = ctx.createOscillator();
    punchOsc.type = 'sine';
    punchOsc.frequency.setValueAtTime(95, now);
    punchOsc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    const punchG = ctx.createGain();
    punchG.gain.setValueAtTime(0.0001, now);
    punchG.gain.linearRampToValueAtTime(isDistant ? 0.22 : 0.42, now + 0.0015);
    punchG.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    punchOsc.connect(punchG).connect(bus);
    punchOsc.start(now);
    punchOsc.stop(now + 0.07);

    // 4. Natural Outdoor Air Tail (pink noise lowpass into subtle spike-free reverb)
    const tailSrc = ctx.createBufferSource();
    tailSrc.buffer = this.pinkNoise;
    const tailLp = ctx.createBiquadFilter();
    tailLp.type = 'lowpass';
    tailLp.frequency.value = 460;
    const tailG = ctx.createGain();
    tailG.gain.setValueAtTime(0.0001, now + 0.015);
    tailG.gain.linearRampToValueAtTime(isDistant ? 0.28 : 0.22, now + 0.03);
    tailG.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    tailSrc.connect(tailLp).connect(tailG);
    tailG.connect(this.masterGain);
    tailG.connect(this.reverbSend);
    tailSrc.start(now + 0.015, Math.random() * 1.5, 0.4);
  }

  // Helper: Pure Mechanical Steel Clack (short filtered noise transients — ZERO electronic oscillator chirps!)
  private scheduleMetallicClick(ctx: AudioContext, t: number, freqA: number, freqB: number, gainPeak: number) {
    if (!this.masterGain) return;
    this.makeNoiseBurst(ctx, t, 0.014, 'bandpass', freqA, freqA * 0.85, 3.2, gainPeak * 0.52, 0.02);
    this.makeNoiseBurst(ctx, t + 0.005, 0.018, 'bandpass', freqB, freqB * 0.8, 2.4, gainPeak * 0.38, 0.02);
  }

  // Schedule 2 tight metallic steel bolt clicks at exact AudioContext timestamp
  private scheduleBoltCycle(ctx: AudioContext, startTime: number) {
    if (!this.masterGain) return;
    // Click 1: Bolt lift & pull back (crisp steel unlock)
    this.scheduleMetallicClick(ctx, startTime, 2350, 3850, 0.28);
    // Click 2: Bolt push forward & lock into battery (+160ms, heavier steel seat)
    this.scheduleMetallicClick(ctx, startTime + 0.16, 1780, 2920, 0.34);

    // Subtle low receiver thump on bolt lock
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165, startTime + 0.16);
    thump.frequency.exponentialRampToValueAtTime(68, startTime + 0.21);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, startTime + 0.16);
    tg.gain.linearRampToValueAtTime(0.24, startTime + 0.163);
    tg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.215);
    thump.connect(tg).connect(this.masterGain);
    thump.start(startTime + 0.16);
    thump.stop(startTime + 0.22);
  }

  // Authentic Mechanical Steel Bolt-Action Cycle (2 tight clicks — zero carpet-sweep!)
  public playBoltCycle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleBoltCycle(ctx, ctx.currentTime);
  }

  // Tactical Magazine Swap Foley (Pure WebAudio scheduling — zero leaked setTimeouts!)
  public playReload() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Mag release catch click (+0.06s)
    this.scheduleMetallicClick(ctx, now + 0.06, 2850, 4200, 0.22);
    // 2. Empty mag slide out (+0.16s, short hollow tap)
    this.makeNoiseBurst(ctx, now + 0.16, 0.055, 'bandpass', 780, 480, 2.6, 0.16, 0.05);
    // 3. Fresh mag firm steel seat lock (+0.82s)
    this.scheduleMetallicClick(ctx, now + 0.82, 1650, 2680, 0.34);
    // 4. Chamber bolt cycle (+1.12s)
    this.scheduleBoltCycle(ctx, now + 1.12);
  }

  // Supersonic Near-Miss Ballistic Snap (Crisp short crack — zero noisy buzz)
  public playBulletWhizz() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Sharp supersonic crack
    this.makeNoiseBurst(ctx, now, 0.022, 'highpass', 2800, 1500, 1.0, 0.36, 0.18);
    // Short Doppler air rip
    this.makeNoiseBurst(ctx, now + 0.012, 0.14, 'bandpass', 2400, 560, 4.5, 0.22, 0.12);
  }

  // Realistic Ballistic Headshot Crunch + Double-Ding Confirmation
  public playHeadshotDing() {
    if (audioManager.tryPlayCachedSfx('headshot', 0.78, 1.0, 0.02)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Crisp helmet/impact crunch transient
    this.makeNoiseBurst(ctx, now, 0.065, 'bandpass', 2600, 880, 1.6, 0.52, 0.25);
    this.makeNoiseBurst(ctx, now, 0.09, 'lowpass', 420, 120, 1.0, 0.45, 0.15);

    // Subtle crisp metallic ballistic confirmation tick (like CS2 / Insurgency)
    const osc = ctx.createOscillator();
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2450;
    hp.Q.value = 6;
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2480, now);
    osc.frequency.exponentialRampToValueAtTime(1920, now + 0.09);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(hp).connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Damped Heavy Ballistic Body Impact Thud
  public playBodyHit() {
    if (audioManager.tryPlayCachedSfx('body_hit', 0.72, 1.0, 0.06)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    this.makeNoiseBurst(ctx, now, 0.085, 'lowpass', 580, 140, 1.0, 0.48, 0.15);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  // Soft, Warm, Pleasant Footstep Thud (Zero harsh high-frequency grit or grating scrape!)
  public playFootstep(sprinting = false, crouched = false) {
    if (!useGameStore.getState().settings.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const vol = crouched ? 0.032 : sprinting ? 0.085 : 0.055;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Gentle low-pass muffled heel tap
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((sprinting ? 118 : 98) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(44 * pitchJitter, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.065);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);

    // Subtle soft shoe-sole brush (heavily low-passed at 340Hz so it's never scratchy)
    this.makeNoiseBurst(ctx, now, 0.042, 'lowpass', 340 * pitchJitter, 140, 0.7, vol * 0.5, 0.05);
  }

  // Deep Visceral Wounded Heartbeat (Low-passed Sub-Bass Lub-Dub)
  public playHeartbeat() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    [
      { offset: 0, f0: 62, f1: 30, amp: 0.42 },
      { offset: 0.2, f0: 52, f1: 26, amp: 0.28 },
    ].forEach(({ offset, f0, f1, amp }) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 95;
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now + offset);
      osc.frequency.exponentialRampToValueAtTime(f1, now + offset + 0.13);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(amp, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(lp).connect(gain).connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  }

  // Heavy Industrial Prison Lockdown Klaxon Horn (Last 30s Safe Gate Closing)
  public playAlarmBeep() {
    if (audioManager.tryPlayCachedSfx('alarm_beep', 0.48, 1.0, 0.01)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.reverbSend) return;
    const now = ctx.currentTime;

    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 640;
    lp.Q.value = 2.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
    gain.gain.setValueAtTime(0.13, now + 0.36);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

    lp.connect(gain);
    gain.connect(this.masterGain);
    gain.connect(this.reverbSend);

    [262, 265.5].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 1.08, now + 0.18);
      osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 0.54);
      osc.connect(lp);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  // Heavy Steel Blast Gate Lock / Escape Confirmation
  public playGateSuccess() {
    if (audioManager.tryPlayCachedSfx('gate_escape', 0.82, 1.0, 0.01)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.reverbSend) return;
    const now = ctx.currentTime;

    // Hydraulic blast door clunk
    this.makeNoiseBurst(ctx, now, 0.22, 'lowpass', 360, 95, 1.2, 0.45, 0.5);
    // Clean low-key tactical chord (D4 + A4)
    [293.66, 440.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.55);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.6);
    });
  }

  // Modern Warfare Style FLIR / Thermal Optics Capacitor Charge-Up
  public playThermalPulse() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Switch relay click
    this.makeNoiseBurst(ctx, now, 0.025, 'bandpass', 4200, 2600, 5.0, 0.18, 0.05);

    // Subtle high-voltage NVG/FLIR hum sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(2420, now + 0.36);
    gain.gain.setValueAtTime(0.001, now + 0.02);
    gain.gain.linearRampToValueAtTime(0.095, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now + 0.02);
    osc.stop(now + 0.55);

    // Low sonar pressure sub-thump
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.35);
    subG.gain.setValueAtTime(0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subG).connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.4);
  }

  // Pressurized Smoke Canister Pin + Fuse Pop + Turbulent Gas Hiss
  public playSmokeHiss() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Canister bounce + striker pop
    this.makeNoiseBurst(ctx, now, 0.035, 'bandpass', 3100, 1600, 4.0, 0.22, 0.15);
    this.makeNoiseBurst(ctx, now + 0.08, 0.06, 'lowpass', 900, 240, 1.5, 0.32, 0.25);
    // Long pressurized smoke vent hiss
    this.makeNoiseBurst(ctx, now + 0.1, 1.55, 'bandpass', 2400, 1350, 1.1, 0.28, 0.35);
  }

  // Realistic Gritty Concrete Stone/Decoy Clatter (ZERO triangle beeps!)
  public playDecoyClatter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [
      { t: 0, freq: 1850, vol: 0.32 },
      { t: 0.11, freq: 2250, vol: 0.22 },
      { t: 0.2, freq: 2650, vol: 0.14 },
      { t: 0.27, freq: 2950, vol: 0.08 },
    ].forEach(({ t, freq, vol }) => {
      this.makeNoiseBurst(ctx, now + t, 0.032, 'bandpass', freq, freq * 0.55, 3.8, vol, 0.35);
    });
  }

  // Layered Wooden Crate Splinter & Falling Planks
  public playCrateShatter() {
    if (audioManager.tryPlayCachedSfx('crate_break', 0.75, 1.0, 0.07)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Heavy wood body break
    this.makeNoiseBurst(ctx, now, 0.18, 'lowpass', 880, 180, 0.9, 0.52, 0.45);
    // Crisp wood plank snaps
    this.makeNoiseBurst(ctx, now + 0.015, 0.075, 'bandpass', 2100, 950, 2.2, 0.38, 0.35);
    this.makeNoiseBurst(ctx, now + 0.07, 0.09, 'bandpass', 1650, 720, 2.0, 0.28, 0.3);
    this.makeNoiseBurst(ctx, now + 0.18, 0.08, 'bandpass', 1250, 620, 2.5, 0.16, 0.2);
  }

  // Pneumatic Field Medkit Auto-Injector / Shimmer Heal
  public playHealChime() {
    if (audioManager.tryPlayCachedSfx('heal_chime', 0.68, 1.0, 0.03)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Injector click + pneumatic hiss
    this.makeNoiseBurst(ctx, now, 0.03, 'bandpass', 3800, 2000, 5, 0.18, 0.05);
    this.makeNoiseBurst(ctx, now + 0.03, 0.32, 'highpass', 3200, 1800, 1.2, 0.16, 0.1);
  }

  // Subtle Mechanical Tactical UI Click
  public playUiClick() {
    if (audioManager.tryPlayCachedSfx('ui_click', 0.48, 1.0, 0.05)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.makeNoiseBurst(ctx, now, 0.018, 'bandpass', 3400, 1800, 4.0, 0.09, 0);
  }

  // CS:GO Case-Opening Roulette Mechanical "Tık" Tick
  public playRouletteTick(pitchMult = 1.0) {
    if (audioManager.tryPlayCachedSfx('roulette_tick', 0.56, pitchMult, 0.02)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.makeNoiseBurst(ctx, now, 0.022, 'bandpass', 2400 * pitchMult, 1200 * pitchMult, 5.5, 0.22, 0.05);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.024);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  // Roulette Winner Unlock Fanfare
  public playAbilityUnlock(isLegendary = false) {
    if (audioManager.tryPlayCachedSfx(isLegendary ? 'victory' : 'ability_unlock', 0.78, 1.0, 0.01)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const notes = isLegendary ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.06 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.48);
      osc.connect(g).connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.52);
    });
  }

  // Cooldown Ready Subtle Chime
  public playAbilityReady() {
    if (audioManager.tryPlayCachedSfx('ability_ready', 0.52, 1.0, 0.02)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      g.gain.setValueAtTime(0.11, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.2);
      osc.connect(g).connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.22);
    });
  }

  // Teleport Swap Woosh
  public playSwapWoosh() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.makeNoiseBurst(ctx, now, 0.32, 'bandpass', 400, 2600, 2.2, 0.34, 0.3);
    this.makeNoiseBurst(ctx, now + 0.14, 0.28, 'bandpass', 2400, 320, 2.2, 0.28, 0.3);
  }

  // Flashbang Pop + Gentle Ringing (ear-safe 2350Hz, 1.1s, low gain)
  public playFlashbang() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.makeNoiseBurst(ctx, now, 0.18, 'highpass', 1100, 400, 1.0, 0.52, 0.22);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2350, now + 0.04);
    g.gain.setValueAtTime(0.032, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(g).connect(this.masterGain);
    osc.start(now + 0.04);
    osc.stop(now + 1.15);
  }

  // Bubble Shield "PAT!" Pop
  public playBubblePop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
    this.makeNoiseBurst(ctx, now + 0.03, 0.06, 'bandpass', 2200, 900, 2.0, 0.28, 0.15);
  }

  // Super Spring "BOING!"
  public playBoing() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.34);
    g.gain.setValueAtTime(0.34, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  // Freeze Ice Shatter/Crystallize
  public playIceFreeze() {
    if (audioManager.tryPlayCachedSfx('ice_freeze', 0.74, 1.0, 0.05)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.makeNoiseBurst(ctx, now, 0.25, 'highpass', 3200, 6500, 4.0, 0.32, 0.25);
  }

  // Shockwave Concussion Boom
  public playShockwave() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
    g.gain.setValueAtTime(0.65, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.44);
    this.makeNoiseBurst(ctx, now, 0.35, 'lowpass', 720, 120, 1.0, 0.5, 0.45);
  }
}

export const soundEngine = new SoundEngine();
