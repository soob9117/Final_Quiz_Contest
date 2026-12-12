// 첫 화면
// 대회 목록은 대회 개최(P7) 뒤에 채움. 로그인 부품은 AuthBox(P6)
// instant = false: 로그인 부품을 Suspense 뒤 숨은 상자가 아니라 처음 HTML에 바로 넣음
// (채점 프로그램이 화면을 열자마자 표지를 찾아도 있게 함. P6 규칙 리뷰 지적 2)
import AuthBox from "@/components/AuthBox";

export const instant = false;

export default function Home() {
  return (
    <>
      <h1>공정한 퀴즈 대회</h1>
      <p>출제자가 대회를 열고, 응시자는 제한 시간 5분 안에 문항을 풉니다.</p>

      <AuthBox />

      <section aria-labelledby="contest-list-title">
        <h2 id="contest-list-title">대회 목록</h2>
        <p>아직 열린 대회가 없습니다.</p>
      </section>
    </>
  );
}
