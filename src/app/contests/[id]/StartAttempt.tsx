"use client";

// 응시 시작 단추(start-attempt). 막히면 result에 「막힘: …」(공고 2.4절)
// 성공하면 서버 액션이 응시 화면으로 보냄
import { useActionState } from "react";
import { startAttempt, type StartState } from "@/app/attempts/actions";

const initialState: StartState = { message: "" };

export default function StartAttempt({ contestId }: { contestId: string }) {
  const [state, formAction, pending] = useActionState(startAttempt, initialState);
  return (
    <form action={formAction}>
      <input type="hidden" name="contest_id" value={contestId} />
      <p>제한 시간은 응시를 시작한 때부터 5분입니다. 한 대회에 한 번만 응시할 수 있습니다.</p>
      <button data-testid="start-attempt" type="submit" disabled={pending}>
        응시 시작
      </button>
      {state.message && (
        <p data-testid="result" role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
