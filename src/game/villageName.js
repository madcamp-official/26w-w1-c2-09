const SUFFIX = '모찌';

// 마을에서는 닉네임 뒤에 모찌를 붙여 부른다. 저장된 닉네임은 그대로 두고 보여줄 때만 붙인다.
export const villageName = (nickname) => nickname.endsWith(SUFFIX) ? nickname : nickname + SUFFIX;

// 마을에서 보이는 이름(미니모찌)을 그대로 입력해도 원래 닉네임(미니)을 찾을 수 있게 모찌를 뗀다.
export function withoutSuffix(nickname) {
  const base = nickname.endsWith(SUFFIX) ? nickname.slice(0, -SUFFIX.length).trim() : nickname;
  return base.length >= 2 && villageName(base) === nickname ? base : nickname;
}
