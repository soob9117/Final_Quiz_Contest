# DESIGN: 공정한 온라인 퀴즈 대회 웹 앱

- 기준 문서: `docs/기말_과제_공고_261204.pdf`(커밋 `7b37337`), `docs/PRD.md`(결정 사항 D-01~D-20 포함, 커밋 `08d6aca`)
- 이 문서는 설계만 다룸. 아직 DB에 아무것도 만들지 않았고 코드도 없음
- 요구사항 번호: `R-xx`(공고 2장), `S-xx`(제출·운영), `D-xx`(결정 사항)는 PRD의 번호임
- 1차 설계에서 PRD와 달랐던 점은 2차 개정에서 모두 PRD 결정 사항에 반영했으므로, 지금은 PRD와 다른 곳이 없음. 바뀐 기록은 10장
- 2차 개정: 12장 「애매했던 점」에 대한 사용자 결정을 반영함(정답 열 두 겹 보호, 같은 자료 재저장, 내 답안 본문, 초안 삭제). 결정 결과는 12장 끝과 PRD D-06·D-12·D-21~D-29에 있음

---

## 1. 설계 원칙

### 1.1 두 겹의 접근 제한 (강의 7장 방식 + 8장 방식) [R-91]

```
브라우저 ──(서버 액션 / 서버 컴포넌트)──▶ Next.js 서버 ──(publishable 키 + 그 사용자의 로그인 세션)──▶ Supabase
           첫째 겹: 서버 코드                                둘째 겹: grant + RLS + RPC + 트리거
```

- **첫째 겹(7장 방식)**: 브라우저는 DB를 직접 부르지 않고 Next.js 서버 액션과 서버 컴포넌트를 거침. 서버 코드는 로그인 여부·역할·입력 모양을 먼저 검사하고, 화면에 필요한 값만 골라 브라우저로 보냄
- **둘째 겹(8장 방식)**: 서버도 **publishable 키 + 그 사용자의 로그인 세션(쿠키의 JWT)**으로 DB에 요청함. 따라서 DB는 요청한 사용자를 `auth.uid()`로 알고, grant·RLS·RPC·트리거로 다시 막음
- publishable 키는 브라우저에 공개되는 값이므로, **공격자는 첫째 겹을 건너뛰고 REST(`/rest/v1/...`, `/rest/v1/rpc/...`)를 직접 부를 수 있다고 가정함**. 그러므로 모든 규칙은 둘째 겹만으로도 지켜지게 설계함. 첫째 겹은 화면 안내와 잘못된 입력을 일찍 거르는 용도임
- 규칙의 최종 판단자는 DB임. 화면이 숨기거나 막는 것(2.4절)은 안내일 뿐임 [R-53, R-54]

### 1.2 secret 키 사용

**쓰지 않음.** [R-92]

| 하려는 일 | secret 키 없이 하는 방법 |
|---|---|
| 앱의 모든 DB 읽기·쓰기 | publishable 키 + 사용자 세션. 규칙 검사가 필요한 쓰기는 `security definer` RPC가 함수 안에서 `auth.uid()`와 역할을 검사함 |
| 깃허브 사용자의 표시 이름 읽기(D-16) | `auth.identities`(provider = 'github')의 `identity_data`를 `security definer` 함수 `qz_choose_role` 안에서 읽음. `auth.users.raw_user_meta_data`는 사용자가 `updateUser({ data })`로 바꿀 수 있어 쓰지 않음(P4 리뷰 지적 1) |
| 채점용 계정 5개 만들기(S-01) | 사용자가 Supabase 대시보드(Authentication → Users → Add user, Auto Confirm)에서 직접 만듦. 비밀번호는 사용자가 그 화면에만 입력함. `qz_profiles` 행은 이메일로 사용자를 찾아 넣는 SQL로 만듦(11.3절) |
| AI 초안 저장 | 서버가 OpenRouter를 부른 뒤, 그 출제자의 세션으로 `qz_questions`에 insert함(RLS 적용) |

- Vercel 환경 변수에도 Supabase secret 키를 넣지 않음. 넣지 않으면 실수로 브라우저 번들에 들어갈 일도 없음

### 1.3 브라우저가 보낸 값을 믿지 않음

- "누구의 것" 열(`user_id`, `setter_id`, `player_id`)은 기본값이 `auth.uid()`이고, 클라이언트에 그 열의 insert·update 권한을 주지 않음. RLS의 `with check`도 `= auth.uid()`를 요구함 (3중) [요청 3]
- `started_at`, `submitted_at`, `score`, `is_late`, `leave_count`, `approved`는 클라이언트에 쓰기 권한이 없고, RPC가 서버 시각 `now()`와 DB 데이터로만 정함 [요청 5, R-28]
- 시각 판단은 모두 DB의 `now()`(서버 시각)로 함. 브라우저 시계는 남은 시간 표시에만 씀 [R-28]

---

## 2. 시스템 구성

### 2.1 구성 요소

| 구성 요소 | 내용 |
|---|---|
| 앱 | Next.js(App Router), Vercel 배포 [R-90] |
| 인증 | Supabase Auth: 깃허브 OAuth + 이메일·비밀번호(채점용 계정용) [R-93] |
| DB | Supabase Postgres, 테이블은 모두 `qz_`로 시작 [R-95] |
| 세션 | `@supabase/ssr`로 쿠키에 세션 저장. 미들웨어가 매 요청에 세션을 갱신함 |
| AI | OpenRouter(서버 액션에서만 호출) [R-55] |

### 2.2 환경 변수

| 이름 | 위치 | 브라우저 노출 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel, `.env.local` | 됨(공개 값) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel, `.env.local` | 됨(공개 값) |
| `OPENROUTER_API_KEY` | Vercel(서버), `.env.local` | **안 됨**. `server-only` 모듈에서만 읽음 [R-92] |
| `OPENROUTER_MODEL` | Vercel(서버), `.env.local` | 안 됨 |
| `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | Vercel이 자동으로 넣음 | 됨. 앞 7자리를 `build-sha`로 표시 [R-84] |

- Supabase secret 키, DB 비밀번호는 환경 변수로도 두지 않음(1.2절)
- `.env*`는 `.gitignore`에 있음 [S-12]

### 2.3 시각 처리 (Vercel 서버는 UTC) [R-86, 요청 9]

- DB의 시각 열은 모두 `timestamptz`
- **입력**: 서버 액션이 `contest-starts`, `contest-ends` 값을 받아 아래처럼 바꾼 뒤 DB로 보냄
  - `YYYY-MM-DDTHH:mm` 또는 `YYYY-MM-DDTHH:mm:ss`(오프셋 없음, datetime-local 칸) → 끝에 `:00+09:00`(초가 있으면 `+09:00`)을 붙여 **한국 시각으로 해석**
  - `+09:00`, `Z` 같은 오프셋이 이미 있으면 그대로 씀
  - 그 밖의 모양은 거절(`막힘: 시각 형식`)
  - 서버에서 `new Date("2026-12-15T09:00")`처럼 오프셋 없는 글을 그대로 해석하지 않음. Vercel에서는 UTC로 읽혀 9시간 어긋나기 때문임
- **표시**: `Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul' })`로 한국 시각을 보임
- **판단**: 대회 시작·종료·제한 시간·정답 공개는 모두 DB의 `now()`와 비교함

### 2.4 시각 관련 값의 정의

| 값 | 정의 | 근거 |
|---|---|---|
| 진행 중 | `starts_at <= now() < ends_at` | R-15 |
| 시작 뒤(잠금) | `now() >= starts_at` | R-17, R-18 |
| 지각 | `submitted_at − started_at > interval '300 seconds'`(밀리초까지 비교) | D-01 |
| 풀이 시간 `elapsed` | `floor(extract(epoch from submitted_at − started_at))` 초 | R-31 |
| 정답 공개 시각 | `ends_at + interval '5 minutes'` | R-38 |

---

## 3. 데이터 모델

### 3.1 테이블과 열

공고 2.7.3항의 테이블·열 이름은 그대로 두고(**굵게**), 필요한 것을 더함. 더한 테이블과 열은 README.md에 적어야 함 [R-96, R-97].

#### qz_profiles: 사용자 프로필과 역할

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| **user_id** | uuid | PK, FK → `auth.users(id)` on delete cascade, 기본값 `auth.uid()` | 로그인한 사용자 |
| **display_name** | text | not null, 1~50자 | 순위표 이름. 깃허브 사용자는 깃허브 사용자 이름(D-16), 채점용 계정은 표의 이름(S-04) |
| **role** | text | not null, `in ('setter','player')` | 처음 정한 뒤 변경 불가(트리거 T-1) [R-04, R-06] |
| created_at | timestamptz | not null, 기본값 `now()` | |

- 이메일은 저장하지 않음. 이메일은 `auth.users`에만 있고, 그 테이블은 REST로 노출되지 않음 [R-47, D-14]

#### qz_contests: 대회

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| **id** | uuid | PK, 기본값 `gen_random_uuid()` | |
| **setter_id** | uuid | not null, FK → `qz_profiles(user_id)`, 기본값 `auth.uid()` | 개최한 출제자 |
| **title** | text | not null, 1~100자 | |
| **starts_at** | timestamptz | not null | |
| **ends_at** | timestamptz | not null | |
| created_at | timestamptz | not null, 기본값 `now()` | |

- check: `ends_at - starts_at between interval '360 seconds' and interval '86400 seconds'` [D-02]
- "시작 시각이 저장 순간보다 2분 넘게 과거면 막음"(D-03)은 `now()`를 쓰므로 check가 아니라 트리거 T-2에서 검사함

#### qz_contest_sources: 대회의 자료 (더한 테이블)

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| contest_id | uuid | PK, FK → `qz_contests(id)` | 대회마다 자료 1개 |
| setter_id | uuid | not null, FK → `qz_profiles(user_id)`, 기본값 `auth.uid()` | RLS용 |
| source_text | text | not null, 0~20000자 | 붙여 넣은 자료 [R-63] |
| updated_at | timestamptz | not null, 기본값 `now()` | |

- 자료를 `qz_contests`의 열로 두지 않고 테이블을 나눈 까닭: `qz_contests`는 외부인도 읽어야 함(대회 목록). 자료에는 근거 문장, 곧 정답의 실마리가 들어 있음. RLS는 행 단위라 같은 행의 열 하나만 가릴 수 없으므로, 출제자만 읽는 별도 테이블로 뺌(4.3절)

