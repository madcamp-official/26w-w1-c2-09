import test from 'node:test';
import assert from 'node:assert/strict';
import { villageName, withoutSuffix } from '../src/game/villageName.js';

test('닉네임 뒤에 모찌를 한 번만 붙인다', () => {
  assert.equal(villageName('미니'), '미니모찌');
  assert.equal(villageName('미니모찌'), '미니모찌');
  assert.equal(villageName('모찌'), '모찌');
});

test('마을에서 보이는 이름으로 원래 닉네임을 찾는다', () => {
  assert.equal(withoutSuffix('미니모찌'), '미니');
  for (const name of ['미니', '모찌', '냥모찌', '모찌모찌']) assert.equal(withoutSuffix(name), name);
});
