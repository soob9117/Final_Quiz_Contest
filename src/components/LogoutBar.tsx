// 모든 화면 위쪽의 로그아웃 단추(공고 2.6.2항, PRD 4장 표, 12/13 리뷰 R1)
// - 로그인한 사용자에게만 보임. 한 화면에 logout은 이것 하나뿐
// - 로그아웃 상태(외부인)에게는 아무것도 그리지 않음
import { logout } from "@/app/auth/actions";
import { getViewer } from "@/lib/viewer";

export default async function LogoutBar() {
  const viewer = await getViewer();
  if (!viewer) return null;

  return (
    <header className="site-header">
      <form action={logout}>
        <button data-testid="logout" type="submit">
          로그아웃
        </button>
      </form>
    </header>
  );
}
