// Save PNG frames of every shot at enter / settled / exit moments into args.out_dir (e.g. a workspace path).
// Usually ae_inspect {"view": "frames"} is enough; this is the batch version for all shots at once.
//   ae_run_jsx {"workspace": "steel", "file": "verify-frames.jsx", "args": {"out_dir": "<workspace path>/frames", "only": ["01", "02"]}}
// saveFrameToPng returns before the PNG is fully written: list the folder (workspace_file list) before reading.
(function () {
    var A = (typeof CUCO !== "undefined" && CUCO.args) ? CUCO.args : {};
    var OUT = A.out_dir; if (!OUT) return "ERROR: pass args.out_dir";
    var d = new Folder(OUT); if (!d.exists) d.create();
    var DEF = [0.38, 0.5, 0.64, 0.82, 2.0, 3.34, 3.52, 9.8];
    var MAP = { "02": [0.05, 0.12, 0.22, 0.45, 2.0, 9.45, 9.7, 9.93] };
    var shots = A.only || ["01", "02", "03", "04", "05", "06"];
    function find(n) { for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof CompItem && it.name === n) return it; } return null; }
    var done = [];
    for (var s = 0; s < shots.length; s++) {
        var c = find(shots[s]); if (!c) continue;
        var T = MAP[shots[s]] || DEF;
        for (var t = 0; t < T.length; t++) c.saveFrameToPng(T[t], new File(OUT + "/" + shots[s] + "_" + t + ".png"));
        done.push(shots[s]);
    }
    return "done " + done.join(",");
})();
