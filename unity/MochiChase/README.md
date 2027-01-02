# 모찌나가요 Unity 게임

## 모찌 술래잡기

3인칭 시점으로 거실을 돌아다니는 웹 미니게임입니다. 혼자 하기에서는 60초 동안 모찌에게 닿을 때마다 10점을 받습니다. 함께하기에서는 두 사람이 모찌와 집사를 맡아 술래잡기를 합니다.

## 바로 플레이하기

저장소 루트에서 아래 명령을 실행하세요. Node.js는 22.13 이상인 22.x 또는 24 이상이 필요합니다.

```bash
npm ci
npm run dev
```

PC 브라우저에서 [localhost:5173](http://127.0.0.1:5173/)을 열고 **혼자 하기 → 모찌 술래잡기 → 게임 시작**을 선택하세요. 3초 준비 시간이 지나면 60초 라운드가 시작됩니다. Unity Web 빌드는 저장소에 포함되어 있어 플레이할 때 Unity Editor를 설치할 필요가 없습니다.

## 혼자 하기 조작과 규칙

| 입력 | 동작 |
| --- | --- |
| 방향키 | 카메라 기준으로 앞뒤와 좌우로 이동 |
| Shift + 방향키 | 체력을 소모해 1.5배 속도로 달리기. Shift를 떼면 체력이 서서히 찹니다. |
| 우클릭 드래그 또는 트랙패드 두 손가락 드래그 | 주변을 잠깐 둘러보기 |
| Space | 점프 |
| Esc | 일시정지 |
| Enter | 일시정지 중 이어 하기, 결과 화면에서 다시 시작 |

- 카메라는 모찌 방향으로 천천히 돌아갑니다. 시점을 직접 움직이면 잠시 뒤 다시 자동으로 따라갑니다.
- 모찌는 집사가 가까워지면 거실을 돌아 달아납니다. 화면 밖으로 나가면 가장자리의 화살표를, 숨을 고르면 노란 표시를 따라가세요.
- 모찌에게 닿으면 **10점**을 받습니다. 떨어진 뒤 다시 닿으면 새로 점수를 받습니다. 가구가 사이에 있거나 점프로 높이 차이가 크면 접촉으로 판정하지 않습니다.
- 60초가 지나면 결과 화면에 점수가 표시됩니다. 이 모드의 점수는 웹 랭킹에 올라가지 않습니다. 게임 화면에서 포커스를 잃거나 탭을 바꾸면 일시정지합니다.

## 함께하기 조작과 규칙

**함께하기 → 모찌 술래잡기**에서 방을 만들고 초대 링크나 6자리 코드를 공유하세요. 방장이 고양이를 맡으며, 대기실에서 상대에게 고양이 역할을 넘길 수 있습니다. 두 브라우저에서 Unity 로딩이 끝나면 3초 카운트다운이 시작됩니다.

- 두 역할 모두 방향키로 이동합니다. 각자의 카메라는 상대가 있는 방향으로 천천히 돌아갑니다.
- 두 역할 모두 Shift를 누르고 이동하면 체력을 쓰며 1.5배 빠르게 달립니다. 체력이 가득 차면 약 3초 달릴 수 있고 Shift를 떼면 약 6초에 걸쳐 완전히 회복됩니다.
- 집사가 모찌에게 직접 닿으면 잡기에 성공해 그 라운드가 바로 끝납니다. 두 역할 모두 Space로 점프합니다. 모찌는 60초 동안 잡히지 않으면 해당 라운드에서 이깁니다.
- 첫 라운드 결과에서 **역할 바꿔 2라운드 시작**을 누르면 역할을 교대합니다. 두 사람 모두 잡았으면 더 빠른 사람이, 한 사람만 잡았으면 그 사람이 대결에서 이깁니다. 둘 다 놓치거나 포획 시간이 같으면 무승부입니다.
- 최종 결과에서 두 사람 모두 **재대결**을 누르면 같은 방에서 역할 교대전을 새로 시작합니다.
- Esc는 내 조작만 멈추고, Enter는 조작을 재개합니다. 경기 시간과 결과는 같은 방의 Express 서버가 관리합니다.

## 휴대폰 조작

- 화면 아래 조이스틱으로 이동합니다. 조이스틱을 바깥쪽까지 밀면 체력을 소모하며 달립니다.
- 경기 화면을 손가락으로 밀어 주변을 잠깐 둘러볼 수 있습니다. 손을 떼면 시점이 다시 상대를 따라갑니다.
- 화면의 **점프** 버튼은 PC의 Space와 같습니다.

## Unity에서 수정하기

1. Unity Hub에서 `unity/MochiChase`를 Unity **6.3 LTS (`6000.3.31f1`)**로 엽니다. 웹으로 내보내려면 해당 Editor에 **Web Build Support** 모듈을 설치하세요.
2. `Assets/LivingRoom.unity`를 열고 **Play**를 누릅니다. 거실 배치나 가구 충돌을 변경했다면 Play 모드에서 `Mochi Chase` 오브젝트의 `Mochi Chase Game` 컴포넌트 메뉴를 열고 **Verify all Mochi paths in Play mode**를 실행해 Console에서 8개 목적지 사이 경로와 코너 높이를 확인할 수 있습니다.
3. **Mochi Chase → Build for Sseudam Web**을 실행합니다. 저장소의 `public/mochi-chase/`가 갱신되면 Unity 소스와 Web 산출물을 함께 커밋하세요.

| 파일 | 역할 |
| --- | --- |
| [`MochiChaseGame.cs`](Assets/MochiChaseGame.cs) | 라운드, 모찌의 이동 상태, 접촉 판정, 점수 및 방향 표시 |
| [`ChaseRoom.cs`](Assets/ChaseRoom.cs) | 거실과 가구, 충돌, 모찌 이동에 사용하는 NavMesh |
| [`ChaseCamera.cs`](Assets/ChaseCamera.cs) | 3인칭 시점 회전과 벽 근처 카메라 처리 |
| [`MochiChaseBuild.cs`](Assets/Editor/MochiChaseBuild.cs) | 압축 Web 빌드 생성 및 이전 산출물 교체 |
| [`MochiChase.jsx`](../../src/client/MochiChase.jsx) | 모찌나가요 안에서 Unity 플레이 화면 연결 |
| [`partyChase.js`](../../src/game/partyChase.js) | 함께하기 이동 충돌과 잡기·시간 초과 승패를 서버에서 판정 |

## 모찌나가요 마을

Unity Hub에서 이 프로젝트를 **Unity 6.3 LTS (`6000.3.31f1`)**로 연 뒤 [구름길 씬](Assets/Skytrail/Skytrail.unity)을 열고 **Play**를 누른다. Web Build Support가 설치된 환경에서 **Mochi Chase → Build for Sseudam Web**을 실행하면 두 게임을 포함한 빌드가 `public/mochi-chase/`에 생성된다. 모찌나가요에서 **혼자 하기 → 모찌나가요 마을**로 실행한다.

| 파일 | 구현 |
| --- | --- |
| [SkytrailGame.cs](Assets/Skytrail/SkytrailGame.cs) | 고양이 방향을 따라가는 카메라, 방향키 회전 속도, 이동과 점프, 충돌, 하트, 체크포인트 |
| [SkytrailRoute.cs](Assets/Skytrail/SkytrailRoute.cs) | 블록 발판, 숨은 츄르 갈림길, 숫자 발판, 수집품과 결승점 |
| [SkytrailHud.cs](Assets/Skytrail/SkytrailHud.cs) | 하트, 목표 추적, 퀘스트 일지, 피해 피드백, 재시도와 완주 화면 |
| [SkytrailWorld.cs](Assets/Skytrail/SkytrailWorld.cs) | 광장과 다섯 지역, 순환 연결로, 퀘스트 안내소, 상점과 표적장 |
| [SkytrailTerrain.cs](Assets/Skytrail/SkytrailTerrain.cs) | 산과 강이 이어진 블록 지형, 해변, 바다 경계와 지도 지형 색 |
| [SkytrailAdventure.cs](Assets/Skytrail/SkytrailAdventure.cs) | 지역 발견과 빠른 이동, 퀘스트 수락·결과 처리, 구매와 장착, 응원권 효과 |
| [SkytrailWorldHud.cs](Assets/Skytrail/SkytrailWorldHud.cs) | 상단 지도, 큰 지도, 퀘스트 수락창, 상점과 가방 |
| [SkytrailWallet.cs](Assets/Skytrail/SkytrailWallet.cs) | 서버에 보낼 진행 기록, 구름길 체크포인트, 기존 브라우저 저장 가져오기 |
| [SkytrailPark.cs](Assets/Skytrail/SkytrailPark.cs) | 동시 접속 고양이와 인사, 게임방 코인 보관과 정산, 하트 |
| [SkytrailQuest.jsx](../../src/client/SkytrailQuest.jsx) | 제한시간 없이 플레이하는 점수 퀘스트, 목표 달성 결과와 마을 복귀 |
| [WebGL 템플릿](Assets/WebGLTemplates/MochiChase/index.html) | Unity 게임 로딩, 키보드 포커스, 모바일 조이스틱·점프·시점 입력 |

화면 UI에는 프로젝트에서 사용 중인 IMGUI를 썼고, 고양이 이동과 점프는 CharacterController로 처리했다. [Unity IMGUI 컨트롤](https://docs.unity.com/en-us/engine/6000.3/manual/uitoolkits/ui-imgui/gui-controls) · [Unity CharacterController.Move](https://docs.unity.com/en-us/engine/6000.3/script-reference/unityengine/charactercontroller/move)

PC와 모바일의 3인칭 이동 조작은 Poki의 게임 안내를 참고했다. [Going Up Cat Runner 3D 조작 안내](https://poki.com/kr/g/going-up-cat-runner-3d)

### 실행 환경

Unity Editor의 Play로 블록 마을, 지역 지도, 과녁 놀이터와 구름길 퀘스트를 실행한다. 츄르 먹기·물 피하기·쓰다듬기와 실시간 협업·대결은 모찌나가요 웹에서 실행한다. 웹 서버는 마을 접속자와 두 명의 방을 관리하고, 방 엔진이 결과를 확정한 뒤 참가자의 Unity 세션에 전달한다. 진행 기록과 명예의 전당 등록은 닉네임으로 인증한 집사 계정에 저장된다.

웹 퀘스트와 결과 화면이 열려 있는 동안에도 마을 캔버스 크기를 유지한다. 마을을 다시 표시한 뒤 현재 퀘스트의 결과와 복귀 신호를 전달하며, Unity는 같은 결과를 한 번만 지갑에 반영한다.

### 검증

협업 보상과 대결 하트 차감은 함께하기 엔진의 라운드 결과를 사용한다. 하트와 코인은 Unity 저장 데이터에서 함께 갱신된다. 제안자와 수락자가 각자 건 코인은 지갑에 보관 상태로 기록된다. 서버가 게임 결과에 따라 반환·지급·차감하며, 성립하지 않은 판에서는 반환한다.

- Unity 플레이 모드에서 구름길 퀘스트 수락과 완주, 결과 중복 차단, 부활 시 코인 절반 차감을 검사했다.
- 과녁 장난감에서 시점과 모찌 위치가 고정된 상태로 좌우 키만 조준을 바꾸는지 확인했다. 과녁 세 개를 맞힌 참가자에게 코인 1개를 지급한다.
- 두 별도 브라우저에서 각자 코인 1개를 걸었다. 협업 성공 뒤 건 코인과 기본 보상 1개가 각 지갑에 들어오는 것을 확인했다. 서버에서 실패 차감과 시작 전 취소 반환도 검사했다.

## 배포하기

저장소 루트에서 `npm run build`로 사이트를 빌드하고 `npm start`로 운영 서버를 실행합니다. 기본 주소는 [localhost:3000](http://127.0.0.1:3000/)입니다. 두 Unity 카드에서 게임이 열리는지 확인한 뒤 배포하세요.

Railway의 빌드 명령은 `npm ci --include=dev && npm run build`, 시작 명령은 `npm start`입니다. `NODE_ENV=production`을 지정하면 32자 이상의 무작위 `JWT_SECRET`도 설정해야 합니다. Vite가 커밋된 `public/mochi-chase/`를 `dist/mochi-chase/`로 복사하고, Unity 로더가 Brotli로 압축된 파일을 해제합니다. Railway에서 Unity를 따로 빌드하지 않습니다.

카드에 **Unity Web 빌드가 필요해요**가 표시되면 사용 중인 브랜치에 `public/mochi-chase/build.json`과 `public/mochi-chase/Build/`가 있는지 확인하세요. 모찌나가요 전체 환경 변수와 운영 절차는 [저장소 README](../../README.md#railway-배포와-unity-web-빌드)를 참고하세요.
