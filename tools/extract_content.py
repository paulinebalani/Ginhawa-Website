"""Pull the long-form copy (About, FAQ, Shipping, Returns) out of the unchanged index.html
into plain .txt files under data/content/.
Usage: python tools/extract_content.py <path-to-index.html> <out-dir>
"""
import html as ihtml
import re
import sys
from pathlib import Path

src = Path(sys.argv[1]).read_text(encoding="utf-8")
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)


def clean(s):
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", ihtml.unescape(s)).strip()


def view(name):
    m = re.search(rf'<section class="view" id="view-{name}">(.*?)\n    </section>\n', src, re.S)
    return m.group(1)


def write(name, text):
    (out / name).write_text(text.strip() + "\n", encoding="utf-8")


# ---- About ----
v = view("about")
copy = re.search(r'<div class="about-copy">(.*?)</div>', v, re.S).group(1)
paras = [clean(p) for p in re.findall(r"<p>(.*?)</p>", copy, re.S)]
values = re.findall(r'<h3>(.*?)</h3>\s*<p>(.*?)</p>', v, re.S)
includes = re.findall(r"<li>(.*?)</li>", v.split('class="features-list"')[1], re.S)
t = ["ABOUT GINHAWÁ", "", clean(re.search(r"<h2>(Carried.*?)</h2>", copy).group(1)), ""]
t += [p + "\n" for p in paras]
t += ["WHAT WE STAND FOR", ""]
t += [f"- {clean(a)}: {clean(b)}" for a, b in values if clean(a) in ("Craftsmanship", "Responsible Sourcing", "Community")]
t += ["", "EVERY GINHAWÁ BAG INCLUDES", ""] + [f"- {clean(i)}" for i in includes]
write("about.txt", "\n".join(t))

# ---- FAQ ----
v = view("faq")
t = ["FREQUENTLY ASKED QUESTIONS", ""]
for q, a in re.findall(r"<summary>(.*?)</summary>(.*?)</details>", v, re.S):
    steps = re.findall(r"<li>(.*?)</li>", a, re.S)
    a_clean = re.sub(r"<ol.*?</ol>", "", a, flags=re.S)
    paras = [clean(p) for p in re.findall(r"<p>(.*?)</p>", a_clean, re.S)]
    t += [f"Q: {clean(q)}", "A: " + " ".join(paras)]
    t += [f"   {i}. {clean(s)}" for i, s in enumerate(steps, 1)]
    t.append("")
write("faq.txt", "\n".join(t))


# ---- Shipping & Returns ----
def info(view_name, title, fname):
    v = view(view_name)
    t = [title, ""]
    for h, p in re.findall(r"<h2>(.*?)</h2>\s*<p>(.*?)</p>", v, re.S):
        # index.html shows $12 / $150 as placeholders that Script.js replaces with peso values
        t += [clean(h).upper(), clean(p).replace("$150", "\u20b1150").replace("$12", "\u20b112"), ""]
    write(fname, "\n".join(t))


info("shipping", "SHIPPING INFORMATION", "shipping.txt")
info("returns", "RETURN & REFUND POLICY", "returns.txt")
print("wrote:", sorted(p.name for p in out.glob("*.txt")))
