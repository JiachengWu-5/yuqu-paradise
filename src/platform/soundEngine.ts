/** Offline sounds share a context. Load only the current loop, plus a small
 * set of recent calls. Never dispatch a late decode after a screen switch. */
export type BgmTheme = 'marsh' | 'trail' | 'orbit' | 'flight' | null;
export type VoiceStatus = 'playing' | 'finished' | 'silent' | 'unavailable';
export type Discovery = 'fly' | 'water' | 'answer' | 'rescue';
const rotation = {
  marsh: ['marsh', 'canopy', 'moonrise'],
  trail: ['trail', 'patrol', 'canopy'],
  flight: ['flight', 'canopy', 'patrol'],
  orbit: ['orbit', 'patrol', 'moonrise'],
};
const bedLevel = 0.36;

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private tracks = { marsh: 0, trail: 0, flight: 0, orbit: 0 };
  private currentTheme: BgmTheme = null;
  private idleTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmRequest: AbortController | null = null;
  private retryAfter = 0;
  private backgrounded = false;
  private activeCall: { source: AudioBufferSourceNode; mix: GainNode } | null = null;
  private voiceHandle: AbortController | null = null;
  private voiceState: ((status: VoiceStatus) => void) | undefined;
  private recent = new Map<string, AudioBuffer>();
  private nextDiscovery = 0;
  private discoveryMisses = 0;

  setEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (!enabled) {
      this.stopCall();
      if (!this.bgmEnabled || !this.currentTheme) this.scheduleIdleSuspend();
    }
  }
  setBgmEnabled(enabled: boolean) {
    if (this.bgmEnabled === enabled) return;
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgmNode();
      this.scheduleIdleSuspend();
    } else if (this.currentTheme && !this.backgrounded) this.resumeIfNeeded();
  }
  nextTrack() {
    const theme = this.currentTheme;
    if (!theme || !this.bgmEnabled || this.backgrounded) return;
    this.stopBgmNode();
    this.retryAfter = 0;
    this.tracks[theme] = (this.tracks[theme] + 1) % rotation[theme].length;
    this.resumeIfNeeded();
  }
  setBgmTheme(theme: BgmTheme) {
    if (theme !== this.currentTheme) {
      this.currentTheme = theme;
      this.retryAfter = 0;
      this.stopBgmNode();
      this.stopCall();
    }
    if (!theme || !this.bgmEnabled) {
      this.scheduleIdleSuspend();
    } else if (this.ctx && !this.backgrounded) this.ensureBgmPlaying();
  }
  resumeIfNeeded(): void {
    if (this.backgrounded) return;
    if (!this.sfxEnabled && !this.bgmEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (this.bgmEnabled && this.currentTheme) {
      this.ensureBgmPlaying();
    }
  }

  onForeground(): void {
    this.backgrounded = false;
    if (this.ctx && this.bgmEnabled && this.currentTheme) this.resumeIfNeeded();
  }

  suspendNow(): void {
    this.backgrounded = true;
    this.stopCall();
    this.bgmRequest?.abort();
    this.bgmRequest = null;
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  private scheduleIdleSuspend(): void {
    if (this.idleTimer !== null) window.clearTimeout(this.idleTimer);
    if (this.bgmEnabled && this.currentTheme) return;
    this.idleTimer = window.setTimeout(() => {
      if (!this.voiceHandle && !(this.bgmEnabled && this.currentTheme) && this.ctx?.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }, 3500);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private getSfxContext(): AudioContext | null {
    if (!this.sfxEnabled || this.backgrounded) return null;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (this.bgmEnabled && this.currentTheme) {
      this.ensureBgmPlaying();
    } else {
      this.scheduleIdleSuspend();
    }
    return ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private stopBgmNode() {
    this.bgmRequest?.abort();
    this.bgmRequest = null;
    const src = this.bgmSource,
      mix = this.bgmGain;
    this.bgmSource = null;
    this.bgmGain = null;
    if (!src || !mix || !this.ctx) return;
    const now = this.ctx.currentTime;
    mix.gain.cancelScheduledValues(now);
    mix.gain.setTargetAtTime(0, now, 0.023);
    src.onended = () => {
      src.disconnect();
      mix.disconnect();
    };
    src.stop(now + 0.14);
  }
  private async load(url: string, ctx: AudioContext, signal: AbortSignal, music = false) {
    if (signal.aborted) return null;
    const res = await fetch(new URL(url, document.baseURI), { signal });
    if (!res.ok) throw new Error('Missing local audio');
    const bytes = await res.arrayBuffer();
    if (signal.aborted) return null;
    // Decode the score at its native rate. A full-length stereo 80 s
    // buffer then fits under 20 MiB, including on high-rate devices.
    const decoder =
      music && typeof OfflineAudioContext !== 'undefined' ? new OfflineAudioContext(2, 1, 32000) : ctx;
    const data = await decoder.decodeAudioData(bytes);
    return signal.aborted ? null : data;
  }
  private ensureBgmPlaying() {
    if (
      !this.bgmEnabled ||
      !this.currentTheme ||
      this.backgrounded ||
      this.bgmRequest ||
      this.bgmSource ||
      performance.now() < this.retryAfter
    )
      return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const request = new AbortController();
    this.bgmRequest = request;
    const theme = this.currentTheme;
    const playlist = rotation[theme];
    void this.load('./audio/' + playlist[this.tracks[theme]] + '.mp3', ctx, request.signal, true)
      .then((buffer) => {
        if (
          !buffer ||
          this.bgmRequest !== request ||
          request.signal.aborted ||
          !this.bgmEnabled ||
          this.backgrounded
        )
          return;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(bedLevel * (this.activeCall ? 0.17 : 1), ctx.currentTime, 0.055);
        gain.connect(ctx.destination);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.onended = () => {
          if (this.bgmSource !== src) return;
          src.disconnect();
          gain.disconnect();
          this.bgmSource = null;
          this.bgmGain = null;
          this.tracks[theme] = (this.tracks[theme] + 1) % playlist.length;
          this.ensureBgmPlaying();
        };
        src.connect(gain);
        src.start();
        this.bgmGain = gain;
        this.bgmSource = src;
      })
      .catch(() => {
        if (!request.signal.aborted) this.retryAfter = performance.now() + 12000;
      })
      .finally(() => {
        if (this.bgmRequest === request) this.bgmRequest = null;
      });
  }
  private duck(voice: boolean) {
    if (!this.bgmGain || !this.ctx) return;
    const gain = this.bgmGain.gain,
      at = this.ctx.currentTime;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(bedLevel * (voice ? 0.15 : 1), at, voice ? 0.023 : 0.128);
  }
  stopCall() {
    this.voiceHandle?.abort();
    this.voiceHandle = null;
    const active = this.activeCall;
    this.activeCall = null;
    if (active && this.ctx) {
      const { source, mix } = active,
        at = this.ctx.currentTime;
      source.onended = () => {
        source.disconnect();
        mix.disconnect();
      };
      mix.gain.cancelScheduledValues(at);
      mix.gain.setTargetAtTime(0, at, 0.006);
      source.stop(at + 0.04);
      this.duck(false);
    }
    const previous = this.voiceState;
    this.voiceState = undefined;
    previous?.('finished');
  }
  private oneShot(path: string, volume: number, delay: number, state?: (status: VoiceStatus) => void, preview=false) {
    this.stopCall();
    const ctx = this.getSfxContext();
    if (!ctx) {
      state?.(this.sfxEnabled ? 'unavailable' : 'silent');
      return;
    }
    const request = new AbortController();
    this.voiceHandle = request;
    this.voiceState = state;
    void (async () => {
      try {
        const buf = this.recent.get(path) ?? (await this.load(path, ctx, request.signal));
        if (!buf || this.voiceHandle !== request || request.signal.aborted) return;
        this.recent.delete(path);
        if (this.recent.size >= 6) this.recent.delete(this.recent.keys().next().value!);
        this.recent.set(path, buf);
        const source = ctx.createBufferSource(),
          mix = ctx.createGain();
        mix.gain.value = volume;
        mix.connect(ctx.destination);
        source.connect(mix);
        source.buffer = buf;
        source.onended = () => {
          source.disconnect();
          mix.disconnect();
          if (this.voiceHandle !== request) return;
          this.voiceHandle = null;
          this.activeCall = null;
          this.voiceState = undefined;
          this.duck(false);
          state?.('finished');
          this.scheduleIdleSuspend();
        };
        this.activeCall = { source, mix };
        this.duck(true);
        const start=ctx.currentTime+delay;
        if(preview){
          const duration=Math.min(.35,buf.duration);
          let offset=0;
          // Trim silence, preserving the attack of the first call.
          if(typeof buf.getChannelData==='function'){
            const wave=buf.getChannelData(0);
            const max=Math.min(wave.length,Math.floor(.75*buf.sampleRate));
            let i=0;
            while(i<max && Math.abs(wave[i])<.022)i++;
            if(i<max)offset=Math.max(0,Math.min(buf.duration-duration,i/buf.sampleRate-.014));
          }
          mix.gain.setValueAtTime(volume,start);
          mix.gain.setValueAtTime(volume,start+duration*.76);
          mix.gain.linearRampToValueAtTime(0,start+duration);
          source.start(start,offset,duration);
        }else source.start(start);
        state?.('playing');
      } catch {
        if (this.voiceHandle === request) {
          this.voiceHandle = null;
          this.voiceState = undefined;
          this.activeCall = null;
          this.duck(false);
          state?.('unavailable');
        }
      }
    })();
    // A delayed cleanup from another screen must not silence the new caller.
    return () => {
      if (this.voiceHandle === request) this.stopCall();
    };
  }
  private birdFile(id: number) {
    return './calls/' + String(id).padStart(2, '0') + '.mp3';
  }
  private nextPairCall=0;
  playPairCall(id:number){
    const now=performance.now();
    if(!this.sfxEnabled||!Number.isInteger(id)||id<0||id>=72||now<this.nextPairCall)return;
    this.nextPairCall=now+410;
    return this.oneShot(this.birdFile(id),.52,.018,undefined,true);
  }
  playBirdCall(id: number, state?: (status: VoiceStatus) => void) {
    if (!Number.isInteger(id) || id < 0 || id >= 72) {
      state?.('unavailable');
      return;
    }
    this.nextDiscovery = Math.max(this.nextDiscovery, performance.now() + 6500);
    return this.oneShot(this.birdFile(id), 0.86, 0.024, state);
  }
  // Eligible moments are rescues and bird combos. Pity after seven misses,
  // one shared cooldown, and a field guide preview always takes precedence.
  discover(kind: Discovery, bird: number) {
    const now = performance.now();
    if (!this.sfxEnabled || this.backgrounded || this.voiceHandle || now < this.nextDiscovery) return;
    if (++this.discoveryMisses < 8 && Math.random() > 0.22) return;
    this.discoveryMisses = 0;
    this.nextDiscovery = now + 23500;
    const which =
      kind === 'rescue'
        ? bird === 0
          ? 'water'
          : bird === 2
            ? 'answer'
            : Math.random() > 0.51
              ? 'fly'
              : 'answer'
        : kind;
    if (which === 'answer' && bird >= 0 && bird < 72) this.oneShot(this.birdFile(bird), 0.58, 0.32);
    else if (which === 'water') this.oneShot('./audio/drops.mp3', 0.78, 0.21);
    else this.oneShot('./audio/wings.mp3', 0.8, 0.17);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    gainPeak: number,
    delay = 0,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  private tone(
    ctx: AudioContext,
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ): void {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** Short non-musical transients. The midrange knock survives small phone speakers. */
  playSkirmish(kind: 'talon'|'arrow'|'magic'|'enemy'|'shield'|'heal'|'pact'|'finisher'|'knockout'|'flock', camp = 0): void {
    const c = this.getSfxContext();
    if(!c)return;
    const heavy = kind==='finisher'||kind==='knockout'||kind==='pact';
    if(heavy){
      const pact=kind!=='knockout';
      this.tone(c,296,57,pact?.29:.2,'triangle',.32,.019);
      this.playNoiseBurst(c,.17,'lowpass',1450,.88,.29,.014);
      this.tone(c,910,210,.085,'sine',.1);
      if (pact){
        this.playNoiseBurst(c,.36,'bandpass',650+Math.max(0,camp)*240,1.8,.2,.068);
        this.tone(c,640+Math.max(0,camp)*138,1840,.16,'sine',.076,.085);
      } else {
        this.tone(c,1250,1750,.105,'sine',.09,.047);
      }
    } else if(kind==='flock'){
      this.playNoiseBurst(c,.2,'bandpass',1750,1.5,.19);
      this.tone(c,340,128,.12,'triangle',.21,.02);
      this.tone(c,865,1450,.15,'sine',.115,.07);
    } else if (kind==='talon') {
      this.playNoiseBurst(c,.115,'bandpass',2050,.84,.23);
      this.tone(c,385,78,.132,'triangle',.285,.012);
      this.tone(c,907,322,.058,'sine',.102,.017);
    } else if(kind==='enemy'){
      this.playNoiseBurst(c,.085,'bandpass',1020,1.5,.17);
      this.tone(c,229,92,.12,'triangle',.215);
    } else if(kind==='shield'){
      this.tone(c,1080,642,.177,'triangle',.125);
      this.tone(c,2270,1900,.102,'sine',.061);
      this.playNoiseBurst(c,.08,'highpass',2460,1,.105);
    } else if(kind==='heal'){
      this.tone(c,525,1270,.188,'sine',.115);
    } else {
      const bow = kind==='arrow';
      this.playNoiseBurst(c,.102,'highpass',2100,1.1,.134);
      this.tone(c,bow?1640:1280,330,.104,bow?'sine':'triangle',.11);
      this.tone(c,435,124,.11,'triangle',.22,.044);
    }
  }
  playWingStrike(hits: number[], flags: string[], rare: boolean): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    for (const [i, n] of hits.entries()) {
      const ratio = 2 ** (Math.min(i, 14) / 12),
        time = i * 0.082 + (flags.includes('counter') ? 0.1 : 0);
      this.tone(ctx, 260 * ratio, 65 * ratio, 0.1, 'triangle', n >= 15 ? 0.2 : 0.13, time);
      this.tone(ctx, 980 * ratio, 450 * ratio, 0.05, 'sine', 0.06, time);
    }
    if (flags.includes('counter') || flags.includes('break'))
      for (let i = 0; i < 4; i++)
        this.tone(ctx, 1680 + i * 411, 920 + i * 380, 0.13, 'triangle', 0.07, 0.015 * i);
    if (flags.includes('mark')) this.tone(ctx, 740, 1580, 0.085, 'sine', 0.07);
    if (
      flags.includes('weak') ||
      flags.includes('dive') ||
      flags.includes('soar') ||
      flags.includes('retain')
    )
      this.playNoiseBurst(ctx, 0.19, 'bandpass', flags.includes('weak') ? 410 : 1600, 1.1, 0.1);
    if (flags.includes('echo') || flags.includes('nest') || rare)
      for (let i = 0; i < (rare ? 3 : 2); i++)
        this.tone(ctx, 780 * (1 + i * 0.3), 810 * (1 + i * 0.3), 0.17, 'sine', 0.08, 0.09 * i);
  }

  playSelectTick(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.032, 'bandpass', 2400, 1.8, 0.14);
    this.tone(ctx, 880, 560, 0.035, 'triangle', 0.045);
  }

  playCardSnap(count = 1): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    if (count >= 4) {
      this.playNoiseBurst(ctx, 0.035, 'bandpass', 2100, 1.2, 0.12, 0);
      this.playNoiseBurst(ctx, 0.038, 'bandpass', 1900, 1.1, 0.15, 0.036);
      this.playNoiseBurst(ctx, 0.068, 'bandpass', 1550, 0.9, 0.24, 0.072);
      this.tone(ctx, 170, 52, 0.12, 'triangle', 0.18, 0.07);
    } else {
      this.playNoiseBurst(ctx, 0.06, 'bandpass', 1750, 1.0, 0.22);
      this.tone(ctx, 185, 58, 0.095, 'triangle', 0.16);
    }
  }

  playTileClack(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.024, 'bandpass', 3200, 2.5, 0.22);
    this.tone(ctx, 1920, 1480, 0.045, 'triangle', 0.11);
    this.tone(ctx, 3240, 2650, 0.03, 'sine', 0.065);
    this.tone(ctx, 210, 82, 0.065, 'triangle', 0.12);
  }

  playChessClack(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.028, 'bandpass', 1100, 1.8, 0.24);
    this.tone(ctx, 540, 180, 0.075, 'triangle', 0.18);
    this.tone(ctx, 150, 58, 0.11, 'sine', 0.16);
  }

  playCheck(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 660, 620, 0.28, 'triangle', 0.16, 0);
    this.tone(ctx, 990, 940, 0.26, 'sine', 0.11, 0.02);
    this.tone(ctx, 1320, 1260, 0.24, 'sine', 0.08, 0.04);
    this.playNoiseBurst(ctx, 0.09, 'bandpass', 1400, 1.2, 0.16, 0);
  }

  playPass(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 330, 215, 0.1, 'sine', 0.07);
  }

  playBid(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 440, 587, 0.09, 'triangle', 0.1, 0);
    this.tone(ctx, 587, 784, 0.12, 'triangle', 0.09, 0.06);
  }

  playBomb(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 145, 34, 0.38, 'sawtooth', 0.2, 0);
    this.tone(ctx, 92, 30, 0.42, 'triangle', 0.22, 0.02);
    this.playNoiseBurst(ctx, 0.42, 'lowpass', 560, 0.8, 0.34, 0);
  }

  playRocket(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 300, 1480, 0.24, 'sawtooth', 0.13, 0);
    this.playNoiseBurst(ctx, 0.24, 'bandpass', 1100, 0.7, 0.19, 0);
    this.tone(ctx, 150, 32, 0.44, 'triangle', 0.25, 0.18);
    this.playNoiseBurst(ctx, 0.42, 'lowpass', 620, 0.7, 0.35, 0.18);
  }

  /** Jet engine fly-by sweep + double bass thump for Airplane combos */
  playAirplane(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 220, 740, 0.18, 'sawtooth', 0.09, 0);
    this.tone(ctx, 740, 190, 0.26, 'sawtooth', 0.08, 0.17);
    this.playNoiseBurst(ctx, 0.36, 'bandpass', 1450, 0.9, 0.22, 0.02);
    this.tone(ctx, 125, 48, 0.16, 'triangle', 0.18, 0.08);
    this.tone(ctx, 115, 42, 0.2, 'triangle', 0.18, 0.24);
  }

  /** Jade chime + resonant ivory slap for Mahjong Chi / Pong */
  playChiPong(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.03, 'bandpass', 2800, 2.2, 0.22, 0);
    this.tone(ctx, 1046, 1318, 0.12, 'triangle', 0.14, 0.01);
    this.tone(ctx, 1568, 1568, 0.18, 'sine', 0.1, 0.05);
  }

  /** Thunderous drum + golden bell impact for Mahjong Kong */
  playKong(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 150, 42, 0.32, 'triangle', 0.24, 0);
    this.playNoiseBurst(ctx, 0.22, 'lowpass', 900, 0.9, 0.28, 0);
    this.tone(ctx, 880, 860, 0.32, 'triangle', 0.14, 0.02);
    this.tone(ctx, 1760, 1720, 0.28, 'sine', 0.09, 0.04);
  }

  /** Celebratory pentatonic fanfare + gong for Mahjong Hu */
  playHuFanfare(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => {
      this.tone(ctx, f, f, 0.22 + i * 0.04, 'triangle', 0.14, i * 0.065);
    });
    this.tone(ctx, 220, 180, 0.55, 'sine', 0.2, 0.02);
    this.playNoiseBurst(ctx, 0.32, 'bandpass', 1200, 0.8, 0.2, 0.05);
  }

  /** Rapid wooden/ivory dice rattle */
  playDiceRoll(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const times = [0, 0.055, 0.115, 0.185, 0.265];
    times.forEach((t, i) => {
      this.playNoiseBurst(ctx, 0.025, 'bandpass', 1900 + i * 240, 2.0, 0.18, t);
      this.tone(ctx, 580 + i * 75, 290, 0.035, 'triangle', 0.09, t);
    });
  }

  playStepTick(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 640, 420, 0.045, 'triangle', 0.09);
  }

  playCoin(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 1318, 1318, 0.09, 'sine', 0.12, 0);
    this.tone(ctx, 1760, 1760, 0.18, 'sine', 0.12, 0.065);
  }

  playMatchPop(combo = 1): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const base = 440 * Math.pow(1.08, Math.min(combo - 1, 10));
    this.tone(ctx, base, base * 1.45, 0.11, 'triangle', 0.14, 0);
    this.tone(ctx, base * 2, base * 2.1, 0.08, 'sine', 0.07, 0.03);
  }

  playLinkZap(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 1480, 620, 0.09, 'sawtooth', 0.07, 0);
    this.tone(ctx, 784, 1568, 0.11, 'triangle', 0.11, 0.02);
  }

  // Short synthesized transients, throttled by the arcade renderer.
  playGateBreak(factor: number) {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    // A quick intake, a chesty thud and a rising spray of air. No musical cue.
    const big = factor >= 4;
    this.playNoiseBurst(ctx, 0.115, 'highpass', 1850, 0.92, 0.12);
    this.tone(ctx, big ? 233 : 172, 53, 0.16, 'sine', big ? 0.32 : 0.25);
    this.playNoiseBurst(ctx, big ? 0.38 : 0.25, 'bandpass', big ? 1050 : 825, 1.13, big ? 0.2 : 0.16);
    this.tone(ctx, 325, big ? 1740 : 925, 0.157, 'triangle', 0.087, 0.046);
    if (factor >= 2) this.tone(ctx, 110, 58, 0.13, 'sine', 0.2, 0.123);
    if (big) this.tone(ctx, 580, 2410, 0.14, 'sine', 0.061, 0.155);
  }
  playArcadeEffect(
    kind: 'bird' | 'flap' | 'fire' | 'hit' | 'hurt' | 'slice' | 'bounce' | 'brick' | 'drop',
    level = 1,
  ): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    const strength = Math.min(12, Math.max(1, level));
    switch (kind) {
      case 'bird': {
        // Short, stylized calls of a heron, bulbul, myna, and flock.
        const pitch = [468, 1830, 1020, 1560][Math.min(3, Math.max(0, Math.round(level)))];
        if (level === 0) {
          this.playNoiseBurst(ctx, 0.135, 'bandpass', 560, 4, 0.15);
          this.tone(ctx, 523, 238, 0.197, 'triangle', 0.12);
        } else {
          this.tone(ctx, pitch * 0.74, pitch * 1.28, 0.113, 'sine', 0.072);
          this.tone(ctx, pitch * 1.38, pitch * 0.81, 0.138, 'sine', 0.065, 0.102);
          if (level === 1) this.tone(ctx, pitch * 0.83, pitch * 1.14, 0.141, 'sine', 0.061, 0.211);
          if (level === 2) this.tone(ctx, 1550, 875, 0.092, 'triangle', 0.091, 0.216);
        }
        break;
      }
      case 'flap':
        this.playNoiseBurst(ctx, 0.103, 'bandpass', 1450, 1.93, 0.11);
        this.tone(ctx, 393, 882, 0.111, 'sine', 0.081);
        break;
      case 'fire':
        this.tone(ctx, 670, 155, 0.067, 'triangle', 0.047 + Math.min(0.022, strength * 0.004));
        this.playNoiseBurst(ctx, 0.041, 'bandpass', 1600, 1.8, 0.06);
        break;
      case 'hit':
        this.tone(ctx, 250, 80, 0.057, 'sine', 0.09);
        this.playNoiseBurst(ctx, 0.042, 'highpass', 1900, 1, 0.067);
        break;
      case 'hurt':
        this.tone(ctx, 155, 42, 0.32, 'triangle', 0.22);
        this.playNoiseBurst(ctx, 0.23, 'lowpass', 640, 0.9, 0.28);
        break;
      case 'slice':
        this.playNoiseBurst(ctx, 0.105, 'bandpass', 2700, 1.6, 0.19);
        this.playNoiseBurst(ctx, 0.108, 'lowpass', 640, 0.82, 0.26, 0.043);
        this.tone(ctx, 285 + strength * 31, 770 + strength * 80, 0.09, 'sine', 0.12, 0.036);
        break;
      case 'bounce':
        this.tone(ctx, 178 + strength * 13, 420 + strength * 14, 0.079, 'sine', 0.105);
        break;
      case 'brick':
        this.tone(ctx, 670 + strength * 43, 920 + strength * 51, 0.09, 'triangle', 0.115);
        this.playNoiseBurst(ctx, 0.047, 'highpass', 2600, 1.4, 0.08);
        break;
      case 'drop':
        this.tone(ctx, 235, 75, 0.13, 'sine', 0.2);
        this.playNoiseBurst(ctx, 0.11, 'lowpass', 950, 1.5, 0.26);
        break;
    }
  }

  playShutter(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.035, 'highpass', 2200, 1.0, 0.24, 0);
    this.playNoiseBurst(ctx, 0.04, 'bandpass', 1500, 1.5, 0.2, 0.055);
    this.tone(ctx, 1046, 1568, 0.18, 'sine', 0.1, 0.12);
  }

  playCombo(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 523, 659, 0.1, 'triangle', 0.1, 0);
    this.tone(ctx, 659, 784, 0.11, 'triangle', 0.1, 0.07);
    this.tone(ctx, 784, 1046, 0.15, 'triangle', 0.09, 0.14);
  }

  playWin(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 523, 523, 0.12, 'triangle', 0.12, 0);
    this.tone(ctx, 659, 659, 0.12, 'triangle', 0.12, 0.1);
    this.tone(ctx, 784, 784, 0.14, 'triangle', 0.12, 0.2);
    this.tone(ctx, 1046, 1046, 0.32, 'triangle', 0.14, 0.31);
  }

  playLose(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 392, 330, 0.16, 'sine', 0.09, 0);
    this.tone(ctx, 330, 262, 0.26, 'sine', 0.09, 0.15);
  }
}

export const soundEngine = new SoundEngine();
