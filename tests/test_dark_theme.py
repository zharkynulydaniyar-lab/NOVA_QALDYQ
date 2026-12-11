"""The generated dark layer: colour mapping and CSS rewriting (tools/make_dark_theme.py)."""
import colorsys
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import make_dark_theme as theme  # noqa: E402


def lightness(color):
    color = color.strip()
    if color.startswith("#"):
        h = color[1:]
        if len(h) in (3, 4):
            h = "".join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    else:
        r, g, b = (float(v) / 255 for v in re.findall(r"[\d.]+", color)[:3])
    return colorsys.rgb_to_hls(r, g, b)[1]


class DarkTheme(unittest.TestCase):
    def test_white_becomes_dark(self):
        self.assertLessEqual(lightness(theme.darken("#fff")), 0.12)

    def test_dark_text_becomes_light(self):
        self.assertGreaterEqual(lightness(theme.darken("#23352c")), 0.8)

    def test_muted_text_stays_readable(self):
        # Secondary text (#7b857d) must clear WCAG AA (4.5:1) on the dark panels.
        self.assertGreaterEqual(lightness(theme.darken("#7b857d", text=True)), 0.62)
        out = theme.convert_css(".a{color:#7b857d;background:#7b857d}")
        fg, bg = re.findall(r"#[0-9a-f]{6}", out)
        self.assertGreater(lightness(fg), lightness(bg))

    def test_soft_tints_become_neutral_and_signals_keep_colour(self):
        def chroma(c):
            h = c[1:7]
            r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
            return max(r, g, b) - min(r, g, b)
        self.assertLessEqual(chroma(theme.darken("#edf3e9")), 6)    # sage paper tint → graphite
        self.assertLessEqual(chroma(theme.darken("#075c46", text=True)), 24)  # brand green text → near white
        self.assertGreaterEqual(chroma(theme.darken("#d2513f")), 40)  # alert red stays red

    def test_alpha_kept(self):
        self.assertRegex(theme.darken("rgba(255,255,255,.5)"), r",\s*0?\.5\)$")
        self.assertEqual(len(theme.darken("#ffffff80")), 9)  # 8-digit hex keeps its alpha byte

    def test_keywords(self):
        self.assertLessEqual(lightness(theme.darken("white")), 0.12)
        self.assertGreaterEqual(lightness(theme.darken("black")), 0.8)

    def test_shadows_skipped(self):
        out = theme.convert_css(".a{box-shadow:0 1px #000;color:#000}")
        self.assertIn("color:", out)
        self.assertNotIn("box-shadow", out)

    def test_rules_without_colour_are_dropped(self):
        self.assertEqual(theme.convert_css(".a{margin:0;padding:2px}").strip(), "")

    def test_media_preserved(self):
        out = theme.convert_css("@media(max-width:900px){.a{color:#000}.b{margin:0}}")
        self.assertRegex(out, r"@media\(max-width:900px\)\{\.a\{color:#[0-9a-f]{6}\}\}")

    def test_print_and_keyframes_dropped(self):
        out = theme.convert_css("@media print{.a{color:#000}}@keyframes k{from{color:#000}}.c{color:#fff}")
        self.assertNotIn("print", out)
        self.assertNotIn("keyframes", out)
        self.assertIn(".c{", out)

    def test_gradient_colours_all_mapped(self):
        out = theme.convert_css(".a{background:linear-gradient(#fff,#000 50%)}")
        self.assertNotIn("#fff", out)
        self.assertIn("linear-gradient(", out)

    def test_url_and_var_untouched(self):
        out = theme.convert_css(".a{background:url(/x.png) #fff;color:var(--ink,#000)}")
        self.assertIn("url(/x.png)", out)
        self.assertIn("var(--ink,", out)


if __name__ == "__main__":
    unittest.main()
