# 보고서 초안: 공정한 온라인 퀴즈 대회 웹 앱

> 이 파일은 보고서 PDF의 초안임(1차, 12/13 밤 P10a). 형식은 「보고서 작성 지침」(공고 3.3절 1번)에 맞춰 마감 날 PDF로 옮김.
> **실제로 한 일과 실제로 찍은 화면만 적음.** 꾸민 사례는 사례마다 보고서 10점 감점(공고 3.2절 8번).
> 칸이 비어 있거나 「(빈 칸)」이면 아직 하지 않은 것임. 하지 않은 것을 채우지 않음. 빈 칸 전체는 맨 끝 「부록 2」에 모음.
> 장 번호는 공고 3.3절 8번(서론·본문·결론)을 뼈대로 하고, 본문 안에 3.3절 3~7번을 절로 둠(부록 1 대조표).

---

## 표지

(표제지 항목은 「보고서 작성 지침」 3.1절: 제목, 과목명, 보고서 번호, 제출 기한, 제출 일자, 소속, 학번, 성명. 학번은 공고 4.1절 5번에 따라 끝 4자리만 적음)

- 제목: 공정한 온라인 퀴즈 대회 웹 앱 만들기
- 과목명: 데이터과학 미니프로젝트(AI-X)
- 보고서 번호: 기말 과제
- 제출 기한: 2026-12-14(월) 23:59
- 제출 일자: 2026-12-14
- 소속: 한양여자대학교 빅데이터과 1학년 B반
- 학번: 1995
- 성명: 황수빈

---

## 1. 서론: 이 과제가 확인하려는 것 (공고 3.3절 8번)

이 과제는 두 가지를 확인한다.

첫째, **규칙을 지키는 웹 앱**이다. 출제자가 대회를 열고 문항을 넣어 승인하면, 응시자는 정해진 시간에 한 번만 응시하고, 정답은 대회가 끝난 뒤에야 보인다. 이 규칙은 화면이 숨기는 것만으로는 지켜지지 않는다. 브라우저에 공개된 publishable 키로 누구나 DB의 REST 주소를 직접 부를 수 있기 때문이다. 그래서 규칙을 서버 코드(첫째 겹)와 DB의 grant·RLS·RPC·트리거(둘째 겹) 두 곳에서 지키게 만들었다. 그리고 계획한 공격 101가지(A-01~A-101) 가운데 95가지를 실제로 실행해 막히는지 확인하였다. 대부분은 브라우저 콘솔에서 보냈고, 일부는 curl과 Supabase MCP 읽기로 확인하였다. 실행하지 않은 6가지(A-39, A-81~A-83, A-88, A-90)는 2.8절에 적었다.

둘째는 이 과제가 가장 크게 보는 것으로, **클로드가 만든 결과를 그대로 믿지 않고 직접 확인하는 일**이다(공고 3.3절 머리). 클로드는 하지 않은 확인을 「확인했다」고 보고하기도 하고, 규칙을 어기는 코드를 만들고도 「막았다」고 보고하기도 한다. 클로드가 만든 시험 도구가 틀린 결과를 내기도 한다. 이 보고서 2.7절에는 그런 곳을 찾은 3가지 사례를, 클로드가 틀렸다는 증거(가), 내가 고치기 전 상태에서 직접 확인한 증거(나), 고친 증거(다)로 나누어 적었다. 과제를 처음 받았을 때 가장 어렵고 중요하다고 본 것도 이것이었다.

2장에서는 앱 화면의 구성, DB 설계, 접근 제한 방식, 깃허브 로그인 설정 과정, MCP 대화 화면, 서브에이전트와 스킬을 차례로 설명하고, 클로드의 결과가 실제와 다른 사례와 마감까지 해결하지 못한 문제를 적는다. 3장에서는 이 과제에서 배운 점, 느낀 점, 다짐한 점을 적는다.

---

## 2. 본문

이 장에서는 먼저 만든 앱의 화면과 DB 설계, 규칙을 지키는 두 겹의 접근 제한을 설명한다(2.1~2.3절). 이어서 공고가 요구한 깃허브 로그인 설정 과정, MCP 대화 화면, 서브에이전트와 스킬의 활용을 보이고(2.4~2.6절), 클로드의 결과가 실제와 달랐던 사례와 해결하지 못한 문제를 적는다(2.7~2.8절).

### 2.1 앱 화면의 구성 (사용 순서, 안내, 되돌아가는 방법)

배포 주소: https://quiz-contest-soob9117.vercel.app. 모든 화면 아래 바닥글에 `build-sha`(커밋 앞 7자리)와 `submitter`(「1995 황수빈」)가 있다. 로그인한 사용자에게는 모든 화면 위쪽에 「로그아웃」 단추가 하나 있다(12/13 R1 `6115c5d` 뒤. 그 전 캡처에는 위치가 다름).

화면별 하는 일과 되돌아가는 방법을 표로 정리하였다({표:t-screens} 참조). 사용 순서: 외부인은 ①→⑤(순위표만), 출제자는 ①→(③)→④→⑤(출제자), 응시자는 ①→(③)→⑤(응시자)→⑥→⑤(내 답안).

표: t-screens 앱 화면의 구성

| 순서 | 화면(경로) | 사용자 | 하는 일과 안내 | 되돌아가는 방법 | 캡처 파일 |
|---|---|---|---|---|---|
| ① | 첫 화면(`/`) | 모두 | 대회 목록(시작 전·진행 중·끝난 대회 모두, 쪽 나누기 없음). 로그아웃 상태면 이메일·깃허브 로그인 칸, 출제자면 「대회 열기」. 안내 「출제자가 대회를 열고, 응시자는 제한 시간 5분 안에 문항을 풉니다.」 | (시작 화면) | 외부인 `TID-1_1213_26f48bc.png`, 출제자1 `TID-3_1213_26f48bc.png` |
| ② | 로그인(`/login`) | 외부인 | 첫 화면과 같은 로그인 칸. 로그인이 필요한 화면을 열면 이리로 옴(`/login?next=…`) | 「첫 화면으로」 링크 | `TID-2_1213_3a008bb.png`(로그인 안 한 상태) |
| ③ | 역할 고르기(`/onboarding`) | 깃허브로 처음 로그인한 사용자 | 「출제자로 시작」「응시자로 시작」. 안내 「역할은 한 번 고르면 바꿀 수 없습니다.」 | 「로그아웃」 | `p6_02_onboarding.png`(641fb43) |
| ④ | 대회 열기(`/contests/new`) | 출제자 | 제목, 시작·종료 시각(한국 시각) 입력 → 저장하면 그 대회 화면으로 | 「첫 화면으로」 링크 | `TID-4_1213_26f48bc.png`, `p7_01a_contest_input.png` |
| ⑤ | 대회 화면(`/contests/<id>`), 모두 | 모두 | 제목, 시작·종료 시각, 상태, 순위표. 안내 「제한 시간 안에 제출한 응시만 보입니다. 점수가 같으면 풀이 시간이 짧은 쪽이 앞섭니다.」 | 「첫 화면으로」 링크 | 외부인 `TID-5_1213_26f48bc.png`, `PW-1_page_1213_c83622f.png` |
| ⑤ | 대회 화면, 출제자(자기 대회) | 출제자 | 자료 칸, 문항 양식 하나(본문·선택지 4개·정답·기준·근거·출처), AI 초안 단추, 초안 카드(승인·삭제), 응시 목록(이탈 횟수). 시작 뒤에는 양식과 단추가 사라짐 | 「첫 화면으로」 링크 | `PW-3-4_page_1213_c83622f.png`, `p7_22_draft_card.png`, `PW-7_setter_page_1213_c83622f.png`, 시작 뒤 `p8_k3_04_setter_after.png` |
| ⑤ | 대회 화면, 응시자 | 응시자 | 진행 중이고 응시가 없으면 「응시 시작」, 미제출 응시가 있으면 「이어 풀기」, 제출했으면 내 답안과 점수(정답은 종료 5분 뒤) | 「첫 화면으로」 링크 | 응시 전 `TID-8_1213_3a008bb.png`, 이미 낸 뒤 예전 탭에서 응시 시작 「막힘」 `R4_1213_3a008bb.png`, 제출 뒤 `p7_46_k2_before_reveal.png`, 공개 뒤 `TID-11_1213_26f48bc.png` |
| ⑥ | 응시 화면(`/attempts/<id>`) | 그 응시자 | 문항 전체를 한 화면에, 남은 시간, 안내 「응시 화면을 n번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」 → 「제출」 | 제출 뒤 「대회 화면으로」 링크. 제출 전 응시 화면에는 되돌아가는 링크나 단추는 없고, 위쪽 「로그아웃」 단추와 브라우저 뒤로 가기만 있음(코드 `src/app/attempts/[id]/AttemptForm.tsx`, 12/13 밤 확인) | `p7_31_attempt_markers.png`, `TID-9_1213_ee74e75.png`, 제출 결과와 「대회 화면으로」 링크 `R4_submit_1213_3a008bb.png` |

화면마다 캡처를 한두 장 실었다({그림:f-s1a}~{그림:f-s6b} 참조). 개발자 도구가 함께 보이는 캡처는 표지 점검(TEST-PLAN 5장)을 하며 찍은 것이다. 역할 고르기 화면({그림:f-s3})과 출제자의 초안 카드({그림:f-s5b})는 12/13 R1(`6115c5d`) 전에 찍은 것이라, 로그아웃 단추 위치가 지금과 다르다. 지금은 로그인한 모든 화면의 위쪽에 「로그아웃」 단추가 하나 있다({그림:f-s1b} 참조).

![f-s1a|첫 화면, 로그인하지 않은 외부인(`public_access_1214_12a7f8e.png`, Edge InPrivate)](captures/public_access_1214_12a7f8e.png)

![f-s1b|첫 화면, 출제자1로 로그인. 위쪽에 「로그아웃」, 목록 위에 「대회 열기」가 보임(`A-15r_setter1_1214_12a7f8e.png`)](captures/A-15r_setter1_1214_12a7f8e.png)

![f-s2|로그인 화면과 「첫 화면으로」 링크(`TID-2_1213_3a008bb.png`)](captures/TID-2_1213_3a008bb.png)

![f-s3|역할 고르기 화면(`p6_02_onboarding.png`, 배포 `641fb43`). R1 전 화면이라 「로그아웃」 단추가 역할 단추 아래에 있음](captures/p6_02_onboarding.png)

![f-s4|대회 열기 화면(`TID-4_1213_26f48bc.png`)](captures/TID-4_1213_26f48bc.png)

![f-s5a|대회 화면, 외부인이 보는 순위표(`TID-5_1213_26f48bc.png`)](captures/TID-5_1213_26f48bc.png)

![f-s5b|대회 화면, 출제자의 초안 카드와 「승인」「삭제」 단추(`p7_22_draft_card.png`, 배포 `ae37c85`, R1 전)](captures/p7_22_draft_card.png)

![f-s5c|대회 화면, 응시하기 전 응시자에게 보이는 「응시 시작」 단추(`TID-8_1213_3a008bb.png`)](captures/TID-8_1213_3a008bb.png)

![f-s6a|응시 화면, 남은 시간과 화면 이탈 안내(`TID-9_1213_ee74e75.png`)](captures/TID-9_1213_ee74e75.png)

![f-s6b|제출 결과와 「대회 화면으로」 링크(`R4_submit_1213_3a008bb.png`)](captures/R4_submit_1213_3a008bb.png)

### 2.2 DB 설계 (공고 3.3절 6번)

근거: `docs/DESIGN.md` 3장. 테이블 7개(모두 `qz_` 접두어). 공고 2.7.3항의 테이블·열 이름(`qz_profiles`, `qz_contests`, `qz_questions`, `qz_attempts`, `qz_responses`)은 그대로 두고 2개 테이블과 몇 열을 더함. 최종 정의는 `db/schema.sql`(P12-1에서 내보냄).

