"""Subset Font Awesome Free 6.4.2 (solid + brands) to the icons the site actually uses.

Usage: fa_subset.py <repo_root> <out_dir>
Reads  <repo_root>/public/vendor/fontawesome/{css/all.min.css,webfonts/*.woff2}
Writes <out_dir>/css/all.min.css and <out_dir>/webfonts/{fa-solid-900,fa-brands-400}.woff2
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(sys.argv[1])
out = Path(sys.argv[2])
fa = root / "public" / "vendor" / "fontawesome"

# 1) Icon classes used anywhere in the source (HTML, JS, build templates).
SOURCES = [root / "index.html", *root.glob("src/**/*.js"), *root.glob("build/*.js")]
SKIP = {"fa-solid", "fa-brands", "fa-regular"}
used: set[str] = set()
brand_ctx: set[str] = set()
for path in SOURCES:
    text = path.read_text(encoding="utf-8", errors="replace")
    for m in re.finditer(r"""(?<![\w-])fa-[a-z0-9-]+""", text):
        if m.group(0) not in SKIP:
            used.add(m.group(0))
    for m in re.finditer(r"""fa-brands[^"'`]*?(fa-[a-z0-9-]+)|(fa-[a-z0-9-]+)[^"'`]*?fa-brands""", text):
        for g in m.groups():
            if g and g not in SKIP:
                brand_ctx.add(g)

# 2) Parse the original stylesheet into top-level blocks.
css = (fa / "css" / "all.min.css").read_text(encoding="utf-8")
header = re.match(r"/\*!.*?\*/", css, re.S).group(0)
body = css[len(header):]
blocks: list[str] = []
depth = 0
start = 0
for i, ch in enumerate(body):
    if ch == "{":
        depth += 1
    elif ch == "}":
        depth -= 1
        if depth == 0:
            blocks.append(body[start : i + 1])
            start = i + 1
assert depth == 0

icon_rule = re.compile(r'^((?:\.fa-[a-z0-9-]+:(?:before|after),?)+)\{content:"\\([0-9a-f]+)"\}$')
codepoints: dict[str, int] = {}
kept: list[str] = []
dropped_icons = 0
for blk in blocks:
    blk = blk.strip()
    m = icon_rule.match(blk)
    if m:
        names = [s.split(":")[0][1:] for s in m.group(1).rstrip(",").split(",")]
        cp = int(m.group(2), 16)
        keep = [n for n in names if n in used]
        for n in keep:
            codepoints[n] = cp
        if keep:
            sel = ",".join(f".{n}:before" for n in keep)
            kept.append(f'{sel}{{content:"\\{m.group(2)}"}}')
        else:
            dropped_icons += 1
        continue
    if blk.startswith("@font-face"):
        continue  # rebuilt below
    kept.append(blk)

missing = sorted(n for n in used if n not in codepoints and re.match(r"fa-[a-z]", n))
# names that are utility classes (fa-spin, fa-fw, sizes...) are kept as normal rules
icons_missing = [n for n in missing if not any(n in b for b in kept)]

# 3) Decide which font each codepoint belongs to and subset.
fonts = {
    "solid": TTFont(fa / "webfonts" / "fa-solid-900.woff2"),
    "brands": TTFont(fa / "webfonts" / "fa-brands-400.woff2"),
}
cmaps = {k: set(f.getBestCmap()) for k, f in fonts.items()}
plan: dict[str, set[int]] = {"solid": set(), "brands": set()}
report = []
for name, cp in sorted(codepoints.items()):
    in_solid, in_brands = cp in cmaps["solid"], cp in cmaps["brands"]
    if in_solid and in_brands:
        target = "brands" if name in brand_ctx else "solid"
    elif in_brands:
        target = "brands"
    elif in_solid:
        target = "solid"
    else:
        raise SystemExit(f"{name} U+{cp:04X} not in any font")
    plan[target].add(cp)
    report.append(f"{name:34s} U+{cp:04X} {target}")

(out / "webfonts").mkdir(parents=True, exist_ok=True)
(out / "css").mkdir(parents=True, exist_ok=True)
files = {"solid": "fa-solid-900.woff2", "brands": "fa-brands-400.woff2"}
for key, cps in plan.items():
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = []
    opts.name_IDs = [1, 2, 4, 6]
    opts.notdef_outline = True
    opts.glyph_names = False
    opts.hinting = False
    opts.drop_tables += ["DSIG"]
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=sorted(cps))
    f = TTFont(fa / "webfonts" / files[key])
    sub.subset(f)
    f.flavor = "woff2"
    f.save(out / "webfonts" / files[key])
    got = set(f.getBestCmap())
    assert cps <= got, f"{key}: lipsesc glife {sorted(cps - got)}"

faces = (
    '@font-face{font-family:"Font Awesome 6 Brands";font-style:normal;font-weight:400;font-display:swap;'
    "src:url(../webfonts/fa-brands-400.woff2) format(\"woff2\")}"
    '@font-face{font-family:"Font Awesome 6 Free";font-style:normal;font-weight:900;font-display:swap;'
    "src:url(../webfonts/fa-solid-900.woff2) format(\"woff2\")}"
)
note = "\n/* Subset generat: doar iconitele folosite de site (solid + brands). Licență: vezi antet. */\n"
(out / "css" / "all.min.css").write_text(header + note + faces + "".join(kept), encoding="utf-8")

print("icoane folosite:", len(codepoints), "| reguli icon eliminate:", dropped_icons)
print("fără codepoint (utilitare/necunoscute):", icons_missing)
print("\n".join(report))
for k in files.values():
    print(k, (out / "webfonts" / k).stat().st_size, "bytes")
print("css", (out / "css" / "all.min.css").stat().st_size, "bytes")
