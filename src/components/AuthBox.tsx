// 첫 화면 위쪽의 로그인 상태 칸(서버 컴포넌트)
// - 로그아웃 상태: 로그인 부품
// - 로그인 상태: 이름·역할과 logout 단추. 역할이 없으면 역할 선택 화면 링크(D-28)
import Link from "next/link";
import { logout } from "@/app/auth/actions";
import LoginForm from "@/components/LoginForm";
import { createClient } from "@/lib/supabase/server";

const ROLE_NAME: Record<string, string> = { setter: "출제자", player: "응시자" };

export default async function AuthBox() {
  const supabase = await createClient();
  // 서버에서는 쿠키 내용을 그대로 믿는 getSession() 대신, Auth 서버에 확인하는 getUser()를 씀
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return <LoginForm />;

  // RLS로 자기 행만 읽힘
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("display_name, role")
    .maybeSingle();

  return (
    <section aria-label="로그인 상태" className="login-box">
      {profile ? (
        <p>
          {profile.display_name}님({ROLE_NAME[profile.role] ?? profile.role})으로 로그인했습니다.
        </p>
      ) : (
        <p>
          아직 역할을 고르지 않았습니다. <Link href="/onboarding">역할 고르기</Link>
        </p>
      )}
      <form action={logout}>
        <button data-testid="logout" type="submit">
          로그아웃
        </button>
      </form>
    </section>
  );
}
