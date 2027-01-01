# 모찌 술래잡기

3인칭 시점으로 거실을 돌아다니는 웹 미니게임입니다. 혼자 하기에서는 60초 동안 모찌를 쓰다듬은 시간만큼 점수를 모읍니다. 함께하기에서는 두 사람이 모찌와 집사를 맡아 술래잡기를 합니다.

## 바로 플레이하기

저장소 루트에서 아래 명령을 실행하세요. Node.js는 22.13 이상인 22.x 또는 24 이상이 필요합니다.

```bash
npm ci
npm run dev
```

PC 브라우저에서 [localhost:5173](http://127.0.0.1:5173/)을 열고 **혼자 하기 → 모찌 술래잡기**를 선택하세요. 카드에서 바로 시작하며, 3초 준비 시간이 지나면 60초 라운드가 시작됩니다. Unity Web 빌드는 저장소에 포함되어 있어 플레이할 때 Unity Editor를 설치할 필요가 없습니다.

## 혼자 하기 조작과 규칙

| 입력 | 동작 |
| --- | --- |
| 방향키 | 카메라 기준으로 앞뒤와 좌우로 이동 |
| Shift + 방향키 | 체력을 소모해 1.5배 속도로 달리기. Shift를 떼면 체력이 서서히 찹니다. |
| 우클릭 드래그 또는 트랙패드 두 손가락 드래그 | 3인칭 카메라 회전 |
| Space 누르고 있기 | 모찌가 숨을 고를 때 가까이서 멈춘 채 쓰다듬기 |
| Esc | 일시정지 |
| Enter | 일시정지 중 이어 하기, 결과 화면에서 다시 시작 |

- 모찌는 집사가 가까워지면 거실을 돌아 달아납니다. 화면 밖으로 나가면 가장자리의 화살표를, 숨을 고르면 노란 표시를 따라가세요.
- 모찌가 숨을 고를 때 **1.2m 이내**에 다가가 멈추고 Space를 새로 누르세요. 가구가 사이를 가리고 있으면 쓰다듬을 수 없습니다. 모찌가 달아난 뒤 다시 쓰다듬으려면 Space를 뗐다가 누르세요.
- **점수 = 실제로 쓰다듬은 누적 시간(초) × 10**. 예를 들어 여러 번에 걸쳐 총 3.5초를 쓰다듬으면 35점입니다. 한 번의 쓰다듬기에 정해진 최소·최대 시간은 없습니다.
- 60초가 지나면 결과 화면에 누적 시간과 점수가 표시됩니다. 이 모드의 점수는 웹 랭킹에 올라가지 않습니다. 게임 화면에서 포커스를 잃거나 탭을 바꾸면 일시정지합니다.

## 함께하기 조작과 규칙

**함께하기 → 모찌 술래잡기**에서 방을 만들고 초대 링크나 6자리 코드를 공유하세요. 방장이 고양이를 맡으며, 대기실에서 상대에게 고양이 역할을 넘길 수 있습니다. 두 브라우저에서 Unity 로딩이 끝나면 3초 카운트다운이 시작됩니다.

- 두 역할 모두 방향키로 이동하고, 우클릭 드래그나 트랙패드 두 손가락으로 각자 시점을 돌립니다.
- 두 역할 모두 Shift를 누르고 이동하면 체력을 쓰며 1.5배 빠르게 달립니다. 체력이 가득 차면 약 3초 달릴 수 있고 Shift를 떼면 약 6초에 걸쳐 완전히 회복됩니다.
- 집사가 가구에 가로막히지 않은 **1.2m 이내**에서 멈추고 Space를 새로 누르면 잡기에 성공해 즉시 이깁니다. 모찌는 60초 동안 잡히지 않으면 이깁니다.
- Esc는 내 조작만 멈추고, Enter는 조작을 재개합니다. 경기 시간과 결과는 같은 방의 Express 서버가 관리합니다.

## Unity에서 수정하기

1. Unity Hub에서 `unity/MochiChase`를 Unity **6.3 LTS (`6000.3.31f1`)**로 엽니다. 웹으로 내보내려면 해당 Editor에 **Web Build Support** 모듈을 설치하세요.
2. `Assets/LivingRoom.unity`를 열고 **Play**를 누릅니다. 거실 배치나 가구 충돌을 변경했다면 Play 모드에서 `Mochi Chase` 오브젝트의 `Mochi Chase Game` 컴포넌트 메뉴를 열고 **Verify all Mochi paths in Play mode**를 실행해 Console에서 8개 목적지 사이 경로와 코너 높이를 확인할 수 있습니다.
3. **Mochi Chase → Build for Sseudam Web**을 실행합니다. 저장소의 `public/mochi-chase/`가 갱신되면 Unity 소스와 Web 산출물을 함께 커밋하세요.

| 파일 | 역할 |
| --- | --- |
| [`MochiChaseGame.cs`](Assets/MochiChaseGame.cs) | 라운드, 모찌의 이동 상태, 쓰다듬기 판정, 점수 및 방향 표시 |
| [`ChaseRoom.cs`](Assets/ChaseRoom.cs) | 거실과 가구, 충돌, 모찌 이동에 사용하는 NavMesh |
| [`ChaseCamera.cs`](Assets/ChaseCamera.cs) | 3인칭 시점 회전과 벽 근처 카메라 처리 |
| [`MochiChaseBuild.cs`](Assets/Editor/MochiChaseBuild.cs) | 압축 Web 빌드 생성 및 이전 산출물 교체 |
| [`MochiChase.jsx`](../../src/client/MochiChase.jsx) | 쓰담쓰담 안에서 Unity 플레이 화면 연결 |
| [`partyChase.js`](../../src/game/partyChase.js) | 함께하기 이동 충돌과 잡기·시간 초과 승패를 서버에서 판정 |

## 배포하기

저장소 루트에서 `npm run build`로 사이트를 빌드하고 `npm start`로 운영 서버를 실행합니다. 기본 주소는 [localhost:3000](http://127.0.0.1:3000/)입니다. 카드에서 게임이 열리는지 확인한 뒤 배포하세요.

Railway의 빌드 명령은 `npm ci --include=dev && npm run build`, 시작 명령은 `npm start`입니다. `NODE_ENV=production`을 지정하면 32자 이상의 무작위 `JWT_SECRET`도 설정해야 합니다. Vite가 커밋된 `public/mochi-chase/`를 `dist/mochi-chase/`로 복사하고, Unity 로더가 Brotli로 압축된 파일을 해제합니다. Railway에서 Unity를 따로 빌드하지 않습니다.

카드에 **Unity Web 빌드가 필요해요**가 표시되면 사용 중인 브랜치에 `public/mochi-chase/build.json`과 `public/mochi-chase/Build/`가 있는지 확인하세요. 쓰담쓰담 전체 환경 변수와 운영 절차는 [저장소 README](../../README.md#railway-배포와-모찌-술래잡기-web-빌드)를 참고하세요.
