// /auth/callback: 깃허브 인증 뒤 돌아오는 곳(PRD R-72, DESIGN 7장)
// - 받은 code를 세션으로 바꾸고, 역할(프로필)이 없으면 /onboarding, 있으면 next(앱 안 경로만)로 보냄
// - 이동 주소는 항상 이 요청의 출처(origin) 위에 만듦. 바깥 주소로는 보내지 않음
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=github", origin));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?error=github", origin));
  }

  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("role")
    .maybeSingle();

  const response = NextResponse.redirect(new URL(profile ? next : "/onboarding", origin));
  // 새 세션 쿠키를 싣는 응답이므로 CDN이 저장하지 않게 함(P6 보안 리뷰 지적 5)
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
