// /attempts/[id]: 응시 화면(그 응시자만, DESIGN 7장)
// - 문항·선택지는 RPC qz_get_attempt가 섞은 순서로 돌려줌(정답은 돌려주지 않음)
// - 제출 전이면 300초나 대회 종료 시각이 지나도 문항을 보이고 제출을 받음(공고 2.2절 5번)
// - 제출한 응시면 문항 없이 결과와 대회 화면 링크만 보임
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import AttemptForm, { type AttemptQuestion } from "./AttemptForm";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AttemptData = {
  attempt_id: string;
  contest_id: string;
  title: string;
  submitted: boolean;
  is_late?: boolean;
  now?: string;
  deadline?: string;
  leave_count?: number;
  questions?: AttemptQuestion[];
};

export default async function AttemptPage({ params }: PageProps<"/attempts/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=/attempts/${id}`);
  if (!viewer.profile) redirect("/onboarding");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_get_attempt", { p_attempt_id: id });
  if (error || !data) {
    return (
      <>
        <h1>응시 화면</h1>
        <p data-testid="result" role="status">
          {error?.message.startsWith("막힘") ? error.message : "막힘: 이 응시를 열 수 없습니다."}
        </p>
        <p>
          <Link href="/">첫 화면으로</Link>
        </p>
      </>
    );
  }

  const a = data as AttemptData;
  if (a.submitted) {
    return (
      <>
        <h1>{a.title}</h1>
        <p data-testid="result" role="status">
          {a.is_late ? "지각: 이미 낸 응시입니다(제한 시간이 지나 0점)." : "제출: 이미 낸 응시입니다."}
        </p>
        <p>
          <Link href={`/contests/${a.contest_id}`}>대회 화면으로</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1>{a.title}</h1>
      <AttemptForm
        attemptId={a.attempt_id}
        contestId={a.contest_id}
        questions={a.questions ?? []}
        deadline={a.deadline!}
        serverNow={a.now!}
        leaveCount={a.leave_count ?? 0}
      />
    </>
  );
}
