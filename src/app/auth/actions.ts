"use server";

// 로그인·로그아웃 서버 액션
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

export type LoginState = { message: string };

// 채점용 이메일·비밀번호 로그인
export async function loginWithPassword(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return { message: "실패: 이메일과 비밀번호를 넣어 주세요." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // 이메일이 없는지 비밀번호가 틀렸는지 구별해 알려 주지 않음
    return { message: "실패: 이메일 또는 비밀번호가 맞지 않습니다." };
  }

  // 역할(프로필)이 없으면 역할 선택 화면으로(채점용 계정은 프로필이 있으므로 건너뜀)
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("role")
    .maybeSingle();
  if (!profile) redirect("/onboarding");

  redirect(safeNext(formData.get("next")));
}

// 깃허브 로그인: 깃허브 인증 화면 주소를 받아 그리로 보냄
export async function loginWithGithub(formData: FormData) {
  const next = safeNext(formData.get("next"));

  // 돌아올 주소는 지금 요청이 들어온 이 앱의 주소로 만듦.
  // Supabase는 Redirect URLs에 등록한 주소가 아니면 거기로 보내지 않음
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const callback = new URL("/auth/callback", `${proto}://${host}`);
  if (next !== "/") callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) redirect("/login?error=github");

  redirect(data.url);
}

// 로그아웃
export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
