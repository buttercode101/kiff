/** Tiny WebAudio blips. No audio files, no network, no judgement. */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "sine", gain = 0.06) {
  const c = getCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + start);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + duration);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + duration + 0.02);
}

/** Three quick descending blips: "om nom nom". */
export function playOmNom(enabled: boolean) {
  if (!enabled) return;
  tone(330, 0, 0.09, "triangle", 0.07);
  tone(262, 0.1, 0.09, "triangle", 0.06);
  tone(196, 0.2, 0.12, "triangle", 0.05);
}

export function playSplash(enabled: boolean) {
  if (!enabled) return;
  tone(520, 0, 0.08, "sine", 0.05);
  tone(660, 0.06, 0.1, "sine", 0.04);
  tone(880, 0.13, 0.14, "sine", 0.03);
}

export function playGoal(enabled: boolean) {
  if (!enabled) return;
  [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.2, "triangle", 0.06));
}

export function playPop(enabled: boolean) {
  if (!enabled) return;
  tone(700, 0, 0.06, "square", 0.025);
  tone(1000, 0.05, 0.08, "square", 0.02);
}
