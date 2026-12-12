// 로그인 뒤 이동할 주소 검사: 이 사이트 안의 경로만 허용함(열린 리디렉션 막기)
// - "/"로 시작하는 경로만 받음
// - "//evil.com", "/\evil.com"처럼 브라우저가 바깥 주소로 읽는 모양은 거절함
// - 그 밖에는 모두 "/"로 보냄
export function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  // 제어 문자(줄바꿈, 탭 등)가 섞인 값은 거절함
  if (/[\u0000-\u001f\u007f]/.test(value)) return "/";

  // 마지막 확인: 임의의 기준 주소로 풀었을 때 출처가 바뀌지 않아야 함
  const base = "http://same.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin !== base) return "/";
    const out = url.pathname + url.search + url.hash;
    // 정리한 결과도 다시 검사함: "/.//evil.com"은 "." 정리 뒤 "//evil.com"이 됨(사례 1, A-84)
    if (out.startsWith("//") || out.startsWith("/\\")) return "/";
    return out;
  } catch {
    return "/";
  }
}
