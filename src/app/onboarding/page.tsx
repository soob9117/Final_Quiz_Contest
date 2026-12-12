// /onboarding: 깃허브로 처음 로그인한 사용자가 역할을 한 번 고르는 화면(PRD R-05, D-15, D-28)
// - 로그인하지 않았으면 /login으로, 이미 역할이 있으면 첫 화면으로 보냄(역할은 바꿀 수 없음)
import { redirect } from "next/navigation";
import { logout } from "@/app/auth/actions";
import { getViewer } from "@/lib/viewer";
import RoleForm from "./RoleForm";

export default async function OnboardingPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/onboarding");
  if (viewer.profile) redirect("/");

  return (
    <>
      <h1>역할 고르기</h1>
      <p>출제자는 대회를 열고 문항을 넣습니다. 응시자는 진행 중인 대회에 응시합니다.</p>
      <p>
        <strong>역할은 한 번 고르면 바꿀 수 없습니다.</strong>
      </p>
      <RoleForm />
      <form action={logout}>
        <button data-testid="logout" type="submit">
          로그아웃
        </button>
      </form>
    </>
  );
}
