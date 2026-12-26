// Render-queue benchmark: renders comp frames [a, b) to a throwaway PNG sequence and returns ms/frame.
// Call app.purge first for a cold number (a second run reuses cached frames and reads far too fast).
//   ae_run_jsx {"script": <this file's text>, "args": {"comp": "01", "a": 0, "b": 3}}
(function () {
    var A = (typeof CUCO !== "undefined" && CUCO.args) ? CUCO.args : {};
    var c = null;
    for (var i = 1; i <= app.project.numItems; i++) { var x = app.project.item(i); if (x instanceof CompItem && x.name === A.comp) { c = x; break; } }
    if (!c) return "ERROR: no comp named " + A.comp;
    app.purge(PurgeTarget.ALL_CACHES);
    var rq = app.project.renderQueue; while (rq.numItems > 0) rq.item(1).remove();
    var it = rq.items.add(c);
    it.timeSpanStart = A.a; it.timeSpanDuration = A.b - A.a;
    var om = it.outputModule(1);
    try { om.applyTemplate("PNG Sequence"); } catch (e) {}
    var d = new Folder(Folder.temp.fsName + "/cuco_bench"); if (!d.exists) d.create();
    om.file = new File(d.fsName + "/f_[####].png");
    app.beginSuppressDialogs();
    $.hiresTimer; rq.render(); var us = $.hiresTimer;
    app.endSuppressDialogs(false);
    it.remove();
    var n = Math.round((A.b - A.a) * c.frameRate);
    return A.comp + " " + n + " frames " + Math.round(us / 1e4) / 100 + "s = " + Math.round(us / n / 1e3) + " ms/frame";
})();