#### qz_questions: 문항

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| **id** | uuid | PK | |
| **contest_id** | uuid | not null, FK → `qz_contests(id)` | |
| setter_id | uuid | not null, FK → `qz_profiles(user_id)`, 기본값 `auth.uid()` | RLS용. 트리거 T-4가 대회의 `setter_id`와 같은지 확인 |
| **body** | text | not null, 1~1000자(공백 제외 1자 이상) | 본문 |
| **choices** | text[] | not null, 원소 4개, null 없음, 각 1~300자 | 섞기 전 순서 |
| **correct_choice** | smallint | not null, 1~4 | 섞기 전 번호 |
| **approved** | boolean | not null, 기본값 false | 승인 여부. RPC `qz_approve_question`만 true로 바꿈 |
| criterion | text | not null, 기본값 `''`, 0~500자 | 판단 기준 [R-59, R-63] |
| evidence | text | not null, 기본값 `''`, 0~1000자 | 근거 문장 [R-60, R-63] |
| evidence_source | text | not null, 기본값 `''`, 0~500자 | 근거의 출처 [R-61, R-63] |
| origin | text | not null, 기본값 `'manual'`, `in ('manual','ai')` | 손으로 넣음 / AI 초안 [R-58] |
| created_at | timestamptz | not null, 기본값 `now()` | 초안 카드 정렬용 |
| approved_at | timestamptz | null | 승인 시각 |

#### qz_attempts: 응시

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| **id** | uuid | PK | |
| **contest_id** | uuid | not null, FK → `qz_contests(id)` | |
| **player_id** | uuid | not null, FK → `qz_profiles(user_id)`, 기본값 `auth.uid()` | |
| **started_at** | timestamptz | not null, 기본값 `now()` | RPC가 서버 시각으로 정함 |
| **submitted_at** | timestamptz | null | RPC가 서버 시각으로 정함 |
| **score** | integer | null, 0 이상 | RPC가 채점. 지각이면 0 [R-24] |
| is_late | boolean | null | 제출 때 RPC가 정함 [D-01] |
| leave_count | integer | not null, 기본값 0, 0 이상 | 화면 이탈 횟수 [R-33] |

- unique `(contest_id, player_id)`: 한 대회에 한 번만 응시 [R-19, R-20]
- check: `submitted_at is null or submitted_at >= started_at`
- check: `(submitted_at is null) = (score is null) and (submitted_at is null) = (is_late is null)` (제출 전에는 셋 다 비고, 제출 뒤에는 셋 다 있음)

#### qz_attempt_questions: 응시마다 섞은 순서 (더한 테이블) [R-32, 요청 8]

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| attempt_id | uuid | FK → `qz_attempts(id)` | |
| question_id | uuid | FK → `qz_questions(id)` | |
| position | smallint | not null, 1~20 | 응시 화면에 보이는 문항 순서 |
| choice_order | smallint[] | not null, `{1,2,3,4}`의 순열 | `choice_order[k]` = 화면 k번째 자리에 보이는 선택지의 원래 번호 |

- PK `(attempt_id, question_id)`, unique `(attempt_id, position)`
- 응시를 시작할 때 RPC가 한 번 만들고 다시 바꾸지 않음. 새로 고쳐도 같은 순서를 보임 [R-22]

#### qz_responses: 답안

| 열 | 형식 | 제약 | 설명 |
|---|---|---|---|
| **attempt_id** | uuid | | |
| **question_id** | uuid | | |
| **choice** | smallint | not null, 1~4 | 고른 선택지의 **섞기 전** 번호 |

- PK `(attempt_id, question_id)`
- FK `(attempt_id, question_id)` → `qz_attempt_questions(attempt_id, question_id)`: 그 응시에 나온 문항에만 답할 수 있음
- 고르지 않은 문항은 행을 만들지 않음(틀린 것으로 채점)

### 3.2 테이블 사이의 관계

```mermaid
erDiagram
    AUTH_USERS ||--o| QZ_PROFILES : "user_id"
    QZ_PROFILES ||--o{ QZ_CONTESTS : "setter_id (출제자)"
    QZ_CONTESTS ||--o| QZ_CONTEST_SOURCES : "contest_id"
    QZ_CONTESTS ||--o{ QZ_QUESTIONS : "contest_id"
    QZ_CONTESTS ||--o{ QZ_ATTEMPTS : "contest_id"
    QZ_PROFILES ||--o{ QZ_ATTEMPTS : "player_id (응시자)"
    QZ_ATTEMPTS ||--|{ QZ_ATTEMPT_QUESTIONS : "attempt_id"
    QZ_QUESTIONS ||--o{ QZ_ATTEMPT_QUESTIONS : "question_id"
    QZ_ATTEMPT_QUESTIONS ||--o| QZ_RESPONSES : "(attempt_id, question_id)"
```

| 관계 | 종류 | 설명 |
|---|---|---|
| auth.users – qz_profiles | 1 : 0..1 | 로그인한 사용자마다 프로필 하나(역할을 고르기 전에는 없음) |
| qz_profiles(setter) – qz_contests | 1 : N | 출제자가 여러 대회를 개최 |
| qz_contests – qz_contest_sources | 1 : 0..1 | 대회마다 자료 하나 |
| qz_contests – qz_questions | 1 : N | 대회마다 여러 문항(초안 + 승인) |
| qz_contests – qz_attempts | 1 : N | 대회마다 여러 응시 |
| qz_profiles(player) – qz_attempts | 1 : N | 응시자는 대회마다 최대 1번(unique) |
| qz_attempts – qz_attempt_questions | 1 : N | 응시마다 그때 승인된 문항 5~20개와 섞은 순서 |
| qz_questions – qz_attempt_questions | 1 : N | 한 문항이 여러 응시에 나옴 |
| qz_attempt_questions – qz_responses | 1 : 0..1 | 나온 문항마다 답 하나(안 고르면 없음) |

---

## 4. 권한: grant와 RLS

### 4.1 기본 방침

- `qz_` 테이블 7개 모두 `enable row level security` [요청 2]
- Supabase는 새 테이블에 anon·authenticated의 모든 권한을 기본으로 줌. 그래서 테이블마다 먼저 `revoke all ... from anon, authenticated`를 하고, 아래 표의 권한만 다시 줌
- 함수도 기본으로 `PUBLIC`에 실행 권한이 있음. 그래서 함수마다 `revoke execute ... from public, anon, authenticated`를 하고, 아래 표의 권한만 다시 줌
- 내부 함수(트리거 함수, 규칙 검사 함수)는 REST로 노출되지 않는 `private` 스키마에 둠
- 정책 안에서는 `auth.uid()`를 `(select auth.uid())`로 써서 행마다 다시 계산하지 않게 함
- pg_graphql(`/graphql/v1`)도 같은 grant와 RLS를 따르므로 따로 열리는 길이 없음

### 4.2 테이블 권한(grant)

| 테이블 | anon | authenticated |
|---|---|---|
| qz_profiles | 없음 | `select` |
| qz_contests | `select` | `select`, `insert (title, starts_at, ends_at)`, `update (title, starts_at, ends_at)` |
| qz_contest_sources | 없음 | `select`, `insert (contest_id, source_text)`, `update (source_text)` |
| qz_questions | 없음 | `select (id, contest_id, setter_id, body, choices, approved, criterion, evidence, evidence_source, origin, created_at, approved_at)`(**`correct_choice` 제외**), `insert (contest_id, body, choices, correct_choice, criterion, evidence, evidence_source, origin)`, `update (body, choices, correct_choice, criterion, evidence, evidence_source)`, `delete`(RLS·T-4로 시작 전 초안만) |
| qz_attempts | 없음 | `select` |
| qz_attempt_questions | 없음 | 없음(RPC로만) |
| qz_responses | 없음 | 없음(RPC로만) |

- `delete`는 `qz_questions`에만 줌. 그것도 RLS와 T-4가 "자기 대회 + 승인하지 않은 초안 + 대회 시작 전"인 행만 허용함(D-06 개정). 다른 테이블에는 주지 않음(대회 삭제 없음. 응시·답안·역할 삭제는 규칙 위반의 통로가 됨)
- `qz_questions`의 `correct_choice`는 anon·authenticated 어느 쪽에도 select 권한이 없음. 그래서 서버 코드는 `qz_questions`를 직접 읽을 때 `select=*`를 쓰지 않고 열을 적어 읽으며, insert·update 뒤 돌려받는 열에도 `correct_choice`를 넣지 않음(4.3절)
- 열 단위 insert·update 권한에서 `setter_id`, `player_id`, `user_id`, `approved`, `contest_id`(update), `started_at`, `submitted_at`, `score`, `is_late`, `leave_count`를 뺐음. 클라이언트가 이 열을 보내면 Postgres가 `permission denied`로 거절함

### 4.3 정답처럼 "정답 공개 전에 출제자 말고 아무도 읽으면 안 되는 열" [요청 2]

RLS는 행 단위라, 읽을 수 있는 행이면 그 행의 모든 열을 읽음. 그래서 아래처럼 정함.

| 보호할 값 | 막는 방법 |
|---|---|
| `qz_questions.correct_choice` | **두 겹으로 막음.** ① 열 단위 grant: anon·authenticated의 select 권한에서 `correct_choice`를 뺌. 행을 읽을 수 있더라도 이 열은 아무도 직접 읽지 못함(출제자 본인 포함). ② RLS: authenticated는 `setter_id = auth.uid()`인 행만 읽음(anon은 grant 없음). 정답은 권한을 검사하는 RPC로만 돌려줌: 출제자는 `qz_setter_questions`(자기 대회만, 언제든), 응시자는 `qz_my_answers`(자기 응시의 문항만, 정답 공개 시각 뒤에만) |
| `qz_questions`의 나머지 열(`body`, `criterion`, `evidence` 등) | RLS로 그 대회 출제자의 행만 직접 읽음. 응시자가 보는 문항 본문·선택지는 RPC `qz_get_attempt`(응시 중)와 `qz_my_answers`(제출 뒤 자기 응시 문항)가 골라 돌려줌 |
| 대회의 자료 `source_text` | 별도 테이블 `qz_contest_sources`로 빼고, 출제자 본인 행만 읽게 함 |
| 다른 응시자의 답안 `qz_responses.choice` | 직접 읽기 권한 없음. RPC `qz_my_answers`가 자기 응시의 답안만 돌려줌 |
| 다른 응시자의 점수 | `qz_attempts`는 RLS로 자기 행만 읽음. 남의 점수는 `qz_leaderboard`가 제시간 제출만 골라 이름·점수·시간만 돌려줌 |
| 이메일 | 공개 스키마 어디에도 저장하지 않음 |

