// HCD Smile preview build (director emulation), never saved:
//   ae_run_jsx {"workspace": "hcd-smile", "file": "build-sim.jsx", "args": {"photos": [...], "portraits": [...]}}
(function () {
    var A = (typeof CUCO !== "undefined" && CUCO.args) ? CUCO.args : {};
    var HERE = File($.fileName).parent.fsName;
    var out;
    app.beginSuppressDialogs();
    try { $.evalFile(new File(HERE + "/hcd3-lib.jsx")); out = HCD3_BUILD({ sim: true, photos: A.photos || [], portraits: A.portraits || [] }); }
    catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
    app.endSuppressDialogs(false);
    return out;
})();