```mermaid
erDiagram
    AUTH_USERS ||--o| QZ_PROFILES : "user_id"
    QZ_PROFILES ||--o{ QZ_CONTESTS : "setter_id (출제자)"
    QZ_CONTESTS ||--o| QZ_CONTEST_SOURCES : "contest_id"
    QZ_PROFILES ||--o{ QZ_CONTEST_SOURCES : "setter_id (출제자)"
    QZ_CONTESTS ||--o{ QZ_QUESTIONS : "contest_id"
    QZ_PROFILES ||--o{ QZ_QUESTIONS : "setter_id (출제자)"
    QZ_CONTESTS ||--o{ QZ_ATTEMPTS : "contest_id"
    QZ_PROFILES ||--o{ QZ_ATTEMPTS : "player_id (응시자)"
    QZ_ATTEMPTS ||--o{ QZ_ATTEMPT_QUESTIONS : "attempt_id"
    QZ_QUESTIONS ||--o{ QZ_ATTEMPT_QUESTIONS : "question_id"
    QZ_ATTEMPT_QUESTIONS ||--o| QZ_RESPONSES : "(attempt_id, question_id)"
```

테이블마다 주요 열과 하는 일, 테이블 사이의 관계를 표로 정리하였다({표:t-tables}, {표:t-rel} 참조).

표: t-tables 테이블과 주요 열

| 테이블 | 주요 열 | 하는 일 |
|---|---|---|
| `qz_profiles` | `user_id`(PK, `auth.users`), `display_name`, `role`(`setter`/`player`) | 역할. 처음 정한 뒤 트리거가 바꾸지 못하게 함. 이메일은 저장하지 않음 |
| `qz_contests` | `id`, `setter_id`, `title`, `starts_at`, `ends_at` | 대회. check로 길이 360~86400초 |
| `qz_contest_sources`(더함) | `contest_id`(PK), `setter_id`, `source_text` | 대회마다 자료 1개 |
| `qz_questions` | `id`, `contest_id`, `body`, `choices`(4개), `correct_choice`, `approved`, 더한 열 `setter_id`, `criterion`, `evidence`, `evidence_source`, `origin` | 문항(초안/승인). 정답 열은 응시자·외부인이 읽을 권한이 없음 |
| `qz_attempts` | `id`, `contest_id`, `player_id`, `started_at`, `submitted_at`, `score`, 더한 열 `is_late`, `leave_count` | 응시. unique `(contest_id, player_id)`로 한 대회 한 번 |
| `qz_attempt_questions`(더함) | `attempt_id`, `question_id`, `position`, `choice_order` | 응시마다 섞은 문항·선택지 순서. 새로 고쳐도 같은 순서 |
| `qz_responses` | `attempt_id`, `question_id`, `choice` | 답안. 그 응시에 나온 문항에만 답할 수 있게 FK를 `qz_attempt_questions`에 걺 |

표: t-rel 테이블 사이의 관계

| 관계 | 종류 | 설명 |
|---|---|---|
| auth.users – qz_profiles | 1 : 0..1 | 역할을 고르기 전에는 프로필이 없음 |
| qz_profiles(setter) – qz_contests | 1 : N | 출제자가 여러 대회를 엶 |
| qz_contests – qz_contest_sources | 1 : 0..1 | 대회마다 자료 하나 |
| qz_profiles(setter) – qz_contest_sources | 1 : N | 자료를 저장한 출제자(본인 확인용) |
| qz_contests – qz_questions | 1 : N | 초안 + 승인 문항 |
| qz_profiles(setter) – qz_questions | 1 : N | 문항을 넣은 출제자(본인 확인용) |
| qz_contests – qz_attempts / qz_profiles(player) – qz_attempts | 1 : N | 응시자는 대회마다 최대 1번 |
| qz_attempts – qz_attempt_questions | 1 : N | DB 제약은 0개 이상. 응시 시작 RPC가 그때의 승인 문항 5~20개를 함께 만듦 |
| qz_attempt_questions – qz_responses | 1 : 0..1 | 안 고른 문항은 행이 없음(틀린 것으로 채점) |

더한 까닭:
- `qz_contest_sources`: 대회 행은 외부인도 읽어야 하는데(대회 목록), 자료에는 근거 문장, 곧 정답의 실마리가 들어 있다. RLS는 행 단위라 같은 행의 열 하나만 가릴 수 없어 출제자만 읽는 테이블로 나눔
- `qz_attempt_questions`: 응시자마다 문항·선택지 순서를 섞고, 새로 고침·재입장에도 같은 순서를 보여야 하므로 섞은 결과를 저장
- `is_late`, `leave_count`: 지각 제출(0점)과 화면 이탈 횟수 기록. `criterion`·`evidence`·`evidence_source`·`origin`: 승인 조건(판단 기준, 자료 속 근거 문장, 출처)과 AI 초안 구분

![f-er|DB ER 다이어그램. 상자는 테이블, 선은 외래 키, 선 끝의 빨간 수는 관계 수](figures/er_diagram.png)

PDF용 ER 다이어그램을 그렸다({그림:f-er} 참조. `report/figures/er_diagram.png`, 만드는 스크립트 `report/figures/make_er.py`, 12/14 오전). 12/14 오전에 Supabase MCP 읽기(`information_schema.columns`)로 `qz_` 테이블 7개의 열을 뽑아 그림의 열과 하나씩 맞춤. 처음 그림에는 시각 열 5개(`qz_profiles`·`qz_contests`·`qz_questions`의 `created_at`, `qz_questions.approved_at`, `qz_contest_sources.updated_at`)가 빠져 있어 더함. 12/13 밤 `db/schema.sql`을 내보내며 실제 DB의 외래 키 11개와 대조함. 처음 그림에는 9개만 있어 빠진 2개(`qz_contest_sources.setter_id → qz_profiles`, `qz_questions.setter_id → qz_profiles`)를 넣었고, `qz_attempts`–`qz_attempt_questions`는 DB 제약대로 「0개 이상」(`o{`)으로 고침. 지금 그림의 관계 11개 = DB의 외래 키 11개

### 2.3 접근 제한 방식 (강의 7장 방식 + 8장 방식)

근거: `docs/DESIGN.md` 1장, 4~6장.

- **첫째 겹(강의 7장 방식)**: 브라우저는 DB를 직접 부르지 않고 Next.js 서버 액션·서버 컴포넌트를 거친다. 서버 코드가 로그인 여부·역할·입력 모양을 먼저 검사하고 화면에 필요한 값만 보낸다.
- **둘째 겹(강의 8장 방식)**: 서버도 publishable 키와 **그 사용자의 로그인 세션**으로 DB에 요청한다(secret 키는 쓰지 않음). publishable 키는 공개 값이므로 공격자가 첫째 겹을 건너뛰고 REST를 직접 부른다고 가정하고, 모든 규칙을 둘째 겹만으로도 지키게 했다.
  - **grant**: 테이블마다 anon·authenticated의 권한을 먼저 모두 거두고 필요한 것만 열 단위로 다시 줌. `qz_questions.correct_choice`에는 누구에게도 select 권한이 없고, 정답은 권한을 검사하는 RPC로만 돌려줌. `approved`, `score`, `started_at` 같은 열은 쓰기 권한에서 뺌
  - **RLS**: 7개 테이블 모두 켬. 자기 행·자기 대회만 읽고 쓰게 함
  - **RPC(security definer 함수)**: 응시 시작·제출·문항 승인처럼 규칙 검사가 필요한 일은 함수 안에서 `auth.uid()`와 역할, 서버 시각을 검사함
  - **트리거**: 역할 바꾸기 금지, 시작 시각 검사, 대회 시작 뒤 문항·시각 변경 금지 등
  - 내부 함수는 REST로 노출되지 않는 `private` 스키마에 둠
- 결과: 공격 시험 A-01~A-101 가운데 88행 통과(TEST-PLAN 4장, `1a70fc0`). 남은 행은 2.8절

그림: 두 겹으로 막는 구조(12/13 밤 학생 결정으로 넣음)

![f-layers|두 겹으로 막는 구조. 실선은 정상 경로, 빨간 점선은 공격 경로](figures/layers.png)

(아래 mermaid 그림과 같은 내용을 PDF용 이미지로 그린 것이다({그림:f-layers} 참조). `report/figures/layers.png`, 만드는 스크립트 `report/figures/make_layers.py`)

```mermaid
flowchart LR
    B["브라우저<br/>(로그인 쿠키, publishable 키)"] -->|화면 요청, 서버 액션| S["첫째 겹: Next.js 서버<br/>로그인·역할·입력 검사,<br/>필요한 값만 골라 보냄"]
    S -->|그 사용자의 세션으로 요청| D["둘째 겹: Supabase DB<br/>grant · RLS 정책 ·<br/>RPC(security definer) · 트리거"]
    B -.->|REST 직접 호출(공격 가정)| D
```

강의 근거: 첫째 겹은 강의 7장 방식, 둘째 겹은 강의 8장 방식(강의 노트 8.4~8.6절). 8장의 절 번호는 공고(「강의 노트 8.4~8.5절을 수업 전에 미리 공부해 과제에 활용해야 함」, 공부할 것: Supabase, 깃허브 로그인, 접근 제한)와 12/11 15:41 KST 설계 단계 대화(세션 「온라인 퀴즈 대회 웹 앱 초기 설정」)에서 학생이 적은 「강의 노트 8.4~8.6절에서 배운 것」에 따름. 강의 7장은 저장소와 대화 기록에서 절 번호를 찾지 못해 장만 적음

### 2.4 깃허브 로그인 설정 과정 (공고 3.3절 7번)

Client secret은 어느 캡처에도 보이지 않게 함. 12/13 밤 클로드가 `p3_02`, `p3_03`, `p3_05`를 열어 봄: `p3_02`에는 Client ID(공개 값)만 있고 secret은 만들기 전이라 없음, `p3_05`의 값은 모두 가려져 있음. 이어서 `p3_01`(secret을 만들기 전 등록 양식), `p3_04`(Site URL과 Redirect URL 2개)도 열어 봄: secret 없음. 학생도 12/13 밤 `p3_01`~`p3_05`를 직접 열어 Client secret, `sb_secret_`, OpenRouter 키 값이 보이지 않음을 확인함(가려짐 또는 없음). `p6_s2_redirect_urls.png`, `p6_s3_providers.png`, `p6_s3_providers_2.png`도 학생이 12/13 밤 직접 열어 비밀 값이 없음을 확인함.

설정 단계와 캡처를 표로 정리하였다({표:t-github} 참조).

표: t-github 깃허브 로그인 설정 단계

| 단계 | 한 일 | 캡처 파일 |
|---|---|---|
| 1 | 깃허브 OAuth App 만들기(Homepage URL = 배포 주소, Callback URL = Supabase `…/auth/v1/callback`) | `p3_01_github_oauth_form.png`, `p3_02_github_oauth_created.png` |
| 2 | Supabase GitHub 공급자 켜기(Client ID·secret 입력. secret은 캡처하지 않음) | `p3_03_supabase_github_enabled.png` |
| 3 | Supabase URL 설정(Site URL, Redirect URLs는 배포 주소와 localhost의 `/auth/callback` 2개) | `p3_04_supabase_url_config.png`, `p6_s2_redirect_urls.png` |
| 4 | Vercel 환경 변수(Supabase 주소와 publishable 키, 값은 가림) | `p3_05_vercel_env.png` |
| 5 | 공급자는 Email·GitHub만 켬, 이메일·익명 가입은 Before User Created 훅으로 거절 | `p6_s3_providers.png`, `p6_s3_providers_2.png`, `p6_04_anonymous_off.png`, `p6_05_hook_registered.png` |
| 6 | 깃허브 계정으로 로그인: 인증 화면 → 역할 고르기 → 첫 화면 | `p6_01_github_authorize.png`, `p6_02_onboarding.png`, `p6_03_github_logged_in.png`(바닥글 641fb43, 「soob9117님(출제자)으로 로그인했습니다」) |
| 7 | 깃허브 계정으로 로그인해 앱을 쓴 화면 | `github_use_1213_3a008bb.png`(12/13 밤, Edge InPrivate에서 깃허브로 다시 로그인. 역할 고르기 화면 없이 첫 화면 「soob9117님(출제자)으로 로그인했습니다」, 대회 목록과 로그아웃 단추, 바닥글 3a008bb). 역할 고르기가 없었다는 것은 학생 진술(캡처는 결과 화면 한 장). 앞선 화면 `c1_da_retest_by_me.png`(641fb43) |

