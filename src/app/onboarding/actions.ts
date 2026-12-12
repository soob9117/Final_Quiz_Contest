"use server";

// 역할 선택 서버 액션(D-15)
// - 첫째 겹: 로그인 여부와 역할 값 모양을 먼저 검사함
// - 둘째 겹: qz_choose_role(RPC)이 로그인·역할 값·이미 프로필이 있는지를 다시 검사함.
//   qz_profiles에는 insert·update 권한이 없고, 트리거 T-1이 역할 변경을 막음
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type RoleState = { message: string };

export async function chooseRole(_prev: RoleState, formData: FormData): Promise<RoleState> {
  const role = formData.get("role");
  if (role !== "setter" && role !== "player") {
    return { message: "막힘: 역할은 출제자 또는 응시자만 고를 수 있습니다." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/onboarding");

  const { error } = await supabase.rpc("qz_choose_role", { p_role: role });
  if (error) {
    // RPC가 낸 「막힘: …」 글은 그대로 보이고, 그 밖의 오류는 내용을 감춤
    const text = error.message.startsWith("막힘") ? error.message : "실패: 역할을 저장하지 못했습니다.";
    return { message: text };
  }

  redirect("/");
}
