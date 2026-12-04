// HCD Smile final build. Write hcd3-lib.jsx and this file into one workspace; the clinic portraits live in
// <style_dir>/footage/portrait-01..06.jpg. Then:
//   ae_run_jsx {"workspace": "hcd-smile", "file": "build-final.jsx", "args": {"style_dir": "<styles_home>/HCD Smile"}}
(function () {
    var A = (typeof CUCO !== "undefined" && CUCO.args) ? CUCO.args : {};
    var HERE = File($.fileName).parent.fsName;
    var out;
    app.beginSuppressDialogs();
    try {
        if (!A.style_dir) throw new Error("pass args.style_dir");
        $.evalFile(new File(HERE + "/hcd3-lib.jsx"));
        var P = []; for (var i = 1; i <= 6; i++) P.push(A.style_dir + "/footage/portrait-0" + i + ".jpg");
        out = HCD3_BUILD({ sim: false, portraits: P });
        app.project.save(new File(A.style_dir + "/HCD-Smile.aep"));
        out += "\nsaved " + app.project.file.fsName;
    } catch (e) { out = "ERROR line " + e.line + ": " + e.toString(); }
    app.endSuppressDialogs(false);
    return out;
})();
