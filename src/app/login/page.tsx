// /login: 첫 화면과 같은 로그인 부품(PRD R-66, DESIGN 7장)
// 이미 로그인했으면 첫 화면(또는 next)으로 보냄
// 쿠키·searchParams를 읽는 부분은 Suspense 안에 둠(Cache Components 규칙)
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1>로그인</h1>
      <Suspense fallback={<p>로그인 상태를 확인하는 중…</p>}>
        <LoginBody searchParams={searchParams} />
      </Suspense>
      <p>
        <Link href="/">첫 화면으로</Link>
      </p>
    </>
  );
}

async function LoginBody({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = safeNext(params.next);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(next);

  return <LoginForm next={next} githubError={params.error === "github"} />;
}
