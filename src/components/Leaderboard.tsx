// 대회 화면의 순위표(공고 2.3절 4번, 2.6.8항, PRD R-45~R-47, R-82)
// - qz_leaderboard RPC가 제한 시간 안에 낸 응시만, 순위·이름·점수·풀이 시간만 돌려줌(이메일·uid 없음)
// - 외부인(anon)도 실행할 수 있음. 동점이면 같은 순위, 다음 순위는 건너뜀(DB의 rank())
// - rank, score, elapsed 칸에는 숫자만 씀(「3점」처럼 단위를 붙이지 않음)
import { createClient } from "@/lib/supabase/server";

type Row = { rank: number; name: string; score: number; elapsed: number };

export default async function Leaderboard({ contestId }: { contestId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_leaderboard", { p_contest_id: contestId });

  if (error) return <p>순위표를 불러오지 못했습니다.</p>;
  const rows = (data ?? []) as Row[];
  if (rows.length === 0) return <p>아직 제한 시간 안에 제출한 응시가 없습니다.</p>;

  return (
    <table className="leaderboard">
      <thead>
        <tr>
          <th scope="col">순위</th>
          <th scope="col">이름</th>
          <th scope="col">점수</th>
          <th scope="col">풀이 시간(초)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} data-testid="leaderboard-row">
            <td data-testid="rank">{Number(r.rank)}</td>
            <td data-testid="name">{r.name}</td>
            <td data-testid="score">{Number(r.score)}</td>
            <td data-testid="elapsed">{Number(r.elapsed)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
