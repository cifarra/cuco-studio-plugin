// FILA20 v2 preview build (director emulation, sample photos), never saved:
//   ae_run_jsx {"workspace": "fila20", "file": "build-sim.jsx", "args": {"photos": ["/abs/a.jpg", "/abs/b.jpg"]}}
(function () {
    var A = (typeof CUCO !== "undefined" && CUCO.args) ? CUCO.args : {};
    var HERE = File($.fileName).parent.fsName;
    var out;
    app.beginSuppressDialogs();
    try { $.evalFile(new File(HERE + "/fila-lib.jsx")); out = FILA_BUILD({ sim: true, photos: A.photos || [], logo: HERE + "/logo/logo.json" }); }
    catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
    app.endSuppressDialogs(false);
    return out;
})();
