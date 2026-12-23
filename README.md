# 소록 — 감정 일기 미니앱 (앱인토스 WebView, SDK 3.x)

웹에서 써 보기: https://sohee9010.github.io/soroksorok/

하루에 하나씩 단어를 받고, 형식에 얽매이지 않고 "소중한 기록"을 쌓아 가는 앱입니다. 글쓰기 버튼은 하나이고, 원하면 일기·편지·시 양식을 고를 수 있습니다. 글 속 뭉뚱그린 감정 표현을 더 정확한 단어로 바꿔 볼 수 있고, 사전의 단어를 쓰면 "써 봤어요" 표시가 붙습니다.

처음 들어오면: 시작 화면 → 어휘력 테스트(10문제, 건너뛰기 가능) → 결과 → "소록이가 보낸 편지" 팝업 → 편지에서 사용법 체험.
편지 팝업은 사용자가 테스트를 마치거나 건너뛴 직후에만 뜹니다(앱 진입 시 자동 팝업 금지 규칙). "나중에"를 누르면 홈에 카드로 남습니다.

## 명령어

```bash
pnpm install
pnpm dev        # http://localhost:3000 (오른쪽 아래 devtools 패널)
pnpm test       # 단위 테스트 + 화면 흐름 테스트
pnpm typecheck
pnpm build      # dist/ + <appName>.ait
pnpm build:web  # 일반 웹용 dist-web/ (main에 올리면 GitHub Pages에 자동 공개)
```

## 출시 전에 할 일

1. `apps-in-toss.config.ts`의 `appName`(지금은 `sorok`)을 콘솔에 등록한 appName과 똑같이 바꾸기
2. `index.html`의 `<title>`을 콘솔에 등록한 앱 이름으로 바꾸기
3. `src/data/words.json`의 뜻·예문을 표준국어대사전과 대조해 확인하기 (짧게 풀어 쓴 초안)
4. `pnpm build` → `<appName>.ait`를 콘솔에 올리고 토스 앱 QR로 테스트

## 구조

```
src/
  data/        words.json(66개: 감정 8분류 + 희소한 단어. 일상에서 흔히 쓰는 말은 넣지 않음), vague-expressions.json(28개), prompts.json(양식별 글감), quiz.json(테스트 단어), welcome.ts(첫 편지)
  lib/         hangul.ts(활용 규칙), matcher.ts, storage.ts, today-word.ts, quiz.ts, date.ts, clipboard.ts
  pages/       Start, Quiz, Home, Welcome, Note(쓰기), Notes(소중한 기록), Dictionary, WordDetail
  components/  WordCard, NoteItem, VagueHighlight, SuggestionSheet, WordSheet, CategoryFilter, UsedMark, Snowfall, TabBar …
  styles/      tokens.css
```

### 활용형 찾기·바꾸기

- `vague-expressions.json`의 `patterns`는 **기본형**(예: `"짜증 나다"`)으로 적습니다. `hangul.ts`가 활용형(짜증 났·짜증 나서·짜증 난…)을 자동으로 만들어 찾습니다. `-다`로 끝나지 않으면 명사로 보고 글자 그대로 찾습니다.
- 바꿀 때는 찾은 표현의 어미 종류(과거형, 연결형 등)를 기억했다가 새 단어를 같은 형태로 활용해 넣습니다. 예: `짜증 났다` → `서운했다`, `보고 싶었다` → `그리웠다`
- `exclude`로 겹치는 다른 말(좋아하다, 불편하다)은 밑줄에서 뺍니다.
- 단어의 `stems`는 오늘의 단어를 일기에 썼는지 찾는 데 씁니다. 데이터 점검 테스트가 모든 단어의 주요 활용형이 `stems`로 잡히는지 확인합니다.

## 저장

앱인토스 공식 저장소(`Storage` from `@apps-in-toss/web-framework`)에 기기 안에만 저장합니다. 네트워크 요청은 없습니다. (편지 복사는 기기 클립보드만 사용)

- 앱을 열 때 `initStorage()`가 모든 키를 한 번 읽어 메모리에 둡니다 (`src/main.tsx`). 화면은 메모리에서 바로 읽습니다.
- 공식 저장소가 1.5초 안에 답하지 않으면(토스 앱 밖 등) `localStorage`를 씁니다 (`src/lib/sdk-storage.ts`).
- 쓸 때는 같은 키의 연속 저장을 합쳐 마지막 값만 씁니다. 실패해도 자동 재시도는 하지 않고 화면에 "저장하지 못했어요"를 보여 주며, 다음 저장 때 전체를 다시 씁니다.
- 예전 버전이 `localStorage`에 남긴 기록(v1, v2)은 공식 저장소로 옮기고, 옮겨 쓰기가 성공한 뒤에만 지웁니다.

- `sorok:v2:notes`: 기록(id → Note). 형식(diary/letter/poem/free), 제목, 받는 사람, 본문, 함께한 단어, 날짜
- `sorok:v2:welcome-read`: 첫 편지를 열어 봤는지
- `sorok:v2:started`: 시작 화면을 지나갔는지
- `sorok:v2:quiz`: 마지막 어휘력 테스트 점수
- 예전 `sorok:v1:diaries`가 있으면 "일기" 형식의 기록(`d-날짜`)으로 옮기고 지웁니다. 옛 주소 `/write/날짜`도 옮겨진 기록으로 연결됩니다.

"써 봤어요" 표시는 따로 저장하지 않고, 저장된 기록(제목+본문)에서 사전 단어(`stems`)를 찾아 그때그때 계산합니다.

## 단어 추가하기

`src/data/words.json`에 한 줄 추가하면 사전·오늘의 단어에 바로 들어갑니다.

- `emotion`: love(사랑) · joy · sadness · anger · anxiety · longing · excitement(들뜸) · calm. 감정과 관계없는 단어는 비워도 됩니다.
- `rare: true`: 희소한 단어집에 넣기
- `stems`: 일기에서 찾을 글자. 명사·부사는 단어 그대로, 형용사·동사는 어간과 불규칙 활용형(예: 구쁘, 구뻐, 구뻤, 구쁜)
- 다른 말과 겹치기 쉬우면 활용형을 길게 적거나 `excludes`를 쓰세요 (예: 정답다 → "정답" 대신 "정다운", "정답게" …)
- 일상 대화나 메신저에서 흔히 쓰는 말(두렵다, 막막하다, 그립다, 덤덤하다, 간질간질하다 …)은 넣지 않습니다.
- 바꾸기 후보(`vague-expressions.json`의 `suggestions`)는 형용사·동사만 됩니다. 명사·부사는 활용할 수 없어서입니다.
- 어휘력 테스트에 넣으려면 `quiz.json`의 난이도(1 쉬움 · 2 보통 · 3 어려움) 목록에 id를 추가하세요.
- `pnpm test`가 예문에 단어가 들어 있는지, 활용형이 잡히는지 확인합니다.
