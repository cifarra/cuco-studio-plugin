app.beginSuppressDialogs();
var out;
try { $.evalFile(new File("~/styles/seacabo/build/salf-lib.jsx")); out = SALF_BUILD({ sim: true, photos: AECTX.args.photos, foot: "~/style-dev/salf-29n/footage" }); }
catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
app.endSuppressDialogs(false);
AECTX.out(out);