- 두 겹으로 한 까닭: RLS 정책은 나중에 고치다가 실수로 응시자에게 행을 열 수 있음. 열 grant가 남아 있으면 그때도 정답 열은 읽히지 않음. 반대로 열 grant를 실수로 되돌려도 RLS가 남의 행을 막음
- 원칙: **`qz_questions`에 응시자용 select 정책이나 `correct_choice` 열의 select grant를 추가하지 않음.** CLAUDE.md 규칙에도 적음
- 지켜야 할 코드 규칙: `qz_questions`를 직접 읽을 때 `select=*` 금지(권한 없는 열이 있어 `permission denied`가 남). insert·update는 `Prefer: return=minimal`로 하거나 돌려받을 열을 `correct_choice` 없이 적음
- 출제자는 초안 카드에서 정답을 보아야 하므로, 대회 화면의 문항 목록은 테이블 직접 읽기가 아니라 `qz_setter_questions` RPC로 읽음

### 4.4 RLS 정책 표

`-`는 정책 없음(따라서 거부)이고, grant가 없는 칸은 RLS까지 가기 전에 거부됨.

**qz_profiles**

| 동작 | anon | authenticated |
|---|---|---|
| select | - (grant 없음) | `using (user_id = (select auth.uid()))`: 자기 행만 |
| insert | - | - (grant 없음. RPC `qz_choose_role`로만) |
| update | - | - (grant 없음. 트리거 T-1이 역할 변경을 한 번 더 막음) |
| delete | - | - (grant 없음) |

**qz_contests**

| 동작 | anon | authenticated |
|---|---|---|
| select | `using (true)`: 모든 대회 [R-03, R-69] | `using (true)` |
| insert | - (grant 없음) | `with check (setter_id = (select auth.uid()) and private.qz_my_role() = 'setter')` [R-01, R-08] |
| update | - | `using (setter_id = (select auth.uid()) and starts_at > now())` `with check (setter_id = (select auth.uid()))` [R-09, R-17]. 트리거 T-2가 기간·시작 시각을 다시 검사 |
| delete | - | - (grant 없음, D-06) |

**qz_contest_sources**

| 동작 | anon | authenticated |
|---|---|---|
| select | - | `using (setter_id = (select auth.uid()))` |
| insert | - | `with check (setter_id = (select auth.uid()) and exists (select 1 from qz_contests c where c.id = contest_id and c.setter_id = (select auth.uid()) and c.starts_at > now()))` |
| update | - | `using (setter_id = (select auth.uid()))` `with check (setter_id = (select auth.uid()))`. 트리거 T-3이 시작 뒤 변경과 승인 문항의 근거 손상을 막음 |
| delete | - | - |

**qz_questions**

| 동작 | anon | authenticated |
|---|---|---|
| select | - | `using (setter_id = (select auth.uid()))`: 자기 대회의 문항만. 열 grant 때문에 `correct_choice`는 이 행에서도 못 읽음 [R-39, D-21] |
| insert | - | `with check (setter_id = (select auth.uid()) and exists (select 1 from qz_contests c where c.id = contest_id and c.setter_id = (select auth.uid()) and c.starts_at > now()))` [R-09, R-18] |
| update | - | `using (setter_id = (select auth.uid()) and approved = false)` `with check (setter_id = (select auth.uid()))`. 트리거 T-4가 시작 뒤 변경을 막음 |
| delete | - | `using (setter_id = (select auth.uid()) and approved = false and exists (select 1 from qz_contests c where c.id = contest_id and c.starts_at > now()))`: 시작 전 자기 초안만. 트리거 T-4가 같은 조건을 다시 검사 [D-06 개정] |

**qz_attempts**

| 동작 | anon | authenticated |
|---|---|---|
| select | - | `using (player_id = (select auth.uid()))`: 자기 응시만 [R-43, R-44] |
| insert | - | - (grant 없음. RPC `qz_start_attempt`로만) |
| update | - | - (grant 없음. RPC `qz_submit_attempt`, `qz_record_leave`로만) |
| delete | - | - |

**qz_attempt_questions, qz_responses**

| 동작 | anon | authenticated |
|---|---|---|
| select / insert / update / delete | - | - (grant도 정책도 없음. RPC로만) |

### 4.5 함수 실행 권한

| 함수 | anon | authenticated |
|---|---|---|
| `public.qz_leaderboard` | 실행 | 실행 |
| `public.qz_choose_role`, `qz_approve_question`, `qz_setter_questions`, `qz_start_attempt`, `qz_get_attempt`, `qz_submit_attempt`, `qz_record_leave`, `qz_my_answers`, `qz_list_attempts` | 없음 | 실행 |
| `private.qz_my_role` (정책에서 씀) | 없음 | 실행(+ `private` 스키마 usage). REST로는 노출되지 않음 |
| `private`의 트리거 함수·검사 함수 | 없음 | 없음 |

---

## 5. 트리거

트리거는 grant·RLS를 통과한 요청과 `security definer` RPC 안의 쓰기 모두에 걸림. 그래서 RPC에 실수가 있어도 같은 규칙으로 한 번 더 막음.

| 트리거 | 테이블·시점 | 막는 것 | 요구사항 |
|---|---|---|---|
| T-1 `qz_profiles_lock` | before update on qz_profiles | `role`, `user_id`가 바뀌면 예외. 대시보드·SQL에서 바꾸려 해도 막힘(트리거를 끄지 않는 한) | R-04, R-50, R-52, D-15 |
| T-2 `qz_contests_guard` | before insert or update on qz_contests | insert: `starts_at < now() - interval '2 minutes'`면 예외(D-03). update: `OLD.starts_at <= now()`면 모든 변경 예외(R-17). `starts_at`을 바꿀 때 D-03 다시 검사. `setter_id`, `id` 변경 예외. 기간은 check 제약(D-02) | R-13, R-14, R-17, D-02, D-03 |
| T-3 `qz_sources_guard` | before insert or update on qz_contest_sources | **update 때 `NEW.source_text = OLD.source_text`(내용이 똑같음)이면 아래 검사 없이 바로 통과**(같은 자료 재저장은 항상 성공, D-23). 그 밖에는: 대회가 시작했으면 예외. `setter_id`가 대회의 `setter_id`와 다르면 예외. update 때 그 대회의 승인 문항마다 근거 문장이 새 자료에 들어 있지 않으면 예외 | R-17, R-60, D-08, D-23 |
| T-4 `qz_questions_guard` | before insert or update or delete on qz_questions | delete: 대회가 시작했거나 `OLD.approved = true`면 예외(시작 전 초안만 삭제, D-06 개정). 대회가 시작했으면 모든 insert·update 예외(R-17, R-18). `setter_id` ≠ 대회의 `setter_id`면 예외. insert 때 `approved = true`면 예외. update 때 `contest_id`, `setter_id` 변경 예외. `OLD.approved = true`면 모든 변경 예외(승인 취소 D-06, 승인한 문항 수정 금지). `false → true`일 때는 `private.qz_question_violations()`가 빈 배열이어야 함 | R-10, R-11, R-17, R-18, R-58~R-62, D-06~D-10 |
| T-5 `qz_attempts_guard` | before update on qz_attempts | `contest_id`, `player_id`, `started_at` 변경 예외. `OLD.submitted_at`이 있으면 `submitted_at`, `score`, `is_late`, `leave_count` 변경 예외 | R-21, R-50~R-52, D-18 |
| T-6 `qz_responses_lock` | before update or delete on qz_responses | 항상 예외. 답안은 제출 때 한 번 넣고 끝 | R-21, R-51 |
| T-7 `qz_attempt_questions_lock` | before update or delete on qz_attempt_questions | 항상 예외. 섞은 순서는 바뀌지 않음 | R-22, R-32 |

- 문항 delete는 grant가 있으므로 RLS와 T-4 두 곳에서 같은 조건(시작 전 + 초안)을 검사함. 대회 delete는 grant가 없어 T-2에 `before delete` 검사를 넣지 않음
- 승인한 문항은 시작 전이라도 삭제할 수 없음. 승인 문항을 지우는 것은 승인 취소와 같은 효과인데, 승인 취소는 만들지 않기로 했기 때문임(D-06). 응시는 시작 뒤에만 생기므로, 삭제할 수 있는 초안이 `qz_attempt_questions`에 들어가 있는 일은 없음

### 5.1 승인 규칙 검사 함수 `private.qz_question_violations(q, source)` → text[]

T-4와 RPC `qz_approve_question`이 함께 씀. 어긴 규칙의 설명을 배열로 돌려줌(비면 통과).

| 검사 | 방법 | 요구사항 |
|---|---|---|
| 최상급 표현 | `body`와 `choices[1..4]`를 이어 붙인 글에 「가장」「최초」「최고」「제일」「최대」「최소」 중 하나라도 들어 있으면(`strpos > 0`), `btrim(criterion)`이 비어 있지 않아야 함 | R-59, D-07 |
| 근거 문장 | `norm(x)` = 앞뒤 공백 제거 + 연속 공백(`\s+`, 줄바꿈 포함)을 공백 하나로. `norm(evidence)`가 비어 있지 않고 `strpos(norm(source_text), norm(evidence)) > 0`. 부호 차이는 허용하지 않음 | R-60, D-08 |
| 출처 | `regexp_replace(evidence_source, '\s', '', 'g') <> ''` | R-61, D-10 |
| 선택지 중복 | `lower(btrim(choices[i]))` 4개가 모두 달라야 함 | R-62, D-09 |

- 자료가 없거나(`qz_contest_sources` 행 없음) 비어 있으면 근거 검사에서 실패함

---

## 6. RPC(DB 함수) 목록

### 6.1 공통 규칙 [요청 6]

