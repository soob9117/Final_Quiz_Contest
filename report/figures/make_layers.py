# 보고서 2.3절 그림(두 겹으로 막는 구조)을 SVG로 만든다. 내용은 DRAFT 2.3절의 mermaid 그림과 같다.
import sys

out = sys.argv[1]
F = "font-family='Malgun Gothic, sans-serif'"
W, H = 1180, 360

boxes = [
    # (x, y, 너비, 높이, 배경색, 줄 목록)
    (40, 60, 300, 150, "#f2f2f2", ["브라우저", "(로그인 쿠키, publishable 키)"]),
    (440, 60, 300, 150, "#e8f0fb", ["첫째 겹: Next.js 서버", "로그인·역할·입력 검사,", "필요한 값만 골라 보냄", "(강의 7장 방식)"]),
    (840, 60, 300, 150, "#fff6dc", ["둘째 겹: Supabase DB", "grant · RLS 정책 ·", "RPC(security definer) · 트리거", "(강의 8장 방식)"]),
]

svg = [f"<svg xmlns='http://www.w3.org/2000/svg' width='{W}' height='{H}' viewBox='0 0 {W} {H}'>",
       "<defs><marker id='a' markerWidth='10' markerHeight='10' refX='9' refY='5' orient='auto'>"
       "<path d='M0,0 L10,5 L0,10 z' fill='#333'/></marker></defs>",
       "<rect width='100%' height='100%' fill='white'/>"]

for x, y, w, h, fill, lines in boxes:
    svg.append(f"<rect x='{x}' y='{y}' width='{w}' height='{h}' rx='8' fill='{fill}' stroke='#333' stroke-width='1.6'/>")
    top = y + h / 2 - (len(lines) - 1) * 14
    for i, t in enumerate(lines):
        weight = "bold" if i == 0 else "normal"
        svg.append(f"<text x='{x + w / 2}' y='{top + i * 28 + 5}' {F} font-size='16' font-weight='{weight}' text-anchor='middle'>{t}</text>")

# 실선 화살표 2개(정상 경로)
svg.append("<line x1='340' y1='135' x2='436' y2='135' stroke='#333' stroke-width='2' marker-end='url(#a)'/>")
svg.append(f"<text x='390' y='108' {F} font-size='13' text-anchor='middle'>화면 요청,</text>")
svg.append(f"<text x='390' y='124' {F} font-size='13' text-anchor='middle'>서버 액션</text>")
svg.append("<line x1='740' y1='135' x2='836' y2='135' stroke='#333' stroke-width='2' marker-end='url(#a)'/>")
svg.append(f"<text x='790' y='108' {F} font-size='13' text-anchor='middle'>그 사용자의</text>")
svg.append(f"<text x='790' y='124' {F} font-size='13' text-anchor='middle'>세션으로 요청</text>")

# 점선 화살표(공격 가정: 첫째 겹을 건너뛰고 REST 직접 호출)
svg.append("<polyline points='190,210 190,290 990,290 990,214' fill='none' stroke='#b00' stroke-width='2' "
           "stroke-dasharray='8,6' marker-end='url(#a)'/>")
svg.append(f"<text x='590' y='282' {F} font-size='14' fill='#b00' text-anchor='middle'>"
           "REST 직접 호출(공격 가정): 첫째 겹을 건너뛰므로 둘째 겹만으로도 규칙을 지켜야 함</text>")
svg.append(f"<text x='40' y='338' {F} font-size='13' fill='#333'>"
           "실선은 앱 화면을 거치는 정상 경로, 빨간 점선은 공개된 publishable 키로 DB REST 주소를 직접 부르는 공격 경로</text>")
svg.append("</svg>")
open(out, "w", encoding="utf-8").write("\n".join(svg))
print("ok")
