// 지금 로그인한 사용자와 그 프로필(역할)을 서버에서 읽는 공통 함수(P7-0)
// - 쿠키 내용을 그대로 믿는 getSession() 대신, Auth 서버에 확인하는 getUser()를 씀
// - 한 요청 안에서 여러 부품이 불러도 한 번만 읽음(React cache)
// - 로그인하지 않았으면 null, 역할을 아직 고르지 않았으면 profile이 null(D-28)
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Profile = { display_name: string; role: "setter" | "player" };
export type Viewer = { userId: string; profile: Profile | null };

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS로도 자기 행만 읽히지만, 조건을 코드에도 적어 둠
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("display_name, role")
    .eq("user_id", user.id)
    .maybeSingle();

  return { userId: user.id, profile: (profile as Profile | null) ?? null };
});