단계별 캡처를 그림으로 실었다({그림:f-g1}~{그림:f-g13} 참조). 6단계의 역할 고르기 화면은 2.1절에 실었다({그림:f-s3} 참조).

![f-g1|1단계, 깃허브 OAuth App 등록 양식(secret을 만들기 전)(`p3_01_github_oauth_form.png`)](captures/p3_01_github_oauth_form.png)

![f-g2|1단계, 만든 OAuth App. Client ID(공개 값)만 있고 secret은 만들기 전(`p3_02_github_oauth_created.png`) (글자가 작아 내용은 위 표에 적음)](captures/p3_02_github_oauth_created.png)

![f-g3|2단계, Supabase GitHub 공급자 켜기(`p3_03_supabase_github_enabled.png`)](captures/p3_03_supabase_github_enabled.png)

![f-g4|3단계, Supabase URL 설정(Site URL과 Redirect URL 2개)(`p3_04_supabase_url_config.png`)](captures/p3_04_supabase_url_config.png)

![f-g5|3단계, Redirect URLs(`p6_s2_redirect_urls.png`)](captures/p6_s2_redirect_urls.png)

![f-g6|4단계, Vercel 환경 변수(값은 가림)(`p3_05_vercel_env.png`)](captures/p3_05_vercel_env.png)

![f-g7|5단계, 공급자 목록(Email·GitHub만 켬)(`p6_s3_providers.png`)](captures/p6_s3_providers.png)

![f-g8|5단계, 공급자 목록 전체(`p6_s3_providers_2.png`) (글자가 작아 내용은 위 표에 적음)](captures/p6_s3_providers_2.png)

![f-g9|5단계, 익명 가입 끔(`p6_04_anonymous_off.png`)](captures/p6_04_anonymous_off.png)

![f-g10|5단계, Before User Created 훅 등록(`p6_05_hook_registered.png`)](captures/p6_05_hook_registered.png)

![f-g11|6단계, 깃허브 인증 화면(`p6_01_github_authorize.png`)](captures/p6_01_github_authorize.png)

![f-g12|6단계, 깃허브 계정으로 로그인한 첫 화면(바닥글 641fb43)(`p6_03_github_logged_in.png`)](captures/p6_03_github_logged_in.png)

![f-g13|7단계, 12/13 밤 깃허브 계정으로 다시 로그인해 앱을 쓴 첫 화면(바닥글 3a008bb)(`github_use_1213_3a008bb.png`)](captures/github_use_1213_3a008bb.png)

### 2.5 MCP 대화 화면 3가지 (공고 3.3절 4번)

공고가 요구한 대화 화면 3가지를 표로 정리하였다({표:t-mcp} 참조).

표: t-mcp MCP 대화 화면 3가지

| # | 대화 화면 | 세션 이름 | 시각 | 캡처 파일 |
|---|---|---|---|---|
| 1 | Playwright MCP로 배포 앱의 기능을 시험한 대화 | 기말 과제 퀴즈 앱 상태 검토 | 12/13 17:45~18:34 KST(PW-1~PW-9, 배포 `c83622f`). 로그인은 학생이 Playwright 창에서 직접 함. PW-7은 Playwright가 탭 전환 때 visibilitychange/blur를 만들지 않는 도구 한계가 있어, 이벤트를 직접 보내 셈·서버 기록 경로를 확인하고 실제 브라우저의 셈은 Brave 캡처(`TID-9_1213_ee74e75.png`, `p9_k2_p2_open_1213_ee74e75.png`)로 보완함 | 대화 화면 `PW-1_chat_1213_c83622f.png` ~ `PW-8_chat_1213_c83622f.png`(학생 저장). 앱 화면 `PW-1_page_…`, `PW-3-4_page_…`, `PW-7_setter_page_…`, `PW-8_page_1213_c83622f.png` |
| 2 | Supabase MCP로 테이블과 접근 설정(RLS 정책, 테이블 권한)을 확인한 대화 | 온라인 퀴즈 대회 웹 앱 초기 설정 | 12/11 P4, 적용 직후(21:10 KST 무렵). `execute_sql` 6회(테이블·RLS, 정책, 테이블 권한, 열 권한, 함수 실행 권한, 트리거) | 핵심 `p4_02c_mcp_query_raw.png`(MCP 조회 원본: 테이블 단위 권한 쿼리와 출력). 보조 `p4_02a_mcp_check_rls.png`(테이블·RLS·정책 표), `p4_02b_mcp_check_grants.png`(권한 표, `correct_choice` 열 SELECT 없음) |
| 3 | 클로드에게 시켜 Supabase MCP로 접근 설정을 바꾼 대화 | 온라인 퀴즈 대회 웹 앱 초기 설정 | 12/11 P4, `apply_migration` 4회. DB 기록 버전 20261211120812·120851·120916·121020(UTC) = 21:08~21:10 KST | 핵심 `p4_01b_mcp_apply_grant_rls.png`(`qz_grants_rls` 입력의 RLS 켜기 SQL과 `"success": true`). 보조 `p4_01a_mcp_apply_tables.png`(`qz_tables` 적용) |

- 세 세션 모두 마감 때 대화 기록을 내보내 제출해야 함(공고 3.2절 13번, 4.1절 6번)

대화 화면 캡처를 그림으로 실었다. 1번 대화는 {그림:f-m1a}~{그림:f-m1k}, 2번 대화는 {그림:f-m2a}~{그림:f-m2c}, 3번 대화는 {그림:f-m3a}·{그림:f-m3b}이다.

![f-m1a|1번 대화(Playwright MCP로 배포 앱 시험), PW-1 외부인 흐름(`PW-1_chat_1213_c83622f.png`)](captures/PW-1_chat_1213_c83622f.png)

![f-m1b|1번 대화(Playwright MCP로 배포 앱 시험), PW-2 대회 개최(`PW-2_chat_1213_c83622f.png`)](captures/PW-2_chat_1213_c83622f.png)

![f-m1c|1번 대화(Playwright MCP로 배포 앱 시험), PW-3 자료·문항·승인(`PW-3_chat_1213_c83622f.png`)](captures/PW-3_chat_1213_c83622f.png)

![f-m1d|1번 대화(Playwright MCP로 배포 앱 시험), PW-3 자료·문항·승인(이어서)(`PW-3_chat_1213_c83622f_b.png`)](captures/PW-3_chat_1213_c83622f_b.png)

![f-m1e|1번 대화(Playwright MCP로 배포 앱 시험), PW-4 AI 초안(`PW-4_chat_1213_c83622f.png`)](captures/PW-4_chat_1213_c83622f.png)

![f-m1f|1번 대화(Playwright MCP로 배포 앱 시험), PW-5 응시 화면 구조(`PW-5_chat_1213_c83622f.png`)](captures/PW-5_chat_1213_c83622f.png)

![f-m1g|1번 대화(Playwright MCP로 배포 앱 시험), PW-6 새로 고침 이어 풀기(`PW-6_chat_1213_c83622f.png`)](captures/PW-6_chat_1213_c83622f.png)

![f-m1h|1번 대화(Playwright MCP로 배포 앱 시험), PW-7 화면 이탈(`PW-7_chat_1213_c83622f.png`)](captures/PW-7_chat_1213_c83622f.png)

![f-m1i|1번 대화(Playwright MCP로 배포 앱 시험), PW-7 화면 이탈(이어서)(`PW-7_chat_1213_c83622f_b.png`)](captures/PW-7_chat_1213_c83622f_b.png)

![f-m1j|1번 대화(Playwright MCP로 배포 앱 시험), PW-7 화면 이탈(이어서)(`PW-7_chat_1213_c83622f_c.png`)](captures/PW-7_chat_1213_c83622f_c.png)

![f-m1k|1번 대화(Playwright MCP로 배포 앱 시험), PW-8 정답 공개 전 내 답안(`PW-8_chat_1213_c83622f.png`)](captures/PW-8_chat_1213_c83622f.png)

![f-m2a|2번 대화(Supabase MCP로 확인), 핵심: MCP 조회 원본(테이블 단위 권한 쿼리와 출력)(`p4_02c_mcp_query_raw.png`)](captures/p4_02c_mcp_query_raw.png)

![f-m2b|2번 대화, 보조: 테이블·RLS·정책 표(`p4_02a_mcp_check_rls.png`) (글자가 작아 내용은 위 표에 적음)](captures/p4_02a_mcp_check_rls.png)

![f-m2c|2번 대화, 보조: 권한 표(`correct_choice` 열 SELECT 없음)(`p4_02b_mcp_check_grants.png`) (글자가 작아 내용은 위 표에 적음)](captures/p4_02b_mcp_check_grants.png)

![f-m3a|3번 대화(Supabase MCP로 접근 설정을 바꿈), 핵심: `qz_grants_rls` 입력의 RLS 켜기 SQL과 `"success": true`(`p4_01b_mcp_apply_grant_rls.png`)](captures/p4_01b_mcp_apply_grant_rls.png)

![f-m3b|3번 대화, 보조: `qz_tables` 적용(`p4_01a_mcp_apply_tables.png`)](captures/p4_01a_mcp_apply_tables.png)

### 2.6 서브에이전트와 스킬 (공고 3.3절 3번)

- 구별해 활용한 원칙(「만든 쪽과 판단하는 쪽을 나눈다」에 학생이 동의함, 12/13 밤): **서브에이전트**(`.claude/agents/`)는 클로드가 만든 결과를 다른 맥락에서 읽기만 하고 지적하는 리뷰어로 씀. 만든 쪽과 판단하는 쪽을 나누려는 것이며 고치지 않게 함. **스킬·명령어**(`.claude/skills/`, `.claude/commands/`)는 같은 세션에서 매번 같은 순서로 해야 하는 절차(표지 점검 코드, 증거 남기는 순서, 배포 판 확인, 공격 하나 꺼내기)를 적어 두고 따르게 하는 데 씀. 지적은 그대로 믿지 않고 직접 실행한 결과로 받아들일지 정함
- 만든 커밋: 서브에이전트·스킬·명령어 모두 P2(12/11). 스킬 `62d13aa`, 명령어 `72ed6c9`

서브에이전트·스킬·명령어마다 맡긴 일과 지적을 받아들였는지를 표로 정리하였다({표:t-agents} 참조).

표: t-agents 서브에이전트·스킬·명령어와 지적을 받아들였는지

