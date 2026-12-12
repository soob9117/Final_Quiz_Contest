// 시각 입력 해석과 한국 시각 표시(DESIGN 2.3절, PRD R-86)
// Vercel 서버는 UTC이므로, 오프셋 없는 글을 new Date()로 그대로 읽지 않음(9시간 어긋남)

const NO_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

// contest-starts·contest-ends 칸의 값을 ISO 시각(UTC)으로 바꿈. 형식이 틀리면 null
// - 2026-12-15T09:00, 2026-12-15T09:00:00 → 한국 시각(+09:00)으로 해석
// - 2026-12-15T09:00:00+09:00처럼 오프셋이 있으면 그대로
export function parseKstInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  let withOffset: string;
  if (NO_OFFSET.test(v)) {
    withOffset = v.length === 16 ? `${v}:00+09:00` : `${v}+09:00`;
  } else if (WITH_OFFSET.test(v)) {
    withOffset = v;
  } else {
    return null;
  }
  const date = new Date(withOffset);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

const KST = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// DB 시각을 「2026-12-15 09:00」 꼴의 한국 시각 글로 보임
export function formatKst(iso: string): string {
  const parts = Object.fromEntries(
    KST.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

// 화면에 보이는 대회 상태(표시용). 시작·종료 판단은 DB의 now()로 함(DESIGN 2.4절)
// 서버 컴포넌트에서는 await io() 뒤에 불러야 함(요청마다 지금 시각을 새로 읽음)
export function contestStatus(startsAt: string, endsAt: string): string {
  const now = Date.now();
  if (now < new Date(startsAt).getTime()) return "시작 전";
  if (now < new Date(endsAt).getTime()) return "진행 중";
  return "끝남";
}
