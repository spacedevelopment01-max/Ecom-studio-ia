/* Le fil du Studio de la visite : la liste des fichiers du dépôt d'abord, puis le serveur (serveur.js), qui prend la suite des demandes. */
(function () {
  "use strict";
  var ICI = self.__ici = self.__ici || self.location.href.replace(/[^/]*$/, ""), enAttente = [], index = {}, suite = null;
  self.onmessage = function (e) { enAttente.push(e); };
  self.__fichiersDuClient = {}; self.__lus = new Set();
  var lire = function (u) { var x = new XMLHttpRequest(); x.open("GET", u, false); x.responseType = "arraybuffer"; try { x.send(); } catch (e) { return undefined; } return x.response && x.status !== 404 && x.response.byteLength ? new Uint8Array(x.response) : undefined; };
  var octets = function (v) { return typeof v === "string" ? new TextEncoder().encode(v) : Uint8Array.from(atob(v.b64), function (c) { return c.charCodeAt(0); }); };
  /* Les fichiers du dépôt : ceux de l'ouverture sont là (depot.json), le reste du thème (depot-suite.json) et les images du client viennent une par une, au premier besoin. */
  self.__chercher = function (q) {
    if (suite && suite[q] !== undefined) { var s = lire(ICI + "depot-suite.json"); if (s) { Object.assign(index, JSON.parse(new TextDecoder().decode(s))); suite = null; } }
    return index[q] !== undefined ? octets(index[q]) : self.__fichiersDuClient[q] ? lire(ICI + self.__fichiersDuClient[q]) : undefined;
  };
  /* La base de l'exemple : ses tables, leurs lignes, puis ses index. */
  self.__baseDeDepart = function (SQL) {
    return fetch(ICI + "base.json").then(function (r) { return r.json(); }).then(function (b) {
      var db = new SQL.Database(); db.exec("PRAGMA foreign_keys = OFF; BEGIN");
      b.tables.forEach(function (t) { db.exec(t.sql); if (!t.lignes.length) return; var st = db.prepare('INSERT INTO "' + t.nom + '" ("' + t.colonnes.join('","') + '") VALUES (' + t.colonnes.map(function () { return "?"; }).join(",") + ")"); t.lignes.forEach(function (l) { st.run(l.map(function (v) { return v && v.b64 !== undefined ? octets(v) : v; })); }); st.free(); });
      b.apres.forEach(function (s) { db.exec(s); }); b.suites.forEach(function (s) { db.run("UPDATE sqlite_sequence SET seq=? WHERE name=?", [s.seq, s.name]); }); db.exec("COMMIT"); return db;
    });
  };
  /* Le moteur de la base : le rapide, ou l'autre si la page ne le permet pas. */
  self.__moteur = function () {
    var lent = function () { importScripts(ICI + "sql-asm.js"); return self.initSqlJs({}); };
    try { new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch (e) { return lent(); }
    importScripts(ICI + "sql-wasm.js");
    return fetch(ICI + "sql-wasm.wasm").then(function (r) { if (!r.ok) throw new Error("absent"); return r.arrayBuffer(); }).then(function (w) { return self.initSqlJs({ wasmBinary: w }); }).catch(lent);
  };
  fetch(ICI + "depot.json").then(function (r) { return r.json(); }).then(function (l) {
    index = l.fichiers; suite = l.suite; self.__depot = new Map(Object.entries(suite)); Object.keys(index).forEach(function (k) { self.__depot.set(k, typeof index[k] === "string" ? index[k].length : index[k].b64.length * 3 / 4 | 0); }); importScripts(ICI + "serveur.js");
    enAttente.forEach(function (e) { self.onmessage(e); });
  }).catch(function (e) { self.postMessage({ n: 0, erreur: String(e && e.stack || e).slice(0, 600) }); });
})();
