"use client";

// 대회 개최 양식(공고 2.6.3항). 시각 칸은 datetime-local이며 서버가 한국 시각으로 읽음(2.6.10항)
// 막히면 result에 「막힘: …」을 보이고, 넣었던 값은 칸에 남김
import { useActionState } from "react";
import { createContest, type ContestFormState } from "./actions";

const initialState: ContestFormState = { message: "" };

export default function ContestForm() {
  const [state, formAction, pending] = useActionState(createContest, initialState);
  const v = state.values;

  return (
    <form action={formAction}>
      <p>
        <label>
          대회 이름{" "}
          <input
            data-testid="contest-title"
            name="title"
            type="text"
            maxLength={100}
            required
            defaultValue={v?.title}
          />
        </label>
      </p>
      <p>
        <label>
          시작 시각(한국 시각){" "}
          <input data-testid="contest-starts" name="starts" type="datetime-local" required defaultValue={v?.starts} />
        </label>
      </p>
      <p>
        <label>
          종료 시각(한국 시각){" "}
          <input data-testid="contest-ends" name="ends" type="datetime-local" required defaultValue={v?.ends} />
        </label>
      </p>
      <p>대회 길이는 6분 이상 24시간 이하입니다. 시작 시각이 지나면 대회와 문항을 고칠 수 없습니다.</p>
      <button data-testid="contest-save" type="submit" disabled={pending}>
        저장
      </button>
      {state.message && (
        <p data-testid="result" role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
