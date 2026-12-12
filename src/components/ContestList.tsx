// 첫 화면의 대회 목록(공고 2.6.1항, PRD R-66, R-67, R-69)
// - 시작 전·진행 중·끝난 대회를 모두, 쪽 나누기나 개수 제한 없이 보임
// - 외부인(anon)도 qz_contests를 읽을 수 있음(DESIGN 4.2절). 보여 주는 열은 제목과 시각뿐
import Link from "next/link";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { contestStatus, formatKst } from "@/lib/time";

export default async function ContestList() {
  const supabase = await createClient();
  const { data: contests, error } = await supabase
    .from("qz_contests")
    .select("id, title, starts_at, ends_at")
    .order("starts_at", { ascending: false });

  if (error) return <p>대회 목록을 불러오지 못했습니다.</p>;
  if (!contests || contests.length === 0) return <p>아직 열린 대회가 없습니다.</p>;

  // 상태 표시에 쓰는 지금 시각은 요청마다 새로 읽음(Cache Components 규칙)
  await io();

  return (
    <ul className="contest-list">
      {contests.map((c) => (
        <li key={c.id}>
          <Link data-testid="contest-link" href={`/contests/${c.id}`}>
            {c.title}
          </Link>{" "}
          <span>
            ({contestStatus(c.starts_at, c.ends_at)}) 시작 {formatKst(c.starts_at)}, 종료{" "}
            {formatKst(c.ends_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}
