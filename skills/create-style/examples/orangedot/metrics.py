# advance widths (per 1000 em) + vertical metrics for the style's fonts -> JSON for expressions
import json
from fontTools.ttLib import TTCollection, TTFont
def load(path, idx=None):
    return TTCollection(path).fonts[idx] if idx is not None else TTFont(path)
fonts = {
  "heavy": ("/System/Library/Fonts/HelveticaNeue.ttc", 9),
  "wide": ("/Users/ale/Library/Fonts/Syncopate-Bold.ttf", None),
}
chars = [chr(c) for c in range(32, 127)] + list("ÁÉÍÓÚÜÑáéíóúüñ¿¡àèìòùÀÈÌÒÙçÇ’‘“”—–…©™")
out = {}
for k,(p,i) in fonts.items():
    f = load(p, i); upm = f["head"].unitsPerEm; cmap = f.getBestCmap(); hm = f["hmtx"]
    os2 = f["OS/2"]
    w = {}
    for ch in chars:
        g = cmap.get(ord(ch))
        if g: w[ch] = round(hm[g][0] * 1000 / upm)
    out[k] = {"ps": f["name"].getDebugName(6), "w": w,
              "cap": round(getattr(os2, "sCapHeight", 0) * 1000 / upm), "xh": round(getattr(os2, "sxHeight", 0) * 1000 / upm),
              "asc": round(f["hhea"].ascent * 1000 / upm), "desc": round(f["hhea"].descent * 1000 / upm),
              "avg": round(sum(w.values()) / len(w))}
    print(k, out[k]["ps"], "cap", out[k]["cap"], "xh", out[k]["xh"], "asc", out[k]["asc"], "desc", out[k]["desc"], "avg", out[k]["avg"], "missing", [c for c in chars if c not in w])
# braille
import glob
for p in glob.glob("/System/Library/Fonts/Apple Braille*.ttf"):
    f = TTFont(p); cmap = f.getBestCmap(); upm = f["head"].unitsPerEm
    g = cmap.get(0x283F); print(p, f["name"].getDebugName(6), "adv", round(f["hmtx"][g][0]*1000/upm) if g else None, "asc", f["hhea"].ascent*1000//upm, "desc", f["hhea"].descent*1000//upm)
json.dump(out, open("metrics.json", "w"), ensure_ascii=False)
# expression snippets: exact advance widths as JS literals
for k, var in (("heavy", "WH"), ("wide", "WW")):
    w = {c: v for c, v in out[k]["w"].items()}
    open("type-%s.js" % k, "w").write("var %s = %s, %sAVG = %d;\n" % (var, json.dumps(w, ensure_ascii=True), var, out[k]["avg"]))
