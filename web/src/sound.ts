/** Short synthesized sounds, so there are no audio files to load. */
let context: AudioContext | undefined;
let on = false;

export function setSound(enabled: boolean) {
  on = enabled;
}

function tone(freq: number, start: number, length: number, volume: number, type: OscillatorType = "square") {
  const c = context!;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, c.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + length);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + length);
}

function chuff(start: number, volume: number) {
  const c = context!;
  const size = Math.floor(c.sampleRate * 0.13);
  const buffer = c.createBuffer(1, size, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / size) ** 2;
  const source = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 700;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(c.destination);
  source.start(c.currentTime + start);
}

function whistle() {
  for (const [start, length] of [[0, 0.22], [0.3, 0.7]] as const)
    for (const freq of [466, 587, 698]) tone(freq, start, length, 0.035, "triangle");
}

export const sounds = {
  whistle,
  wrong: () => tone(130, 0, 0.18, 0.05),
  chug: (points: number) => {
    const count = 4 + Math.round(points / 9);
    for (let i = 0; i < count; i++) chuff(0.25 + i * 0.16, i % 4 === 0 ? 0.4 : 0.22);
  },
  bell: () => {
    for (let i = 0; i < 4; i++)
      for (const [freq, volume] of [[880, 0.1], [1320, 0.05], [2210, 0.025]] as const) tone(freq, 0.3 + i * 0.42, 0.9, volume, "sine");
  },
};

export function play(sound: keyof typeof sounds, points = 0) {
  if (!on) return;
  try {
    context ??= new AudioContext();
    void context.resume();
    sounds[sound](points);
  } catch {
    // Sound is optional
  }
}
