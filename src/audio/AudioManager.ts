import { soundEngine } from './soundEngine';
import {
  getVoiceRecording,
  VOICE_STUDIO_EVENTS,
  VoiceEventId,
} from './voiceStudioDB';
import { useGameStore } from '../store/gameStore';

export type SfxKey =
  | 'punch'
  | 'whoosh'
  | 'explosion'
  | 'countdown_tick'
  | 'countdown_go'
  | 'intro_riser'
  | 'victory'
  | 'applause'
  | 'fall_whistle'
  | 'tile_drop'
  | 'headshot'
  | 'sniper_shot'
  | 'bolt_cycle'
  | 'reload'
  | 'body_hit'
  | 'bullet_whizz'
  | 'crate_break'
  | 'flashbang'
  | 'pop'
  | 'roulette_tick'
  | 'ability_unlock'
  | 'ability_ready'
  | 'heal_chime'
  | 'ice_freeze'
  | 'alarm_beep'
  | 'gate_escape'
  | 'spring'
  | 'confetti'
  | 'powerup'
  | 'splash'
  | 'slam'
  | 'ui_click'
  | 'ui_toggle'
  | 'footstep_stone'
  | 'footstep_soft';

const SFX_FILES: Record<SfxKey, string> = {
  punch: '/audio/punch.wav',
  whoosh: '/audio/whoosh.wav',
  explosion: '/audio/explosion.wav',
  countdown_tick: '/audio/countdown_tick.wav',
  countdown_go: '/audio/countdown_go.wav',
  intro_riser: '/audio/intro_riser.wav',
  victory: '/audio/victory.wav',
  applause: '/audio/applause.wav',
  fall_whistle: '/audio/fall_whistle.wav',
  tile_drop: '/audio/tile_drop.wav',
  headshot: '/audio/headshot.wav',
  sniper_shot: '/audio/sniper_awm_fire.mp3',
  bolt_cycle: '/audio/sniper_awm_bolt.mp3',
  reload: '/audio/sniper_awm_reload.mp3',
  body_hit: '/audio/body_hit.wav',
  bullet_whizz: '',
  crate_break: '/audio/crate_break.wav',
  flashbang: '/audio/flashbang.wav',
  pop: '/audio/pop.wav',
  roulette_tick: '/audio/roulette_tick.wav',
  ability_unlock: '/audio/ability_unlock.wav',
  ability_ready: '/audio/ability_ready.wav',
  heal_chime: '/audio/heal_chime.wav',
  ice_freeze: '/audio/ice_freeze.wav',
  alarm_beep: '/audio/alarm_beep.wav',
  gate_escape: '/audio/gate_escape.wav',
  spring: '/audio/spring.wav',
  confetti: '/audio/confetti.wav',
  powerup: '',
  splash: '/audio/splash.wav',
  slam: '/audio/slam.wav',
  ui_click: '/audio/ui_click.wav',
  ui_toggle: '/audio/ui_toggle.wav',
  footstep_stone: '/audio/footstep_stone.ogg',
  footstep_soft: '/audio/footstep_soft.ogg',
};

