app.beginSuppressDialogs();
var out;
try {
    $.evalFile(new File("/Users/ale/styles/orangedot/build/od-lib.jsx"));
    out = OD_BUILD({ sim: false, dir: "/Users/ale/styles/orangedot/build" });
    app.project.save(new File("/Users/ale/style-dev/orangedot/Orangedot.aep"));
    out += "\nsaved " + app.project.file.fsName;
} catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
app.endSuppressDialogs(false);
AECTX.out(out);
