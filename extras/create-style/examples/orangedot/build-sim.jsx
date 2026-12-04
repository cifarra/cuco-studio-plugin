app.beginSuppressDialogs();
var out;
try {
    $.evalFile(new File("~/styles/orangedot/build/od-lib.jsx"));
    out = OD_BUILD({ sim: true, photos: AECTX.args.photos, dir: "~/styles/orangedot/build" });
} catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
app.endSuppressDialogs(false);
AECTX.out(out);
