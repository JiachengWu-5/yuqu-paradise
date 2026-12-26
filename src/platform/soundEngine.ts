/**
 * Zero-asset Web Audio engine featuring:
 * 1. Pre-rendered seamless stereo pentatonic BGM AudioBuffers (zero JS timer loops = ultra low battery!)
 *    - 'doudizhu': cheerful 124 BPM C-major pentatonic plucked guzheng/banjo + walking bass + woodblock beat
 *    - 'mahjong': cozy 96 BPM G-major pentatonic tea-house guzheng arpeggio + gentle flute + clave pulse
 * 2. Realistic tactile foley SFX (filtered noise poker slap, fan ruffle, Mahjong ivory clack, bomb rumble, rocket whoosh)
 * 3. Instant suspend on app backgrounding and 2.5s auto-suspend when quiet (no BGM playing).
 */
export type BgmTheme = 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi' | null;

const MIDI_FREQ = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private currentTheme: BgmTheme = null;
  private idleTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmCache = new Map<Exclude<BgmTheme, null>, AudioBuffer>();
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmActiveTheme: BgmTheme = null;
  private backgrounded = false;

  setEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (!enabled && (!this.bgmEnabled || this.currentTheme === null)) {
      this.suspendNow();
    }
  }

  setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgmNode();
      this.scheduleIdleSuspend();
    } else if (this.currentTheme && !this.backgrounded) {
      this.ensureBgmPlaying();
    }
  }

  setBgmTheme(theme: BgmTheme): void {
    this.currentTheme = theme;
    if (!theme || !this.bgmEnabled) {
      this.stopBgmNode();
      this.scheduleIdleSuspend();
      return;
    }
    if (!this.backgrounded && this.ctx) {
      this.ensureBgmPlaying();
    }
  }

  /** Call inside any user gesture (click/tap) so WebView/Chrome unlocks AudioContext */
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
    if (this.bgmEnabled && this.currentTheme && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.ensureBgmPlaying();
    }
  }

  suspendNow(): void {
    this.backgrounded = true;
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
      if (!(this.bgmEnabled && this.currentTheme) && this.ctx?.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }, 2500);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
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
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private stopBgmNode(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // already stopped
      }
      this.bgmSource = null;
    }
    this.bgmActiveTheme = null;
  }

  private ensureBgmPlaying(): void {
    if (!this.bgmEnabled || !this.currentTheme || this.backgrounded) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.bgmActiveTheme === this.currentTheme && this.bgmSource) return;

    this.stopBgmNode();
    let buffer = this.bgmCache.get(this.currentTheme);
    if (!buffer) {
      buffer = this.renderBgmLoop(ctx, this.currentTheme);
      this.bgmCache.set(this.currentTheme, buffer);
    }

    if (!this.bgmGain) {
      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.bgmGain.connect(ctx.destination);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.bgmGain);
    src.start(0);
    this.bgmSource = src;
    this.bgmActiveTheme = this.currentTheme;
  }

  /** Synthesizes a seamless looping stereo AudioBuffer directly into PCM samples (once per theme) */
  private renderBgmLoop(
    ctx: AudioContext,
    theme: Exclude<BgmTheme, null>,
  ): AudioBuffer {
    const sr = ctx.sampleRate;
    const isDdz = theme === 'doudizhu';
    const isUno = theme === 'uno';
    const isXq = theme === 'xiangqi';
    const bpm = isUno ? 128 : isDdz ? 124 : isXq ? 84 : 96;
    const beatDur = 60 / bpm;
    const totalBeats = 32; // 8 bars of 4/4 -> seamless lively loop
    const totalLen = Math.floor(sr * beatDur * totalBeats);
    const buffer = ctx.createBuffer(2, totalLen, sr);
    const L = buffer.getChannelData(0);
    const R = buffer.getChannelData(1);

    const addPluck = (
      startBeat: number,
      midi: number,
      durBeats: number,
      amp: number,
      pan: number,
      bright: number,
    ) => {
      const startIdx = Math.floor(startBeat * beatDur * sr);
      const durSamples = Math.floor(durBeats * beatDur * sr);
      const freq = MIDI_FREQ(midi);
      const panL = Math.cos(((pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((pan + 1) * Math.PI) / 4);
      for (let i = 0; i < durSamples; i++) {
        const idx = startIdx + i;
        if (idx >= totalLen) break;
        const t = i / sr;
        const attack = Math.min(1, i / (sr * 0.006));
        const env = attack * Math.exp(-t * (isDdz ? 6.2 : 3.4));
        const wave =
          Math.sin(2 * Math.PI * freq * t) +
          bright * Math.sin(4 * Math.PI * freq * t) * Math.exp(-t * 9) +
          bright * 0.45 * Math.sin(6 * Math.PI * freq * t) * Math.exp(-t * 14);
        const s = wave * env * amp;
        L[idx] += s * panL;
        R[idx] += s * panR;
      }
    };

    const addFlute = (
      startBeat: number,
      midi: number,
      durBeats: number,
      amp: number,
    ) => {
      const startIdx = Math.floor(startBeat * beatDur * sr);
      const durSamples = Math.floor(durBeats * beatDur * sr);
      const freq = MIDI_FREQ(midi);
      for (let i = 0; i < durSamples; i++) {
        const idx = startIdx + i;
        if (idx >= totalLen) break;
        const t = i / sr;
        const p = i / durSamples;
        const env = Math.sin(Math.min(1, p / 0.14) * (Math.PI / 2)) *
          Math.pow(1 - Math.max(0, (p - 0.72) / 0.28), 1.5);
        const vibrato = 1 + 0.004 * Math.sin(2 * Math.PI * 5.2 * t);
        const s = (Math.sin(2 * Math.PI * freq * vibrato * t) +
          0.14 * Math.sin(4 * Math.PI * freq * t)) * env * amp;
        L[idx] += s * 0.65;
        R[idx] += s * 0.75;
      }
    };

    const addWood = (startBeat: number, freq: number, amp: number, pan = 0) => {
      const startIdx = Math.floor(startBeat * beatDur * sr);
      const durSamples = Math.floor(sr * 0.045);
      const panL = Math.cos(((pan + 1) * Math.PI) / 4);
      const panR = Math.sin(((pan + 1) * Math.PI) / 4);
      for (let i = 0; i < durSamples; i++) {
        const idx = startIdx + i;
        if (idx >= totalLen) break;
        const t = i / sr;
        const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 85) * amp;
        L[idx] += s * panL;
        R[idx] += s * panR;
      }
    };

    const addKick = (startBeat: number, amp: number) => {
      const startIdx = Math.floor(startBeat * beatDur * sr);
      const durSamples = Math.floor(sr * 0.11);
      for (let i = 0; i < durSamples; i++) {
        const idx = startIdx + i;
        if (idx >= totalLen) break;
        const t = i / sr;
        const freq = 115 * Math.exp(-t * 28) + 46;
        const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 24) * amp;
        L[idx] += s * 0.7;
        R[idx] += s * 0.7;
      }
    };

    if (isXq) {
      // Contemplative 84 BPM Chinese guqin/guzheng + deep martial drum loop
      const melody: Array<[number, number, number]> = [
        [0, 62, 2], [2, 67, 1], [3, 69, 1],
        [4, 74, 2.5], [6.5, 72, 1.5],
        [8, 69, 1.5], [9.5, 67, 1], [10.5, 64, 1.5],
        [12, 62, 4],
        [16, 67, 1.5], [17.5, 69, 1], [18.5, 74, 1.5],
        [20, 76, 2], [22, 74, 2],
        [24, 72, 1.5], [25.5, 69, 1], [26.5, 67, 1.5],
        [28, 62, 2], [30, 57, 2],
      ];
      for (const [b, m, d] of melody) {
        addPluck(b, m, d * 1.15, 0.2, 0.08, 0.3);
      }
      const bass = [50, 55, 50, 45, 55, 57, 50, 45];
      for (let bar = 0; bar < 8; bar++) {
        const base = bar * 4;
        addPluck(base, bass[bar], 2.8, 0.22, -0.25, 0.14);
        addKick(base, 0.32);
        if (bar % 2 === 1) addKick(base + 2.5, 0.2);
        addWood(base + 2, 520, 0.09, 0.2);
      }
    } else if (isUno) {
      // Vibrant 128 BPM Latin/Funk-pop marimba groove for UNO
      const unoMelody: Array<[number, number, number]> = [
        [0, 72, 0.5], [0.75, 76, 0.5], [1.5, 79, 0.5], [2, 81, 0.75], [3, 79, 0.5], [3.5, 76, 0.5],
        [4, 74, 0.5], [4.75, 77, 0.5], [5.5, 81, 0.5], [6, 79, 1], [7, 74, 0.75],
        [8, 76, 0.5], [8.75, 79, 0.5], [9.5, 83, 0.5], [10, 84, 0.75], [11, 81, 0.5], [11.5, 79, 0.5],
        [12, 77, 0.5], [12.75, 76, 0.5], [13.5, 74, 0.5], [14, 72, 1.5],
        [16, 79, 0.5], [16.5, 81, 0.5], [17.25, 84, 0.75], [18, 81, 0.5], [18.5, 79, 0.5], [19, 76, 0.75],
        [20, 77, 0.5], [20.5, 79, 0.5], [21.25, 83, 0.75], [22, 81, 0.75], [23, 79, 0.75],
        [24, 84, 0.5], [24.75, 81, 0.5], [25.5, 79, 0.5], [26, 76, 0.75], [27, 79, 0.5], [27.5, 76, 0.5],
        [28, 74, 0.5], [28.5, 76, 0.5], [29, 79, 0.5], [29.5, 74, 0.5], [30, 72, 1.5],
      ];
      for (const [b, m, d] of unoMelody) {
        addPluck(b, m, d * 0.9, 0.23, (b % 2 === 0 ? 0.28 : -0.22), 0.45);
      }
      const roots = [48, 50, 52, 53, 48, 55, 53, 48];
      for (let bar = 0; bar < 8; bar++) {
        const r = roots[bar];
        const base = bar * 4;
        addPluck(base, r, 0.75, 0.28, -0.3, 0.2);
        addPluck(base + 1.5, r + 7, 0.6, 0.2, 0.2, 0.24);
        addPluck(base + 2.5, r + 12, 0.7, 0.24, -0.2, 0.2);
        addKick(base, 0.34);
        addKick(base + 1.5, 0.2);
        addKick(base + 2, 0.28);
        addWood(base + 1, 920, 0.14, 0.35);
        addWood(base + 3, 980, 0.15, -0.35);
        addWood(base + 0.5, 1320, 0.06, 0.25);
        addWood(base + 2.5, 1320, 0.06, -0.25);
      }
    } else if (isDdz) {
      // Cheerful C-major pentatonic Dou Dizhu melody (32 beats = 8 bars)
      const melody: Array<[number, number, number]> = [
        [0, 72, 0.5], [0.5, 76, 0.5], [1, 79, 0.75], [2, 76, 0.5], [2.5, 74, 0.5], [3, 72, 1],
        [4, 74, 0.5], [4.5, 76, 0.5], [5, 79, 0.5], [5.5, 81, 0.5], [6, 79, 1.5],
        [8, 84, 0.5], [8.5, 81, 0.5], [9, 79, 0.5], [9.5, 76, 0.5], [10, 79, 1], [11, 76, 0.75],
        [12, 74, 0.5], [12.5, 72, 0.5], [13, 69, 0.5], [13.5, 72, 0.5], [14, 74, 1.5],
        [16, 76, 0.5], [16.5, 79, 0.5], [17, 81, 0.75], [18, 79, 0.5], [18.5, 76, 0.5], [19, 72, 1],
        [20, 74, 0.5], [20.5, 79, 0.5], [21, 81, 0.5], [21.5, 84, 0.5], [22, 81, 1], [23, 79, 0.75],
        [24, 79, 0.5], [24.5, 76, 0.5], [25, 74, 0.5], [25.5, 72, 0.5], [26, 76, 1], [27, 74, 0.75],
        [28, 72, 0.5], [28.5, 69, 0.5], [29, 72, 0.75], [30, 76, 0.5], [30.5, 74, 0.5], [31, 72, 1],
      ];
      for (const [b, m, d] of melody) {
        addPluck(b, m, d * 1.1, 0.24, 0.2, 0.36);
      }
      // Walking bouncy bass + off-beat guzheng chord plucks
      const bassRoots = [48, 48, 53, 55, 57, 53, 55, 48];
      for (let bar = 0; bar < 8; bar++) {
        const root = bassRoots[bar];
        const base = bar * 4;
        addPluck(base, root, 0.9, 0.26, -0.25, 0.14);
        addPluck(base + 1, root + 7, 0.7, 0.16, -0.2, 0.18);
        addPluck(base + 2, root + 12, 0.85, 0.22, -0.25, 0.16);
        addPluck(base + 3, root + 7, 0.7, 0.16, -0.2, 0.18);
        // Light upbeat groove
        addKick(base, 0.28);
        addKick(base + 2, 0.22);
        addWood(base + 1, 760, 0.12, -0.35);
        addWood(base + 3, 880, 0.13, 0.35);
        addWood(base + 1.5, 1120, 0.06, 0.2);
      }
    } else {
      // Cozy G-major pentatonic tea-house Mahjong loop (32 beats = 8 bars)
      const arps = [
        [55, 59, 62, 67], [52, 55, 59, 64], [50, 55, 57, 62], [48, 52, 55, 60],
        [55, 59, 62, 67], [57, 60, 64, 69], [50, 57, 62, 66], [55, 62, 67, 71],
      ];
      for (let bar = 0; bar < 8; bar++) {
        const chord = arps[bar];
        const base = bar * 4;
        for (let step = 0; step < 8; step++) {
          const note = chord[step % chord.length] + (step >= 4 ? 12 : 0);
          addPluck(base + step * 0.5, note, 1.4, 0.12, step % 2 === 0 ? -0.35 : 0.35, 0.28);
        }
        addWood(base, 640, 0.08, -0.2);
        addWood(base + 2.5, 790, 0.06, 0.25);
      }
      const fluteLine: Array<[number, number, number]> = [
        [0, 79, 2], [2, 81, 1], [3, 79, 1],
        [4, 76, 1.5], [5.5, 74, 0.5], [6, 71, 2],
        [8, 74, 1.5], [9.5, 76, 0.5], [10, 79, 2],
        [12, 76, 1], [13, 74, 1], [14, 71, 2],
        [16, 79, 1.5], [17.5, 83, 0.5], [18, 86, 2],
        [20, 84, 1], [21, 81, 1], [22, 79, 2],
        [24, 78, 1], [25, 76, 1], [26, 74, 2],
        [28, 79, 1.5], [29.5, 76, 0.5], [30, 79, 2],
      ];
      for (const [b, m, d] of fluteLine) {
        addFlute(b, m, d, 0.18);
      }
    }

    // Soft limiter to guarantee zero clipping
    for (let i = 0; i < totalLen; i++) {
      L[i] = Math.tanh(L[i]);
      R[i] = Math.tanh(R[i]);
    }
    return buffer;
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
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(30, endFreq),
        t0 + duration,
      );
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** Soft paper flick when selecting/lifting a card */
  playSelectTick(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.032, 'bandpass', 2400, 1.8, 0.14);
    this.tone(ctx, 880, 560, 0.035, 'triangle', 0.045);
  }

  /** Tactile poker card slap; plays a rapid fan ruffle for combos >= 4 cards */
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

  /** Authentic Mahjong ivory-on-felt resonant click-clack */
  playTileClack(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.024, 'bandpass', 3200, 2.5, 0.22);
    this.tone(ctx, 1920, 1480, 0.045, 'triangle', 0.11);
    this.tone(ctx, 3240, 2650, 0.03, 'sine', 0.065);
    this.tone(ctx, 210, 82, 0.065, 'triangle', 0.12);
  }

  /** Heavy carved wooden Xiangqi piece thud on rosewood board */
  playChessClack(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, 0.028, 'bandpass', 1100, 1.8, 0.24);
    this.tone(ctx, 540, 180, 0.075, 'triangle', 0.18);
    this.tone(ctx, 150, 58, 0.11, 'sine', 0.16);
  }

  /** Sharp brass gong chime when declaring Check (将军!) */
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
    this.tone(ctx, 145, 36, 0.34, 'sawtooth', 0.19, 0);
    this.tone(ctx, 92, 32, 0.38, 'triangle', 0.2, 0.02);
    this.playNoiseBurst(ctx, 0.36, 'lowpass', 580, 0.8, 0.32, 0);
  }

  playRocket(): void {
    const ctx = this.getSfxContext();
    if (!ctx) return;
    this.tone(ctx, 310, 1280, 0.22, 'sawtooth', 0.12, 0);
    this.playNoiseBurst(ctx, 0.24, 'bandpass', 1100, 0.7, 0.18, 0);
    this.tone(ctx, 150, 34, 0.42, 'triangle', 0.24, 0.18);
    this.playNoiseBurst(ctx, 0.4, 'lowpass', 620, 0.7, 0.34, 0.18);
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
