# PLAN: 구현 계획

- 기준 문서: `docs/기말_과제_공고_261204.pdf`, `docs/PRD.md`(D-01~D-29), `docs/DESIGN.md`(공격 목록 A-01~A-101)
- 시험 방법과 결과 기록은 `docs/TEST-PLAN.md`
- 지금: 2026-12-11(금) 오후 / 마감: **2026-12-14(월) 23:59** (마감 뒤에는 기본 브랜치 커밋·배포, DB·Vercel 설정 변경 금지, S-15)
- 표기: **[사용자]** = 사용자가 직접 하는 일(클로드는 하지 않음). 나머지는 클로드가 하고 사용자에게 보고함

---

## 다음 세션 인수인계 (12/11 23:20 KST 기준)

- **끝난 단계**: P0~P5. 다음은 **P6 로그인과 역할**(P6-1부터)
- **주소·식별자**: 배포 https://quiz-contest-soob9117.vercel.app (main → Production), Supabase 프로젝트 `final-quiz`(ref `ifcklugwuyulhxqrhjnk`, Supabase MCP 인증됨). `.env.local`에 URL·publishable 키가 있음(OpenRouter 키는 P7에서)
- **DB 상태**: 마이그레이션 4개 적용(테이블 7·정책 12·트리거 7·RPC 10, 모두 RLS 켜짐). `qz_profiles`에 채점용 5행(출제자1·2 setter, 응시자1~3 player). 그 밖의 행은 없음
- **쓸 수 있는 보조 파일**: 에이전트 종류 `security-reviewer`, `rules-reviewer`. 스킬 `testid-check`, `evidence`. 명령어 `/check-deploy`, `/attack-test`
- **열린 일과 주의**
  1. **P6-4 이메일 가입 막기 방법 미정**(P3-4 보류분, A-15). 함께 Anonymous sign-ins가 꺼져 있는지 확인(P4 리뷰어 언급)
  2. 깃허브 `auth.identities.identity_data`에 `user_name` 키가 있는지 **확인하지 않음**. P6 첫 깃허브 로그인 뒤 MCP로 확인. 없으면 표시 이름이 `사용자-xxxxxx`가 됨
  3. **P5-2는 PLAN과 다르게 함**: 마이그레이션 파일 없이 MCP `execute_sql`로 직접 넣음(작업 원칙 5와 다름). 12/11 사용자 결정: 파일로 남기지 않고 다시 적용하지 않음
  4. 로컬 마이그레이션 파일 이름(`20261211180000…`)과 원격 기록 버전(`20261211120812…`)이 다름. 내용은 같음
  5. `get_advisors`(security, 12/11 14:16 UTC) 결과: `rls_enabled_no_policy`(INFO, `qz_attempt_questions`·`qz_responses`) = 설계대로(RPC로만 접근). `anon/authenticated_security_definer_function_executable`(WARN, RPC 10개) = 설계대로(함수 안에서 로그인·역할·주인 검사, `qz_leaderboard`만 anon 공개). `auth_leaked_password_protection`(WARN) = 켜지 않기로 함(12/11 사용자 결정)
  6. P4 적용 때 마이그레이션 1~3 사이 약 1분 동안 기본 권한·RLS 꺼짐 상태였음(행 0개). 앞으로 테이블과 권한은 한 마이그레이션에 넣음
  7. TEST-PLAN: `qz_questions` 쓰기 시험은 `Prefer: return=minimal`로(정답 열 SELECT 권한이 없어 42501로 거짓 「막힘」이 남)
  8. 보고서 초안: 2.5절 1번(Playwright MCP 대화) 비어 있음. 2.6절 `rules-reviewer`·스킬 행 비어 있음
  9. Next.js 16.5.1은 학습 자료와 다름. 코드 쓰기 전에 `node_modules/next/dist/docs/` 확인(AGENTS.md)

---

## 0. 작업 원칙

1. **순서**: 뼈대·바닥글 배포 → DB(migrations) → 기본 기능 8가지(공고 3.1.1항) → 규칙(공고 2장) → 허점 막기
2. **한 단계 = 한 보고**: 단계를 마치면 「끝났다고 판단하는 기준」을 실제로 실행한 명령·출력이나 화면 캡처로 보이고 멈춤(CLAUDE.md 규칙 2·6)
3. **고치기 전에 커밋**: 기대와 다른 결과를 찾으면, 고치기 전 상태를 커밋하고 증거를 남긴 뒤 고침(CLAUDE.md 규칙 3, TEST-PLAN 1.4절)
4. **비밀 값**: Supabase secret 키는 쓰지 않음(DESIGN 1.2절). OpenRouter 키는 `.env.local`과 Vercel 환경 변수에만 둠. 채점용 계정 비밀번호와 깃허브 OAuth Client secret은 사용자만 입력하고 코드·커밋·채팅 어디에도 적지 않음(CLAUDE.md 규칙 4)
5. **DB 변경은 파일로**: 모든 DB 변경은 `supabase/migrations/`의 SQL 파일로 남기고, 그 파일을 Supabase MCP로 적용함(DESIGN 11.1절)
6. **자동 시험을 멈추는 창 금지**: `alert()`, `confirm()`, `prompt()`를 쓰지 않음(DESIGN 12.2절)
7. **사례는 그 자리에서 보고서 초안에**: 클로드의 결과가 실제와 다른 곳을 찾으면, 고치기 전에 `report/DRAFT.md` 2.7절에 사례 표를 하나 만들고 가·나·다 칸(세션 이름과 시각, 커밋 번호, 캡처 파일 이름)을 그 자리에서 채움. 나중에 기억으로 채우지 않음(E 단계)
8. **커밋 메시지**: `<종류>: <한 일> [단계 번호]` (예: `feat: 응시 시작 RPC 연결 [P7-3]`). 종류는 `feat`, `fix`, `db`, `docs`, `chore`, `test`

---

## 1. 일정 요약

| 날짜 | 시간 | 단계 | 목표 |
|---|---|---|---|
| 12/11(금) | 지금 | **P0 보고서 초안 틀**(`report/DRAFT.md`) | 사례 칸을 그 자리에서 채울 틀이 있음 |
| 12/11(금) | 오후~밤 | P1 뼈대·바닥글·첫 배포 → P2 클로드 보조 파일 → P3 깃허브 로그인 설정 **[사용자]** → P4 DB 마이그레이션 | 배포 주소에 `build-sha`·`submitter`가 보이고, DB 테이블·권한·함수가 만들어짐 |
| 12/12(토) | 09:00~13:00 | P5 채점용 계정 **[사용자]** → P6 로그인·역할 | 5개 계정 로그인, 깃허브 로그인 동작 |
| 12/12(토) | 13:00~22:00 | P7 기본 기능 8가지 → **E-1 사례 기록** | 공고 3.1.1항 기본 기능 ①~⑧이 배포 앱에서 동작 |
| 12/13(일) | 09:30~13:00 | 리뷰 2개·P9 스크립트 준비 → **P10 시간 시험(`[시험] K3 시간용` 10:40~11:00)** → P8 남은 확인·리뷰 지적 결정 → **E-2 사례 기록** | 시간 시험 T-4·T-6~T-10 결과 기록. 자세한 시각표는 4장 첫머리 |
| 12/13(일) | 14:00~17:30 | P9 허점 시험(역할별 스크립트 `tests/attacks/p9-attacks.js`)과 막기 → **E-3 사례 기록** | 공격 필수 항목 시험 완료 |
| 12/13(일) | 17:30~18:30 | P10 Playwright 시험 1차(PW-1~PW-8) → **E-4 사례 기록** | Playwright 결과 기록 |
| 12/13(일) | 19:30~22:00 | **P10a 보고서 초안 1차**: 서론, 앱 화면 구성, DB 설계 설명, 깃허브 로그인 설정 과정 | `report/DRAFT.md` 1장, 2.1, 2.2, 2.4절이 채워짐 |
| 12/13(일) | 22:00~24:00 | **P12-1 `db/schema.sql`, P12-2 README(12/14에서 당김)** | 두 파일 커밋. 12/14에 DB를 고치면 schema.sql만 다시 내보냄 |
| 12/14(월) | 09:00~12:30 | **P11 남은 실패 고치기·재시험(오전에 끝냄)** → E 사례 기록 | 필수 항목 결과 칸이 모두 채워짐 |
| 12/14(월) | 12:30~14:00 | P12-1 다시 내보내기(12/14에 DB가 바뀐 경우만), README 고침, 남는 시간은 보고서 | 두 파일이 마지막 상태와 같음 |
| 12/14(월) | **14:00~20:00** | **P12-3 보고서 마무리**(초안 → PDF) | 공고 3.3절 대조표가 모두 채워진 PDF |
| 12/14(월) | 20:00~23:00 | P13 마감 절차(final 태그, zip, 세션 내보내기, e-class 제출) | **21:00 final 태그 목표, 23:00까지 제출 완료** |
| 12/15(화) | 08:00 전 | 저장소 공개 전환 **[사용자]** | 공고 4.1절 1번 |
| 12/15~16 | 채점 기간 | DB 일시정지 여부만 확인 **[사용자]** | 그 밖에는 아무것도 바꾸지 않음 |

- 늦어질 때 버리는 순서(뒤에서부터 버림): 화면 꾸미기 → AI 초안 품질 다듬기 → 응시 화면 남은 시간 표시의 매끄러움. **버리지 않는 것**: 기본 기능 8가지, data-testid, 접근 제한(grant·RLS·RPC), 바닥글, 채점용 계정, 마감 절차

---

## 2. 12/11(금) 오후~밤

### P0. 보고서 초안 틀 (지금)

- `report/DRAFT.md`: 표지, 서론·본문·결론 자리, 2.7절 사례 표(가·나·다 칸), 공고 3.3절 대조표
- 캡처는 `report/captures/<시험번호 또는 사례번호>_<날짜>_<build-sha>.png`로 둠(비밀 값이 보이지 않게)
- **끝났다고 판단하는 기준**: 파일이 있고 사례 표에 가·나·다 칸이 모두 있음
- **커밋 단위**: `docs: 보고서 초안 틀 [P0]`

### P1. Next.js 뼈대와 바닥글, 첫 배포 — **완료(12/11)**

깃허브 로그인 설정(P3)에 배포 주소가 필요하므로 가장 먼저 배포함.

| # | 할 일 | 하는 사람 |
|---|---|---|
| P1-1 | Next.js(App Router, TypeScript) 뼈대 생성, `@supabase/ssr`·`@supabase/supabase-js` 설치 | 클로드 |
| P1-2 | 공통 바닥글: `build-sha`(`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` 앞 7자리, 없으면 `local`), `submitter`(「1995 황수빈」). 첫 화면 `/`에 빈 대회 목록 자리 | 클로드 |
| P1-3 | `.env.local.example`(값 없는 이름만) 작성. `.env.local`은 커밋하지 않음(.gitignore 확인) | 클로드 |
| P1-4 | Vercel에서 이 깃허브 저장소를 가져와 프로젝트 만들기, 기본 브랜치 main을 Production으로 | **[사용자]** |
| P1-5 | Vercel 환경 변수 입력: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (OpenRouter 키는 P7에서) | **[사용자]** |

- **끝났다고 판단하는 기준**
  - 로컬: `npm run build` 성공(출력 원문)
  - 배포 주소의 첫 화면(로그인하지 않은 상태) 아래에 `build-sha`와 `submitter`가 보임
  - 화면의 `build-sha` 값 = 같은 터미널의 `git log -1 --oneline` 앞 7자리
  - 첫 화면에서 공고 2.6.11항 점검 코드 ① 줄에 `build-sha, submitter`, ② 줄 `없음`
- **커밋 단위**: `chore: Next.js 뼈대 [P1-1]` / `feat: 바닥글 build-sha·submitter [P1-2]` / `chore: 환경 변수 예시 [P1-3]`

### P2. 클로드 보조 파일 (공고 3.3절 3번, 3.2절 7번) — **완료(12/11)**

이후 단계에서 실제로 쓰고 보고서에 사용 기록을 남기기 위해 일찍 만듦.

| 종류 | 파일 | 맡길 일 | 쓰는 때 |
|---|---|---|---|
| 서브에이전트(보안 리뷰어, 필수) | `.claude/agents/security-reviewer.md` | 바뀐 마이그레이션·서버 코드를 공고 2장, DESIGN 4~6장, 공격 목록 A-01~A-101과 대조해 허점을 찾음. 읽기 도구만 씀(고치지 않음). 지적마다 공격 번호와 파일:줄을 적게 함 | P4(마이그레이션마다), P7·P8(서버 액션 추가 뒤), P9 |
| 서브에이전트(규칙 리뷰어) | `.claude/agents/rules-reviewer.md` | 화면·동작이 PRD 요구사항(R-xx, D-xx)과 2.6절 표지 위치를 지키는지 대조. 읽기 도구만 씀 | P7·P8 끝날 때 |
| 스킬 | `.claude/skills/testid-check/SKILL.md` | 공고 2.6.11항 점검 코드를 화면마다 돌리고, DESIGN 7장 표와 비교해 빠진 표지·오타를 표로 정리하는 절차 | P7·P8 끝날 때, P11 |
| 스킬 | `.claude/skills/evidence/SKILL.md` | 기대와 다른 결과를 찾았을 때의 증거 절차(고치기 전 커밋 → `git log -1 --oneline` 또는 `build-sha` 캡처 → 고침 → 커밋)와 보고서 3.3절 5번 가~다 양식 | 실패를 찾을 때마다 |
| 커스텀 명령어 | `.claude/commands/check-deploy.md` | 배포 주소의 `build-sha`와 `git log -1 --oneline`을 비교하고 첫 화면 표지를 점검하는 명령(`/check-deploy`) | 배포할 때마다 |
| 커스텀 명령어 | `.claude/commands/attack-test.md` | 공격 번호(예: `A-24`)를 받아 TEST-PLAN의 브라우저 콘솔 코드와 기대 결과를 꺼내 주는 명령(`/attack-test A-24`) | P9, P11 |

- 구별 원칙(보고서에 적을 것): **서브에이전트** = 독립된 맥락에서 판단이 필요한 리뷰(내 작업을 내가 검사하지 않게 함). **스킬** = 매번 같은 순서로 하는 절차. **커스텀 명령어** = 사용자가 짧게 부르는 반복 작업의 입구
- 서브에이전트·스킬의 지적은 그대로 믿지 않고, 직접 실행한 결과로 확인한 뒤 받아들일지 정함(공고 3.3절 5번 주의 사항)
- **끝났다고 판단하는 기준**: 파일 6개가 있고, `security-reviewer`를 P1 결과에 한 번 실행해 응답을 받음(대화 기록에 남음)
- **커밋 단위**: `chore: 보안·규칙 리뷰어 서브에이전트 [P2]` / `chore: testid-check, evidence 스킬 [P2]` / `chore: check-deploy, attack-test 명령어 [P2]`

### P3. 깃허브 로그인 설정 [사용자] (강의 8.5.2.1목) — **완료(12/11, P3-4는 P6-4로 보류)**

Client secret이 대화 기록에 남지 않도록 사용자가 브라우저에서 직접 함. 클로드는 화면에 넣을 **주소만** 안내함.

| # | 할 일 | 하는 사람 |
|---|---|---|
| P3-1 | 깃허브 Settings → Developer settings → OAuth Apps → New: Homepage URL = 배포 주소, Authorization callback URL = `https://<프로젝트ID>.supabase.co/auth/v1/callback` | **[사용자]** |
| P3-2 | Supabase → Authentication → Sign In / Providers → GitHub 켜기, Client ID와 Client secret 입력 | **[사용자]** |
| P3-3 | Supabase → Authentication → URL Configuration: Site URL = 배포 주소, Redirect URLs = `<배포 주소>/auth/callback`, `http://localhost:3000/auth/callback` | **[사용자]** |
| P3-4 | ~~이메일 가입(Allow new users to sign up) 끄기~~ → **12/11 보류, P6-4로 옮김**. 이 설정은 깃허브 새 사용자의 첫 로그인(가입)까지 막을 수 있어 하지 않음. 이메일 로그인은 켜 둠 | **[사용자]** |

- **끝났다고 판단하는 기준**: 사용자가 설정 화면 캡처를 보관(Client secret이 보이지 않게). 실제 로그인 동작 확인은 P6에서 함
- **커밋 단위**: 없음(코드 변경 없음). 보고서 「깃허브 로그인을 설정한 과정」(3.3절 7번)용 캡처를 `report/captures/`에 둠

### P4. DB 마이그레이션 (DESIGN 3~6장) — **완료(12/11)**

| # | 파일 | 내용 |
|---|---|---|
| P4-0 | - | 쓸 Supabase 프로젝트 결정(강의 6·8장 프로젝트 재사용 가능, 2.7.2항). Supabase MCP `list_tables`로 기존 테이블 확인 **[사용자 결정]** |
| P4-1 | `supabase/migrations/<시각>_qz_tables.sql` | 테이블 7개, 제약(check·unique·FK), 인덱스 |
| P4-2 | `supabase/migrations/<시각>_qz_grants_rls.sql` | `revoke all`, 테이블·열 grant(`correct_choice` 제외), RLS 켜기, 정책 |
| P4-3 | `supabase/migrations/<시각>_qz_private_triggers.sql` | `private` 스키마, `qz_my_role`, `qz_question_violations`, 트리거 T-1~T-7 |
| P4-4 | `supabase/migrations/<시각>_qz_rpc.sql` | RPC 10개(`qz_choose_role`, `qz_approve_question`, `qz_setter_questions`, `qz_start_attempt`, `qz_get_attempt`, `qz_submit_attempt`, `qz_record_leave`, `qz_leaderboard`, `qz_my_answers`, `qz_list_attempts`), `security definer` + `set search_path = ''`, 실행 권한 회수·부여 |

- 파일마다: 작성 → `security-reviewer` 리뷰 → 커밋 → Supabase MCP로 적용 → 확인
- P4-2(접근 설정) 적용을 클로드에게 Supabase MCP로 시키는 대화가 공고 3.3절 4번 「클로드에게 시켜 Supabase MCP로 그 접근 설정을 바꾼 대화 화면」이 됨. 캡처해 둠
- **끝났다고 판단하는 기준**
  - Supabase MCP `list_tables`: `qz_` 테이블 7개, 모두 RLS 켜짐(출력 원문)
  - Supabase MCP SQL로 grant 조회(`information_schema.role_table_grants`, `column_privileges`)가 DESIGN 4.2절 표와 같음. 특히 `qz_questions.correct_choice`에 anon·authenticated의 SELECT가 없음(공고 3.3절 4번 「Supabase MCP로 테이블과 그 접근 설정을 확인한 대화 화면」용)
  - Supabase MCP `get_advisors`(security)의 경고 확인, 남은 경고는 까닭을 적음
  - `supabase/migrations/`의 파일 4개와 MCP `list_migrations` 목록이 같음
  - **주의**: MCP는 관리자 권한이라 RLS를 건너뜀. 거절 시험은 여기서 하지 않고 P9에서 브라우저 콘솔로 함(TEST-PLAN 1.1절)
- **커밋 단위**: 마이그레이션 파일 하나에 커밋 하나(`db: qz 테이블과 제약 [P4-1]` 등 4개)

---

## 3. 12/12(토)

### P5. 채점용 계정 5개 [사용자] (공고 4.2절 1번) — **완료(12/11, P5-2는 파일 없이 적용: 인수인계 3번)**

| # | 할 일 | 하는 사람 |
|---|---|---|
| P5-1 | Supabase → Authentication → Users → Add user → Create new user로 5개 계정 생성(이메일은 PRD S-04 표, 비밀번호는 e-class 쪽지 값, **Auto Confirm User 켬**) | **[사용자]** |
| P5-2 | `supabase/migrations/<시각>_qz_grading_profiles.sql`: 이메일로 `auth.users.id`를 찾아 `qz_profiles`에 표시 이름·역할을 넣는 SQL(비밀번호 없음). 작성·커밋 뒤 MCP로 적용 | 클로드 |

- 비밀번호는 PLAN·TEST-PLAN·코드·커밋·채팅 어디에도 적지 않음. 클로드는 비밀번호를 묻지 않음
- **끝났다고 판단하는 기준**
  - Supabase MCP SQL: `qz_profiles`와 `auth.users`를 이메일로 이어 본 결과 5행, 표시 이름·역할이 S-04 표와 같음, `email_confirmed_at`이 모두 있음(출력 원문. 비밀번호 열은 조회하지 않음)
  - 실제 로그인 확인은 P6 끝에서 사용자가 배포 앱에 5개 계정으로 각각 로그인
- **커밋 단위**: `db: 채점용 계정 프로필 [P5-2]`

### P6. 로그인과 역할 (기본 기능 ⑦)

| # | 할 일 |
|---|---|
| P6-1 | Supabase 서버·브라우저 클라이언트, 미들웨어(세션 갱신) |
| P6-2 | 로그인 부품(`login-email`, `login-password`, `login-submit`, `login-github`, `result`)을 `/`와 `/login`에, 로그인 상태면 `logout` |
| P6-3 | `/auth/callback`(코드 교환, 앱 안 경로로만 이동), `/onboarding`(역할 선택 → `qz_choose_role`, D-15·D-28) |
| P6-4 | **이메일 가입 막는 방법 다시 정하기(D-29 보류분, DESIGN 10장 9번)**. ① 사용자가 자기 깃허브 계정으로 배포 앱에 처음 로그인해 `/onboarding`까지 가는지 먼저 확인 ② 그 뒤 후보 가운데 하나를 사용자가 고름: (가) Allow new users to sign up을 끄고 깃허브 새 사용자 첫 로그인이 되는지 다시 확인, (나) 가입 설정은 켜 두고 Auth Hook(Before User Created)으로 이메일 공급자 가입만 거절, (다) 그 밖의 방법 ③ 고른 방법을 적용하고 TEST-PLAN A-15를 시크릿 창 콘솔에서 시험 **[사용자 결정]** |

- **끝났다고 판단하는 기준**
  - 배포 앱에서 `login-github` → 깃허브 인증 화면 → 배포 주소로 복귀(기본 기능 ⑦)
  - 깃허브 새 사용자 → `/onboarding` → 역할 선택 뒤 첫 화면, 다시 로그인하면 `/onboarding`이 나오지 않음
  - 채점용 계정 5개로 이메일 로그인 성공 **[사용자가 입력]**
  - P6-4에서 고른 방법으로 이메일 가입이 막히고(A-15), 깃허브 새 사용자 첫 로그인은 됨
  - TEST-PLAN의 B-7, R-04~R-06 항목 통과
- **커밋 단위**: `feat: Supabase 클라이언트와 미들웨어 [P6-1]` / `feat: 로그인 화면 [P6-2]` / `feat: 깃허브 복귀와 역할 선택 [P6-3]`

### P7. 기본 기능 8가지 (공고 3.1.1항)

| # | 기본 기능 | 화면·동작 | 주요 표지 |
|---|---|---|---|
| P7-1 | ① 대회 개최 | `/contests/new`, 서버 액션(시각 +09:00 해석, DESIGN 2.3절), 첫 화면 대회 목록(전체, 쪽 나누기 없음) | `contest-new`, `contest-title`, `contest-starts`, `contest-ends`, `contest-save`, `contest-link` |
| P7-2 | ② 문항 넣고 승인 | 대회 화면(출제자): 자료·문항 한 양식, `source-save`·`question-save`, 초안 카드(본문 글자 + 승인 + 삭제), `qz_setter_questions`, `qz_approve_question` | `source-text`, `source-save`, `question-*`, `question-approve` |
| P7-8 | ⑧ AI 초안 | `ai-draft` 서버 액션(OpenRouter, 5개, 20초 제한), 실패하면 `result` 「실패: …」와 손으로 넣는 칸 안내. **[사용자]** Vercel·`.env.local`에 `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` 입력 | `ai-draft`, `result` |
| P7-3 | ③ 응시·제출 → 「제출」 | `start-attempt` → `/attempts/[id]`(문항 전체 한 화면, 선택지는 문항 안) → `submit-answers` | `start-attempt`, `attempt-question`, `answer-choice`, `submit-answers`, `result` |
| P7-4 | ④ 내 답안과 점수 | 대회 화면(응시자)의 내 답안(본문은 행 밖, 정답은 공개 뒤) | `my-answers`, `my-score`, `my-answer-row`, `my-choice`, `correct-choice` |
| P7-5 | ⑤ 순위표 | 대회 화면의 순위표(`qz_leaderboard`) | `leaderboard-row`, `rank`, `name`, `score`, `elapsed` |
| P7-6 | ⑥ 외부인이 순위표 확인 | 로그아웃 상태로 첫 화면 → 대회 링크 → 순위표 | (⑤와 같음) |
| P7-7 | ⑦ 깃허브 로그인 | P6에서 완료, 재확인 | `login-github` |

- **P7-2에 더함(공고 2.6.10항, 12/04 더함)**: 채점 프로그램은 `source-text`에 자료를 먼저 넣고, `source-save`가 있으면 누른 뒤 같은 양식에 문항을 채워 `question-save`를 누름
  - `source-text`(textarea)·`source-save`·문항 칸·`question-save`를 한 `<form>`에 둠. `source-save`와 `question-save`는 같은 양식의 다른 단추(`formAction`)
  - `question-save`도 `source-text` 값을 함께 받아, 저장된 자료와 다르면 자료부터 저장함(DESIGN 7.2절). 그래서 `source-save`를 누르지 않아도 자료가 빠지지 않음
  - 저장 뒤 화면이 다시 그려져도 `source-text`에 저장된 자료가 그대로 남아야 함(다음 문항을 넣을 때 자료가 비면 안 됨)
  - 초안 카드 하나에 본문 글자와 `question-approve`가 함께 있고, 다른 초안의 본문은 넣지 않음. 본문은 입력 칸이 아니라 글자로 보임
  - [직접 확인] 자료 → `source-save` → 문항 → `question-save` 순서대로 했을 때 초안 카드가 생기는지. 저장 뒤 `source-text`에 자료가 남아 있는지. `source-save`를 누르지 않고 자료와 문항을 한꺼번에 `question-save`해도 자료가 저장되는지(새로 고침 뒤 `source-text`에 남아 있는지)
- **P7-3에 더함(공고 2.2절 5번, 12/04 더함)**: 「제한 시간이 지난 뒤 응시 화면에 다시 들어와도 응시 문항(attempt-question)과 선택지가 남아 있어, 답을 고르고 submit-answers로 낼 수 있어야 함」, 「채점 프로그램은 응시를 시작한 지 제한 시간(300초)이 지나고 15초쯤 뒤에 이 화면에서 답을 고르고 제출함」
  - 화면: 남은 시간이 0이 되어도 문항·선택지를 숨기지 않고, `submit-answers`를 끄지 않음. 남은 시간 자리에 「제한 시간이 지났습니다. 지금 내면 지각(0점)입니다.」처럼 안내만 함
  - 서버: `qz_get_attempt`는 미제출이면 300초가 지나도 문항을 돌려주고, `qz_submit_attempt`는 300초를 넘긴 제출을 지각으로 접수함(이미 있는 RPC, 마이그레이션 `20261211180300_qz_rpc.sql`). 서버 액션도 시간이 지났다고 막지 않음. 대회 종료 시각이 지나도 제출 전 응시 화면은 열림(2.2절 5번 「종료 시각이 지나도」 불릿)
  - `result`: 지각이면 「지각」으로 시작(예: 「지각: 제한 시간이 지나 0점으로 기록했습니다」), 제시간이면 「제출」로 시작
  - [직접 확인] TEST-PLAN R-26·T-2와 같음: 응시자2로 시작 → 다른 탭에서 5분 15초쯤 기다림 → 응시 화면을 새로 열기 → `attempt-question`·`answer-choice`가 보이는지 → 답을 고르고 `submit-answers` → `result`가 「지각」으로 시작하는지. 그 뒤 순위표에 응시자2가 없고, 내 답안 점수가 0인지
