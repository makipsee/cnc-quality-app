/* The shared job board, read only. Same Firebase project as CNC setups and the operator app.
   This app never writes to it, so nothing here can change a job.
   Works offline: shows the last board it saw until the connection comes back. */
(function () {
  "use strict";
  var CONFIG = {
    apiKey: "AIzaSyAu9NTnLapJvhhf7_n5sg4-IxZV7odQZsM",
    authDomain: "cnc-board.firebaseapp.com",
    projectId: "cnc-board",
    storageBucket: "cnc-board.firebasestorage.app",
    messagingSenderId: "28205234113",
    appId: "1:28205234113:web:b42bca63a44a168d44a140"
  };
  var COL = "machines";
  var db = null, listeners = [], statusCb = null, status = "connecting", ready = null;

  function setStatus(s) { status = s; if (statusCb) statusCb(s); }
  function key(name) { return encodeURIComponent(String(name)).replace(/\./g, "%2E"); }
  function unkey(id) { try { return decodeURIComponent(id); } catch (e) { return id; } }
  function init() {
    if (ready) return ready;
    if (!window.firebase) { setStatus("off"); ready = Promise.reject(new Error("no sdk")); ready.catch(function () {}); return ready; }
    var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CONFIG);
    var persist = Promise.resolve();
    if (!db) { db = app.firestore(); persist = db.enablePersistence({ synchronizeTabs: true }).catch(function () {}); }
    ready = persist.then(function () {
      return app.auth().signInAnonymously();
    }).then(function () { return db; }, function (e) { setStatus("error"); throw e; });
    ready.catch(function () {});
    return ready;
  }

  window.SharedBoard = {
    /* onJobs(map) gets { machineName: job or null } every time anything changes. */
    start: function (onJobs, onStatus) {
      statusCb = onStatus || null;
      listeners.push(onJobs);
      var listening = false, timer = null;
      function connect() {
        if (listening) return;
        clearTimeout(timer);
        init().then(function () {
          if (listening) return;
          listening = true;
          db.collection(COL).onSnapshot({ includeMetadataChanges: true }, function (snap) {
            var map = {};
            snap.forEach(function (d) { map[unkey(d.id)] = (d.data() || {}).job || null; });
            setStatus(snap.metadata.fromCache ? "offline" : (snap.metadata.hasPendingWrites ? "sending" : "live"));
            listeners.forEach(function (f) { f(map, snap.metadata.fromCache); });
          }, function () { listening = false; setStatus("error"); timer = setTimeout(connect, 30000); });
        }, function () {
          // Could not sign in (no connection on the very first open, or Firebase not set up yet). Try again.
          ready = null; timer = setTimeout(connect, 30000);
        });
      }
      window.addEventListener("online", connect);
      connect();
    }
  };
})();
