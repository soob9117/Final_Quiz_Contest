"use client";

// 채점용 이메일·비밀번호 로그인 칸과 깃허브 로그인 단추(공고 2.6.2항)
// - 실패하면 result에 「실패: …」를 보임
// - alert() 같은 창은 쓰지 않음(DESIGN 12.2절)
import { useActionState } from "react";
import { loginWithGithub, loginWithPassword, type LoginState } from "@/app/auth/actions";

const initialState: LoginState = { message: "" };

export default function LoginForm({
  next = "/",
  githubError = false,
  showTitle = true,
}: {
  next?: string;
  githubError?: boolean;
  // /login처럼 화면에 이미 「로그인」 제목이 있으면 false
  showTitle?: boolean;
}) {
  const [state, formAction, pending] = useActionState(loginWithPassword, initialState);
  const message =
    state.message || (githubError ? "실패: 깃허브 로그인을 시작하지 못했습니다." : "");

  return (
    <section aria-label="로그인" className="login-box">
      {showTitle && <h2>로그인</h2>}

      <form action={formAction}>
        <input type="hidden" name="next" value={next} />
        <p>
          <label>
            이메일{" "}
            <input data-testid="login-email" type="email" name="email" autoComplete="username" required />
          </label>
        </p>
        <p>
          <label>
            비밀번호{" "}
            <input
              data-testid="login-password"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
        </p>
        <button data-testid="login-submit" type="submit" disabled={pending}>
          로그인
        </button>
      </form>

      <form action={loginWithGithub}>
        <input type="hidden" name="next" value={next} />
        <button data-testid="login-github" type="submit">
          깃허브로 로그인
        </button>
      </form>

      {message && (
        <p data-testid="result" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
