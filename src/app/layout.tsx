import type { Metadata } from "next";
import Footer from "@/components/Footer";
import LogoutBar from "@/components/LogoutBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "공정한 퀴즈 대회",
  description: "출제자가 대회를 열고 응시자가 제한 시간 안에 문항을 푸는 퀴즈 대회 앱",
};

// 모든 화면의 공통 틀: 본문 위에 로그아웃 단추(로그인했을 때만), 아래에 바닥글(build-sha, submitter)을 둠
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>
        <LogoutBar />
        <main className="site-main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
