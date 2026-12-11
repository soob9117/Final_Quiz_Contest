// 모든 화면 아래에 두는 바닥글(공고 2.6.9항, PRD R-84·R-85·D-19)
// - build-sha: 배포한 커밋 번호 앞 7자리
// - submitter: 제출자 학번 끝 4자리와 이름

const SUBMITTER = "1995 황수빈";

export default function Footer() {
  // Vercel이 빌드할 때 넣어 주는 커밋 번호. 빌드 때 값이 화면에 박힘.
  // 로컬 빌드에는 이 값이 없으므로 "local"로 보임.
  const buildSha =
    (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7) || "local";

  return (
    <footer className="site-footer">
      <span>
        커밋 <span data-testid="build-sha">{buildSha}</span>
      </span>
      <span data-testid="submitter">{SUBMITTER}</span>
    </footer>
  );
}
