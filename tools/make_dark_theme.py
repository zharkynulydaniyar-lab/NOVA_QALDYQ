"""Build static/theme-dark.css: the H1 dark layer generated from the existing screen stylesheets.

Every rule that sets a colour is repeated with the same selector and its colours mapped to a dark
graphite palette (lightness inverted, saturation reduced, hue kept). The file is loaded after the
originals, so equal selectors win by order. Shadows are left alone, print and keyframes are skipped,
and the output is wrapped in @media screen so printed reports stay light.

Run: python tools/make_dark_theme.py
"""
import colorsys
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ["styles.css", "studio.css", "animations.css", "features.css", "i18n.css", "ops.css",
           "ops-labour.css", "ops-nav.css", "motion.css"]
TEXT_PROPS = {"color", "fill", "caret-color", "-webkit-text-fill-color"}
SKIP_PROPS = {"box-shadow", "text-shadow", "filter", "backdrop-filter"}
COLOUR = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b")
NAMED = {"white": "#ffffff", "black": "#000000"}


def _map(r, g, b, text=False):
    h, light, s = colorsys.rgb_to_hls(r, g, b)
    chroma = (1 - abs(2 * light - 1)) * s
    # Inverted lightness on a gentle curve: page whites land near #121416, dark inks near #d3d8d5.
    # Text gets a brighter curve so secondary greys keep WCAG AA contrast on the dark panels.
    light = 0.07 + (1 - light) ** (0.5 if text else 0.8) * 0.88
    # Keep half of the original colourfulness (not of HLS saturation, which explodes near white),
    # so tinted paper backgrounds become neutral graphite while brand colours stay recognisable.
    # H1 is monochrome: soft and brand tints become graphite; only strong signal colours
    # (alert reds, status greens, warning ambers) keep half of their colour.
    chroma *= 0.5 if chroma > 0.45 else 0.08
    room = 1 - abs(2 * light - 1)
    return colorsys.hls_to_rgb(h, light, min(1, chroma / room) if room else 0)


def darken(color: str, text: bool = False) -> str:
    """Map one CSS colour (hex, rgb()/rgba(), white/black) to its dark-theme counterpart.
    `text=True` is for foreground colours (color, fill, caret), which need extra lightness."""
    color = NAMED.get(color, color)
    if color.startswith("#"):
        h = color[1:]
        if len(h) not in (3, 4, 6, 8):
            return color
        if len(h) in (3, 4):
            h = "".join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
        alpha = h[6:8]
        r, g, b = _map(r, g, b, text)
        return "#" + "".join(f"{round(v * 255):02x}" for v in (r, g, b)) + alpha
    parts = [p.strip() for p in color[color.index("(") + 1:-1].replace("/", ",").split(",")]
    if len(parts) < 3 or any("%" in p or "var" in p for p in parts[:3]):
        return color
    r, g, b = _map(*(float(p) / 255 for p in parts[:3]), text=text)
    rgb = ",".join(str(round(v * 255)) for v in (r, g, b))
    return f"rgba({rgb},{parts[3]})" if len(parts) > 3 else f"rgb({rgb})"


def _map_value(value: str, text: bool = False) -> str:
    # url(...) and var(--name, ...) names are copied untouched; colours elsewhere are mapped.
    pieces = re.split(r"(url\([^)]*\))", value)
    return "".join(p if p.startswith("url(") else COLOUR.sub(lambda m: darken(m.group(0), text), p) for p in pieces)


def _split(text: str, sep: str):
    out, depth, start = [], 0, 0
    for i, ch in enumerate(text):
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif ch == sep and depth == 0:
            out.append(text[start:i])
            start = i + 1
    out.append(text[start:])
    return out


def _block_end(text: str, open_index: int) -> int:
    depth = 0
    for i in range(open_index, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return i
    return len(text) - 1


def convert_css(text: str) -> str:
    """Return only the colour-bearing rules of `text`, with colours mapped. Keeps @media/@supports nesting."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    out, i = [], 0
    while True:
        brace = text.find("{", i)
        if brace < 0:
            break
        head = text[i:brace].strip()
        end = _block_end(text, brace)
        body = text[brace + 1:end]
        i = end + 1
        if head.startswith("@"):
            name = head.lower()
            if name.startswith(("@media", "@supports")) and "print" not in name:
                inner = convert_css(body)
                if inner:
                    out.append(f"{head}{{{inner}}}")
            continue  # @keyframes, @font-face, @page, print media: skipped
        kept = []
        for decl in _split(body, ";"):
            if ":" not in decl:
                continue
            prop, value = decl.split(":", 1)
            prop = prop.strip()
            if prop.lower() in SKIP_PROPS or not COLOUR.search(re.sub(r"url\([^)]*\)", "", value)):
                continue
            kept.append(f"{prop}:{_map_value(value.strip(), prop.lower() in TEXT_PROPS)}")
        if kept:
            out.append(f"{head}{{{';'.join(kept)}}}")
    return "".join(out)


TARGETS = {"theme-dark.css": SOURCES, "student/student-dark.css": ["student/student.css"]}


def build(sources=SOURCES) -> str:
    parts = [convert_css((ROOT / "static" / name).read_text(encoding="utf-8")) for name in sources]
    return ("/* Generated by tools/make_dark_theme.py — do not edit by hand; edit h1.css or student-h1.css instead. */\n"
            "@media screen{" + "\n".join(p for p in parts if p) + "}\n")


if __name__ == "__main__":
    for name, sources in TARGETS.items():
        target = ROOT / "static" / name
        target.write_text(build(sources), encoding="utf-8", newline="\n")
        print(f"{target.relative_to(ROOT)}: {target.stat().st_size} bytes")
