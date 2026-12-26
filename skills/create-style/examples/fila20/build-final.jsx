// FILA20 v2 final build. Write fila-lib.jsx, this file and logo/logo.json into one workspace, then:
// (logo.json = the traced mark: {w, h, ring: {cx, cy, r, stroke}, parts: [{name, paths: [{v: [[x,y]…], in?, out?}]}]},
//  vertices centred on the mark; not bundled here — trace your own brand's mark into this shape)
//   ae_run_jsx {"workspace": "fila20", "file": "build-final.jsx", "args": {"style_dir": "<styles_home>/FILA20"}}
// Builds the style into the open project and saves <style_dir>/FILA20.aep (the folder you then style_add).
(function () {
    var A = (typeof CUCO !== "undefined" && CUCO.args) ? CUCO.args : {};
    var HERE = File($.fileName).parent.fsName;
    var out;
    app.beginSuppressDialogs();
    try {
        if (!A.style_dir) throw new Error("pass args.style_dir");
        $.evalFile(new File(HERE + "/fila-lib.jsx"));
        out = FILA_BUILD({ sim: false, logo: HERE + "/logo/logo.json" });
        var dir = new Folder(A.style_dir); if (!dir.exists) dir.create();
        app.project.save(new File(dir.fsName + "/FILA20.aep"));
        out += "\nsaved " + app.project.file.fsName;
    } catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
    app.endSuppressDialogs(false);
    return out;
})();
