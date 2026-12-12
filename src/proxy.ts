// 요청마다 Supabase 로그인 세션을 갱신하는 proxy(Next.js 16에서 middleware의 새 이름)
// - 여기서는 세션 쿠키만 새로 고치고, 권한 판단은 하지 않음
//   (권한은 각 화면·서버 액션의 getUser()와 DB의 grant·RLS·RPC가 판단함)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // 뒤따르는 서버 코드가 새 쿠키를 읽도록 요청에도 넣고, 응답에도 넣음
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // 로그인 쿠키가 담긴 응답을 CDN이 저장하지 않게 하는 머리글
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // getUser()가 만료된 토큰을 새로 고치며 위 setAll을 부름
  await supabase.auth.getUser();

  return response;
}

export const config = {
  // 정적 파일과 이미지는 건너뜀
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
