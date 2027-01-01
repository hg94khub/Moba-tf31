// Zero-dependency procedural Web Audio API sound synthesizer

export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private master: GainNode | null = null;
  private deathAudio: HTMLAudioElement | null = null;

  private ensureDeathAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.deathAudio) {
      const el = new Audio('/assets/aistudio/ENRIQUE__-_Sound_Effect__HD__c089797f.mp4');
      el.preload = 'auto';
      el.volume = 0.85;
      el.muted = this.muted;
      this.deathAudio = el;
    }
    return this.deathAudio;
  }

  public unlock(): void {
    this.ensureDeathAudio();
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.3;
    this.master.connect(this.ctx.destination);
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.3, this.ctx.currentTime, 0.02);
    }
    if (this.deathAudio) {
      this.deathAudio.muted = m;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.25,
    delay = 0
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + duration);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private noise(duration: number, cutoff = 1200, volume = 0.22): void {
    if (!this.ctx || !this.master || this.muted) return;
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * duration));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  public shootGun(): void {
    this.tone(580, 150, 0.09, 'sawtooth', 0.16);
    this.noise(0.06, 2200, 0.12);
  }

  public shootMage(): void {
    this.tone(720, 290, 0.14, 'triangle', 0.18);
    this.tone(1080, 520, 0.1, 'sine', 0.09);
  }

  public swingHammer(): void {
    this.tone(180, 58, 0.2, 'sawtooth', 0.24);
    this.noise(0.14, 700, 0.2);
  }

  public hitMarker(isKill = false): void {
    if (isKill) {
      this.tone(660, 990, 0.09, 'triangle', 0.24);
      this.tone(990, 1320, 0.15, 'triangle', 0.22, 0.07);
    } else {
      this.tone(1100, 680, 0.045, 'square', 0.08);
    }
  }

  public explosion(): void {
    this.noise(0.45, 550, 0.34);
    this.tone(120, 32, 0.42, 'sawtooth', 0.28);
  }

  public laser(): void {
    this.tone(1400, 220, 0.38, 'sawtooth', 0.22);
    this.tone(2400, 620, 0.25, 'sine', 0.14);
    this.noise(0.22, 3200, 0.16);
  }

  public iceWall(): void {
    this.tone(950, 1650, 0.22, 'sine', 0.18);
    this.tone(1320, 2100, 0.28, 'triangle', 0.12, 0.05);
  }

  public lightning(): void {
    this.noise(0.32, 3800, 0.24);
    this.tone(420, 90, 0.28, 'sawtooth', 0.2);
  }

  public dash(): void {
    this.noise(0.18, 1600, 0.16);
    this.tone(260, 620, 0.16, 'triangle', 0.14);
  }

  public shield(): void {
    this.tone(330, 660, 0.24, 'sine', 0.2);
    this.tone(495, 740, 0.3, 'triangle', 0.14, 0.04);
  }

  public stunSlam(): void {
    this.noise(0.38, 420, 0.36);
    this.tone(130, 38, 0.38, 'sawtooth', 0.32);
  }

  public towerShot(): void {
    this.tone(420, 110, 0.14, 'square', 0.09);
  }

  public gold(): void {
    this.tone(987, 1318, 0.08, 'sine', 0.14);
    this.tone(1318, 1568, 0.12, 'sine', 0.14, 0.06);
  }

  public levelUp(): void {
    this.tone(523, 523, 0.12, 'triangle', 0.2, 0);
    this.tone(659, 659, 0.12, 'triangle', 0.2, 0.1);
    this.tone(784, 784, 0.14, 'triangle', 0.22, 0.2);
    this.tone(1046, 1046, 0.32, 'triangle', 0.25, 0.32);
  }

  public towerDestroyed(): void {
    this.noise(0.65, 480, 0.42);
    this.tone(150, 42, 0.6, 'sawtooth', 0.34);
    this.tone(220, 110, 0.45, 'square', 0.16, 0.15);
  }

  public recallTick(): void {
    this.tone(440, 880, 0.18, 'sine', 0.12);
  }

  public buyItem(): void {
    this.tone(660, 880, 0.08, 'triangle', 0.18);
    this.tone(880, 1174, 0.14, 'triangle', 0.16, 0.06);
  }

  public hurt(): void {
    this.tone(160, 75, 0.11, 'sawtooth', 0.16);
  }

  public victory(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => this.tone(n, n, 0.36, 'triangle', 0.24, idx * 0.14));
  }

  public defeat(): void {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, idx) => this.tone(n, n, 0.4, 'sawtooth', 0.18, idx * 0.16));
  }

  public shootDart(): void {
    this.tone(1320, 480, 0.08, 'triangle', 0.14);
    this.noise(0.045, 3600, 0.1);
  }

  public healChime(): void {
    this.tone(587, 880, 0.12, 'sine', 0.14);
    this.tone(880, 1174, 0.18, 'sine', 0.12, 0.06);
  }

  public droneDeploy(): void {
    this.tone(420, 960, 0.18, 'triangle', 0.16);
    this.tone(840, 1280, 0.2, 'sine', 0.12, 0.1);
  }

  public cloak(): void {
    this.noise(0.32, 1100, 0.14);
    this.tone(520, 160, 0.34, 'sine', 0.18);
    this.tone(780, 240, 0.28, 'triangle', 0.1, 0.06);
  }

  public revive(): void {
    const notes = [440, 554, 659, 880, 1108];
    notes.forEach((n, idx) => this.tone(n, n * 1.03, 0.24, 'triangle', 0.18, idx * 0.06));
  }

  public slashSword(): void {
    this.noise(0.11, 2900, 0.18);
    this.tone(760, 240, 0.12, 'sawtooth', 0.15);
    this.tone(1180, 520, 0.09, 'sine', 0.08);
  }

  public parryWard(): void {
    this.tone(880, 1320, 0.18, 'triangle', 0.2);
    this.tone(1320, 1760, 0.26, 'sine', 0.16, 0.04);
  }

  public spinSlash(): void {
    this.noise(0.28, 2600, 0.24);
    this.tone(520, 1120, 0.14, 'sawtooth', 0.16);
    this.tone(1040, 320, 0.2, 'triangle', 0.18, 0.08);
  }

  public riftDash(): void {
    this.noise(0.32, 3400, 0.28);
    this.tone(1480, 180, 0.34, 'sawtooth', 0.22);
    this.tone(620, 1280, 0.16, 'sine', 0.16);
  }

  public uiSelect(): void {
    this.tone(540, 760, 0.055, 'triangle', 0.075);
  }

  public playerDeath(): void {
    if (this.muted) return;
    const el = this.ensureDeathAudio();
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play().catch(() => {
        // Ignore browser autoplay restrictions silently
      });
    } catch {
      // Ignore playback errors
    }
  }
}
