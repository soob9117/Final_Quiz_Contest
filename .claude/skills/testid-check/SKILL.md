---
name: testid-check
description: 배포 앱의 화면마다 공고 2.6.11항 표지 점검 코드를 돌리고, TEST-PLAN 5장(TID-1~11)·DESIGN 7장 표와 비교해 빠진 표지와 오타를 표로 정리하는 절차. 화면 기능을 마쳤을 때(P7·P8 끝, P11), 또는 "표지 점검", "testid 확인"을 요청받았을 때 쓴다.
---

# 표지 점검 절차 (공고 2.6.11항)

## 1. 준비

- 배포가 마지막 커밋인지 먼저 확인한다(`/check-deploy`). 화면의 `build-sha`가 `git log -1 --oneline`과 다르면 점검하지 않고 배포를 기다린다
- 점검할 화면과 창(시크릿, 출제자1, 응시자1 …)은 `docs/TEST-PLAN.md` 5장 표에서 고른다. 화면에 있어야 할 표지는 그 표의 「① 줄에 있어야 할 표지」와 `docs/DESIGN.md` 7장 표를 따른다

## 2. 점검 코드 실행

로그인이 필요한 화면은 **사용자가 그 역할로 로그인한 창**의 콘솔에서 실행한다(비밀번호를 클로드가 넣지 않음). 시크릿 창 화면(TID-1, 2, 5)은 클로드가 브라우저 도구로 열어 실행해도 된다.

아래 코드는 공고 2.6.11항 원문이다. **한 글자도 바꾸지 않는다.**

```js
/* 기말 과제 표지 점검(공고 2.6절) */
(() => {
  const ALL = ['login-email', 'login-password', 'login-submit', 'login-github', 'logout', 'contest-title',
      'contest-starts',
      'contest-ends', 'contest-save', 'contest-new', 'question-body', 'question-choice-1',
      'question-choice-2', 'question-choice-3',
      'question-choice-4', 'question-correct', 'question-save', 'source-text', 'source-save', 'ai-draft',
      'question-criterion',
      'question-evidence', 'question-evidence-source', 'question-approve', 'contest-link', 'start-attempt',
      'attempt-question',
      'answer-choice', 'leave-count', 'submit-answers', 'result', 'my-answers', 'my-score', 'my-answer-row',
      'my-choice',
      'correct-choice', 'my-answers-link', 'leaderboard-row', 'rank', 'name', 'score', 'elapsed',
      'leaderboard-link', 'build-sha', 'submitter'];
  const here = [...new Set([...document.querySelectorAll('[data-testid]')]
      .map((e) => e.getAttribute('data-testid')))];
  const ok = ALL.filter((t) => here.includes(t));
  const bad = here.filter((t) => !ALL.includes(t));
  console.log(`① 이 화면에 있는 공고 표지 ${ok.length}개: ${ok.join(', ') || '없음'}\n`
      + `② 공고에 없는 이름(오타 의심) ${bad.length}개: ${bad.join(', ') || '없음'}\n`
      + '이 화면에 있어야 할 표지가 ①에 모두 있는지 공고 2.6절 목록과 비교해 확인함');
})();
```

## 3. 판정

- **통과**: ① 줄에 TEST-PLAN 5장의 표지가 모두 있고(바닥글 `build-sha`, `submitter` 포함), ② 줄이 「없음」
- **실패**: ① 줄에 빠진 표지가 있거나, ② 줄에 이름이 하나라도 있음
- 보이면 안 되는 표지도 본다: 정답 공개 전 `correct-choice`(TID-10), 응시가 있을 때 `start-attempt`
- 표지가 있어도 위치(안에 들어 있어야 할 것)는 이 코드로 알 수 없다. 위치는 `rules-reviewer` 리뷰와 화면 조작으로 따로 본다

## 4. 기록

- 콘솔 출력 원문을 그대로 붙이고, 화면 아래 `build-sha`가 보이게 캡처해 `report/captures/TID-<번호>_<날짜>_<build-sha>.png`로 둔다
- `docs/TEST-PLAN.md` 5장 표의 결과(통과/실패), 날짜, build-sha, 비고 칸을 채운다
- 결과를 표로 보고한다:

| TID | 화면(창) | ① 출력 | ② 출력 | 빠진 표지 | 판정 |
|---|---|---|---|---|---|

- 실패이거나, 클로드가 「표지를 넣었다」고 했는데 실제로 없으면 `evidence` 스킬 절차로 넘어간다(고치기 전에)
- 실행하지 않은 화면은 「실행하지 않음」으로 쓴다
