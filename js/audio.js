// Upbeat Tropical Pool Party Web Audio Engine: Rubber-Duck Launch Squeaks, Inflatable Boings, Water Splashdowns, Steel-Drum Groove & Podium Fanfare!

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// Sunny Calypso / Steel-Drum Party Chords (C -> F -> G7 -> C)
const CALYPSO_RIFF = [72, 76, 79, 76, 74, 77, 81, 77, 74, 79, 83, 79, 72, 76, 79, 84];
const BASS_LINE = [48, 48, 53, 53, 55, 55, 48, 55];

export class PartyAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.noiseBuf = null;
    this.muted = false;

    this.musicActive = false;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.90;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 4.0;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.44;
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      this.musicBus.connect(comp);
      this.sfxBus.connect(comp);
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 1.4);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.90, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  startMusic() {
    this.ensureContext();
    this.musicActive = true;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  stopMusic() {
    this.musicActive = false;
  }

  _playSteelDrum(time, freq, dur, vol, bus = null) {
    const ctx = this.ctx;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 2.0, time);
    const g2 = ctx.createGain();
    g2.gain.value = 0.28;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(bus || this.sfxBus);
    o1.start(time);
    o2.start(time);
    o1.stop(time + dur + 0.03);
    o2.stop(time + dur + 0.03);
  }

  updateMusic(dt, inFever = false) {
    if (!this.musicActive || !this.ctx || this.muted) return;
    const stepDur = inFever ? 0.165 : 0.195;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer += stepDur;

    const t = this.ctx.currentTime + 0.02;
    const s = this.musicStep++;

    // Bouncy tropical steel-drum syncopation
    if (s % 2 === 0 || s % 8 === 3 || s % 8 === 7) {
      const m = CALYPSO_RIFF[s % CALYPSO_RIFF.length] + (inFever ? 2 : 0);
      this._playSteelDrum(t, midiToFreq(m), 0.26, 0.11, this.musicBus);
    }

    // Warm marimba bass bounce
    if (s % 2 === 0) {
      const bm = BASS_LINE[Math.floor(s / 2) % BASS_LINE.length];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(midiToFreq(bm), t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.20, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.22);
    }

    // Crisp tropical shaker on offbeats
    if (s % 2 === 1 && this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicBus);
      src.start(t);
      src.stop(t + 0.055);
    }
  }

  // ---- SIGNATURE POOL PARTY FOLEY ----

  // Playful Elastic Rubber-Duck Slingshot Launch!
  playLaunch(power01 = 0.7) {
    this.ensureContext();
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const base = 240 + power01 * 180;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 2.15, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.18);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.20);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  // Juicy Inflatable Vinyl Bumper BOING-THUMP!
  playBounce(intensity = 0.8, isBeachBall = false) {
    this.ensureContext();
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const f0 = isBeachBall ? 195 : 155;
    osc.frequency.setValueAtTime(f0 + intensity * 65, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.35, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.65, t + 0.20);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(Math.min(0.42, 0.16 + intensity * 0.26), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  // Hilarious Knockout Splashdown: Comic Slide-Whistle Drop + Big Pool SPLASH!
  playSplashdown(isPlayer = false) {
    this.ensureContext();
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // 1. Comic falling whistle
    const wh = ctx.createOscillator();
    const wg = ctx.createGain();
    wh.type = 'sine';
    wh.frequency.setValueAtTime(isPlayer ? 620 : 880, t);
    wh.frequency.exponentialRampToValueAtTime(210, t + 0.24);
    wg.gain.setValueAtTime(0.001, t);
    wg.gain.linearRampToValueAtTime(0.16, t + 0.02);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    wh.connect(wg);
    wg.connect(this.sfxBus);
    wh.start(t);
    wh.stop(t + 0.27);

    // 2. Juicy water plunge splash noise
    if (this.noiseBuf) {
      const st = t + 0.10;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920, st);
      bp.frequency.exponentialRampToValueAtTime(2400, st + 0.14);
      bp.frequency.exponentialRampToValueAtTime(620, st + 0.42);
      bp.Q.value = 1.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, st);
      ng.gain.linearRampToValueAtTime(0.36, st + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, st + 0.45);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxBus);
      src.start(st);
      src.stop(st + 0.48);
    }

    // 3. Celebratory KO ding if you knocked a rival out!
    if (!isPlayer) {
      this._playSteelDrum(t + 0.08, midiToFreq(84), 0.35, 0.22, this.sfxBus);
      this._playSteelDrum(t + 0.15, midiToFreq(88), 0.42, 0.20, this.sfxBus);
    }
  }

  // Crown Grab / Steal Sparkle Arpeggio!
  playCrownGrab() {
    this.ensureContext();
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((m, i) => {
      this._playSteelDrum(t + i * 0.04, midiToFreq(m), 0.38, 0.18, this.sfxBus);
    });
  }

  // Crown Popped Off Head!
  playCrownPop() {
    this.ensureContext();
    const t = this.ctx.currentTime;
    [84, 79, 76].forEach((m, i) => {
      this._playSteelDrum(t + i * 0.045, midiToFreq(m), 0.24, 0.16, this.sfxBus);
    });
  }

  // Giant Pool Wave Whoosh!
  playWaveEvent() {
    this.ensureContext();
    if (!this.noiseBuf) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(1900, t + 0.45);
    lp.frequency.exponentialRampToValueAtTime(380, t + 1.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.32);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    src.start(t);
    src.stop(t + 1.20);
  }

  // Star Coin Pickup
  playStarPickup() {
    this.ensureContext();
    const t = this.ctx.currentTime;
    this._playSteelDrum(t, midiToFreq(86), 0.22, 0.16, this.sfxBus);
    this._playSteelDrum(t + 0.05, midiToFreq(91), 0.28, 0.14, this.sfxBus);
  }

  // Final 10s Shrink Pop & Countdown Beep
  playCountdownTick(sec) {
    this.ensureContext();
    const t = this.ctx.currentTime;
    const m = sec <= 3 ? 84 : 79;
    this._playSteelDrum(t, midiToFreq(m), 0.26, sec <= 3 ? 0.24 : 0.15, this.sfxBus);
  }

  // Victory Podium Party Fanfare!
  playVictoryFanfare(won = true) {
    this.ensureContext();
    const t = this.ctx.currentTime;
    const notes = won
      ? [
          { t: 0.00, n: 72, d: 0.22 },
          { t: 0.15, n: 76, d: 0.22 },
          { t: 0.30, n: 79, d: 0.22 },
          { t: 0.46, n: 84, d: 0.65 },
          { t: 0.46, n: 76, d: 0.65 },
          { t: 0.46, n: 79, d: 0.65 },
        ]
      : [
          { t: 0.00, n: 76, d: 0.24 },
          { t: 0.20, n: 74, d: 0.24 },
          { t: 0.42, n: 72, d: 0.55 },
        ];
    notes.forEach((step) => {
      this._playSteelDrum(t + step.t, midiToFreq(step.n), step.d, 0.22, this.sfxBus);
    });
  }
}
