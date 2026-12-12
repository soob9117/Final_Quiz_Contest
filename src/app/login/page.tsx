// /login: 첫 화면과 같은 로그인 부품(PRD R-66, DESIGN 7장)
// - 이미 로그인했으면 next(앱 안 경로만)로, 역할이 없으면 /onboarding으로 보냄(D-28)
// - Suspense를 쓰지 않아 로그인 부품이 처음 HTML에 바로 들어감(P6 규칙 리뷰 지적 2)
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { safeNext } from "@/lib/safe-next";
import { getViewer } from "@/lib/viewer";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);

  const viewer = await getViewer();
  if (viewer) redirect(viewer.profile ? next : "/onboarding");

  return (
    <>
      <h1>로그인</h1>
      {/* 제목은 위 h1 하나만 둠(12/12 학생 발견: 「로그인」 제목이 두 번 나옴) */}
      <LoginForm next={next} githubError={params.error === "github"} showTitle={false} />
      <p>
        <Link href="/">첫 화면으로</Link>
      </p>
    </>
  );
}
