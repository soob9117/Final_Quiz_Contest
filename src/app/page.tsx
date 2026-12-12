// 첫 화면
// 대회 목록은 대회 개최(P7) 뒤에 채움. 로그인 부품은 AuthBox(P6)
// 로그인 상태(쿠키)를 읽는 부분은 Suspense 안에 둠(Cache Components 규칙)
import { Suspense } from "react";
import AuthBox from "@/components/AuthBox";

export default function Home() {
  return (
    <>
      <h1>공정한 퀴즈 대회</h1>
      <p>출제자가 대회를 열고, 응시자는 제한 시간 5분 안에 문항을 풉니다.</p>

      <Suspense fallback={<p>로그인 상태를 확인하는 중…</p>}>
        <AuthBox />
      </Suspense>

      <section aria-labelledby="contest-list-title">
        <h2 id="contest-list-title">대회 목록</h2>
        <p>아직 열린 대회가 없습니다.</p>
      </section>
    </>
  );
}
