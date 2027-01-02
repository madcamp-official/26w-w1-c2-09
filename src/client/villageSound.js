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

// 버즈 섞인 카주 소리. from이 있으면 그 음에서 미끄러져 오고, wah면 '와와' 하고 울린다.
function kazoo(track, start, seconds, note, { from, wah = false, volume = .3 } = {}) {
  const target = pitch(note);
  const origin = from ? pitch(from) : target;
  let phase = 0;
  add(track, start, seconds, (t, x) => {
    const glide = Math.min(1, t / .07);
    const frequency = (origin + (target - origin) * glide) * (1 + .012 * Math.sin(TAU * 5.5 * t));
    phase += frequency / SAMPLE_RATE;
    const open = wah ? .5 + .5 * Math.sin(TAU * 4.2 * t - Math.PI / 2) : 1;
    let value = 0;
    for (let k = 1; k <= 9; k++) value += Math.sin(TAU * k * phase) / k * (k <= 2 ? 1 : open * (k % 2 ? .9 : .55));
    return value * volume * envelope(x, .03, .18);
  });
}

// 튜바처럼 둥글고 낮은 음
const tuba = (track, start, note, seconds, volume = .42) => add(track, start, seconds, (t, x) => {
  const p = TAU * pitch(note) * t;
  return volume * (Math.sin(p) + .45 * Math.sin(2 * p) + .2 * Math.sin(3 * p)) * Math.exp(-t * 3.2) * envelope(x, .02, .2);
});

const woodblock = (track, start, high) => add(track, start, .06, (t, x) =>
  .22 * Math.sin(TAU * (high ? 1900 : 1450) * t) * Math.exp(-t * 80) * (1 - x));

// 사이트 테마 "바보 고양이 산책". 원곡이다. 112BPM 8마디를 반복하고, 끝은 '와와와' 하고 김빠지게 내려간다.
export function composeTheme() {
  const eighth = 60 / 112 / 2;
  const track = new Float32Array(Math.round(eighth * 64 * SAMPLE_RATE));
  const random = steadyRandom();
  // [시작(8분음표), 길이, 음, 꾸밈]
  const melody = [
    [0, 1, 67], [1, 1, 64], [2, 2, 67], [4, 1, 69], [5, 1, 67], [6, 2, 64],
    [8, 1, 62], [9, 1, 62], [10, 1, 64], [11, 1, 65], [12, 2, 67], [14, 2, 62, { from: 67 }],
    [16, 1, 67], [17, 1, 64], [18, 2, 67], [20, 1, 72], [21, 1, 71], [22, 2, 69],
    [24, 1, 69], [25, 1, 67], [26, 1, 65], [27, 1, 64], [28, 2, 62], [30, 2, 67, { from: 55 }],
    [32, 1, 72], [33, 1, 72], [34, 1, 71], [35, 1, 69], [36, 2, 67], [38, 1, 64], [39, 1, 65],
    [40, 2, 69], [42, 1, 65], [43, 1, 69], [44, 2, 72], [46, 2, 70, { from: 72 }],
    [48, 1, 71], [49, 1, 67], [50, 1, 65], [51, 1, 62], [52, 1, 59], [53, 1, 62], [54, 2, 55, { from: 59 }],
    [56, 2, 64, { wah: true }], [58, 2, 63, { wah: true }], [60, 4, 60, { wah: true, from: 62 }],
  ];
  melody.forEach(([at, length, note, style]) => kazoo(track, at * eighth, length * eighth * .92, note, style));
  // 마디마다 [앞 반 베이스, 뒤 반 베이스, 화음]
  const bars = [
    [36, 43, [60, 64, 67]], [43, 38, [59, 62, 67]], [36, 43, [60, 64, 67]], [41, 43, [57, 60, 65]],
    [36, 43, [60, 64, 67]], [41, 36, [57, 60, 65]], [43, 38, [59, 62, 67]], [36, 31, [60, 64, 67]],
  ];
  bars.forEach(([low, high, chord], bar) => {
    const at = bar * 8 * eighth;
    for (let beat = 0; beat < 4; beat++) {
      const when = at + beat * 2 * eighth;
      if (beat % 2 === 0) {
        tuba(track, when, beat === 0 ? low : high, eighth * 1.7);
        kick(track, when);
      } else {
        for (const note of chord) pluck(track, when, note, .07, .12);
        noise(track, when, .03, .06, random);
      }
      woodblock(track, when + eighth, beat % 2 === 1);
    }
  });
  return finish(track);
}

const COMPOSERS = { happy: composeHappy, spin: composeSpin, theme: composeTheme };
const VOLUME = .45;
const MUSIC_VOLUME = .16;
// 고양이 춤이나 회전 소리가 나는 동안에는 배경 음악을 줄인다.
const MUSIC_DUCKED = .06;
let music;
// 마을에서 소리를 끄면 배경 음악도 잠시 조용히 한다.
let musicMuted = false;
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
  music?.gain.gain.setTargetAtTime(musicLevel(kind), context.currentTime, .15);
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

// 사이트 배경 음악. 메인 화면부터 사이트를 나갈 때까지 반복하고, on이 false면 천천히 줄이며 멈춘다.
// 브라우저는 사용자가 누르기 전에는 소리를 막아 두므로, 먼저 틀어 두고 처음 누를 때 wakeVillageSound로 깨운다.
export function playMusic(on) {
  if (on) wakeVillageSound();
  if (!context || Boolean(music) === on) return;
  if (!on) {
    const { source, gain } = music;
    gain.gain.setTargetAtTime(0, context.currentTime, .25);
    source.stop(context.currentTime + 1.2);
    music = null;
    return;
  }
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = bufferFor('theme');
  source.loop = true;
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(musicLevel(playing), context.currentTime, .4);
  source.connect(gain).connect(context.destination);
  source.start();
  music = { source, gain };
}

const musicLevel = (effect) => (musicMuted ? 0 : effect ? MUSIC_DUCKED : MUSIC_VOLUME);

export function muteMusic(muted) {
  musicMuted = muted;
  if (context && music) music.gain.gain.setTargetAtTime(musicLevel(playing), context.currentTime, .2);
}
