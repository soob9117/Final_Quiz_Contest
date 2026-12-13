# 공정한 온라인 퀴즈 대회

출제자는 대회를 열고 자료에 근거한 사지선다 문항을 냅니다. 응시자는 응시를 시작한 때부터 5분 안에 문항을 풉니다. 대학 기말 과제 「공정한 온라인 퀴즈 대회 웹 앱 만들기」의 제출물입니다(제출자 1995 황수빈).

## 앱 주소

- 배포 앱: https://quiz-contest-soob9117.vercel.app
- 화면 바닥글에 배포한 커밋 번호(`build-sha`)와 제출자(`submitter`)가 보입니다.

## 쓰는 법

**외부인(로그인하지 않은 사람)**
1. 첫 화면에서 모든 대회 목록(시작 전·진행 중·끝남)을 봅니다.
2. 대회를 누르면 순위표만 볼 수 있습니다. 순위표에는 제한 시간 안에 제출한 응시만 나옵니다.
3. 첫 화면에서 이메일·비밀번호 또는 「깃허브로 로그인」으로 로그인합니다. 깃허브로 처음 로그인하면 「출제자로 시작」 또는 「응시자로 시작」을 한 번 고릅니다(나중에 바꿀 수 없음).

**출제자**
1. 첫 화면의 「대회 열기」에서 제목과 시작·종료 시각(한국 시각, 6분~24시간)을 넣어 대회를 엽니다.
2. 대회 화면에서 자료를 저장하고, 문항(본문, 선택지 4개, 정답, 판단 기준, 자료 속 근거 문장, 출처)을 직접 넣거나 「이 자료로 AI 초안 5개 만들기」로 초안을 만듭니다. 초안은 「승인」해야 출제되고, 승인한 문항은 고칠 수 없습니다. 승인한 문항이 5~20개일 때만 응시자가 응시를 시작할 수 있습니다.
3. 대회가 시작되면 문항을 바꿀 수 없고, 대회 화면에서 응시 목록(제출 여부, 지각, 점수, 화면 이탈 횟수)과 순위표를 봅니다.

**응시자**
1. 진행 중인 대회 화면에서 「응시 시작」을 누릅니다. 한 대회에는 한 번만 응시할 수 있습니다.
2. 응시 화면에서 문항 전체를 풀고 5분 안에 「제출」합니다. 문항과 선택지 순서는 응시자마다 섞이고, 새로 고치거나 다시 들어와도 같은 응시를 「이어 풀기」로 이어서 풉니다. 5분이 지나 내면 지각으로 0점입니다.
3. 제출한 뒤 대회 화면에서 내 답안과 점수를 보고, 정답은 대회가 끝나고 5분 뒤부터 봅니다.

## 접근 제한 방식

**강의 7장 방식과 강의 8장 방식, 2가지 방식을 함께 씁니다.**

- 강의 7장 방식: 서버 코드(Next.js 서버 컴포넌트와 서버 액션)가 로그인한 사용자를 확인하고, 그 사용자가 볼 데이터만 골라 화면을 만듭니다. 정답은 응시 화면에 보내지 않습니다.
- 강의 8장 방식: Supabase 로그인과 DB 접근 제한을 씁니다. 7개 테이블 모두 RLS를 켜고, 테이블·열 권한(grant)을 필요한 것만 줍니다. 정답 열 `qz_questions.correct_choice`에는 select 권한이 없고, 정답은 권한을 검사하는 RPC(`security definer` 함수)로만 돌려줍니다. 시간 규칙(시작 전에만 문항 수정, 5분 제한, 한 번만 응시)은 트리거와 RPC가 DB 시각으로 검사합니다.
- 앱은 Supabase publishable 키와 로그인 쿠키만 씁니다. secret 키, OpenRouter 키, DB 비밀번호는 코드와 저장소에 없고, OpenRouter 키는 Vercel 서버 환경 변수에만 있습니다.
- 이메일 가입과 익명 로그인은 Supabase Auth 훅(Before User Created, `qz_hook_before_user_created`)으로 거절합니다. 이메일 로그인은 대시보드에서 만든 채점용 계정만 씁니다.

## 공고 2.7.3항에서 바꾼 DB 구조

공고 목록의 테이블·열 이름은 그대로 두고(`qz_profiles.role`도 그대로), 아래를 더했습니다. 전체 정의는 [`db/schema.sql`](db/schema.sql)에 있습니다.

| 테이블 | 바뀐 것 | 까닭 |
|---|---|---|
| `qz_contest_sources` | **새 테이블**: `contest_id`(PK, FK `qz_contests`), `setter_id`, `source_text`, `updated_at` | 자료에는 정답의 근거가 들어 있어, 누구나 읽는 `qz_contests`와 나눠 출제자만 읽게 함 |
| `qz_attempt_questions` | **새 테이블**: `attempt_id`, `question_id`(함께 PK), `position`, `choice_order` | 응시마다 섞은 문항·선택지 순서를 저장해 새로 고쳐도 같은 순서를 보임 |
| `qz_questions` | 열 더함: `setter_id`, `criterion`(판단 기준), `evidence`(근거 문장), `evidence_source`(출처), `origin`(`manual`/`ai`), `created_at`, `approved_at` | 승인 조건 검사, AI 초안 구분 |
| `qz_attempts` | 열 더함: `is_late`(지각), `leave_count`(화면 이탈 횟수) | 지각 0점 처리, 이탈 기록 |
| `qz_profiles`, `qz_contests` | 열 더함: `created_at` | 만든 시각 |
| `qz_responses` | 열은 그대로. 외래 키 `(attempt_id, question_id)`가 `qz_attempt_questions`를 가리킴 | 그 응시에 나온 문항에만 답할 수 있게 함 |

열의 형식: `choices`는 `text[]`(4개), `correct_choice`와 `qz_responses.choice`는 `smallint`(1~4, 섞기 전 순서의 번호)입니다.

## 저장소 구성

단계별 문서는 공고 3.3절 2번의 기본 경로에 있습니다.

| 무엇 | 경로 |
|---|---|
| PRD | `docs/PRD.md` |
| 설계 | `docs/DESIGN.md` |
| 구현 계획 | `docs/PLAN.md` |
| 시험 계획 | `docs/TEST-PLAN.md` |
| 클로드 작업 규칙 | `CLAUDE.md` |
| 커스텀 명령어 | `.claude/commands/` (`attack-test`, `check-deploy`) |
| 스킬 | `.claude/skills/` (`evidence`, `testid-check`) |
| 서브에이전트 | `.claude/agents/` (`rules-reviewer`, `security-reviewer`) |
| DB 정의 | `db/schema.sql`(실제 DB에서 내보냄), 마이그레이션 `supabase/migrations/` |
| 앱 코드 | `src/` |
| 공격 시험 도구 | `tests/attacks/` |
| 보고서와 캡처 | `report/` |

## 로컬에서 실행

1. `npm install`
2. 저장소 맨 위에 `.env.local`을 만들고 아래 이름의 값을 넣습니다(값은 저장소에 올리지 않음).
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase 프로젝트 주소와 publishable 키
   - `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`: AI 초안용(없으면 AI 초안만 실패 안내가 나옴)
3. `npm run dev` 뒤 http://localhost:3000 을 엽니다.
