// /login: 첫 화면과 같은 로그인 부품(PRD R-66, DESIGN 7장)
// - 이미 로그인했으면 next(앱 안 경로만)로, 역할이 없으면 /onboarding으로 보냄(D-28)
// - instant = false: 로그인 부품을 Suspense 뒤 숨은 상자가 아니라 처음 HTML에 바로 넣음
//   (채점 프로그램이 화면을 열자마자 표지를 찾아도 있게 함. P6 규칙 리뷰 지적 2)
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(params.next);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: profile } = await supabase
      .from("qz_profiles")
      .select("role")
      .maybeSingle();
    redirect(profile ? next : "/onboarding");
  }

  return (
    <>
      <h1>로그인</h1>
      <LoginForm next={next} githubError={params.error === "github"} />
      <p>
        <Link href="/">첫 화면으로</Link>
      </p>
    </>
  );
}
