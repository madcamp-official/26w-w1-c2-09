import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SAMPLE_RATE, composeHappy, composeSpin, composeTheme } from '../src/client/villageSound.js';

const stats = (track) => {
  let peak = 0;
  let energy = 0;
  for (const value of track) {
    assert.ok(Number.isFinite(value));
    peak = Math.max(peak, Math.abs(value));
    energy += value * value;
  }
  return { peak, rms: Math.sqrt(energy / track.length) };
};

test('마을 테마는 112BPM 8마디이고, 깨지지 않게 크기가 맞춰져 있다', () => {
  const track = composeTheme();
  const seconds = track.length / SAMPLE_RATE;
  assert.ok(Math.abs(seconds - 8 * 4 * 60 / 112) < 0.01, `${seconds.toFixed(2)}초`);
  const { peak, rms } = stats(track);
  assert.ok(peak <= 0.9 + 1e-6, `최고 ${peak}`);
  assert.ok(rms > 0.08, `너무 조용함 ${rms}`);
});

test('마디마다 소리가 비지 않는다', () => {
  const track = composeTheme();
  const bar = Math.floor(track.length / 8);
  for (let i = 0; i < 8; i++) assert.ok(stats(track.subarray(i * bar, (i + 1) * bar)).rms > 0.05, `${i + 1}마디`);
});

test('기존 해피캣·회전 소리는 그대로 만들어진다', () => {
  assert.ok(stats(composeHappy()).rms > 0.05);
  assert.ok(stats(composeSpin()).rms > 0.05);
});
