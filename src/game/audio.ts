export class RacingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private screechNoise: AudioBufferSourceNode | null = null;
  private screechGain: GainNode | null = null;

  private nitroNoise: AudioBufferSourceNode | null = null;
  private nitroGain: GainNode | null = null;

  private rainNoise: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private engineVol = 0.72;
  private sfxVol = 0.85;
  private started = false;
  private sirenPhase = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.36, this.ctx.currentTime, 0.04);
    }
  }

  public setVolumes(engineVol: number, sfxVol: number): void {
    this.engineVol = Math.max(0, Math.min(1, engineVol));
    this.sfxVol = Math.max(0, Math.min(1, sfxVol));
    if (this.ctx && this.engineBus && this.sfxBus) {
      this.engineBus.gain.setTargetAtTime(this.engineVol, this.ctx.currentTime, 0.05);
      this.sfxBus.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.05);
    }
  }

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.36;
      this.masterGain.connect(this.ctx.destination);

      this.engineBus = this.ctx.createGain();
      this.engineBus.gain.value = this.engineVol;
      this.engineBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVol;
      this.sfxBus.connect(this.masterGain);

      const bufSize = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      // Engine synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;
      this.engineFilter.Q.value = 3.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 58;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 116;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.engineBus);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // Tire screech loop
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1480;
      screechFilter.Q.value = 4.6;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechNoise = this.ctx.createBufferSource();
      this.screechNoise.buffer = this.noiseBuffer;
      this.screechNoise.loop = true;
      this.screechNoise.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxBus);
      this.screechNoise.start();

      // Nitro jet loop
      const nitroFilter = this.ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 520;
      nitroFilter.Q.value = 1.2;
      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;
      this.nitroNoise = this.ctx.createBufferSource();
      this.nitroNoise.buffer = this.noiseBuffer;
      this.nitroNoise.loop = true;
      this.nitroNoise.connect(nitroFilter);
      nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.sfxBus);
      this.nitroNoise.start();

      // Rain ambience loop
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1100;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainNoise = this.ctx.createBufferSource();
      this.rainNoise.buffer = this.noiseBuffer;
      this.rainNoise.loop = true;
      this.rainNoise.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.sfxBus);
      this.rainNoise.start();

      // Police siren loop
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sine';
      this.sirenOsc.frequency.value = 680;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxBus);
      this.sirenOsc.start();

      this.started = true;
    } catch {
      // audio unavailable
    }
  }

  public updateTelemetry(
    active: boolean,
    rpmRatio: number,
    throttle: number,
    driftAmount: number,
    nitroActive: boolean,
    rainIntensity = 0,
    sirenIntensity = 0,
    dt = 0.016,
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
      this.rainGain?.gain.setTargetAtTime(rainIntensity * 0.035, now, 0.15);
      return;
    }

    const baseFreq = 52 + rpmRatio * 150 + (nitroActive ? 30 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(280 + rpmRatio * 1020 + throttle * 350, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.11 + throttle * 0.09 + rpmRatio * 0.06, now, 0.05);

    this.screechGain?.gain.setTargetAtTime(Math.min(0.15, Math.max(0, driftAmount) * 0.15), now, 0.04);
    this.nitroGain?.gain.setTargetAtTime(nitroActive ? 0.24 : 0, now, 0.05);
    this.rainGain?.gain.setTargetAtTime(rainIntensity * 0.06, now, 0.12);

    if (this.sirenOsc && this.sirenGain) {
      this.sirenPhase += dt * 4.2;
      const wail = 640 + (Math.sin(this.sirenPhase) * 0.5 + 0.5) * 320;
      this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.04);
      this.sirenGain.gain.setTargetAtTime(Math.min(0.085, sirenIntensity * 0.085), now, 0.08);
    }
  }

  public playCountdownBeep(isGo: boolean): void {
    this.playTone(isGo ? 880 : 440, isGo ? 1174 : 440, isGo ? 0.48 : 0.24, isGo ? 0.36 : 0.24, isGo ? 'triangle' : 'sine');
  }

  public playBoostPad(): void {
    this.playTone(240, 920, 0.28, 0.22, 'sawtooth');
  }

  public playRecover(): void {
    this.playTone(320, 620, 0.22, 0.18, 'sine');
  }

  public playPurchase(): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      this.playToneAt(f, f, 0.16, 0.18, 'triangle', now + i * 0.055);
    });
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.sfxBus || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const gainAmt = Math.min(0.42, 0.1 + intensity * 0.28);
    this.playToneAt(135, 38, 0.16, gainAmt, 'sine', now);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'lowpass';
    nf.frequency.value = 720;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(gainAmt * 0.5, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(nf);
    nf.connect(ng);
    ng.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.12);
  }

  public playLapChime(isFinal: boolean): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const notes = isFinal ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    const now = this.ctx.currentTime;
    notes.forEach((f, i) => this.playToneAt(f, f, 0.42, 0.24, 'triangle', now + i * 0.085));
  }

  private playTone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    this.playToneAt(f0, f1, dur, vol, type, this.ctx.currentTime);
  }

  private playToneAt(f0: number, f1: number, dur: number, vol: number, type: OscillatorType, t: number): void {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * 0.85);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public dispose(): void {
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.screechNoise?.stop();
      this.nitroNoise?.stop();
      this.rainNoise?.stop();
      this.sirenOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore close errors
    }
    this.ctx = null;
    this.started = false;
  }
}