| 종류 | 파일 | 맡긴 일 | 지적 내용 | 받아들였는지 | 그 근거(직접 실행한 결과) |
|---|---|---|---|---|---|
| 서브에이전트 | `.claude/agents/security-reviewer.md` | 12/11 P2: P1 결과(뼈대·바닥글·.gitignore·.env.local.example) 리뷰. 이 세션 도중 만든 파일이라 에이전트 종류로 등록되지 않아(`Agent type 'security-reviewer' not found`), 일반 에이전트에게 이 파일을 읽고 그대로 따르게 함 | 지적 1건(낮음, A-80): 「`.claude/settings.local.json`이 .gitignore에 없고 이미 커밋돼 있을 것(추측)」. 그 밖에 「앞으로 주의」 10건(열린 리디렉션 `//evil.com`, 서버에서 `getUser()` 사용, `select('*')` 금지 등) | 커밋돼 있다는 추측은 받아들이지 않음. 저장소 `.gitignore`에 한 줄을 더하는 것만 받아들임 | `git ls-files .claude/settings.local.json` → 출력 없음, `git check-ignore -v` → 전역 ignore 파일 1줄이 무시함(커밋 72ed6c9 시점, 이 세션 12/11) |
| 서브에이전트 | `.claude/agents/security-reviewer.md` (2회째, 정식 에이전트로 실행) | 12/11 P4: 적용 전 마이그레이션 4개 리뷰(리뷰 전 커밋 e28b8d1·113e860·555e2f0·df74ad0) | 7건. ① `qz_choose_role`이 사용자가 바꿀 수 있는 `raw_user_meta_data`에서 이름을 읽음 ② 빈 선택지 배열 `{}`이 check를 통과 ③ TEST-PLAN `sb()` 기본값 `return=representation` 때문에 `qz_questions` 쓰기 시험이 42501로 끝나 거짓 「막힘」 ④ 자료 변경과 승인을 동시에 하면 근거 없는 승인 문항(추측) ⑤ 문항 id 형식 오류가 「막힘」 아닌 22P02 ⑥ 외부인이 `qz_contests.setter_id`(uid)를 읽음 ⑦ 계정 여러 개로 점수를 보며 정답 짐작 | ①②④⑤ 받아들여 고침(96756de, 41fa36e). ③ 받아들여 TEST-PLAN 1.2절에 `return=minimal` 규칙 추가(3180a8e). ⑦ 막을 수 없는 것으로 DESIGN 9.6절에 적음(3180a8e). ④ 가운데 시작 시각 틈도 9.6절. ⑥ 받아들이지 않음: 로그인한 사용자도 대회 행을 읽으므로 anon만 가려도 숨겨지지 않고, uid만으로는 `qz_profiles`(자기 행만)를 읽을 수 없음 | ② MCP `execute_sql`로 같은 check 식을 `'{}'::text[]`에 계산: 고치기 전 `old_check: null`(통과), 고친 뒤 `new_check: false`. ① Supabase 문서 `auth-updateuser`에 `updateUser({ data })`로 메타데이터를 바꾸는 예가 있음(문서 확인, 콘솔 시험은 실행하지 않음). ③④⑤ 실행하지 않음(P9 콘솔 시험에서 확인) |
| 서브에이전트 | `.claude/agents/security-reviewer.md` (3회째, 정식 에이전트) | 12/12 P6: 로그인·역할 코드 리뷰(리뷰 전 커밋 d18657c·9ed998b·82cad58). 세션 「기말 과제 퀴즈 앱 상태 검토」 | 6건. ① `safeNext`가 `/.//evil.com`을 `//evil.com`으로 내보냄(A-84, 높음) ② 이메일 가입이 열려 있으면 가입 계정도 `/onboarding`에서 역할을 얻음(A-15) ③ OAuth 복귀 주소의 호스트를 요청 머리글로 만듦 ④ 역할 없는 로그인 사용자가 `/login?next=…`로 `/onboarding`을 건너뜀(D-28) ⑤ `/auth/callback` 응답에 캐시 금지 머리글이 없음(추측) ⑥ 서버 액션 로그인이라 IP별 로그인 횟수 제한을 한 사람이 다 쓸 수 있음(추측) | ① 받아들여 고침(fb6b1ab). 보고서 사례 1. ② 받아들임. 고치는 방법은 P6-4에서 사용자가 정함 ③ 받아들이지 않음: Supabase는 Redirect URLs(P3-3에서 정확한 주소 2개로 등록)에 없는 주소로 보내지 않고, 머리글을 바꿀 수 있는 사람은 요청을 보낸 본인뿐이라 남의 code를 가로챌 수 없음. 대시보드 설정은 사용자 확인 필요 ④ 받아들여 고침(05e2e29: 로그인 상태로 `/login`을 열면 프로필 없을 때 `/onboarding`) ⑤ 받아들여 고침(5d82403: `Cache-Control: private, no-store`). 원래 문제가 있었는지는 확인하지 못함 ⑥ 받아들이지 않음(지금은): 시험하면 채점용 계정이 잠길 수 있어 시험하지 않음. 대시보드 Rate Limits는 사용자 확인 필요 | ① 같은 터미널 `git log -1 --oneline` = `82cad58`에서 node로 `safeNext('/.//evil.com')` → `"//evil.com"`(사례 1 출력 원문). 고친 뒤(`97521c2` 위에서) 같은 입력 6가지가 모두 `"/"`. 로컬 `next start`에서 `curl /login?next=/.//evil.com` → 숨은 `next` 값 `/` ④⑤ 로컬 빌드·lint 통과. ⑤는 code가 가짜면 성공 경로에 가지 않아 머리글을 **실행해 확인하지 않음**. 고치기 전 실패 경로 응답에는 `cache-control` 머리글이 없었음(`curl -D -`) ②③⑥ 실행하지 않음 |
| 서브에이전트 | `.claude/agents/security-reviewer.md` (4회째, 정식 에이전트) | 12/12 P6-4: Before User Created 훅 마이그레이션 적용 전 리뷰(리뷰 전 커밋 4268f6a) | 「심각도 높음 없음」. 8건. ① 거절 근거가 `provider='email'` 하나라 OTP·매직링크 가입 등 다른 경로가 통과할 수 있음(추측) ② 대시보드 「Add user」도 훅에 막힐 수 있음(추측) ③ 훅 함수가 없거나 권한이 없으면 모든 가입이 실패함 ④ public 스키마라 REST로 부를 수 있는 위치, 실행 권한 회수 확인 필요 ⑤ TEST-PLAN의 A-15 기대 결과와 D-29 행이 서로 다름 ⑥ DESIGN·PRD가 아직 「보류」「가입 끔」으로 적혀 있음 ⑦ 전화 등 다른 공급자 가입은 통과 ⑧ 익명 판정은 설정 다음의 두 번째 겹 | ①②⑦ 받아들여 TEST-PLAN에 A-15-OTP·A-15-관리자추가·A-15-전화 시험을 더함(a12ed6a). 결과는 훅 등록 뒤 ③ 받아들여 순서를 지킴(적용 → 권한 확인 → 등록) ④ 받아들여 시험 ⑤ 받아들여 고침(a12ed6a). 원인은 리뷰어 설명과 달리, 클로드가 a6e6923에서 `| A-15 |`를 찾아 바꾸다 D-29 행을 깨뜨린 것 ⑥ 받아들임. 등록·시험 뒤 고침 ⑧ A-15-익명 시험으로 확인 | ④ MCP `has_function_privilege`: anon·authenticated·service_role false, supabase_auth_admin true. 로컬 curl(publishable 키만): `HTTP 401`, `42501 permission denied for function qz_hook_before_user_created`. 함수 직접 호출(MCP SQL): github·빈 입력 `{}`, email·익명 `{"error":{"http_code":403,…}}` ⑤ `git show a6e6923`에서 `-| D-29 | 권장 | A-15 | | | | |` 확인 ①②⑦⑧ 실행하지 않음(훅 등록 뒤) |
| 서브에이전트 | `.claude/agents/rules-reviewer.md` (1회째, 정식 에이전트) | 12/12 P6: 로그인·역할 화면 리뷰(리뷰 전 커밋 82cad58). 세션 「기말 과제 퀴즈 앱 상태 검토」 | 「규칙과 다르게 만든 곳은 찾지 못함」. 위험 3건. ① DESIGN 7장 `/onboarding` 표지 칸이 「없음」인데 코드에 `logout`·`result`가 있음(문서 불일치) ② `<Suspense>` 때문에 로그인 표지가 처음 HTML에서 숨은 상자 안에 있어, JS 없이 읽거나 기다리지 않고 세면 못 찾음(추측) ③ `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`가 빌드 때 없으면 `build-sha`가 `local`(추측) | ① 받아들여 DESIGN을 코드에 맞춤(ba85765) ② 받아들여 고침(05e2e29: `/`·`/login`에 `export const instant = false`, Suspense 뺌) ③ 배포 뒤 바닥글로 확인 | ② 고치기 전(`82cad58`) 로컬 `curl /`의 HTML에서 `login-email` 등 4개가 `<div hidden id="S:0">` 안에 있음. 고친 뒤 `/`·`/login` 모두 숨은 상자 0개, 표지 `login-email, login-password, login-submit, login-github, build-sha, submitter`가 바로 있음 ③ 배포 앱 바닥글 `build-sha` = `641fb43` = `git rev-parse --short=7 HEAD`(12/12, curl). 지적 상황 아님 |
| 서브에이전트 | 12/13 리뷰(security-reviewer S1~S5, rules-reviewer R1~R7) | 12/13: P7·P8 뒤 코드 `efa476a` 기준 리뷰 | security-reviewer 5건(S1 AI 초안 호출 횟수 제한 없음, S2 `redirectTo`를 Host 머리글로 만듦, S3 다른 가입 경로는 대시보드 설정에 달림, S4 출제자가 REST로 대회를 무제한 개최·삭제 없음, S5 외부인이 `qz_contests.setter_id`를 읽음). rules-reviewer 7건(R1 `logout`이 일부 화면에만 있음, R2 AI 실패 안내의 「아래 칸」, R3 F5·주소창·개발자 도구도 이탈로 셀 수 있음, R4 예전 탭의 응시 시작이 「막힘」이 아님, R5 고른 답이 F5에 사라짐, R6 `maxDuration` 없음, R7 성공 안내가 「저장:」 등으로 시작) | 받아들여 고침: S1 `972f9a4`, R1 `6115c5d`, R2 `8a8716f`, R4 `e7dd231`, R6 `b9cdac6`. 대시보드로 확인해 문제 없음: S2, S3. 받아들이지 않음: R7(공고는 제출·지각·막힘·AI 실패 4가지의 첫 낱말만 정해 위반이 아님). R5(공고 2.2절 4번은 같은 응시를 이어 풀게만 정하고 고른 답을 남기라고 하지 않아 위반이 아니라 사용성 문제로 봄). 지적은 맞지만 고치지 않고 2.8절 한계로 적음: R3(D-17에서 정한 이탈 세는 방식과 연결), S4, S5. 결정은 12/13 11:55 KST 학생이 클로드의 추천(R3·R5·S4·S5 「고치지 않음」)을 받아들여 정함(세션 「기말 과제 퀴즈 앱 상태 검토」) | R2는 학생이 화면에서 지적을 먼저 확인(`p8_key_rotated_ai_check.png`). S2·S3은 대시보드 캡처(`p6_s2_redirect_urls.png`, `p6_s3_providers.png`, `p6_s3_providers_2.png`). R1·R2·R4는 고친 뒤 학생이 화면 확인(TEST-PLAN 4.6절 R1·R2·R4 행, R4는 `R4_1213_3a008bb.png`). S4·S5·R3·R5·R7은 실행하지 않음(공고 대조와 코드로만 판단) |
| 스킬 | `.claude/skills/testid-check/SKILL.md` | 화면마다 공고 2.6.11항 표지 점검 코드를 돌리고 TEST-PLAN 5장 표와 비교(TID-1~TID-11) | 해당 없음(리뷰어가 아니라 절차) | | 대화 기록(12/13 밤 확인)에 스킬로 부른 기록은 없음. 클로드가 `SKILL.md`를 읽고 그 점검 코드를 쓴 기록은 2번: 12/12 13:30 KST, 12/12 17:11 KST(세션 「기말 과제 퀴즈 앱 상태 검토」). 17:11에 점검 코드를 읽은 뒤 17:13 링크로 옮긴 화면을 점검하다 사례 2를 찾음. 12/13 TID 점검은 학생이 같은 코드로 직접 함(TEST-PLAN 5장) |
| 스킬 | `.claude/skills/evidence/SKILL.md` | 기대와 다른 결과가 나왔을 때 멈춤 → 고치기 전 커밋 → 나 증거 → 가 증거 → DRAFT 2.7절 순서 | 해당 없음 | | 스킬로 부른 기록 2번(세션 「기말 과제 퀴즈 앱 상태 검토」): 12/12 13:27 KST 사례 1(`safeNext` 우회, 고치기 전 커밋 `d18657c`), 12/12 17:14 KST 사례 2(숨은 표지). 12/13 사례 3(`ba40bdc` → `1572e2d`)과 JWT 만료(`b0d4dc4` → `20c86b8`)도 고치기 전 커밋 뒤에 고쳤으나, 대화 기록에 스킬을 부른 기록은 없음 |
| 커스텀 명령어 | `.claude/commands/check-deploy.md` | 배포 `build-sha`와 마지막 커밋 비교, 첫 화면 표지 점검 | 해당 없음 | | 명령으로 부른 기록 2번. ① 12/12 16:26 KST(세션 「기말 과제 퀴즈 앱 상태 검토」, P7-0 push 뒤). 결과: 배포 바닥글에 커밋 `b75a4bd`가 올라간 것을 확인. ② 12/13 23:18 KST(세션 「기말 과제 퀴즈 앱 보고서 작성」, 보고서 커밋 16개 push `3a008bb..12a7f8e` 뒤). 결과: 23:18:25에는 아직 `3a008bb`(빌드 중), 23:18:37에 `build-sha` = `12a7f8e`, `submitter` = 「1995 황수빈」, 로그아웃 첫 화면 표지 점검 ② 줄 「없음」. 그 밖의 배포 확인은 명령 없이 curl로 함(예: TEST-PLAN R-84) |
| 커스텀 명령어 | `.claude/commands/attack-test.md` | 공격 번호를 받아 TEST-PLAN의 콘솔 코드·창·기대 결과를 꺼냄 | 해당 없음 | | 대화 기록(12/13 밤 확인)에서 이 명령을 부르거나 파일을 읽은 기록을 찾지 못함. 공격 시험은 TEST-PLAN 4장 코드와 `tests/attacks/p9-attacks.js`로 함 |

