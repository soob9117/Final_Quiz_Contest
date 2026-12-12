"use client";

// 응시 화면의 문항과 제출(공고 2.2절 5·8번, 2.6.6항, DESIGN 7.1절)
// - 문항 전체를 한 화면에 보이는 순서대로 둠. answer-choice는 그 문항의 attempt-question 안에 4개
// - answer-choice는 라디오 단추와 선택지 글을 감싼 label에 붙임(글로 찾고 눌러 고를 수 있음)
// - 남은 시간이 0이 되어도 문항을 숨기지 않고 제출 단추를 끄지 않음(지각 제출 접수, 12/04 더함)
// - 화면 이탈: 나가는 순간 1번 기록하고, 돌아올 때까지는 다시 세지 않음(D-17, D-27). 제출하면 멈춤
// - 양식을 자동으로 비우지 않게 onSubmit으로 냄(막혀도 고른 답이 남음)
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { recordLeave, submitAnswers, type Answer } from "../actions";

export type AttemptQuestion = { question_id: string; position: number; body: string; choices: string[] };

export default function AttemptForm({
  attemptId,
  contestId,
  questions,
  deadline,
  serverNow,
  leaveCount,
}: {
  attemptId: string;
  contestId: string;
  questions: AttemptQuestion[];
  deadline: string;
  serverNow: string;
  leaveCount: number;
}) {
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [leaves, setLeaves] = useState(leaveCount);
  const [pending, startTransition] = useTransition();
  const remaining = useRemainingSeconds(deadline, serverNow);

  // 이탈 감지는 제출 전에만
  const doneRef = useRef(false);
  useEffect(() => {
    let away = false;
    const leave = () => {
      if (away || doneRef.current) return;
      away = true;
      recordLeave(attemptId).then((n) => {
        if (n !== null) setLeaves(n);
      });
    };
    const back = () => {
      if (document.visibilityState === "visible" && document.hasFocus()) away = false;
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? leave() : back());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
    };
  }, [attemptId]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const answers: Answer[] = [];
    for (const q of questions) {
      const v = formData.get(`q_${q.question_id}`);
      if (typeof v === "string") answers.push({ question_id: q.question_id, shown: Number(v) });
    }
    startTransition(async () => {
      const r = await submitAnswers(attemptId, answers);
      if (r.done) {
        doneRef.current = true;
        setDone(true);
      }
      setMessage(r.message);
    });
  }

  if (done) {
    return (
      <>
        <p data-testid="result" role="status">
          {message}
        </p>
        <p>
          <Link href={`/contests/${contestId}`}>대회 화면으로</Link>
        </p>
      </>
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <p role="timer">
        {remaining === null
          ? "남은 시간을 계산하는 중…"
          : remaining > 0
            ? `남은 시간 ${Math.floor(remaining / 60)}분 ${remaining % 60}초`
            : "제한 시간(5분)이 지났습니다. 지금 내면 지각(0점)으로 기록됩니다."}
      </p>
      <p>응시 화면을 {leaves}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</p>

      <ol className="attempt-questions">
        {questions.map((q) => (
          <li key={q.question_id} data-testid="attempt-question">
            <fieldset>
              <legend>{q.body}</legend>
              {q.choices.map((c, i) => (
                <p key={i}>
                  <label data-testid="answer-choice">
                    <input type="radio" name={`q_${q.question_id}`} value={i + 1} /> {c}
                  </label>
                </p>
              ))}
            </fieldset>
          </li>
        ))}
      </ol>

      <p>고르지 않은 문항은 틀린 것으로 채점합니다. 한 번 내면 고칠 수 없습니다.</p>
      <button data-testid="submit-answers" type="submit" disabled={pending}>
        답안 제출
      </button>
      {message && (
        <p data-testid="result" role="status">
          {message}
        </p>
      )}
    </form>
  );
}

// 서버 시각과 브라우저 시각의 차이를 맞춰 남은 초를 1초마다 셈(처음 그릴 때는 null)
function useRemainingSeconds(deadline: string, serverNow: string): number | null {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    const offset = new Date(serverNow).getTime() - Date.now();
    const end = new Date(deadline).getTime();
    const tick = () => setRemaining(Math.max(0, Math.ceil((end - (Date.now() + offset)) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline, serverNow]);
  return remaining;
}
