# report/DRAFT.md를 인쇄용 HTML(report/report.html)로 바꾼다. Python 표준 기능만 쓴다.
# - 「## 표지」 앞의 초안 안내와 「## 부록 2」부터 끝은 뺀다
# - mermaid 코드 블록은 빼고(같은 그림을 figures/의 이미지로 넣음), 다른 코드 블록은 그대로 보인다
# - 「(빈 칸」「(초안」으로 시작하는 문단은 노란 바탕으로 보여, PDF로 만들기 전에 지울 곳을 알린다
# 쓰는 법: python report/build_report.py  → report/report.html
import html
import re
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE / "DRAFT.md"
OUT = HERE / "report.html"


def inline(t):
    # 줄 안의 글꼴(코드, 굵게, 그림, 링크)을 HTML로 바꿈
    parts = re.split(r"(`[^`]*`)", t)
    out = []
    for p in parts:
        if p.startswith("`") and p.endswith("`") and len(p) >= 2:
            out.append("<code>" + html.escape(p[1:-1]) + "</code>")
            continue
        p = html.escape(p, quote=False)
        p = re.sub(r"!\[([^\]]*)\]\(([^)]+)\)", r'<img src="\2" alt="\1">', p)
        p = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', p)
        p = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", p)
        out.append(p)
    return "".join(out)


def split_row(line):
    cells = line.strip().strip("|").split("|")
    return [c.strip() for c in cells]


def convert(lines):
    body, toc = [], []
    i, n = 0, len(lines)
    para = []

    def flush():
        if para:
            text = " ".join(para)
            cls = ' class="todo"' if text.startswith(("(빈 칸", "(초안")) else ""
            body.append(f"<p{cls}>{inline(text)}</p>")
            para.clear()

    while i < n:
        line = lines[i]
        s = line.strip()
        # 코드 블록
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
        # 제목
        m = re.match(r"^(#{1,4})\s+(.*)$", s)
        if m:
            flush()
            level = len(m.group(1))
            text = m.group(2)
            hid = f"h{len(toc)}"
            if level in (2, 3):
                toc.append((level, hid, text))
            body.append(f'<h{level} id="{hid}">{inline(text)}</h{level}>')
            i += 1
            continue
        # 가로줄
        if s == "---":
            flush()
            i += 1
            continue
        # 그림 한 줄
        m = re.match(r"^!\[([^\]]*)\]\(([^)]+)\)$", s)
        if m:
            flush()
            body.append(f'<figure><img src="{m.group(2)}" alt="{html.escape(m.group(1))}">'
                        f"<figcaption>{inline(m.group(1))}</figcaption></figure>")
            i += 1
            continue
        # 표
        if s.startswith("|") and i + 1 < n and re.match(r"^\|[\s:|-]+\|$", lines[i + 1].strip()):
            flush()
            head = split_row(s)
            i += 2
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            t = ["<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"]
            for r in rows:
                t.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table>")
            body.append("".join(t))
            continue
        # 인용
        if s.startswith(">"):
            flush()
            q = []
            while i < n and lines[i].strip().startswith(">"):
                q.append(lines[i].strip()[1:].strip())
                i += 1
            body.append("<blockquote>" + "<br>".join(inline(x) for x in q) + "</blockquote>")
            continue
        # 목록(들여쓰기 2칸마다 한 단계)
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


def main():
    text = SRC.read_text(encoding="utf-8")
    lines = text.splitlines()
    start = next(k for k, l in enumerate(lines) if l.strip() == "## 표지")
    end = next((k for k, l in enumerate(lines) if l.startswith("## 부록 2")), len(lines))
    cover_end = next(k for k in range(start + 1, end) if lines[k].startswith("## "))
    cover = {}
    for l in lines[start + 1:cover_end]:
        m = re.match(r"^- (.+?):\s*(.*)$", l.strip())
        if m:
            cover[m.group(1)] = m.group(2)
    body, toc = convert(lines[cover_end:end])

    toc_html = "".join(
        f'<li class="lv{lv}"><a href="#{hid}">{inline(t)}</a></li>' for lv, hid, t in toc)
    page = f"""<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8">
<title>{html.escape(cover.get('제목', '보고서'))}</title>
<style>
@page {{ size: A4; margin: 22mm 20mm 20mm 20mm;
  @bottom-center {{ content: counter(page); font-size: 9pt; }} }}
@page :first {{ @bottom-center {{ content: none; }} }}
body {{ font-family: "Malgun Gothic", sans-serif; font-size: 10.5pt; line-height: 1.6; color: #111; }}
.cover {{ height: 240mm; display: flex; flex-direction: column; justify-content: center; text-align: center; page-break-after: always; }}
.cover h1 {{ font-size: 24pt; margin-bottom: 40mm; }}
.cover p {{ font-size: 13pt; margin: 3mm 0; }}
.toc {{ page-break-after: always; }}
.toc ul {{ list-style: none; padding-left: 0; }}
.toc .lv3 {{ padding-left: 1.5em; }}
.toc a {{ color: #111; text-decoration: none; }}
h2 {{ font-size: 15pt; border-bottom: 1px solid #555; margin-top: 1.6em; }}
h2 {{ page-break-before: always; }}
h3 {{ font-size: 12.5pt; margin-top: 1.4em; }}
h4 {{ font-size: 11pt; }}
h2, h3, h4 {{ page-break-after: avoid; }}
table {{ border-collapse: collapse; width: 100%; margin: 0.8em 0; font-size: 8.8pt; }}
th, td {{ border: 1px solid #888; padding: 3px 5px; vertical-align: top; word-break: break-all; }}
th {{ background: #eee; }}
tr {{ page-break-inside: avoid; }}
code {{ font-family: Consolas, monospace; font-size: 0.92em; background: #f3f3f3; padding: 0 2px; word-break: break-all; }}
pre {{ font-family: Consolas, monospace; font-size: 8.5pt; background: #f6f6f6; border: 1px solid #ddd; padding: 6px; white-space: pre-wrap; word-break: break-all; }}
blockquote {{ border-left: 3px solid #aaa; margin: 0.6em 0; padding: 0.2em 0.8em; color: #333; }}
figure {{ margin: 1em 0; text-align: center; page-break-inside: avoid; }}
figure img {{ max-width: 100%; max-height: 200mm; border: 1px solid #ccc; }}
figcaption {{ font-size: 9.5pt; margin-top: 0.3em; }}
p.todo {{ background: #fff3a0; }}
a {{ color: #114; }}
</style></head><body>
<section class="cover">
<h1>{html.escape(cover.get('제목', ''))}</h1>
<p>학번: {html.escape(cover.get('학번(끝 4자리)', ''))}</p>
<p>성명: {html.escape(cover.get('성명', ''))}</p>
<p>제출일: {html.escape(cover.get('제출일', ''))}</p>
</section>
<section class="toc"><h2 style="page-break-before:avoid">목차</h2><ul>{toc_html}</ul></section>
{chr(10).join(body)}
</body></html>"""
    OUT.write_text(page, encoding="utf-8")
    print(f"만듦: {OUT} (제목 {len(toc)}개)")


if __name__ == "__main__":
    main()
