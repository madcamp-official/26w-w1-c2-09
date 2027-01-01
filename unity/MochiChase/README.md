# 모찌 술래잡기

3인칭 시점으로 거실을 돌아다니며 고양이 모찌를 쫓는 1인용 웹 미니게임입니다. 모찌가 숨을 고르는 틈에 가까이 다가가 쓰다듬고, 60초 동안 최대한 오래 쓰다듬어 점수를 모으세요.

## 바로 플레이하기

저장소 루트에서 아래 명령을 실행하세요. Node.js는 22.13 이상인 22.x 또는 24 이상이 필요합니다.

```bash
npm ci
npm run dev
```

PC 브라우저에서 [localhost:5173](http://127.0.0.1:5173/)을 열고 **혼자 하기 → 모찌 술래잡기**를 선택하세요. 카드에서 바로 시작하며, 3초 준비 시간이 지나면 60초 라운드가 시작됩니다. Unity Web 빌드는 저장소에 포함되어 있어 플레이할 때 Unity Editor를 설치할 필요가 없습니다.

## 조작과 규칙

| 입력 | 동작 |
| --- | --- |
| 방향키 | 카메라 기준으로 앞뒤와 좌우로 이동 |
| 우클릭 드래그 또는 트랙패드 두 손가락 드래그 | 3인칭 카메라 회전 |
| Space 누르고 있기 | 모찌가 숨을 고를 때 가까이서 멈춘 채 쓰다듬기 |
| Esc | 일시정지 |
| Enter | 일시정지 중 이어 하기, 결과 화면에서 다시 시작 |

- 모찌는 집사가 가까워지면 거실을 돌아 달아납니다. 화면 밖으로 나가면 가장자리의 화살표를, 숨을 고르면 노란 표시를 따라가세요.
- 모찌가 숨을 고를 때 **1.2m 이내**에 다가가 멈추고 Space를 새로 누르세요. 가구가 사이를 가리고 있으면 쓰다듬을 수 없습니다. 모찌가 달아난 뒤 다시 쓰다듬으려면 Space를 뗐다가 누르세요.
- **점수 = 실제로 쓰다듬은 누적 시간(초) × 10**. 예를 들어 여러 번에 걸쳐 총 3.5초를 쓰다듬으면 35점입니다. 한 번의 쓰다듬기에 정해진 최소·최대 시간은 없습니다.
- 60초가 지나면 결과 화면에 누적 시간과 점수가 표시됩니다. 이 모드의 점수는 웹 랭킹에 올라가지 않습니다. 게임 화면에서 포커스를 잃거나 탭을 바꾸면 일시정지합니다.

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

## 배포하기

저장소 루트에서 `npm run build`로 사이트를 빌드하고 `npm start`로 운영 서버를 실행합니다. 기본 주소는 [localhost:3000](http://127.0.0.1:3000/)입니다. 카드에서 게임이 열리는지 확인한 뒤 배포하세요.

Railway의 빌드 명령은 `npm ci --include=dev && npm run build`, 시작 명령은 `npm start`입니다. `NODE_ENV=production`을 지정하면 32자 이상의 무작위 `JWT_SECRET`도 설정해야 합니다. Vite가 커밋된 `public/mochi-chase/`를 `dist/mochi-chase/`로 복사하고, Unity 로더가 Brotli로 압축된 파일을 해제합니다. Railway에서 Unity를 따로 빌드하지 않습니다.

카드에 **Unity Web 빌드가 필요해요**가 표시되면 사용 중인 브랜치에 `public/mochi-chase/build.json`과 `public/mochi-chase/Build/`가 있는지 확인하세요. 쓰담쓰담 전체 환경 변수와 운영 절차는 [저장소 README](../../README.md#railway-배포와-모찌-술래잡기-web-빌드)를 참고하세요.
