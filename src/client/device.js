// 손가락으로 쓰는 기기인지 본다. 물 피하기의 조이스틱이 나오는 조건(water.css)과 같다.
export const usesTouch = () => window.matchMedia('(pointer: coarse)').matches;

// 규칙 목록에서 지금 기기에 맞는 문장만 고른다. 문자열은 모든 기기에 보여준다.
export function rulesForDevice(rules) {
  const device = usesTouch() ? 'touch' : 'keyboard';
  return rules.map((rule) => typeof rule === 'string' ? rule : rule[device]);
}