/**
 * Studio-Grade 3-Layer Priority AudioManager (34 Real CC0 SFX + Broadcast Compressor + Pitch Jitter):
 * 1) User's Custom IndexedDB Voice Studio recording (soundStudioDB)
 * 2) Downloaded real CC0 SFX files in /public/audio/ (34 studio .wav/.ogg recordings)
 * 3) Multi-layer Web Audio API Synthesizer fallback (soundEngine) + optional Turkish Web Speech announcer
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private sfxCache = new Map<SfxKey, AudioBuffer>();
  private loadingSfx = new Set<SfxKey>();
  private voiceUrlCache = new Map<VoiceEventId, string | null>();
  private sharedVoiceUrlCache = new Map<VoiceEventId, string>();
  private lastPlayedMs = new Map<SfxKey, number>();
  private preloaded = false;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      const soundEnabled = useGameStore.getState().settings.soundEnabled;
      gain.gain.value = soundEnabled ? 0.92 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 14;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;
      gain.connect(comp).connect(ctx.destination);
      this.ctx = ctx;
      this.bus = gain;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncMute() {
    const enabled = useGameStore.getState().settings.soundEnabled;
    if (this.ctx && this.bus) {
      this.bus.gain.setTargetAtTime(enabled ? 0.92 : 0, this.ctx.currentTime, 0.015);
    }
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public unlock() {
    soundEngine.unlock();
    this.getContext();
    if (!this.preloaded) {
      this.preloaded = true;
      (Object.keys(SFX_FILES) as SfxKey[]).forEach((k) => {
        void this.loadSfxBuffer(k);
      });
      VOICE_STUDIO_EVENTS.forEach((ev) => {
        void this.refreshVoiceCache(ev.id);
      });
    }
  }

  private async loadSfxBuffer(key: SfxKey): Promise<AudioBuffer | null> {
    if (!SFX_FILES[key]) return null;
    if (this.sfxCache.has(key)) return this.sfxCache.get(key)!;
    if (this.loadingSfx.has(key)) return null;
    this.loadingSfx.add(key);
    try {
      const res = await fetch(SFX_FILES[key]);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const ctx = this.getContext();
      if (!ctx) return null;
      const decoded = await ctx.decodeAudioData(arr);
      this.sfxCache.set(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.loadingSfx.delete(key);
    }
  }

  public async refreshVoiceCache(eventId: VoiceEventId): Promise<boolean> {
    const prev = this.voiceUrlCache.get(eventId);
    if (prev) URL.revokeObjectURL(prev);
    const blob = await getVoiceRecording(eventId);
    if (blob && blob.size > 0) {
      this.voiceUrlCache.set(eventId, URL.createObjectURL(blob));
      return true;
    }
    this.voiceUrlCache.set(eventId, null);
    return false;
  }

  public setSharedVoicePack(pack: Partial<Record<VoiceEventId, string>>) {
    for (const ev of VOICE_STUDIO_EVENTS) {
      const dataUrl = pack[ev.id];
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:audio/')) {
        this.sharedVoiceUrlCache.set(ev.id, dataUrl);
      }
    }
  }

  /**
   * Attempts to play a real decoded CC0 SFX buffer with optional natural pitch jitter.
   * Returns true if played, false if not loaded yet (so callers can run a synth fallback cleanly).
   */
  public tryPlayCachedSfx(key: SfxKey, volume = 0.72, playbackRate = 1.0, pitchJitter = 0.04): boolean {
    const settings = useGameStore.getState().settings;
    if (!settings.soundEnabled) return true; // muted intentionally
    // Never play removed harsh powerup.wav or noisy legacy bullet_whizz.wav
    if (key === 'powerup' || key === 'bullet_whizz') {
      return false;
    }

    // Per-key cooldown throttle to prevent overlapping distortion on rapid bursts
    const minGapMs =
      key === 'roulette_tick'
        ? 28
        : key === 'ui_click' || key === 'ui_toggle'
        ? 45
        : key === 'footstep_stone' || key === 'footstep_soft'
        ? 140
        : key === 'tile_drop' || key === 'crate_break'
        ? 65
        : 35;
    const ctx = this.getContext();
    const buf = this.sfxCache.get(key);
    if (!ctx || !this.bus || !buf) {
      return false;
    }

    const now = performance.now();
    const last = this.lastPlayedMs.get(key) ?? 0;
    if (now - last < minGapMs) return true;
    this.lastPlayedMs.set(key, now);

    if (ctx && this.bus && buf) {
      try {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = buf;
        const jitter = pitchJitter > 0 ? 1 + (Math.random() * 2 - 1) * pitchJitter : 1;
        src.playbackRate.value = Math.max(0.4, Math.min(2.2, playbackRate * jitter));
        // Gentle per-key mix calibration so repetitive SFX never sound shrill or piercing
        const keyTrim =
          key === 'whoosh'
            ? 0.52
            : key === 'spring'
            ? 0.45
            : key === 'pop'
            ? 0.65
            : key === 'ui_click' || key === 'ui_toggle'
            ? 0.55
            : 1.0;
        gain.gain.value = volume * keyTrim;
        if (key === 'whoosh' || key === 'spring' || key === 'pop') {
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = key === 'spring' ? 1800 : 2800;
          src.connect(lp).connect(gain).connect(this.bus);
        } else {
          src.connect(gain).connect(this.bus);
        }
        src.start();
        return true;
      } catch {
        return false;
      }
    }
    void this.loadSfxBuffer(key);
    return false;
  }

  public playSfx(key: SfxKey, volume = 0.72, playbackRate = 1.0, pitchJitter = 0.04): boolean {
    if (this.tryPlayCachedSfx(key, volume, playbackRate, pitchJitter)) {
      if (key === 'victory') {
        // Layer subtle celebratory crowd applause beneath victory fanfare!
        this.tryPlayCachedSfx('applause', 0.42, 1.0, 0.02);
      }
      return true;
    }
    this.playSynthFallback(key, playbackRate);
    return false;
  }

  private playSynthFallback(key: SfxKey, rate = 1.0) {
    switch (key) {
      case 'sniper_shot':
        soundEngine.playSniperShot();
        break;
      case 'headshot':
        soundEngine.playHeadshotDing();
        break;
      case 'roulette_tick':
      case 'countdown_tick':
        soundEngine.playRouletteTick(rate);
        break;
      case 'countdown_go':
      case 'victory':
      case 'ability_unlock':
      case 'gate_escape':
        soundEngine.playAbilityUnlock(true);
        break;
      case 'whoosh':
        soundEngine.playSwapWoosh();
        break;
      case 'flashbang':
        soundEngine.playFlashbang();
        break;
      case 'pop':
      case 'confetti':
      case 'splash':
        soundEngine.playBubblePop();
        break;
      case 'spring':
        soundEngine.playBoing();
        break;
      case 'punch':
      case 'explosion':
      case 'slam':
      case 'tile_drop':
        soundEngine.playShockwave();
        break;
      case 'crate_break':
        soundEngine.playCrateShatter();
        break;
      case 'body_hit':
        soundEngine.playBodyHit();
        break;
      case 'fall_whistle':
      case 'bullet_whizz':
        soundEngine.playBulletWhizz();
        break;
      case 'powerup':
      case 'ability_ready':
      case 'heal_chime':
        soundEngine.playAbilityReady();
        break;
      case 'ice_freeze':
        soundEngine.playIceFreeze();
        break;
      case 'alarm_beep':
        soundEngine.playAlarmBeep();
        break;
      case 'ui_click':
      case 'ui_toggle':
        soundEngine.playUiClick();
        break;
      case 'bolt_cycle':
        soundEngine.playBoltCycle();
        break;
      case 'reload':
        soundEngine.playReload();
        break;
      default:
        break;
    }
  }

  /**
   * Plays a Voice Studio Event with strict 3-layer priority:
   * 1) User IndexedDB Voice Recording
   * 2) Matching real CC0 SFX + optional Turkish Web Speech API announcer
   * 3) Web Audio API Synth fallback
   */
  public playVoiceEvent(eventId: VoiceEventId, sfxFallback?: SfxKey) {
    const settings = useGameStore.getState().settings;
    if (!settings.soundEnabled) return;

    // Layer 1: Custom User Voice Recording from IndexedDB OR Shared Room Voice Pack!
    const customUrl = this.voiceUrlCache.get(eventId) || this.sharedVoiceUrlCache.get(eventId);
    if (customUrl) {
      try {
        const audio = new Audio(customUrl);
        audio.volume = 0.95;
        audio.play().catch(() => {});
        if (sfxFallback) this.playSfx(sfxFallback, 0.38);
        return;
      } catch {
        // fallback below
      }
    }

    // Layer 2 & 3: Real CC0 SFX (or Synth Fallback)
    if (sfxFallback) {
      this.playSfx(sfxFallback, 0.72);
    }

    // Optional Turkish Web Speech API announcer when enabled in Settings
    if (settings.announcerEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const meta = VOICE_STUDIO_EVENTS.find((e) => e.id === eventId);
      if (meta) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(meta.speechFallback);
          utter.lang = 'tr-TR';
          utter.rate = 1.15;
          utter.volume = 0.72;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore
        }
      }
    }
  }
}

export const audioManager = new AudioManager();
