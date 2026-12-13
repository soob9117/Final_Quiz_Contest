// 첫 화면 위쪽의 로그인 상태 칸(서버 컴포넌트)
// - 로그아웃 상태: 로그인 부품
// - 로그인 상태: 이름·역할. 역할이 없으면 역할 선택 화면 링크(D-28)
// - logout 단추는 모든 화면 위쪽의 LogoutBar에 하나만 둠(12/13 리뷰 R1)
import Link from "next/link";
import LoginForm from "@/components/LoginForm";
import { getViewer } from "@/lib/viewer";

const ROLE_NAME: Record<string, string> = { setter: "출제자", player: "응시자" };

export default async function AuthBox() {
  // getUser()로 확인한 사용자와 자기 프로필(src/lib/viewer.ts)
  const viewer = await getViewer();
  if (!viewer) return <LoginForm />;
  const { profile } = viewer;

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
    </section>
  );
}
