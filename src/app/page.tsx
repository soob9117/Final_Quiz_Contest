// 첫 화면(로그인하지 않은 상태)
// 대회 목록은 DB(P4)와 대회 개최(P7) 뒤에 채움. 로그인 칸은 P6에서 붙임.
export default function Home() {
  return (
    <>
      <h1>공정한 퀴즈 대회</h1>
      <p>출제자가 대회를 열고, 응시자는 제한 시간 5분 안에 문항을 풉니다.</p>

      <section aria-labelledby="contest-list-title">
        <h2 id="contest-list-title">대회 목록</h2>
        <p>아직 열린 대회가 없습니다.</p>
      </section>
    </>
  );
}
