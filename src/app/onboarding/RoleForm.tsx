"use client";

// 역할 선택 양식: 출제자·응시자 단추 둘. 공고 표지 목록에 없는 화면이라 data-testid는 result만 둠
import { useActionState } from "react";
import { chooseRole, type RoleState } from "./actions";

const initialState: RoleState = { message: "" };

export default function RoleForm() {
  const [state, formAction, pending] = useActionState(chooseRole, initialState);

  return (
    <form action={formAction}>
      <p>
        <button type="submit" name="role" value="setter" disabled={pending}>
          출제자로 시작
        </button>{" "}
        <button type="submit" name="role" value="player" disabled={pending}>
          응시자로 시작
        </button>
      </p>
      {state.message && (
        <p data-testid="result" role="status">
          {state.message}
        </p>
      )}
    </form>
  );
}
