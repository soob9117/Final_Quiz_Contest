# report/DRAFT.md를 「보고서 작성 지침」(docs/보고서_작성_지침.pdf) 형식의 HTML과 PDF로 바꾼다.
# Python 표준 기능과 Edge(인쇄), pdftotext(목차 쪽 번호 계산)만 쓴다.
#
# 쓰는 법
#   python report/build_report.py         → report/report.html (미리보기)
#   python report/build_report.py --pdf   → report/report.html과 report/1995_보고서.pdf
#
# DRAFT.md에서 쓰는 약속
#   - 「## 표지」 앞의 초안 안내와 「## 부록 2」부터 끝은 뺀다
#   - 표 바로 위 「표: 라벨 제목」 줄 → 표 위에 「표 n. 제목」(지침 3.8절)
#   - 그림 「![라벨|제목](경로)」 → 그림 아래에 「그림 n. 제목」(지침 3.8절)
#   - 본문의 {표:라벨}, {그림:라벨} → 「표 n」, 「그림 n」
#   - mermaid 코드 블록은 뺀다(같은 그림을 figures/의 이미지로 넣음)
#   - 「(빈 칸」「(초안」으로 시작하는 문단은 노란 바탕(PDF 전에 지울 곳)
import html
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE / "DRAFT.md"
OUT_HTML = HERE / "report.html"
OUT_PDF = HERE / "1995_보고서.pdf"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
FRONT_PAGES = 2  # 표지 1쪽 + 목차 1쪽(로마 숫자 i, ii)

LABELS = {}  # 라벨 → "표 n" / "그림 n"


def inline(t):
    # 줄 안의 글꼴(코드, 굵게, 링크, 참조)을 HTML로 바꿈. 낫표 「」는 겹따옴표로(지침 3.14절)
    parts = re.split(r"(`[^`]*`)", t)
    out = []
    for p in parts:
        if p.startswith("`") and p.endswith("`") and len(p) >= 2:
            out.append("<code>" + html.escape(p[1:-1]) + "</code>")
            continue
        p = html.escape(p, quote=False)
        p = p.replace("「", "\u201c").replace("」", "\u201d")
        p = re.sub(r"\{(표|그림):([\w-]+)\}", lambda m: LABELS.get(m.group(2), "??" + m.group(2)), p)
        p = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', p)
        p = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", p)
        out.append(p)
    return "".join(out)


def plain(t):
    # 목차 쪽 번호 찾기용 글자(태그·공백 없음)
    return re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", html.unescape(inline(t))))


