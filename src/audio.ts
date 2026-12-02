import type { Settings } from "./save";
import type { Event } from "./simulation";
import type { Point } from "./levels";

const arpeggios = [
  [146.83, 220, 174.61, 261.63, 196, 233.08, 174.61, 220],
  [146.83, 196, 164.81, 220, 146.83, 123.47, 174.61, 196],
  [110, 146.83, 130.81, 174.61, 110, 123.47, 98, 146.83],
  [98, 146.83, 110, 164.81, 98, 130.81, 123.47, 82.41],
];
const pulseRates = [0.64, 0.51, 0.35, 0.25];
export const masterGain = 0.8;

export class Audio {
  ctx?: AudioContext;
  master?: GainNode;
  music?: GainNode;
  effects?: GainNode;
  compressor?: DynamicsCompressorNode;
  private voices = 0;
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
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -15;
      this.compressor.knee.value = 16;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.17;
      this.music.connect(this.compressor);
      this.effects.connect(this.compressor);
      this.compressor.connect(this.master);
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
        : masterGain,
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
    if (!c || !bus || this.voices >= 28) return;
    this.voices++;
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
    o.onended = () => {
      this.voices--;
    };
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
  private duck(amount: number) {
    if (!this.ctx || !this.music) return;
    const now = this.ctx.currentTime,
      base = this.settings.music / 100;
    const gain = this.music.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(base * amount, now, 0.026);
    gain.setTargetAtTime(base, now + 0.22, 0.14);
  }

  event(e: Event, listener: Point = e.p) {
    const falloff =
      1 / (1 + Math.hypot(listener.x - e.p.x, listener.z - e.p.z) * 0.21);

    switch (e.type) {
      case "step":
        this.grit(
          Math.min(0.13, 0.026 + (e.power ?? 1) * 0.011),
          (e.power ?? 1) >= 7 ? 640 : 430,
        );
        break;
      case "ice-step":
        this.grit(0.065, 3300);
        break;
      case "push":
        this.grit(0.19 * falloff, 525);
        this.tone(113, 0.16, 0.075 * falloff, "triangle", 0, this.effects, 71);
        break;
      case "trap-cue": {
        this.duck(0.64);
        const metal = e.hazard === "gear" || e.hazard === "barrier";
        const fundamental = metal ? 526 : e.hazard === "vanish" ? 410 : 286;
        this.tone(
          fundamental,
          0.11,
          0.05 * falloff,
          "triangle",
          0,
          this.effects,
          fundamental * 0.8,
        );
        this.tone(fundamental * 1.35, 0.08, 0.035 * falloff, "sine", 0.095);
        break;
      }
      case "jump":
        this.tone(205, 0.11, 0.085, "sine", 0, this.effects, 331);
        break;
      case "land":
        this.grit(0.19, 520);
        this.tone(96, 0.11, 0.075, "triangle", 0, this.effects, 58);
        break;
      case "trap-active": {
        const metal = e.hazard === "gear" || e.hazard === "barrier";
        const heavy = e.hazard === "boulder" || e.hazard === "bridge";
        const pitch = metal
          ? 270
          : heavy
            ? 84
            : e.hazard === "vanish"
              ? 410
              : 135;
        this.grit(0.14 * falloff, metal ? 1800 : heavy ? 370 : 730);
        this.tone(
          pitch,
          heavy ? 0.24 : 0.16,
          0.078 * falloff,
          "triangle",
          0,
          this.effects,
          pitch * 0.54,
        );
        break;
      }
      case "torch":
        this.grit(0.086 * falloff, 1400);
        this.tone(297, 0.2, 0.052 * falloff, "sine", 0, this.effects, 405);
        break;
      case "catch":
        this.duck(0.33);
        this.grit(0.2, 280);
        this.tone(122, 0.3, 0.18, "triangle", 0, this.effects, 49);
        this.tone(175, 0.24, 0.093, "sine", 0.23, this.effects, 89);
        break;
      case "bonus":
      case "skin":
        [659, 880, 1174, 1568].forEach((n, i) =>
          this.tone(n, 0.32 - i * 0.027, 0.121, "sine", i * 0.045),
        );
        break;
      case "stomp":
        this.grit(0.37 * falloff, 230);
        this.tone(88, 0.37, 0.22 * falloff, "triangle", 0, this.effects, 36);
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
        this.duck(0.52);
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
        this.tone(178, 0.31, 0.1, "triangle", 0, this.effects, 72);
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
    const notes = arpeggios[tension];
    const beat = this.beat++;
    const n = notes[(beat + Math.floor(beat / 16) + world) % notes.length];
    const pulse = pulseRates[tension];
    this.next = this.ctx.currentTime + pulse;
    this.tone(
      n * (beat % 8 === 6 ? 2 : 1),
      danger ? 0.24 : 1.18,
      danger ? 0.2 : 0.154,
      danger ? "triangle" : "sine",
      0,
      this.music,
    );
    if (beat % 4 === 0) {
      this.tone(
        n / 2,
        danger ? 0.41 : 1.72,
        danger ? 0.19 : 0.142,
        "sine",
        0,
        this.music,
      );
      if (!danger)
        this.tone(n * 1.5, 1.19, 0.058, "sine", pulse * 0.39, this.music);
    } else if (danger && beat % 2 === 0)
      this.tone(n * 2, 0.14, 0.065, "triangle", pulse * 0.5, this.music);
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
