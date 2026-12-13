// /contests/[id]: 대회 화면(DESIGN 7장)
// 모두가 보는 부분: 제목, 시작·종료 시각, 상태, 순위표(P7-5·6)
// 이 대회를 연 출제자에게만: 자료·문항 넣기와 초안 승인(P7-2, SetterPanel), 응시 목록(P7-3, leave-count)
// 응시자에게만: 응시 시작(start-attempt) 또는 이어 풀기 링크(P7-3), 제출 뒤 내 답안(P7-4, my-answers)
// - 외부인도 볼 수 있음(공고 2.1절, 2.6.1항). 문항 본문은 보이지 않음(D-12)
import Link from "next/link";
import { notFound } from "next/navigation";
import Leaderboard from "@/components/Leaderboard";
import { createClient } from "@/lib/supabase/server";
import { contestStatus, formatKst } from "@/lib/time";
import { getViewer } from "@/lib/viewer";
import MyAnswers from "./MyAnswers";
import SetterPanel, { type SetterQuestion } from "./SetterPanel";
import StartAttempt from "./StartAttempt";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// 이 화면의 서버 액션(AI 초안)은 OpenRouter를 20초까지 기다림. 함수가 그보다 먼저 끊기지 않게 30초로 둠(12/13 리뷰 R6)
export const maxDuration = 30;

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
  let setterData: { source: string; questions: SetterQuestion[]; attempts: AttemptRow[]; error: boolean } | null =
    null;
  if (isOwner) {
    const [{ data: src, error: srcError }, { data: qs, error: qError }, { data: at, error: aError }] =
      await Promise.all([
        supabase.from("qz_contest_sources").select("source_text").eq("contest_id", contest.id).maybeSingle(),
        supabase.rpc("qz_setter_questions", { p_contest_id: contest.id }),
        supabase.rpc("qz_list_attempts", { p_contest_id: contest.id }),
      ]);
    setterData = {
      source: src?.source_text ?? "",
      questions: (qs ?? []) as SetterQuestion[],
      attempts: (at ?? []) as AttemptRow[],
      error: Boolean(srcError || qError || aError),
    };
  }

  // 응시자: 자기 응시가 있는지(RLS로 자기 행만 읽음). 있으면 이어 풀기, 없으면 진행 중일 때만 응시 시작
  let myAttempt: { id: string; submitted_at: string | null } | null = null;
  const isPlayer = viewer?.profile?.role === "player";
  if (isPlayer) {
    const { data } = await supabase
      .from("qz_attempts")
      .select("id, submitted_at")
      .eq("contest_id", contest.id)
      .eq("player_id", viewer.userId)
      .maybeSingle();
    myAttempt = data;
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

      {setterData && !setterData.error && <AttemptList rows={setterData.attempts} />}

      {isPlayer && (
        <section aria-labelledby="attempt-title">
          <h2 id="attempt-title">응시</h2>
          {myAttempt ? (
            myAttempt.submitted_at ? (
              <>
                <p>이 대회에 이미 답안을 냈습니다. 한 대회에는 한 번만 응시할 수 있습니다.</p>
                <MyAnswers contestId={contest.id} endsAt={contest.ends_at} />
              </>
            ) : (
              <p>
                응시를 시작했고 아직 내지 않았습니다. <Link href={`/attempts/${myAttempt.id}`}>이어 풀기</Link>
              </p>
            )
          ) : status === "진행 중" ? (
            <StartAttempt contestId={contest.id} />
          ) : (
            <p>
              {status === "시작 전"
                ? "아직 시작하지 않은 대회입니다. 시작 시각부터 응시할 수 있습니다."
                : "끝난 대회라 응시를 시작할 수 없습니다."}
            </p>
          )}
        </section>
      )}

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

type AttemptRow = {
  display_name: string;
  started_at: string;
  submitted: boolean;
  is_late: boolean | null;
  score: number | null;
  leave_count: number;
};

// 출제자의 응시 목록(공고 2.2절 8번, 2.6.1항, D-14). 이메일은 보이지 않음
function AttemptList({ rows }: { rows: AttemptRow[] }) {
  return (
    <section aria-labelledby="attempt-list-title">
      <h2 id="attempt-list-title">응시 목록</h2>
      {rows.length === 0 ? (
        <p>아직 응시가 없습니다.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>이름</th>
              <th>시작 시각(한국 시각)</th>
              <th>제출</th>
              <th>점수</th>
              <th>화면 이탈 횟수</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{r.display_name}</td>
                <td>{formatKst(r.started_at)}</td>
                <td>{r.submitted ? (r.is_late ? "지각 제출" : "제출") : "제출 전"}</td>
                <td>{r.score ?? "-"}</td>
                <td data-testid="leave-count">{r.leave_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
