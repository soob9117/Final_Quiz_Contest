"use server";

// 대회 개최 서버 액션(DESIGN 8장 「대회 개최」)
// 첫째 겹: 출제자인지, 제목 길이, 시각 형식(+09:00 해석), 대회 길이, 시작 시각을 먼저 확인함
// 둘째 겹: DB의 grant(title·starts_at·ends_at 열만) + RLS + check(D-02) + 트리거 T-2(D-03)가 다시 막음
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseKstInput } from "@/lib/time";
import { getViewer } from "@/lib/viewer";

export type ContestFormState = {
  message: string;
  values?: { title: string; starts: string; ends: string };
};

export async function createContest(
  _prev: ContestFormState,
  formData: FormData,
): Promise<ContestFormState> {
  const rawTitle = formData.get("title");
  const rawStarts = formData.get("starts");
  const rawEnds = formData.get("ends");
  // 막혔을 때 넣은 값을 칸에 다시 채워 보이기 위함
  const values = {
    title: typeof rawTitle === "string" ? rawTitle : "",
    starts: typeof rawStarts === "string" ? rawStarts : "",
    ends: typeof rawEnds === "string" ? rawEnds : "",
  };
  const blocked = (message: string): ContestFormState => ({ message, values });

  const viewer = await getViewer();
  if (!viewer) return blocked("막힘: 로그인이 필요합니다.");
  if (viewer.profile?.role !== "setter") return blocked("막힘: 출제자만 대회를 열 수 있습니다.");

  const title = values.title.trim();
  if (title.length < 1 || title.length > 100) {
    return blocked("막힘: 대회 이름은 1자 이상 100자 이하로 넣어 주세요.");
  }

  const startsAt = parseKstInput(values.starts);
  const endsAt = parseKstInput(values.ends);
  if (!startsAt || !endsAt) {
    return blocked("막힘: 시각 형식이 맞지 않습니다(예: 2026-12-15T09:00).");
  }

  const lengthSec = (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 1000;
  if (lengthSec < 360 || lengthSec > 86400) {
    return blocked("막힘: 대회 길이는 6분 이상 24시간 이하여야 합니다.");
  }
  // D-03: 시작 시각이 지금보다 2분 넘게 과거면 막음(입력하는 동안 지난 몇십 초는 봐줌)
  if (new Date(startsAt).getTime() < Date.now() - 120_000) {
    return blocked("막힘: 시작 시각이 이미 지났습니다.");
  }

  // setter_id는 보내지 않음. DB 기본값 auth.uid()로 정해짐
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("qz_contests")
    .insert({ title, starts_at: startsAt, ends_at: endsAt })
    .select("id")
    .single();

  if (error || !data) {
    // 트리거가 「막힘: …」으로 거절했으면 그 글을 그대로 보이고, 그 밖의 오류는 내용을 감춤
    const text = error?.message ?? "";
    return blocked(text.startsWith("막힘") ? text : "실패: 대회를 저장하지 못했습니다.");
  }

  redirect(`/contests/${data.id}`);
}
