// 마을 고양이의 춤과 회전에 붙는 소리. 음원 파일 없이 직접 지은 가락을 그 자리에서 합성한다.
export const SAMPLE_RATE = 24_000;
const TAU = Math.PI * 2;
const pitch = (note) => 440 * 2 ** ((note - 69) / 12);

// 모음마다 울림이 큰 주파수. 작은 고양이 목소리로 들리도록 사람보다 높게 잡았다.
const VOWELS = { a: [1050, 1750, 3300], ae: [980, 2250, 3400], i: [400, 2950, 3900], o: [560, 1000, 3000] };
const WIDTHS = [150, 230, 380];
const WEIGHTS = [1, .75, .3];

// 반복 재생할 때 끝과 처음이 이어지도록 넘친 소리는 앞으로 돌려 더한다.
function add(track, start, seconds, sample) {
  const first = Math.round(start * SAMPLE_RATE);
  const count = Math.round(seconds * SAMPLE_RATE);
  for (let i = 0; i < count; i++) track[(first + i) % track.length] += sample(i / SAMPLE_RATE, i / count);
}

const envelope = (x, attack, release) => Math.min(1, x / attack, (1 - x) / release);

function sing(track, start, seconds, note, vowel, volume = .5) {
  const base = pitch(note);
  const harmonics = [];
  for (let k = 1; k * base < 6000; k++) {
    const loudness = VOWELS[vowel].reduce((sum, formant, j) =>
      sum + WEIGHTS[j] / (1 + ((k * base - formant) / WIDTHS[j]) ** 2), 0);
    harmonics.push((loudness + .05) / Math.sqrt(k));
  }
  const level = volume / Math.hypot(...harmonics);
  let phase = 0;
  add(track, start, seconds, (t, x) => {
    phase += base * (1 + .05 * Math.exp(-t * 45) + .008 * Math.sin(TAU * 6.5 * t)) / SAMPLE_RATE;
    let value = 0;
    for (let k = 0; k < harmonics.length; k++) value += harmonics[k] * Math.sin(TAU * (k + 1) * phase);
    return value * level * envelope(x, .09, .22);
  });
}

function noise(track, start, seconds, volume, random) {
  let last = 0;
  add(track, start, seconds, (_, x) => {
    const white = random() * 2 - 1;
    const bright = white - last;
    last = white;
    return bright * volume * (1 - x) ** 2;
  });
}

const kick = (track, start) => add(track, start, .16, (t, x) => .55 * Math.sin(TAU * (48 * t + 5 * (1 - Math.exp(-t * 32)))) * (1 - x));
const pluck = (track, start, note, volume, seconds = .22) => add(track, start, seconds, (t, x) => {
  const p = TAU * pitch(note) * t;
  return volume * (Math.sin(p) + .35 * Math.sin(2 * p) + .15 * Math.sin(3 * p)) * Math.exp(-t * 11) * envelope(x, .02, .1);
});

function steadyRandom() {
  let seed = 7;
  return () => { seed = (seed * 48_271) % 2_147_483_647; return seed / 2_147_483_647; };
}

function finish(track) {
  const peak = track.reduce((top, value) => Math.max(top, Math.abs(value)), 0);
  return track.map((value) => Math.tanh(1.5 * value / peak) / Math.tanh(1.5) * .9);
}

// "해피 해피 해피": Unity 해피캣 춤 한 바퀴(MochiModel.HappyDuration)와 길이가 같다.
export function composeHappy() {
  const seconds = 4.66;
  const track = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  const random = steadyRandom();
  const step = seconds / 24;
  const melody = [67, 72, 71, 67, 69, 72, 67, 64, 65, 69, 67, 65, 64, 67, 62, 62, 64, 67, 69, 71, 72, 76, 74, 72];
  const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [57, 60, 64], [55, 59, 62]];
  melody.forEach((note, i) => {
    const at = i * step;
    if (i % 2 === 0) {
      noise(track, at, .035, .10, random);
      sing(track, at + .022, step * .74, note, 'ae', .52);
    } else {
      noise(track, at, .016, .22, random);
      sing(track, at + .012, step * .86, note, 'i', .5);
    }
  });
  for (let beat = 0; beat < 12; beat++) {
    const at = beat * step * 2;
    const chord = chords[Math.floor(beat / 2)];
    kick(track, at);
    pluck(track, at, chord[0] - 12, .30);
    for (const note of chord) pluck(track, at + step, note + 12, .09, .15);
    noise(track, at + step, .045, beat % 2 ? .13 : .07, random);
  }
  return finish(track);
}

// "오 이 이 아 이 오": 고양이가 빠르게 도는 동안 반복한다.
export function composeSpin() {
  const step = 60 / 140 / 2;
  const track = new Float32Array(Math.round(step * 16 * SAMPLE_RATE));
  const random = steadyRandom();
  const words = [['o', 62], ['i', 69], ['i', 69], ['a', 65], ['i', 70], ['o', 62], null, ['o', 62],
    ['i', 69], ['i', 69], ['a', 67], ['i', 65], ['o', 60], ['i', 67], ['i', 69], ['a', 64]];
  words.forEach((word, i) => { if (word) sing(track, i * step, step * .92, word[1], word[0], .6); });
  for (let beat = 0; beat < 8; beat++) {
    const at = beat * step * 2;
    kick(track, at);
    pluck(track, at + step, [38, 38, 34, 34, 41, 41, 36, 36][beat], .42, .18);
    noise(track, at + step, .04, .12, random);
  }
  return finish(track);
}

const COMPOSERS = { happy: composeHappy, spin: composeSpin };
const VOLUME = .32;
const buffers = {};
let context;
let playing;

// 브라우저는 사용자가 누른 순간에만 소리를 허락하므로 누를 때마다 다시 깨운다.
export function wakeVillageSound() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  context ??= new Context();
  if (context.state !== 'running') context.resume().catch(() => {});
}

function bufferFor(kind) {
  if (!buffers[kind]) {
    const samples = COMPOSERS[kind]();
    buffers[kind] = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffers[kind].getChannelData(0).set(samples);
  }
  return buffers[kind];
}

// kind가 null이면 멈춘다.
export function playVillageSound(kind) {
  if (!context || playing?.kind === kind || (!playing && !kind)) return;
  if (playing) {
    const { source, gain } = playing;
    gain.gain.setTargetAtTime(0, context.currentTime, .05);
    source.stop(context.currentTime + .3);
    playing = null;
  }
  if (!kind) return;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = bufferFor(kind);
  source.loop = true;
  gain.gain.value = VOLUME;
  source.connect(gain).connect(context.destination);
  source.start();
  playing = { kind, source, gain };
}
