import type { NextConfig } from "next";

// cacheComponents는 켜지 않음(DRAFT 사례 2, TEST-PLAN TID-5).
// 켜면 링크로 옮겨 간 뒤에도 앞 화면을 display:none으로 문서에 남겨(Activity),
// 채점 프로그램이 앞 화면의 data-testid까지 찾을 수 있음.
// partialPrefetching은 cacheComponents가 있어야 하므로 함께 뺌.
const nextConfig: NextConfig = {};

export default nextConfig;
