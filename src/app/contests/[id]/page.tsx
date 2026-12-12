// /contests/[id]: 대회 화면(DESIGN 7장)
// 모두가 보는 부분: 제목, 시작·종료 시각, 상태, 순위표(P7-5·6)
// 이 대회를 연 출제자에게만: 자료·문항 넣기와 초안 승인(P7-2, SetterPanel)
// 응시자의 응시 시작·내 답안(P7-3·4)은 다음 단계에서 붙임
// - 외부인도 볼 수 있음(공고 2.1절, 2.6.1항). 문항 본문은 보이지 않음(D-12)
import Link from "next/link";
import { notFound } from "next/navigation";
import Leaderboard from "@/components/Leaderboard";
import { createClient } from "@/lib/supabase/server";
import { contestStatus, formatKst } from "@/lib/time";
import { getViewer } from "@/lib/viewer";
import SetterPanel, { type SetterQuestion } from "./SetterPanel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ContestPage({ params }: PageProps<"/contests/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: contest } = await supabase
    .from("qz_contests")
    .select("id, setter_id, title, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();
  if (!contest) notFound();

  const status = contestStatus(contest.starts_at, contest.ends_at);

  // 이 대회를 연 출제자인지 화면에서 고름. 자료·문항은 RLS와 RPC가 출제자 본인에게만 돌려줌
  const viewer = await getViewer();
  const isOwner = viewer?.profile?.role === "setter" && viewer.userId === contest.setter_id;
  let setterData: { source: string; questions: SetterQuestion[]; error: boolean } | null = null;
  if (isOwner) {
    const [{ data: src, error: srcError }, { data: qs, error: qError }] = await Promise.all([
      supabase.from("qz_contest_sources").select("source_text").eq("contest_id", contest.id).maybeSingle(),
      supabase.rpc("qz_setter_questions", { p_contest_id: contest.id }),
    ]);
    setterData = {
      source: src?.source_text ?? "",
      questions: (qs ?? []) as SetterQuestion[],
      error: Boolean(srcError || qError),
    };
  }

  return (
    <>
      <h1>{contest.title}</h1>
      <dl className="contest-info">
        <dt>상태</dt>
        <dd>{status}</dd>
        <dt>시작 시각(한국 시각)</dt>
        <dd>{formatKst(contest.starts_at)}</dd>
        <dt>종료 시각(한국 시각)</dt>
        <dd>{formatKst(contest.ends_at)}</dd>
      </dl>

      {setterData &&
        (setterData.error ? (
          <p>자료와 문항을 불러오지 못했습니다. 화면을 새로 고쳐 주세요.</p>
        ) : (
          <SetterPanel
            contestId={contest.id}
            savedSource={setterData.source}
            questions={setterData.questions}
            started={status !== "시작 전"}
          />
        ))}

      <section aria-labelledby="leaderboard-title">
        <h2 id="leaderboard-title">순위표</h2>
        <p>제한 시간 안에 제출한 응시만 보입니다. 점수가 같으면 풀이 시간이 짧은 쪽이 앞섭니다.</p>
        <Leaderboard contestId={contest.id} />
      </section>

      <p>
        <Link href="/">첫 화면으로</Link>
      </p>
    </>
  );
}
