// 대회 화면(응시자)의 내 답안(공고 2.2절 9·10번, 2.6.7항, DESIGN 7.3절)
// - RPC qz_my_answers가 자기 응시만, 정답 공개(종료 + 5분) 전에는 정답·맞음 여부 없이 돌려줌
// - 문항 본문은 my-answer-row 밖(바로 위)에 둠. 공개 전에는 행 안에 「정답」「오답」「맞음」「틀림」 같은 글이 없음(R-80)
// - 공개 안내 글도 행 밖에 둠
import { createClient } from "@/lib/supabase/server";
import { formatKst } from "@/lib/time";

type Row = {
  position: number;
  body: string;
  my_choice: string | null;
  correct_choice?: string;
  is_correct?: boolean;
};

type Result = { score: number | null; is_late: boolean | null; revealed: boolean; rows: Row[] };

export default async function MyAnswers({ contestId, endsAt }: { contestId: string; endsAt: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_my_answers", { p_contest_id: contestId });
  if (error || !data) return <p>내 답안을 불러오지 못했습니다. 화면을 새로 고쳐 주세요.</p>;
  const r = data as Result;
  const revealAt = formatKst(new Date(new Date(endsAt).getTime() + 5 * 60 * 1000).toISOString());

  return (
    <section data-testid="my-answers" aria-labelledby="my-answers-title">
      <h3 id="my-answers-title">내 답안</h3>
      <p>
        점수 <span data-testid="my-score">{r.score ?? 0}</span>점
        {r.is_late ? " (제한 시간이 지나 낸 지각 제출이라 0점입니다)" : ""}
      </p>
      {!r.revealed && <p>정답은 종료 시각 5분 뒤({revealAt}, 한국 시각)에 공개됩니다.</p>}
      <ol>
        {r.rows.map((row) => (
          <li key={row.position}>
            <p>{row.body}</p>
            <div data-testid="my-answer-row">
              <p>
                내가 고른 답: <span data-testid="my-choice">{row.my_choice ?? "(고르지 않음)"}</span>
              </p>
              {r.revealed && (
                <p>
                  정답: <span data-testid="correct-choice">{row.correct_choice}</span> ·{" "}
                  {row.is_correct ? "맞음" : "틀림"}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
