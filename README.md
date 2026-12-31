# 쓰담쓰담

> 모찌가 돌아보기 전에 손을 떼세요. 들키면 끝입니다.

모찌를 오래 쓰다듬을수록 점수가 쌓이는 브라우저 게임입니다. 로그인 없이 닉네임만 입력하면 시작하고, 기록은 닉네임과 날짜·시간으로 남습니다. 마우스나 터치로 움직이는 모찌를 길게 누른 채 따라가세요.

## 실행

Node.js 22.13 이상 또는 Node.js 24 LTS가 필요합니다.

```sh
npm install
npm run dev
```

브라우저에서 [http://127.0.0.1:5173](http://127.0.0.1:5173)을 엽니다. 같은 Wi-Fi의 휴대폰에서 확인하려면 `npm run dev -- --host 0.0.0.0`으로 실행하고 PC의 IP 주소로 접속합니다.

```sh
npm run build
npm start
```

배포용 Express 서버의 기본 주소는 [http://127.0.0.1:3000](http://127.0.0.1:3000)입니다. 외부에 바인딩하는 환경에서 `HOST=0.0.0.0`을 지정할 수 있습니다.

## 게임 규칙

- 각 단계는 모찌를 처음 누르면 시작합니다. 손을 떼도 타이머는 흐르고, 다시 누르면 쓰다듬은 시간이 합산됩니다.
- 모찌는 좌우로 걸어 다니며 방향이 바뀌면 이동할 쪽으로 몸을 돌립니다. 단계가 오를수록 더 넓고 빠르게 걷습니다. 누르고 있어도 손이 모찌에서 벗어나면 점수가 쌓이지 않고, 다시 모찌 위로 오면 이어서 쌓입니다.
- 평소에는 쓰다듬기 0.1초마다 1점, 실제 짜증 신호가 나온 뒤에는 0.1초마다 2점입니다. 3단계부터 가짜 신호가 나올 수 있습니다.
- 짜증 신호(💢)부터 돌아보기까지는 1단계 1초이며, 단계가 올라갈 때마다 직전 단계보다 10% 짧아집니다. 2단계는 0.9초, 3단계는 0.81초입니다.
- 모찌가 돌아보기 전에 손을 떼고 누적 1초 이상 쓰다듬었으면 다음 단계로 넘어갑니다.
- 단계를 통과할 때 손을 뗀 순간부터 모찌가 돌아볼 때까지 남은 시간이 0.1초 이하면 40점, 0.2초 이하면 30점, 0.3초 이하면 20점의 아슬아슬 보너스를 얻습니다.
- 손을 뗐지만 누적 1초를 채우지 못했다면 이번 시도의 점수와 시간만 초기화하고 같은 단계를 다시 합니다. 이미 통과한 단계의 점수는 유지합니다.
- 돌아보는 시각에 손이 모찌 위에 있으면 게임이 끝납니다. 이전 단계의 점수와 이번 시도에서 모은 점수를 합산합니다.
- 닉네임을 입력하고 게임을 시작하면 완료한 판의 점수를 날짜·시간과 함께 DB에 저장합니다. 랭킹은 한 판씩 닉네임과 기록 날짜·시간을 보여 주며, 시작 화면에는 상위 5개, 전체 랭킹에는 상위 20개가 표시됩니다.
- 같은 브라우저에서 다시 열면 마지막으로 사용한 닉네임이 입력됩니다.

## 데이터베이스

기본 실행은 별도 DB 설치 없이 SQLite를 사용합니다. DB와 로컬 서명용 키는 기본적으로 `data/`에 처음 실행할 때 생성됩니다. 모든 플레이는 `nickname_games`에 닉네임, 점수, 시작·종료 시각으로 저장됩니다.

MySQL을 사용하려면 빈 데이터베이스를 먼저 만들고, `.env.example`을 복사한 `.env`에 `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, 무작위 `JWT_SECRET`(32자 이상)을 설정합니다. 서버가 MVP에 필요한 테이블을 생성합니다. 운영 환경에서 HTTPS로 서비스할 때 `COOKIE_SECURE=true`를 사용할 수 있습니다.

랭킹은 게임 저장 티켓과 가능한 점수 범위를 서버에서 확인합니다. 싱글 플레이는 브라우저의 판정 결과를 제출하는 구조입니다.

## 소스

| 경로 | 내용 |
| --- | --- |
| `src/client/` | 플레이·결과·랭킹 화면과 애니메이션 |
| `src/game/engine.js` | 쓰다듬기, 타이밍, 점수, 판정, 단계 상태 |
| `src/game/walk.js` | 모찌의 좌우 이동, 방향 전환, 이동 거리에 따른 발동작 |
| `src/server/` | Express API와 SQLite·MySQL 스키마 |
| `src/assets/` | 배경(거실, 하얀 침실), 모찌의 기본 포즈와 걷기 포즈, 손등 커서와 쓰다듬기 이미지 |

## 이미지

거실, 모찌 포즈, 손등은 내장 ImageGen으로 생성했고, 하얀 침실은 3D 장면을 코드로 작성해 렌더링했습니다. 배경은 시작 화면에서 고르며 `src/client/backgrounds.js`에 추가할 수 있습니다. [브리티시 쇼트헤어 참고 글](https://m.blog.naver.com/roundbri/221587352998)의 둥근 체형을 모찌의 외형에 참고했습니다. 모찌는 걷는 동안 이동 거리에 맞춰 네 가지 발동작을 반복하고, 손을 뗐는지 살필 때는 기존 돌아보기 포즈를 사용합니다. 모찌 위에서 커서는 손등으로 바뀌며, 누르면 손 이미지가 입력 위치를 따라 움직이면서 털을 쓸어 줍니다. 짜증 신호는 💢로 표시됩니다.

<details>
<summary>이미지 생성 프롬프트</summary>

**거실**

> Use case: stylized-concept. Create an original 16:10 landscape background plate for the cozy Korean browser game 쓰담쓰담, pure environment artwork. A beautifully detailed 3D cartoon living room for a virtual pet, like a tactile hand-crafted animated playset with soft bevels, honey oak, and cloth textures. Eye-level camera from across the room, roomy wide lens, gentle perspective. Lower 40% is uncluttered honey-oak floor with a large woven round light buttercream rug centered, on which a cat will later be composited. Upper left big rounded window with warm late-afternoon sun filtering through apricot curtains onto furniture, soft mint-green wall with simple painted trim, rounded sage fabric sofa anchored along the upper right, one muted coral cushion, plants, a wall shelf with a few books, small peach cat paw print picture. Rich warm natural lighting, radiant cream reflections, soft ambient shadows at contact points, visually legible well-balanced composition, premium 3D game art. Softer and cozier than a plastic render, colors teal-sage, pale warm yellow, honey wood and apricot. Maintain generous clear center and foreground for the character and HUD. Whole canvas is the room, no external frame, no cat, no people, no letters, no UI, no trademarks, no watermarks. This is a newly designed room.

**모찌**

> An actual transparent PNG 2x2 sprite atlas for an original adorable 3D orange-and-cream kitten called Mochi. Read precisely: exactly FOUR separate full-body poses of the SAME chubby short-legged kawaii marmalade kitten, one centered in each exactly equal quadrant. Each pose has same body scale, same ground baseline relative to its quadrant, ample transparent padding on all sides, clearly empty transparent gutters. Four poses must be contained entirely within their respective quadrants, nothing may cross a center line. Coat smooth warm honey-orange with darker subtle tabby stripes, cream underside and paws, large soft rounded head, small triangular ears, chunky curved tail, round black-brown eyes when visible. Art style is refined mobile-game 3D, round sculpted forms, gentle diffused warm light from upper left, no outlines. Top-left: sitting relaxed, back to camera in cute three-quarter rear view looking away to upper right, with both ears visible and tail curled on floor toward left, FACE HIDDEN. Top-right: rear-facing with body nestled lower as if being stroked, ears relaxed and head leaning blissfully, tail curved a little upward, face almost fully hidden. Bottom-left: rear-facing on alert, ears folded somewhat backwards, head angled preparatory over shoulder and upright bent tail, still NOT facing directly forward. Bottom-right: full face toward camera with large adorably surprised dark-brown eyes, puffed cheeks and perked ears, same seated body width, tail to left. No props, no external ground shadow, no floor, no lettering or labels, no grid lines, no frame, transparent outside of each cat, no other objects. Four centered assets consistently designed for compositing on a warm pastel 3D living room backdrop.

**손등**

> Edit the reference sprite into the DORSAL SIDE (back) of the same hand, suitable for gently petting a cat with the palm down. Keep the same warm peach, rounded stylized mobile game 3D clay look, compact geometry, frosted skin texture, and diagonal composition. The viewer sees the BACK OF THE HAND: small visible natural pale fingernails on the four fingers and thumbnail, softly rounded knuckles, no palm crease, palm completely facing away from camera. The fingers point up and slightly to the left, the wrist is at the bottom right; mirror the thumb side naturally when the hand is turned over. One single whole hand, four fingers and one thumb, short smooth wrist, softly lit from upper left, with exact transparent background outside the silhouette, ample clean transparent padding, use a proper alpha channel, no background color, no ground shadow, no lettering or other objects. Clearly readable as a back-of-hand cursor even at 48px.

**모찌 걷기**

> Use case: stylized-concept. Create a production 2×2 transparent sprite atlas with FOUR consecutive walking keyframes of the SAME original orange-and-cream British Shorthair kitten Mochi from the two reference images. Preserve the character's round substantial head, short ears, warm marmalade tabby fur markings, ivory bib and paws, short plush legs and thick ringed tail. All four kittens face EXACTLY SCREEN RIGHT in a strict eye-level side view, full-body standing locomotion, no perspective change. All four cells must use the identical camera, body proportions, light, orientation, body length, head height, tail silhouette, crop, scale and ground baseline, with blank margins between cells. Body centered and nearly rigid between frames; the only strong differences are the paw and lower leg placement. Tail softly angled rearward and up in all poses. TOP LEFT: right-facing walking long CONTACT stride, near forepaw plants forward and near hindpaw stretches back, far limbs offset. TOP RIGHT: near foreleg under chest, near hindpaw lifts and sweeps past far hindpaw, passing pose; body evenly balanced. BOTTOM LEFT: opposite long CONTACT stride, near forepaw back and near hindpaw forward, far limbs offset. BOTTOM RIGHT: opposite PASSING pose, near forepaw lifted and tucked as it steps forward, near hindpaw planted under body. Four anatomically plausible paws only, clear gap between near and far legs, cat WALKING gracefully, not sitting, not crouching, not running or flying. Camera sees the cute side cheek and one calm brown eye. Use the same softly lit plush 3D cartoon game material and honey fur color as the references, gentle warm light from top left. Ground line must be implied by the paws, NO actual ground, no shadows outside the silhouette, no logos, no guide lines or writing, no collars, no props, absolutely transparent between and around the four frames. 1:1 square output with exactly two rows and two columns.

</details>
