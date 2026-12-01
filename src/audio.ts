import type { Settings } from "./save";
import type { Event } from "./simulation";
export class Audio {
  ctx?: AudioContext;
  master?: GainNode;
  music?: GainNode;
  effects?: GainNode;
  noise?: AudioBuffer;
  platformMute = false;
  adMute = false;
  background = false;
  next = 0;
  beat = 0;
  constructor(public settings: Settings) {}
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== "running" && this.ctx.state !== "closed")
        void this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.music = ctx.createGain();
      this.effects = ctx.createGain();
      this.music.connect(this.master);
      this.effects.connect(this.master);
      this.master.connect(ctx.destination);
      this.noise = ctx.createBuffer(
        1,
        Math.floor(ctx.sampleRate * 0.24),
        ctx.sampleRate,
      );
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
      this.apply();
      void ctx.resume().catch(() => {});
    } catch {
      /* audio is optional */
    }
  }
  apply() {
    if (!this.ctx || !this.master || !this.music || !this.effects) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(
      this.settings.mute || this.platformMute || this.adMute || this.background
        ? 0
        : 0.68,
      now,
      0.025,
    );
    this.music.gain.setTargetAtTime(this.settings.music / 100, now, 0.03);
    this.effects.gain.setTargetAtTime(this.settings.effects / 100, now, 0.03);
  }
  tone(
    hz: number,
    length: number,
    vol: number,
    kind: OscillatorType = "sine",
    when = 0,
    bus = this.effects,
    end = hz,
  ) {
    const c = this.ctx;
    if (!c || !bus) return;
    const t = c.currentTime + when,
      o = c.createOscillator(),
      gain = c.createGain();
    o.type = kind;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(gain);
    gain.connect(bus);
    o.start(t);
    o.stop(t + length + 0.02);
  }
  grit(vol: number, frequency: number) {
    const c = this.ctx;
    if (!c || !this.effects || !this.noise) return;
    const source = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      gain = c.createGain();
    source.buffer = this.noise;
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.effects);
    source.start();
  }
  event(e: Event) {
    switch (e.type) {
      case "step":
        this.grit((e.power ?? 1) * 0.017, 260);
        break;
      case "ice-step":
        this.grit(0.065, 3300);
        break;
      case "push":
        this.grit(0.24, 320);
        this.tone(113, 0.16, 0.075, "triangle", 0, this.effects, 71);
        break;
      case "trap-cue":
        this.tone(358, 0.11, 0.05, "triangle", 0, this.effects, 275);
        this.tone(488, 0.08, 0.035, "sine", 0.095);
        break;
      case "stomp":
        this.grit(0.29, 230);
        this.tone(88, 0.34, 0.15, "triangle", 0, this.effects, 33);
        break;
      case "impact":
        this.grit(0.37, Math.min(4500, 180 + (e.power ?? 1) * 65));
        this.tone(257, 0.23, 0.082, "triangle", 0, this.effects, 82);
        break;
      case "glass":
        this.grit(0.3, 5700);
        for (const [i, hz] of [1420, 2187, 3130].entries())
          this.tone(
            hz,
            0.19,
            0.041,
            "triangle",
            i * 0.024,
            this.effects,
            hz * 0.66,
          );
        break;
      case "warning":
        this.tone(173, 0.43, 0.088, "triangle", 0, this.effects, 96);
        this.tone(254, 0.27, 0.044, "sine", 0.09);
        break;
      case "collect":
        [659, 880, 1174].forEach((n, i) =>
          this.tone(n, 0.26, 0.1, "sine", i * 0.047),
        );
        break;
      case "wake":
        this.tone(75, 0.96, 0.21, "sawtooth", 0, this.effects, 37);
        this.grit(0.38, 620);
        break;
      case "echo":
        this.tone(640, 0.24, 0.055, "sine", 0, this.effects, 380);
        break;
      case "decoy":
        this.tone(417, 0.6, 0.12, "triangle", 0, this.effects, 123);
        break;
      case "portal":
        [261, 392, 523, 659].forEach((n, i) =>
          this.tone(n, 0.65, 0.09, "sine", i * 0.08),
        );
        break;
      case "win":
        [523, 659, 784, 1047].forEach((n, i) =>
          this.tone(n, 0.48, 0.1, "triangle", i * 0.09),
        );
        break;
      case "fail":
        this.tone(246, 0.68, 0.15, "triangle", 0, this.effects, 48);
        break;
      case "hide":
        this.tone(382, 0.16, 0.045, "sine", 0, this.effects, 216);
        break;
    }
  }
  click() {
    this.tone(490, 0.064, 0.047, "triangle", 0, this.effects, 360);
  }
  coins() {
    this.tone(1250, 0.13, 0.069, "triangle", 0.31);
    this.tone(1570, 0.17, 0.05, "sine", 0.41);
  }
  update(tension: number, world: number, portal: boolean, sleeping = false) {
    if (!this.ctx || this.ctx.currentTime < this.next) return;
    const danger = tension >= 2;
    const notes = [
      [196, 293.66, 246.94, 349.23, 196, 261.63, 293.66, 220],
      [147, 196, 185, 165, 147, 123, 185, 147],
      [98, 146, 123, 123, 98, 110, 82, 110],
      [98, 98, 146, 110, 98, 123, 98, 82],
    ][tension];
    const n = notes[this.beat++ % notes.length];
    this.next = this.ctx.currentTime + [0.87, 0.6, 0.43, 0.27][tension];
    this.tone(
      n,
      danger ? 0.22 : 1.35,
      danger ? 0.18 : 0.092,
      danger ? "triangle" : "sine",
      0,
      this.music,
    );
    if (this.beat % 4 === 1)
      this.tone(n * 0.5, 1.4, 0.11, "sine", 0, this.music);
    if (sleeping && tension === 0 && this.beat % 6 === 1) {
      this.grit(0.078, 120);
      this.tone(49, 0.8, 0.047, "triangle", 0, this.effects, 37);
      this.tone(78, 0.46, 0.023, "sine", 0.57, this.effects, 53);
    }
    if (portal) this.tone(219, 0.82, 0.018, "sine", 0, this.effects, 224);
    if (this.beat % 3 === 1) {
      if (world === 3) this.grit(0.12, 220);
      if (world === 6) this.grit(0.08, 840);
      if (world === 4)
        this.tone(612, 0.075, 0.031, "square", 0, this.effects, 380);
      if (world === 2)
        this.tone(2400, 0.13, 0.018, "triangle", 0, this.effects, 1260);
    }
  }
}
