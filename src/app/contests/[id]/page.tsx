// /contests/[id]: 대회 화면(DESIGN 7장)
// 모두가 보는 부분: 제목, 시작·종료 시각, 상태, 순위표(P7-5·6)
// 출제자의 문항 넣기(P7-2), 응시자의 응시 시작·내 답안(P7-3·4)은 다음 단계에서 붙임
// - 외부인도 볼 수 있음(공고 2.1절, 2.6.1항). 문항 본문은 보이지 않음(D-12)
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import Leaderboard from "@/components/Leaderboard";
import { createClient } from "@/lib/supabase/server";
import { contestStatus, formatKst } from "@/lib/time";

export const instant = false;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ContestPage({ params }: PageProps<"/contests/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: contest } = await supabase
    .from("qz_contests")
    .select("id, title, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();
  if (!contest) notFound();

  await io();
  const status = contestStatus(contest.starts_at, contest.ends_at);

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
