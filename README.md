# 모찌나가요

> 모찌가 돌아보기 전에 손을 떼세요. 들키면 끝입니다.

좌우로 걸어 다니는 모찌를 마우스나 터치로 눌러 따라가며 점수를 모으는 웹 게임입니다. 혼자 하기와 함께하기 탭에서 각각 게임 카드를 고르고 플레이할 수 있습니다. 랭킹을 지원하는 미니게임은 완료한 기록을 각 랭킹에 저장합니다.

**쓰다듬기 구현 기준** · [PR #11 — 모찌 걷기와 난이도 조정](https://github.com/madcamp-official/26w-w1-c2-09/pull/11)

## 목차

1. [주요 기능과 목적](#1-주요-기능과-목적)
2. [설치 및 실행 방법](#2-설치-및-실행-방법)
   - [모찌나가요 마을](#모찌나가요-마을)
3. [문제 해결 방법](#3-문제-해결-방법)
4. [지원 창구](#4-지원-창구)
5. [라이선스와 기술 스택](#5-라이선스와-기술-스택)
6. [사용 예시](#6-사용-예시)
7. [사전 요구사항](#7-사전-요구사항)
8. [개발 문서](#8-개발-문서)

---

**MVP · 현재 구현**

- 닉네임으로 게임 시작, 첫 판 안내, 결과 확인과 다시 하기
- 모찌의 좌우 걷기와 방향 전환, 따라가며 쓰다듬기, 단계 통과·재시도·들킴 판정
- 단계별 짜증 신호, 가짜 신호, 아슬아슬 보너스
- 하얀 침실·숲·카페·선룸·달빛 방 배경 선택, DB 기록 저장, 모찌 랭킹

**확장 · 현재 구현**

- 샴과 회색 고양이의 걷기·돌아보기 스프라이트
- 떨어지는 츄르와 물 피하기(끝까지, 30초), 타임어택, 호랑이 출몰, 세 목숨
- 모찌나가요 블록 마을, 모찌의 구름길과 미니게임 퀘스트, 대결방과 전용 코스튬
- 초대 코드 기반 1:1 대결, 고양이 대 집사, 구출대

**후속 기획**

- 고양이별 랭킹, 추가 공간, 나비·조명 등의 방해요소, 소리와 진동
- 일반 관전, 빠른 대전, 도감과 칭호, 날씨 연동, 우리 집 고양이 등록

## 1. 주요 기능과 목적

### 목적

설명 없이 바로 이해되고, 짧게 한 판 하고, “한 판만 더”를 누르게 되는 게임을 만든다. 캠프 공통과제 I로 기획부터 배포까지 웹 개발의 전체 흐름을 익힌다.

### 주요 기능

| 기능 | 설명 | 범위 |
| --- | --- | --- |
| 게임 방법 | 게임 목록에서는 전체 안내를 본다. 게임을 시작하기 전과 방에 들어왔을 때는 고른 게임의 방법만 팝업으로 뜬다. 점수는 그림, 조작은 키 모양으로 보여주고, 노트북은 두 쪽, 휴대폰은 한 줄로 배치한다. | 현재 구현 |
| 닉네임으로 시작 | 게임을 고르면 열리는 게임별 화면에서 설명을 보고 2~20자 닉네임을 입력한 뒤 플레이한다. | 현재 구현 |
| 배경 선택 | 하얀 침실, 숲, 카페, 선룸, 달빛 방 중에서 고른다. | 현재 구현 |
| 움직이는 모찌 쓰다듬기 | 모찌가 발을 번갈아 디디며 이동하고, 방향이 바뀌면 몸을 돌린다. 모찌를 누른 채 따라간다. | 현재 구현 |
| 꼬리와 할퀴기 | 모찌가 꼬리를 살랑거리고, 짜증 신호가 나오면 더 빠르게 흔든다. 들키면 앞발로 두 번 툭툭 친 뒤 화면을 크게 할퀴어 붉은 자국을 남기고 결과를 보여준다. | 현재 구현 |
| 단계 통과·재시도 | 돌아볼 때 손이 모찌에서 떨어져 있으면 누적 쓰다듬기 시간으로 다음 단계 또는 재시도를 결정한다. | 현재 구현 |
| 난이도 상승 | 높은 단계에서 모찌의 이동 범위와 속도가 커지고, 짜증 신호 시간이 짧아진다. 3단계부터 가짜 신호가 등장할 수 있다. | 현재 구현 |
| 아슬아슬 보너스 | 단계 통과 직전까지 쓰다듬을수록 20~40점의 보너스를 받을 수 있다. | 현재 구현 |
| 결과·랭킹 | 플레이가 끝나면 점수를 저장한다. 게임별 화면에는 그 모드의 상위 5판, 랭킹 화면에는 모드별 상위 20판을 표시한다. | 현재 구현 |
| 다른 고양이와 방해요소 | 모드마다 모찌·샴·회색 고양이 중 정해진 고양이가 나오고, 호랑이 출몰 모드에서 방해요소를 피한다. | 확장 구현 |
| 실시간 대결 | 초대 코드나 링크로 친구를 부르고, 방에서 실시간 점수와 결과를 본다. | 확장 구현 |

### 쓰다듬기 기본 규칙

1. 그 단계에서 처음 모찌를 쓰다듬는 순간 타이머가 시작된다. 손이 떨어져도 타이머는 계속 흐른다.
2. 모찌를 길게 누른 채 이동을 따라간다. 손이 모찌 위에 있는 시간만 누적하며, 벗어났다가 다시 닿으면 이어서 쌓인다.
3. 평소에는 0.1초마다 1점, 실제 짜증 신호(💢)가 나온 뒤에는 0.1초마다 2점을 얻는다.
4. 모찌가 실제로 돌아보는 순간 손이 닿아 있는지와 이번 시도의 누적 쓰다듬기 시간으로 판정한다. 손을 떼는 시각과 돌아보는 시각이 같으면 들킨 것으로 판정한다.

| 돌아보는 순간의 상태 | 결과 | 점수 처리 |
| --- | --- | --- |
| 손이 떨어져 있고 누적 1초 이상 쓰다듬음 | 다음 단계 | 이번 시도 점수를 확정하고 해당하면 보너스를 더한다. |
| 손이 떨어져 있고 누적 1초 미만 쓰다듬음 | 같은 단계 재시도 | 이번 시도의 시간과 점수만 초기화한다. |
| 손이 모찌에 닿아 있음 | 게임오버 | 확정 점수와 이번 시도 점수를 합산해 최종 기록에 저장한다. |

모찌는 3~4초 걷고 5~7초 멈춰 쉬기를 반복한다. 쉴 때마다 엉덩이 보이기, 식빵 굽기, 앉기, 눕기 순서로 자세를 바꾼다. 쉬는 동안에도 쓰다듬기 판정은 같다. 이 움직임은 쓰다듬는 모든 모드에 적용된다. 함께하기에서는 서버가 자세를 정해 모두에게 같은 모습이 보이고, 사람이 고양이를 맡는 모드에서는 고양이가 멈춰 있을 때 자세를 바꾼다.

재시도 시에는 짜증 신호가 나올 시간을 다시 뽑는다. 3단계부터 등장하는 가짜 신호는 모찌가 실제로 돌아보는 판정을 발생시키지 않는다.

### 단계별 난이도

짜증 신호가 시작된 뒤 돌아보기까지는 1단계에서 **0.9초**다. 단계가 오를 때마다 직전 단계의 90%가 된다. 2단계는 0.81초, 3단계는 약 0.73초다.

| 단계 | 첫 쓰다듬기부터 실제 짜증 신호까지 | 가짜 신호 |
| --- | --- | --- |
| 1~2 | 3~6초 | 없음 |
| 3~4 | 2~6초 | 발생할 수 있음 |
| 5~6 | 2~5초 | 발생할 수 있음 |
| 7 이상 | 1~5초 | 발생할 수 있음 |

### 아슬아슬 보너스

단계를 통과했을 때 마지막으로 손이 떨어진 시점과 실제로 돌아본 시점의 차이로 계산한다.

| 손을 뗐을 때 돌아보기까지 남은 시간 | 추가 점수 |
| --- | ---: |
| 0.2초 초과~0.3초 이내 | +20점 |
| 0.1초 초과~0.2초 이내 | +30점 |
| 0초 초과~0.1초 이내 | +40점 |

### 닉네임과 랭킹

- 닉네임을 입력한 뒤 시작한다. 같은 브라우저에서 다시 접속하면 마지막으로 입력한 닉네임을 불러온다.
- 결과 화면에는 이번 점수와 현재 브라우저에서 해당 닉네임으로 저장한 최고 점수를 표시한다.
- 랭킹에서 미니게임을 고르면 완료 기록과 날짜를 볼 수 있다.
- 고양이 대 집사와 집사 구출대는 역할별 기록을 표시한다.
- 점수 모드는 동점이면 먼저 끝난 판이 앞선다.

### 혼자 하기 모드

혼자 하기 탭에는 쓰다듬기, 츄르 먹기, 물 피하기, 모찌 술래잡기, 모찌나가요 마을 카드가 있다. 쓰다듬기는 시작 화면에서 기본, 30초, 호랑이, 세 목숨 중 하나를 고르고, 츄르 먹기와 물 피하기는 끝까지와 30초 중에서 고른다. 닉네임을 입력하고 배경을 고른 뒤 게임을 시작하며, 고양이는 모드마다 정해져 있다.

| 모드 | 규칙 |
| --- | --- |
| 쓰다듬기 · 기본 | 돌아보기 전에 손을 떼고 단계를 올린다. 쓰다듬은 자리의 털은 손이 지나간 방향으로 눕는다. 예전 클래식 기록도 같은 랭킹에서 확인할 수 있다. |
| 츄르 먹기 | 화면을 누르면 고양이가 바로 그곳으로 오고, 누른 채 끌면 손가락을 따라온다. 방향키로도 목적지를 옮길 수 있다. 멈춘 고양이는 앉기, 엉덩이 보이기, 식빵 굽기, 눕기 자세를 천천히 바꾼다. 첫 간식은 츄르이고, 그다음부터는 40% 확률로 물고기가 떨어진다. 둘째 간식부터는 초콜릿, 양파, 포도, 고추, 양말, 커피처럼 먹으면 안 되는 것이 빨간 동그라미에 담겨 섞여 떨어진다. 츄르는 25점, 크기가 작은 물고기는 30점이며, 받을 때마다 다음 간식의 낙하 시간이 8%씩 줄어든다. 가장 빠른 낙하는 0.95초이고, 간식이 하나라도 바닥에 닿거나 먹으면 안 되는 것을 먹으면 게임이 끝난다. |
| 물 피하기 | 누른 곳으로 가고 누른 채 끌면 따라오는 고양이를 움직여(방향키도 가능) 사방에서 날아오는 물방울을 피한다. 터치 기기에서는 조이스틱이 나오고, 조금 밀면 천천히 걷는다. 10초마다 단계가 올라 물방울이 많아지고 빨라지며, 3단계부터는 지그재그로 오는 물방울이 섞인다. 1초에 10점을 받고, 한 번이라도 맞으면 끝난다. |
| 츄르 먹기 · 30초 | 간식을 놓쳐도 끝나지 않고 30초 동안 점수를 모은다. 먹으면 안 되는 것을 먹으면 2초 동안 간식을 못 먹는다. 점수와 빨라지는 속도는 끝까지 모드와 같다. |
| 물 피하기 · 30초 | 30초 동안 젖지 않은 시간 1초마다 10점을 받아 최고 300점이다. 물에 맞으면 2초 동안 점수가 멈추고, 그동안에는 다시 맞지 않는다. 5초마다 단계가 오른다. |
| 쓰다듬기 · 30초 타임어택 | 30초 동안 점수를 쌓는다. 들켜도 현재 단계에서 계속한다. |
| 쓰다듬기 · 호랑이 출몰 | 고양이를 쓰다듬으며 지나가는 호랑이를 피한다. 누른 손이 호랑이에 닿으면 끝난다. |
| 쓰다듬기 · 세 목숨 | 들키면 목숨을 하나 잃는다. 목숨이 남아 있으면 점수를 가지고 같은 단계에서 계속한다. |
| 모찌 술래잡기 | 3초 준비 뒤 방향키로 거실을 돌아다닌다. 3인칭 시점은 모찌 방향으로 천천히 돌아간다. Space로 점프한다. 60초 동안 모찌에게 닿을 때마다 10점을 받는다. |

혼자 하기의 모찌 술래잡기는 카드를 고른 뒤 시작 화면에서 닉네임 입력 없이 시작할 수 있다. 조작과 개발 방법은 [모찌 술래잡기 README](unity/MochiChase/README.md)를 참고한다.

### 홈 화면에 추가

`public/manifest.webmanifest`가 있어 휴대폰에서 홈 화면에 추가해 열면 주소창 없이 전체화면으로 열린다. 브라우저에서 바로 열 때는 시작 화면은 일반 화면이고, 게임 화면이 뜰 때부터 전체화면이 된다. 사파리는 전체화면에서 입력 칸에 글자를 치면 경고를 띄워서 시작 화면은 전체화면으로 만들지 않는다.

### 배경 음악

메인 화면부터 사이트를 나갈 때까지 원곡 테마 "바보 고양이 산책"이 반복된다. 음원 파일 없이 `villageSound.js`에서 합성한다(112BPM 8마디, 카주 멜로디와 튜바 반주, 끝은 '와와와' 하고 내려가는 가락). 브라우저가 사용자 동작 전에는 소리를 막아서 처음 누르거나 키를 칠 때 시작되고, 마을 고양이의 춤·회전 소리가 나는 동안에는 작아진다. 머리말 오른쪽 음악 버튼으로 끄고 켜며, 선택은 브라우저에 기억된다.

### 미니게임 모음

`src/minigames/`의 공용 런타임으로 도는 30초 미니게임 11개다. 혼자 하기 목록에 게임마다 카드가 생기고, 랭킹에 기록된다.

| 게임 | 방법 | 점수 |
| --- | --- | --- |
| 레이저 잡기 | 누른 곳(누른 채 끌면 따라옴)이나 방향키로 고양이를 달리게 해 레이저 점에 닿기 | 잡을 때마다 10점 |
| 쥐 잡기 | 쥐가 나온 구멍을 클릭하거나 숫자 1~9, 호랑이는 피하기 | 쥐 10점, 금빛 쥐 25점, 호랑이 -20점 |
| 생선 낚시 | 바늘이 초록 칸에 있을 때 Space·클릭 | 20점, 연속 낚시마다 +5(최대 45점) |
| 점프냥 | Space·↑·클릭으로 오이 넘기 | 오이 10점, 생선 15점 |
| 오이 피하기 | ←/→나 줄 클릭으로 세 줄 사이 이동 | 피한 오이 5점, 생선 15점, 맞으면 -10점 |
| 고양이 짝 맞추기 | 카드 두 장을 뒤집어 같은 고양이 찾기 | 짝 15점, 한 판 완성 30점 |
| 냥냥 따라하기 | 반짝인 발바닥 순서를 방향키·클릭으로 따라 누르기 | 순서 길이×10점 |
| 상자 속 고양이 | 섞인 상자 중 고양이가 있는 상자를 클릭·숫자 1~3으로 고르기 | 맞히면 20점 |
| 쥐 세기 | 잠깐 보인 쥐 수를 세 보기 중에서 고르기 | 맞히면 15점 |
| 색깔 냥 | 위에 '글자!'가 뜨면 글자 뜻의 색, '색깔!'이 뜨면 글자가 칠해진 색 고르기 | 10점+연속 보너스(최대 +10), 틀리면 -5점 |
| 나무 블록 맞추기 | 떨어지는 나무 블록을 ←→로 옮기고 ↑로 돌리고 ↓로 빨리, Space로 바로 떨어뜨려 가로줄 채우기. 화면에서는 아래 양쪽 버튼 | 한 줄 지울 때마다 10점, 마을 퀘스트는 5줄(50점) |

- **새 게임 추가** · `src/minigames/games/`에 규칙 모듈(`init`, `update`, `input`, `view`)과 게임 방법에 나올 `guide`(한마디, 점수, 조작, 설명)를 만들고 `src/minigames/index.js`의 목록에 넣으면 혼자 하기 카드, 게임 방법, 랭킹 검증, 마을 퀘스트 변형(`arcade-게임id`)에 함께 들어간다. 규칙 모듈은 React 없이 순수 JavaScript로 쓰고, 화면은 `ArcadeGame.jsx`가 `view`의 그림 목록(emoji, text, box, cat)을 그린다. 자세한 약속은 `src/minigames/runtime.js` 맨 위 주석에 있다.
- **랭킹 검증** · 제한시간을 다 채워야 기록되고, 게임마다 정한 최고 점수(`maxScore`)를 넘으면 서버가 거절한다.
- **마을 안내소** · 마을을 동서로 넓혀 미니게임마다 안내소를 하나씩 두었다. 햇살 모래언덕(레이저), 선인장 길(점프냥), 모래바람 협곡(오이 피하기), 꽃잎 들판(색깔 냥), 나비 정원(짝 맞추기), 도토리 숲(쥐 잡기), 단풍 창고(나무 블록 맞추기), 돌담 마을(상자 속 고양이), 바위 동굴(쥐 세기), 호수 섬(낚시), 얼음 호숫가(따라하기)다. 안내소는 20~30m 간격으로 길로 이어지고, 강과 호수는 길이에 맞춘 다리로 건넌다.
- **마을 퀘스트** · 고양이 카페 안내소가 미니게임 오락실(`mode: arcade`)이라, 수락하면 먼저 할 미니게임을 고른다. 다른 안내소도 `mode`에 `arcade-게임id`를 보내면 그 미니게임으로 퀘스트를 한다. 1레벨은 목표 점수까지 시간 제한 없이, 레벨 2~5는 30초 안에 게임마다 정한 목표(`questGoals`)를 채운다.
- **테스트** · `npm test`로 실행한다. 게임마다 규칙을 아는 봇으로 점수 내기, 퀘스트 레벨 목표 달성, 최고 점수 한도, 같은 시드 재현, 무작위 입력을 확인한다.

### 친구와 함께하기

1. 함께하기 탭에서 게임 카드를 고르고, 닉네임을 입력해 방을 만든다. 초대받았다면 **코드로 참가**를 누른다.
2. 6자리 코드 또는 초대 링크를 공유한다. 집사는 서로 다른 손 색을 쓴다.
3. 필요한 인원이 접속하면 방장이 시작한다. 결과 이후 대기실로 돌아가 다시 시작할 수 있다.

| 모드 | 인원과 규칙 |
| --- | --- |
| 모찌 술래잡기 | 2명이 60초씩 두 라운드 동안 고양이와 집사를 번갈아 맡는다. 집사가 모찌에게 닿으면 자동으로 잡고, 두 역할 모두 Space로 점프한다. 둘 다 잡았다면 더 빠른 사람이, 한 명만 잡았다면 그 사람이 이긴다. 모두 놓치거나 시간이 같으면 무승부다. 두 사람이 재대결을 누르면 같은 방에서 시작한다. |
| 1:1 쓰담 대결 | 2명이 같은 고양이를 35초 동안 쓰다듬어 점수를 겨룬다. 들킨 사람은 관전하며, 최종 점수가 높으면 이긴다. |
| 츄르 먹기 대결 | 2명이 각자 화면에서 같은 순서로 떨어지는 간식을 30초 동안 받는다. 놓쳐도 계속하며 점수가 높으면 이긴다. 먹으면 안 되는 것을 먹으면 2초 동안 간식을 못 먹는다. |
| 물 피하기 대결 | 2명이 각자 화면에서 30초 동안 물방울을 피한다. 맞으면 2초 동안 점수가 멈추고, 점수가 높으면 이긴다. |
| 고양이 vs 집사 | 2~8명. 고양이는 바닥을 누르거나 방향키로 움직이고 💢 신호를 보낸다. 집사는 돌아보기 전에 손을 뗀다. 45초 뒤 생존 집사가 이기고, 전원 탈락하면 고양이가 이긴다. 둘이 하면 집사는 45초 안에 20초를 쓰다듬어야 이기고, 못 채우면 고양이가 이긴다. 최종 점수와 생존자 또는 마지막 탈락자를 표시한다. |
| 집사 구출대 | 2~8명. 들킨 집사가 생기면 다른 집사가 경기장 발자국을 0.8초 눌러 구한다. 팀은 두 번 구출할 수 있다. 둘이 하면 들킨 집사가 6초 안에 발자국을 모두 1.5초 눌러 스스로 탈출한다. 고양이가 다가오면 발자국이 반대편으로 옮겨 간다. 이기는 조건은 고양이 vs 집사의 2인 규칙과 같다. |

랭킹 모드의 완료 기록은 DB에 저장한다. 모찌 술래잡기와 츄르 먹기·물 피하기 대결의 승패는 경기 결과 화면에서 확인한다. 현재 방은 서버 메모리에 있어서 서버를 다시 시작하면 초기화된다. 참가자는 같은 서버 주소로 접속해야 한다. 같은 Wi-Fi에서 테스트할 때는 [휴대폰 접속 방법](#같은-wi-fi에서-휴대폰으로-접속)을 참고한다.

시연에서 제외할 확장 모드는 `src/game/modes.js`의 `SOLO_MODES` 또는 `PARTY_MODES`에서 해당 항목을 빼면 카드 목록과 게임 방법에서 함께 빠진다. 모드를 추가할 때는 `src/game/guide.js`에 규칙도 적는다.

---

## 2. 설치 및 실행 방법

### 기본 실행 — SQLite

[사전 요구사항](#7-사전-요구사항)을 확인한 뒤 저장소를 받아 실행한다.

```bash
git clone https://github.com/madcamp-official/26w-w1-c2-09.git
cd 26w-w1-c2-09
npm install
npm run dev
```

브라우저에서 [http://127.0.0.1:5173](http://127.0.0.1:5173)을 연다. 첫 실행에서 SQLite DB `data/sseudam.sqlite`와 로컬 서명 키 `data/session-key`가 생성된다.

### 같은 Wi-Fi에서 휴대폰으로 접속

```bash
npm run dev -- --host 0.0.0.0
```

PC와 휴대폰 양쪽에서 `http://<PC의 IP 주소>:5173`으로 접속한다. PC에서 이 주소로 방을 만들면 친구에게 보낸 초대 링크에도 이 주소가 들어간다.

### MySQL 선택 사용

빈 데이터베이스를 만들고 `.env.example`을 `.env`로 복사한 뒤 실제 접속 정보와 서명 키를 입력한다. 서버가 시작될 때 필요한 테이블을 생성한다.

```bash
cp .env.example .env
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS sseudam CHARACTER SET utf8mb4"
```

### 배포용 실행

```bash
npm run build
npm start
```

Express가 빌드한 화면과 API를 함께 제공한다. 기본 주소는 [http://127.0.0.1:3000](http://127.0.0.1:3000)이다. 배포 환경에서 외부 접속이 필요하면 `HOST=0.0.0.0`을 설정하고, `NODE_ENV=production`으로 실행할 때는 `JWT_SECRET`을 지정한다.

### Railway 배포와 Unity Web 빌드

- `public/mochi-chase/`의 압축된 Unity Web 빌드를 Git에 함께 커밋한다. 새로 클론한 환경에서 `npm ci`와 `npm run dev`만 실행해도 혼자 하기에서 모찌 술래잡기와 모찌나가요 마을을 열 수 있다.
- Railway의 빌드 명령은 `npm ci --include=dev && npm run build`, 시작 명령은 `npm start`다. Vite가 Unity 파일을 `dist/mochi-chase/`로 복사하고 Express가 이를 제공한다. Railway의 `PORT`를 사용하며 Railway에서는 기본적으로 `0.0.0.0`에 바인딩한다. Unity Editor나 Web Build Support는 배포 환경에 설치하지 않는다.
- Unity 게임을 수정했을 때만 `unity/MochiChase`를 Unity 6.3 LTS와 Web Build Support가 설치된 환경에서 연다. Editor에서 술래잡기는 `Assets/LivingRoom.unity`, 구름길은 `Assets/Skytrail/Skytrail.unity`를 열어 Play로 확인한다. **Mochi Chase → Build for Sseudam Web**으로 다시 빌드한 뒤 갱신된 `public/mochi-chase/`를 소스와 함께 커밋한다.
- Web 빌드는 Brotli와 Decompression Fallback을 사용한다. Unity 로더가 `.unityweb` 파일을 해제하므로 Vite와 Express에 별도 `Content-Encoding` 설정을 넣지 않는다.

### 환경 변수

| 이름 | 설명 | 기본값 또는 예시 |
| --- | --- | --- |
| `PORT` | 배포용 Express 서버 포트 | `3000` |
| `HOST` | 배포용 Express 서버의 바인딩 주소 | `127.0.0.1` |
| `SQLITE_PATH` | SQLite 파일 경로 지정 | `data/sseudam.sqlite` |
| `DB_HOST` | MySQL 접속 주소. 지정하면 MySQL을 사용한다. | `127.0.0.1` |
| `DB_PORT` | MySQL 포트 | `3306` |
| `DB_USER` | MySQL 사용자 | `sseudam` |
| `DB_PASSWORD` | MySQL 비밀번호 | 직접 입력 |
| `DB_NAME` | MySQL 데이터베이스 이름 | `sseudam` |
| `JWT_SECRET` | 게임 저장 티켓과 플레이어 쿠키 서명 키. MySQL 또는 운영 환경에서 필요하다. | 32자 이상 무작위 값 |
| `COOKIE_SECURE` | HTTPS용 Secure 쿠키 강제 | `true` |
| `TRUST_PROXY` | Express 앞에 신뢰할 수 있는 프록시가 한 단계 있을 때 사용 | `1` |
| `VITE_VILLAGE_HOME` | 기본으로 모찌나가요 마을을 메인으로 쓴다. 사이트를 열면 마을 시작 화면이 나오고 위쪽 메뉴와 게임 목록이 없다. `0`이면 예전처럼 게임 목록에서 시작한다. `.env.local`에 두고 `vite`나 `vite build`를 다시 실행하면 적용된다. | 지정하지 않음(마을에서 시작) |

---

### 모찌나가요 마을

저장소 루트에서 `npm ci`와 `npm run dev`를 실행하면 사이트 첫 화면이 **모찌나가요 마을** 시작 화면이다(`VITE_VILLAGE_HOME=0`이면 **혼자 하기** 맨 위에서 연다). 시작 화면에서 치즈냥이, 샴, 회색냥이, 랙돌, 삼색냥이, 고등어냥이, 흰색냥이, 스코티시 폴드 중 하나를 고른다. 종류마다 체형, 귀, 눈, 털 길이와 무늬가 다르고 달리기 속도와 체력은 같다. 같은 브라우저에서 다시 열면 마지막으로 고른 종류가 선택되어 있다. 시작 화면의 고양이 그림은 마을 3D 모델을 그대로 찍은 것이다. 모델을 바꾸면 Unity를 그래픽을 켠 batchmode로 `-executeMethod SkytrailCatPortraits.Render`와 함께 실행한 뒤 저장소 루트에서 `python3 scripts/park-cat-portraits.py`를 실행해 `src/assets/village/*.webp`를 다시 만든다. 처음에는 닉네임과 확인번호 네 자리로 **새 모찌 등록**을 누르고, 이후에는 같은 두 값을 입력해 **게임 시작**을 누른다. 이미 등록한 모찌가 **새 모찌 등록**을 눌러도 확인번호가 맞으면 그대로 접속한다. 확인번호가 다르면 같은 닉네임도 다섯 명까지 따로 등록된다. 닉네임은 모찌마다 달라야 하며 확인번호는 서로 같아도 된다. 서로 다른 모찌는 같은 마을에 동시에 접속할 수 있다. 나무, 건물, 절벽과 다른 고양이는 통과할 수 없다. 가만히 서 있으면 다른 고양이에게 밀리지 않고, 점프로 뛰어넘을 수 있다.

| 조작 | 키보드와 마우스 | 터치 |
| --- | --- | --- |
| 이동과 점프 | 바닥 클릭 또는 WASD / 방향키, Shift 질주, Space 점프 | 화면 왼쪽 절반을 누른 자리에 생기는 조이스틱으로 이동, 왼쪽 아래 질주 버튼, 오른쪽 아래 점프 버튼. 오른쪽 절반을 밀면 시점이 돌고, 톡 누르면 고양이 공격 |
| 시점 | 게임 화면을 마우스나 트랙패드로 누른 채 끌 때만 돈다. 자동으로 따라 돌지 않고, 포인터만 움직이거나 휠을 굴려도 돌지 않는다. 방향키는 지금 화면 기준으로 움직이고 ↓ / S는 화면 앞쪽으로 돌아서 걸어온다 | 화면 오른쪽 절반을 한 손가락으로 끌 때만 돈다 |
| 지도와 가방 | M으로 지도, I로 가방 열기·닫기 | 상단 지도와 가방 버튼. 지도에는 다른 모찌의 고양이도 보이고, **다른 고양이 켜짐** 버튼으로 끌 수 있음 |
| 퀘스트와 상점 | 마을 어디서든 E로 상점 열기·닫기(상점은 화면 왼쪽에 열려 연 채로 이동 가능), 안내소에서 Enter로 퀘스트 열기·수락 | 상단 상점 버튼, 안내소 현장 버튼 |
| 캣타워 | 계단 두 칸을 점프로 올라감. 꼭대기에서 가만히 있거나 ↑ / W를 누르면 고양이가 다리를 감추고 제자리에서 회전하고, 옆이나 뒤로 움직이면 멈춤 | 꼭대기에서 가만히 있거나 조이스틱을 앞으로 밀면 회전하고, 다른 쪽으로 움직이면 멈춤 |
| 캣휠 | 캣휠 가까이(앞·옆·뒤)에서 Enter로 타고 ↑ / W로 달리기, Shift를 함께 누르면 2배 속도, Enter / Space로 내리기. 달린 거리 400m마다 간식 코인 1개(내려도 거리 누적) | 캣휠 타기 버튼, 조이스틱을 앞으로 밀어 달리기, 내리기 버튼 |
| 다트 던지기 | 마우스로 누른 채 끌거나 방향키로 조준한 뒤 Space로 던지기 | 화면을 밀어 조준한 뒤 던지기 버튼 누르기 |
| 구름길 진행도 | 도전 중 Q | 구름길 일지 버튼 |
| 고양이끼리 인사 | 다른 고양이 가까이에서 현장 인사 버튼, G로 하트 보내기 | 현장 인사·하트 버튼 |
| 게임 신청 | 다른 고양이 가까이에서 R | 현장 게임 신청 버튼 |
| 말하기 | 숫자 1~9, 0으로 1~10번 말을 바로 보내기. T로 창을 열면 말을 누르거나 숫자로 고르고, 10~15는 두 자리를 이어서 누르기 | 상단 말하기 버튼 |
| 고양이 공격 | 다른 고양이 가까이에서 F를 누르거나 그 고양이를 클릭 | 그 고양이를 탭하거나 현장 공격 버튼 |

꽃 가까이 가면 고양이가 앞발을 펼치고 뛰는 해피캣 춤을 춘다. 꽃 옆에 가만히 있으면 춤을 반복하고, 움직였다가 다시 멈추면 또 춘다. 춤과 캣타워 회전에는 `villageSound.js`가 음원 파일 없이 합성한 소리가 나고, 상단 스피커 버튼으로 끌 수 있다. 여덟 종 모두 같은 동작을 하며 다른 모찌 화면에도 보인다. 약 3초 동안 가만히 있으면 앉아서 앞발을 핥고 얼굴을 닦으며, 다시 움직이면 걸음으로 돌아온다.

나무, 기둥, 가게, 캣휠은 통과할 수 없다.

가로 약 148m, 남북 약 88m의 섬에 광장, 놀이터, 산길과 바람마루 정상, 안내소 20곳이 이어진다. 블록 산과 강, 해변을 지나 자유롭게 탐험하며, 바다에 빠지면 마지막 쉼터로 돌아온다. 작은 지도와 큰 지도는 해안선·강·산과 현재 위치를 표시한다. 큰 지도에서는 방문한 지역으로 이동할 수 있다. 구름길은 광장 북쪽 첫 발판 앞 입장 게이트에 바짝 붙으면 저절로 시작한다.

- **강 오리** · 강과 호수 일곱 곳에 오리가 떠서 천천히 오가며, 흰 엄마 오리 뒤를 노란 새끼 오리가 따라다닌다. 부딪히지 않는다.
- **점프 버섯** · 남쪽 단풍 숲에 빨갛고 주황색인 큰 버섯 5개가 있다. 갓 위에 올라서면 보통 점프(약 1.7m)보다 훨씬 높이(약 4.3m) 튀어 오르고 갓이 잠깐 눌렸다 돌아온다.
- **빙판** · 북동쪽 눈밭, 얼음 호숫가 북서쪽에 빙판 세 조각이 이어져 있다. 빙판 위에서는 방향을 바꾸기 어렵고 키를 떼도 한동안 미끄러진다.
- **캣타워와 캣휠** · 광장과 서쪽·동쪽·남쪽에 하나씩 있다. 구름길 도전 중에도 탈 수 있다.

| 퀘스트 | 기본 목표 | 완료 보상 |
| --- | --- | --- |
| 모찌 간식 배달 | 70점, 츄르와 물고기의 낙하 시간이 일반 모드보다 35% 짧음 | 간식 코인 1개 |
| 물 피하기 도전 | 물방울을 피해 110점 | 간식 코인 1개 |
| 졸린 모찌 쓰다듬기 | 모찌를 쓰다듬어 32점 | 간식 코인 1개 |
| 모찌 술래잡기(광장 술래잡기터) | 리스폰 장소 왼쪽 안내소에서 거실 술래잡기 60초 라운드를 하고 40점 이상 모으기. 이어 하는 레벨은 없다 | 간식 코인 3개 |
| 미니게임 오락실(고양이 카페) | 미니게임 11개 중 하나를 골라 게임마다 정한 목표 점수 채우기 | 간식 코인 1개 |
| 미니게임 안내소 11곳 | 광장 바깥 땅(서쪽 사막·꽃밭, 남쪽 단풍 숲, 동쪽 돌밭·눈밭, 호수 섬)의 안내소마다 미니게임 하나. 땅은 가로 약 148m, 남북 약 88m이고 안내소 사이는 20m 안팎이다. 1레벨은 목표까지 시간 제한 없이 | 간식 코인 1개 |
| 다트 던지기 | 제자리에서 시점을 돌려 조준하고 과녁 5개 명중(앞줄 3개, 그 사이 더 높고 먼 뒷줄 2개). 과녁은 레일을 따라 좌우로 오가고 판은 기둥을 따라 오르내리며, 과녁마다 빠르기가 다르다. 맞힌 과녁은 멈춘다. 연습 다트는 8개 | 간식 코인 1개 |
| 모찌의 구름길 | 광장 북쪽 첫 발판 앞 입장 게이트에 바짝 붙으면 저절로 시작(화면 가운데 '가장 높은 곳으로 올라가세요!'). 노란 생선 과자(간식 조각) 6개, 민트색 발바닥 도장(체크 도장) 3개, 숫자 발판 퍼즐을 마치고 결승점에 도착. 빨간 열매는 체력 회복, 보라색 츄르는 숨은 도전. 도전 중에도 광장 캣휠·캣타워를 탈 수 있다 | 간식 코인 1개 |
| 정상의 간식 배달 | 가장 높은 바람마루 정상에서 빠르게 떨어지는 간식을 받아 150점 | 간식 코인 1개 |

- **이름** · 마을에서는 닉네임 뒤에 모찌가 붙어 보인다(미니 → 미니모찌). 로그인은 원래 닉네임과 모찌를 붙인 이름 둘 다 된다.
- **미니게임 고양이** · 미니게임 11종에는 시작 화면에서 고른 마을 고양이가 그대로 나온다. 걷기·돌아보기 그림이 필요한 간식 배달, 물 피하기, 쓰다듬기, 술래잡기는 그 그림이 있는 치즈냥이·샴·회색냥이를 고르면 같은 고양이가 나오고, 다른 종류는 게임 기본 고양이가 나온다.
- **시작 전 조작 안내** · 미니게임 퀘스트는 시작하기 전에 방향키, 스페이스바, 트랙패드(마우스) 중 무엇으로 하는지 짧게 보여주고, **시작**을 누르면 시작한다. 휴대폰에서는 손가락 조작이 나온다. 미니게임 대결은 시작 전 5초를 세는 동안 보여준다.
- **퀘스트 종료** · 마을 퀘스트는 제한시간 없이 진행한다. 퀘스트와 대결은 화면 전체를 게임으로 채운다. 게임이 끝나면 결과 화면 없이 바로 출발 위치로 돌아가고, 성공하면 화면 가운데에 노란 글자로 **퀘스트 완료!**(대결은 **대결 승리!**·**협업 완료!**)가 뜬다. 완료한 퀘스트는 완료 시각부터 2분 동안 다시 수락할 수 없고, 그동안 현장 안내에 남은 시간이 보인다. 2분이 지나면 안내소 수정이 다시 나타나 다시 도전하고 보상을 받을 수 있다. 완료 시각은 계정에 저장돼 다시 접속해도 이어진다. 한 번이라도 완료한 퀘스트에는 안내소에 노란 완료 깃발이 꽂히고 지도에 완료로 표시된다.
- **계속하기** · 물방울 마당, 카페, 낮잠방, 간식 마당, 정상의 미니게임 퀘스트는 깬 뒤 코인을 받고 끝내거나 다음 레벨에 도전한다. 레벨 2~5는 30초 안에 더 높은 목표를 채우며, 성공할 때마다 코인이 2, 3, 4, 5개씩 쌓여 최대 15개가 된다. 도중에 실패하거나 포기하면 처음 보상 1개만 받고 체력은 줄지 않는다.
- **대결방 제안** · 마을 상단 **대결방**에서 **1:1 쓰담 대결**, **츄르 먹기 대결**, **물 피하기 대결**, **모찌 술래잡기**, 미니게임 대결 6가지(**레이저 잡기**, **쥐 잡기**, **생선 낚시**, **오이 피하기**, **색깔 냥**, **나무 블록 맞추기**)와 1인당 걸 코인을 고른다. 0개면 무료로 제안할 수 있다. 제안하면 메뉴가 닫혀 마을에서 계속 플레이할 수 있다. 제안자와 수락자 모두 보유액 안에서 같은 금액을 건다. 수락하면 두 모찌가 퀘스트를 마칠 때까지 기다렸다가 자동 입장한다. 공개 제안은 최대 20분 유지한다.
- **게임 신청** · 다른 고양이 가까이에서 **게임 신청**(R)을 누르면 게임과 걸 코인을 골라 그 고양이에게 바로 신청한다. 상대 화면 위에 수락·거절 버튼이 뜨고, 45초 동안 대답이 없으면 사라진다. 미니게임 대결은 둘 다 같은 순서로 나오는 게임을 30초 동안 각자 하고 점수로 겨룬다.
- **대결방 정산** · 대결에서 지면 체력이 30 줄고, 건 코인은 득점이 높은 상대에게 넘어간다. 동점, 시작 전 취소, 성립되지 않은 판에서는 각자 건 코인을 돌려받는다.
- **상점과 재도전** · 모찌네 가게의 교환 가격은 초록 스카프 2코인, 딸기 망토 3코인, 다트 장갑 4코인, 장난감 다트 5개 1코인, 츄르 응원권 3코인이다. '과일 모자' 탭에서는 사과·청포도·귤·복숭아 모자를 2코인씩 판다. 사면 바로 고양이 머리 위에 얹고, 가방의 '과일 모자' 탭에서 바꿔 얹거나 내린다. 한 번에 하나만 얹고, 다른 모찌 화면에도 보인다. 과일 모자는 쓰러져도 떨어뜨리지 않는다. 이전에 산 활과 화살은 다트 장갑과 다트로 사용할 수 있다. 미니게임 퀘스트는 성공할 때 간식 코인 1개를 받고, 성공한 퀘스트는 2분 뒤에 다시 할 수 있다. 실패한 퀘스트는 다시 도전할 수 있다. 응원권은 점수 목표를 낮추고, 다트에서는 연습 다트를 1개 더 준다(8개 → 9개).
- **고양이 이동** · 클래식 쓰다듬기와 술래잡기를 제외한 일반 모드는 바닥 클릭과 방향키를 지원한다. 공동 고양이가 나오는 함께하기에서는 방향키로 이동하거나, **클릭으로 고양이 이동**을 켜고 바닥을 누른다. 고양이 역할을 맡는 모드에서는 그 플레이어가 고양이를 움직인다. 다트를 던질 때 방향키는 시점을 조준한다.
- **체력과 부활** · 최대 체력은 100이다. 물에 닿는 즉시 20, 계속 물에 있으면 1초마다 20, 가시에 처음 닿으면 10, 퀘스트에 실패하거나 대결에서 지면 30이 줄어든다. 마지막 피해로부터 10초가 지나면 10초마다 체력 1을 회복한다. 다른 고양이 가까이에서 그 고양이를 누르면 냥펀치로 체력을 10 깎고, 다트 장갑이 있으면 20을 깎는다. 퀘스트 중이거나 체력이 0인 고양이는 공격할 수 없다. 바다에 빠지면 바로 물 피해를 받고 쉼터로 돌아간다. 체력이 0이 되면 가진 간식 코인, 장난감 다트, 옷, 다트 장갑, 응원 효과를 쓰러진 자리에 꾸러미로 모두 떨어뜨린다. **다시 시작하기**를 누르면 체력 100, 빈손으로 고양이 광장에서 다시 시작한다. 구름길 도전 중이었다면 마지막 체크 도장에서 시작한다. 꾸러미는 서버가 보관해 마을의 모든 모찌에게 보이고, 자신이나 다른 모찌가 그 자리에 가면 자동으로 주워 내용물을 모두 받는다. 여러 명이 동시에 닿아도 한 명만 받는다. 꾸러미는 서버가 다시 시작하면 사라지고, 마을에 최대 64개까지 남는다.
- **저장** · 간식 코인, 체력, 장비, 방문·완료 기록과 구름길 체크포인트는 서버에서 모찌 계정별로 저장한다. 재접속하면 마지막 마을 쉼터 또는 구름길 체크포인트에서 이어진다. 완료 전 종료한 웹 미니게임은 마을에서 다시 수락한다. 기존 브라우저의 마을 저장은 해당 브라우저에서 처음 시작하는 계정에 한 번 가져온다. 같은 계정을 다시 열면 최신 접속이 이어받는다.
- **명예의 전당** · 표의 솔로 퀘스트 7개를 모두 완료하면 자동 등록된다. 마을 상단 **명예의 전당**에서 모찌 닉네임과 현재 코스튬을 볼 수 있다.

Unity 씬과 재빌드 절차는 [Unity 프로젝트 README](unity/MochiChase/README.md#모찌나가요-마을)를 참고한다.

## 3. 문제 해결 방법

| 증상 | 확인할 내용 |
| --- | --- |
| 의존성을 찾지 못하거나 Node.js 버전 오류가 난다. | `node -v`를 확인한 뒤 프로젝트 폴더에서 `npm install`을 실행한다. |
| 브라우저에서 개발 페이지가 열리지 않는다. | `npm run dev` 터미널에 표시된 주소와 포트로 접속한다. |
| 배포용 서버에서 화면이 열리지 않는다. | `npm run build`로 `dist/`를 만든 뒤 `npm start`를 실행한다. |
| 휴대폰에서 개발 페이지가 열리지 않는다. | PC와 휴대폰이 같은 Wi-Fi에 있는지 확인하고 `--host 0.0.0.0`으로 개발 서버를 연다. |
| MySQL에 연결할 수 없다. | 서버 실행 상태와 `.env`의 접속 정보를 확인한다. |
| 서명 키 오류로 시작되지 않는다. | MySQL 또는 운영 환경에서 32자 이상의 `JWT_SECRET`이 설정됐는지 확인한다. |
| 결과 화면에서 점수를 저장하지 못했다. | 연결을 확인한 뒤 결과 화면의 **저장 다시 시도**를 누른다. |

---

## 4. 지원 창구

- 오류 신고와 기능 제안은 [GitHub Issues](https://github.com/madcamp-official/26w-w1-c2-09/issues)를 이용한다.
- 담당 및 역할 분담은 [팀원](#팀원) 표를 참고한다.

오류를 신고할 때는 기기와 브라우저, 오류가 난 화면이나 동작, 표시된 오류 문구를 함께 적는다.

---

## 5. 라이선스와 기술 스택

### 라이선스

초기 계획에서는 MIT License 적용을 예정했다. 모찌·손등은 ImageGen으로 제작했고, 배경 5종은 코드로 구성한 3D 장면을 렌더링했다. [모찌 외형 참고 자료](https://m.blog.naver.com/roundbri/221587352998)

<details>
<summary>이미지 생성 프롬프트</summary>

**모찌**

> An actual transparent PNG 2x2 sprite atlas for an original adorable 3D orange-and-cream kitten called Mochi. Read precisely: exactly FOUR separate full-body poses of the SAME chubby short-legged kawaii marmalade kitten, one centered in each exactly equal quadrant. Each pose has same body scale, same ground baseline relative to its quadrant, ample transparent padding on all sides, clearly empty transparent gutters. Four poses must be contained entirely within their respective quadrants, nothing may cross a center line. Coat smooth warm honey-orange with darker subtle tabby stripes, cream underside and paws, large soft rounded head, small triangular ears, chunky curved tail, round black-brown eyes when visible. Art style is refined mobile-game 3D, round sculpted forms, gentle diffused warm light from upper left, no outlines. Top-left: sitting relaxed, back to camera in cute three-quarter rear view looking away to upper right, with both ears visible and tail curled on floor toward left, FACE HIDDEN. Top-right: rear-facing with body nestled lower as if being stroked, ears relaxed and head leaning blissfully, tail curved a little upward, face almost fully hidden. Bottom-left: rear-facing on alert, ears folded somewhat backwards, head angled preparatory over shoulder and upright bent tail, still NOT facing directly forward. Bottom-right: full face toward camera with large adorably surprised dark-brown eyes, puffed cheeks and perked ears, same seated body width, tail to left. No props, no external ground shadow, no floor, no lettering or labels, no grid lines, no frame, transparent outside of each cat, no other objects. Four centered assets consistently designed for compositing on a warm pastel 3D living room backdrop.

**손등**

> Edit the reference sprite into the DORSAL SIDE (back) of the same hand, suitable for gently petting a cat with the palm down. Keep the same warm peach, rounded stylized mobile game 3D clay look, compact geometry, frosted skin texture, and diagonal composition. The viewer sees the BACK OF THE HAND: small visible natural pale fingernails on the four fingers and thumbnail, softly rounded knuckles, no palm crease, palm completely facing away from camera. The fingers point up and slightly to the left, the wrist is at the bottom right; mirror the thumb side naturally when the hand is turned over. One single whole hand, four fingers and one thumb, short smooth wrist, softly lit from upper left, with exact transparent background outside the silhouette, ample clean transparent padding, use a proper alpha channel, no background color, no ground shadow, no lettering or other objects. Clearly readable as a back-of-hand cursor even at 48px.

**모찌 걷기**

> Use case: stylized-concept. Create a production 2×2 transparent sprite atlas with FOUR consecutive walking keyframes of the SAME original orange-and-cream British Shorthair kitten Mochi from the two reference images. Preserve the character's round substantial head, short ears, warm marmalade tabby fur markings, ivory bib and paws, short plush legs and thick ringed tail. All four kittens face EXACTLY SCREEN RIGHT in a strict eye-level side view, full-body standing locomotion, no perspective change. All four cells must use the identical camera, body proportions, light, orientation, body length, head height, tail silhouette, crop, scale and ground baseline, with blank margins between cells. Body centered and nearly rigid between frames; the only strong differences are the paw and lower leg placement. Tail softly angled rearward and up in all poses. TOP LEFT: right-facing walking long CONTACT stride, near forepaw plants forward and near hindpaw stretches back, far limbs offset. TOP RIGHT: near foreleg under chest, near hindpaw lifts and sweeps past far hindpaw, passing pose; body evenly balanced. BOTTOM LEFT: opposite long CONTACT stride, near forepaw back and near hindpaw forward, far limbs offset. BOTTOM RIGHT: opposite PASSING pose, near forepaw lifted and tucked as it steps forward, near hindpaw planted under body. Four anatomically plausible paws only, clear gap between near and far legs, cat WALKING gracefully, not sitting, not crouching, not running or flying. Camera sees the cute side cheek and one calm brown eye. Use the same softly lit plush 3D cartoon game material and honey fur color as the references, gentle warm light from top left. Ground line must be implied by the paws, NO actual ground, no shadows outside the silhouette, no logos, no guide lines or writing, no collars, no props, absolutely transparent between and around the four frames. 1:1 square output with exactly two rows and two columns.

</details>


### 쉬는 자세 이미지

식빵 굽기와 눕기는 각 고양이의 걷기·앉기 그림을 부위별로 잘라 합성했다. 샴과 회색 고양이의 엉덩이 자세는 모찌 그림의 색을 바꿔 만들었다. 꼬리는 끝으로 갈수록 휘는 모습 24장을 가로로 이어 붙여 몸과 나눠 저장했다.

### 미니게임 카드 이미지

게임에 등장하는 고양이, 손, 츄르를 재사용해 각 모드를 표현했다. 카드에 넣은 발자국, 타이머, 트로피 등의 입체 일러스트는 Microsoft Fluent Emoji의 3D 에셋이다. 츄르 먹기에서 떨어지는 물고기도 같은 그림을 쓴다. 원본 PNG는 투명도를 유지하는 WebP로 변환했다. [일러스트 원본](https://github.com/microsoft/fluentui-emoji/tree/1ffb34c752ecf5d402f04cfb4b392c77f57c54bc/assets) · [MIT 라이선스](src/assets/catalog/props/LICENSE.txt)

카드 배경 8종은 Kenney의 CC0 3D 모델을 배치해 WebP로 렌더링했다. [Furniture Kit](https://kenney.nl/assets/furniture-kit) · [Nature Kit](https://kenney.nl/assets/nature-kit) · [Food Kit](https://kenney.nl/assets/food-kit)

### 기술 스택

| 분류 | 사용 기술 | 역할 |
| --- | --- | --- |
| Frontend | JavaScript, React, Vite, CSS | 시작·게임·결과·랭킹 화면, 모바일 입력, 애니메이션 |
| Backend | Node.js, Express | 게임 티켓, 닉네임 기록, 랭킹 API |
| Database | SQLite 기본, MySQL 선택 | 한 판씩 점수와 시작·종료 시각 저장 |
| Realtime | HTTP 상태 스트림과 입력 요청 | 방 상태, 손 위치, 판정, 점수 동기화 |
| Deployment | Railway | 초기 배포 구상 |

### 폴더 구조

```text
26w-w1-c2-09/
├── src/
│   ├── client/              # 화면, 배경 선택, 스타일
│   ├── game/                # 게임 판정, 점수, 걷기와 방향 전환
│   ├── assets/              # 배경, 모찌 포즈·꼬리·앞발, 손등 커서
│   └── server/              # Express API, SQLite·MySQL 스키마
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

---

## 6. 사용 예시

### 혼자 하기

1. 닉네임을 입력하고 배경을 선택한다.
2. 모찌를 누른 채 따라간다. 1단계에서 실제 짜증 신호가 3초에 나왔다면, 연속으로 쓰다듬은 3초 동안 30점을 얻는다.
3. 신호가 나온 뒤 0.85초 더 쓰다듬어 16점을 얻고 손을 뗀다.
4. 돌아보기 0.15초 전에 손을 뗐으므로 30점 보너스를 받는다. 합계 76점으로 2단계에 올라간다.
5. 다음 단계에서 0.7초만 쓰다듬고 안전하게 손을 뗐다면 76점을 유지한 채 같은 단계를 다시 한다.
6. 모찌가 돌아볼 때 손이 닿아 있으면 판이 끝난다. 결과 화면에서 이번 점수, 내 최고 기록, 저장 상태를 확인한다.

### API 호출

개발 서버에서 닉네임으로 게임을 시작하고, 브라우저에 해당하는 플레이어 기록과 랭킹을 조회하는 예시다.

```bash
base_url='http://127.0.0.1:5173'
cookie_jar="$(mktemp)"

curl -sS -c "$cookie_jar" -H 'Content-Type: application/json' \
  -d '{"nickname":"모찌집사"}' "$base_url/api/nickname/games"
curl -sS -b "$cookie_jar" "$base_url/api/nickname/me"
curl -sS "$base_url/api/rankings?catId=1"

rm "$cookie_jar"
```

---

## 7. 사전 요구사항

| 항목 | 버전 또는 조건 | 확인 방법 |
| --- | --- | --- |
| Node.js | 22.13 이상인 22.x 또는 24 이상 | `node -v` |
| npm | Node.js와 함께 설치 | `npm -v` |
| MySQL | MySQL로 실행할 때 준비 | `mysql --version` |
| Git | 저장소를 내려받을 때 사용 | `git --version` |
| 브라우저 | 마우스 또는 터치 입력을 지원하는 최신 브라우저 | — |

## 8. 개발 문서

### 팀원

초기 역할 분담을 기록한다.

| 이름 | 학교 | GitHub | 역할 |
| --- | --- | --- | --- |
| 박영훈 | 서울대학교 | zerohoon123 | 프론트엔드: 게임 화면, 애니메이션, 소리 |
| 김채민 | 부산대학교 | chaemin0327 | 백엔드: 로그인, DB, API, 랭킹 |

규칙과 난이도 조정, 테스트, 배포는 함께 한다.

### 예상 사용자

쉬는 시간에 가볍게 웃고 싶은 캠프 참가자와 대학생, 고양이를 좋아하지만 키우지는 못하는 사람

### 개발 일정

프로젝트 시작 시 세운 7일 계획이다.

| 날짜 | 목표 |
| --- | --- |
| Day 1 | 규칙 확정, 모찌·거실에서 한 판짜리 시제품 제작, 빈 프로젝트 배포 |
| Day 2 | 쓰다듬기·신호·들킴 판정, 단계 통과·재시도 구현 / 로그인과 DB 테이블 생성 |
| Day 3 | 단계별 난이도와 가짜 신호, 첫 판 안내, 브라우저 최고 기록 / 게임 시작·종료와 랭킹 조회 API |
| Day 4 | 화면과 API 연결, 비로그인 시작·결과·다시 하기와 로그인 후 시작한 판의 기록 저장·모찌 랭킹까지 검증하여 MVP 완성 |
| Day 5 | 부가 기능으로 고양이 3마리·공간 3곳의 선택 화면, 고양이별 랭킹 탭, 방해요소 추가 |
| Day 6 | 5명 이상 테스트, 모바일 조작과 난이도 조정, 여유가 있으면 1:1 대결 |
| Day 7 | 보안과 모바일 점검, 최종 배포, 시연 준비, 회고 작성 |

### 서비스 구조 (IA)

```mermaid
flowchart TD
  A["게임 목록"] -->|게임 선택| I["게임별 화면 · 설명, 닉네임, 배경 선택"]
  I -->|게임 시작| G["게임 · 모찌 쓰다듬기"]
  A --> R["전체 랭킹"]
  A --> H["게임 방법"]
  G -->|단계 통과 또는 재시도| G
  G -->|들킴| E["결과 · 점수 저장과 최고 기록"]
  E -->|다시 하기| G
  E -->|시작 화면| I
  E -->|랭킹 보기| R
  R --> A
```

### 페이지별 화면 설계

| 페이지 | 주요 UI 요소 | 사용자 행동 | 비고 |
| --- | --- | --- | --- |
| 게임 목록 | 게임 카드 | 카드를 눌러 게임별 화면을 연다. | — |
| 게임별 화면 | 게임 그림과 제목, 설명, 닉네임, 배경 선택, 상위 5판 | 설명을 보고 닉네임을 입력해 시작하거나 랭킹을 확인한다. | 하얀 침실·숲·카페·선룸·달빛 방 |
| 게임 | 걷는 모찌, 손등 커서, 단계·점수, 💢, **보너스!** | 모찌를 누른 채 따라가고 돌아보기 전에 손을 뗀다. | 포인터가 모찌에서 벗어나면 득점이 멈춘다. |
| 결과 | 이번 점수, 내 최고 기록, 저장 상태 | 다시 하거나 시작 화면·랭킹으로 돌아간다. | 저장 실패 시 재시도 가능 |
| 랭킹 | 닉네임, 날짜·시간, 점수 | 모드를 선택하고 상위 20판을 조회한다. | 역할별 모드는 역할을 선택한다. |

### DB 스키마

```mermaid
erDiagram
  nickname_games {
    int id PK
    string player_id
    string nickname
    int score
    int stage
    datetime started_at
    datetime ended_at
  }
  cats {
    int id PK
    string name
  }
  spaces {
    int id PK
    string name
    string image_key
  }
```

| 테이블 | 설명 |
| --- | --- |
| `nickname_games` | 판 ID, 플레이어 ID, 닉네임, 점수, 도달 단계, 시작·종료 시각 |
| `cats` | 모찌 기본 데이터 |
| `spaces` | 기본 공간 데이터 |

랭킹은 `nickname_games`에서 종료 시각이 있는 판을 조회한다. 게임별 화면의 배경 선택은 [`src/client/backgrounds.js`](src/client/backgrounds.js)에서 관리한다.

전체 테이블 정의는 [SQLite 스키마](src/server/schema.sqlite.sql)와 [MySQL 스키마](src/server/schema.mysql.sql)를 참고한다.

### API 문서

| Method | Endpoint | 설명 | 요청 | 응답 |
| --- | --- | --- | --- | --- |
| GET | `/api/nickname/me?mode=classic` | 브라우저의 최근 닉네임과 모드별 최고 기록 | 플레이어 쿠키, `mode` | `{ nickname, bestScore }` 또는 `204` |
| POST | `/api/nickname/games` | 게임 시작 | `{ nickname, mode }` | `201`, `{ gameId, ticket, nickname, bestScore }`와 플레이어 쿠키 |
| PUT | `/api/nickname/games/:id` | 게임 종료와 기록 저장 | `{ score, stage, ticket }` | `{ score, stage, bestScore }` |
| GET | `/api/rankings?mode=classic` | 미니게임별 상위 20판 조회 | `mode`, 역할별 모드에는 `division` | `[{ id, rank, nickname, score, endedAt }]` |
| GET | `/api/cats` | 모찌 기본 정보 | — | 고양이 정보 배열 |
| GET | `/api/spaces` | 기본 공간 정보 | — | 공간 정보 배열 |

- `400`은 입력 형식이나 점수 범위 오류다.
- `403`은 유효하지 않은 저장 티켓이나 요청 출처를 뜻한다.
- `404`는 요청한 주소나 게임을 찾을 수 없는 경우다.
- `409`는 이미 확정된 게임에 다른 점수나 단계를 제출한 경우다.

### 실시간 대결 API

| 경로 | 방식 | 내용 |
| --- | --- | --- |
| `/api/rooms` | POST | 방 만들기, 참가자 토큰 발급 |
| `/api/rooms/:code/join` | POST | 초대 코드로 참가 |
| `/api/rooms/:code/events` | GET | 줄 단위 JSON으로 방 상태, 점수, 최종 결과 전송 |
| `/api/rooms/:code/command` | POST | 시작, 색 선택, 고양이 역할 넘기기, 신호 등 |
| `/api/rooms/:code/input` | POST | 정규화한 손 또는 이동 위치와 이번 판의 입력 순서 전송 |

방에 참가하면 발급된 토큰으로 상태 구독과 입력을 인증한다. 서버는 공통 좌표계에서 닿았는지와 점수를 판정하고, 진행 중인 판의 상태를 초당 20회 전송한다.

### 보안

- 플레이어 식별 쿠키에는 `HttpOnly`와 `SameSite=Lax`가 적용된다.
- 서버는 게임 저장 티켓의 판 ID와 플레이어 ID를 확인하고, 게임 소유자와 제출된 점수·단계의 범위를 검증한다.
- SQL 요청 값은 자리표시자를 사용해 전달한다.
- 싱글 플레이는 브라우저에서 판정한 결과를 제출하며, 서버는 경과 시간을 기준으로 가능한 기록의 범위를 확인한다.
- 실제 환경 변수 값과 로컬 DB는 저장소의 제외 설정으로 관리한다.

### 배포 결과물

- **서비스 URL** · 배포 후 기록
- **시연 영상** · 선택

### 회고 (KPT)

> KPT 방법론 참고
>

**Keep — 잘 된 점, 다음에도 유지할 것**

-

**Problem — 아쉬웠던 점, 개선이 필요한 것**

-

**Try — 다음번에 시도해볼 것**

-

**팀원별 소감**

- 박영훈:
- 김채민:
