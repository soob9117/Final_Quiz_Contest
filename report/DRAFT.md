# 보고서 초안: 공정한 온라인 퀴즈 대회 웹 앱

> 이 파일은 보고서 PDF의 초안임. 형식은 「보고서 작성 지침」(공고 3.3절 1번)에 맞춰 마감 날 PDF로 옮김.
> **실제로 한 일과 실제로 찍은 화면만 적음.** 꾸민 사례는 사례마다 보고서 10점 감점(공고 3.2절 8번).
> 칸이 비어 있으면 아직 하지 않은 것임. 하지 않은 것을 채우지 않음.

---

## 표지

- 제목: 공정한 온라인 퀴즈 대회 웹 앱 만들기
- 학번(끝 4자리): 1995
- 성명: 황수빈
- 제출일: 2026-12-14

---

## 1. 서론: 이 과제가 확인하려는 것 (공고 3.3절 8번)

(12/13 저녁에 씀)

---

## 2. 본문

### 2.1 앱 화면의 구성 (사용 순서, 안내, 되돌아가는 방법)

(12/13 저녁에 씀. 배포 앱 화면 캡처에는 `build-sha`가 보이게 함)

| 순서 | 화면 | 사용자 | 하는 일 | 되돌아가는 방법 | 캡처 파일 |
|---|---|---|---|---|---|
| | | | | | |

### 2.2 DB 설계 (공고 3.3절 6번)

(12/13 저녁에 씀. ER 다이어그램, 테이블·열·관계 설명. 근거: `docs/DESIGN.md` 3장, 최종 `db/schema.sql`)

### 2.3 접근 제한 방식

(강의 7장 방식 + 8장 방식을 함께 씀. grant·RLS·RPC·트리거의 역할. 근거: `docs/DESIGN.md` 1·4~6장)

### 2.4 깃허브 로그인 설정 과정 (공고 3.3절 7번)

(12/13 저녁에 씀. Client secret이 보이지 않는 캡처만 씀)

| 단계 | 한 일 | 캡처 파일 |
|---|---|---|
| | 깃허브 OAuth App 만들기 | |
| | Supabase GitHub 공급자 설정 | |
| | Supabase URL 설정(Site URL, Redirect URLs) | |
| | 깃허브 계정으로 로그인해 앱을 쓴 화면 | |

### 2.5 MCP 대화 화면 3가지 (공고 3.3절 4번)

| # | 대화 화면 | 세션 이름 | 시각 | 캡처 파일 |
|---|---|---|---|---|
| 1 | Playwright MCP로 배포 앱의 기능을 시험한 대화 | | | |
| 2 | Supabase MCP로 테이블과 접근 설정(RLS 정책, 테이블 권한)을 확인한 대화 | 온라인 퀴즈 대회 웹 앱 초기 설정 | 12/11 P4, 적용 직후(21:10 KST 무렵). `execute_sql` 6회(테이블·RLS, 정책, 테이블 권한, 열 권한, 함수 실행 권한, 트리거) | 핵심 `p4_02c_mcp_query_raw.png`(MCP 조회 원본: 테이블 단위 권한 쿼리와 출력). 보조 `p4_02a_mcp_check_rls.png`(테이블·RLS·정책 표), `p4_02b_mcp_check_grants.png`(권한 표, `correct_choice` 열 SELECT 없음) |
| 3 | 클로드에게 시켜 Supabase MCP로 접근 설정을 바꾼 대화 | 온라인 퀴즈 대회 웹 앱 초기 설정 | 12/11 P4, `apply_migration` 4회. DB 기록 버전 20261211120812·120851·120916·121020(UTC) = 21:08~21:10 KST | 핵심 `p4_01b_mcp_apply_grant_rls.png`(`qz_grants_rls` 입력의 RLS 켜기 SQL과 `"success": true`). 보조 `p4_01a_mcp_apply_tables.png`(`qz_tables` 적용) |

### 2.6 서브에이전트와 스킬 (공고 3.3절 3번)

- 구별해 활용한 원칙: (P2에서 정한 원칙과 실제로 쓴 경험)

| 종류 | 파일 | 맡긴 일 | 지적 내용 | 받아들였는지 | 그 근거(직접 실행한 결과) |
|---|---|---|---|---|---|
| 서브에이전트 | `.claude/agents/security-reviewer.md` | 12/11 P2: P1 결과(뼈대·바닥글·.gitignore·.env.local.example) 리뷰. 이 세션 도중 만든 파일이라 에이전트 종류로 등록되지 않아(`Agent type 'security-reviewer' not found`), 일반 에이전트에게 이 파일을 읽고 그대로 따르게 함 | 지적 1건(낮음, A-80): 「`.claude/settings.local.json`이 .gitignore에 없고 이미 커밋돼 있을 것(추측)」. 그 밖에 「앞으로 주의」 10건(열린 리디렉션 `//evil.com`, 서버에서 `getUser()` 사용, `select('*')` 금지 등) | 커밋돼 있다는 추측은 받아들이지 않음. 저장소 `.gitignore`에 한 줄을 더하는 것만 받아들임 | `git ls-files .claude/settings.local.json` → 출력 없음, `git check-ignore -v` → 전역 ignore 파일 1줄이 무시함(커밋 72ed6c9 시점, 이 세션 12/11) |
| 서브에이전트 | `.claude/agents/security-reviewer.md` (2회째, 정식 에이전트로 실행) | 12/11 P4: 적용 전 마이그레이션 4개 리뷰(리뷰 전 커밋 e28b8d1·113e860·555e2f0·df74ad0) | 7건. ① `qz_choose_role`이 사용자가 바꿀 수 있는 `raw_user_meta_data`에서 이름을 읽음 ② 빈 선택지 배열 `{}`이 check를 통과 ③ TEST-PLAN `sb()` 기본값 `return=representation` 때문에 `qz_questions` 쓰기 시험이 42501로 끝나 거짓 「막힘」 ④ 자료 변경과 승인을 동시에 하면 근거 없는 승인 문항(추측) ⑤ 문항 id 형식 오류가 「막힘」 아닌 22P02 ⑥ 외부인이 `qz_contests.setter_id`(uid)를 읽음 ⑦ 계정 여러 개로 점수를 보며 정답 짐작 | ①②④⑤ 받아들여 고침(96756de, 41fa36e). ③ 받아들여 TEST-PLAN 1.2절에 `return=minimal` 규칙 추가(3180a8e). ⑦ 막을 수 없는 것으로 DESIGN 9.6절에 적음(3180a8e). ④ 가운데 시작 시각 틈도 9.6절. ⑥ 받아들이지 않음: 로그인한 사용자도 대회 행을 읽으므로 anon만 가려도 숨겨지지 않고, uid만으로는 `qz_profiles`(자기 행만)를 읽을 수 없음 | ② MCP `execute_sql`로 같은 check 식을 `'{}'::text[]`에 계산: 고치기 전 `old_check: null`(통과), 고친 뒤 `new_check: false`. ① Supabase 문서 `auth-updateuser`에 `updateUser({ data })`로 메타데이터를 바꾸는 예가 있음(문서 확인, 콘솔 시험은 실행하지 않음). ③④⑤ 실행하지 않음(P9 콘솔 시험에서 확인) |
| 서브에이전트 | `.claude/agents/security-reviewer.md` (3회째, 정식 에이전트) | 12/12 P6: 로그인·역할 코드 리뷰(리뷰 전 커밋 d18657c·9ed998b·82cad58). 세션 「기말 과제 퀴즈 앱 상태 검토」 | 6건. ① `safeNext`가 `/.//evil.com`을 `//evil.com`으로 내보냄(A-84, 높음) ② 이메일 가입이 열려 있으면 가입 계정도 `/onboarding`에서 역할을 얻음(A-15) ③ OAuth 복귀 주소의 호스트를 요청 머리글로 만듦 ④ 역할 없는 로그인 사용자가 `/login?next=…`로 `/onboarding`을 건너뜀(D-28) ⑤ `/auth/callback` 응답에 캐시 금지 머리글이 없음(추측) ⑥ 서버 액션 로그인이라 IP별 로그인 횟수 제한을 한 사람이 다 쓸 수 있음(추측) | ① 받아들여 고침(fb6b1ab). 보고서 사례 1. ② 받아들임. 고치는 방법은 P6-4에서 사용자가 정함 ③ 받아들이지 않음: Supabase는 Redirect URLs(P3-3에서 정확한 주소 2개로 등록)에 없는 주소로 보내지 않고, 머리글을 바꿀 수 있는 사람은 요청을 보낸 본인뿐이라 남의 code를 가로챌 수 없음. 대시보드 설정은 사용자 확인 필요 ④ 받아들여 고침(05e2e29: 로그인 상태로 `/login`을 열면 프로필 없을 때 `/onboarding`) ⑤ 받아들여 고침(5d82403: `Cache-Control: private, no-store`). 원래 문제가 있었는지는 확인하지 못함 ⑥ 받아들이지 않음(지금은): 시험하면 채점용 계정이 잠길 수 있어 시험하지 않음. 대시보드 Rate Limits는 사용자 확인 필요 | ① 같은 터미널 `git log -1 --oneline` = `82cad58`에서 node로 `safeNext('/.//evil.com')` → `"//evil.com"`(사례 1 출력 원문). 고친 뒤(`97521c2` 위에서) 같은 입력 6가지가 모두 `"/"`. 로컬 `next start`에서 `curl /login?next=/.//evil.com` → 숨은 `next` 값 `/` ④⑤ 로컬 빌드·lint 통과. ⑤는 code가 가짜면 성공 경로에 가지 않아 머리글을 **실행해 확인하지 않음**. 고치기 전 실패 경로 응답에는 `cache-control` 머리글이 없었음(`curl -D -`) ②③⑥ 실행하지 않음 |
| 서브에이전트 | `.claude/agents/security-reviewer.md` (4회째, 정식 에이전트) | 12/12 P6-4: Before User Created 훅 마이그레이션 적용 전 리뷰(리뷰 전 커밋 4268f6a) | 「심각도 높음 없음」. 8건. ① 거절 근거가 `provider='email'` 하나라 OTP·매직링크 가입 등 다른 경로가 통과할 수 있음(추측) ② 대시보드 「Add user」도 훅에 막힐 수 있음(추측) ③ 훅 함수가 없거나 권한이 없으면 모든 가입이 실패함 ④ public 스키마라 REST로 부를 수 있는 위치, 실행 권한 회수 확인 필요 ⑤ TEST-PLAN의 A-15 기대 결과와 D-29 행이 서로 다름 ⑥ DESIGN·PRD가 아직 「보류」「가입 끔」으로 적혀 있음 ⑦ 전화 등 다른 공급자 가입은 통과 ⑧ 익명 판정은 설정 다음의 두 번째 겹 | ①②⑦ 받아들여 TEST-PLAN에 A-15-OTP·A-15-관리자추가·A-15-전화 시험을 더함(a12ed6a). 결과는 훅 등록 뒤 ③ 받아들여 순서를 지킴(적용 → 권한 확인 → 등록) ④ 받아들여 시험 ⑤ 받아들여 고침(a12ed6a). 원인은 리뷰어 설명과 달리, 클로드가 a6e6923에서 `| A-15 |`를 찾아 바꾸다 D-29 행을 깨뜨린 것 ⑥ 받아들임. 등록·시험 뒤 고침 ⑧ A-15-익명 시험으로 확인 | ④ MCP `has_function_privilege`: anon·authenticated·service_role false, supabase_auth_admin true. 로컬 curl(publishable 키만): `HTTP 401`, `42501 permission denied for function qz_hook_before_user_created`. 함수 직접 호출(MCP SQL): github·빈 입력 `{}`, email·익명 `{"error":{"http_code":403,…}}` ⑤ `git show a6e6923`에서 `-| D-29 | 권장 | A-15 | | | | |` 확인 ①②⑦⑧ 실행하지 않음(훅 등록 뒤) |
| 서브에이전트 | `.claude/agents/rules-reviewer.md` (1회째, 정식 에이전트) | 12/12 P6: 로그인·역할 화면 리뷰(리뷰 전 커밋 82cad58). 세션 「기말 과제 퀴즈 앱 상태 검토」 | 「규칙과 다르게 만든 곳은 찾지 못함」. 위험 3건. ① DESIGN 7장 `/onboarding` 표지 칸이 「없음」인데 코드에 `logout`·`result`가 있음(문서 불일치) ② `<Suspense>` 때문에 로그인 표지가 처음 HTML에서 숨은 상자 안에 있어, JS 없이 읽거나 기다리지 않고 세면 못 찾음(추측) ③ `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`가 빌드 때 없으면 `build-sha`가 `local`(추측) | ① 받아들여 DESIGN을 코드에 맞춤(ba85765) ② 받아들여 고침(05e2e29: `/`·`/login`에 `export const instant = false`, Suspense 뺌) ③ 배포 뒤 바닥글로 확인 | ② 고치기 전(`82cad58`) 로컬 `curl /`의 HTML에서 `login-email` 등 4개가 `<div hidden id="S:0">` 안에 있음. 고친 뒤 `/`·`/login` 모두 숨은 상자 0개, 표지 `login-email, login-password, login-submit, login-github, build-sha, submitter`가 바로 있음 ③ 배포 앱 바닥글 `build-sha` = `641fb43` = `git rev-parse --short=7 HEAD`(12/12, curl). 지적 상황 아님 |
| 스킬 | `.claude/skills/testid-check/SKILL.md` | | | | |
| 스킬 | `.claude/skills/evidence/SKILL.md` | | | | |
| 커스텀 명령어 | `.claude/commands/check-deploy.md` | | | | |
| 커스텀 명령어 | `.claude/commands/attack-test.md` | | | | |

### 2.7 클로드의 결과가 실제와 다른 곳 (공고 3.3절 5번)

**사례가 생긴 그 자리에서 채움**(PLAN의 E 단계). 사례마다 아래 표 하나를 복사해 씀.

- 가. 클로드가 틀렸다는 증거: 대화 화면 캡처 + 세션 이름·시각, 또는 틀린 판의 커밋 번호
  - 2장 규칙을 어기거나 빠뜨린 경우에는 **그 규칙을 클로드에게 알린 곳**도 1줄 적음(알린 시각이 틀린 시각보다 앞서야 함). 예: 「커밋 7b37337의 공고 2.2절 3번」
- 나. 학생이 직접 확인한 증거: 명령과 출력 원문, 콘솔 화면, 앱 화면 캡처, MCP 대화 화면 가운데 하나. **고치기 전 상태임을 보임**(배포 앱은 `build-sha`가 보이는 캡처, 터미널은 같은 터미널의 `git log -1 --oneline`, 대화 기록 안의 도구 출력은 세션 이름·시각)
  - 문장 요약, 파일·줄 인용, 코드를 다시 읽은 것은 증거로 인정되지 않음. 리뷰어 지적 인용만으로도 안 됨
- 다. 고친 증거: 고친 커밋 번호(앞 7자리), 또는 고치지 않기로 한 근거가 된 확인 결과

#### 사례 1: 로그인 뒤 이동 주소 검사(`safeNext`)가 `/.//evil.com`을 바깥 주소 `//evil.com`으로 내보냄

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/12, P6-1(P6 보안 리뷰 지적 1) |
| 무엇이 실제와 달랐나 | 클로드는 `safeNext`를 「`/`로 시작하고 `//`·`/\`로 시작하지 않는 경로만 받는다(열린 리디렉션 막기)」고 만들고, `//evil.com`·`/\evil.com`만 시험한 뒤 리뷰어에게 「이미 직접 실행해 확인한 것」으로 넘김. 실제로는 입력을 `new URL()`로 정리한 **결과**를 다시 검사하지 않아, `/.//evil.com`·`/a/..//evil.com`·`/.\/evil.com`이 모두 `//evil.com`(브라우저는 바깥 사이트로 읽음)이 됨 |
| 틀린 곳(파일과 줄) | `src/lib/safe-next.ts` 15~17줄(정리한 `pathname`을 그대로 돌려줌). 흘러가는 곳: `src/app/login/page.tsx`(로그인한 사용자 `redirect(next)`), `src/app/auth/actions.ts`(이메일 로그인 뒤), `src/app/auth/callback/route.ts`(깃허브 복귀 뒤) |
| 관련 시험 번호 | A-84 |
| **가.** 세션 이름 | 기말 과제 퀴즈 앱 상태 검토 |
| **가.** 시각 | 12/12 13:25 KST 무렵(틀린 판 커밋 시각), 리뷰어 지적 뒤 13:27 무렵 확인 |
| **가.** 대화 화면 캡처 파일 | `report/captures/c1_ga_claude_report.png`: 클로드가 `safeNext`에 `//evil.com`, `/\evil.com` 등만 넣어 시험하고 「외부로 나가지 않습니다」라고 보고한 화면(우회 입력 `/.//evil.com`은 시험하지 않음). `report/captures/c1_ga2_claude_admits.png`: 리뷰어 지적 뒤 클로드가 「앞서 외부 주소를 막았다고 한 제 보고는 틀렸습니다」라고 인정한 화면 |
| **가.** 틀린 판의 커밋 번호 | `d18657c`(`safe-next.ts`를 만든 커밋). 확인한 때의 HEAD는 `82cad58` |
| **가.** 규칙을 알린 곳 | DESIGN 9.4절 A-84 「`/`로 시작하는 앱 안 경로만 허용」(커밋 `f5acbf6`, 12/11). 이 세션 12/12 사용자 지시 「로그인 뒤 이동 주소는 같은 사이트 안의 경로만 허용해(//evil.com 같은 바깥 주소 막기)」 |
| **나.** 확인한 방법 | 명령(로컬 터미널, node로 `safeNext`를 직접 실행) |
| **나.** 명령과 출력 원문 또는 캡처 파일 | `report/captures/c1_na_node_output.png`(같은 명령 안의 `git log -1 --oneline` 출력 `82cad58`과 `"/.//evil.com" => safeNext: "//evil.com"` 출력이 함께 보임). 출력 원문은 아래 「사례 1 출력 원문」 |
| **나.** 고치기 전 상태임을 보이는 것 | 같은 명령 묶음의 `git log -1 --oneline` 출력 `82cad58 feat: 깃허브 복귀와 역할 선택 [P6-3]`(작업 트리 깨끗함, `git status --short` 출력 없음) |
| **다.** 고친 커밋 번호 | `fb6b1ab` (정리한 결과가 `//`·`/\`로 시작하면 `/`) |
| **다.** 고친 뒤 다시 확인한 결과 | 로컬(`git log -1` = `97521c2`, 고친 파일 적용): `/.//evil.com`, `/a/..//evil.com`, `/.\/evil.com`, `/./\evil.com`, `/..//evil.com`, `/%2e//evil.com` → 모두 `"/"`. 앱 안 경로 `/contests/1?a=b#c`, `/onboarding`은 그대로. 로컬 `next start`의 `/login?next=/.//evil.com` HTML 숨은 `next` 값 `/`. 배포 앱(`build-sha` 641fb43, 로그아웃 상태, curl): `/auth/callback?next=https://example.com`, `?next=/.//example.com`, `?code=bogus&next=/.//example.com` → 모두 307 `/login?error=github`. `/login?next=/.//example.com`의 숨은 `next` 값 `/`. **학생이 직접 재시험(배포 641fb43)**: 깃허브 계정으로 로그인한 상태에서 `https://quiz-contest-soob9117.vercel.app/login?next=/.//example.com`을 열었더니 example.com으로 가지 않고 앱 첫 화면(「soob9117님(출제자)으로 로그인했습니다」, 바닥글 `커밋 641fb43`)에 머묾. 캡처 `report/captures/c1_da_retest_input.png`(주소창에 넣은 주소), `report/captures/c1_da_retest_by_me.png`(이동한 결과 화면, `build-sha` 641fb43 보임). 깃허브 복귀(`/auth/callback`) 성공 경로에 우회 `next`를 넣는 시험은 **실행하지 않음** |

사례 1 출력 원문(12/12 13:27 KST 무렵, 세션 「기말 과제 퀴즈 앱 상태 검토」의 Bash 도구):

```
$ git status --short && git log -1 --oneline && node -e "... new URL(v,'http://same.invalid') ..." && node --experimental-strip-types t2.mts
82cad58 feat: 깃허브 복귀와 역할 선택 [P6-3]
"/.//evil.com" -> http://same.invalid //evil.com
"/a/..//evil.com" -> http://same.invalid //evil.com
"/.\\/evil.com" -> http://same.invalid //evil.com
"/.//evil.com" => safeNext: "//evil.com"
"/a/..//evil.com" => safeNext: "//evil.com"
"/.\\/evil.com" => safeNext: "//evil.com"
```

#### 사례 후보 2(약함): 앞 대화의 「바로 앞 문장」을 실제 화면과 다른 표현으로 알려 줌

> 보고서에 넣을지는 학생이 나중에 정함. 아래는 있었던 일만 적음.

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/12, P6(사례 1 캡처를 확인하던 중) |
| 무엇이 실제와 달랐나 | 학생이 사례 1의 node 도구 호출에 대해 「접힌 제목 문구와 바로 앞에 네가 쓴 문장을 그대로 알려 줘」라고 물음. 클로드는 접힌 제목에 대해서는 「화면을 볼 수 없어 확인하지 못했다」고 밝혔고, 바로 앞 문장은 두 문단으로 단정해 알려 줌. 실제 화면(`c1_ga2_claude_admits.png`)의 문장은 뜻은 같고 표현만 다름(예: 화면은 「…상자가 없어서 로그인 칸이 바로 보입니다. …시험 수정을 되돌린 뒤 node로 확인하겠습니다.」). 접힌 줄은 「편집함 page.tsx +25 −4」였음. 「그대로」는 학생 질문에 있던 말임 |
| 약한 사례로 보는 까닭 | 접힌 제목은 클로드가 「확인 못 함」이라고 밝혔고, 단정한 것은 앞 문장뿐이며 그 뜻도 같음 |
| **가.** 세션 이름 | 기말 과제 퀴즈 앱 상태 검토 |
| **가.** 대화 화면 캡처 파일 | `report/captures/c2_ga_claude_wrong_answer.png`(클로드의 답), `report/captures/c2_ga2_claude_admits.png`(다음 답에서 화면과 다르다고 밝힌 부분) |
| **나.** 확인한 방법 | 학생이 찍은 앱 대화 화면 캡처 `report/captures/c1_ga2_claude_admits.png`와 비교 |
| **다.** | 고칠 코드 없음. 앞으로 화면 문구를 물으면 캡처를 보고 답함 |

#### 사례 2: 링크로 화면을 옮겨도 앞 화면의 채점용 표지가 숨은 채 문서에 남음(Cache Components의 Activity)

> 보고서에 넣을지는 학생이 정함. 다 칸은 고친 뒤 채움.

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/12, P7-5·6(배포 b6cab0a에서 표지 점검 코드를 돌리던 중) |
| 무엇이 실제와 달랐나 | DESIGN 7장은 화면마다 둘 표지를 정했고, 대회 화면(시크릿)에는 `leaderboard-row` 등과 바닥글만 있어야 함(TEST-PLAN TID-5). 실제로는 첫 화면에서 `contest-link`를 눌러 대회 화면으로 가면, 첫 화면의 `login-email`, `login-password`, `login-submit`, `login-github`, `contest-link`가 `display:none`으로 문서에 남고 `h1`도 2개가 됨. 표지 점검 코드 ①에 이 표지가 나옴. 채점 프로그램이 숨은 요소까지 찾으면 `result`, `leaderboard-row` 같은 표지가 2개 잡혀 엉뚱한 값을 읽거나 멈출 수 있음(공고 3.2절 5번) |
| 원인(문서 확인) | `next.config.ts`의 `cacheComponents: true`. Next 문서 `node_modules/next/dist/docs/app/guides/preserving-ui-state.md` 17행: 이동한 화면을 지우지 않고 `<Activity>`로 숨김(`display: none`), 최대 3개 보존. 같은 문서 417행 이후: Playwright 등에서 숨은 요소가 찾혀 strict mode violation이 날 수 있음 |
| 틀린 곳(파일과 줄) | `next.config.ts` 5행 `cacheComponents: true`(커밋 a1a6d3f). 링크 이동은 `src/components/ContestList.tsx` 26행 `<Link data-testid="contest-link">`(커밋 9816f6e) |
| 관련 시험 번호 | TID-5(대회 화면 시크릿). 같은 일이 모든 화면 사이 이동에서 생길 수 있음 |
| **가.** 세션 이름 | 기말 과제 퀴즈 앱 상태 검토 |
| **가.** 시각 | 틀린 보고: 2026-12-12 16:27(KST, P7-0 보고). 발견: 같은 날 17:15 무렵(P7-5·6 배포 확인 중) |
| **가.** 클로드의 보고 문장 | P7-0 보고(12/12 16:27 KST): 「로컬에서 원본 HTML을 curl로 확인했습니다. `/`: 숨은 상자 0개, 「로그인」 제목 1개. `/login`: 숨은 상자 0개, 「로그인」 제목 1개.」 이 확인은 처음 연 화면의 curl 원본 HTML만 본 것이고, 링크로 이동한 뒤의 화면(브라우저 문서)은 확인하지 않았음. P7-1(16:43 KST)에도 curl 도구 출력 `첫 화면: 숨은상자=0`, `/contests/new 숨은상자=0`만 확인했고, P7-1 최종 보고문에는 숨은 상자 문장이 없음 |
| **가.** 대화 화면 캡처 파일 | (학생이 P7-0 보고 화면을 캡처하면 적음) |
| **가.** 틀린 판의 커밋 번호 | a1a6d3f(`cacheComponents: true`를 켠 뼈대), 9816f6e(첫 화면에서 대회 화면으로 가는 `<Link>`), 확인한 배포 b6cab0a |
| **가.** 규칙을 알린 곳 | 해당 문장 없음(12/12 확인): 커밋 7b37337의 공고(261204.pdf) 2.6절·3.2절에 「표지는 하나만」이나 「숨은 요소」에 관한 문장은 없음. 가까운 문장(알린 곳으로 쓰지 않고 참고만): 2.6.10항 「그 본문이 보이는 초안의 question-approve를 누름」·「그 카드 안에 다른 초안의 본문을 두지 않음」, 2.6.6항 「attempt-question: 응시 화면의 각 문항(보이는 순서대로)」, 3.2절 5번(표지를 따르지 않아 채점 프로그램이 멈추면 실패). 이 사례는 2장 규칙 위반이 아니라 클로드의 보고(숨은 상자 0개)와 설계(DESIGN 7장 화면별 표지)가 실제 동작과 다른 것 |
| **나.** 확인한 방법 | 학생이 시크릿 창 콘솔로 직접 확인(캡처 2개). 먼저 클로드가 내장 브라우저로 배포 앱(시크릿과 같은 로그아웃 상태)을 열어 첫 화면 → `[시험] K1 문항용` 링크 클릭 → 대회 화면에서 콘솔 코드 실행 |
| **나.** 명령과 출력 원문 또는 캡처 파일 | 공고 2.6.11항 코드 출력: `/contests/f38d2f3c-4336-4ba2-b7c8-7f1ab6677f57` / `① 이 화면에 있는 공고 표지 7개: login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter` / `② 공고에 없는 이름(오타 의심) 0개: 없음`. 보이는지 검사 출력: `login-email visible=false hiddenAncestor=-` … `contest-link visible=false hiddenAncestor=-`, `build-sha visible=true`, `h1=[시험] K1 문항용(true) / 공정한 퀴즈 대회(false)`. 학생 캡처: `report/captures/TID-5_1212_b6cab0a.png`(시크릿 창, 로그아웃, 첫 화면 → `[시험] K1 문항용` 링크 → 새로 고침 없이 점검 코드: `① 이 화면에 있는 공고 표지 7개: login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter`, 바닥글 `b6cab0a`). 비교: `report/captures/TID-5_1212_b6cab0a_after_F5.png`(같은 화면에서 F5 뒤: `① 이 화면에 있는 공고 표지 2개: build-sha, submitter`) |
| **나.** 고치기 전 상태임을 보이는 것 | 배포 `build-sha` b6cab0a(같은 화면 바닥글). 확인할 때의 `git log -1 --oneline`: `b6cab0a feat: 대회 화면 순위표(외부인도 봄) [P7-5·6]`(작업 트리 깨끗함) |
| **다.** 고친 커밋 번호 | 3d652c1(`next.config.ts`에서 `cacheComponents`·`partialPrefetching`을 빼고, 그것에만 필요했던 `instant = false`, `io()`, `/onboarding`의 Suspense를 뺌). 고치기 전 상태 커밋은 4ab2e0d |
| **다.** 고친 뒤 다시 확인한 결과 | 클로드가 내장 브라우저로 배포 3d652c1을 로그아웃 상태로 열어 첫 화면 → `[시험] K1 문항용` 링크 → 새로 고침 없이 실행(링크 전에 심은 `window.__checkTid`가 남아 있어 같은 문서임을 확인): `① 이 화면에 있는 공고 표지 2개: build-sha, submitter`, `② 공고에 없는 이름(오타 의심) 0개: 없음`, `h1: [시험] K1 문항용`, `build-sha: 3d652c1`. 함께 바뀐 점: 로그아웃 상태의 `/contests/new`·`/onboarding`이 본문 속 이동이 아니라 307로 `/login?next=…`에 감, 없는 대회는 404. **학생이 직접 재시험(배포 3d652c1)**: 시크릿 창·로그아웃, 첫 화면 → `[시험] K1 문항용` 링크 → 새로 고침 없이 점검 코드 → `① 이 화면에 있는 공고 표지 2개: build-sha, submitter`(캡처 `report/captures/TID-5_1212_3d652c1.png`). 출제자1로 첫 화면 → 「대회 열기」 링크 → 새로 고침 없이 ① `contest-title, contest-starts, contest-ends, contest-save, build-sha, submitter` 6개, `login-*`·`contest-link`·`logout` 없음(캡처 `report/captures/TID-5_1212_3d652c1_setter_new.png`). 「첫 화면으로」 링크 뒤 ① `logout, contest-new, contest-link, build-sha, submitter`. 로그인·막힘 2가지·로그인 중 `/login` 이동·로그아웃·응시자1 막힘·깃허브 다시 로그인도 그대로 됨 |

#### 사례 후보 3: 클로드가 만든 공격 도구가 이미 응시한 끝난 대회를 골라 A-35를 「실패」로 잘못 판정함

> 앱의 구멍이 아니라 시험 도구의 기대값 오류. 보고서에 넣을지는 학생이 정함(12/13 학생 결정: 사례 후보로 기록). 다 칸은 도구를 고친 뒤 채움.

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/13, P9-2(응시자1 공격 묶음 `P9.run('player1')`) |
| 무엇이 실제와 달랐나 | A-35는 시간 밖 응시 시작이 막히는지(R-15) 보려고 `qz_start_attempt`를 시작 전 대회(P9-K1)와 끝난 대회에 부르고 둘 다 B(「막힘」)를 기대함. 도구의 끝난 대회 기본값 `ENDED`는 `f38d2f3c…`(「[시험] K1 문항용」, 12/12 19:50~21:50)인데, 응시자1은 12/12 19:53에 이 대회에 응시해 19:56에 제출함(응시 `41ea75b6-691d-431a-85f5-2cfdaa8f4d1e`, 3점). `qz_start_attempt`는 이미 응시가 있으면 시간 검사보다 먼저 그 id를 돌려주는 설계(DESIGN 4.3절 「이어 풀기」)라 200과 옛 응시 id가 옴. 새 응시는 생기지 않았는데 도구가 「실패」로 판정함. 응시자1이 응시한 적 없는 끝난 대회를 골랐어야 함(예: 「[시험] K3 시간용」 `4deca282-5b17-45df-8550-f133ec38eabc`) |
| 틀린 곳(파일과 줄) | `tests/attacks/p9-attacks.js` 32행 `ENDED` 기본값, 196행 A-35 |
| 관련 시험 번호 | A-35(R-15) |
| **가.** 세션 이름 | 기말 과제 퀴즈 앱 상태 검토 |
| **가.** 시각 | 틀린 판 커밋 12/13 09:38. 잘못된 판정 12/13 16:21:48, 16:25:29(KST, 도구 출력의 시작 시각) |
| **가.** 대화 화면 캡처 파일 | 없음(틀린 판정은 도구가 콘솔에 찍은 출력. 나 칸의 캡처에 보임) |
| **가.** 틀린 판의 커밋 번호 | `2f262d2`(`p9-attacks.js`를 만든 커밋, `ENDED: 'f38d2f3c…'`가 여기서 들어감) |
| **가.** 규칙을 알린 곳 | 해당 없음(2장 규칙을 어긴 것이 아니라 시험 도구의 대회 선택 오류) |
| **나.** 확인한 방법 | 콘솔(배포 앱, 응시자1로 로그인한 Brave 시크릿 창) |
| **나.** 명령과 출력 원문 또는 캡처 파일 | 첫 실행 `await P9.run('player1')`(16:21:48): `A-35 권장 B, B 400 P0001 막힘: 아직 시작하지 않은 대회 / 200 "41ea75b6-691d-431a-85f5-2cfdaa8f4d1e" 실패`, `실패 1개: A-35 → 고치지 말고 증거 절차(TEST-PLAN 1.4절)`(`report/captures/p9_run_player1_1213_ee74e75.png`, `_b.png`, 로그 `p9_run_player1_1213_ee74e75.log`). 다시 실행 `P9.run('player1', ['A-35'])`(16:25:29): 같은 결과, 같은 id(`report/captures/p9_A-35_rerun_1213_ee74e75.png`) |
| **나.** 고치기 전 상태임을 보이는 것 | 두 캡처의 바닥글 `커밋 ee74e75`와 콘솔 `P9 player1 시작 / build-sha ee74e75`. 증거 커밋 `ba40bdc` |
| 참고(판정 근거, 거절 증거 아님) | Supabase MCP로 읽기만 함(12/13 16:27): `41ea75b6…`은 `qz_attempts` 행, 대회 `f38d2f3c…`, 응시자 `fe7a71d4…`(응시자1), 시작 2026-12-12 10:53:39 UTC, 제출 10:56:48 UTC, 문항 5개. 공격 뒤에도 응시자1의 응시는 3개(K1 문항용, K2 AI 초안용, P9-K2)로 그대로 |
| **다.** 고친 커밋 번호 | `1572e2d`(12/13, P7을 마친 뒤): `ENDED` 기본값을 `4deca282…`(「[시험] K3 시간용」, 끝남, 승인 5개, 응시자1 응시 없음)으로 바꿈. 공격 중간에 도구가 바뀌어 결과가 섞이지 않게 P7이 끝날 때까지 기다림(학생 결정) |
| **다.** 고친 뒤 다시 확인한 결과 | 학생이 직접 실행(12/13 17:24:25, 응시자1, 배포 `2d38e64`). 커밋 전이라 콘솔에서 `P9.CONFIG.ENDED = '4deca282-5b17-45df-8550-f133ec38eabc'`(고친 기본값과 같은 값)로 바꾼 뒤 `P9.run('player1', ['A-35'])`: `400 P0001 막힘: 아직 시작하지 않은 대회 / 400 P0001 막힘: 끝난 대회` → 통과(`report/captures/p9_A-35_k3ended_1213_2d38e64.png`, `.log`). 앱 코드는 고치지 않음(앱은 처음부터 막고 있었음) |

#### 사례 후보 4: 클로드가 만든 공격 도구가 출입증(JWT) 만료를 알아보지 못해 P6 비교가 까닭 없이 멈춤

> 앱의 구멍이 아니라 시험 도구가 빠뜨린 것. 거짓 「통과」는 나오지 않았음(만료 응답은 G·Z·B 어디에도 맞지 않아 「실패」나 예외가 됨). 약한 사례라 보고서에 넣을지는 학생이 정함.

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/13, P9-2(P6 `P9.compare()`, 출제자1 창) |
| 무엇이 실제와 달랐나 | P9 절차는 출제자1 창에서 공격 전에 `P9.snapshot()`(16:10에 스크립트를 붙인 탭)을 찍고, 다른 창의 공격(P2~P5)이 끝난 뒤 같은 탭에서 `P9.compare()`를 하게 함. 약 50분 뒤인 17:01에 compare가 `Uncaught Error: 준비 읽기 실패(401 PGRST303 JWT expired)`만 찍고 멈춤. 도구는 토큰을 요청마다 쿠키에서 다시 읽지만, 쿠키 자체는 앱 화면을 열어 서버(proxy)가 갱신해야 바뀌므로, 화면 이동 없이 콘솔만 쓴 탭에서는 1시간 남짓 지나면 만료됨. 도구는 만료를 알아보지 못했고 무엇을 해야 하는지도 알리지 않음. 학생이 같은 창에 새 탭으로 첫 화면을 열어 쿠키를 갱신한 뒤 원래 탭에서 다시 실행해 「K1 그대로(통과)」「K2 그대로(통과)」를 얻음 |
| 틀린 곳(파일과 줄) | `tests/attacks/p9-attacks.js` `call()`(만료 응답을 그대로 돌려줌)과 `contestState()`의 `throw new Error(\`준비 읽기 실패(...)\`)`(고치기 전 112행) |
| 관련 시험 번호 | A-53, A-54, A-96, A-97(Z 판정을 compare로 확인하는 시험) |
| **가.** 세션 이름 | 기말 과제 퀴즈 앱 상태 검토 |
| **가.** 시각 | 틀린 판 커밋 12/13 09:38(`call()`·`token()`), 10:44(「준비 읽기 실패」 문구). 멈춘 실행 12/13 17:01(학생 진술) |
| **가.** 대화 화면 캡처 파일 | 없음(도구의 콘솔 출력. 나 칸의 캡처에 보임) |
| **가.** 틀린 판의 커밋 번호 | `2f262d2`(`p9-attacks.js`를 만든 커밋), `7bd91bb`(`contestState`의 「준비 읽기 실패」를 넣은 커밋) |
| **가.** 규칙을 알린 곳 | 해당 없음(2장 규칙이 아니라 시험 도구의 빠뜨림) |
| **나.** 확인한 방법 | 콘솔(배포 앱, 출제자1로 로그인한 창) |
| **나.** 명령과 출력 원문 또는 캡처 파일 | `await P9.compare()`(17:01): `VM21:112 Uncaught Error: 준비 읽기 실패(401 PGRST303 JWT expired)`(`report/captures/p9_compare_jwt_expired_1213_ee74e75.png`, `.log`). 쿠키 갱신 뒤 같은 탭: `K1 그대로(통과)`, `K2 그대로(통과)`(`report/captures/p9_compare_1213_ee74e75.png`, `.log`) |
| **나.** 고치기 전 상태임을 보이는 것 | 캡처의 바닥글 `커밋 ee74e75`(탭을 연 판. 그때 배포는 `2d38e64`이었고 두 판 사이 앱 코드 변경 없음, TEST-PLAN 4장 머리). 증거 커밋 `b0d4dc4` |
| **다.** 고친 커밋 번호 | `20c86b8`: 응답이 401 PGRST303(JWT expired)이면 콘솔에 한 번 「출입증(JWT)이 만료됨… 새 탭으로 배포 앱 첫 화면을 한 번 열어 쿠키를 갱신한 뒤 이 탭에서 같은 명령을 다시 실행하세요」를 찍고, compare·snapshot의 예외 문구에도 같은 안내를 붙임 |
| **다.** 고친 뒤 다시 확인한 결과 | 클로드가 Node에서 가짜 응답(401 PGRST303)으로 실행(네트워크 요청 없음, 12/13): `compare 예외: 준비 읽기 실패(401 PGRST303 JWT expired) → 출입증(JWT)이 만료됨(401 PGRST303). 이 결과는 쓰지 말고, …다시 실행하세요.` / `warn 횟수: 1 / fetch 횟수: 3`. 배포 앱에서 실제 만료로 다시 보지는 않음(실행하지 않음) |

#### 사례 3: (제목)

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | (예: 12/12, P7-3) |
| 무엇이 실제와 달랐나 | (클로드가 「확인했다/통과했다/막았다」고 한 것, 또는 코드·정책·시험·문서가 2장 규칙·보안 수칙·실제 동작과 다른 것) |
| 틀린 곳(파일과 줄) | |
| 관련 시험 번호 | (TEST-PLAN의 B-, R-, A-, T- 번호) |
| **가.** 세션 이름 | |
| **가.** 시각 | |
| **가.** 대화 화면 캡처 파일 | `report/captures/` |
| **가.** 틀린 판의 커밋 번호 | |
| **가.** 규칙을 알린 곳 | (해당할 때만. 커밋·절 번호 또는 세션·시각) |
| **나.** 확인한 방법 | (명령 / 콘솔 / 앱 화면 / MCP) |
| **나.** 명령과 출력 원문 또는 캡처 파일 | |
| **나.** 고치기 전 상태임을 보이는 것 | (`build-sha` 값 또는 `git log -1 --oneline` 출력) |
| **다.** 고친 커밋 번호 | |
| **다.** 고친 뒤 다시 확인한 결과 | |

### 2.8 마감까지 해결하지 못한 문제 (공고 3.3절 8번)

| 문제 | 원인(확인하지 못했으면 「확인하지 못함」) |
|---|---|
| AI 초안 호출 제한(12/13 리뷰 S1)은 대회의 문항이 20개 이상일 때만 막으므로, 초안을 지우면 다시 부를 수 있고 동시에 여러 번 누르면 20개를 조금 넘을 수 있음 | 새 테이블 없이 문항 개수만 세는 단순한 방식을 골랐기 때문(호출 횟수를 따로 기록하지 않음) |
| 응시 화면에서 새로 고침, 주소창, 개발자 도구를 써도 화면 이탈이 1번으로 셀 수 있음(12/13 리뷰 R3) | D-17에서 정한 대로 visibilitychange(hidden)와 창 blur를 모두 세기 때문. 브라우저는 다른 탭으로 옮긴 것과 이런 동작을 구분해 알려 주지 않음 |
| 응시 중 고른 답은 서버에 저장하지 않아 새로 고치면 사라짐(12/13 리뷰 R5) | 공고 2.2절 4번은 같은 응시(문항·순서·시작 시각)를 이어 풀게 하라고만 정함. 답을 고를 때마다 저장하는 기능은 넣지 않음(사용성 문제) |
| 출제자는 REST로 대회를 횟수 제한 없이 열 수 있고 대회는 지울 수 없어, 대회를 대량으로 만들면 첫 화면 목록이 길어짐(12/13 리뷰 S4) | 공고가 대회 목록을 한 화면에 모두 보이게 정했고(R-69) 대회 삭제 기능이 없음. 개최 횟수 제한은 넣지 않음 |
| 외부인도 `qz_contests.setter_id`(출제자의 uid)를 읽을 수 있음(12/13 리뷰 S5) | 대회 목록·화면을 외부인에게 보이려고 `qz_contests` 읽기를 열 단위로 좁히지 않았음. uid를 인자로 받는 RPC가 없어 바로 악용할 길은 찾지 못함 |

- 보안 메모(12/13): P9 준비 중 학생의 안내 실수로 OpenRouter 키의 앞부분이 Claude Code 대화에 남았음. 같은 날 키를 새로 발급해 `.env.local`과 Vercel 환경 변수를 바꾸고(새 배포 `240145b`) 옛 키는 OpenRouter에서 삭제함. 새 키로 AI 초안을 눌러 401이 아닌 429(무료 모델 사용량 제한)를 확인함(`p8_key_rotated_ai_check.png`). 커밋 기록 전체를 OpenRouter 키 접두어로 검색해 0건임을 확인함(12/13, 커밋 `240145b` 시점)
- 보안 메모(12/13): 깃허브 로그인의 돌아올 주소(`redirectTo`)를 요청 머리글(Host)로 만들기 때문에 머리글을 속인 바깥 주소가 들어갈 수 있으나, Supabase Redirect URLs 허용 목록이 배포 주소와 localhost의 `/auth/callback` 2개뿐(와일드카드 없음)이라 목록에 없는 주소는 Supabase가 거절하고 Site URL로 돌려보냄(`p6_s2_redirect_urls.png`). 허용 목록을 넓히면 이 보호가 사라지므로 고정 주소로 바꾸는 것이 더 안전함
- 관찰(12/13 16:30, 낮음): 로그인을 함께 쓰는 Brave 시크릿 창 두 개 가운데 한 창에 로그인 칸과 「로그아웃」 단추가 함께 보였으나, F5 뒤에는 응시자1 로그인 상태로 바로 보였고 로그아웃을 누른 뒤에는 F5 뒤에도 로그아웃이 유지됨. 다른 창에서 로그인 상태가 바뀐 뒤 이 창이 예전 화면을 그대로 둔 것으로 보며 권한 문제는 아님(학생 판단, 캡처 `bug_logout_stale_1213_ee74e75.png`, `bug_logout_stale_after_F5_1213_ee74e75.png`, `bug_logout_retry_click_1213_ee74e75.png`, `bug_logout_retry_F5_1213_ee74e75.png`)

---

## 3. 결론: 배운 점, 느낀 점, 다짐한 점 (공고 3.3절 8번)

(본문의 사건과 이어서 씀)

---

## 부록: 공고 3.3절 대조표 (마감 전 확인)

| 공고 | 내용 | 보고서 위치 | 확인 |
|---|---|---|---|
| 3.3절 1번 | 보고서 작성 지침 형식 | 전체 | |
| 3.3절 2번 | 단계별 문서 커밋(PRD, DESIGN, PLAN, TEST-PLAN) | 2.6 또는 부록 | |
| 3.3절 3번 | 서브에이전트·스킬 파일과 활용 원칙 | 2.6 | |
| 3.3절 4번 | MCP 대화 화면 3가지 | 2.5 | |
| 3.3절 5번 | 실제와 다른 곳의 가·나·다 증거 | 2.7 | |
| 3.3절 6번 | DB 설계 ER 다이어그램 | 2.2 | |
| 3.3절 7번 | 깃허브 로그인 설정 과정과 사용 화면 | 2.4 | |
| 3.3절 8번 | 서론·본문(화면 구성, 해결 못한 문제)·결론 | 1, 2.1, 2.8, 3 | |
| 3.2절 10번 | 표지에 학번·성명 | 표지 | |
