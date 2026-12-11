---
description: 배포 주소의 build-sha가 마지막 커밋과 같은지 비교하고 첫 화면 표지를 점검한다
---

배포 확인을 한다. 각 단계의 **명령과 출력 원문**을 그대로 보인다. 실행하지 못한 단계는 「실행하지 않음」으로 쓴다.

배포 주소: https://quiz-contest-soob9117.vercel.app

1. 로컬 상태
   ```bash
   git status --short
   git log -1 --oneline
   git rev-parse --short=7 HEAD
   git rev-parse --short=7 origin/main
   ```
   - 작업 트리에 변경이 있으면 「커밋하지 않은 변경 있음」이라고 알린다(배포에는 들어가지 않음)
   - `HEAD`와 `origin/main`이 다르면 「push하지 않음」이라고 알리고 멈춘다

2. 배포 화면의 표지
   ```bash
   curl -s https://quiz-contest-soob9117.vercel.app/ | grep -oE 'data-testid="(build-sha|submitter)"[^<]*<'
   ```
   - `build-sha` 값이 1번의 `HEAD` 앞 7자리와 같아야 한다
   - 다르면 Vercel이 아직 빌드 중일 수 있다. 사용자에게 Vercel Deployments 화면의 상태를 확인해 달라고 하고, **같아졌다고 단정하지 않는다**
   - `build-sha`가 `local`이면 Vercel의 System Environment Variables 노출이 꺼진 것이다
   - `submitter`는 「1995 황수빈」이어야 한다

3. 첫 화면 표지 점검(TEST-PLAN TID-1)
   - 브라우저 도구로 배포 주소를 로그아웃 상태로 열고 `testid-check` 스킬의 공고 2.6.11항 코드를 실행한다
   - ① 줄과 ② 줄 출력 원문을 보인다. 아직 만들지 않은 화면 요소(단계상 나중)는 「아직 없음(Pn에서 만듦)」으로 구분한다

4. 결과를 한 표로 보고한다:

| 항목 | 기대 | 실제 | 판정 |
|---|---|---|---|
| push | HEAD = origin/main | | |
| build-sha | HEAD 앞 7자리 | | |
| submitter | 1995 황수빈 | | |
| 표지 ② 줄 | 없음 | | |
