let audio,
  master,
  rpm,
  noise,
  enabled = false,
  filter,
  lastHit = 0;
export function sound(on) {
  enabled = on;
  if (!audio && on) {
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);
    rpm = audio.createOscillator();
    rpm.type = "sawtooth";
    filter = audio.createBiquadFilter();
    filter.frequency.value = 310;
    rpm.connect(filter).connect(master);
    let b = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    let a = b.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    noise = audio.createBufferSource();
    noise.buffer = b;
    noise.loop = true;
    let g = audio.createGain();
    g.gain.value = 0.13;
    noise.connect(g).connect(master);
    noise.start();
    rpm.start();
  }
  if (audio) {
    if (on) audio.resume();
    else audio.suspend();
  }
}
export function engine(c, race) {
  if (!audio || !enabled) return;
  let t = audio.currentTime;
  master.gain.setTargetAtTime(race && !c.foot ? 0.082 : 0, t, 0.1);
  if (!race) return;
  let f = 35 + Math.abs(c.v) * 2.75 + Math.sin(c.km * 0.18) * 3;
  rpm.frequency.setTargetAtTime(f, t, 0.14);
  filter.frequency.setTargetAtTime(f * 4, t, 0.2);
  if (c.hits !== lastHit) {
    lastHit = c.hits;
    if (c.slow) {
      let g = audio.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      noise.connect(g).connect(audio.destination);
      setTimeout(() => noise.disconnect(g), 500);
    }
  }
}
// Short interface sounds use one filtered impulse, separate from engine speed.
export function beep(type) {
  if (!audio || !enabled) return;
  const at = audio.currentTime,
    o = audio.createOscillator(),
    gain = audio.createGain();
  const jump = type === "jump",
    done = type === "done";
  o.type = "sine";
  o.frequency.setValueAtTime(jump ? 155 : done ? 476 : 612, at);
  o.frequency.exponentialRampToValueAtTime(
    jump ? 292 : done ? 1120 : 890,
    at + 0.13,
  );
  gain.gain.setValueAtTime(0.06, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
  o.connect(gain).connect(audio.destination);
  o.start(at);
  o.stop(at + 0.33);
}