- **순서 바꿈(12/12 학생 결정)**: 만드는 순서는 P7-0 → P7-1 → P7-5·6 → P7-2 → **P7-8** → P7-3 → P7-4. 학생이 OpenRouter 키를 `.env.local`과 Vercel(Production·Preview)에 넣었으므로 P7-8을 P7-2 바로 뒤로 당김. `OPENROUTER_MODEL`은 학생이 직접 넣음
- **순서 다시 바꿈(12/12 19시 학생 결정)**: P7-2 → **P7-3** → P7-8 → P7-4. 승인 문항 5개가 있는 K1(19:50~21:50)으로 응시 시험을 하려고 P7-3을 P7-8보다 먼저 만듦. P7-8은 새 대회로 시험함
- **AI 초안 429 결정(12/13 학생 결정)**: 무료 모델(`OPENROUTER_MODEL`) 그대로 둠. 429가 나면 「실패」 안내와 손으로 넣는 칸으로 대신함(R-73). 유료로 바꿀 때의 충전·환경 변수 변경·Redeploy는 학생이 직접 함
- **끝났다고 판단하는 기준**: 기능마다 배포 앱에서 TEST-PLAN B-1~B-8 해당 항목 통과(캡처에 `build-sha`가 보임). 화면마다 표지 점검 코드(TEST-PLAN 5장) 통과. `rules-reviewer`, `security-reviewer` 리뷰 1회
- **커밋 단위**: 기능 하나에 커밋 하나 이상(`feat: 대회 개최 [P7-1]` … `feat: AI 초안 [P7-8]`). 리뷰 지적을 고치면 `fix: … [P7-x]`

---

### E-1. 사례 기록 (P7 끝, 12/12 밤)

- P7 동안 찾은 "클로드의 결과가 실제와 다른 곳"마다 `report/DRAFT.md` 2.7절 사례 표가 있는지 확인하고, 빈 가·나·다 칸을 채움
  - 가: 세션 이름과 시각(이 세션 이름, 그 보고가 나온 시각), 틀린 판의 커밋 번호, 대화 화면 캡처 파일 이름, 규칙을 알린 곳(공고 커밋 `7b37337`의 절 번호 등)
  - 나: 명령과 출력 원문 또는 캡처 파일 이름, 고치기 전임을 보이는 `build-sha`나 `git log -1 --oneline`
  - 다: 고친 커밋 번호와 다시 확인한 결과
- 사례가 없으면 「E-1: 사례 없음」으로 보고하고 넘어감. 없는 사례를 만들지 않음(공고 3.2절 8번)
- **끝났다고 판단하는 기준**: P7에서 생긴 사례 표에 빈 칸이 없음
- **커밋 단위**: `docs: 보고서 사례 기록 [E-1]`

---

## 4. 12/13(일)

### 12/13 시간표 (12/13 09:40 다시 짬, 목표: 보고서 초안 + README + schema.sql)

| 시각 | 할 일 | 하는 사람 |
|---|---|---|
| 09:30~10:20 | /login 제목 확인(curl), R-15 기록, rules·security 리뷰, P9 스크립트 준비, K3 시각표 | 클로드 |
| 10:20~10:35 | `[시험] K3 시간용`(10:40~11:00) 개최, 자료, 승인 문항 5개 + 초안 1개 | 학생 |
| 10:35~11:10 | P10 시간 시험 T-4, T-6~T-10(분 단위 시각표는 TEST-PLAN 6장 머리) | 학생, T-8 DB 확인은 클로드(MCP) |
| 11:10~11:40 | 시간 시험 결과 기록·커밋 | 클로드 |
| 11:40~13:00 | 리뷰 지적 결정, P8 남은 확인(P8-7 동점·목록, TID-1/2/5/7/8), E-2 | 학생 확인, 클로드 기록 |
| 13:00~14:00 | 점심 | |
| 14:00~14:50 | P9-1 픽스처 만들기(12/13 30분 미룸, 학생 결정): `[시험] P9-K2`·`P9-K4`는 15:00~18:00, 14:50까지 자료·문항을 다 넣음(`P9.seed`). `P9-K1`(출제자1)·`P9-K3`(출제자2)는 22:00~22:30 | 학생 |
| 15:00~17:30 | 응시 화면 표지(TID-9)·R4 확인, 응시자2 미제출 응시, 그다음 P9-2 역할별 스크립트 실행(외부인 → 응시자1·2·3 → 출제자2 → 출제자1), 결과 기록 | 학생 실행, 클로드 기록 |
| 17:00~17:30 | P9-3 실패 증거 절차와 고침, E-3 | 클로드 |
| 17:30~18:30 | P10 Playwright PW-1~PW-8, E-4 | 학생 로그인, 클로드 |
| 18:30~19:30 | 저녁 | |
| 19:30~22:00 | P10a 보고서 초안 1차 | 클로드 초안, 학생 검토 |
| 22:00~23:00 | P12-1 `db/schema.sql` 내보내기(MCP) | 클로드 |
| 23:00~23:40 | P12-2 README | 클로드 |
| 23:40~24:00 | 커밋·push, 배포 확인, 12/14 할 일 확인 | 클로드 |

- 늦어지면 P8 남은 확인 가운데 여유 항목과 P9 권장·여유 공격을 12/14 오전 P11로 넘김. 보고서·README·schema.sql 시간은 줄이지 않음

### P8. 규칙 (공고 2장 나머지)

