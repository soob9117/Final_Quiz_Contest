// 서버(서버 컴포넌트, 서버 액션, 라우트 핸들러)에서 쓰는 Supabase 클라이언트
// - publishable 키 + 그 사용자의 로그인 세션(쿠키)으로 요청함. secret 키는 쓰지 않음(DESIGN 1.2절)
// - 요청마다 새로 만듦(다른 사용자의 세션이 섞이지 않게)
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          // 서버 컴포넌트를 그리는 중에는 쿠키를 쓸 수 없어 오류가 남.
          // 그때는 무시함(세션 갱신은 proxy가 맡음)
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {}
        },
      },
    },
  );
}
