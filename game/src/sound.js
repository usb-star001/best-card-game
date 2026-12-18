// GLASSHOUSE sound — every tone is generated in code with WebAudio. No audio files, no network.
let ctx = null;
let muted = false;
export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }
function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur);
  } catch { /* sound is optional */ }
}
export const sfx = {
  play: () => tone(520, 0.12, 'triangle', 0.07),
  crack: () => { tone(180, 0.08, 'square', 0.05); tone(90, 0.14, 'sawtooth', 0.04, 0.03); },
  shatter: () => { tone(1400, 0.1, 'square', 0.05); tone(900, 0.16, 'square', 0.05, 0.05); tone(500, 0.25, 'triangle', 0.06, 0.1); },
  mend: () => tone(740, 0.15, 'sine', 0.06),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.08, i * 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, i * 0.13)),
};