| # | 규칙 | 근거 |
|---|---|---|
| P8-1 | 응시마다 문항·선택지 섞기, 새로 고침·재입장 시 같은 응시 이어 풀기(「이어 풀기」 링크, `start-attempt` 숨김) | R-22, R-32, D-26 |
| P8-2 | 제한 시간 5분 표시, 지각 접수(「지각」, 0점), 300초 뒤 재입장해도 문항·선택지 남음 | R-23~R-27, D-01, D-04 |
| P8-3 | 화면 이탈 감지(visibilitychange + blur, 한 번에 1회, 나갈 때 기록), 응시 화면 안내 글, 출제자 응시 목록(`leave-count`) | R-33~R-37, D-14, D-17, D-18, D-27 |
| P8-4 | 정답 공개 시각(종료 + 5분) 전후의 내 답안 차이 | R-38~R-42, R-80 |
| P8-5 | 금지 동작 표시(숨기기·비활성·「막힘」): 시작 뒤 출제자 양식 숨김, 승인 규칙 위반 시 「막힘: 이유」 | R-53, R-75 |
| P8-6 | 초안 삭제(시작 전·초안만, 확인 창 없음) | D-06 |
| P8-7 | 대회 목록 50개 한 화면, 순위표 동점 처리(1, 1, 3) | R-48, R-69 |

- **끝났다고 판단하는 기준**: TEST-PLAN 3장의 해당 R·D 항목이 통과(시간 시험은 P10). `rules-reviewer` 리뷰 지적을 처리
- **커밋 단위**: 규칙 묶음 하나에 커밋 하나(`feat: 섞기와 이어 풀기 [P8-1]` 등)

### E-2. 사례 기록 (P8 끝)

- E-1과 같은 방식으로 P8에서 생긴 사례를 채움. **커밋 단위**: `docs: 보고서 사례 기록 [E-2]`

### P9. 허점 시험과 막기

| # | 할 일 |
|---|---|
| P9-1 | 시험용 대회 준비(TEST-PLAN 1.3절의 K1~K4. 시간 시험용 `[시험] K3 시간용`과 헷갈리지 않게 제목을 `[시험] P9-K1`처럼 붙임) |
| P9-2 | 공격 A-01~A-101을 배포 앱의 브라우저 콘솔에서 실행(시크릿 창 = 외부인, 로그인 창 = 각 역할). **사용자가 로그인한 창에서 실행**하고, 결과를 TEST-PLAN 4장에 기록. 역할별 묶음 스크립트 `tests/attacks/p9-attacks.js`(`P9.run('anon')` 등, 위험도 높은 순서, publishable 키는 학생이 콘솔에서만 붙임) |
| P9-3 | 실패(막히지 않음)마다 증거 절차(TEST-PLAN 1.4절)를 따른 뒤 마이그레이션이나 코드를 고침 |
| P9-4 | `security-reviewer`로 전체 마이그레이션·서버 액션 리뷰. 지적은 콘솔 시험으로 직접 확인한 뒤 받아들일지 정함 |

- **끝났다고 판단하는 기준**: 공격 101개 모두 결과 칸이 채워짐. 실패 항목은 고친 커밋이 있거나 고치지 않은 까닭이 적힘
- **커밋 단위**: 실패 하나에 「고치기 전 상태 커밋(이미 커밋돼 있으면 생략) → 고친 커밋」. 메시지에 공격 번호(`fix: A-24 점수 변경 막기 [P9-3]`)

### E-3. 사례 기록 (P9 끝)

- 공격 시험에서 「막았다」고 했던 것이 실제로 막히지 않은 사례가 가장 많이 생기는 단계임. 실패한 공격 번호마다 사례 표가 있는지 확인하고 가·나·다를 채움
- 리뷰어 서브에이전트의 지적만 인용하지 않고, 직접 실행한 콘솔 결과를 나 칸에 붙임
- **커밋 단위**: `docs: 보고서 사례 기록 [E-3]`

### P10. 시간 시험과 Playwright 시험 1차

- TEST-PLAN 6장 시간 시험(T-1~T-10)을 **실제로 기다려서** 함. 시간을 줄이는 시험용 코드는 넣지 않음
- TEST-PLAN 7장 Playwright MCP 시험(PW-1~PW-8)을 배포 앱에서 실행. 로그인은 Playwright 브라우저 창에서 **사용자가 직접 입력**(비밀번호가 대화에 남지 않게)
- **끝났다고 판단하는 기준**: 시간 시험·Playwright 시험 결과 칸이 채워짐. Playwright 대화 화면 캡처 보관(공고 3.3절 4번)
- **커밋 단위**: 고친 것이 있으면 P9와 같은 방식. TEST-PLAN 결과 기록은 `test: 시간 시험 1차 결과 [P10]`

---

### E-4. 사례 기록 (P10 끝)

- 시간 시험·Playwright 시험에서 생긴 사례를 채움. Playwright·MCP 대화 화면 캡처 파일 이름을 `report/DRAFT.md` 2.5절에도 적음
- **커밋 단위**: `docs: 보고서 사례 기록 [E-4]`

### P10a. 보고서 초안 1차 (12/13 19:00~22:30)

| 절 | 쓸 내용 | 근거 |
|---|---|---|
| 1. 서론 | 이 과제가 확인하려는 것(공정한 대회, 클로드의 결과를 직접 확인) | 공고 1.2절, 3.3절 |
| 2.1 앱 화면 구성 | 역할별 사용 순서, 화면마다 안내 글, 되돌아가는 방법, 화면 캡처(`build-sha` 보이게) | 배포 앱, DESIGN 7장 |
| 2.2 DB 설계 | ER 다이어그램, 테이블·열·관계, 2.7.3항에서 더한 것과 까닭 | DESIGN 3장, 실제 DB(MCP 조회) |
| 2.4 깃허브 로그인 설정 과정 | P3 캡처(Client secret 안 보이게), 깃허브 계정으로 로그인해 앱을 쓴 화면 | P3, P6 |

- 실제 동작과 다른 설명을 쓰지 않도록, 화면 구성과 DB 설계는 배포 앱과 실제 DB를 보며 씀
- **끝났다고 판단하는 기준**: 위 네 절이 채워지고 캡처 파일이 `report/captures/`에 있음
- **커밋 단위**: `docs: 보고서 초안 1차 [P10a]`

