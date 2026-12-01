app.beginSuppressDialogs();
var out;
try {
    $.evalFile(new File("/Users/ale/styles/orangedot/build/od-lib.jsx"));
    out = OD_BUILD({ sim: true, photos: AECTX.args.photos, dir: "/Users/ale/styles/orangedot/build" });
} catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
app.endSuppressDialogs(false);
AECTX.out(out);