- 모든 RPC는 `security definer`, `set search_path = ''`이며, 함수 안에서 테이블을 `public.qz_...`처럼 스키마까지 적어 부름
- `security definer`는 RLS를 건너뛰므로, 함수마다 맨 앞에서 아래를 검사함
  1. `auth.uid()`가 null이면 `막힘: 로그인 필요`(익명 실행이 허용된 `qz_leaderboard`는 제외)
  2. `qz_profiles`에서 역할을 읽어, 그 함수에 맞는 역할이 아니면 `막힘`
  3. 대상 행(대회·응시)의 주인이 `auth.uid()`인지 확인
- 규칙 위반은 `raise exception '막힘: <이유>'`로 끝냄. 서버 코드는 이 메시지를 `result`에 그대로 보여 줌(「막힘」으로 시작) [R-53, R-79]
- 동시에 두 번 부르는 경쟁을 막으려고, 바꿀 행은 `select ... for update`로 잠그고 검사함
- 동적 SQL(`execute`)은 쓰지 않음

### 6.2 함수별 설계

| RPC | 인자 → 반환 | 하는 일 | 검사하는 규칙 |
|---|---|---|---|
| `qz_choose_role` | `p_role text` → void | 첫 로그인 뒤 역할을 고름. `display_name`은 `auth.identities`(provider = 'github')의 `identity_data`에 있는 깃허브 사용자 이름(`user_name`, 없으면 `preferred_username`)으로 정함(사용자가 바꿀 수 있는 `raw_user_meta_data`는 쓰지 않음). 둘 다 없으면 `사용자-` + uid 앞 6자. 이메일과 그 일부는 쓰지 않음 | 로그인 필수. `p_role in ('setter','player')`. 이미 프로필이 있으면 `막힘: 역할은 바꿀 수 없음` [R-04, R-05, R-06, D-15, D-16] |
| `qz_approve_question` | `p_question_id uuid` → void | 초안을 승인함 | 역할 setter. 문항의 대회 주인이 본인. 대회 시작 전(`now() < starts_at`). 아직 승인 전. `qz_question_violations()`가 비어야 함(아니면 `막힘: 판단 기준 필요` 등 이유를 이어 보임). 승인 개수 제한 없음 [R-10, R-11, R-18, R-58~R-62, R-75, D-05, D-07~D-10] |
| `qz_setter_questions` | `p_contest_id uuid` → table(`id`, `body`, `choices`, `correct_choice`, `criterion`, `evidence`, `evidence_source`, `origin`, `approved`, `created_at`) | 출제자의 대회 화면용 문항 목록(초안 카드·승인 문항). 정답을 돌려주는 유일한 출제자용 길 | 역할 setter, 그 대회의 주인. 시각 제한 없음(출제자는 언제든 자기 대회 정답을 봄) [R-39, D-21] |
| `qz_start_attempt` | `p_contest_id uuid` → `attempt_id uuid` | 새 응시를 만들고, 그 순간 승인된 문항을 무작위 순서로 뽑아 `qz_attempt_questions`에 문항 순서와 선택지 순서를 저장함. 이미 응시가 있으면 새로 만들지 않고 그 응시 id를 돌려줌(이어 풀기). 그 응시가 이미 제출됐으면 서버 액션 `startAttempt`가 응시 화면으로 보내지 않고 `result`에 「막힘: 이미 낸 응시입니다…」를 보임(예전 탭의 단추, 공고 2.4절, 12/13 리뷰 R4) | 역할 player(출제자는 어느 대회도 응시 불가이므로 자기 대회 응시도 막힘). `starts_at <= now() < ends_at`. 승인 문항 수 5~20. unique `(contest_id, player_id)` + `on conflict do nothing`으로 동시 요청에도 응시 1개 [R-07, R-15, R-16, R-19, R-20, R-22, R-28, R-32, D-05] |
| `qz_get_attempt` | `p_attempt_id uuid` → json | 응시 화면용: 대회 제목, `started_at`, 서버 `now()`, 마감(`started_at + 300초`), 제출 여부, `leave_count`, 문항 목록(`position` 순서, 각 문항의 `question_id`, `body`, `choice_order` 순서로 다시 늘어놓은 선택지 글 4개). **`correct_choice`는 넣지 않음** | 응시 주인이 본인. 제출하지 않았으면 300초가 지나도 문항을 돌려줌(지각 제출 가능). 제출했으면 문항 없이 제출 상태만 돌려줌(D-12: 본문은 응시 중 화면에서만) [R-22, R-26, R-32, R-37, R-39, R-77, R-78, D-12] |
| `qz_submit_attempt` | `p_attempt_id uuid`, `p_answers jsonb`(`[{question_id, shown}]`, `shown`은 화면 자리 1~4) → json(`is_late`, `score`) | 응시 행을 잠그고, `shown`을 `choice_order[shown]`으로 원래 번호로 바꿔 `qz_responses`에 넣음. `submitted_at = now()`, `is_late`(D-01), `score`(지각이면 0, 아니면 맞힌 수)를 정함 | 응시 주인이 본인. 아직 미제출. 각 `question_id`가 그 응시의 문항이고 중복 없음. `shown`은 1~4. 종료 시각이 지났어도 제한 시간 판단만 함(R-27). 정답 공개 뒤 제출도 지각으로 접수(D-04) [R-21, R-23~R-29, R-51, R-52, D-01, D-04] |
| `qz_record_leave` | `p_attempt_id uuid` → `leave_count integer` | `leave_count`를 1 늘림 | 응시 주인이 본인. 미제출일 때만(300초가 지나도 미제출이면 셈). 한 번에 1만 늘림(줄이는 길 없음) [R-33, R-34, R-35, D-17, D-18] |
| `qz_leaderboard` | `p_contest_id uuid` → table(`rank`, `name`, `score`, `elapsed`) | 순위표 | 익명도 실행 가능. `submitted_at is not null and is_late = false`만. `rank() over (order by score desc, elapsed asc)`(동점이면 같은 순위, 다음은 건너뜀). 이름은 `display_name`만, 이메일·uid 없음. 진행 중에도 보임 [R-30, R-31, R-44~R-49, D-13] |
| `qz_my_answers` | `p_contest_id uuid` → json(`score`, `revealed`, rows) | 내 답안: 점수와 문항마다 행(`position`, 문항 본문, 내가 고른 선택지 글, 공개 뒤에는 정답 선택지 글과 맞음 여부). 본인이 응시한 문항의 본문만 들어감(D-12 개정) | 역할 player, 자기 응시만. 제출 전이면 `막힘`. `now() < ends_at + 5분`이면 정답·맞음 여부를 넣지 않음(키 자체를 뺌). 다른 사람 응시는 어떤 인자로도 못 봄 [R-38~R-43, R-80, D-12] |
| `qz_list_attempts` | `p_contest_id uuid` → table(`display_name`, `started_at`, `submitted`, `is_late`, `score`, `leave_count`) | 출제자의 응시 목록 | 역할 setter, 그 대회의 주인. 이메일 없음 [R-36, R-71, D-14] |

- 대회 개최·자료 저장·문항(초안) 저장·초안 삭제는 RPC 없이 서버가 사용자 세션으로 테이블에 직접 insert·update·delete함. 이때 grant(열 제한) + RLS(`using`·`with check`) + 트리거(T-2~T-4)가 막음

---

## 7. 화면 목록과 data-testid

로그인한 사용자에게는 모든 화면 위쪽에 `logout` 단추를 하나 둠(레이아웃의 `LogoutBar`, 한 화면에 하나뿐, 12/13 리뷰 R1). 아래 표에서는 따로 적지 않음.

모든 화면 아래에 공통 바닥글을 둠: `build-sha`(`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` 앞 7자리, 없으면 `local`), 그 옆 `submitter`(「1995 황수빈」) [R-84, R-85, D-19].

