#!/usr/bin/env python3
"""scope.py: see motion, not stills. Measures a rendered video (any engine) or AE curves.

  scope.py video  OUT.mp4 [--screenplay screenplay.json] [--out DIR]
      timeline.png  the whole video as one picture, against the voice:
                    a thumbnail row; motion energy; a y-t slit-scan (the centre column over
                    time: horizontal edges draw their own position graphs); and an x-t
                    slit-scan. Sections, phrase starts and word onsets are marked.
      moves.png     speed graphs of the biggest tracked moves (edges found in the pixels).
      moves.txt     one line per move: start, frames, travel, peak px/frame, where the
                    peak falls, start and end speed, and the curve's shape.
  scope.py strip  OUT.mp4 --t 3.2 [--n 12]
      strip.png     n consecutive frames, plus a spacing chart: each frame's edges in its
                    own colour (bunched lines = slow, spread lines = fast).
  scope.py edge   OUT.mp4 --x 60 --from 28.2 --to 29.4 [--range 0:960]
      ground truth for one edge: its position and speed per frame along one column (--x) or
      row (--y), strongest step in --range. Use it to confirm a KINK before fixing anything.
  scope.py curves --comp 04 --layers 'masking' --prop 'Contents/w/Path 1/Path' --from 0 --to 3
      curves.png    the Graph Editor before rendering: value and speed per frame for each
                    channel (paths reduce to their bounding box), via `aectx eval`.

Run: uv run --no-project --with numpy --with pillow python scope.py ...
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


def font(size=13):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


# ------------------------------------------------------------------ video io
def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                          "stream=width,height,r_frame_rate,nb_frames", "-of", "json", str(path)],
                         capture_output=True, text=True, check=True)
    s = json.loads(out.stdout)["streams"][0]
    a, b = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), float(a) / float(b), int(s.get("nb_frames") or 0)


def frames(path, w, h, gray=True, start=None, count=None, size=None):
    ow, oh = size or (w, h)
    cmd = ["ffmpeg", "-v", "error"]
    if start is not None:
        cmd += ["-ss", f"{start:.4f}"]
    cmd += ["-i", str(path)]
    if count:
        cmd += ["-frames:v", str(count)]
    if size:
        cmd += ["-vf", f"scale={ow}:{oh}:flags=area"]
    ch = 1 if gray else 3
    cmd += ["-f", "rawvideo", "-pix_fmt", "gray" if gray else "rgb24", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    n = ow * oh * ch
    while True:
        buf = p.stdout.read(n)
        if len(buf) < n:
            break
        a = np.frombuffer(buf, np.uint8).reshape((oh, ow, ch) if ch == 3 else (oh, ow))
        yield a
    p.wait()


# ------------------------------------------------------------------ edges and moves
def edges(profile, thr):
    """Sub-pixel positions of strong steps in a 1-D luminance profile."""
    k = np.ones(5) / 5
    p = np.convolve(profile, k, mode="same")
    g = np.diff(p)
    m = np.abs(g)
    out = []
    for i in range(2, len(m) - 2):
        if m[i] > thr and m[i] >= m[i - 1] and m[i] > m[i + 1]:
            a, b, c = m[i - 1], m[i], m[i + 1]
            den = a - 2 * b + c
            off = 0.5 * (a - c) / den if den != 0 else 0.0
            out.append((i + 0.5 + off, 1 if g[i] > 0 else -1, float(b)))
    # keep the strongest within 10 px
    out.sort(key=lambda e: -e[2])
    kept = []
    for e in out:
        if all(abs(e[0] - q[0]) > 10 for q in kept):
            kept.append(e)
    return sorted(kept)


def track(per_frame, cuts=(), max_jump=90):
    """Link per-frame edges into tracks, never across a cut. per_frame: list of [(pos, sign, mag)]."""
    tracks, live = [], []
    for f, es in enumerate(per_frame):
        if f in cuts:
            live = []
        used = set()
        for tr in live:
            pos = tr["p"][-1] + (tr["p"][-1] - tr["p"][-2] if len(tr["p"]) > 1 else 0)
            best, bd = None, max_jump
            for j, e in enumerate(es):
                if j in used or e[1] != tr["s"]:
                    continue
                d = abs(e[0] - pos)
                if d < bd:
                    best, bd = j, d
            if best is not None:
                used.add(best)
                tr["p"].append(es[best][0]); tr["f"].append(f); tr["miss"] = 0
            else:
                tr["miss"] += 1
        for j, e in enumerate(es):
            if j not in used:
                t = {"s": e[1], "p": [e[0]], "f": [f], "miss": 0}
                live.append(t); tracks.append(t)
        live = [t for t in live if t["miss"] <= 1]
    return tracks


def moves_of(tracks, axis, fps, cuts=(), limit=None, min_travel=24, noise=0.8):
    """Moves along tracks. A start on a cut, an end on the next cut, or an edge leaving the frame is
    labelled as such (the cut or the border hides it); KINK only looks inside the move."""
    out = []
    cutl = sorted(cuts)
    for t in tracks:
        if len(t["p"]) < 4:
            continue
        p = np.array(t["p"]); f = np.array(t["f"])
        v = np.abs(np.diff(p))
        if len(v) >= 3:   # a 3-tap median drops one-frame mislinks
            q = np.pad(v, 1, mode="reflect")
            v = np.median(np.stack([q[:-2], q[1:-1], q[2:]]), axis=0)
        moving = v > noise
        i = 0
        while i < len(v):
            if not moving[i]:
                i += 1; continue
            j = i
            while j < len(v) and (moving[j] or (j + 1 < len(v) and moving[j + 1]) or (j + 2 < len(v) and moving[j + 2])):
                j += 1
            seg = v[i:j]
            travel = abs(p[j] - p[i])
            if len(seg) >= 3 and travel >= min_travel:
                pk = int(np.argmax(seg))
                vpk = float(seg[pk])
                flat = float(np.mean(seg > 0.85 * vpk))
                inner = seg[1:-1] if len(seg) > 4 else seg
                jumps = np.abs(np.diff(inner)) / max(vpk, 1e-6) if len(inner) > 1 else np.array([0.0])
                fa, fb = int(f[i]), int(f[j])
                on_cut_a = any(abs(fa - c) <= 1 for c in cutl)
                on_cut_b = any(0 <= c - fb <= 2 for c in cutl)
                off = limit is not None and (min(p[j], limit - p[j]) < 22 or min(p[i], limit - p[i]) < 22)
                out.append({
                    "axis": axis, "t0": f[i] / fps, "f0": int(f[i]), "frames": int(f[j] - f[i]),
                    "from": float(p[i]), "to": float(p[j]), "travel": float(travel),
                    "peak": vpk, "peak_at": (pk + 0.5) / len(seg),
                    "v_start": float(seg[0]) / vpk, "v_end": float(seg[-1]) / vpk,
                    "kink": float(jumps.max()), "flat": flat, "cut_a": on_cut_a, "cut_b": on_cut_b, "off": bool(off),
                    "pos": p[i:j + 1].tolist(), "speed": seg.tolist(),
                })
            i = j + 1
    return out


def shape_of(m):
    s = []
    if m["v_start"] > 0.45:
        s.append("starts on the cut" if m.get("cut_a") else ("from off-frame" if m.get("off") else "hard start"))
    if m["v_end"] > 0.45:
        s.append("into the cut" if m.get("cut_b") else ("leaves the frame" if m.get("off") else "hard stop"))
    if m["flat"] > 0.45:
        s.append("cruise (linear-ish)")
    elif m["peak_at"] < 0.38:
        s.append("ease-out: fast in, long settle")
    elif m["peak_at"] > 0.62:
        s.append("ease-in: slow start, fast end")
    else:
        s.append("symmetric S")
    if m["kink"] > 0.5:
        s.append(f"KINK ({m['kink']:.0%} speed jump in one frame)")
    return ", ".join(s)


# ------------------------------------------------------------------ drawing
def graph(draw, box, ys, color, ymax=None, label=None, fnt=None, zero=True):
    x0, y0, x1, y1 = box
    draw.rectangle(box, outline=(70, 70, 70))
    if not len(ys):
        return
    lo = 0 if zero else min(ys)
    hi = ymax if ymax is not None else max(ys)
    hi = hi if hi > lo else lo + 1
    n = len(ys)
    pts = [(x0 + (x1 - x0) * (i / max(1, n - 1)), y1 - (y1 - y0) * (y - lo) / (hi - lo)) for i, y in enumerate(ys)]
    draw.line(pts, fill=color, width=2)
    for q in pts:
        draw.ellipse([q[0] - 1.5, q[1] - 1.5, q[0] + 1.5, q[1] + 1.5], fill=color)
    if label:
        draw.text((x0 + 4, y0 + 2), label, fill=(200, 200, 200), font=fnt)


def load_screenplay(path):
    if not path:
        return None
    d = json.loads(Path(path).read_text())
    secs = []
    for s in d.get("sections", []):
        ph = [x.get("start", x.get("section_in")) for x in s.get("sub_sections") or []]
        wd = [w["start"] for w in s.get("words") or []]
        secs.append({"in": s["section_in"], "out": s["section_out"], "shot": (s.get("shot") or {}).get("shotName", "?"),
                     "phrases": ph, "words": wd, "tail_a": (s.get("transition") or {}).get("tail_a"),
                     "tail_b": (s.get("transition") or {}).get("tail_b")})
    return secs


def cmd_video(a):
    src = Path(a.video).expanduser()
    w, h, fps, nf = probe(src)
    out = Path(a.out or src.parent / "scope").expanduser(); out.mkdir(parents=True, exist_ok=True)
    secs = load_screenplay(a.screenplay)
    bx0, bx1 = int(w * 0.08), int(w * 0.92)          # band for row profiles (y edges)
    by0, by1 = int(h * 0.20), int(h * 0.80)          # band for column profiles (x edges)
    cx = w // 2; cy = int(h * a.row)
    energy, slit_y, slit_x, ye, xe = [], [], [], [], []
    prev = None
    for fr in frames(src, w, h):
        fr = fr.astype(np.float32)
        sm = fr[: h - h % 8, : w - w % 8].reshape(h // 8, 8, w // 8, 8).mean(axis=(1, 3))
        if prev is not None:
            d = sm - prev; d -= np.median(d)
            energy.append(float(np.mean(np.abs(d))))
        else:
            energy.append(0.0)
        prev = sm
        slit_y.append(fr[:, cx - 12: cx + 12].mean(axis=1))
        slit_x.append(fr[cy - 12: cy + 12, :].mean(axis=0))
        # structural edges only: log luminance (a projected-black edge on masking black, 18 -> 29, counts
        # like a white one), kept where the step runs across at least --coh of the band (masking, screens,
        # frames), so text lines and image detail don't make tracks
        lg = np.log(fr + 8.0)
        b = lg[:, bx0:bx1]; gy = np.abs(b[4:] - b[:-4]) > 0.08; cy_ = np.r_[np.zeros(2), gy.mean(axis=1), np.zeros(2)]
        b2 = lg[by0:by1, :]; gx = np.abs(b2[:, 4:] - b2[:, :-4]) > 0.08; cx_ = np.r_[np.zeros(2), gx.mean(axis=0), np.zeros(2)]
        ye.append([e for e in edges(b.mean(axis=1), a.thr) if cy_[max(0, int(e[0]) - 3): int(e[0]) + 4].max() >= a.coh])
        xe.append([e for e in edges(b2.mean(axis=0), a.thr) if cx_[max(0, int(e[0]) - 3): int(e[0]) + 4].max() >= a.coh])
    n = len(energy)
    e = np.array(energy)
    if secs:
        cuts = {int(round(s["in"] * fps)) for s in secs}
    else:   # a cut is an energy spike far above the running level
        cuts = {i for i in range(1, n) if e[i] > max(8 * np.median(e), 3.0)}
    mv = moves_of(track(ye, cuts), "y", fps, cuts, h) + moves_of(track(xe, cuts), "x", fps, cuts, w)
    mv.sort(key=lambda m: m["t0"])

    # ---- timeline
    px = max(1, int(round(a.px_per_frame)))
    W = n * px; L = 70
    thumb_h = 120; th_w = int(round(thumb_h * w / h))
    eh = 150; sy_h = 480; sx_h = 270; lab = 40
    H = lab + thumb_h + eh + sy_h + sx_h + 30
    im = Image.new("RGB", (W + L + 10, H), (16, 16, 16)); dr = ImageDraw.Draw(im); fn = font(13)
    # thumbnails, as dense as they fit without overlapping
    step = max(1, -(-(th_w + 2) // px))
    for i, fr in enumerate(frames(src, w, h, gray=False, size=(th_w * 2, thumb_h * 2))):
        if i % step == 0:
            im.paste(Image.fromarray(fr).resize((th_w, thumb_h)), (L + i * px, lab))
    y = lab + thumb_h
    emax = max(np.percentile(e, 99.5), 1e-3)
    graph(dr, (L, y + 4, L + W, y + eh - 4), np.minimum(e, emax).tolist(), (255, 190, 60), ymax=emax, label="motion energy", fnt=fn)
    y += eh
    sy = np.stack(slit_y, axis=1)  # h x n
    im.paste(Image.fromarray(sy.clip(0, 255).astype(np.uint8)).resize((W, sy_h)), (L, y))
    dr.text((4, y + 4), "y-t\nslit\nx=%d" % cx, fill=(200, 200, 200), font=fn)
    y += sy_h
    sx = np.stack(slit_x, axis=1)
    im.paste(Image.fromarray(sx.clip(0, 255).astype(np.uint8)).resize((W, sx_h)), (L, y))
    dr.text((4, y + 4), "x-t\nslit\ny=%d" % cy, fill=(200, 200, 200), font=fn)
    y += sx_h
    # time axis + voice
    for s in range(0, int(n / fps) + 1):
        xx = L + int(s * fps * px)
        dr.line([(xx, y), (xx, y + 6)], fill=(150, 150, 150)); dr.text((xx + 2, y + 6), f"{s}s", fill=(150, 150, 150), font=fn)
    if secs:
        for s in secs:
            xx = L + int(round(s["in"] * fps)) * px
            dr.line([(xx, lab - 6), (xx, H - 30)], fill=(230, 60, 60), width=2)
            dr.text((xx + 3, 4), s["shot"], fill=(255, 110, 110), font=font(16))
            for p_ in s["phrases"][1:]:
                xp = L + int(round(p_ * fps)) * px
                for yy in range(lab, H - 30, 9):
                    dr.line([(xp, yy), (xp, yy + 4)], fill=(240, 220, 70))
            for wd in s["words"]:
                xw = L + int(round(wd * fps)) * px
                dr.line([(xw, lab + thumb_h), (xw, lab + thumb_h + 10)], fill=(120, 200, 255), width=1)
            for k in ("tail_a", "tail_b"):
                if s.get(k) is not None:
                    xt = L + int(round(s[k] * fps)) * px
                    dr.line([(xt, lab + thumb_h + eh - 12), (xt, lab + thumb_h + eh)], fill=(200, 120, 255), width=2)
    dr.text((4, lab + 4), "1/s", fill=(200, 200, 200), font=fn)
    dr.text((L, H - 16), "red: section cut + shot   yellow dashes: phrase start   blue ticks: word onsets   violet: enter/exit tails",
            fill=(160, 160, 160), font=fn)
    im.save(out / "timeline.png")

    # ---- moves sheet + report
    big = sorted(mv, key=lambda m: -m["travel"])[: a.top]
    big.sort(key=lambda m: m["t0"])
    cols = 4; cw, ch_ = 380, 230
    rows = max(1, (len(big) + cols - 1) // cols)
    sh = Image.new("RGB", (cols * cw, rows * ch_), (16, 16, 16)); sd = ImageDraw.Draw(sh)
    for k, m in enumerate(big):
        ox, oy = (k % cols) * cw, (k // cols) * ch_
        sd.text((ox + 6, oy + 4), f"{m['axis']} {m['from']:.0f}->{m['to']:.0f} @{m['t0']:.2f}s  {m['frames']}f", fill=(230, 230, 230), font=fn)
        sd.text((ox + 6, oy + 20), shape_of(m)[:58], fill=(255, 190, 60), font=fn)
        graph(sd, (ox + 6, oy + 40, ox + cw - 8, oy + 120), m["pos"], (120, 200, 255), zero=False, label="value", fnt=fn)
        graph(sd, (ox + 6, oy + 126, ox + cw - 8, oy + ch_ - 8), m["speed"], (255, 120, 120),
              label=f"speed  peak {m['peak']:.1f} px/f at {m['peak_at']:.0%}", fnt=fn)
    sh.save(out / "moves.png")
    lines = [f"{src.name}: {n} frames @ {fps:g} fps; {len(mv)} moves (travel >= 24 px); band y-edges x{bx0}-{bx1}, x-edges y{by0}-{by1}"]
    for m in mv:
        sec = ""
        if secs:
            for s in secs:
                if round(s["in"] * fps) <= m["f0"] < round(s["out"] * fps):
                    sec = f"[{s['shot']} +{m['t0'] - s['in']:.2f}s]"
        lines.append(f"{m['t0']:6.2f}s {sec:14s} {m['axis']} {m['from']:6.0f}->{m['to']:6.0f} ({m['travel']:4.0f}px) {m['frames']:3d}f "
                     f"peak {m['peak']:5.1f}px/f @{m['peak_at']:4.0%}  start {m['v_start']:.0%} end {m['v_end']:.0%}  {shape_of(m)}")
    # rhythm: still stretches (energy below a floor) longer than 1.5 s
    floor = max(np.percentile(e, 20) * 2.0, 0.15)
    still, run = [], 0
    for i, v in enumerate(e):
        run = run + 1 if v < floor else 0
        if run == int(1.5 * fps):
            still.append(i - run + 1)
    if still:
        lines.append("long still stretches (>1.5 s, only grain/flicker moving) start at: " + ", ".join(f"{i / fps:.2f}s" for i in still))
    (out / "moves.txt").write_text("\n".join(lines) + "\n")
    print("\n".join(lines[:60]))
    print(f"\n{out / 'timeline.png'}\n{out / 'moves.png'}\n{out / 'moves.txt'}")


def cmd_strip(a):
    src = Path(a.video).expanduser()
    w, h, fps, _ = probe(src)
    out = Path(a.out or src.parent / "scope").expanduser(); out.mkdir(parents=True, exist_ok=True)
    sw, shh = int(w * a.scale), int(h * a.scale)
    fr = list(frames(src, w, h, gray=False, start=a.t, count=a.n, size=(sw, shh)))
    if not fr:
        sys.exit("no frames decoded at that time")
    n = len(fr)
    im = Image.new("RGB", (sw * n + sw + 20, shh + 24), (16, 16, 16)); dr = ImageDraw.Draw(im); fn = font(12)
    acc = np.zeros((shh, sw, 3), np.float32)
    for i, f in enumerate(fr):
        im.paste(Image.fromarray(f), (i * sw, 24))
        dr.text((i * sw + 3, 4), f"{a.t + i / fps:.3f}s", fill=(200, 200, 200), font=fn)
        g = f.astype(np.float32).mean(axis=2)
        gy = np.abs(np.diff(g, axis=0, prepend=g[:1])); gx = np.abs(np.diff(g, axis=1, prepend=g[:, :1]))
        mag = np.clip((gx + gy) / 60.0, 0, 1)
        hue = i / max(1, n - 1)
        col = np.array([1 - hue, 0.35 + 0.3 * np.sin(np.pi * hue), hue], np.float32) * 255
        acc = np.maximum(acc, mag[..., None] * col)
    im.paste(Image.fromarray(acc.astype(np.uint8)), (n * sw + 20, 24))
    dr.text((n * sw + 23, 4), "spacing: red=first, blue=last", fill=(200, 200, 200), font=fn)
    p = out / f"strip_{a.t:.2f}.png"; im.save(p); print(p)


def cmd_edge(a):
    src = Path(a.video).expanduser()
    w, h, fps, _ = probe(src)
    n = int(round((a.to - a.frm) * fps))
    lo, hi = (int(x) for x in a.range.split(":")) if a.range else (0, h if a.x is not None else w)
    pos = []
    for fr in frames(src, w, h, start=a.frm, count=n):
        lg = np.log(fr.astype(np.float32) + 8.0)
        prof = lg[:, max(0, a.x - 12): a.x + 12].mean(axis=1) if a.x is not None else lg[max(0, a.y - 12): a.y + 12, :].mean(axis=0)
        es = [e for e in edges(prof, 0.01) if lo <= e[0] < hi]
        if not es:
            pos.append(None); continue
        if pos and pos[-1] is not None:   # follow the edge we had; else take the strongest
            e = min(es, key=lambda e: abs(e[0] - pos[-1]) - 0.02 * e[2])
        else:
            e = max(es, key=lambda e: e[2])
        pos.append(round(float(e[0]), 1))
    sp = [None if (a_ is None or b_ is None) else round(float(b_ - a_), 1) for a_, b_ in zip(pos, pos[1:])]
    print(f"{'x=' + str(a.x) if a.x is not None else 'y=' + str(a.y)}  {a.frm}-{a.to}s, range {lo}:{hi}")
    print("pos  :", pos)
    print("px/f :", sp)


def _reduce(v):
    if isinstance(v, (int, float)):
        return {"v": float(v)}
    if isinstance(v, list) and all(isinstance(x, (int, float)) for x in v):
        return {f"[{i}]": float(x) for i, x in enumerate(v)}
    if isinstance(v, dict) and "v" in v and isinstance(v["v"], list):
        vs = np.array(v["v"], float)
        if not len(vs):
            return {}
        return {"x": float(vs[:, 0].min()), "y": float(vs[:, 1].min()), "w": float(np.ptp(vs[:, 0])), "h": float(np.ptp(vs[:, 1]))}
    if isinstance(v, dict) and "text" in v:
        return {"text#": float(hash(v["text"]) % 997)}
    return {}


def cmd_curves(a):
    fps = a.fps
    n = int(round((a.to - a.frm) * fps)) + 1
    times = [round(a.frm + i / fps, 5) for i in range(n)]
    here = Path(__file__).resolve().parent
    aectx = here.parent / "ae-context" / "bin" / "aectx"
    cmd = [str(aectx), "eval", "--json", "--comp", a.comp, "--prop", a.prop, "--t", ",".join(str(t) for t in times)]
    if a.layers:
        cmd += ["--layers", a.layers]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(r.stderr or r.stdout)
    txt = r.stdout[r.stdout.index("{"):]
    data = json.loads(txt)
    out = Path(a.out or ".").expanduser(); out.mkdir(parents=True, exist_ok=True)
    panels = []
    for row in data["rows"]:
        ch = {}
        for v in row["values"]:
            for k, x in _reduce(v).items():
                ch.setdefault(k, []).append(x)
        for k, ys in ch.items():
            if len(ys) == n and np.ptp(ys) > 1e-6:
                panels.append((f"{row['layer']} {k}", ys))
    if not panels:
        print("nothing moves in that range"); return
    cw, ch_ = 520, 250
    im = Image.new("RGB", (cw, ch_ * len(panels)), (16, 16, 16)); dr = ImageDraw.Draw(im); fn = font(13)
    lines = [f"{data['comp']} :: {data['prop']}  {a.frm}-{a.to}s @ {fps:g} fps"]
    for k, (name, ys) in enumerate(panels):
        oy = k * ch_
        sp = np.abs(np.diff(ys)).tolist()
        pk = int(np.argmax(sp)); vpk = sp[pk] or 1e-6
        nz = [i for i, s in enumerate(sp) if s > 0.02 * vpk]
        i0, i1 = (nz[0], nz[-1]) if nz else (0, len(sp) - 1)
        seg = sp[i0:i1 + 1]
        m = {"v_start": seg[0] / vpk, "v_end": seg[-1] / vpk, "peak_at": (pk - i0 + 0.5) / max(1, len(seg)),
             "flat": float(np.mean(np.array(seg) > 0.85 * vpk)),
             "kink": float((np.abs(np.diff(seg)) / vpk).max()) if len(seg) > 1 else 0.0}
        desc = shape_of(m)
        dr.text((6, oy + 4), f"{name}: {ys[i0]:.1f} -> {ys[min(i1 + 1, n - 1)]:.1f} in {len(seg)}f ({a.frm + i0 / fps:.2f}s)", fill=(230, 230, 230), font=fn)
        dr.text((6, oy + 20), desc, fill=(255, 190, 60), font=fn)
        graph(dr, (6, oy + 40, cw - 8, oy + 140), ys, (120, 200, 255), zero=False, label="value", fnt=fn)
        graph(dr, (6, oy + 146, cw - 8, oy + ch_ - 8), sp, (255, 120, 120), label=f"speed  peak {vpk:.2f}/f at {m['peak_at']:.0%}", fnt=fn)
        lines.append(f"{name}: {len(seg)}f from {a.frm + i0 / fps:.2f}s, peak {vpk:.2f}/f @{m['peak_at']:.0%}, start {m['v_start']:.0%} end {m['v_end']:.0%}: {desc}")
    p = out / f"curves_{a.comp}.png"; im.save(p)
    print("\n".join(lines)); print(p)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("video"); s.add_argument("video"); s.add_argument("--screenplay"); s.add_argument("--out")
    s.add_argument("--thr", type=float, default=0.035, help="edge step threshold (log-luma per px after smoothing)")
    s.add_argument("--coh", type=float, default=0.6, help="min fraction of the band an edge must span to be tracked")
    s.add_argument("--row", type=float, default=0.5, help="x-t slit row, as a fraction of height")
    s.add_argument("--px-per-frame", type=float, default=2); s.add_argument("--top", type=int, default=16)
    s.set_defaults(fn=cmd_video)
    s = sub.add_parser("strip"); s.add_argument("video"); s.add_argument("--t", type=float, required=True)
    s.add_argument("--n", type=int, default=12); s.add_argument("--scale", type=float, default=0.18); s.add_argument("--out")
    s.set_defaults(fn=cmd_strip)
    s = sub.add_parser("edge"); s.add_argument("video"); s.add_argument("--x", type=int); s.add_argument("--y", type=int)
    s.add_argument("--from", dest="frm", type=float, required=True); s.add_argument("--to", type=float, required=True)
    s.add_argument("--range", help="lo:hi pixels along the line to search")
    s.set_defaults(fn=cmd_edge)
    s = sub.add_parser("curves"); s.add_argument("--comp", required=True); s.add_argument("--layers"); s.add_argument("--prop", required=True)
    s.add_argument("--from", dest="frm", type=float, default=0.0); s.add_argument("--to", type=float, default=2.0)
    s.add_argument("--fps", type=float, default=24.0); s.add_argument("--out")
    s.set_defaults(fn=cmd_curves)
    a = ap.parse_args(); a.fn(a)


if __name__ == "__main__":
    main()