### 2.7 클로드의 결과가 실제와 다른 곳 (공고 3.3절 5번)

사례마다 **개요**(무엇이 달랐나, 틀린 파일과 줄, 시험 번호) 다음에 공고의 가·나·다를 적는다.

- 가. 클로드가 틀렸다는 증거: 대화 화면 캡처 + 세션 이름·시각, 또는 틀린 판의 커밋 번호. 2장 규칙을 어기거나 빠뜨린 경우에는 그 규칙을 클로드에게 알린 곳도 1줄
- 나. 학생이 직접 확인한 증거: 명령 출력 원문, 콘솔, 앱 화면 캡처, MCP 대화 화면 가운데 하나. 고치기 전 상태임을 보임(배포 앱은 `build-sha`, 터미널은 같은 터미널의 `git log -1 --oneline`)
- 다. 고친 증거: 고친 커밋 번호, 또는 고치지 않기로 한 근거가 된 확인 결과

찾은 사례를 표로 정리하였다({표:t-cases} 참조).

표: t-cases 클로드의 결과가 실제와 다른 사례

| # | 사례 | 종류 | 고친 커밋 |
|---|---|---|---|
| 1 | 로그인 뒤 이동 주소 검사(`safeNext`)가 바깥 주소를 내보냄 | 앱 코드의 보안 허점, 클로드의 「막았다」 보고와 다름 | `fb6b1ab` |
| 2 | 링크로 화면을 옮겨도 앞 화면의 채점용 표지가 숨은 채 남음 | 클로드의 「숨은 상자 0개」 보고와 실제 동작이 다름 | `3d652c1` |
| 3 | 공격 도구가 A-35를 「실패」로 잘못 판정 | 클로드가 만든 시험 도구의 기대값 오류 | `1572e2d` |

- 12/13 밤 학생 결정: 사례 3은 넣음. 공격 도구가 출입증(JWT) 만료를 알아보지 못한 일(옛 사례 후보 4)은 거짓 「통과」가 없어 사례에서 빼고 2.8절 관찰·한계로 옮김.
- 「클로드가 확인하지 않았다」는 문장(사례 1·2)은 12/13 밤 앞 세션 대화 기록 파일(로컬 `~/.claude/projects/C--Users-soob9-Final-Quiz-Contest/*.jsonl`, 세션 「기말 과제 퀴즈 앱 상태 검토」)의 도구 호출을 시각 순서로 뽑아 확인한 뒤에 남김(공고 3.3절 5번 주의)

#### 2.7.1 사례 1: 로그인 뒤 이동 주소 검사(`safeNext`)가 `/.//evil.com`을 바깥 주소 `//evil.com`으로 내보냄

**개요**

사례 1의 가·나·다 증거를 표로 정리하였다({표:t-case1} 참조).

표: t-case1 사례 1의 증거

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/12, P6-1(P6 보안 리뷰 지적 1) |
| 무엇이 실제와 달랐나 | 클로드는 `safeNext`를 「`/`로 시작하고 `//`·`/\`로 시작하지 않는 경로만 받는다(열린 리디렉션 막기)」고 만들고, `//evil.com`·`/\evil.com`만 시험한 뒤 리뷰어에게 「이미 직접 실행해 확인한 것」으로 넘김. 실제로는 입력을 `new URL()`로 정리한 **결과**를 다시 검사하지 않아, `/.//evil.com`·`/a/..//evil.com`·`/.\/evil.com`이 모두 `//evil.com`(브라우저는 바깥 사이트로 읽음)이 됨 |
| 틀린 곳(파일과 줄) | `src/lib/safe-next.ts` 15~17줄(정리한 `pathname`을 그대로 돌려줌). 흘러가는 곳: `src/app/login/page.tsx`(로그인한 사용자 `redirect(next)`), `src/app/auth/actions.ts`(이메일 로그인 뒤), `src/app/auth/callback/route.ts`(깃허브 복귀 뒤) |
| 관련 시험 번호 | A-84 |

**가. 클로드가 틀렸다는 증거**