def split_row(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def collect_labels(lines):
    t = f = 0
    for l in lines:
        m = re.match(r"^표: ([\w-]+) ", l.strip())
        if m:
            t += 1
            LABELS[m.group(1)] = f"표 {t}"
        m = re.match(r"^!\[([\w-]+)\|", l.strip())
        if m:
            f += 1
            LABELS[m.group(1)] = f"그림 {f}"


def convert(lines):
    body, toc = [], []
    i, n = 0, len(lines)
    para = []
    caption = None

    def flush():
        if para:
            text = " ".join(para)
            cls = ' class="todo"' if text.startswith(("(빈 칸", "(초안")) else ""
            body.append(f"<p{cls}>{inline(text)}</p>")
            para.clear()

    while i < n:
        line = lines[i]
        s = line.strip()
        if s.startswith("```"):
            flush()
            lang = s[3:].strip()
            i += 1
            code = []
            while i < n and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            i += 1
            if lang != "mermaid":
                body.append("<pre>" + html.escape("\n".join(code)) + "</pre>")
            continue
        m = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m:
            flush()
            level, text = len(m.group(1)), m.group(2)
            hid = f"h{len(toc)}"
            toc.append((level, hid, text))
            if level == 2:
                body.append('</section><section class="chapter">')
            body.append(f'<h{level} id="{hid}">{inline(text)}</h{level}>')
            i += 1
            continue
        if s == "---":
            flush()
            i += 1
            continue
        m = re.match(r"^표: ([\w-]+) (.+)$", s)
        if m:
            flush()
            caption = f"{LABELS[m.group(1)]}. {inline(m.group(2))}"
            i += 1
            continue
        m = re.match(r"^!\[([\w-]+)\|([^\]]*)\]\(([^)]+)\)$", s)
        if m:
            flush()
            body.append(f'<figure><img src="{m.group(3)}" alt="">'
                        f"<figcaption>{LABELS[m.group(1)]}. {inline(m.group(2))}</figcaption></figure>")
            i += 1
            continue
        if s.startswith("|") and i + 1 < n and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            flush()
            head = split_row(s)
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            cap = f"<caption>{caption}</caption>" if caption else ""
            caption = None
            t = [f"<table>{cap}<thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"]
            for r in rows:
                t.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table>")
            body.append("".join(t))
            continue
        if s.startswith(">"):
            flush()
            q = []
            while i < n and lines[i].strip().startswith(">"):
                q.append(lines[i].strip()[1:].strip())
                i += 1
            body.append("<blockquote>" + "<br>".join(inline(x) for x in q) + "</blockquote>")
            continue
        if re.match(r"^\s*(-|\d+\.)\s+", line):
            flush()
            stack = []
            while i < n and re.match(r"^\s*(-|\d+\.)\s+", lines[i]):
                mm = re.match(r"^(\s*)(-|\d+\.)\s+(.*)$", lines[i])
                depth = len(mm.group(1)) // 2
                tag = "ul" if mm.group(2) == "-" else "ol"
                while len(stack) > depth + 1:
                    body.append(f"</li></{stack.pop()}>")
                if len(stack) < depth + 1:
                    body.append(f"<{tag}><li>")
                    stack.append(tag)
                else:
                    body.append("</li><li>")
                body.append(inline(mm.group(3)))
                i += 1
            while stack:
                body.append(f"</li></{stack.pop()}>")
            continue
        if s == "":
            flush()
        else:
            para.append(s)
        i += 1
    flush()
    return body, toc


CSS = """
@page { size: A4; margin: 25mm 22mm 22mm 22mm; }
@page cover { counter-increment: page 0; }
@page toc { counter-increment: page 0; @bottom-center { content: "ii"; font-size: 9pt; } }
@page main { @top-center { content: counter(page); font-size: 9pt; } }
.cover { page: cover; }
.toc { page: toc; }
.main { page: main; }
body { font-family: "Malgun Gothic", sans-serif; font-size: 10.5pt; line-height: 1.65; color: #111; }
.cover { height: 230mm; display: flex; flex-direction: column; justify-content: center; text-align: center; }
.cover h1 { font-size: 22pt; margin-bottom: 30mm; }
.cover table { width: auto; margin: 0 auto; font-size: 12pt; border: none; }
.cover td { border: none; padding: 2mm 4mm; text-align: left; }
.toc h2 { text-align: center; border: none; }
.toc ul { list-style: none; padding-left: 0; }
.toc li { display: flex; margin: 1.2mm 0; }
.toc li .t { flex: 1; overflow: hidden; white-space: nowrap; }
.toc li .t::after { content: " ............................................................................................................................................"; color: #888; }
.toc li .p { width: 2.5em; text-align: right; }
.toc .lv3 { padding-left: 1.5em; } .toc .lv4 { padding-left: 3em; font-size: 9.5pt; }
.toc a { color: #111; text-decoration: none; }
.chapter { break-before: page; }
.chapter:first-child { break-before: auto; }
h2 { font-size: 15pt; margin-top: 0; }
h3 { font-size: 12.5pt; margin-top: 1.4em; }
h4 { font-size: 11pt; margin-top: 1.2em; }
h2, h3, h4 { break-after: avoid; }
p { text-indent: 1em; margin: 0.5em 0; }
td p, li p { text-indent: 0; }
table { border-collapse: collapse; width: 100%; margin: 0.8em 0 1.2em; font-size: 8.8pt;
        border-top: 3px double #222; border-bottom: 3px double #222; }
caption { caption-side: top; font-size: 9.5pt; font-weight: bold; padding-bottom: 1.5mm; }
th, td { border: 1px solid #999; padding: 3px 5px; vertical-align: top; word-break: break-all; }
th { background: #eee; }
tr { break-inside: avoid; }
code { font-family: Consolas, monospace; font-size: 0.92em; background: #f3f3f3; padding: 0 2px; word-break: break-all; }
pre { font-family: Consolas, monospace; font-size: 8.5pt; background: #f6f6f6; border: 1px solid #ddd; padding: 6px; white-space: pre-wrap; word-break: break-all; }
blockquote { border-left: 3px solid #aaa; margin: 0.6em 0; padding: 0.2em 0.8em; color: #333; }
figure { margin: 1em 0; text-align: center; break-inside: avoid; }
figure img { max-width: 100%; max-height: 150mm; border: 1px solid #ccc; }
figcaption { font-size: 9.5pt; font-weight: bold; margin-top: 1.5mm; }
p.todo { background: #fff3a0; }
a { color: #114; }
"""


def build_html(pages=None):
    lines = SRC.read_text(encoding="utf-8").splitlines()
    start = next(k for k, l in enumerate(lines) if l.strip() == "## 표지")
    end = next((k for k, l in enumerate(lines) if l.startswith("## 부록 2")), len(lines))
    cover_end = next(k for k in range(start + 1, end) if lines[k].startswith("## "))
    cover = []
    for l in lines[start + 1:cover_end]:
        m = re.match(r"^- (.+?):\s*(.*)$", l.strip())
        if m:
            cover.append((m.group(1), m.group(2)))
    LABELS.clear()
    collect_labels(lines[cover_end:end])
    body, toc = convert(lines[cover_end:end])
    title = dict(cover).get("제목", "보고서")
    rows = "".join(f"<tr><td>{html.escape(k)}</td><td>{inline(v)}</td></tr>" for k, v in cover if k != "제목")
    items = []
    for idx, (lv, hid, t) in enumerate(toc):
        p = pages[idx] if pages and pages[idx] else ""
        items.append(f'<li class="lv{lv}"><span class="t"><a href="#{hid}">{inline(t)}</a></span><span class="p">{p}</span></li>')
    page = f"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>{html.escape(title)}</title><style>{CSS}</style></head><body>
<section class="cover"><h1>{inline(title)}</h1><table>{rows}</table></section>
<section class="toc"><h2>목차</h2><ul>{''.join(items)}</ul></section>
<div class="main"><section class="chapter">
{chr(10).join(body)}
</section></div>
</body></html>"""
    page = page.replace('<section class="chapter">\n</section><section class="chapter">', '<section class="chapter">', 1)
    OUT_HTML.write_text(page, encoding="utf-8")
    return toc


def print_pdf(target):
    # Edge는 실행 파일이 먼저 끝나고 PDF를 나중에 쓰므로, 파일 크기가 멈출 때까지 기다림
    if target.exists():
        target.unlink()
    prof = tempfile.mkdtemp(prefix="edge-")
    subprocess.run([EDGE, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    f"--user-data-dir={prof}", f"--print-to-pdf={target}", OUT_HTML.resolve().as_uri()],
                   capture_output=True)
    last = -1
    for _ in range(60):
        time.sleep(1)
        if target.exists() and target.stat().st_size == last and last > 0:
            return
        last = target.stat().st_size if target.exists() else -1
    sys.exit("PDF를 만들지 못함")


def find_pages(pdf, toc):
    # pdftotext로 쪽마다 글자를 뽑아, 제목이 처음 나오는 쪽을 본문 쪽 번호로 바꿈
    txt = subprocess.run(["pdftotext", "-enc", "UTF-8", str(pdf), "-"], capture_output=True).stdout.decode("utf-8")
    pages = [re.sub(r"\s+", "", p) for p in txt.split("\f")]
    result, cur = [], FRONT_PAGES
    for _, _, t in toc:
        key = plain(t)[:14]
        found = None
        for k in range(cur, len(pages)):
            if key in pages[k]:
                found = k
                break
        if found is None:
            result.append("")
            continue
        cur = found
        result.append(str(found - FRONT_PAGES + 1))
    return result, len(pages) - 1


def main():
    toc = build_html()
    print(f"만듦: {OUT_HTML} (제목 {len(toc)}개, 표 {sum(v.startswith('표') for v in LABELS.values())}개, "
          f"그림 {sum(v.startswith('그림') for v in LABELS.values())}개)")
    if "--pdf" in sys.argv:
        tmp = Path(tempfile.mkdtemp()) / "pass1.pdf"
        print_pdf(tmp)
        pages, total = find_pages(tmp, toc)
        build_html(pages)
        print_pdf(OUT_PDF)
        missing = [t for (_, _, t), p in zip(toc, pages) if not p]
        print(f"만듦: {OUT_PDF} (모두 {total}쪽, 목차 쪽 번호를 못 찾은 제목 {len(missing)}개 {missing})")


if __name__ == "__main__":
    main()