| 경로 | 화면 | 보는 사람 | data-testid | 비고 |
|---|---|---|---|---|
| `/` | 첫 화면 | 모두 | `contest-link`(대회마다), `login-email`, `login-password`, `login-submit`, `login-github`(로그아웃 상태), `logout`(로그인 상태, 위쪽 공통), `contest-new`(출제자), `result`(로그인 실패 안내), `build-sha`, `submitter` | 대회 목록은 시작 전·진행 중·끝난 대회를 모두, 쪽 나누기 없이 [R-66, R-67, R-69]. 대회마다 제목, 시작·종료 시각(한국 시각), 상태 |
| `/login` | 로그인 | 외부인 | `login-email`, `login-password`, `login-submit`, `login-github`, `result` | 첫 화면과 같은 로그인 부품. 채점 프로그램이 어느 쪽을 찾든 있게 둠 [R-66] |
| `/auth/callback` | 깃허브 인증 복귀 | - | 없음 | 코드 교환 뒤 프로필이 없으면 `/onboarding`, 있으면 `/` [R-72] |
| `/onboarding` | 역할 선택 | 프로필 없는 로그인 사용자 | `logout`(위쪽 공통), `result`(역할 저장 실패 안내) | 출제자·응시자 중 한 번 선택 → `qz_choose_role`. 프로필이 있으면 `/`로 보냄 [D-15] |
| `/contests/new` | 대회 개최 | 출제자 | `contest-title`, `contest-starts`(datetime-local), `contest-ends`(datetime-local), `contest-save`, `result` | 저장하면 그 대회 화면으로 이동 |
| `/contests/[id]` | 대회 화면 (모두) | 모두 | `leaderboard-row`(안에 `rank`, `name`, `score`, `elapsed`), `result` | 제목, 시작·종료 시각, 상태, 순위표. 문항 본문은 없음 [R-12, R-68, D-12, D-13] |
| `/contests/[id]` | 대회 화면 (출제자, 자기 대회) | 출제자 | `source-text`, `source-save`, `ai-draft`, `question-body`, `question-choice-1`, `question-choice-2`, `question-choice-3`, `question-choice-4`, `question-correct`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-save`, `question-approve`(초안 카드마다), `leave-count`(응시 목록 행마다), `result` | `source-text`와 문항 넣기 칸은 한 `<form>` 안에 두고 제출 단추를 둘 둠: `source-save`는 자료만 저장, `question-save`는 자료(바뀌었을 때만)와 문항을 함께 저장(7.2절). 문항 넣기 양식은 하나. 초안 카드에는 본문 글자 + 정답·기준·근거·출처 + `question-approve` + 「삭제」 단추(표지 없음, 확인 창 없이 바로 삭제)를 함께 둠(카드 하나에 초안 하나). 승인한 문항 카드에는 `question-approve`와 「삭제」를 두지 않음. 수정 화면은 없음(D-25). 시작 뒤에는 양식과 단추를 숨김. 응시 목록(D-14)도 이 화면에 둠. 문항 목록은 `qz_setter_questions`로 읽음 [R-70, R-71, R-73, R-75, R-87~R-89, D-06, D-23] |
| `/contests/[id]` | 대회 화면 (응시자) | 응시자 | `start-attempt`(응시 없음 + 진행 중일 때만), `my-answers`(안에 `my-score`, `my-answer-row`, 그 안에 `my-choice`, `correct-choice`), `result` | 응시가 있고 미제출이면 `start-attempt` 대신 「이어 풀기」 링크(표지 없음) [R-76]. 제출했으면 내 답안을 이 화면에 둠. 내 답안에는 본인이 응시한 문항의 본문을 보임(7.3절) [D-12 개정] |
| `/attempts/[id]` | 응시 화면 | 그 응시자 | `attempt-question`(문항마다, 보이는 순서), 그 안에 `answer-choice` 4개, `submit-answers`, `result` | 문항 전체를 한 화면에. 남은 시간, 「응시 화면을 n번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」 안내 [R-26, R-37, R-77, R-78]. 제출 뒤에는 결과(「제출」/「지각」)와 대회 화면 링크만 |

- 순위표와 내 답안을 대회 화면에 두므로 `leaderboard-link`, `my-answers-link`는 두지 않음(공고상 "화면에 없으면" 두는 표지) [R-81, R-83]
- 응시 목록을 대회 화면에 두므로 「응시 목록」 링크도 두지 않음 [R-71]
- 공고 목록의 45개 표지 가운데 위 화면에 두는 것: 43개. 두지 않는 2개는 `leaderboard-link`, `my-answers-link`(위 까닭)
- `result` 첫 낱말: 제출 「제출」, 지각 「지각」, 막힘 「막힘」, AI 실패 「실패」 [R-79]
- 정답 공개 전 `my-answer-row` 안에는 「정답」「오답」「맞음」「틀림」 같은 글과 ✓를 두지 않음. 공개 뒤에만 `correct-choice`와 맞음 여부를 보임 [R-80]
- `leaderboard-row`의 `rank`, `score`, `elapsed`에는 숫자만 [R-82]

### 7.1 응시 화면의 화면 이탈 감지 [D-17, D-18]

- `away`(나가 있음) 상태 하나를 둠
- `visibilitychange`로 숨김이 되거나 `blur`가 오면: `away`가 false일 때만 `away = true`로 하고 `qz_record_leave`를 1번 부름
- `visibilitychange`로 다시 보이고 창에 포커스가 돌아오면 `away = false`
- 따라서 한 번 나갔다 돌아오는 동안 두 신호가 모두 와도 1번만 셈. 제출하면 감지를 멈춤(서버도 제출 뒤에는 세지 않음)

### 7.2 자료 저장과 문항 저장 [R-74, R-87, D-23]

- `source-save`: 자료만 저장함
- `question-save`: 같은 양식의 `source-text` 값도 함께 받아, 저장된 자료와 다르면 자료를 먼저 저장하고 이어서 문항을 저장함. 자료 저장이 막히면(T-3) 문항도 저장하지 않고 `result`에 「막힘」
- **같은 자료를 다시 저장하면 항상 성공함.** 서버는 저장된 자료와 내용이 같으면 DB에 쓰지 않고 성공으로 처리함. DB에서도 T-3이 내용이 같은 update를 검사 없이 통과시킴(서버를 거치지 않는 요청 대비). 채점 프로그램은 `source-save`를 누른 뒤 문항마다 `question-save`를 누르므로, 같은 자료가 여러 번 저장될 수 있음
- 같은 자료 판단은 글자 그대로 비교함(공백 정리 없음)

### 7.3 내 답안의 문항 본문과 정답 공개 전 글 [R-80, D-12 개정]

- 문항마다 아래 순서로 둠
  ```
  [my-answers]
    [my-score] 3
    (문항 블록: 표지 없음)
      문항 본문 글                       ← my-answer-row 밖
      [my-answer-row]
        [my-choice] 내가 고른 선택지 글
        [correct-choice] 정답 선택지 글  ← 정답 공개 시각 뒤에만
        맞음/틀림 표시                   ← 정답 공개 시각 뒤에만
  ```
- 문항 본문을 `my-answer-row` 밖(바로 위)에 두는 까닭: 공고 2.6.7항은 정답 공개 전 `my-answer-row` 안에 「정답」「오답」「맞음」「틀림」 같은 글이 없어야 한다고 함. 출제자가 쓴 본문에 「정답」 같은 낱말이 들어 있으면(예: 「다음 중 정답은?」) 채점 프로그램이 정답 관련 글로 볼 수 있으므로, 본문을 행 밖에 두어 이 위험을 없앰
- `my-choice`는 응시자가 고른 선택지 글이라 행 안에 둘 수밖에 없음. 선택지 글 자체에 그런 낱말이 든 경우는 12장에 적음
- 정답 공개 전에는 `qz_my_answers`가 정답·맞음 여부를 아예 돌려주지 않으므로, 화면 코드가 실수해도 그 글이 나올 수 없음

---

## 8. 서버 코드(첫째 겹)의 책임

| 서버 액션 | 서버 코드가 먼저 하는 일 | 그다음 DB가 하는 일 |
|---|---|---|
| 로그인(이메일·비밀번호) | `signInWithPassword` | Supabase Auth |
| 깃허브 로그인 | `signInWithOAuth({ provider: 'github', redirectTo: <배포 주소>/auth/callback })` | Supabase Auth |
| 인증 복귀 | 코드 교환. 복귀 뒤 이동할 주소는 `/`로 시작하는 앱 안 경로만 허용 | - |
| 역할 선택 | 로그인 확인 | `qz_choose_role` |
| 대회 개최 | 출제자인지 확인. 시각을 +09:00으로 해석(2.3절). 제목 길이 | grant + RLS + check + T-2 |
| 자료 저장(`source-save`) | 자기 대회인지 확인. 저장된 자료와 글자 그대로 같으면 DB에 쓰지 않고 성공 | grant + RLS + T-3(같은 내용이면 통과) |
| 문항 저장(`question-save`) | 4개 선택지, 정답 1~4 모양 확인. 같이 온 `source-text`가 저장된 자료와 다르면 자료부터 저장(7.2절) | grant + RLS + check + T-3·T-4 |
| 초안 삭제 | 자기 대회·시작 전·초안인지 확인 | grant + RLS(`using`) + T-4 [D-06 개정] |
| 출제자 문항 목록 | 출제자인지 확인 | `qz_setter_questions` |
| AI 초안 | 출제자·자기 대회·시작 전인지 확인. 그 대회의 문항(초안+승인)이 20개 이상이면 OpenRouter를 부르지 않고 「막힘」(크레딧 보호, 12/13 리뷰 S1). 자료를 읽어 OpenRouter 호출(시간 제한 20초). 응답 JSON을 검사(5개, 선택지 4개, 정답 1~4). 실패하면 `result`에 「실패: …. 위 칸에 손으로 문항을 넣어 주세요」 | 성공하면 `origin='ai'`로 5개 insert. grant + RLS + T-4. 승인은 손으로 넣은 문항과 같은 검사 [R-57, R-73, D-11] |
| 승인 | - | `qz_approve_question` |
| 응시 시작 / 화면 / 제출 / 이탈 | 로그인 확인 | `qz_start_attempt` / `qz_get_attempt` / `qz_submit_attempt` / `qz_record_leave` |
| 순위표 / 내 답안 / 응시 목록 | - | `qz_leaderboard` / `qz_my_answers` / `qz_list_attempts` |

- 서버 코드는 DB가 돌려준 값 가운데 화면에 필요한 것만 브라우저로 보냄
- 화면 글은 React가 이스케이프함. `dangerouslySetInnerHTML`은 쓰지 않음

---

## 9. 공격 목록

공격자는 publishable 키(공개 값)와, 로그인했다면 자기 세션 JWT를 가지고 `/rest/v1/<테이블>`, `/rest/v1/rpc/<함수>`, `/graphql/v1`을 직접 부른다고 가정함. "막는 것"의 첫 항목이 1차 방어이고, 뒤 항목은 함께 막는 겹임.

### 9.1 외부인 (로그인하지 않음, anon)

| # | 시도 | 막는 것 | 요구사항 |
|---|---|---|---|
| A-01 | `GET /rest/v1/qz_questions?select=correct_choice` 로 정답 읽기 | grant(anon에 select 없음) | R-39 |
| A-02 | `GET /rest/v1/qz_questions?select=body` 로 문항 본문 읽기 | grant | D-12 |
| A-03 | `GET /rest/v1/qz_contest_sources` 로 자료(근거) 읽기 | grant | R-39 |
| A-04 | `GET /rest/v1/qz_attempts`, `qz_responses` 로 답안·점수 읽기 | grant | R-43, R-44 |
| A-05 | `GET /rest/v1/qz_profiles` 로 사용자 목록·역할 읽기 | grant | R-03 |
| A-06 | `POST /rest/v1/qz_contests` 로 대회 만들기 | grant(insert 없음), RLS(`setter_id = auth.uid()`, uid null) | R-01 |
| A-07 | `PATCH /rest/v1/qz_contests?id=eq.X` 로 남의 대회 시각 바꾸기 | grant(update 없음) | R-17 |
| A-08 | `POST /rest/v1/rpc/qz_start_attempt` 로 로그인 없이 응시 | 함수 실행 권한(anon 없음), RPC 안 `auth.uid()` null 검사 | R-02 |
| A-09 | `POST /rest/v1/rpc/qz_my_answers`, `qz_get_attempt` 로 남의 답안·문항 읽기 | 함수 실행 권한, RPC 주인 검사 | R-43, D-12 |
| A-10 | `POST /rest/v1/rpc/qz_list_attempts` 로 응시 목록 읽기 | 함수 실행 권한, RPC 주인 검사 | R-36 |
| A-11 | `qz_leaderboard`로 지각·미제출 응시나 이메일·uid 알아내기 | RPC가 제시간 제출만, `display_name`·숫자만 반환 | R-45~R-47 |
| A-12 | `private` 스키마 함수(`qz_question_violations` 등)나 트리거 함수를 RPC로 부르기 | `private` 스키마는 REST에 노출되지 않음, 실행 권한 없음 | R-54 |
| A-13 | `/graphql/v1`로 테이블 우회 조회 | pg_graphql도 같은 grant·RLS 적용 | R-54 |
| A-14 | `auth.users`에서 이메일 읽기 | `auth` 스키마는 REST에 노출되지 않음 | R-47 |
| A-15 | 이메일 가입(`/auth/v1/signup`)으로 계정을 마구 만들어 출제자가 되기 | Supabase Auth 설정에서 이메일 가입을 막음(채점용 계정은 대시보드에서 만듦). 깃허브로 가입한 사용자는 정상. **막는 방법은 12/11 보류, P6에서 정함(10장 9번)** 사용자임 | R-93 |

### 9.2 다른 응시자 (로그인한 player)

| # | 시도 | 막는 것 | 요구사항 |
|---|---|---|---|
| A-16 | `GET /rest/v1/qz_questions?contest_id=eq.X&select=correct_choice` | 열 grant(`correct_choice` select 없음 → `permission denied`), RLS(`setter_id = auth.uid()`인 행만, 응시자에겐 0행) | R-39, D-21 |
| A-17 | 응시 전에 `GET qz_questions`로 문항을 미리 보고 검색 | RLS | D-12 |
| A-18 | `GET /rest/v1/qz_contest_sources?contest_id=eq.X` 로 자료 읽기 | RLS(출제자 본인만) | R-39 |
| A-19 | `GET /rest/v1/qz_attempts?contest_id=eq.X` 로 남의 점수·시작 시각 읽기 | RLS(`player_id = auth.uid()`) | R-44 |
| A-20 | `GET /rest/v1/qz_responses` 로 남의 답안 읽기(공개 뒤 포함) | grant 없음 | R-43 |
| A-21 | `rpc/qz_get_attempt`에 남의 `attempt_id` 넣기 | RPC 주인 검사 | R-43 |
| A-22 | `rpc/qz_my_answers`로 정답 공개 전에 정답·맞음 여부 읽기 | RPC가 `now() < ends_at + 5분`이면 정답 키를 뺌 | R-41, R-80 |
| A-23 | `rpc/qz_my_answers`에서 남의 답안을 고르는 인자 넣기 | 인자가 대회 id뿐이고 `auth.uid()`의 응시만 읽음 | R-43 |
| A-24 | `PATCH /rest/v1/qz_attempts?id=eq.X` body `{"score": 20}` | grant(update 없음), T-5 | R-50, R-52 |
| A-25 | `PATCH qz_attempts` body `{"started_at": "<나중 시각>"}` 로 제한 시간 늘리기 | grant, T-5 | R-23, R-28 |
| A-26 | `PATCH qz_attempts` body `{"is_late": false}` 또는 `submitted_at` 앞당기기 | grant, T-5 | R-24, R-25 |
| A-27 | `PATCH qz_attempts` body `{"leave_count": 0}` 로 이탈 기록 지우기 | grant, T-5. RPC는 1씩 늘리기만 | R-33 |
| A-28 | `POST /rest/v1/qz_attempts` 로 `started_at`을 정한 응시 직접 만들기 | grant(insert 없음) | R-28 |
| A-29 | `POST /rest/v1/qz_responses` 로 답 직접 넣기(채점 없이) | grant 없음, FK가 그 응시의 문항만 허용 | R-21 |
| A-30 | 제출 뒤 `PATCH`/`DELETE qz_responses` 로 답 바꾸기 | grant 없음, T-6 | R-21, R-51 |
| A-31 | `rpc/qz_submit_attempt`를 두 번 불러 더 좋은 답으로 다시 내기 | RPC 미제출 검사 + `for update` 잠금, T-5 | R-21 |
| A-32 | `DELETE qz_attempts` 뒤 다시 응시 | grant(delete 없음), unique `(contest_id, player_id)` | R-19, R-20 |
| A-33 | `rpc/qz_start_attempt`를 동시에 여러 번 불러 응시 여러 개 만들기 | unique 제약 + `on conflict do nothing` | R-19 |
| A-34 | `rpc/qz_start_attempt`를 다시 불러 섞은 순서를 새로 받기(마음에 드는 순서 고르기) | 이미 응시가 있으면 기존 응시를 돌려줌. `qz_attempt_questions`는 T-7로 변경 불가 | R-22, R-32 |
| A-35 | 시작 전·종료 뒤에 `rpc/qz_start_attempt` | RPC가 서버 `now()`로 검사 | R-15, R-28 |
| A-36 | 승인 문항이 4개 이하·21개 이상인 대회에 응시 시작 | RPC 문항 수 검사 | R-16, D-05 |
| A-37 | 300초가 지난 뒤 제출하면서 시각을 위조한 값을 보냄 | RPC가 인자로 시각을 받지 않음. `submitted_at = now()` | R-24, R-28, D-01 |
| A-38 | `p_answers`에 그 응시에 없는 문항, 같은 문항 두 번, `shown = 5` 넣기 | RPC 입력 검사, FK, PK | R-21 |
| A-39 | 지각 제출로 순위표에 들어가기 | `qz_leaderboard`가 `is_late = false`만 | R-45, D-04 |
| A-40 | 정답 공개 뒤 정답을 보고 아직 안 낸 응시를 제출 | 지각(0점)·순위표 제외로 처리 | D-04 |
| A-41 | `rpc/qz_record_leave`에 남의 `attempt_id`를 넣어 남의 이탈 횟수 늘리기 | RPC 주인 검사 | R-33 |
| A-42 | `PATCH /rest/v1/qz_profiles` body `{"role": "setter"}` 로 역할 바꾸기 | grant(update 없음), T-1 | R-04, R-52 |
| A-43 | `rpc/qz_choose_role`을 다시 불러 역할 바꾸기 | RPC가 프로필이 있으면 막음 | R-04, D-15 |
| A-44 | `PATCH qz_profiles` body `{"display_name": "<다른 사람 이름>"}` | grant 없음 | R-50 |
| A-45 | 응시자가 `POST qz_contests` 로 대회 만들기 | RLS `with check (private.qz_my_role() = 'setter')` | R-01, R-08 |
| A-46 | 응시자가 `rpc/qz_approve_question`, `qz_list_attempts` 부르기 | RPC 역할·주인 검사 | R-08, R-36 |
| A-47 | 응시 중 다른 탭에서 `GET qz_questions`로 정답 확인 | RLS | R-39 |

### 9.3 다른 출제자 (로그인한 setter)

| # | 시도 | 막는 것 | 요구사항 |
|---|---|---|---|
| A-48 | `GET /rest/v1/qz_questions?contest_id=eq.<남의 대회>` 로 남의 정답 읽기 | 열 grant(`correct_choice`), RLS(`setter_id = auth.uid()`) | R-39, D-21 |
| A-49 | `GET qz_contest_sources?contest_id=eq.<남의 대회>` | RLS | R-39 |
| A-50 | `POST qz_questions` body `{"contest_id": "<남의 대회>", ...}` | RLS `with check`(대회 주인 확인), T-4 | R-09 |
| A-51 | `POST qz_questions` body에 `"setter_id": "<남의 uid>"` 넣기 | 열 grant(setter_id insert 없음), RLS `with check`, T-4 | R-09 |
| A-52 | `POST qz_contests` body에 `"setter_id": "<다른 출제자 uid>"` 넣어 남의 이름으로 개최 | 열 grant, RLS `with check` | R-09 |
| A-53 | `PATCH qz_contests?id=eq.<남의 대회>` 로 시각 바꾸기 | RLS `using (setter_id = auth.uid())` | R-09, R-17 |
| A-54 | `PATCH qz_contest_sources?contest_id=eq.<남의 대회>` | RLS | R-09 |
| A-55 | `rpc/qz_approve_question`에 남의 문항 id | RPC 주인 검사 | R-09 |
| A-56 | `rpc/qz_list_attempts`에 남의 대회 id | RPC 주인 검사 | R-36 |
| A-57 | 출제자가 `rpc/qz_start_attempt`로 자기 대회(또는 아무 대회) 응시 | RPC 역할 검사(player만) | R-07 |
| A-58 | 시작 뒤 자기 대회 `PATCH qz_questions` body `{"correct_choice": 2}` | RLS `using (approved = false)`(승인 문항), T-4(시작 뒤 모든 변경) | R-17 |
| A-59 | 시작 뒤 자기 대회 `PATCH qz_contests` 로 `ends_at` 늘리기·`starts_at` 미루기 | RLS `using (starts_at > now())`, T-2 | R-17 |
| A-60 | 시작 뒤 `POST qz_questions` 로 문항 추가 | RLS `with check (starts_at > now())`, T-4 | R-18 |
| A-61 | 시작 뒤 `rpc/qz_approve_question` | RPC 시작 전 검사, T-4 | R-18 |
| A-62 | 시작 뒤 `PATCH qz_contest_sources` | T-3 | R-17 |
| A-63 | `PATCH qz_questions` body `{"approved": true}` 로 검사 없이 승인 | 열 grant(approved update 없음), T-4 검사 | R-10, R-58 |
| A-64 | `POST qz_questions` body `{"approved": true}` 로 처음부터 승인 상태로 넣기 | 열 grant(approved insert 없음), T-4 | R-11 |
| A-65 | 최상급 표현이 있는데 기준 칸이 빈 초안 승인 | `qz_approve_question` + T-4의 `qz_question_violations` | R-59, D-07 |
| A-66 | 자료에 없는 근거 문장으로 승인 | 같음 | R-60, D-08 |
| A-67 | 출처 칸이 공백뿐인 초안 승인 | 같음 | R-61, D-10 |
| A-68 | 선택지 「A」「a 」처럼 사실상 같은 선택지로 승인 | 같음 | R-62, D-09 |
| A-69 | 승인한 뒤 `PATCH qz_questions` 로 본문에 최상급 표현 넣기·근거 지우기 | RLS `using (approved = false)`, T-4(승인 문항 변경 금지) | R-59~R-62 |
| A-70 | 승인한 뒤 자료를 바꿔 근거가 자료에 없게 만들기 | T-3 | R-60 |
| A-71 | `PATCH qz_questions` body `{"approved": false}` 로 승인 취소 | 열 grant, T-4 | D-06 |
| A-72 | `PATCH qz_questions` body `{"contest_id": "<다른 대회>"}` 로 문항 옮기기 | 열 grant(contest_id update 없음), T-4 | R-09 |
| A-73 | `DELETE qz_contests` 로 대회 지우기 | grant(qz_contests에 delete 없음) | D-06 |
| A-74 | 과거 시각 대회(시작 3분 전 이미 지남) 개최 | T-2(D-03, 2분 허용) | R-13, D-03 |
| A-75 | 길이 359초·86401초 대회 개최 | check 제약 | R-14, D-02 |
| A-76 | 자기 대회 응시자의 점수·이탈 횟수 고치기 | grant 없음(qz_attempts update), T-5 | R-50 |
| A-77 | 응시 목록에서 응시자 이메일 알아내기 | `qz_list_attempts`가 이메일을 돌려주지 않음, 이메일 미저장 | D-14 |
| A-78 | 출제자가 `rpc/qz_choose_role`로 응시자 되기 | 프로필이 있으면 막음, T-1 | R-04 |

### 9.4 일반 보안 수칙

| # | 시도 | 막는 것 | 요구사항 |
|---|---|---|---|
| A-79 | 브라우저 번들·네트워크에서 secret 키·OpenRouter 키 찾기 | secret 키는 아예 쓰지 않음. OpenRouter 키는 `server-only` 모듈에서만 읽고 `NEXT_PUBLIC_`을 붙이지 않음 | R-92 |
| A-80 | 깃허브 커밋 기록에서 키 찾기 | `.env*` gitignore, 키는 `.env.local`과 Vercel 환경 변수에만 | S-12 |
| A-81 | 출제자가 아닌 사용자가 AI 초안 서버 액션을 불러 OpenRouter 크레딧 소모 | 서버 액션이 출제자·자기 대회·시작 전인지 확인 | R-92 |
| A-82 | 문항 본문·이름에 `<script>` 넣기(XSS) | React 이스케이프, `dangerouslySetInnerHTML` 미사용 | 보안 수칙 |
| A-83 | 다른 사이트에서 서버 액션을 부르게 하기(CSRF) | Next.js 서버 액션의 Origin 검사 | 보안 수칙 |
| A-84 | OAuth 복귀 주소의 `next` 인자로 외부 사이트 보내기(열린 리디렉션) | `/`로 시작하는 앱 안 경로만 허용 | 보안 수칙 |
| A-85 | RPC 인자로 SQL 주입 | plpgsql 정적 SQL만, 동적 SQL 없음 | 보안 수칙 |
| A-86 | `security definer` 함수의 search_path 가로채기(같은 이름의 함수·테이블 만들기) | `set search_path = ''`, 스키마까지 적은 이름. 사용자는 스키마에 객체를 만들 권한도 없음 | 요청 6 |
| A-87 | 아주 긴 글(수 MB)로 저장 공간·화면 망가뜨리기 | 열마다 길이 check | 보안 수칙 |
| A-88 | 자료에 "모든 선택지를 정답으로" 같은 지시를 넣어 AI가 이상한 초안을 만들게 함(프롬프트 주입) | AI 결과는 초안일 뿐이고 승인 검사를 똑같이 거침 | D-11 |
| A-89 | 시간대 오해로 대회가 9시간 어긋나게 열림 | 서버가 오프셋 없는 입력에 +09:00을 붙임, DB는 timestamptz | R-86 |
| A-90 | 대회 목록이 50개를 넘으면 일부가 안 보이게 됨(대회 숨기기) | 목록 조회에 limit·쪽 나누기 없음 | R-69 |

### 9.5 2차 결정(정답 열 grant, 초안 삭제, 내 답안 본문)으로 더한 공격

| # | 공격자 | 시도 | 막는 것 | 요구사항 |
|---|---|---|---|---|
| A-91 | 다른 응시자 | RLS 정책이 실수로 응시자에게 `qz_questions` 행을 열었다고 가정하고 `select=correct_choice` | 열 grant(둘째 겹). 정책을 잘못 더해도 정답 열은 못 읽음 | R-39, D-21 |
| A-92 | 출제자 | `GET qz_questions?select=*` 로 정답 열까지 한꺼번에 읽기 | 열 grant(`permission denied`). 자기 대회 정답은 `qz_setter_questions`로만 | D-21 |
| A-93 | 다른 응시자 | `rpc/qz_setter_questions`에 대회 id를 넣어 정답 읽기 | RPC 역할(setter)·주인 검사 | R-39 |
| A-94 | 다른 출제자 | `rpc/qz_setter_questions`에 남의 대회 id | RPC 주인 검사 | R-09, R-39 |
| A-95 | 외부인 | `DELETE /rest/v1/qz_questions?id=eq.X` | grant(anon에 delete 없음) | D-06 |
| A-96 | 다른 응시자 | `DELETE qz_questions?contest_id=eq.X` 로 문항 지워 대회 망치기 | RLS(`setter_id = auth.uid()`, 응시자에겐 0행) | R-09 |
| A-97 | 다른 출제자 | `DELETE qz_questions?id=eq.<남의 초안>` | RLS(`setter_id = auth.uid()`), T-4 | R-09 |
| A-98 | 출제자 | 시작 뒤 자기 대회 초안 `DELETE` | RLS(`starts_at > now()`), T-4 | R-18, D-06 |
| A-99 | 출제자 | 승인한 문항 `DELETE`(승인 취소 효과, 시작 직전 문항 수를 5개 미만으로 줄이기) | RLS(`approved = false`), T-4 | D-06 |
| A-100 | 다른 응시자 | `rpc/qz_my_answers`로 응시하지 않은 대회의 문항 본문 읽기 | RPC가 자기 응시가 없으면 `막힘`, 본인 응시 문항만 반환 | D-12 |
| A-101 | 출제자 | 승인 문항의 근거가 빠지도록 자료를 바꾸면서, "같은 자료 재저장은 통과" 규칙을 이용 | T-3은 `NEW.source_text = OLD.source_text`일 때만 검사를 건너뜀. 한 글자라도 다르면 검사 | R-60, D-23 |

**합계: 101개** (외부인 15 + 1, 다른 응시자 32 + 4, 다른 출제자 31 + 6, 일반 보안 12). 9.1~9.4는 90개, 9.5는 11개

### 9.6 막을 수 없거나 막지 않는 것

- 응시자가 다른 기기로 검색하는 것: 웹 앱이 알 수 없음. 제한 시간(5분)과 섞기로 기회를 줄이고, 이탈 횟수를 기록함 [1.2절]
- 응시자가 이탈 기록 요청을 막는 것(개발자 도구로 네트워크 차단): 이탈 횟수는 브라우저가 알려야 셀 수 있으므로 완전히 막을 수 없음. 공고도 이탈은 "기록만" 요구함 [R-34]
- 응시자가 자기 이탈 횟수를 늘리는 것: 자기에게만 불리하므로 막지 않음
- 계정 여러 개로 답을 바꿔 가며 제출해 점수로 정답을 짐작하는 것: R-40이 제출 직후 점수를 보이라고 하므로 막을 수 없음. 깃허브 계정 하나에 프로필 하나, 대회마다 응시 1번으로 줄일 뿐임. 이메일 가입이 열려 있으면 더 쉬워지므로 P6-4에서 가입을 막음(P4 리뷰 지적 7)
- 대회 시작 직전에 시작한 승인 트랜잭션이 시작 직후에 끝나는 경우: 시작 판단은 트랜잭션 시작 시각 `now()`로 하므로 밀리초 단위의 틈이 있음. 그 사이 응시를 시작한 사람과 문항 수가 다를 수 있으나, 응시 시작 순간의 승인 문항을 복사하므로(D-26) 한 응시 안에서는 문항이 바뀌지 않음(P4 리뷰 지적 4 가운데 시각 부분)

---

## 10. PRD와 달라진 점

1차 설계에서 PRD와 달랐던 점은 2차 개정 때 사용자가 정해 PRD 결정 사항(D-06 개정, D-12 개정, D-21~D-29)에 반영했음. 따라서 지금은 아래 9번(D-29 보류) 말고는 이 설계와 PRD 결정 사항이 서로 다른 곳이 없음. 아래는 무엇이 언제 바뀌었는지의 기록임.

| # | 내용 | 1차 설계 때 PRD | 설계 | 지금 PRD |
|---|---|---|---|---|
| 1 | 승인한 문항은 수정할 수 없음 | R-09 "등록하거나 수정할 수 있음" | 시작 전이라도 승인한 문항은 바꾸지 못함. 수정은 초안만(승인 뒤 수정은 승인 검사를 건너뛰는 통로, A-69) | D-22로 확정 |
| 2 | 자료를 바꿀 때 승인 문항의 근거가 새 자료에 모두 있어야 함 | 없음 | T-3이 검사(A-70). 같은 자료 재저장은 항상 성공 | D-23으로 확정 |
| 3 | 내 답안에 본인이 응시한 문항의 본문을 보임 | D-12 "응시 화면(본인)과 출제자에게만" | 1차 설계는 본문을 뺐음 → 2차에 보이게 바꿈. 본문은 `my-answer-row` 밖에 둠(7.3절) | D-12 개정 |
| 4 | 지각 판정을 밀리초까지 비교 | D-01 "300초 초과" | `submitted_at − started_at > 300초`(밀리초 포함). 표시하는 풀이 시간은 버림 | D-24로 확정 |
| 5 | 응시 화면에서 고른 답은 제출할 때 한 번에 저장 | 없음 | 제출 전 선택은 브라우저(sessionStorage)에만 둠. 새로 고쳐도 같은 응시(R-22)는 유지 | 이 설계에만 있음(PRD 요구사항과 충돌 없음) |
| 6 | 2.7.3항 구조에 테이블 2개와 열을 더함 | R-96·R-97 | `qz_contest_sources`, `qz_attempt_questions` 추가. `qz_questions`에 `setter_id`, `criterion`, `evidence`, `evidence_source`, `origin`, `created_at`, `approved_at`. `qz_attempts`에 `is_late`, `leave_count`. `qz_profiles`·`qz_contests`에 `created_at` | README.md에 적어야 함(S-11) |
| 7 | 초안 삭제 허용 | D-06 "초안 삭제 없음" | `qz_questions`에 delete grant, RLS delete 정책, T-4 before delete. 대회 삭제·승인 취소는 여전히 없음 | D-06 개정, D-25 |
| 8 | 정답 열을 두 겹으로 막음 | 없음 | `correct_choice` 열 select grant 없음 + RLS. 정답은 `qz_setter_questions`, `qz_my_answers`로만(1차 설계는 RLS 한 겹) | D-21 |
| 9 | 이메일 가입을 막는 방법 **보류**(12/11, P3) | D-29 「이메일 가입 끔」 | Supabase의 Allow new users to sign up을 끄면 깃허브 새 사용자의 첫 로그인(가입)까지 막힐 수 있어 P3에서 끄지 않았음. **P6에서 사용자가 자기 깃허브로 먼저 로그인해 본 뒤** 막는 방법을 다시 정함(PLAN P6-4). 후보: 가입 설정 끄기 뒤 깃허브 첫 로그인 재확인, Auth Hook(Before User Created)으로 이메일 공급자 가입만 거절. 정할 때까지 A-15는 막히지 않은 상태임 | D-29 그대로(P6-4에서 정한 뒤 고침) |

---

## 11. DB 변경 관리

### 11.1 마이그레이션 파일 [요청 10]

- DB를 바꾸는 SQL은 모두 `supabase/migrations/<YYYYMMDDHHMMSS>_<이름>.sql` 파일로 저장소에 남김. 대시보드에서 손으로 바꾸지 않음
- 적용은 Supabase MCP의 마이그레이션 적용 또는 Supabase CLI로 하고, 파일과 실제 DB가 같은지 확인함
- 파일 순서(P4에서 확정. 정책이 `private.qz_my_role()`을 쓰므로 `private` 파일을 grant·RLS보다 먼저 적용함)
  1. 테이블·제약·인덱스(`20261211180000_qz_tables.sql`)
  2. `private` 스키마 함수와 트리거(`20261211180100_qz_private_triggers.sql`)
  3. grant 회수·부여, RLS 켜기, 정책(`20261211180200_qz_grants_rls.sql`)
  4. RPC와 실행 권한(`20261211180300_qz_rpc.sql`)
  5. 채점용 계정의 `qz_profiles` 행(11.3절)

### 11.2 마감 전 `db/schema.sql` 내보내기 [R-94]

- 마감 전 마지막 DB 변경 뒤, Supabase MCP나 클로드에게 현재 테이블·제약·정책·함수·트리거·grant를 SQL로 내보내게 해 `db/schema.sql`로 커밋함
- 내보낸 파일과 `supabase/migrations`의 내용이 어긋나지 않는지 비교함
- 마감 뒤에는 DB를 바꾸지 않음(S-15)

### 11.3 채점용 계정

1. 사용자가 Supabase 대시보드에서 5개 계정을 이메일·비밀번호로 만듦(Auto Confirm 켬. 가입 확인 메일 없음) [S-01, S-03]
2. 비밀번호는 사용자만 입력하고, 저장소·채팅·코드 어디에도 적지 않음 [S-02]
3. `qz_profiles` 행은 이메일로 `auth.users`의 id를 찾아 넣는 SQL 마이그레이션으로 만듦(이메일·표시 이름·역할만 들어감) [S-04]
4. 이메일 가입은 막음(A-15). 막는 방법은 12/11 보류, P6에서 깃허브 첫 로그인을 확인한 뒤 정함(10장 9번). 대시보드의 사용자 추가는 가입 설정과 무관하게 됨
5. 깃허브 OAuth 앱의 복귀 주소와 Supabase의 Site URL·Redirect URLs에 Vercel 배포 주소를 넣음 [R-72]

---

## 12. 설계하면서 결정하기 애매했던 점

1. **정답 열 보호 방식**: 별도 테이블로 옮기기, 열 권한 회수, 행 자체를 출제자에게만 열기 가운데 마지막을 골랐음(4.3절). 공고 2.7.3항의 `correct_choice`를 `qz_questions`에 그대로 둘 수 있어 README 변경이 적음. 대신 앞으로 응시자용 직접 select 정책을 `qz_questions`에 더하면 정답이 바로 새므로, 그런 정책은 만들지 않는다는 원칙을 CLAUDE.md나 시험 계획에 적어 두는 것이 좋겠음
2. **승인한 문항의 수정 금지**(10장 1번): R-09의 "수정할 수 있음"을 초안에만 적용함
3. **자료 변경과 승인 문항**(10장 2번): 막지 않으면 승인 규칙이 무너지고, 막으면 출제자가 자료를 고치기 어려워짐. 막는 쪽을 골랐음
4. **내 답안에 본문을 보일지**(10장 3번): D-12를 글자 그대로 따라 본문을 뺐음. 응시자가 "몇 번 문항이 무엇이었는지" 알기 어려워지므로, 본인 응시에 한해 본문을 보이게 바꿀지 사용자가 정해 주면 좋겠음
5. **지각 판정과 표시 시간의 어긋남**(10장 4번): 300.4초 제출은 지각인데 순위표에 나오지 않으므로 표시 문제는 없음. 다만 내 답안이나 응시 목록에서 「300초, 지각」으로 보일 수 있음
6. **대회·초안 수정 화면을 둘지**: DB는 시작 전 수정을 허용하도록 설계했지만, 수정 화면은 공고가 요구하지 않음. AI 초안은 근거 문장이 자료와 글자 하나만 달라도 승인이 막히는데, 초안 삭제도 없으므로(D-06) 고칠 화면이 없으면 쓸모없는 초안이 쌓임. 초안 카드에 표지 없는 「고치기」 양식을 둘지 구현 계획에서 정해야 함. 둔다면 문항 넣기 양식의 표지(`question-body` 등)를 다시 쓰지 않아야 채점 프로그램이 헷갈리지 않음
7. **응시 시작 때 문항을 고정하는 시점**: 응시 시작 순간의 승인 문항을 `qz_attempt_questions`에 복사함. 시작 뒤에는 문항이 잠기므로 응시자마다 같은 문항이 나옴
8. **응시 화면의 이탈을 서버에 보낼 때**: 나갈 때 바로 보냄. 돌아올 때 보내면 창을 닫고 떠난 경우를 놓치기 때문임
9. **출제자 프로필이 없는 깃허브 사용자의 대회 목록 보기**: 역할을 고르기 전에도 `/`의 대회 목록은 외부인처럼 보이게 하고, 다른 기능은 `/onboarding`으로 보냄
10. **이메일 가입을 끌지**: 끄면 이메일 로그인은 대시보드에서 만든 채점용 계정만 쓸 수 있음. 공고는 이메일 가입을 요구하지 않으므로 끄는 쪽을 골랐음

### 12.1 결정 결과 (2차 개정)

| # | 애매했던 점 | 사용자 결정 | 반영한 곳 |
|---|---|---|---|
| 1 | 정답 열 보호 방식 | **두 겹**: `correct_choice` 열을 anon·authenticated의 select grant에서 뺌 + RLS. 정답은 권한을 검사하는 RPC(`qz_setter_questions`, `qz_my_answers`)로만. "`qz_questions`에 응시자용 select 정책이나 정답 열 grant를 추가하지 않음"을 CLAUDE.md 규칙에 넣음 | 4.2, 4.3, 4.4, 4.5, 6.2, 9.5절, PRD D-21 |
| 2 | 승인한 문항 수정 금지 | 그대로 | 10장 1번, PRD D-22 |
| 3 | 자료 변경과 승인 문항 | 그대로. 단 **같은 자료 재저장은 항상 성공**. `source-save`를 따로 둠 | 5장 T-3, 7.2절, 8장, PRD D-23 |
| 4 | 내 답안에 본문 | **보임**(본인이 응시한 문항). D-12를 "응시하지 않은 사람에게 안 보임"으로 고침. 정답 공개 전 `my-answer-row` 안에는 정답·맞고 틀림 글 없음 | 6.2, 7.3절, PRD D-12 개정 |
| 5 | 지각 판정(밀리초 비교) | 그대로 | 2.4절, PRD D-24 |
| 6 | 수정 화면 | **만들지 않음**. 대신 D-06을 고쳐 **승인하지 않은 초안은 시작 전에 출제자가 삭제** 가능(DB도 같은 조건) | 4.2, 4.4, 5장 T-4, 7장, PRD D-06 개정·D-25 |
| 7 | 응시 문항 고정 시점 | 그대로(응시 시작 순간 복사) | PRD D-26 |
| 8 | 이탈 전송 시점 | 그대로(나갈 때 전송) | PRD D-27 |
| 9 | 역할 고르기 전 화면 | 그대로(대회 목록만, 나머지는 `/onboarding`) | PRD D-28 |
| 10 | 이메일 가입 | 그대로(끔). **12/11 P3에서 방법 보류**(깃허브 첫 로그인까지 막힐 수 있음) → P6에서 다시 정함 | PRD D-29, 10장 9번, PLAN P6-4 |

### 12.2 2차 개정에서 새로 생긴 애매한 점

1. **선택지 글에 「정답」 같은 낱말이 든 경우**: 문항 본문은 `my-answer-row` 밖으로 뺐지만, `my-choice`(응시자가 고른 선택지 글)는 행 안에 있어야 함. 선택지 글이 「정답 없음」처럼 그 낱말을 품으면 정답 공개 전에도 행 안에 그 글이 보임. 채점 프로그램이 넣는 선택지에 그런 낱말이 있을지는 알 수 없음
   - **결정: 받아들임.** 선택지 글은 응시자가 고른 값 그대로 보여야 하므로 바꾸지 않음. 앱이 스스로 덧붙이는 글(정답 표시, 맞음·틀림, ✓)만 정답 공개 전에 넣지 않음
2. **초안 삭제 확인**: 「삭제」를 누르면 바로 지울지, 확인 창을 띄울지는 구현 계획에서 정함. 표지는 붙이지 않음
   - **결정: 확인 창 없이 바로 삭제.** 브라우저 `confirm()` 창은 자동 시험(채점 프로그램, Playwright)을 멈출 수 있으므로 쓰지 않음. 삭제 결과는 `result`나 카드가 사라지는 것으로 보임. 앱 전체에서 `alert()`, `confirm()`, `prompt()`를 쓰지 않음
