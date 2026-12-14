# ER 그림(SVG)을 만든다. 내용은 db/schema.sql의 PK·외래 키 11개를 따른다.
import sys

out = sys.argv[1]
W, HEAD, ROW = 320, 34, 24
F = "font-family='Malgun Gothic, sans-serif'"

# (이름, x, y, 너비, 더한 테이블인지, [(열, 표시)])
tables = {
    "A": ("auth.users", 40, 40, 240, False, [("id", "PK")]),
    "P": ("qz_profiles", 40, 300, W, False, [("user_id", "PK, FK"), ("display_name", ""), ("role", ""), ("created_at", "+")]),
    "C": ("qz_contests", 560, 40, W, False, [("id", "PK"), ("setter_id", "FK"), ("title", ""), ("starts_at", ""), ("ends_at", ""), ("created_at", "+")]),
    "S": ("qz_contest_sources", 1100, 40, W, True, [("contest_id", "PK, FK"), ("setter_id", "FK"), ("source_text", ""), ("updated_at", "")]),
    "Q": ("qz_questions", 1100, 330, W, False, [("id", "PK"), ("contest_id", "FK"), ("setter_id", "FK +"), ("body", ""), ("choices", ""),
          ("correct_choice", ""), ("approved", ""), ("criterion", "+"), ("evidence", "+"), ("evidence_source", "+"), ("origin", "+"), ("created_at", "+"), ("approved_at", "+")]),
    "T": ("qz_attempts", 560, 420, W, False, [("id", "PK"), ("contest_id", "FK"), ("player_id", "FK"), ("started_at", ""),
          ("submitted_at", ""), ("score", ""), ("is_late", "+"), ("leave_count", "+")]),
    "AQ": ("qz_attempt_questions", 1100, 760, W, True, [("attempt_id", "PK, FK"), ("question_id", "PK, FK"), ("position", ""), ("choice_order", "")]),
    "R": ("qz_responses", 560, 820, W, False, [("attempt_id", "PK, FK"), ("question_id", "PK, FK"), ("choice", "")]),
}

# (점 목록, 부모 쪽 수, 자식 쪽 수, 가운데 글, 글 위치)
edges = [
    ([(160, 106), (160, 300)], "1", "0..1", "user_id", (170, 210)),
    ([(340, 300), (340, 110), (560, 110)], "1", "0..N", "setter_id", (420, 102)),
    ([(880, 90), (1100, 90)], "1", "0..1", "contest_id", (950, 82)),
    ([(300, 300), (300, 18), (1260, 18), (1260, 40)], "1", "0..N", "setter_id", (700, 12)),
    ([(880, 170), (1030, 170), (1030, 400), (1100, 400)], "1", "0..N", "contest_id", (1036, 290)),
    ([(360, 330), (980, 330), (980, 470), (1100, 470)], "1", "0..N", "setter_id", (560, 322)),
    ([(720, 226), (720, 420)], "1", "0..N", "contest_id", (728, 300)),
    ([(360, 390), (460, 390), (460, 500), (560, 500)], "1", "0..N", "player_id", (466, 450)),
    ([(880, 600), (1040, 600), (1040, 800), (1100, 800)], "1", "0..N", "attempt_id", (1046, 700)),
    ([(1260, 684), (1260, 760)], "1", "0..N", "question_id", (1268, 726)),
    ([(1100, 870), (880, 870)], "1", "0..1", "(attempt_id, question_id)", (905, 890)),
]

def end_label(p, q, text):
    # 선 끝 p에서 q 쪽으로 조금 들어간 곳에 수를 적는다
    dx, dy = (q[0] > p[0]) - (q[0] < p[0]), (q[1] > p[1]) - (q[1] < p[1])
    x, y = p[0] + dx * 14, p[1] + dy * 16
    if dx:  # 가로선이면 선 위에
        y -= 6
    else:   # 세로선이면 선 오른쪽에
        x += 6
        y += 4 if dy > 0 else 4
    anchor = "end" if dx < 0 else "start"
    return f"<text x='{x}' y='{y}' {F} font-size='13' font-weight='bold' fill='#b00' text-anchor='{anchor}'>{text}</text>"

svg = [f"<svg xmlns='http://www.w3.org/2000/svg' width='1480' height='1010' viewBox='0 0 1480 1010'>",
       "<rect width='100%' height='100%' fill='white'/>"]

for pts, pc, cc, label, (lx, ly) in edges:
    d = " ".join(f"{x},{y}" for x, y in pts)
    svg.append(f"<polyline points='{d}' fill='none' stroke='#333' stroke-width='1.6'/>")
    svg.append(end_label(pts[0], pts[1], pc))
    svg.append(end_label(pts[-1], pts[-2], cc))
    svg.append(f"<text x='{lx}' y='{ly}' {F} font-size='12' fill='#225'>{label}</text>")

for name, x, y, w, added, cols in tables.values():
    h = HEAD + ROW * len(cols) + 8
    fill = "#fff6dc" if added else "#e8f0fb"
    svg.append(f"<rect x='{x}' y='{y}' width='{w}' height='{h}' fill='white' stroke='#333' stroke-width='1.6'/>")
    svg.append(f"<rect x='{x}' y='{y}' width='{w}' height='{HEAD}' fill='{fill}' stroke='#333' stroke-width='1.6'/>")
    title = name + (" (+)" if added else "")
    svg.append(f"<text x='{x + 10}' y='{y + 23}' {F} font-size='15' font-weight='bold'>{title}</text>")
    for i, (col, mark) in enumerate(cols):
        cy = y + HEAD + 18 + ROW * i
        svg.append(f"<text x='{x + 10}' y='{cy}' {F} font-size='13'>{col}</text>")
        if mark:
            svg.append(f"<text x='{x + w - 10}' y='{cy}' {F} font-size='12' fill='#555' text-anchor='end'>{mark}</text>")

legend = ["PK 기본 키, FK 외래 키. (+)·+ 는 공고 2.7.3항 목록에 더한 테이블·열",
          "선 끝의 빨간 수는 관계 수(1, 0..1, 0..N). 선 가운데 글은 외래 키 열. 외래 키 11개(db/schema.sql)"]
for i, t in enumerate(legend):
    svg.append(f"<text x='40' y='{965 + i * 20}' {F} font-size='13' fill='#333'>{t}</text>")
svg.append("</svg>")
open(out, "w", encoding="utf-8").write("\n".join(svg))
print("ok", len(edges), "관계")
