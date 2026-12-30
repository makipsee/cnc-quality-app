/* CNC quality: who set up each machine, who is running it, and its work order. View only. */
(function () {
  "use strict";
  var LS = "cnc-quality-v1", PEOPLE = "_employees";
  // The shop's machines, so ones without a job show as idle. Same list as the other two apps.
  var SHOP_MACHINES = ["5-14","5-15","5-16","5-17","5-18","5-19","5-20","5-21","5-24","5-25","5-29","5-30",
    "5-31","5-32","5-33","5-34","5-35","5-36","5-37","5-38","5-39","5-40","5-41"];
  var board = null; // { machineName: job or null }, plus the shared employee list; null until first loaded

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function when(iso) {
    var d = new Date(iso); if (!iso || isNaN(d)) return "";
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  // Jobs store "Emp W116"; the name comes from the shared list, never from these public files.
  // Phones with no employee number set store "Operator" or "CNC setups", which is nobody's name.
  function person(by) {
    var hit = /^Emp (.+)$/.exec(by || ""); if (!hit) return "";
    var names = (board[PEOPLE] || {}).names || {};
    return names[hit[1].trim().toUpperCase()] || by;
  }

  /* Steps of a job. Keep in step with stageOf in the other two apps. */
  var STAGE_TEXT = { ready: "Ready for setup", setup: "In setup", wait: "Waiting for first piece", approved: "Approved", done: "Finished", run: "Running" };
  function stageOf(job) {
    if (job.finished) return "done";
    var s = job.stage == null ? (job.setup ? "setup" : "") : job.stage;
    if (s === "approved" && job.scannedIn && !job.setupWasIn) s = "";
    return s || "run";
  }

  function rowsFor(job, stage) {
    var rows = [], setter = person(job.setupBy), runner = person(job.scannedInBy);
    var scanned = job.scannedIn && !job.scannedOut;
    if (stage === "ready") rows.push(["Set up by", "", "Not started"]);
    else if (stage === "setup") rows.push(["Setting up", setter, "No name saved", job.setupAt && "Started " + when(job.setupAt)]);
    else rows.push(["Set up by", setter, "No name saved", job.setupAt && "Started " + when(job.setupAt)]);
    if (stage === "done") rows.push(["Finished by", person(job.finishedBy), "No name saved", when(job.finishedAt)]);
    else if (scanned) rows.push([stage === "run" ? "Running it" : "Scanned in", runner, "No name saved"]);
    else rows.push(["Running it", "", job.scannedOut ? "Scanned out" : "Nobody scanned in"]);
    return rows;
  }

  function render() {
    var host = $("board"); host.textContent = "";
    if (!board) { host.appendChild(el("p", "empty", "Loading the board. The first time needs a connection.")); return; }
    var names = SHOP_MACHINES.slice();
    Object.keys(board).forEach(function (n) { if (n.charAt(0) !== "_" && board[n] && names.indexOf(n) < 0) names.push(n); });
    names.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }); });
    var q = $("find").value.trim().toLowerCase(), wq = q.replace(/^w(?=\d)/, "");
    var grid = el("div", "grid"), idle = [], shown = 0, busy = 0;
    names.forEach(function (name) {
      var job = board[name];
      if (!job) { if (!q || name.toLowerCase().indexOf(q) >= 0) idle.push(name); return; }
      busy++;
      var stage = stageOf(job), rows = rowsFor(job, stage), wo = String(job.wo || "");
      var hay = [name].concat(rows.map(function (r) { return r[1]; })).join("\n").toLowerCase();
      if (q && hay.indexOf(q) < 0 && wo.toLowerCase().replace(/^w(?=\d)/, "").indexOf(wq) < 0) return;
      shown++;
      var card = el("article", "card " + stage), top = el("div", "top"), dl = el("dl");
      top.appendChild(el("h2", null, name)); top.appendChild(el("span", "st", STAGE_TEXT[stage] || stage));
      function add(label, value, cls, small) {
        var r = el("div"), dd = el("dd", cls, value);
        if (small) dd.appendChild(el("small", null, small));
        r.appendChild(el("dt", null, label)); r.appendChild(dd); dl.appendChild(r);
      }
      add("Work order", wo || "None", "wo");
      rows.forEach(function (r) { add(r[0], r[1] || r[2], r[1] ? "" : "none", r[3]); });
      card.appendChild(top); card.appendChild(dl); grid.appendChild(card);
    });
    if (q) host.appendChild(el("p", "count", shown + " of " + busy + " machines with a job match"));
    else host.appendChild(el("p", "count", busy + (busy === 1 ? " machine" : " machines") + " with a job, " + idle.length + " idle"));
    host.appendChild(grid);
    if (idle.length) {
      var box = el("section", "idle");
      box.appendChild(el("h2", null, "Idle machines")); box.appendChild(el("p", null, idle.join(", "))); host.appendChild(box);
    }
  }

  var SYNC_TEXT = { connecting: "Connecting…", live: "Live", sending: "Live", offline: "Offline", error: "Not updating", off: "Not updating" };
  function onSync(s) { $("sync").textContent = SYNC_TEXT[s] || ""; $("sync").className = "sync " + (s === "sending" ? "live" : s); }
  function onBoard(map, fromCache) {
    if (fromCache && !Object.keys(map).length) return; // nothing stored yet is not an empty shop
    board = map; render();
    try { localStorage.setItem(LS, JSON.stringify(map)); } catch (e) {}
  }

  try { board = JSON.parse(localStorage.getItem(LS)); } catch (e) {}
  $("find").oninput = render;
  render();
  if (window.SharedBoard) window.SharedBoard.start(onBoard, onSync); else onSync("off");
  if ("serviceWorker" in navigator) {
    // When a new version is published, load it right away instead of on the next open.
    var hadCtl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (hadCtl && !reloaded) { reloaded = true; location.reload(); }
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
        document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
      }).catch(function () {});
    });
  }
})();