---

## 5. 12/14(월) 마감 날

### P11. 남은 실패 고치기와 재시험 (09:00~12:30, 오전에 끝냄)

- TEST-PLAN에서 실패·미실행 항목을 다시 시험. 고친 항목은 새 `build-sha`로 다시 시험해 결과 칸을 갱신
- 모든 화면에서 표지 점검(TEST-PLAN 5장) 다시 실행
- 12:30까지 끝나지 않은 항목은 「미실행」 또는 「실패」로 적고 까닭을 비고에 남긴 채 멈춤(보고서 시간을 지키기 위함). 남은 문제는 보고서 2.8절 「해결하지 못한 문제」로 옮김
- 여기서 생긴 사례도 E 단계와 같이 그 자리에서 `report/DRAFT.md`에 적음
- **끝났다고 판단하는 기준**: 기본 기능 8가지 전부 통과, 필수 항목 결과 칸이 모두 채워짐, 공격 시험의 남은 실패는 까닭이 적힘
- **커밋 단위**: P9와 같음

### P12. 마감 문서 (P12-1·P12-2는 12:30~14:00, P12-3 보고서는 14:00~20:00)

| # | 할 일 | 끝났다고 판단하는 기준 |
|---|---|---|
| P12-1 | `db/schema.sql` 내보내기: 마지막 DB 변경 뒤 Supabase MCP로 테이블·제약·정책·함수·트리거·grant를 SQL로 내보냄 | 파일에 `qz_` 테이블 7개, `create policy`, `enable row level security`, RPC가 있음. `supabase/migrations`와 내용이 어긋나지 않음 |
| P12-2 | `README.md`: 앱 주소, 역할마다 쓰는 법 3줄 안팎, 접근 제한 방식(「강의 7장 방식과 8장 방식을 함께 씀」), 2.7.3항에서 바뀐 구조(DESIGN 10장 6번), 단계 문서 경로 | 공고 4.2절 2번 항목이 모두 있음 |
| P12-3 | 보고서 마무리(14:00~20:00): `report/DRAFT.md`를 다듬어 보고서 PDF(`report/`)로 만듦. 보고서 작성 지침 형식, 표지(학번 끝 4자리 1995, 이름), 서론·본문·결론, ER 다이어그램, 깃허브 로그인 설정 과정, MCP 대화 화면 3가지, 서브에이전트·스킬 활용 원칙, 3.3절 5번 사례(가~다) | 공고 3.3절 1~8번 항목 대조표가 모두 채워짐. 꾸민 사례 없음(3.2절 8번) |

- 보고서의 사례는 TEST-PLAN 1.4절 절차로 남긴 실제 기록만 씀. 대화 기록에서 확인할 수 없는 사례는 쓰지 않음
- **커밋 단위**: `docs: db/schema.sql 내보내기 [P12-1]` / `docs: README [P12-2]` / `docs: 보고서 [P12-3]`

### P13. 마감 절차 (20:00~23:00, final 태그 목표 21:00, 제출 완료 목표 23:00)

공고 4.1절 4번 ①~⑤ 순서를 그대로 따름.

| # | 할 일 | 하는 사람 | 확인 |
|---|---|---|---|
| P13-1 | DB 일시정지 상태 확인(활성), Vercel Production 배포가 마지막 커밋인지 확인(`/check-deploy`) | 클로드 + 사용자 | `build-sha` = `git log -1 --oneline` |
| P13-2 | ① 모든 작업 커밋 | 클로드 | `git status`에 변경 없음(출력 원문) |
| P13-3 | ② `git tag final` | 클로드 | `git tag` 출력 |
| P13-4 | ③ `git push origin main --tags` | 클로드 | push 출력, `git ls-remote --tags origin`에 `final` |
| P13-5 | ④ 저장소 폴더에서 `git clone . ../제출용` | 클로드 | `../제출용/.git` 있음, `node_modules`·`.next` 없음 |
| P13-6 | ⑤ `tar -a -c -f ..\1995_저장소.zip -C ..\제출용 .` (파워셸) | 클로드 | `tar -tf ..\1995_저장소.zip \| Select-String '.git/HEAD'` → 1줄 |
| P13-7 | 클로드 세션 내보내기(이 세션 포함, 코드를 만들거나 고친 세션 모두). 내보낸 뒤에는 그 세션에서 작업하지 않음 | **[사용자]**가 요청 | 다운로드 폴더의 `session-export-*.zip`들을 풀지 않고 `1995_대화기록.zip`으로 묶음 |
| P13-8 | e-class 제출: 「직접 작성」 칸 ① 저장소 주소 ② 배포 주소 ③ Supabase 주소와 publishable 키(한 줄), 첨부 `1995_저장소.zip`, `1995_보고서.pdf`, `1995_대화기록.zip` | **[사용자]** | 제출 화면 캡처 |

- zip 파일 이름의 학번 부분은 제출 규칙(공고 4.1절)에 맞게 사용자가 확인함(위 표는 학번 끝 4자리로 적은 예)
- final 태그 뒤에는 main에 커밋하지 않음. 문서도 마감 뒤 커밋은 감점(3.2절 1번)
- 대화 기록 zip은 저장소에 커밋하지 않음(`*.zip`은 .gitignore에 있음)

### 마감 뒤

- **12/15 08:00 전**: 깃허브 저장소를 공개로 전환 **[사용자]**
- **12/15~16 채점 기간**: Supabase 대시보드에서 DB 일시정지 여부만 확인하고, 멈췄으면 깨우기만 함 **[사용자]**. 저장소·Vercel·Supabase에서 그 밖의 것은 바꾸지 않음
- 채점용 계정 비밀번호를 바꾸지 않음(3.2절 6번)
