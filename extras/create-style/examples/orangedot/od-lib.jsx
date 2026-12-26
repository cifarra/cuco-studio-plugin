// ORANGEDOT: a sticker that grows. CucoStudio style builder (AE, ES3).
// OD_BUILD({ sim, photos, dir }) builds the whole style into the open project.
//
// World (see BRAND.md): every lockup is ink printed on vinyl, and the vinyl is cut live around its ink.
// - Each shot's whole sticker (type, flowers, braille, marks, the photo's black panel, the seed) lives
//   in its {shot}-text comp (1080x1920, same space as the shot). The shot holds three copies of that
//   slot: OUTLINE and VINYL run the die-cut (Minimax dilate + close, blur, alpha threshold), INK is
//   the print. Words that come close fuse with gooey necks; pulled apart, the necks pinch off.
// - Signature DIVIDE: every shot buds out of the seed (a vinyl dot with a black flower at the frame
//   centre) and fuses back into it at the cut. Words bud with the voice; braille is embossed at a
//   constant rate; flowers ratchet 60 degrees per phrase.
// - Infrastructure: a "typeset" guide layer per text comp computes the layout once per frame (JSON);
//   timing curves are keyframes on mainControl ("curve arrive|divide|fuse|glide").
function OD_BUILD(opts) {
    var SIM = !!opts.sim, PHOTOS = opts.photos || [], DIR = opts.dir;
    var log = [];
    var W = 1080, H = 1920, FPS = 30, DUR = 10;
    function readTxt(p) { var f = new File(p); f.encoding = "UTF-8"; f.open("r"); var s = f.read(); f.close(); return s; }
    var G = eval("(" + readTxt(DIR + "/glyphs.json") + ")");
    var TYPE_H = readTxt(DIR + "/type-heavy.js"), TYPE_W = readTxt(DIR + "/type-wide.js");
    function hx(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255, 1]; }
    var FIELD = hx("#CC422A"), VINYL = hx("#E4E4E4"), INK = hx("#121212");
    var F_HEAVY = "HelveticaNeue-CondensedBlack", F_WIDE = "Syncopate-Bold", F_BRL = "AppleBraille";

    // ------------------------------------------------------------ expression library
    var TRI =
        'var MC = comp("mainComp").layer("mainControl");\n' +
        'var FORM = MC.effect("FORM")("Slider").value/100, FLOW = MC.effect("FLOW")("Slider").value/100, PRES = MC.effect("PRESSURE")("Slider").value/100;\n' +
        'var C1 = MC.effect("1")("Color").value, C2 = MC.effect("2")("Color").value, C3 = MC.effect("3")("Color").value;\n' +
        'var VIN = [C2[0], C2[1], C2[2]], INK = [C3[0], C3[1], C3[2]];\n';
    var FN =
        'function cl(p) { return Math.max(0, Math.min(1, p)); }\n' +
        'function lerp(a, b, p) { return a + (b - a)*p; }\n' +
        'function hsh(n) { var x = Math.sin(n*127.1 + 311.7)*43758.5453; return x - Math.floor(x); }\n' +
        'function cv(n, p) { return MC.effect("curve " + n)("Slider").valueAtTime(cl(p))/100; }\n' +
        // a designed arrival with mass: the overshoot grows with FLOW
        'function BUD(p) { var a = cv("arrive", p), d = cv("divide", p); return a + (d - a)*(0.35 + 0.9*FLOW); }\n';
    // controller, timing and the shared divide/fuse rig. inText: the text comp reads its shot's controller
    function CTL(inText) {
        return 'var SHN = ' + (inText ? 'thisComp.name.replace(/-text$/, "")' : 'thisComp.name') + ';\n' +
            'var e0 = 0, e1 = 0.6, x0 = thisComp.duration - 0.6, x1 = thisComp.duration;\n' +
            'try { var SC = ' + (inText ? 'comp(SHN)' : 'thisComp') + ', CT = SC.layer("controller"), ENS = CT.effect("enter")("Slider"), EXS = CT.effect("exit")("Slider");\n' +
            '  x0 = SC.duration - 0.6; x1 = SC.duration;\n' +
            '  if (ENS.numKeys >= 2) { e0 = ENS.key(1).time; e1 = ENS.key(ENS.numKeys).time; }\n' +
            '  if (EXS.numKeys >= 2) { x0 = EXS.key(1).time; x1 = EXS.key(EXS.numKeys).time; } } catch (eC) {}\n' +
            'var SEC = 0; (function () { var m = SHN.match(/-(\\d+)$/); if (m) SEC = parseInt(m[1], 10); })();\n' +
            // divide: the seed buds the shot (15 f); fuse: everything accelerates back into the seed (12 f)
            'var DD = Math.max(0.2, Math.min(0.5, e1 - e0)), TE = e0 + DD;\n' +
            'var DF = Math.max(0.15, Math.min(0.4, x1 - x0)), XS = x1 - DF;\n' +
            'function RIGS(t) { var s = 1; if (t < TE) s = BUD((t - e0)/DD); if (t > XS) s *= 1 - cv("fuse", (t - XS)/DF); return Math.max(0.0005, s); }\n' +
            'function SEEDS(t) { var a = 0; if (t < TE) a = 1 - cv("arrive", (t - e0)/(DD*0.6)); if (t > XS) a = Math.max(a, cv("arrive", (t - XS - DF*0.3)/(DF*0.7))); return cl(a); }\n' +
            // a sticker slapped on by hand is never level: PRESSURE tilts it
            'var TILT = (hsh(SEC*3.1 + 1.7) - 0.5)*2*(0.6 + 6*PRES);\n';
    }
    var HDR_T = TRI + FN + CTL(true), HDR_S = TRI + FN + CTL(false);
    // the die's margin, shared by the effects and the layouts (satellites sit one margin out)
    var DC = 'var DCR = 22 + 26*FORM, DCC = 8 + 52*FORM, DCB = 8 + 34*FORM;\n';
    var PHR =
        'function phrs(S, t) { var m = S.marker, n = m.numKeys, st = [], prev = 1e9;\n' +
        '  for (var k = 1; k <= n; k++) { var c = m.key(k).comment, v = parseFloat(c); if (isNaN(v)) v = 0; if (k == 1 || c == "0" || v < prev) st.push(m.key(k).time); prev = v; }\n' +
        '  var ix = -1; for (var q = 0; q < st.length; q++) if (st[q] <= t + 0.001) ix = q;\n' +
        '  if (n == 0) { st = [0]; ix = 0; }\n' +
        '  return { st: st, ix: ix, t0: ix >= 0 ? st[ix] : -1, t1: (ix + 1 < st.length) ? st[ix + 1] : 1e6 }; }\n' +
        // word starts: progress markers inside the phrase whose value rises (the director's "100" hold marker repeats the last word)
        'function wordsIn(S, a, b) { var m = S.marker, w = [], pv = 0; for (var k = 1; k <= m.numKeys; k++) { var tk = m.key(k).time; if (tk >= a - 0.001 && tk < b - 0.001) { var v = parseFloat(m.key(k).comment); if (!isNaN(v) && v > pv) { w.push(tk); pv = v; } } } return w; }\n' +
        'function wordsUpTo(S, t) { var m = S.marker, c = 0; for (var k = 1; k <= m.numKeys; k++) { if (m.key(k).time > t + 0.001) break; var v = parseFloat(m.key(k).comment); if (!isNaN(v) && v > 0 && v < 100) c++; } return c; }\n';
    var JREAD = 'var J = JSON.parse(String(thisComp.layer("typeset").text.sourceText.valueAtTime(Math.round(time*30)/30)));\n';
    // ---- type: exact advance widths, size-independent balanced reflow (the expression sets the size)
    var REFLOW_H = TYPE_H +
        'var CAP = 0.714, LEAD = 0.86, TRK = -12;\n' +
        'function wdH(s) { var t = 0; for (var i = 0; i < s.length; i++) { var c = WH[s.charAt(i)]; t += (c === undefined) ? WHAVG : c; } return (t + TRK*Math.max(0, s.length - 1))/1000; }\n' +
        'function bestPart(u, nl, wf) { var bv = 1e9, best = null, cs = [];\n' +
        '  function Lw(a, b) { return wf(u.slice(a, b).join(" ")); }\n' +
        '  function rc(start, left) { if (left == 1) { var mx = Lw(start, u.length), pv = 0; for (var q = 0; q < cs.length; q++) { mx = Math.max(mx, Lw(pv, cs[q])); pv = cs[q]; } if (mx < bv) { bv = mx; best = cs.slice(0); } return; }\n' +
        '    for (var b = start + 1; b <= u.length - left + 1; b++) { cs.push(b); rc(b, left - 1); cs.pop(); } }\n' +
        '  rc(0, nl); var out = [], pv = 0; for (var q = 0; q < best.length; q++) { out.push(u.slice(pv, best[q]).join(" ")); pv = best[q]; } out.push(u.slice(pv).join(" ")); return out; }\n' +
        'function units(s, k) { var w = s.split(" "), u = [], pend = ""; for (var i = 0; i < w.length; i++) { if (w[i].length <= k && i < w.length - 1) pend += w[i] + " "; else { u.push(pend + w[i]); pend = ""; } } return u; }\n' +
        'function REFLOW1(s0) { var s = String(s0).replace(/[\\r\\n]+/g, " ").replace(/\\s+/g, " ").replace(/^\\s+|\\s+$/g, "");\n' +
        '  if (!s.length) return { lines: [], fs: FSMAX, lw: [], bw: 0, bh: 0 };\n' +
        '  var u = units(s, 2), best = null, bs = -1, bfs = 0;\n' +
        '  for (var nl = 1; nl <= Math.min(MAXL, u.length); nl++) { var ls = bestPart(u, nl, wdH), mx = 0, mn = 1e9;\n' +
        '    for (var j = 0; j < ls.length; j++) { var wj = wdH(ls[j]); mx = Math.max(mx, wj); mn = Math.min(mn, wj); }\n' +
        '    var f = Math.min(FSMAX, ZW/mx, ZH/((nl - 1)*LEAD + CAP + 0.12)), sc = f*Math.pow(mn/mx, 0.25);\n' +
        '    if (sc > bs + 0.5) { bs = sc; best = ls; bfs = f; } }\n' +
        '  var lw = [], bw = 0; for (var j = 0; j < best.length; j++) { lw.push(wdH(best[j])*bfs); bw = Math.max(bw, lw[j]); }\n' +
        '  return { lines: best, fs: bfs, lw: lw, bw: bw, bh: ((best.length - 1)*LEAD + CAP)*bfs }; }\n' +
        'function LINESAT(s0, fs) { var s = String(s0).replace(/[\\r\\n]+/g, " ").replace(/\\s+/g, " ").replace(/^\\s+|\\s+$/g, "");\n' +
        '  if (!s.length) return { lines: [], fs: fs, lw: [], bw: 0, bh: 0 };\n' +
        '  var u = units(s, 2), best = null;\n' +
        '  for (var nl = 1; nl <= Math.min(MAXL, u.length); nl++) { best = bestPart(u, nl, wdH); var mx = 0; for (var j = 0; j < best.length; j++) mx = Math.max(mx, wdH(best[j])); if (mx*fs <= ZW*1.002) break; }\n' +
        '  var lw = [], bw = 0; for (var j = 0; j < best.length; j++) { lw.push(wdH(best[j])*fs); bw = Math.max(bw, lw[j]); }\n' +
        '  return { lines: best, fs: fs, lw: lw, bw: bw, bh: ((best.length - 1)*LEAD + CAP)*fs }; }\n';
    // wide caps: one word (or a short group) a line, every line spread to the block's width
    var REFLOW_W = TYPE_W +
        'var CAP = 0.671, LEAD = 1.0;\n' +
        'function wdW(s) { var t = 0; for (var i = 0; i < s.length; i++) { var c = WW[s.charAt(i)]; t += (c === undefined) ? WWAVG : c; } return t/1000; }\n' +
        'function bestPart(u, nl, wf) { var bv = 1e9, best = null, cs = [];\n' +
        '  function Lw(a, b) { return wf(u.slice(a, b).join(" ")); }\n' +
        '  function rc(start, left) { if (left == 1) { var mx = Lw(start, u.length), pv = 0; for (var q = 0; q < cs.length; q++) { mx = Math.max(mx, Lw(pv, cs[q])); pv = cs[q]; } if (mx < bv) { bv = mx; best = cs.slice(0); } return; }\n' +
        '    for (var b = start + 1; b <= u.length - left + 1; b++) { cs.push(b); rc(b, left - 1); cs.pop(); } }\n' +
        '  rc(0, nl); var out = [], pv = 0; for (var q = 0; q < best.length; q++) { out.push(u.slice(pv, best[q]).join(" ")); pv = best[q]; } out.push(u.slice(pv).join(" ")); return out; }\n' +
        'function units(s, k) { var w = s.split(" "), u = [], pend = ""; for (var i = 0; i < w.length; i++) { if (w[i].length <= k && i < w.length - 1) pend += w[i] + " "; else { u.push(pend + w[i]); pend = ""; } } return u; }\n' +
        'function REFLOW1(s0) { var s = String(s0).replace(/[\\r\\n]+/g, " ").replace(/\\s+/g, " ").replace(/^\\s+|\\s+$/g, "").toUpperCase();\n' +
        '  if (!s.length) return { lines: [], fs: FSMAX, lw: [], bw: 0, bh: 0, tk: [] };\n' +
        '  var u = units(s, 2), best = null, bs = -1, bfs = 0;\n' +
        '  for (var nl = 1; nl <= Math.min(MAXL, u.length); nl++) { var ls = bestPart(u, nl, wdW), mx = 0, mn = 1e9;\n' +
        '    for (var j = 0; j < ls.length; j++) { var wj = wdW(ls[j]); mx = Math.max(mx, wj); mn = Math.min(mn, wj); }\n' +
        '    var f = Math.min(FSMAX, ZW/(mx*1.06), ZH/((nl - 1)*LEAD + CAP + 0.1)), sc = f*Math.pow(mn/mx, 0.12);\n' +
        '    if (sc > bs + 0.5) { bs = sc; best = ls; bfs = f; } }\n' +
        // per-line tracking (1/1000 em) so every line spans ZW
        '  var lw = [], tk = []; for (var j = 0; j < best.length; j++) { var nat = wdW(best[j]), n = best[j].length;\n' +
        '    var t = (n > 1) ? Math.max(0, Math.min(1100, (ZW/bfs - nat)*1000/(n - 1))) : 0; tk.push(t); lw.push((nat + t*(n - 1)/1000)*bfs); }\n' +
        '  var bw = 0; for (var j = 0; j < lw.length; j++) bw = Math.max(bw, lw[j]);\n' +
        '  return { lines: best, fs: bfs, lw: lw, bw: bw, bh: ((best.length - 1)*LEAD + CAP)*bfs, tk: tk }; }\n' +
        'function LINESAT(s0, fs) { var s = String(s0).replace(/[\\r\\n]+/g, " ").replace(/\\s+/g, " ").replace(/^\\s+|\\s+$/g, "").toUpperCase();\n' +
        '  if (!s.length) return { lines: [], fs: fs, lw: [], bw: 0, bh: 0, tk: [] };\n' +
        '  var u = units(s, 2), best = null;\n' +
        '  for (var nl = 1; nl <= Math.min(MAXL, u.length); nl++) { best = bestPart(u, nl, wdW); var mx = 0; for (var j = 0; j < best.length; j++) mx = Math.max(mx, wdW(best[j])); if (mx*1.06*fs <= ZW*1.002) break; }\n' +
        '  var lw = [], tk = []; for (var j = 0; j < best.length; j++) { var nat = wdW(best[j]), n = best[j].length;\n' +
        '    var t = (n > 1) ? Math.max(0, Math.min(1100, (ZW/fs - nat)*1000/(n - 1))) : 0; tk.push(t); lw.push((nat + t*(n - 1)/1000)*fs); }\n' +
        '  var bw = 0; for (var j = 0; j < lw.length; j++) bw = Math.max(bw, lw[j]);\n' +
        '  return { lines: best, fs: fs, lw: lw, bw: bw, bh: ((best.length - 1)*LEAD + CAP)*fs, tk: tk }; }\n';
    // grade-1 braille of the phrase being spoken (dots 1..6 -> bits)
    var BRL =
        'var BRM = {a:1,b:3,c:9,d:25,e:17,f:11,g:27,h:19,i:10,j:26,k:5,l:7,m:13,n:29,o:21,p:15,q:31,r:23,s:14,t:30,u:37,v:39,w:58,x:45,y:61,z:53};\n' +
        'function brl(s) { s = String(s).toLowerCase().replace(/[\\u00e1\\u00e0\\u00e2\\u00e4]/g, "a").replace(/[\\u00e9\\u00e8\\u00ea\\u00eb]/g, "e").replace(/[\\u00ed\\u00ec\\u00ee\\u00ef]/g, "i").replace(/[\\u00f3\\u00f2\\u00f4\\u00f6]/g, "o").replace(/[\\u00fa\\u00f9\\u00fb\\u00fc]/g, "u").replace(/\\u00f1/g, "n").replace(/\\u00e7/g, "c");\n' +
        '  var o = "", digs = "jabcdefghi"; for (var i = 0; i < s.length; i++) { var c = s.charAt(i);\n' +
        '    if (BRM[c]) o += String.fromCharCode(0x2800 + BRM[c]);\n' +
        '    else if (/[0-9]/.test(c)) o += String.fromCharCode(0x283C) + String.fromCharCode(0x2800 + BRM[digs.charAt(parseInt(c, 10))]);\n' +
        '    else if (/\\s/.test(c) && o.length && o.charAt(o.length - 1) != String.fromCharCode(0x2800)) o += String.fromCharCode(0x2800); }\n' +
        '  return o.replace(/\\u2800+$/, ""); }\n';
    var MIXO =
        'function mixO(a, b, k) { if (a === null || a === undefined) return b; if (b === null || b === undefined) return b;\n' +
        '  if (typeof b == "number") return (typeof a == "number") ? a + (b - a)*k : b;\n' +
        '  if (b instanceof Array) { var r = []; for (var i = 0; i < b.length; i++) r.push((a instanceof Array && i < a.length) ? mixO(a[i], b[i], k) : b[i]); return r; }\n' +
        '  if (typeof b == "object") { var o = {}; for (var key in b) o[key] = mixO(a[key], b[key], k); return o; }\n' +
        '  return b; }\n';

    // ------------------------------------------------------------ helpers
    function tr(layer, mn) { return layer.property("ADBE Transform Group").property(mn); }
    function fxAdd(layer, mn) { return layer.property("ADBE Effect Parade").addProperty(mn); }
    function pp(e, n) { return e.property(e.matchName + "-" + n); }
    function addSlider(layer, name, value) { var f = fxAdd(layer, "ADBE Slider Control"); f.name = name; f.property(1).setValue(value); return f; }
    function addColorCtl(layer, name, rgba) { var f = fxAdd(layer, "ADBE Color Control"); f.name = name; f.property(1).setValue(rgba); return f; }
    function fillFx(layer, colorExpr) { var f = fxAdd(layer, "ADBE Fill"); pp(f, "0002").expression = colorExpr; return f; }
    function pal(i) { return 'comp("mainComp").layer("mainControl").effect("' + i + '")("Color").value'; }
    function textDoc(t) { return t.property("ADBE Text Properties").property("ADBE Text Document"); }
    function makeText(comp, str, font, size, just) {
        var t = comp.layers.addText(str);
        var p = textDoc(t); var d = p.value;
        try { d.resetCharStyle(); } catch (e1) {}
        try { d.resetParagraphStyle(); } catch (e2) {}
        d.font = font; d.fontSize = size;
        d.applyFill = true; d.fillColor = [INK[0], INK[1], INK[2]]; d.applyStroke = false;
        d.justification = just; d.tracking = 0;
        try { d.fontCapsOption = FontCapsOption.FONT_NORMAL_CAPS; } catch (e3) {}
        try { d.fauxBold = false; d.fauxItalic = false; } catch (e4) {}
        p.setValue(d);
        return t;
    }
    function shapeLayer(comp, name) {
        var s = comp.layers.addShape(); s.name = name;
        tr(s, "ADBE Anchor Point").setValue([0, 0]); tr(s, "ADBE Position").setValue([0, 0]);
        return s;
    }
    function root(L) { return L.property("ADBE Root Vectors Group"); }
    // a glyph from the generated contours (radius 100 units), even-odd filled
    function glyphGroup(L, gname, key, colorExpr, offset) {
        var g = root(L).addProperty("ADBE Vector Group"); g.name = gname;
        var cs = G[key];
        for (var k = 0; k < cs.length; k++) {
            g = root(L).property(gname);
            var sh = g.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group");
            var S = new Shape(); S.vertices = cs[k]; S.closed = true; sh.property("ADBE Vector Shape").setValue(S);
        }
        g = root(L).property(gname);
        var f = g.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
        f.property("ADBE Vector Fill Color").expression = colorExpr;
        try { f.property("ADBE Vector Fill Rule").setValue(2); } catch (e) {}
        g = root(L).property(gname);
        if (offset) g.property("ADBE Vector Transform Group").property("ADBE Vector Position").setValue(offset);
        return root(L).property(gname);
    }
    function glyphLayer(comp, name, key, colorExpr) { var L = shapeLayer(comp, name); glyphGroup(L, "g", key, colorExpr); return L; }
    function rectGroup(L, gname, colorExpr) {
        var g = root(L).addProperty("ADBE Vector Group"); g.name = gname;
        g = root(L).property(gname); g.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
        g = root(L).property(gname); var f = g.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
        f.property("ADBE Vector Fill Color").expression = colorExpr;
        return root(L).property(gname);
    }
    function rectProp(g, mn) { return g.property("ADBE Vectors Group").property(1).property(mn); }
    function makeController(comp) {
        var c = comp.layers.addNull(DUR); c.name = "controller";
        var en = addSlider(c, "enter", 0).property(1); en.setValueAtTime(0, 0); en.setValueAtTime(1.0, 100);
        var ex = addSlider(c, "exit", 0).property(1); ex.setValueAtTime(DUR - 1.0, 0); ex.setValueAtTime(DUR, 100);
        return c;
    }
    function markers(comp, phrases) {   // director-style: "0" one frame before, "%" per word, "100" hold
        for (var i = 0; i < phrases.length; i++) {
            var t0 = phrases[i][0], dw = phrases[i][1], n = phrases[i][2];
            comp.markerProperty.setValueAtTime(t0, new MarkerValue("0"));
            for (var k = 1; k <= n; k++) comp.markerProperty.setValueAtTime(t0 + 1 / FPS + (k - 1) * dw, new MarkerValue(String(Math.round(k / n * 100))));
            if (i < phrases.length - 1) comp.markerProperty.setValueAtTime(phrases[i + 1][0] - 2 / FPS, new MarkerValue("100"));
        }
    }
    function simTexts(tb, phrases, texts) {
        var p = textDoc(tb);
        for (var i = 0; i < texts.length; i++) { var d = p.value; d.text = texts[i]; p.setValueAtTime(Math.max(0, phrases[i][0] + 1 / FPS), d); }
    }
    var preFolder, shotsFolder;

    // ------------------------------------------------------------ the lockup (the whole sticker, in the text comp)
    // o: { name, sample, type: "heavy"|"wide", just, ZW, ZH, FSMAX, MAXL, lay (JS defining LAY(R, X)),
    //      flowers, tab, tm, cr, sats, panel: "rect"|"bloom"|"strip"|null, seed size }
    function makeLockup(o) {
        var c = app.project.items.addComp(o.name, W, H, 1, DUR, FPS); c.parentFolder = preFolder;
        c.motionBlur = true; c.shutterAngle = 180; c.shutterPhase = -90;
        var REF = (o.type == "wide") ? REFLOW_W : REFLOW_H;
        var ZONE = 'var ZONES = ' + (o.zones || ('[[' + o.ZW + ', ' + o.ZH + ', 1]]')) + ', ZW = ZONES[0][0], ZH = ZONES[0][1], FSMAX = ' + o.FSMAX + ', MAXL = ' + o.MAXL + ';\n' +
            'function SECFIT(texts) { var bv = 0, bf = FSMAX, bs = -1; for (var z = 0; z < ZONES.length; z++) { ZW = ZONES[z][0]; ZH = ZONES[z][1]; var f = FSMAX;\n' +
            '    for (var k = 0; k < texts.length; k++) f = Math.min(f, REFLOW1(texts[k]).fs); if (f*ZONES[z][2] > bs) { bs = f*ZONES[z][2]; bv = z; bf = f; } }\n' +
            '  ZW = ZONES[bv][0]; ZH = ZONES[bv][1]; return { fs: bf, v: bv }; }\n' +
            'function nonEmpty(t) { return String(t).replace(/\\s/g, "").length > 0; }\n';
        var kids = [];
        var body = shapeLayer(c, "body (vinyl)"); var bg0 = rectGroup(body, "b", TRI + 'VIN.concat([1]);');
        rectProp(bg0, "ADBE Vector Rect Size").expression = JREAD + 'var Y = J.L.Y, k = (J.WB === undefined || !J.L.tb) ? 1 : J.WB; Y ? [Math.max(0, Y[2])*k, Math.max(0, Y[3])*Math.sqrt(k)] : [0, 0];';
        bg0 = root(body).property("b"); rectProp(bg0, "ADBE Vector Rect Roundness").setValue(36);
        tr(body, "ADBE Position").expression = JREAD + 'var Y = J.L.Y; Y ? [Y[0], Y[1]] : [540, 960];';
        kids.push(body);
        var ts = c.layers.addText('{"L":{"F":[],"S":[],"B":null,"P":null,"K":[],"T":null,"TM":null,"CR":null,"Y":null,"tx":540,"ty":960},"T0":[540,960],"W":[],"TE":0,"t1":1000000,"K":0,"ra":0,"sp":0,"B":{"s":"","n":0},"SS":[0,0,0,0,0],"WB":0,"fs":100}'); ts.name = "typeset"; ts.guideLayer = true; tr(ts, "ADBE Opacity").setValue(0);
        (function () { var d = textDoc(ts).value; d.font = F_HEAVY; d.fontSize = 10; textDoc(ts).setValue(d); })();   // no stray font in the manifest
        // -- panel (ink): the photo's black frame (04), the giant bloom (06), the conveyor strip (03)
        if (o.panel == "rect" || o.panel == "strip") {
            var pl = shapeLayer(c, "panel"); var pg = rectGroup(pl, "p", TRI + 'INK.concat([1]);');
            rectProp(pg, "ADBE Vector Rect Size").expression = JREAD + 'var P = J.L.P; P ? [P.w, P.h] : [0, 0];';
            pg = root(pl).property("p"); rectProp(pg, "ADBE Vector Rect Roundness").setValue(o.panel == "strip" ? 22 : 30);
            tr(pl, "ADBE Position").expression = JREAD + 'var P = J.L.P; P ? [P.x, P.y] : [540, 960];';
            kids.push(pl);
            if (o.panel == "strip") {
                // vinyl flowers rolling along the strip at one constant speed (a conveyor), cropped by the strip
                var cm = shapeLayer(c, "strip matte"); var cg = rectGroup(cm, "p", '[1, 1, 1, 1];');
                rectProp(cg, "ADBE Vector Rect Size").expression = JREAD + 'var P = J.L.P; P ? [P.w, P.h] : [0, 0];';
                cg = root(cm).property("p"); rectProp(cg, "ADBE Vector Rect Roundness").setValue(22);
                tr(cm, "ADBE Position").expression = JREAD + 'var P = J.L.P; P ? [P.x, P.y] : [540, 960];';
                var cv = shapeLayer(c, "conveyor");
                var fg = glyphGroup(cv, "f", "flower", TRI + 'VIN.concat([1]);');
                fg.property("ADBE Vector Transform Group").property("ADBE Vector Rotation").expression =
                    HDR_T + JREAD + 'var P = J.L.P, d = P ? 0.8*P.h : 100; var x = (FLOW*FLOW*150 + 45)*time; -x/(d/2)*180/Math.PI;';
                var rp = root(cv).addProperty("ADBE Vector Filter - Repeater");
                rp.property("ADBE Vector Repeater Copies").setValue(9);
                rp.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").expression =
                    JREAD + 'var P = J.L.P, d = P ? 0.8*P.h : 100; [d*1.16*200/d, 0];';
                tr(cv, "ADBE Scale").expression = JREAD + 'var P = J.L.P, d = P ? 0.8*P.h : 0; [d/2, d/2];';
                tr(cv, "ADBE Position").expression = HDR_T + JREAD +
                    'var P = J.L.P; if (!P) { [540, 960]; } else { var d = 0.8*P.h, sp = 1.16*d, x = (FLOW*FLOW*150 + 45)*time;\n' +
                    '  [P.x - P.w/2 - sp + ((-x % sp) + sp) % sp, P.y]; }';
                cm.moveBefore(cv);
                cv.setTrackMatte(cm, TrackMatteType.ALPHA);
                kids.push(cm); kids.push(cv);
            }
        } else if (o.panel == "bloom") {
            var bl = glyphLayer(c, "panel", "bloom", TRI + 'INK.concat([1]);');
            tr(bl, "ADBE Position").expression = JREAD + 'var P = J.L.P; P ? [P.x, P.y] : [540, 960];';
            tr(bl, "ADBE Scale").expression = JREAD + 'var P = J.L.P; P ? [P.d/2, P.d/2] : [0, 0];';
            tr(bl, "ADBE Rotate Z").expression = JREAD + 'J.ra*0.5;';
            kids.push(bl);
        }
        // -- flowers (ink)
        for (var k = 0; k < (o.flowers || 0); k++) {
            var fl = glyphLayer(c, "flower " + k, "flower", TRI + 'INK.concat([1]);');
            tr(fl, "ADBE Position").expression = JREAD + 'var F = J.L.F[' + k + ']; F ? [F[0], F[1]] : [540, 960];';
            tr(fl, "ADBE Scale").expression = JREAD + 'var F = J.L.F[' + k + ']; F ? [F[2]/2, F[2]/2] : [0, 0];';
            tr(fl, "ADBE Rotate Z").expression = JREAD + 'var F = J.L.F[' + k + ']; F ? (J.ra + J.sp)*F[3] + ' + (k * 17) + ' : 0;';
            kids.push(fl);
        }
        // -- braille: the phrase, embossed cell by cell
        var br = makeText(c, "", F_BRL, 60, ParagraphJustification.LEFT_JUSTIFY); br.name = "braille";
        textDoc(br).expression = TRI + JREAD + 'var s = J.B.s.substr(0, J.B.n);\n' +
            'style.setText(s.length ? s : " ").setFont("' + F_BRL + '").setFontSize(Math.max(1, J.L.B ? J.L.B.fs : 1)).setTracking(0).setApplyFill(true).setFillColor(INK).setApplyStroke(false);';
        tr(br, "ADBE Anchor Point").setValue([0, 0]);
        tr(br, "ADBE Position").expression = JREAD + 'var B = J.L.B; B ? [B.x, B.y] : [540, 960];';
        kids.push(br);
        // -- the type (the director's textBlock): reflow + size from the zone; each word buds on its marker
        var tb = makeText(c, o.sample, (o.type == "wide") ? F_WIDE : F_HEAVY, 120, o.just); tb.name = "textBlock";
        var TEXP = TRI + ZONE + REF + PHR +
            'var PS = phrs(thisComp, time).st, TX = [];\n' +
            'for (var k = 0; k < PS.length; k++) { var tx = String(thisProperty.valueAtTime(PS[k] + 2/30)); if (nonEmpty(tx)) TX.push(tx); }\n' +
            'if (!TX.length && nonEmpty(value)) TX.push(String(value));\n' +
            'var F = SECFIT(TX), R = REFLOW1(value);\n' +
            'var st = style.setText(R.lines.join("\\r")).setFont("' + ((o.type == "wide") ? F_WIDE : F_HEAVY) + '").setFontSize(R.fs).setAutoLeading(false).setLeading(R.fs*LEAD)' +
            '.setApplyFill(true).setFillColor(INK).setApplyStroke(false).setAllCaps(false)' + ((o.type == "wide") ? '.setTracking(0);\n' +
            'var pos = 0; for (var i = 0; i < R.lines.length; i++) { var n = R.lines[i].length; if (n > 1) st = st.setTracking(R.tk[i], pos, n - 1); pos += n + 1; }\n' : '.setTracking(TRK);\n') +
            'st;';
        textDoc(tb).expression = TEXP;
        tr(tb, "ADBE Anchor Point").expression = '[0, 0];';
        tr(tb, "ADBE Position").expression = JREAD + '[J.T0[0], J.T0[1]];';
        // bud: Scale 0 at amount 100, each word around its own centre; overshoot = negative amount
        var ans = tb.property("ADBE Text Properties").property("ADBE Text Animators");
        var an = ans.addProperty("ADBE Text Animator"); an.name = "bud";
        an.property("ADBE Text Animator Properties").addProperty("ADBE Text Scale 3D").setValue([0, 0, 0]);
        an = ans.property("bud");
        var sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
        sel.property("ADBE Text Range Type2").setValue(3);   // words
        sel.property("ADBE Text Expressible Amount").expression =
            'if (thisLayer.name == "__cuco_fit_scratch") { 0; } else {\n' + TRI + FN + JREAD +
            'var i = textIndex - 1, N = Math.max(1, textTotal), Wt = J.W || [], a = 0;\n' +
            'if (Wt.length) { var tw = Math.max(Wt[Math.min(i, Wt.length - 1)], J.TE + 0.05*i), p = (time - tw)/0.26;\n' +
            '  a = 100*(1 - BUD(p));\n' +
            '  if (J.t1 < 1e5) { var r = (time - (J.t1 - 0.14 - (N - 1 - i)*0.02))/0.1; if (r > 0) a = Math.max(a, 100*cl(r)*cl(r)); } }\n' +
            'a; }';
        var more = tb.property("ADBE Text Properties").property("ADBE Text More Options");
        try { more.property("ADBE Text Anchor Point Option").setValue(2); } catch (eA) { log.push("  anchor grouping: " + eA); }
        try { more.property("ADBE Text Anchor Point Align").setValue([0, -32]); } catch (eB) {}
        kids.push(tb);
        // -- the tab: three asterisks; TM and (c) marks
        if (o.tab) {
            var tl = shapeLayer(c, "tab");
            for (var q = 0; q < 3; q++) glyphGroup(tl, "s" + q, "star", TRI + 'INK.concat([1]);', [(q - 1) * 240, 0]);
            tr(tl, "ADBE Position").expression = JREAD + 'var T = J.L.T; T ? [T.x, T.y] : [540, 960];';
            tr(tl, "ADBE Scale").expression = JREAD + 'var T = J.L.T, k = (J.SS && J.SS.length > 4) ? J.SS[4] : 1; T ? [k*T.s/2, k*T.s/2] : [0, 0];';
            for (var q2 = 0; q2 < 3; q2++) root(tl).property("s" + q2).property("ADBE Vector Transform Group").property("ADBE Vector Rotation").expression = JREAD + '45*J.K + ' + (q2 * 15) + ';';
            kids.push(tl);
        }
        function mark(nm, ch, key) {
            var m = makeText(c, ch, F_HEAVY, 100, ParagraphJustification.CENTER_JUSTIFY); m.name = nm;
            tr(m, "ADBE Anchor Point").expression = 'var r = sourceRectAtTime(0, false); [r.left + r.width/2, r.top + r.height/2];';
            tr(m, "ADBE Position").expression = JREAD + 'var M = J.L.' + key + '; M ? [M.x, M.y] : [540, 960];';
            tr(m, "ADBE Scale").expression = JREAD + 'var M = J.L.' + key + '; M ? [M.s, M.s] : [0, 0];';
            textDoc(m).expression = TRI + 'style.setText("' + ch + '").setFont("' + F_HEAVY + '").setFontSize(100).setFillColor(INK);';
            kids.push(m);
        }
        if (o.tm) mark("tm", "\\u2122", "TM");
        if (o.cr) mark("copyright", "\\u00A9", "CR");
        // -- satellites: open-centre asterisks fused on by a neck of vinyl; PRESSURE scatters more of them
        for (var si = 0; si < (o.sats || 0); si++) {
            var sl = glyphLayer(c, "sat " + si, "star", TRI + 'INK.concat([1]);');
            tr(sl, "ADBE Position").expression = JREAD + 'var S = J.L.S[' + si + ']; S ? [S[0], S[1]] : [540, 960];';
            tr(sl, "ADBE Scale").expression = JREAD + 'var S = J.L.S[' + si + '], k = (J.SS && J.SS[' + si + ']) ? J.SS[' + si + '] : 0; S ? [k*S[2]/2, k*S[2]/2] : [0, 0];';
            tr(sl, "ADBE Rotate Z").expression = JREAD + '45*J.K + ' + (si * 22.5) + ';';
            kids.push(sl);
        }
        // -- the seed: a black flower in a vinyl dot at the frame centre, where every shot starts and ends
        var sd = glyphLayer(c, "seed", "flower", TRI + 'INK.concat([1]);');
        tr(sd, "ADBE Position").setValue([540, 960]);
        tr(sd, "ADBE Scale").expression = HDR_T + 'var s = SEEDS(time)*' + (o.seed || 64) + '; [s, s];';
        tr(sd, "ADBE Rotate Z").expression = HDR_T + '120*(1 - SEEDS(time)) + 40*FLOW*time;';
        // -- the rig: the whole sticker divides out of the seed and fuses back into it
        var rig = c.layers.addNull(DUR); rig.name = "rig";
        tr(rig, "ADBE Anchor Point").setValue([540, 960, 0]); tr(rig, "ADBE Position").setValue([540, 960, 0]);
        for (var kk = 0; kk < kids.length; kk++) { kids[kk].parent = rig; }
        tr(rig, "ADBE Scale").expression = HDR_T + 'var s = 100*RIGS(time); [s, s];';
        tr(rig, "ADBE Rotate Z").expression = HDR_T + 'var s = RIGS(time); TILT + 34*(1 - Math.min(1, s));';
        // -- typeset: the layout brain, once per frame
        ts.moveToBeginning();
        textDoc(ts).expression = HDR_T + DC + PHR + ZONE + REF + BRL + MIXO + o.lay +
            'var FT = Math.round(time*30)/30, TB = thisComp.layer("textBlock");\n' +
            'var P = phrs(thisComp, FT), ix = Math.max(0, P.ix), TX = [];\n' +
            'for (var k = 0; k < P.st.length; k++) { var tx = String(TB.text.sourceText.valueAtTime(P.st[k] + 2/30)); if (nonEmpty(tx)) TX.push(tx); }\n' +
            'var CUR = String(TB.text.sourceText.valueAtTime(FT)); if (!TX.length && nonEmpty(CUR)) TX.push(CUR);\n' +
            // each phrase fills the zone (its own size); the section's envelope of all phrases is the sticker's stable frame; F.fs (smallest fit) sets the layout's units
            'var F = SECFIT(TX), EW = 0, EH = 0;\n' +
            'for (var k = 0; k < TX.length; k++) { var Q = REFLOW1(TX[k]); EW = Math.max(EW, Q.bw); EH = Math.max(EH, Q.bh); }\n' +
            'function RF(t) { var tt = String(TB.text.sourceText.valueAtTime(t)), Rr = REFLOW1(tt); Rr.tfs = Rr.fs; Rr.fs = F.fs; Rr.br = brl(Rr.lines.join(" ")); Rr.cbh = Rr.bh; Rr.cbw = Rr.bw; Rr.bw = EW; Rr.bh = EH; Rr.v = F.v; return Rr; }\n' +
            'var R = RF(FT);\n' +
            'var X = { ix: ix, SEC: SEC, PRES: PRES, FORM: FORM, R: DCR };\n' +
            'var Wt0 = (P.t0 >= 0) ? wordsIn(thisComp, P.t0, P.t1) : [];\n' +
            'R.lp = R.lines.length; if (Wt0.length) { var lp = 0, wi = 0; for (var li = 0; li < R.lines.length; li++) { var tw0 = Math.max(Wt0[Math.min(wi, Wt0.length - 1)], TE + 0.05*wi); lp += cl((FT - tw0)/0.22); wi += R.lines[li].split(" ").length; }\n' +
            '  if (P.t1 < 1e5) lp *= 1 - cl((FT - (P.t1 - 0.16))/0.12); R.lp = lp; }\n' +
            'var Lc = LAY(R, X), L = Lc, GL = 0.34;\n' +
            'if (P.ix > 0 && FT - P.t0 < GL) { var R0 = RF(P.st[P.ix - 1] + 2/30); R0.lp = 0; var L0 = LAY(R0, { ix: ix - 1, SEC: SEC, PRES: PRES, FORM: FORM, R: DCR }); L = mixO(L0, Lc, cv("glide", (FT - P.t0)/GL)); }\n' +
            // words of this phrase (on their markers); the tab and satellites click on every word
            'var Wt = (P.t0 >= 0) ? wordsIn(thisComp, P.t0, P.t1) : [], K = wordsUpTo(thisComp, FT);\n' +
            'var W0 = wordsIn(thisComp, P.st.length ? P.st[0] : 0, (P.st.length > 1) ? P.st[1] : 1e6), SS = [];\n' +
            'var TL0 = W0.length ? Math.max(W0[W0.length - 1], TE + 0.06*(W0.length - 1)) + 0.3 : TE + 0.1;\n' +
            'for (var q = 0; q < 4; q++) SS.push(q < Math.round(1 + 3*PRES) ? BUD((FT - TL0 - 0.12*q)/0.3) : 0);\n' +
            'SS.push(BUD((FT - (W0.length ? Math.max(W0[0], TE) : TE + 0.1))/0.3));\n' +
            // ratchet: each new phrase turns the flowers 60 degrees with a damped settle (6-fold: same pose)
            'var ra = 0; if (P.ix > 0) ra = 60*P.ix + 60*(BUD((FT - P.t0)/0.42) - 1);\n' +
            'if (thisComp.marker.numKeys == 0) { var tq = Math.max(0, FT - TE), kq = Math.floor(tq/1.6); ra = 60*kq + 60*BUD((tq - kq*1.6)/0.42); }\n' +
            'var sp = FLOW*FLOW*36*time;\n' +
            // emboss: a machine at one constant rate, finishing before the phrase does
            // WB: how much of the phrase has budded (the body grows with the voice and shrinks with the retract)
            'var NW = R.lines.length ? R.lines.join(" ").split(" ").length : 0, WB = 0;\n' +
            'if (TX.length) { WB = W0.length ? BUD((FT - Math.max(W0[0], TE))/0.34) : 1; }\n' +
            // the embosser runs once the phrase has landed, and its cells retract with the words
            'var n = R.br.length, TLW = Wt.length ? Math.max(Wt[Math.min(NW, Wt.length) - 1], TE + 0.06*(NW - 1)) : TE;\n' +
            'var BE = Math.min(P.t1 - 0.18, XS) - 0.05, BS = Math.min(Math.max(P.t0, TE, TLW + 0.25), BE - 0.25);\n' +
            'var RATE = Math.max(14 + 26*FLOW, n/Math.max(0.2, (BE - BS)*0.85)), bn = Math.max(0, Math.min(n, Math.floor((FT - BS)*RATE + 1)));\n' +
            'if (P.t1 < 1e5) bn = Math.min(bn, Math.floor(n*(1 - cl((FT - (P.t1 - 0.16))/0.1))));\n' +
            'if (thisComp.marker.numKeys == 0) bn = n;\n' +
            'if (WB < 0.9) bn = 0;\n' +
            'JSON.stringify({ L: L, T0: [Lc.tx, Lc.ty], W: Wt, TE: TE, t1: P.t1, K: K, ra: ra, sp: sp, B: { s: R.br, n: bn }, SS: SS, WB: WB, fs: R.fs });';
        for (var z = 1; z <= c.numLayers; z++) { try { c.layer(z).motionBlur = true; } catch (eM) {} }
        return c;
    }

    // ------------------------------------------------------------ the shot: three copies of the slot
    function dieCut(L, mode) {
        var m1 = fxAdd(L, "ADBE Minimax"); m1.name = "die dilate";
        pp(m1, "0001").setValue(2); pp(m1, "0003").setValue(2); pp(m1, "0002").expression = TRI + DC + '0.45*DCR + DCC;';
        var m2 = fxAdd(L, "ADBE Minimax"); m2.name = "die close";
        pp(m2, "0001").setValue(1); pp(m2, "0003").setValue(2); pp(m2, "0002").expression = TRI + DC + 'DCC;';
        var gb = fxAdd(L, "ADBE Gaussian Blur 2"); gb.name = "die round";
        pp(gb, "0003").setValue(0); pp(gb, "0001").expression = TRI + DC + '1.5*DCR;';
        var lv = fxAdd(L, "ADBE Pro Levels2"); lv.name = "die cut";
        pp(lv, "0032").setValue(0.26); pp(lv, "0033").setValue(0.32);
        if (mode == "outline") { var m3 = fxAdd(L, "ADBE Minimax"); m3.name = "die outline"; pp(m3, "0001").setValue(2); pp(m3, "0003").setValue(2); pp(m3, "0002").setValue(5); }
        fillFx(L, TRI + (mode == "outline" ? 'INK.concat([1]);' : 'VIN.concat([1]);'));
    }
    function slotCopies(shot, tcomp) {
        var names = ["cut outline", "cut vinyl", "ink"];
        var out = [];
        for (var i = 0; i < 3; i++) {
            // not collapsed: the slot comp renders once per frame and the three copies share it (3x faster);
            // the copies sit at identity, and the motion blur happens inside the text comp
            var L = shot.layers.add(tcomp); L.name = tcomp.name; L.collapseTransformation = false; L.motionBlur = false;
            L.comment = names[i];
            if (i < 2) dieCut(L, i == 0 ? "outline" : "vinyl");
            else tr(L, "ADBE Position").expression = HDR_S +   // misregistration: the print lands off the cut
                'var a = hsh(SEC*5.3 + 2.1)*2*Math.PI, d = 1.5 + 10*PRES; [540 + d*Math.cos(a), 960 + d*Math.sin(a)];';
            out.push(L);
        }
        return out;
    }
    // the wall: tiny vinyl asterisks planted near the edges, one more every section (the garden grows)
    var GARDEN = [[70, 70], [1010, 70], [70, 1850], [1010, 1850], [190, 330], [905, 300], [95, 1460], [985, 1580],
                  [330, 120], [760, 1815], [55, 940], [1030, 1110], [455, 1860], [640, 55]];
    function garden(shot) {
        var L = shapeLayer(shot, "garden");
        for (var k = 0; k < GARDEN.length; k++) {
            var g = glyphGroup(L, "s" + k, "star", TRI + 'VIN.concat([1]);', GARDEN[k]);
            var gt = g.property("ADBE Vector Transform Group");
            var sz = 13 + 4 * ((k * 7) % 3);
            gt.property("ADBE Vector Scale").expression = HDR_S +
                'var k = ' + k + ', n = Math.min(' + GARDEN.length + ', 4 + SEC), s = 0;\n' +
                'if (k < n - 1 || (k == n - 1 && SEC == 0)) s = 1; else if (k == n - 1) s = BUD((time - e0 - 0.3)/0.3);\n' +
                '[' + sz + '*s, ' + sz + '*s];';
            gt.property("ADBE Vector Rotation").setValue((k * 37) % 90);
        }
        return L;
    }
    function newShot(name) {
        var c = app.project.items.addComp(name, W, H, 1, DUR, FPS); c.parentFolder = shotsFolder;
        c.motionBlur = true; c.shutterAngle = 180; c.shutterPhase = -90;
        c.motionBlurSamplesPerFrame = 12; c.motionBlurAdaptiveSampleLimit = 48;
        makeController(c);
        var g = c.layers.addSolid([1, 1, 1], "wall", W, H, 1, DUR); fillFx(g, pal(1)); g.moveToEnd();
        garden(c).moveBefore(g);
        return c;
    }
    // a shot-level rig that moves with the text comp's rig (for the media, which must stay a top-level slot)
    function shotRig(shot) {
        var r = shot.layers.addNull(DUR); r.name = "media rig";
        tr(r, "ADBE Anchor Point").setValue([540, 960, 0]); tr(r, "ADBE Position").setValue([540, 960, 0]);
        return r;
    }
    function wireRig(r) {
        tr(r, "ADBE Scale").expression = HDR_S + 'var s = 100*RIGS(time); [s, s];';
        tr(r, "ADBE Rotate Z").expression = HDR_S + 'var s = RIGS(time); TILT + 34*(1 - Math.min(1, s));';
    }
    // media: printed on the vinyl in the style's three inks (ink, field, vinyl)
    function printMedia(L) {
        var md = fxAdd(L, "ADBE PS Median"); pp(md, "0001").expression = TRI + 'Math.round(1 + 5*FORM);';
        fxAdd(L, "ADBE Black&White");
        var al = fxAdd(L, "ADBE AutoLevels");
        var lv = fxAdd(L, "ADBE Easy Levels2"); pp(lv, "0003").setValue(0.08); pp(lv, "0004").setValue(0.92); pp(lv, "0005").setValue(1.15);
        var po = fxAdd(L, "ADBE Posterize"); pp(po, "0001").setValue(3);
        var tn = fxAdd(L, "CC Toner"); pp(tn, "0005").setValue(2);
        pp(tn, "0001").expression = pal(2) + ';'; pp(tn, "0002").expression = pal(1) + ';'; pp(tn, "0003").expression = pal(3) + ';';
    }
    var photoIdx = 0;
    function makeFrameComp(name, w, h, photo) {
        var c = app.project.items.addComp(name, w, h, 1, DUR, FPS); c.parentFolder = preFolder;
        var ph = c.layers.addSolid([0.5, 0.5, 0.5], "placeholder (replace with media)", w, h, 1, DUR);
        ph.guideLayer = true;
        if (SIM && photo) {
            var it = app.project.importFile(new ImportOptions(new File(photo)));
            it.parentFolder = preFolder;
            var L = c.layers.add(it); var sc = Math.min(w / it.width, h / it.height) * 100; tr(L, "ADBE Scale").setValue([sc, sc]);   // "fit", like the director
        }
        return c;
    }
    var COVER = 'var S = thisLayer.source, k = 1;\n' +
        'try { var Lm = S.layer(1); if (Lm.source && Lm.source.width > 0) { var sc = Lm.transform.scale.value; var mw = Lm.source.width*Math.abs(sc[0])/100, mh = Lm.source.height*Math.abs(sc[1])/100; if (mw > 1 && mh > 1) k = Math.max(S.width/mw, S.height/mh); } } catch (err) {}\n';
    // the media layer + its window matte, both on the shot rig, placed from the text comp's typeset
    function TSREAD(tname) { return 'var J = JSON.parse(String(thisComp.layer("' + tname + '").source.layer("typeset").text.sourceText.valueAtTime(Math.round(time*30)/30)));\n'; }

    // ============================================================ BUILD
    app.purge(PurgeTarget.ALL_CACHES);
    while (app.project.numItems > 0) { app.project.item(1).remove(); }
    app.project.bitsPerChannel = 8;
    try { app.project.expressionEngine = "javascript-1.0"; } catch (eE) {}
    var mainComp = app.project.items.addComp("mainComp", W, H, 1, DUR * 2, FPS);
    shotsFolder = app.project.items.addFolder("ORIGINAL_SHOTS");
    preFolder = app.project.items.addFolder("PRECOMPS");
    var mcL = mainComp.layers.addNull(DUR * 2); mcL.name = "mainControl";
    addSlider(mcL, "FORM", 50); addSlider(mcL, "FLOW", 50); addSlider(mcL, "PRESSURE", 25);
    addColorCtl(mcL, "1", FIELD); addColorCtl(mcL, "2", VINYL); addColorCtl(mcL, "3", INK);
    // the style's timing curves (0 -> 100 over 1 s): reshape them in the Graph Editor
    function curveKeys(name, keys, eases, lastLinear) {
        var p = addSlider(mcL, "curve " + name, 0).property(1);
        for (var i = 0; i < keys.length; i++) p.setValueAtTime(keys[i][0], keys[i][1]);
        for (var k = 1; k <= p.numKeys; k++) p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        for (var k2 = 1; k2 <= p.numKeys; k2++) p.setTemporalEaseAtKey(k2, [new KeyframeEase(eases[k2 - 1][0], eases[k2 - 1][1])], [new KeyframeEase(eases[k2 - 1][2], eases[k2 - 1][3])]);
        if (lastLinear) p.setInterpolationTypeAtKey(p.numKeys, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
    }
    curveKeys("arrive", [[0, 0], [1, 100]], [[0, 33, 0, 12], [0, 85, 0, 33]]);                         // designed arrival: fast, long settle
    curveKeys("divide", [[0, 0], [0.42, 108], [0.7, 97.6], [1, 100]], [[0, 33, 320, 30], [0, 45, 0, 45], [0, 45, 0, 45], [0, 60, 0, 33]]);   // vinyl with mass
    curveKeys("fuse", [[0, 0], [1, 100]], [[0, 33, 0, 82], [0, 10, 0, 33]], true);                    // into the cut at full speed
    curveKeys("glide", [[0, 0], [1, 100]], [[0, 33, 0, 45], [0, 80, 0, 33]]);                         // layout re-forms
    log.push("mainComp + mainControl (+ 4 curves)");

    var CJ = ParagraphJustification.CENTER_JUSTIFY, LJ = ParagraphJustification.LEFT_JUSTIFY;
    var PH = [[0.0, 0.3, 3], [3.3, 0.28, 4], [6.6, 0.3, 3]];
    function sim(tcomp, texts, ph) { if (!SIM) return; var P0 = ph || PH, P = [];
        for (var i = 0; i < P0.length && i < texts.length; i++) P.push([P0[i][0], Math.min(P0[i][1], 2.4 / Math.max(1, texts[i].split(" ").length)), texts[i].split(" ").length]);
        markers(tcomp, P); simTexts(tcomp.layer("textBlock"), P, texts); }
    function finish(shot) { shot.layer("controller").moveToBeginning(); }

    // ---- layouts (expression code: function LAY(R, X) -> element positions in comp space)
    var BHF = 'function BHT(R) { var l = Math.max(0, Math.min(R.lines.length, (R.lp === undefined) ? R.lines.length : R.lp)); return (l <= 1) ? l*CAP*R.tfs : (CAP + (l - 1)*LEAD)*R.tfs; }\n';
    var SATS = BHF +   // place satellites one die margin outside an anchor point, pushed further out by PRESSURE
        'function sat(x, y, dx, dy, s, k, X) { var push = X.R*(0.55 + 1.6*X.PRES*hsh(k*7.3 + X.SEC)); return [x + dx*push, y + dy*push, s]; }\n';
    var LAY01 = SATS +
        'function LAY(R, X) { var o = { tb: 1, F: [], S: [], T: null, TM: null, P: null };\n' +
        '  var fs = R.fs, nl = R.lines.length, bw = R.bw, bh = R.bh, YC = 930, LW = 870;\n' +
        '  if (nl == 0) { var D = 300; o.tx = 540; o.ty = YC; o.F = [[540 - 0.44*D, YC, D, 1], [540 + 0.44*D, YC, D, -1]]; o.B = null; o.TM = { x: 540 + 0.44*D + 0.55*D, y: YC - 0.5*D, s: 60 };\n' +
        '    o.S = [sat(540 - 0.94*D, YC + 0.3*D, -1, 0, 60, 0, X), sat(540 + 0.94*D, YC + 0.32*D, 1, 0.3, 54, 1, X), sat(540, YC + 0.55*D, 0, 1, 50, 2, X), sat(540 - 0.2*D, YC - 0.56*D, 0, -1, 46, 3, X)]; return o; }\n' +
        '  var g = 0.09*fs, Fd = Math.min(290, Math.max(140, 0.62*bh + 40)), room = LW - bw - g, side = (R.v == 0), top, x0, right;\n' +
        '  if (side) { Fd = Math.min(Fd, room/1.88); var tot = bw + g + 1.88*Fd; x0 = 540 - tot/2; top = YC - bh/2;\n' +
        '    var fy = top + bh*[0.5, 0.36, 0.64][(X.ix + X.SEC) % 3], fx = x0 + bw + g + 0.5*Fd;\n' +
        '    o.F = [[fx, fy, Fd, 1], [fx + 0.88*Fd, fy, Fd, -1]]; right = fx + 1.38*Fd;\n' +
        '    o.TM = { x: right + 0.04*Fd, y: fy - 0.5*Fd, s: Math.max(52, 0.2*Fd) };\n' +
        '  } else { Fd = Math.min(250, Math.max(150, 0.9*bw/1.88)); x0 = 540 - bw/2; var crown = 0.92*Fd + 0.1*fs; top = YC - (bh + crown)/2 + crown;\n' +
        '    var fx2 = 540 - 0.44*Fd + ((X.ix % 2) ? 0.25 : -0.25)*Math.max(0, bw - 1.88*Fd), fy2 = top - 0.1*fs - 0.46*Fd;\n' +
        '    o.F = [[fx2, fy2, Fd, 1], [fx2 + 0.88*Fd, fy2, Fd, -1]]; right = x0 + bw;\n' +
        '    o.TM = { x: fx2 + 1.42*Fd, y: fy2 - 0.4*Fd, s: Math.max(52, 0.2*Fd) }; }\n' +
        '  var tt = top + (bh - R.cbh)/2; o.tx = x0; o.ty = tt + CAP*R.tfs; var lastB = tt + R.cbh;\n' +
        '  var n = Math.max(1, R.br.length), bfs = Math.min(0.48*fs, 92, 0.94*LW/(n*0.684));\n' +
        '  o.B = { x: x0 + 0.02*fs, y: lastB + 0.24*fs + 0.66*bfs, fs: bfs };\n' +
        '  var tsz = Math.max(40, 0.19*fs); o.T = side ? { x: x0 + 1.25*tsz, y: tt - 0.2*fs - 0.55*tsz, s: tsz } : null;\n' +
        '  var bot = o.B.y, ss = Math.max(44, Math.min(70, 0.24*fs));\n' +
        '  var brW = n*0.684*bfs; var hb = BHT(R); o.Y = [x0 + R.cbw/2, tt + hb/2 + 0.1*R.tfs, Math.max(0, R.cbw - 0.3*R.tfs), Math.max(0, hb - 0.1*R.tfs)];\n' +
        '  var hr = BHT(R), rb = tt + hr, sx1 = side ? o.F[1][0] - 0.1*Fd : x0 + bw, sy1 = side ? o.F[1][1] + 0.55*Fd : rb;\n' +
        '  o.S = [sat(x0 - 0.35*ss, tt + 0.62*R.cbh, -1, 0, ss, 0, X), sat(sx1, sy1, 0.4, 1, ss*0.9, 1, X), sat(x0 + 0.85*R.cbw, rb + 0.12*fs, 0.3, 1, ss*0.85, 2, X), sat(x0 + 0.55*R.cbw, tt - 0.05*fs, 0, -1, ss*0.8, 3, X)];\n' +
        '  return o; }\n';
    var LAY02 = SATS +
        'function LAY(R, X) { var o = { tb: 1, F: [], S: [], T: null, TM: null, P: null };\n' +
        '  var fs = R.fs, nl = R.lines.length, bw = R.bw, bh = R.bh, D = (bh > 1.3*CAP*fs) ? 270 : 310;\n' +
        '  var n = Math.max(1, R.br.length), bfs = nl ? Math.min(0.42*fs, 84, 860/(n*0.684)) : 0, g1 = 0.12*D, g2 = nl ? 0.24*fs : 0, brH = 0.62*bfs;\n' +
        '  var Ht = 0.96*D + (nl ? g1 + bh + g2 + brH : 0), top = 930 - Ht/2, fy = top + 0.48*D;\n' +
        '  o.F = [[540 - 0.44*D, fy, D, 1], [540 + 0.44*D, fy, D, -1]];\n' +
        '  var ttop = top + 0.96*D + g1; o.tx = 540; o.ty = ttop + CAP*R.tfs; var lastB = ttop + R.cbh;\n' +
        '  o.B = nl ? { x: 540 - n*0.342*bfs, y: lastB + g2 + 0.66*bfs, fs: bfs } : null;\n' +
        '  var bot = top + Ht; var hb = BHT(R); o.Y = nl ? [540, (fy + ttop + 0.5*hb)/2, Math.min(1.1*D, 0.9*R.cbw), Math.max(0, ttop + 0.5*hb - fy)] : null;\n' +
        '  o.TM = { x: 540 + 0.44*D + 0.58*D, y: top + 0.06*D, s: 0.18*D };\n' +
        '  o.S = [sat(540 - 1.0*D, fy + 0.34*D, -1, 0.2, 0.22*D, 0, X), sat(540 + 1.0*D, fy + 0.34*D, 1, 0.2, 0.22*D, 1, X), sat(540 + 0.32*R.cbw, ttop + BHT(R) + 0.05*fs, 0.4, 1, 0.2*D, 2, X), sat(540, top - 0.02*D, 0, -1, 0.17*D, 3, X)];\n' +
        '  return o; }\n';
    var LAY03 = SATS +
        'function LAY(R, X) { var o = { tb: 1, F: [], S: [], T: null, TM: null, P: null };\n' +
        '  var fs = R.fs, nl = R.lines.length, bh = R.bh, BW = ZW;\n' +
        '  var Hs = Math.max(150, Math.min(220, (nl ? 1.0*fs : 150) + 40)), n = Math.max(1, R.br.length), bfs = nl ? Math.min(0.5*fs, 80, BW/(n*0.684)) : 0;\n' +
        '  var g1 = nl ? 0.36*fs : 0, g2 = nl ? 0.34*fs : 0, Ht = Hs + g1 + (nl ? bh + g2 + 0.62*bfs : 0), top = 930 - (Hs + g1 + (nl ? 0.5*(bh + R.cbh) + g2 + 0.62*bfs : 0))/2;\n' +
        '  o.P = { x: 540, y: top + Hs/2, w: BW, h: Hs };\n' +
        '  var ttop = top + Hs + g1; o.tx = 540 - BW/2; o.ty = ttop + CAP*R.tfs; var lastB = ttop + R.cbh;\n' +
        '  o.B = nl ? { x: 540 - n*0.342*bfs, y: lastB + g2 + 0.66*bfs, fs: bfs } : null;\n' +
        '  o.TM = { x: 540 + BW/2 + 0.02*Hs, y: top - 0.08*Hs, s: 0.32*Hs };\n' +
        '  var hb = BHT(R); o.Y = nl ? [540, (top + 0.5*Hs + ttop + hb)/2, BW - 0.3*fs, Math.max(0, ttop + hb - top - 0.5*Hs)] : null;\n' +
        '  var bot = nl ? ttop + BHT(R) + 0.1*fs : top + Hs;\n' +
        '  o.S = [sat(540 - BW/2 - 0.12*Hs, top + 0.5*Hs, -1, 0, 0.36*Hs, 0, X), sat(540 + BW/2 - 0.1*BW, bot, 0.3, 1, 0.32*Hs, 1, X), sat(540 - BW/2 + 0.15*BW, bot, -0.3, 1, 0.3*Hs, 2, X), sat(540 + BW/2 + 0.1*Hs, top + Hs + 0.4*R.cbh, 1, 0, 0.3*Hs, 3, X)];\n' +
        '  return o; }\n';
    var LAY04 = SATS +
        'function LAY(R, X) { var o = { tb: 1, F: [], S: [], T: null, TM: null, P: null, CR: null, K: [] };\n' +
        '  var fs = R.fs, nl = R.lines.length, bw = R.bw, bh = R.bh, pw = 760, ph = 950;\n' +
        '  var n = Math.max(1, R.br.length), bfs = nl ? Math.min(60, 0.62*pw/(n*0.684)) : 0;\n' +
        '  var Ht = (nl ? 0.95*bfs + ph + 0.22*fs + bh : ph), top = 940 - Ht/2, ptop = top + (nl ? 0.95*bfs : 0);\n' +
        '  o.P = { x: 540, y: ptop + ph/2, w: pw, h: ph };\n' +
        '  o.B = nl ? { x: 540 - pw/2 + 0.12*bfs, y: top + 0.62*bfs, fs: bfs } : null;\n' +
        '  var ttop = ptop + ph + 0.22*fs; o.tx = 540 - pw/2 + 0.02*fs; o.ty = ttop + CAP*R.tfs; var lastB = ttop + bh, lastC = ttop + R.cbh;\n' +
        '  var tsz = 38; o.T = { x: 540 + pw/2 - 1.6*tsz, y: ptop - 0.62*tsz - 6, s: tsz };\n' +
        '  var hb = BHT(R); o.Y = nl ? [o.tx + R.cbw/2, (ptop + ph - 30 + ttop + hb)/2, Math.max(0, R.cbw - 0.3*R.tfs), Math.max(0, ttop + hb - (ptop + ph - 30))] : null;\n' +
        '  if (nl && R.lw[nl - 1] + 0.62*fs < pw - 20) o.CR = { x: o.tx + R.lw[nl - 1] + 0.32*fs, y: lastC - 0.36*fs, s: 0.42*fs };\n' +
        '  o.K = [[540 - pw/2 + 0.06*pw, ptop + 0.9*ph, 0.5*pw, 1], [540 + pw/2 - 0.04*pw, ptop + 0.07*ph, 0.38*pw, -1]];\n' +
        '  o.S = [sat(540 - pw/2, ptop + 0.38*ph, -1, 0, 58, 0, X), sat(540 + pw/2, ptop + 0.72*ph, 1, 0, 52, 1, X), sat(540 + pw/2 - 0.2*pw, (nl ? lastB : ptop + ph), 0.4, 1, 48, 2, X), sat(540 - pw/2 + 0.3*pw, top, 0, -1, 44, 3, X)];\n' +
        '  return o; }\n';
    var LAY05 = SATS +
        'function LAY(R, X) { var o = { tb: 1, F: [], S: [], T: null, TM: null, P: null };\n' +
        '  var fs = R.fs, nl = R.lines.length, bw = R.bw, bh = R.bh, YC = 1290;\n' +
        '  if (nl == 0) { o.tx = 540; o.ty = YC; o.B = null; o.F = [[540, YC, 260, 1]]; o.S = [sat(540 - 150, YC + 120, -1, 0.5, 56, 0, X), sat(540 + 160, YC - 110, 1, -0.4, 50, 1, X), sat(540 + 120, YC + 150, 0.5, 1, 46, 2, X), sat(540 - 120, YC - 150, -0.4, -1, 42, 3, X)]; return o; }\n' +
        '  var n = Math.max(1, R.br.length), bfs = Math.min(0.42*fs, 76, 860/(n*0.684)), g2 = 0.24*fs, Ht = bh + g2 + 0.62*bfs, top = YC - Ht/2;\n' +
        '  o.tx = 540; o.ty = top + CAP*R.tfs; var lastB = top + R.cbh;\n' +
        '  o.B = { x: 540 - n*0.342*bfs, y: lastB + g2 + 0.66*bfs, fs: bfs }; var hb = BHT(R); o.Y = [540, top + hb/2 + 0.1*R.tfs, Math.max(0, R.cbw - 0.3*R.tfs), Math.max(0, hb - 0.1*R.tfs)];\n' +
        '  var Fd = Math.max(170, Math.min(250, 0.75*bh)), left = 540 - bw/2;\n' +
        '  o.F = (left - 0.5*Fd > 70) ? [[left - 0.32*Fd, top + 0.32*Fd, Fd, 1]] : [[left + 0.42*Fd, top - 0.42*Fd, Fd, 1]];\n' +
        '  o.TM = { x: 540 + bw/2 + 0.12*fs, y: top - 0.05*fs, s: Math.max(48, 0.26*fs) };\n' +
        '  var bot = top + BHT(R) + 0.1*fs, ss = Math.max(44, Math.min(66, 0.24*fs)), cw = R.cbw;\n' +
        '  o.S = [sat(540 + cw/2, top + 0.6*R.cbh, 1, 0, ss, 0, X), sat(540 - 0.2*cw, bot, -0.3, 1, ss*0.9, 1, X), sat(540 + 0.3*cw, bot, 0.3, 1, ss*0.8, 2, X), sat(540 + 0.15*cw, top, 0, -1, ss*0.8, 3, X)];\n' +
        '  return o; }\n';
    var LAY06 = SATS +
        'function LAY(R, X) { var o = { F: [], S: [], T: null, TM: null, P: { x: 540, y: 910, d: 980 } };\n' +
        '  o.tx = 540; o.ty = 1640; o.B = null;\n' +
        '  o.TM = { x: 540 + 410, y: 910 - 450, s: 70 };\n' +
        '  var r = 470, A = [205, 335, 25, 150], S = [70, 60, 54, 48];\n' +
        '  for (var k = 0; k < 4; k++) { var a = A[k]*Math.PI/180; o.S.push(sat(540 + r*Math.cos(a), 910 + r*Math.sin(a), Math.cos(a), Math.sin(a), S[k], k, X)); }\n' +
        '  return o; }\n';
    var LAY07 = SATS +
        'function LAY(R, X) { var o = { F: [], S: [], T: null, TM: null, P: null };\n' +
        '  var fs = R.fs, nl = R.lines.length, bh = R.bh, D = 330, YC = nl ? 800 : 930;\n' +
        '  o.F = [[540 - 0.45*D, YC + 0.27*D, D, 1], [540 + 0.45*D, YC + 0.27*D, D, -1], [540, YC - 0.5*D, D, 1]];\n' +
        '  var ttop = YC + 0.27*D + 0.62*D; o.tx = 540; o.ty = ttop + CAP*fs; o.B = null;\n' +
        '  o.T = { x: 540 - 0.95*D, y: YC - 0.62*D, s: 44 }; o.Y = [540, YC, 0.9*D, 0.6*D];\n' +
        '  o.TM = { x: 540 + 0.5*D + 0.28*D, y: YC - 0.82*D, s: 64 };\n' +
        '  o.S = [sat(540 - 1.0*D, YC + 0.42*D, -1, 0.2, 64, 0, X), sat(540 + 1.0*D, YC + 0.36*D, 1, 0.2, 58, 1, X), sat(540 + 0.55*D, YC - 0.75*D, 0.6, -1, 50, 2, X), sat(540, YC + 0.86*D, 0, 1, 52, 3, X)];\n' +
        '  return o; }\n';

    // ============================================================ 01 BADGE: heavy block, fused flower pair, braille, tab
    var t01 = makeLockup({ name: "01-text", sample: "Grow it loud and grow it everywhere you go", type: "heavy", just: LJ, ZW: 580, ZH: 560, zones: "[[580, 560, 1], [840, 360, 0.72]]", FSMAX: 290, MAXL: 3,
        lay: LAY01, flowers: 2, tab: true, tm: true, sats: 4 });
    sim(t01, ["Grow it loud", "And grow it everywhere", "Stick around"]);
    var s01 = newShot("01"); slotCopies(s01, t01); finish(s01);
    log.push("01 badge");

    // ============================================================ 02 BLOOM: two big flowers on top, one centred line
    var t02 = makeLockup({ name: "02-text", sample: "Bloom every day", type: "heavy", just: CJ, ZW: 860, ZH: 320, FSMAX: 280, MAXL: 2,
        lay: LAY02, flowers: 2, tm: true, sats: 4 });
    sim(t02, ["Fresh ideas", "Every day", "Bloom"]);
    var s02 = newShot("02"); slotCopies(s02, t02); finish(s02);
    log.push("02 bloom");

    // ============================================================ 03 LABEL: wide caps spread to one width; the conveyor strip
    var t03 = makeLockup({ name: "03-text", sample: "Creative division open lab", type: "wide", just: LJ, ZW: 880, ZH: 470, FSMAX: 150, MAXL: 4,
        lay: LAY03, flowers: 0, tm: true, sats: 4, panel: "strip" });
    sim(t03, ["Creative division", "Made by hand", "Open studio"]);
    var s03 = newShot("03"); slotCopies(s03, t03); finish(s03);
    log.push("03 label");

    // ============================================================ 04 PANEL: the photo printed in a black panel, flowers knocked out
    var t04 = makeLockup({ name: "04-text", sample: "Printed on the sticker in one ink", type: "heavy", just: LJ, ZW: 760, ZH: 250, FSMAX: 190, MAXL: 2,
        lay: LAY04, flowers: 0, tab: true, cr: true, sats: 4, panel: "rect" });
    sim(t04, ["Printed on the sticker", "One ink", "Real people"]);
    var f04 = makeFrameComp("04-frame", 800, 1000, PHOTOS[0]);
    var s04 = newShot("04"); slotCopies(s04, t04);
    var mr04 = shotRig(s04);
    var win04 = shapeLayer(s04, "window"); var wg = rectGroup(win04, "w", '[1, 1, 1, 1];');
    rectProp(wg, "ADBE Vector Rect Size").expression = TSREAD("04-text") + 'var P = J.L.P; [P.w - 32, P.h - 32];';
    wg = root(win04).property("w"); rectProp(wg, "ADBE Vector Rect Roundness").setValue(16);
    tr(win04, "ADBE Position").expression = TSREAD("04-text") + 'var P = J.L.P; [P.x, P.y];';
    var fr04 = s04.layers.add(f04); fr04.name = "04-frame"; fr04.audioEnabled = false;
    printMedia(fr04);
    tr(fr04, "ADBE Position").expression = TSREAD("04-text") + 'var P = J.L.P; [P.x, P.y];';
    tr(fr04, "ADBE Scale").expression = TSREAD("04-text") + COVER + 'var P = J.L.P; k = Math.max(k, (P.w - 32)/S.width, (P.h - 32)/S.height); [100*k, 100*k];';
    var win04b = win04.duplicate(); win04b.name = "window 2";
    var ko = shapeLayer(s04, "knockouts");
    for (var kq = 0; kq < 2; kq++) {
        var kg = glyphGroup(ko, "k" + kq, "flower", TRI + 'VIN.concat([1]);');
        var kt = kg.property("ADBE Vector Transform Group");
        kt.property("ADBE Vector Position").expression = TSREAD("04-text") + 'var K = J.L.K[' + kq + ']; [K[0], K[1]];';
        kt.property("ADBE Vector Scale").expression = TSREAD("04-text") + 'var K = J.L.K[' + kq + ']; [K[2]/2, K[2]/2];';
        kt.property("ADBE Vector Rotation").expression = TSREAD("04-text") + 'var K = J.L.K[' + kq + ']; (J.ra + J.sp)*K[3] + ' + (kq * 23) + ';';
    }
    win04.moveBefore(fr04); fr04.setTrackMatte(win04, TrackMatteType.ALPHA);
    win04b.moveBefore(ko); ko.setTrackMatte(win04b, TrackMatteType.ALPHA);
    win04.parent = mr04; fr04.parent = mr04; win04b.parent = mr04; ko.parent = mr04;
    wireRig(mr04);
    fr04.motionBlur = true; ko.motionBlur = true;
    finish(s04);
    log.push("04 panel");

    // ============================================================ 05 WALL: the photo pasted full-bleed, the sticker slapped on it
    var t05 = makeLockup({ name: "05-text", sample: "Pasted on the wall", type: "heavy", just: CJ, ZW: 860, ZH: 330, FSMAX: 210, MAXL: 3,
        lay: LAY05, flowers: 1, tm: true, sats: 4 });
    sim(t05, ["Pasted on the wall", "Out in the street", "Look up"]);
    var f05 = makeFrameComp("05-frame", 1080, 1920, PHOTOS[1]);
    var s05 = newShot("05");
    var mr05 = shotRig(s05);
    var PW = 1260, PHh = 2100;   // the poster sticker runs past the frame: its cut only shows while it grows
    var post = shapeLayer(s05, "poster sticker");
    var pgo = rectGroup(post, "outline", TRI + 'INK.concat([1]);'); rectProp(pgo, "ADBE Vector Rect Size").expression = TRI + DC + '[' + PW + ' + 2*DCR + 10, ' + PHh + ' + 2*DCR + 10];';
    pgo = root(post).property("outline"); rectProp(pgo, "ADBE Vector Rect Roundness").expression = TRI + DC + 'DCR + 22;';
    var pgv = rectGroup(post, "vinyl", TRI + 'VIN.concat([1]);'); rectProp(pgv, "ADBE Vector Rect Size").expression = TRI + DC + '[' + PW + ' + 2*DCR, ' + PHh + ' + 2*DCR];';
    pgv = root(post).property("vinyl"); rectProp(pgv, "ADBE Vector Rect Roundness").expression = TRI + DC + 'DCR + 18;';
    root(post).property("vinyl").moveTo(1);
    tr(post, "ADBE Position").setValue([540, 960]);
    var win05 = shapeLayer(s05, "window"); var wg5 = rectGroup(win05, "w", '[1, 1, 1, 1];');
    rectProp(wg5, "ADBE Vector Rect Size").setValue([PW, PHh]); wg5 = root(win05).property("w"); rectProp(wg5, "ADBE Vector Rect Roundness").setValue(18);
    tr(win05, "ADBE Position").setValue([540, 960]);
    var fr05 = s05.layers.add(f05); fr05.name = "05-frame"; fr05.audioEnabled = false;
    printMedia(fr05);
    tr(fr05, "ADBE Position").setValue([540, 960]);
    tr(fr05, "ADBE Scale").expression = COVER + 'k = Math.max(k, ' + PW + '/S.width, ' + PHh + '/S.height); [100*k, 100*k];';
    win05.moveBefore(fr05); fr05.setTrackMatte(win05, TrackMatteType.ALPHA);
    post.moveAfter(fr05);
    post.parent = mr05; win05.parent = mr05; fr05.parent = mr05;
    wireRig(mr05);
    post.motionBlur = true; fr05.motionBlur = true;
    slotCopies(s05, t05);
    finish(s05);
    log.push("05 wall");

    // ============================================================ 06 CUTOUT: the photo die-cut as a giant bloom (media only)
    var t06 = makeLockup({ name: "06-text", sample: "", type: "heavy", just: CJ, ZW: 800, ZH: 160, FSMAX: 120, MAXL: 2,
        lay: LAY06, flowers: 0, tm: true, sats: 4, panel: "bloom" });
    var f06 = makeFrameComp("06-frame", 1000, 1000, PHOTOS[2]);
    var s06 = newShot("06"); slotCopies(s06, t06);
    var mr06 = shotRig(s06);
    var win06 = glyphLayer(s06, "window", "bloom", '[1, 1, 1, 1];');
    tr(win06, "ADBE Position").expression = TSREAD("06-text") + 'var P = J.L.P; [P.x, P.y];';
    tr(win06, "ADBE Scale").expression = TSREAD("06-text") + 'var P = J.L.P; [(P.d - 44)/2, (P.d - 44)/2];';
    tr(win06, "ADBE Rotate Z").expression = TSREAD("06-text") + 'J.ra*0.5;';
    var fr06 = s06.layers.add(f06); fr06.name = "06-frame"; fr06.audioEnabled = false;
    printMedia(fr06);
    tr(fr06, "ADBE Position").expression = TSREAD("06-text") + 'var P = J.L.P; [P.x, P.y];';
    tr(fr06, "ADBE Scale").expression = TSREAD("06-text") + COVER + 'var P = J.L.P; k = Math.max(k, P.d/S.width, P.d/S.height); [100*k, 100*k];';
    win06.moveBefore(fr06); fr06.setTrackMatte(win06, TrackMatteType.ALPHA);
    win06.parent = mr06; fr06.parent = mr06;
    wireRig(mr06);
    fr06.motionBlur = true;
    finish(s06);
    log.push("06 cutout");

    // ============================================================ 07 SEED: the garden (empty sections)
    var t07 = makeLockup({ name: "07-text", sample: "", type: "heavy", just: CJ, ZW: 860, ZH: 260, FSMAX: 200, MAXL: 2,
        lay: LAY07, flowers: 3, tab: true, tm: true, sats: 4 });
    var s07 = newShot("07"); slotCopies(s07, t07); finish(s07);
    log.push("07 seed");

    mcL.moveToBeginning();
    return log.join("\n");
}
