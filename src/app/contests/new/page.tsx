// /contests/new: 대회 개최 화면(출제자만, DESIGN 7장)
// - 로그인하지 않았으면 /login으로, 역할이 없으면 /onboarding으로 보냄
// - 응시자에게는 양식 대신 「막힘」 안내를 보임(공고 2.4절의 숨김). 서버 액션도 다시 확인함
// - instant = false: 양식 표지를 처음 HTML에 바로 넣음(/login과 같은 까닭)
import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import ContestForm from "./ContestForm";

export const instant = false;

export default async function NewContestPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/contests/new");
  if (!viewer.profile) redirect("/onboarding");

  return (
    <>
      <h1>대회 열기</h1>
      {viewer.profile.role === "setter" ? (
        <ContestForm />
      ) : (
        <p data-testid="result" role="status">
          막힘: 출제자만 대회를 열 수 있습니다.
        </p>
      )}
      <p>
        <Link href="/">첫 화면으로</Link>
      </p>
    </>
  );
}
