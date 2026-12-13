"use server";

// 응시 서버 액션(P7-3). 시각과 채점은 모두 DB의 RPC가 서버 시각으로 정함(공고 2.2절 5번)
// - startAttempt: 응시 시작(start-attempt). 이미 응시가 있으면 RPC가 그 응시를 돌려줌(이어 풀기). 이미 낸 응시면 「막힘」
// - submitAnswers: 답안 제출(submit-answers). 300초가 지나도 막지 않고 RPC가 지각으로 접수함
// - recordLeave: 화면 이탈 1번 기록
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function dbMessage(error: { message: string }, fallback: string): string {
  return error.message.startsWith("막힘") ? error.message : fallback;
}

export type StartState = { message: string };

export async function startAttempt(_prev: StartState, formData: FormData): Promise<StartState> {
  const contestId = formData.get("contest_id");
  if (typeof contestId !== "string" || !UUID.test(contestId)) return { message: "막힘: 대회를 찾을 수 없습니다." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_start_attempt", { p_contest_id: contestId });
  if (error) return { message: dbMessage(error, "실패: 응시를 시작하지 못했습니다.") };

  // 예전 탭의 단추로 다시 눌렀을 때: 이미 낸 응시면 응시 화면으로 보내지 않고 막힘(공고 2.4절, R-20)
  // 아직 내지 않은 응시면 같은 응시로 이어 풂(R-22)
  const { data: attempt } = await supabase
    .from("qz_attempts")
    .select("submitted_at")
    .eq("id", data)
    .maybeSingle();
  if (attempt?.submitted_at) {
    return { message: "막힘: 이미 낸 응시입니다. 한 대회에는 한 번만 응시할 수 있습니다." };
  }
  redirect(`/attempts/${data}`);
}

export type Answer = { question_id: string; shown: number };
export type SubmitResult = { done: boolean; message: string };

export async function submitAnswers(attemptId: string, answers: Answer[]): Promise<SubmitResult> {
  if (!UUID.test(attemptId)) return { done: false, message: "막힘: 응시를 찾을 수 없습니다." };
  const clean = Array.isArray(answers)
    ? answers.filter((a) => UUID.test(String(a?.question_id)) && [1, 2, 3, 4].includes(a?.shown))
    : [];

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_submit_attempt", {
    p_attempt_id: attemptId,
    p_answers: clean.map((a) => ({ question_id: a.question_id, shown: a.shown })),
  });
  if (error) return { done: false, message: dbMessage(error, "실패: 답안을 내지 못했습니다. 다시 눌러 주세요.") };

  const r = data as { is_late: boolean; score: number };
  if (r.is_late) return { done: true, message: "지각: 제한 시간(5분)이 지나 0점으로 기록했습니다." };
  return { done: true, message: `제출: 답안을 냈습니다. 점수는 ${r.score}점입니다.` };
}

export async function recordLeave(attemptId: string): Promise<number | null> {
  if (!UUID.test(attemptId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_record_leave", { p_attempt_id: attemptId });
  if (error) return null;
  return data as number;
}