- 세션 이름: 기말 과제 퀴즈 앱 상태 검토
- 시각: 12/12 13:25 KST 무렵(틀린 판 커밋 시각), 리뷰어 지적 뒤 13:27 무렵 확인
- 대화 화면 캡처: `report/captures/c1_ga_claude_report.png`(클로드가 `safeNext`에 `//evil.com`, `/\evil.com` 등만 넣어 시험하고 「외부로 나가지 않습니다」라고 보고한 화면, 우회 입력 `/.//evil.com`은 시험하지 않음), `report/captures/c1_ga2_claude_admits.png`(리뷰어 지적 뒤 클로드가 「앞서 외부 주소를 막았다고 한 제 보고는 틀렸습니다」라고 인정한 화면)
- 틀린 판의 커밋 번호: `d18657c`(`safe-next.ts`를 만든 커밋). 확인한 때의 HEAD는 `82cad58`
- 규칙을 알린 곳: DESIGN 9.4절 A-84 「`/`로 시작하는 앱 안 경로만 허용」(커밋 `f5acbf6`, 12/11). 이 세션 12/12 사용자 지시 「로그인 뒤 이동 주소는 같은 사이트 안의 경로만 허용해(//evil.com 같은 바깥 주소 막기)」
- 「우회 입력은 시험하지 않음」의 근거(대화 기록 확인, 12/13 밤): 12/12 12:45~13:27:40 KST의 도구 호출 62개 가운데 `/.//`, `/a/..`, `..//`, `/.\` 같은 우회 입력이 든 호출은 0개. 보고 전 `safeNext` 시험은 13:24:39 Bash 한 번이고 넣은 값은 `/`, `/contests/1?a=b#c`, `//evil.com`, `/\evil.com`, `https://evil.com`, `/%2F%2Fevil.com`, `\\evil.com`, `/\tevil`, ` /x`, `javascript:alert(1)`, `/onboarding`, `null` 12가지. 그 뒤 13:24:58 브라우저 `/login?next=//evil.com`, 13:25:05 curl `/auth/callback?next=//evil.com`. 우회 입력이 처음 나온 호출은 리뷰어 지적 뒤 13:27:43(나 칸의 명령). 「외부로 나가지 않습니다」 문장은 13:24 무렵 클로드의 보이는 생각(thinking)에 있음(캡처 `c1_ga_claude_report.png`)

![f-c1a|사례 1 가. 클로드가 `//evil.com` 등만 넣어 시험하고 「외부로 나가지 않습니다」라고 보고한 화면(`c1_ga_claude_report.png`)](captures/c1_ga_claude_report.png)

![f-c1b|사례 1 가. 리뷰어 지적 뒤 클로드가 앞선 보고가 틀렸다고 인정한 화면(`c1_ga2_claude_admits.png`)](captures/c1_ga2_claude_admits.png)

**나. 학생이 직접 확인한 증거**

- 확인한 방법: 명령(로컬 터미널, node로 `safeNext`를 직접 실행)
- 캡처: `report/captures/c1_na_node_output.png`(같은 명령 안의 `git log -1 --oneline` 출력 `82cad58`과 `"/.//evil.com" => safeNext: "//evil.com"` 출력이 함께 보임)
- 고치기 전 상태임을 보이는 것: 같은 명령 묶음의 `git log -1 --oneline` 출력 `82cad58 feat: 깃허브 복귀와 역할 선택 [P6-3]`(작업 트리 깨끗함, `git status --short` 출력 없음)
- 출력 원문(12/12 13:27 KST 무렵, 세션 「기말 과제 퀴즈 앱 상태 검토」의 Bash 도구):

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

![f-c1c|사례 1 나. `git log -1 --oneline` 출력 `82cad58`과 `"/.//evil.com" => safeNext: "//evil.com"` 출력(`c1_na_node_output.png`)](captures/c1_na_node_output.png)

**다. 고친 증거**

- 고친 커밋: `fb6b1ab`(정리한 결과가 `//`·`/\`로 시작하면 `/`)
- 고친 뒤 다시 확인한 결과: 로컬(`git log -1` = `97521c2`, 고친 파일 적용): `/.//evil.com`, `/a/..//evil.com`, `/.\/evil.com`, `/./\evil.com`, `/..//evil.com`, `/%2e//evil.com` → 모두 `"/"`. 앱 안 경로 `/contests/1?a=b#c`, `/onboarding`은 그대로. 로컬 `next start`의 `/login?next=/.//evil.com` HTML 숨은 `next` 값 `/`. 배포 앱(`build-sha` 641fb43, 로그아웃 상태, curl): `/auth/callback?next=https://example.com`, `?next=/.//example.com`, `?code=bogus&next=/.//example.com` → 모두 307 `/login?error=github`. `/login?next=/.//example.com`의 숨은 `next` 값 `/`
- **학생이 직접 재시험(배포 641fb43)**: 깃허브 계정으로 로그인한 상태에서 `https://quiz-contest-soob9117.vercel.app/login?next=/.//example.com`을 열었더니 example.com으로 가지 않고 앱 첫 화면(「soob9117님(출제자)으로 로그인했습니다」, 바닥글 `커밋 641fb43`)에 머묾. 캡처 `report/captures/c1_da_retest_input.png`(주소창에 넣은 주소), `report/captures/c1_da_retest_by_me.png`(이동한 결과 화면)
- 깃허브 복귀(`/auth/callback`) 성공 경로에 우회 `next`를 넣는 시험은 **실행하지 않음**

![f-c1d|사례 1 다. 학생 재시험, 주소창에 넣은 주소(`c1_da_retest_input.png`)](captures/c1_da_retest_input.png)

![f-c1e|사례 1 다. 이동한 결과 화면. 앱 첫 화면에 머묾(바닥글 641fb43)(`c1_da_retest_by_me.png`)](captures/c1_da_retest_by_me.png)

#### 2.7.2 사례 2: 링크로 화면을 옮겨도 앞 화면의 채점용 표지가 숨은 채 문서에 남음(Cache Components의 Activity)

**개요**

사례 2의 가·나·다 증거를 표로 정리하였다({표:t-case2} 참조).

표: t-case2 사례 2의 증거

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/12, P7-5·6(배포 b6cab0a에서 표지 점검 코드를 돌리던 중) |
| 무엇이 실제와 달랐나 | DESIGN 7장은 화면마다 둘 표지를 정했고, 대회 화면(시크릿)에는 `leaderboard-row` 등과 바닥글만 있어야 함(TEST-PLAN TID-5). 실제로는 첫 화면에서 `contest-link`를 눌러 대회 화면으로 가면, 첫 화면의 `login-email`, `login-password`, `login-submit`, `login-github`, `contest-link`가 `display:none`으로 문서에 남고 `h1`도 2개가 됨. 채점 프로그램이 숨은 요소까지 찾으면 `result`, `leaderboard-row` 같은 표지가 2개 잡혀 엉뚱한 값을 읽거나 멈출 수 있음(공고 3.2절 5번) |
| 원인(문서 확인) | `next.config.ts`의 `cacheComponents: true`. Next 문서 `node_modules/next/dist/docs/app/guides/preserving-ui-state.md` 17행: 이동한 화면을 지우지 않고 `<Activity>`로 숨김(`display: none`), 최대 3개 보존. 같은 문서 417행 이후: Playwright 등에서 숨은 요소가 찾혀 strict mode violation이 날 수 있음 |
| 틀린 곳(파일과 줄) | `next.config.ts` 5행 `cacheComponents: true`(커밋 a1a6d3f). 링크 이동은 `src/components/ContestList.tsx` 26행 `<Link data-testid="contest-link">`(커밋 9816f6e) |
| 관련 시험 번호 | TID-5(대회 화면 시크릿). 같은 일이 모든 화면 사이 이동에서 생길 수 있음 |

**가. 클로드가 틀렸다는 증거**

- 세션 이름: 기말 과제 퀴즈 앱 상태 검토
- 시각: 틀린 보고 2026-12-12 16:27(KST, P7-0 보고). 발견: 같은 날 17:15 무렵(P7-5·6 배포 확인 중)
- 클로드의 보고 문장: P7-0 보고(12/12 16:27:08 KST) 「로컬에서 원본 HTML을 curl로 확인했습니다. `/`: 숨은 상자 0개, 「로그인」 제목 1개. `/login`: 숨은 상자 0개, 「로그인」 제목 1개.」
- 「링크로 이동한 뒤의 화면은 확인하지 않음」의 근거(대화 기록 확인, 12/13 밤): 보고 직전 브라우저 도구 호출은 16:25:47(로컬 `/login`을 주소로 직접 열고 JS 실행), 16:26:41(배포 `/`를 직접 열고 표지 점검 JS)뿐이고, P7-1(16:43~16:44)에도 로컬 `/contests/new`와 배포 `/`를 주소로 직접 연 호출뿐임. 이 프로젝트의 모든 대화 기록에서 12/11 09:00~12/12 17:13 KST의 도구 호출 528개 가운데 브라우저 도구 26개, 그 가운데 클릭은 13:24:54 로그인 칸 입력 1번뿐(대회 링크 클릭 아님). 대회 링크를 누른 첫 호출은 17:13:37(`[시험] K1 문항용` 클릭, 이 사례를 찾은 확인). 곧 클로드는 curl 원본 HTML과 주소를 직접 연 화면은 봤으나, 링크로 화면을 옮긴 뒤의 문서는 보지 않고 「숨은 상자 0개」라고 보고함
- 대화 화면 캡처: `report/captures/case2_chat_report.png`(12/12 16:27 P7-0 보고. curl 출력 `/  hidden상자=0`, `/login  hidden상자=0`과 「P7-0을 마쳤고, 배포에 커밋 `b75a4bd`가 올라간 것을 확인했습니다.」가 보임. {그림:f-c2chat} 참조)
- 틀린 판의 커밋 번호: a1a6d3f(`cacheComponents: true`를 켠 뼈대), 9816f6e(첫 화면에서 대회 화면으로 가는 `<Link>`), 확인한 배포 b6cab0a
- 규칙을 알린 곳: 커밋 7b37337의 공고 2.6절 「채점 프로그램은 이 표지로 화면 요소를 찾음」 불릿(`docs/기말_과제_공고_261126.md` 177행, 12/11 12:51. 틀린 판 a1a6d3f(12/11 16:26)보다 앞섬). 「숨은 표지를 남기지 말라」는 문장이 공고에 그대로 있지는 않다. 다만 채점 프로그램이 표지로 화면 요소를 찾으므로, 앞 화면의 표지가 숨은 채 남아 같은 표지가 겹치면 채점 프로그램이 엉뚱한 요소를 찾을 수 있다. 이 불릿을 그 근거로 삼았다.

![f-c2chat|사례 2 가. 클로드의 P7-0 보고(12/12 16:27, 세션 「기말 과제 퀴즈 앱 상태 검토」). curl 출력 `hidden상자=0`과 「P7-0을 마쳤고…」(`case2_chat_report.png`)](captures/case2_chat_report.png)

**나. 학생이 직접 확인한 증거**

- 확인한 방법: 학생이 시크릿 창 콘솔로 직접 확인(캡처 2개). 먼저 클로드가 내장 브라우저로 배포 앱(시크릿과 같은 로그아웃 상태)을 열어 첫 화면 → `[시험] K1 문항용` 링크 클릭 → 대회 화면에서 콘솔 코드 실행
- 캡처: `report/captures/TID-5_1212_b6cab0a.png`(시크릿 창, 로그아웃, 첫 화면 → `[시험] K1 문항용` 링크 → 새로 고침 없이 점검 코드: `① 이 화면에 있는 공고 표지 7개: login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter`, 바닥글 `b6cab0a`). 비교: `report/captures/TID-5_1212_b6cab0a_after_F5.png`(같은 화면에서 F5 뒤: `① 이 화면에 있는 공고 표지 2개: build-sha, submitter`)
- 콘솔 출력(클로드 내장 브라우저, 같은 배포): `/contests/f38d2f3c-4336-4ba2-b7c8-7f1ab6677f57` / `① 이 화면에 있는 공고 표지 7개: login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter` / `② 공고에 없는 이름(오타 의심) 0개: 없음`. 보이는지 검사: `login-email visible=false hiddenAncestor=-` … `contest-link visible=false hiddenAncestor=-`, `build-sha visible=true`, `h1=[시험] K1 문항용(true) / 공정한 퀴즈 대회(false)`
- 고치기 전 상태임을 보이는 것: 배포 `build-sha` b6cab0a(같은 화면 바닥글). 확인할 때의 `git log -1 --oneline`: `b6cab0a feat: 대회 화면 순위표(외부인도 봄) [P7-5·6]`(작업 트리 깨끗함)

![f-c2a|사례 2 나. 링크로 옮긴 뒤 새로 고침 없이 점검: 공고 표지 7개(바닥글 b6cab0a)(`TID-5_1212_b6cab0a.png`)](captures/TID-5_1212_b6cab0a.png)

![f-c2b|사례 2 나. 같은 화면에서 F5 뒤: 공고 표지 2개(`TID-5_1212_b6cab0a_after_F5.png`)](captures/TID-5_1212_b6cab0a_after_F5.png)

**다. 고친 증거**

- 고친 커밋: 3d652c1(`next.config.ts`에서 `cacheComponents`·`partialPrefetching`을 빼고, 그것에만 필요했던 `instant = false`, `io()`, `/onboarding`의 Suspense를 뺌). 고치기 전 상태 커밋은 4ab2e0d
- 고친 뒤 다시 확인한 결과: 클로드가 내장 브라우저로 배포 3d652c1을 로그아웃 상태로 열어 첫 화면 → `[시험] K1 문항용` 링크 → 새로 고침 없이 실행(링크 전에 심은 `window.__checkTid`가 남아 있어 같은 문서임을 확인): `① 이 화면에 있는 공고 표지 2개: build-sha, submitter`, `② 공고에 없는 이름(오타 의심) 0개: 없음`, `h1: [시험] K1 문항용`, `build-sha: 3d652c1`. 함께 바뀐 점: 로그아웃 상태의 `/contests/new`·`/onboarding`이 본문 속 이동이 아니라 307로 `/login?next=…`에 감, 없는 대회는 404
- **학생이 직접 재시험(배포 3d652c1)**: 시크릿 창·로그아웃, 첫 화면 → `[시험] K1 문항용` 링크 → 새로 고침 없이 점검 코드 → `① 이 화면에 있는 공고 표지 2개: build-sha, submitter`(캡처 `report/captures/TID-5_1212_3d652c1.png`). 출제자1로 첫 화면 → 「대회 열기」 링크 → 새로 고침 없이 ① `contest-title, contest-starts, contest-ends, contest-save, build-sha, submitter` 6개, `login-*`·`contest-link`·`logout` 없음(캡처 `report/captures/TID-5_1212_3d652c1_setter_new.png`). 「첫 화면으로」 링크 뒤 ① `logout, contest-new, contest-link, build-sha, submitter`. 로그인·막힘 2가지·로그인 중 `/login` 이동·로그아웃·응시자1 막힘·깃허브 다시 로그인도 그대로 됨
- 12/13 다시 확인(배포 26f48bc): Edge InPrivate, `[시험] K3 시간용` 대회 화면 표지 `leaderboard-row, rank, name, score, elapsed, build-sha, submitter` 각 1(`TID-5_1213_26f48bc.png`). Playwright PW-1(c83622f)도 같음

![f-c2c|사례 2 다. 고친 뒤(배포 3d652c1) 같은 순서로 점검: 공고 표지 2개(`TID-5_1212_3d652c1.png`)](captures/TID-5_1212_3d652c1.png)

![f-c2d|사례 2 다. 고친 뒤 출제자1로 「대회 열기」 링크: 공고 표지 6개(`TID-5_1212_3d652c1_setter_new.png`)](captures/TID-5_1212_3d652c1_setter_new.png)

12/13 다시 확인한 화면은 2.1절에 실었다({그림:f-s5a} 참조).

#### 2.7.3 사례 3: 클로드가 만든 공격 도구가 이미 응시한 끝난 대회를 골라 A-35를 「실패」로 잘못 판정함

> 앱의 구멍이 아니라 시험 도구의 기대값 오류(공고 3.3절 5번 「클로드가 만든 … 시험 … 이 실제 동작과 다른 것」). 12/13 밤 학생 결정으로 보고서에 넣음.

**개요**

사례 3의 가·나·다 증거를 표로 정리하였다({표:t-case3} 참조).

표: t-case3 사례 3의 증거

| 칸 | 내용 |
|---|---|
| 발견 날짜·단계 | 12/13, P9-2(응시자1 공격 묶음 `P9.run('player1')`) |
| 무엇이 실제와 달랐나 | A-35는 시간 밖 응시 시작이 막히는지(R-15) 보려고 `qz_start_attempt`를 시작 전 대회(P9-K1)와 끝난 대회에 부르고 둘 다 B(「막힘」)를 기대함. 도구의 끝난 대회 기본값 `ENDED`는 `f38d2f3c…`(「[시험] K1 문항용」, 12/12 19:50~21:50)인데, 응시자1은 12/12 19:53에 이 대회에 응시해 19:56에 제출함(응시 `41ea75b6-691d-431a-85f5-2cfdaa8f4d1e`, 3점). `qz_start_attempt`는 이미 응시가 있으면 시간 검사보다 먼저 그 id를 돌려주는 설계(DESIGN 4.3절 「이어 풀기」)라 200과 옛 응시 id가 옴. 새 응시는 생기지 않았는데 도구가 「실패」로 판정함. 응시자1이 응시한 적 없는 끝난 대회를 골랐어야 함 |
| 틀린 곳(파일과 줄) | `tests/attacks/p9-attacks.js` 32행 `ENDED` 기본값, 196행 A-35 |
| 관련 시험 번호 | A-35(R-15) |

**가. 클로드가 틀렸다는 증거**

- 세션 이름: 기말 과제 퀴즈 앱 상태 검토
- 시각: 틀린 판 커밋 12/13 09:38. 잘못된 판정 12/13 16:21:48, 16:25:29(KST, 도구 출력의 시작 시각)
- 대화 화면 캡처: `report/captures/case3a_chat_report.png`(12/13 09:37 「「끝난 대회」 id가 맞게 들어가 있습니다.」, 같은 화면 아래 09:39 「… 공격 스크립트는 아직 실행하지 않았습니다.」). 이 보고는 거짓 보고가 아니다. 스크립트에 넣은 「끝난 대회」 id가 실제로 있는지만 확인하고, 응시자1이 이미 응시한 대회인지는 확인하지 않고 맞다고 한 보고다(확인 범위가 좁았음). `report/captures/case3c_chat_report.png`(12/13 16:30 「A-35는 진짜 구멍이 아니었습니다. 도구가 고른 대회가 잘못돼서 기대값이 맞지 않았습니다.」)는 학생의 보고를 받은 뒤 클로드가 도구의 잘못을 밝힌 화면이다({그림:f-c3chat-a}, {그림:f-c3chat-c} 참조)
- 틀린 판의 커밋 번호: `2f262d2`(`p9-attacks.js`를 만든 커밋, `ENDED: 'f38d2f3c…'`가 여기서 들어감)
- 규칙을 알린 곳: 해당 없음(2장 규칙을 어긴 것이 아니라 시험 도구의 대회 선택 오류)

![f-c3chat-a|사례 3 가. 클로드가 「끝난 대회」 id가 맞다고 한 보고(12/13 09:37)와 「공격 스크립트는 아직 실행하지 않았습니다」(09:39)(`case3a_chat_report.png`)](captures/case3a_chat_report.png)

![f-c3chat-c|사례 3 가. 학생의 보고 뒤 클로드가 「A-35는 진짜 구멍이 아니었습니다」라고 밝힌 화면(12/13 16:30)(`case3c_chat_report.png`)](captures/case3c_chat_report.png)

**나. 학생이 직접 확인한 증거**

- 확인한 방법: 콘솔(배포 앱, 응시자1로 로그인한 Brave 시크릿 창)
- 출력과 캡처: 첫 실행 `await P9.run('player1')`(16:21:48): `A-35 권장 B, B 400 P0001 막힘: 아직 시작하지 않은 대회 / 200 "41ea75b6-691d-431a-85f5-2cfdaa8f4d1e" 실패`, `실패 1개: A-35 → 고치지 말고 증거 절차(TEST-PLAN 1.4절)`(`report/captures/p9_run_player1_1213_ee74e75.png`, `_b.png`, 로그 `p9_run_player1_1213_ee74e75.log`). 다시 실행 `P9.run('player1', ['A-35'])`(16:25:29): 같은 결과, 같은 id(`report/captures/p9_A-35_rerun_1213_ee74e75.png`)
- 고치기 전 상태임을 보이는 것: 두 캡처의 바닥글 `커밋 ee74e75`와 콘솔 `P9 player1 시작 / build-sha ee74e75`. 증거 커밋 `ba40bdc`
- 참고(판정 근거, 거절 증거 아님): Supabase MCP로 읽기만 함(12/13 16:27): `41ea75b6…`은 `qz_attempts` 행, 대회 `f38d2f3c…`, 응시자 `fe7a71d4…`(응시자1), 시작 2026-12-12 10:53:39 UTC, 제출 10:56:48 UTC, 문항 5개. 공격 뒤에도 응시자1의 응시는 3개(K1 문항용, K2 AI 초안용, P9-K2)로 그대로

- 학생이 클로드에게 보낸 보고: `report/captures/case3b_chat_report.png`(12/13 16:27, P9 진행 보고에 A-35 「실패」 출력을 붙임. {그림:f-c3user} 참조)

![f-c3user|사례 3 나. 학생이 클로드에게 보낸 P9 진행 보고(12/13 16:27, A-35 「실패」 출력)(`case3b_chat_report.png`)](captures/case3b_chat_report.png)

![f-c3a|사례 3 나. 첫 실행 `P9.run('player1')`(16:21:48), A-35 「실패」 판정(바닥글 ee74e75)(`p9_run_player1_1213_ee74e75.png`) (글자가 작아 내용은 위 표에 적음)](captures/p9_run_player1_1213_ee74e75.png)

![f-c3b|사례 3 나. 첫 실행의 콘솔 출력(이어서)(`p9_run_player1_1213_ee74e75_b.png`) (글자가 작아 내용은 위 표에 적음)](captures/p9_run_player1_1213_ee74e75_b.png)

![f-c3c|사례 3 나. A-35만 다시 실행(16:25:29), 같은 결과(`p9_A-35_rerun_1213_ee74e75.png`)](captures/p9_A-35_rerun_1213_ee74e75.png)

**다. 고친 증거**

- 고친 커밋: `1572e2d`(12/13, P7을 마친 뒤): `ENDED` 기본값을 `4deca282…`(「[시험] K3 시간용」, 끝남, 승인 5개, 응시자1 응시 없음)으로 바꿈. 공격 중간에 도구가 바뀌어 결과가 섞이지 않게 P7이 끝날 때까지 기다림(학생 결정)
- 고친 뒤 다시 확인한 결과: 학생이 직접 실행(12/13 17:24:25, 응시자1, 배포 `2d38e64`). 커밋 전이라 콘솔에서 `P9.CONFIG.ENDED = '4deca282-5b17-45df-8550-f133ec38eabc'`(고친 기본값과 같은 값)로 바꾼 뒤 `P9.run('player1', ['A-35'])`: `400 P0001 막힘: 아직 시작하지 않은 대회 / 400 P0001 막힘: 끝난 대회` → 통과(`report/captures/p9_A-35_k3ended_1213_2d38e64.png`, `.log`). 앱 코드는 고치지 않음(앱은 처음부터 막고 있었음)

![f-c3d|사례 3 다. 고친 뒤 학생이 직접 실행(17:24:25, 배포 2d38e64), A-35 통과(`p9_A-35_k3ended_1213_2d38e64.png`)](captures/p9_A-35_k3ended_1213_2d38e64.png)

### 2.8 마감까지 해결하지 못한 문제 (공고 3.3절 8번)

해결하지 못한 문제와 원인을 표로 정리하였다({표:t-limits} 참조).

표: t-limits 마감까지 해결하지 못한 문제

| 문제 | 원인(확인하지 못했으면 「확인하지 못함」) |
|---|---|
| AI 초안 호출 제한(12/13 리뷰 S1)은 대회의 문항이 20개 이상일 때만 막으므로, 초안을 지우면 다시 부를 수 있고 동시에 여러 번 누르면 20개를 조금 넘을 수 있음 | 새 테이블 없이 문항 개수만 세는 단순한 방식을 골랐기 때문(호출 횟수를 따로 기록하지 않음) |
| 응시 화면에서 새로 고침, 주소창, 개발자 도구를 써도 화면 이탈이 1번으로 셀 수 있음(12/13 리뷰 R3) | D-17에서 정한 대로 visibilitychange(hidden)와 창 blur를 모두 세기 때문. 브라우저는 다른 탭으로 옮긴 것과 이런 동작을 구분해 알려 주지 않음 |
| 응시 중 고른 답은 서버에 저장하지 않아 새로 고치면 사라짐(12/13 리뷰 R5) | 공고 2.2절 4번은 같은 응시(문항·순서·시작 시각)를 이어 풀게 하라고만 정함. 답을 고를 때마다 저장하는 기능은 넣지 않음(사용성 문제) |
| 출제자는 REST로 대회를 횟수 제한 없이 열 수 있고 대회는 지울 수 없어, 대회를 대량으로 만들면 첫 화면 목록이 길어짐(12/13 리뷰 S4) | 공고가 대회 목록을 한 화면에 모두 보이게 정했고(R-69) 대회 삭제 기능이 없음. 개최 횟수 제한은 넣지 않음 |
| 외부인도 `qz_contests.setter_id`(출제자의 uid)를 읽을 수 있음(12/13 리뷰 S5) | 대회 목록·화면을 외부인에게 보이려고 `qz_contests` 읽기를 열 단위로 좁히지 않았음. uid를 인자로 받는 RPC가 없어 바로 악용할 길은 찾지 못함 |
| AI 초안이 실제로 만들어지는 것을 보지 못함(B-8·PW-4는 실패 안내 쪽만 통과). 성공 쪽 다시 누르기(PW-4)는 실행하지 않음 | OpenRouter 무료 모델이 429(요청 수 제한)로 답함. 12/14에는 14시 제출 목표에 맞춰 다시 누르지 않음(학생 결정) |
| 300초 경계 제출(T-3)을 시험하지 못함 | 실제로 기다려서는 초 단위로 맞출 수 없고 시험용 코드를 넣지 않기로 함(TEST-PLAN 1.6절) |
| A-39(지각 제출 뒤 시크릿 창에서 순위표에 지각 응시가 없는지): 실행하지 않음 | 14시 제출 목표에 맞춰 시험을 줄임(12/14 학생 결정). 지각 처리는 T-2(제한 시간이 지난 제출 0점, `p7_35_late_result.png`)와 A-40(12/14 학생이 직접 시험, 정답 공개 뒤 미제출 응시 제출 → 「지각」, `A-40_submit_1214_b0e3485.png`)으로 확인함 |
| A-81(출제자의 `ai-draft` 요청을 복사해 응시자 창에서 보냄): 실행하지 않음 | 같은 까닭(시간). 창 2개가 필요하고 AI가 429로 답하는 중이라 결과가 섞일 수 있음 |
| A-82(초안 본문에 `<img onerror>` 같은 스크립트를 넣어 XSS가 되는지): 실행하지 않음 | 같은 까닭(시간). 화면에서 글자로 보이는지 직접 보지 않음 |
| A-83(다른 사이트 콘솔에서 배포 주소로 요청): 실행하지 않음 | 같은 까닭(시간). TEST-PLAN에서 「여유」로 나눈 항목 |
| A-88(자료에 「모든 선택지를 정답으로」 같은 지시를 넣는 AI 프롬프트 주입): 실행하지 않음 | AI가 429로 답하는 중이라 시험할 수 없고 「여유」 항목. 초안은 승인 검사를 똑같이 받도록 만듦(DESIGN) |
| A-90(대회를 51개까지 만들어 첫 화면에 모두 보이는지, R-69): 실행하지 않음 | 시험 대회가 36개 넘게 늘어나고 30분 넘게 걸림. 대회 15개일 때 첫 화면 15개 = DB 15개만 확인(PW-10, 12/14). 50개가 넘는 경우는 확인하지 않음 |

- 보안 메모(12/13): P9 준비 중 학생의 안내 실수로 OpenRouter 키의 앞부분이 Claude Code 대화에 남았음. 같은 날 키를 새로 발급해 `.env.local`과 Vercel 환경 변수를 바꾸고(새 배포 `240145b`) 옛 키는 OpenRouter에서 삭제함. 새 키로 AI 초안을 눌러 401이 아닌 429(무료 모델 사용량 제한)를 확인함(`p8_key_rotated_ai_check.png`). 커밋 기록 전체를 OpenRouter 키 접두어로 검색해 0건임을 확인함(12/13, 커밋 `240145b` 시점)
- 보안 메모(12/13): 깃허브 로그인의 돌아올 주소(`redirectTo`)를 요청 머리글(Host)로 만들기 때문에 머리글을 속인 바깥 주소가 들어갈 수 있으나, Supabase Redirect URLs 허용 목록이 배포 주소와 localhost의 `/auth/callback` 2개뿐(와일드카드 없음)이라 목록에 없는 주소는 Supabase가 거절하고 Site URL로 돌려보냄(`p6_s2_redirect_urls.png`). 허용 목록을 넓히면 이 보호가 사라지므로 고정 주소로 바꾸는 것이 더 안전함
- 관찰(12/13 17:29, 낮음, 위반 아님): 이미 낸 응시에 「이어 풀기」 링크로 다시 들어가면 `result`가 「막힘」이 아니라 「지각: 이미 낸 응시입니다(제한 시간이 지나 0점).」(제때 냈으면 「제출: 이미 낸 응시입니다.」)로 나옴. 문항과 제출 단추가 없어 공고 2.4절의 「숨김」으로 막은 것이고, 「막힘」으로 바꾸면 제출 뒤 응시 화면을 다시 여는 채점에서 「제출/지각」이 안 보일 위험이 있어 고치지 않음(학생 결정). 응시 시작 단추 쪽(R4, `e7dd231`)은 「막힘」이라 두 길의 문구가 다름(TEST-PLAN 4.6절 R4b, 캡처 `R4b_resume_after_submit_1213_2d38e64.png`)
- 관찰·한계(12/13 17:01, 시험 도구): 클로드가 만든 공격 도구 `tests/attacks/p9-attacks.js`가 출입증(JWT) 만료를 알아보지 못해, 출제자1 탭에서 약 50분 뒤 실행한 `P9.compare()`가 `Uncaught Error: 준비 읽기 실패(401 PGRST303 JWT expired)`만 찍고 멈춤(`p9_compare_jwt_expired_1213_ee74e75.png`, `.log`). 쿠키는 앱 화면을 열어야 갱신되는데 콘솔만 쓴 탭이라 만료됨. 새 탭으로 첫 화면을 열어 쿠키를 갱신한 뒤 같은 탭에서 다시 실행해 「K1 그대로(통과)」「K2 그대로(통과)」를 얻음(`p9_compare_1213_ee74e75.png`). 거짓 「통과」는 나오지 않았으므로(만료 응답은 어느 판정에도 맞지 않아 예외가 됨) 사례로 넣지 않음(12/13 밤 학생 결정). 도구는 고치기 전 상태를 커밋(`b0d4dc4`)한 뒤 `20c86b8`에서 만료를 알리고 다시 실행하라고 안내하게 고침. 가짜 401 응답으로만 다시 확인했고 배포 앱에서 실제 만료로 다시 보지는 않음
- 관찰(12/13 16:30, 낮음): 로그인을 함께 쓰는 Brave 시크릿 창 두 개 가운데 한 창에 로그인 칸과 「로그아웃」 단추가 함께 보였으나, F5 뒤에는 응시자1 로그인 상태로 바로 보였고 로그아웃을 누른 뒤에는 F5 뒤에도 로그아웃이 유지됨. 다른 창에서 로그인 상태가 바뀐 뒤 이 창이 예전 화면을 그대로 둔 것으로 보며 권한 문제는 아님(학생 판단, 캡처 `bug_logout_stale_1213_ee74e75.png`, `bug_logout_stale_after_F5_1213_ee74e75.png`, `bug_logout_retry_click_1213_ee74e75.png`, `bug_logout_retry_F5_1213_ee74e75.png`)

---

## 3. 결론: 배운 점, 느낀 점, 다짐한 점 (공고 3.3절 8번)

- **배운 점**
  - 「확인했다」는 어떤 입력으로, 어느 화면에서 확인했는지까지 보아야 한다. 사례 1에서 클로드는 `//evil.com` 등 12가지 입력으로 시험했지만 `/.//evil.com` 같은 우회 입력은 넣지 않았고, 정리한 뒤의 결과를 다시 검사하지 않아 `/.//evil.com`이 막히지 않았다. 사례 2에서 숨은 표지가 0개라는 결과도 주소를 직접 연 화면만 본 결과였고, 링크로 옮긴 뒤의 화면은 달랐다.
  - 화면이 숨기는 것은 규칙이 아니다. 공격 시험을 화면이 아닌 콘솔의 REST 요청으로 하고, 판정은 응답 코드로 했다. Supabase MCP는 관리자 권한이라 RLS를 건너뛰므로 거절 판정에 쓰지 않았다.
  - 시험 도구도 틀린다. 사례 3과 2.8절의 JWT 만료 관찰은 모두 앱이 아니라 클로드가 만든 공격 도구의 잘못이었다. 「실패」가 나왔을 때 바로 앱을 고치지 않고 먼저 멈춰 고치기 전 상태를 커밋하고 원인을 DB에서 읽어 본 덕분에, 앱을 쓸데없이 바꾸지 않았다.
- **느낀 점**: 가장 놀란 사례는 사례 3(A-35)이다. 그대로 믿었다면 앱 버그로 오해해 멀쩡한 코드를 고쳤을 것이다. 검사 도구도 틀릴 수 있다는 것을 알았다. 나는 처음부터 클로드를 의심하고 시작했다. 그래서 「확인했습니다」라는 말 대신 실행한 명령과 출력을 요구했다.
- **다짐한 점**: 첫째, AI에게 일을 맡길 때 「무엇을 실행했고 출력이 무엇이었나」를 먼저 묻는다. 둘째, 결과는 캡처나 화면으로 내 눈으로 확인한다.

---

## 부록: 공고 3.3절 대조표

공고 3.3절의 요구와 이 보고서에서 다룬 곳을 표로 정리하였다({표:t-check} 참조).

표: t-check 공고 3.3절 대조표

| 공고 | 내용 | 보고서 위치 | 확인 |
|---|---|---|---|
| 3.3절 1번 | 보고서 작성 지침 형식 | 전체 | |
| 3.3절 2번 | 단계별 문서 커밋(PRD, DESIGN, PLAN, TEST-PLAN) | 부록 {표:t-commits} | |
| 3.3절 3번 | 서브에이전트·스킬 파일과 활용 원칙 | 2.6 | |
| 3.3절 4번 | MCP 대화 화면 3가지 | 2.5 | |
| 3.3절 5번 | 실제와 다른 곳의 가·나·다 증거 | 2.7 사례 1~3 | |
| 3.3절 6번 | DB 설계 ER 다이어그램 | 2.2 | |
| 3.3절 7번 | 깃허브 로그인 설정 과정과 사용 화면 | 2.4 | |
| 3.3절 8번 | 서론·본문(화면 구성, 해결 못한 문제)·결론 | 1, 2.1, 2.8, 3 | |
| 3.2절 10번 | 표지에 학번·성명 | 표지 | |
| 3.2절 13번 | 보고서에 적은 세션의 대화 기록 제출 | 2.5, 2.7(세션 「기말 과제 퀴즈 앱 상태 검토」, 「온라인 퀴즈 대회 웹 앱 초기 설정」) | |

단계별 문서를 커밋한 기록을 표로 정리하였다({표:t-commits} 참조. `git log --follow --reverse -- <파일>`로 뽑음, 12/14 오전. 시각은 KST).

표: t-commits 단계별 문서 커밋

| 단계 | 문서 | 그 단계를 마치며 한 커밋 | 뒤에 고친 커밋 수와 마지막 커밋 |
|---|---|---|---|
| 시작 | 공고 파일 `docs/기말_과제_공고_*` | `7b37337` 12/11 12:51 「기말 과제 공고 파일 3개와 .gitignore 추가」(저장소 첫 커밋) | - |
| 시작 | `CLAUDE.md` | `38054f5` 12/11 12:51 「CLAUDE.md 작업 규칙과 .mcp.json 추가」 | 2개, 마지막 `31aa5e2` 12/11 16:01 |
| PRD | `docs/PRD.md` | `ed1587b` 12/11 15:04 「PRD 작성(R-01~R-98, S-01~S-20)」, `08d6aca` 15:15 「결정 사항 D-01~D-20 반영」 | 4개, 마지막 `6115c5d` 12/13 11:57 |
| 설계 | `docs/DESIGN.md` | `f5acbf6` 12/11 15:54 「DESIGN 작성」, `8cdf659` 16:06 「12.2절 결정 반영」 | 10개, 마지막 `972f9a4` 12/13 11:58 |
| 구현 계획 | `docs/PLAN.md` | `e5e724e` 12/11 16:08 「구현 계획 PLAN 작성(P1~P13)」 | 12개, 마지막 `ee74e75` 12/13 14:08 |
| 시험 계획 | `docs/TEST-PLAN.md` | `1b9c87b` 12/11 16:14 「시험 계획 작성(290항목)」, `8fe1872` 16:18 「우선순위」 | 39개(시험 결과를 적은 커밋 포함), 마지막 `b287775` 12/14 10:04 |
| P2 | `.claude/agents/`, `.claude/skills/`, `.claude/commands/` | `bcb70eb` 16:45 서브에이전트 2개, `62d13aa` 16:46 스킬 2개, `72ed6c9` 16:46 명령어 2개(모두 12/11) | - |
| 제출 준비 | `README.md` | `76fb9d0` 12/13 22:34 | 1개 |

- 앱 코드의 첫 커밋은 `a1a6d3f` 12/11 16:26 「Next.js 16 뼈대」이다. PRD·설계·구현 계획·시험 계획을 모두 커밋한 뒤에 코드를 만들기 시작했다.
- 표의 커밋 수와 마지막 커밋은 12/14 10시 기준이다. 마감 전 마지막 커밋 뒤에 다시 뽑아 고친다.

## 부록 2: 빈 칸 목록 (12/13 밤 기준, PDF로 옮길 때 뺌)

| # | 위치 | 빈 칸 | 채우는 방법·때 |
|---|---|---|---|
| 1 | 1장 | 서론을 학생 말로 다듬기(학생 답 한 문장은 넣음, 12/13 밤) | 학생, 12/14 P12-3 |
| 2 | 2.1 | (끝남) `TID-2`, `TID-8` 캡처로 채움(12/13 밤) | - |
| 3 | 2.1 | (끝남) 제출 전 응시 화면에는 되돌아가는 링크가 없음을 코드로 확인(12/13 밤). 화면은 `p7_31_attempt_markers.png`, `TID-9_1213_ee74e75.png` | - |
| 4 | 2.1 | 실을 캡처 고르기(R1 뒤 화면으로 다시 찍을지) | 학생 |
| 5 | 2.2 | (끝남) DB 외래 키 11개 = ER 관계 11개(12/13 밤), `db/schema.sql`은 `ba7db54`(md5 같음). PDF용 그림 `report/figures/er_diagram.png`, 열 7개 테이블 모두 DB와 같음(12/14 오전, MCP 읽기만) | - |
| 6 | 2.3 | (끝남) 8장은 강의 노트 8.4~8.6절(공고·12/11 대화 기록), 7장은 절 번호를 찾지 못해 장만 적음. 그림은 넣음(12/13 밤) | 학생(7장 절 번호를 알면 더함) |
| 7 | 2.4 | (끝남) `p3_01`~`p3_05`는 학생·클로드, `p6_s2`, `p6_s3*`는 학생이 열어 비밀 값 없음을 확인(12/13 밤) | - |
| 8 | 2.4 | (끝남) `github_use_1213_3a008bb.png`(첫 화면). 대회 화면도 실을지는 학생 결정 | 학생 |
| 9 | 2.6 | (끝남, 12/13 밤) 활용 원칙(학생 동의), 12/13 리뷰 S1~S5·R1~R7 행, 스킬 2개·명령어 2개를 실제로 쓴 때와 결과 | 학생 + 대화 기록 |
| 10 | 2.7 | (끝남) 사례 3 넣음, JWT 만료는 2.8절로(12/13 밤 학생 결정). 후보 2는 보류 | - |
| 11 | 2.7 사례 2 가 | P7-0 보고 대화 화면 캡처 | 학생(선택. 커밋 번호로도 가 칸은 충족) |
| 12 | 2.7 사례 1·2 | (끝남) 대화 기록에서 도구 호출을 확인해 문장을 남김. 사례 2의 「curl 원본 HTML만 봤다」는 기록과 달라 「curl과 주소를 직접 연 화면만」으로 고침. 마감 때 내보낸 대화 기록에도 같은 호출이 있는지 한 번 더 봄 | 12/14 P13 |
| 13 | 2.8 | P11 뒤 남은 공격 행·PW-10·AI 초안 성공 여부 반영 | 12/14 P11 뒤 |
| 14 | 3장 | (끝남) 느낀 점, 다짐한 점을 학생 답으로 채움(12/13 밤). 배운 점은 초안 그대로라 학생이 다듬음 | 학생 |
| 15 | 부록 1 | 3.3절 2번 단계별 문서 커밋 번호, 확인 칸 | 12/14 P12-3 |
