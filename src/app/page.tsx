// 첫 화면: 로그인 칸(AuthBox), 출제자의 대회 열기 링크(contest-new), 대회 목록(contest-link)
// Suspense를 쓰지 않아 로그인 부품과 목록이 처음 HTML에 바로 들어감(P6 규칙 리뷰 지적 2)
import Link from "next/link";
import AuthBox from "@/components/AuthBox";
import ContestList from "@/components/ContestList";
import { getViewer } from "@/lib/viewer";

export default async function Home() {
  const viewer = await getViewer();
  const isSetter = viewer?.profile?.role === "setter";

  return (
    <>
      <h1>공정한 퀴즈 대회</h1>
      <p>출제자가 대회를 열고, 응시자는 제한 시간 5분 안에 문항을 풉니다.</p>

      <AuthBox />

      <section aria-labelledby="contest-list-title">
        <h2 id="contest-list-title">대회 목록</h2>
        {isSetter && (
          <p>
            <Link data-testid="contest-new" href="/contests/new">
              대회 열기
            </Link>
          </p>
        )}
        <ContestList />
      </section>
    </>
  );
}
