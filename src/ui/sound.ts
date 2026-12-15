// Tiny Web Audio sounds, no files needed.
let ctx: AudioContext | null = null;

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.15): void {
  ctx ??= new AudioContext();
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const pop = () => { tone(660, 0, 0.08, 'triangle'); tone(990, 0.05, 0.1, 'triangle'); };
export const beep = () => { tone(880, 0, 0.18, 'square', 0.08); tone(880, 0.25, 0.18, 'square', 0.08); tone(1320, 0.5, 0.3, 'square', 0.08); };
export const fanfare = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.25, 'triangle'));
