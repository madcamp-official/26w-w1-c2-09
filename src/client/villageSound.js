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

// drive가 클수록 작은 소리까지 키워 꽉 차게 들린다.
function finish(track, drive = 1.5) {
  const peak = track.reduce((top, value) => Math.max(top, Math.abs(value)), 0);
  return track.map((value) => Math.tanh(drive * value / peak) / Math.tanh(drive) * .9);
}

// 숨소리 "ㅎ", 모음 "ㅐ", 입술을 닫았다 터뜨리는 "ㅍ", 모음 "ㅣ"를 이어 "해피"로 들리게 한다.
function singHappy(track, start, step, first, second, random) {
  noise(track, start, .05, .2, random);
  sing(track, start + .03, step - .065, first, 'ae', .62);
  noise(track, start + step, .03, .5, random);
  sing(track, start + step + .022, step * .8, second, 'i', .6);
}

// "해피 해피 해피": Unity 해피캣 춤 한 바퀴(MochiModel.HappyDuration)와 길이가 같다.
export function composeHappy() {
  const seconds = 4.66;
  const track = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  const random = steadyRandom();
  const step = seconds / 24;
  const melody = [67, 72, 71, 67, 69, 72, 67, 64, 65, 69, 67, 65, 64, 67, 62, 62, 64, 67, 69, 71, 72, 76, 74, 72];
  const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [57, 60, 64], [55, 59, 62]];
  for (let beat = 0; beat < 12; beat++) {
    const at = beat * step * 2;
    const chord = chords[Math.floor(beat / 2)];
    singHappy(track, at, step, melody[beat * 2] - 3, melody[beat * 2 + 1] - 3, random);
    kick(track, at);
    pluck(track, at, chord[0] - 15, .24);
    for (const note of chord) pluck(track, at + step, note + 9, .06, .15);
    noise(track, at + step * 1.5, .03, .07, random);
  }
  return finish(track);
}

// 높낮이가 전혀 흔들리지 않는 톱니파를 모음 울림에 통과시키고 거칠게 깎아 로봇 목소리를 만든다.
function robot(track, start, seconds, note, vowel, volume) {
  const base = pitch(note);
  const voices = [1, 1.007].map((detune) => {
    const harmonics = [];
    for (let k = 1; k * base * detune < 7000; k++) {
      const loudness = VOWELS[vowel].reduce((sum, formant, j) =>
        sum + WEIGHTS[j] / (1 + ((k * base - formant) / WIDTHS[j]) ** 2), 0);
      harmonics.push((loudness + .12) / Math.sqrt(k));
    }
    return { rate: base * detune, harmonics, level: volume / Math.hypot(...harmonics) };
  });
  let held = 0;
  let tick = 0;
  add(track, start, seconds, (t, x) => {
    if (tick++ % 2 === 0) {
      let value = 0;
      for (const { rate, harmonics, level } of voices) {
        for (let k = 0; k < harmonics.length; k++) value += harmonics[k] * Math.sin(TAU * (k + 1) * rate * t) * level;
      }
      value *= .72 + .28 * Math.sign(Math.sin(TAU * 70 * t));
      held = Math.round(value * 14) / 14;
    }
    return held * envelope(x, .04, .08);
  });
}

// "오 이 이 아 이 오"를 1초에 열 번씩 기계음으로 뱉는다. 고양이가 빠르게 도는 동안 반복한다.
export function composeSpin() {
  const step = .1;
  const track = new Float32Array(Math.round(step * 32 * SAMPLE_RATE));
  const random = steadyRandom();
  const words = 'o i i a i o i i  a i o i i a i o  o i i a i o i i  i a i a o i o i'.split(/\s+/);
  const notes = [50, 57, 57, 53, 57, 50, 57, 58, 53, 57, 50, 57, 57, 53, 58, 50,
    48, 55, 55, 52, 55, 48, 55, 57, 60, 53, 60, 53, 50, 57, 50, 62];
  words.forEach((vowel, i) => robot(track, i * step, step * .86, notes[i], vowel, .75));
  for (let beat = 0; beat < 8; beat++) {
    const at = beat * step * 4;
    kick(track, at);
    kick(track, at + step * 2);
    noise(track, at + step * 2, .07, .2, random);
    for (let hat = 1; hat < 4; hat += 2) noise(track, at + step * hat, .025, .12, random);
    robot(track, at + step * 2, step * 1.5, [26, 26, 26, 26, 24, 24, 29, 31][beat] + 12, 'o', .28);
  }
  return finish(track, 3.2);
}

const COMPOSERS = { happy: composeHappy, spin: composeSpin };
const VOLUME = .45;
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
