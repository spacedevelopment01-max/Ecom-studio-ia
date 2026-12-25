/* Le pont de la visite : le Studio de l'exemple « Alcôve » marche dans une page, sans serveur au dehors.
   Ses vraies routes et sa vraie base tournent dans un fil à côté de l'écran (studio/fil.js) : ce qu'on change s'enregistre, et se retrouve la fois d'après.
   Le temps qu'il s'ouvre, l'écran lit des réponses gardées d'avance (donnees.json), identiques. */
(function () {
  "use strict";
  var R = window.__VISITE, PID = R.projet, base = new URL(".", window.location.href).href;
  var origine = window.location.origin === "null" ? "https://visite.invalid" : window.location.origin;

  /* L'animation d'arrivée et la bulle des guides : déjà vues, on regarde tout de suite l'écran. */
  try { sessionStorage.setItem("ecsSeen", "1"); localStorage.setItem("ecs-guide-vu", "1"); } catch (e) { /* pas de mémoire ici */ }

  /* ---- Le jour de l'exemple : la page montre toujours la même journée. */
  var D = window.Date, debut = D.now(), avance = 0, maintenant = function () { return R.instant + avance + (D.now() - debut); };
  window.Date = new Proxy(D, {
    construct: function (t, a, n) { return Reflect.construct(t, a.length ? a : [maintenant()], n === window.Date ? t : n); },
    apply: function () { return new D(maintenant()).toString(); },
    get: function (t, k) { return k === "now" ? maintenant : Reflect.get(t, k); },
  });

  /* ---- Une adresse à part : le Studio croit être sur sa page, le navigateur ne bouge pas. */
  var page = new URL("/studio/" + PID + "/pilote", origine);
  var loc = { assign: aller, replace: aller, reload: function () {}, toString: function () { return page.href; } };
  ["pathname", "search", "hash", "host", "hostname", "protocol", "port"].forEach(function (k) { Object.defineProperty(loc, k, { get: function () { return page[k]; }, set: function (v) { if (k === "hash") page.hash = v; } }); });
  Object.defineProperty(loc, "href", { get: function () { return page.href; }, set: aller });
  Object.defineProperty(loc, "origin", { get: function () { return origine; } });
  window.__loc = loc;
  var H = window.history, pousse = H.pushState.bind(H), remplace = H.replaceState.bind(H);
  var noter = function (geste) { return function (etat, titre, u) { if (u != null) { try { page = new URL(u, page.href); } catch (e) { /* adresse illisible */ } } try { geste(Object.assign({}, etat, { __v: page.pathname + page.search + page.hash }), ""); } catch (e) { /* trop de pas d'un coup */ } try { sessionStorage.setItem("visite-page", page.pathname + page.search + page.hash); } catch (e) { /* pas de mémoire ici */ } }; };
  H.pushState = noter(pousse); H.replaceState = noter(remplace);
  /* La page rouverte revient où il en était, comme le vrai Studio. */
  var ICI = "visite-page", reprendre = ""; try { reprendre = sessionStorage.getItem(ICI) || ""; } catch (e) { /* pas de mémoire ici */ }
  if (reprendre && reprendre !== page.pathname) (function revenir(n) { if (window.next && window.next.router) { var u = new URL(reprendre, origine); if (connue(u.pathname)) window.next.router.replace(u.pathname + u.search + u.hash); } else if (n) setTimeout(revenir, 120, n - 1); })(120);
  window.addEventListener("popstate", function (e) { if (e.state && e.state.__v) { page = new URL(e.state.__v, origine); try { sessionStorage.setItem("visite-page", e.state.__v); } catch (x) { /* pas de mémoire ici */ } } }, true);
  var connue = function (chemin) { return R.pages.indexOf(chemin.replace(/\/$/, "")) >= 0; };
  var accueil = function () { try { window.parent.postMessage({ visite: "accueil" }, "*"); } catch (e) { /* seule */ } };
  function aller(u) {
    var x; try { x = new URL(String(u), page.href); } catch (e) { return; }
    if (x.origin === origine && x.pathname === "/") return accueil();
    if (x.origin === origine && connue(x.pathname) && window.next && window.next.router) window.next.router.push(x.pathname + x.search + x.hash);
    else dire(HORS);
  }

  /* ---- Les images, les polices, le site : chacun a son fichier à côté de la page. */
  var VIDE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  function chemin(u, el) {
    if (typeof u !== "string" || !u) return u;
    var v = u.indexOf(origine + "/") === 0 ? u.slice(origine.length) : u, m;
    if (v.charAt(0) !== "/" || v.charAt(1) === "/") return u;
    var q = v.split("#")[0].split("?")[0];
    if ((m = /^\/api\/files\/([a-z0-9]{16})/.exec(q))) return R.images[m[1]] ? base + "f/" + R.images[m[1]] : nouvelles[m[1]] || (chercherImage(m[1], v, el), VIDE);
    if (/\/custom-theme$/.test(q)) return el && el.tagName === "IFRAME" && etat ? (montrerLeSite(v, el), "about:blank") : base + "site.html";
    if (/\/imprimes\/fichier$/.test(q)) return R.imprimes[v] ? base + "f/" + R.imprimes[v] : VIDE;
    if (q.indexOf("/_next/static/chunks/") === 0 || q.indexOf("nxt_/static/chunks/") >= 0) return base + "vide.js";
    if (R.feuilles[q]) return base + R.feuilles[q];
    if (q.indexOf("/api/syna/fonts/") === 0) return base + "p/" + q.split("/").pop();
    return R.fixes.indexOf(q) >= 0 ? base + q.slice(1) : u;
  }
  window.__chemin = chemin;
  var dansUnStyle = function (s) { return s.replace(/url\((["']?)(\/[^"')]+)\1\)/g, function (_, g, u) { return 'url("' + chemin(u) + '")'; }); };
  var poser = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (n, v) {
    var k = String(n).toLowerCase();
    if ((k === "src" || k === "poster" || (k === "href" && this.tagName !== "A")) && v != null) v = chemin(String(v), this);
    else if (k === "srcset") v = String(v).split(",").map(function (x) { var y = x.trim().split(/\s+/); y[0] = chemin(y[0]); return y.join(" "); }).join(", ");
    else if (k === "style") v = dansUnStyle(String(v));
    return poser.call(this, n, v);
  };
  [["HTMLImageElement", "src"], ["HTMLMediaElement", "src"], ["HTMLVideoElement", "poster"], ["HTMLScriptElement", "src"], ["HTMLIFrameElement", "src"], ["HTMLSourceElement", "src"], ["HTMLLinkElement", "href"]].forEach(function (x) {
    var P = window[x[0]] && window[x[0]].prototype, d = P && Object.getOwnPropertyDescriptor(P, x[1]);
    if (d && d.set) Object.defineProperty(P, x[1], { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, chemin(v == null ? v : String(v), this)); } });
  });
  ["backgroundImage", "background"].forEach(function (k) {
    var P = [window.CSSStyleProperties, window.CSSStyleDeclaration].map(function (c) { return c && c.prototype; }).filter(function (p) { return p && Object.getOwnPropertyDescriptor(p, k); })[0], d = P && Object.getOwnPropertyDescriptor(P, k);
    if (d && d.set) Object.defineProperty(P, k, { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, v == null ? v : dansUnStyle(String(v))); } });
  });
  // Ce qui arrive déjà écrit (un article, un aperçu) passe aussi par là.
  var revoir = function (n) { if (n.nodeType !== 1) return; [n].concat([].slice.call(n.querySelectorAll ? n.querySelectorAll('[src^="/"],[poster^="/"],link[href^="/"],[style*="url("]') : [])).forEach(function (x) { ["src", "poster"].forEach(function (k) { var v = x.getAttribute && x.getAttribute(k); if (v && v.charAt(0) === "/") x.setAttribute(k, v); }); var s = x.getAttribute && x.getAttribute("style"); if (s && /url\(["']?\//.test(s)) x.setAttribute("style", s); if (x.tagName === "STYLE" && /url\(["']?\//.test(x.textContent)) x.textContent = dansUnStyle(x.textContent); }); };
  new MutationObserver(function (l) { l.forEach(function (m) { m.addedNodes.forEach(revoir); }); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---- Le vrai Studio, dans un fil à côté de l'écran. */
  var fil = null, numero = 0, attendus = {}, ouverture = null, etat = null, garde = false, ancienne = "", MARQUE = "visite-gardee";
  try { ancienne = localStorage.getItem(MARQUE) || ""; garde = ancienne === R.version; } catch (e) { /* pas de mémoire ici */ }
  /* Un geste parti quand la page se ferme n'a pas de réponse : il est noté en partant, effacé dès qu'il est rangé, et sinon refait à la réouverture. */
  var GESTES = "visite-gestes", gestes = function () { try { return JSON.parse(localStorage.getItem(GESTES) || "[]").filter(function (g) { return g.v === R.version; }); } catch (e) { return []; } }, restes = gestes();
  function poserGestes(l) { try { if (l.length) localStorage.setItem(GESTES, JSON.stringify(l)); else localStorage.removeItem(GESTES); } catch (e) { /* pas de mémoire ici */ } }
  function noterLeGeste(u, m, h, b) { var g = { cle: D.now() + "-" + Math.random().toString(36).slice(2), v: R.version, u: u.pathname + u.search, m: m, h: [...h], b: b == null ? null : b }; if (b == null || (typeof b === "string" && b.length < 2e5)) poserGestes(gestes().concat([g])); return g.cle; }
  function gesteRange(cle) { var l = gestes(), r = l.filter(function (g) { return g.cle !== cle; }); if (r.length !== l.length) poserGestes(r); }
  /* Ses réglages d'affichage. La page gardée d'avance repart d'un compte vierge : rouverte, elle prend tout de suite ceux que le Studio a retenus sur l'appareil, sans
     repasser un instant par ceux de l'exemple ni attendre que la base s'ouvre. Et si l'exemple a été refait depuis sa dernière visite, eux restent. */
  var COPIE = "ecs-syna-prefs:" + PID, AFFICHAGE = "/api/studio/ui-prefs", racine = document.documentElement, tenus = [], vite = false;
  function copie() { try { var c = JSON.parse(localStorage.getItem(COPIE)); return c && c.account ? c : null; } catch (e) { return null; } }
  function retenir(v, tout) { try { var c = copie() || {}; localStorage.setItem(COPIE, JSON.stringify({ account: v.account, project: tout || v.project ? v.project : c.project || null, updatedAt: v.updatedAt })); } catch (e) { /* pas de mémoire ici */ } }
  if (!garde && ancienne && copie()) {
    [["account", copie().account], ["project", copie().project]].forEach(function (x) { if (x[1] && Object.keys(x[1]).length) noterLeGeste(new URL(AFFICHAGE, origine), "PUT", [["content-type", "application/json"]], JSON.stringify({ scope: x[0], projectId: PID, prefs: x[1] })); });
    if ((restes = gestes()).length) { garde = true; try { localStorage.setItem(MARQUE, R.version); } catch (e) { /* pas de mémoire ici */ } }
  }
  if (garde && copie()) {
    [["theme", /^(light|dark)$/], ["texte", /^large$/], ["bleu", /^(cobalt|prusse)$/]].forEach(function (x) { try { var v = localStorage.getItem("ecs-" + x[0] + ":" + PID) || localStorage.getItem("ecs-" + x[0]) || ""; if (x[1].test(v)) { racine.dataset[x[0]] = v; tenus.push([x[0], v]); } } catch (e) { /* pas de mémoire ici */ } });
    if (tenus.length) new MutationObserver(function () { tenus.forEach(function (x) { if (racine.dataset[x[0]] !== x[1]) racine.dataset[x[0]] = x[1]; }); }).observe(racine, { attributes: true, attributeFilter: ["data-theme", "data-texte", "data-bleu"] });
  }
  function refaire() { var l = restes; restes = []; return l.reduce(function (p, g) { return p.then(function () { return dansLeFil("demande", { cle: g.cle, url: origine + g.u, method: g.m, headers: ENTETES.concat([["origin", origine]], g.h), body: g.b == null ? null : g.b }); }).then(function () { gesteRange(g.cle); }); }, Promise.resolve(l.length > 0)).then(function () { return l.length > 0; }); }
  function dansLeFil(quoi, o, t) { return new Promise(function (oui) { attendus[++numero] = oui; fil.postMessage(Object.assign({ n: numero, quoi: quoi }, o || {}), t || []); }); }
  function ouvrirLeFil() {
    return ouverture || (ouverture = new Promise(function (oui, non) {
      var ici = base + "studio/", repondu = false;
      // Un cadre peut refuser un fil appelé par son adresse, tout de suite ou un instant après : il est alors relancé depuis la page elle-même.
      (function lancer(parLaPage) {
        try { fil = parLaPage ? new Worker(URL.createObjectURL(new Blob(["self.__ici=" + JSON.stringify(ici) + ";importScripts(self.__ici+'fil.js')"], { type: "text/javascript" }))) : new Worker(ici + "fil.js"); } catch (e) { return parLaPage ? non(e) : lancer(true); }
        var lui = fil;
        lui.onerror = function (e) { if (lui !== fil) return; if (!repondu && !parLaPage) { lui.terminate(); return lancer(true); } non(new Error(e.message || "fil")); };
        lui.onmessage = function (e) { var d = e.data; repondu = true; if (d.aide) return rendreUnDessin(d); if (d.n === 0) return non(new Error(d.erreur)); var f = attendus[d.n]; delete attendus[d.n]; if (f) f(d); };
        dansLeFil("ouvrir", { version: R.version, instant: R.instant, temoin: R.temoin, env: R.env, fichiers: R.rangement }).then(function (d) {
          if (d.erreur || !d.ouvert) return non(new Error(d.erreur || "connexion"));
          return refaire().then(function (refait) {
            avance += Math.max(0, d.maintenant - maintenant()); etat = d; oui(d);
            // Les réglages pris sur l'appareil se relisent dans la base, comme quand un autre onglet les change.
            if (vite) try { var canal = new BroadcastChannel("ecs-syna-prefs-bus"); canal.postMessage(1); setTimeout(function () { canal.close(); }, 1000); } catch (e) { /* ancien navigateur */ }
            // Une visite reprise : l'écran s'est ouvert sur la page d'origine, il se relit aussitôt.
            if (d.reprise || refait) (function relire(n) { if (window.next && window.next.router) window.next.router.refresh(); else if (n) setTimeout(relire, 200, n - 1); })(60);
          });
        });
      })(false);
    }));
  }
  function rendreUnDessin(d) {
    var i = new Image(), u = URL.createObjectURL(new Blob([d.svg], { type: "image/svg+xml" })), finir = function (b) { URL.revokeObjectURL(u); fil.postMessage({ quoi: "aide", n: d.aide, image: b }, b ? [b] : []); };
    i.onload = function () { var c = document.createElement("canvas"), v = /viewBox=["']\s*[-\d.]+[ ,]+[-\d.]+[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(d.svg), l = i.naturalWidth || (v ? +v[1] : 300), h = i.naturalHeight || (v ? +v[2] : 150), k = Math.min(d.echelle, 4096 / Math.max(l, h)); c.width = Math.max(1, Math.round(l * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); createImageBitmap(c).then(finir, function () { finir(null); }); };
    i.onerror = function () { finir(null); }; i.src = u;
  }
  /* Une photo ajoutée pendant la visite : elle vient du fil. */
  var nouvelles = {}, cherchees = {};
  function chercherImage(id, u, el) {
    if (!etat) { if (!garde) return; }
    (cherchees[id] = cherchees[id] || ouvrirLeFil().then(function () { return dansLeFil("demande", { url: origine + u, headers: ENTETES }); }).then(function (r) { if (r.erreur || r.status !== 200) return null; var t = (r.headers.filter(function (x) { return x[0] === "content-type"; })[0] || [])[1] || "image/webp"; return (nouvelles[id] = URL.createObjectURL(new Blob([r.corps], { type: t }))); })).then(function (b) { if (b && el && el.isConnected !== false) el.setAttribute(el.tagName === "VIDEO" ? "poster" : "src", b); });
  }
  /* L'aperçu du site : le vrai rendu, avec ce qui vient d'être changé. */
  function pageDuSite(t) {
    t = t.replace(/<base[^>]*>/g, "").replace(/<link[^>]*fonts\.googleapis\.com[^>]*>/g, "").replace(/ nonce="[^"]*"/g, "");
    t = t.replace(/\/api\/files\/([a-z0-9]{16})(?:\?[^"'\s)&\\]*(?:(?:&amp;|&)[^"'\s)\\]*)*)?/g, function (x, id) { return R.images[id] ? base + "f/" + R.images[id] : nouvelles[id] || VIDE; });
    return t.replace(/(["'(])\/api\/syna\/fonts\//g, "$1" + base + "p/").replace(/(["'(])\/sections\//g, "$1" + base + "sections/");
  }
  function lireLeSite(u) { return dansLeFil("demande", { url: new URL(u, page.href).href, headers: ENTETES }).then(function (r) { if (r.erreur || r.status !== 200) return null; return pageDuSite(new TextDecoder().decode(r.corps)); }); }
  function montrerLeSite(u, el) { el.__site = u; lireLeSite(u).then(function (t) { if (el.__site !== u) return; if (t) el.srcdoc = t; else poser.call(el, "src", base + "site.html"); }); }

  /* ---- Ce que le Studio demande. */
  var MOTS = { sina: "SINA ne répond pas dans cette visite, seulement dans le vrai Studio. Tout le reste s'enregistre ici.", dehors: "Rien ne part de cette visite : cette action se fait dans le vrai Studio.", ecrire: "La visite n'arrive pas à enregistrer ici. Recharger la page peut suffire." };
  var HORS = "Cette page n'est pas dans la visite.", FICHIER = "Le téléchargement n'est pas dans la visite.", ENTETES = [["cookie", "ecs-lang=fr"], ["accept-language", "fr"]];
  var reel = window.fetch.bind(window), donnees = reel(base + "donnees.json").then(function (r) { return r.json(); }), par = null;
  var rendre = function (corps, type, url, statut) { var r = new Response(corps, { status: statut || 200, headers: { "content-type": type } }); try { Object.defineProperty(r, "url", { value: url }); } catch (e) { /* sans adresse */ } return r; };
  var refus = function (mot, url, statut) { return rendre(JSON.stringify({ error: mot }), "application/json", url, statut || 409); };
  var trouver = function (d, u) { if (!par) { par = {}; Object.keys(d.lu).forEach(function (k) { var c = k.split("?")[0]; if (k.indexOf("|") < 0 && !par[c]) par[c] = k; }); } return d.lu[u.pathname + u.search] || d.lu[par[u.pathname]]; };
  /* Le tableau de bord est écrit par le serveur : on remet ses données du moment dans la page gardée d'avance. */
  function tableauDuMoment(x) {
    return dansLeFil("tableau", { projet: PID, lang: "fr" }).then(function (r) {
      if (!r.props) return x; var neuf = JSON.parse(r.props), lecture = "l" + Math.random().toString(36).slice(2);
      var va = function (n) { if (!Array.isArray(n)) { if (n && typeof n === "object") Object.keys(n).forEach(function (k) { va(n[k]); }); return; } if (n[0] === "$" && n[3] && typeof n[3] === "object") { if (n[3].data && "suivi" in n[3]) n[3] = neuf; else { if (typeof n[3].lecture === "string") n[3].lecture = lecture; va(n[3]); } return; } n.forEach(va); };
      return x.split("\n").map(function (l) { if (l.indexOf('"suivi":') < 0 && l.indexOf('"lecture":') < 0) return l; var i = l.indexOf(":"), v; try { v = JSON.parse(l.slice(i + 1)); } catch (e) { return l; } va(v); return l.slice(0, i + 1) + JSON.stringify(v); }).join("\n");
    });
  }
  function auFil(u, m, q, d, cle) {
    return ouvrirLeFil().then(function () {
      if (m === "GET") return { h: ENTETES };
      try { localStorage.setItem(MARQUE, R.version); } catch (e) { /* pas de mémoire ici */ } garde = true;
      return q.arrayBuffer().then(function (b) { return { h: ENTETES.concat([["origin", origine]], [].slice.call([...q.headers])), b: b }; });
    }).then(function (x) { return dansLeFil("demande", { cle: cle, url: u.href, method: m, headers: x.h, body: x.b && x.b.byteLength ? x.b : null }); }).then(function (r) {
      if (cle) gesteRange(cle);
      var tete = {}; (r.headers || []).forEach(function (x) { tete[x[0]] = x[1]; });
      if (r.erreur || tete["x-absente"] || (m === "GET" && r.status >= 500)) { var y = m === "GET" && trouver(d, u); if (y) return rendre(y, "application/json", u.href); if (r.erreur) console.warn("visite", u.pathname, r.erreur); (window.__absents = window.__absents || []).push(m + " " + u.pathname + u.search); return refus(m === "GET" ? HORS : /\/api\/syna\//.test(u.pathname) ? MOTS.sina : MOTS.dehors, u.href, m === "GET" ? 404 : 409); }
      var type = tete["content-type"] || "application/json", corps = /json|text|html/.test(type) ? new TextDecoder().decode(r.corps).split("/api/syna/fonts/").join("p/") : r.corps;
      if (u.pathname === AFFICHAGE && r.status === 200) retenir(JSON.parse(corps), m === "GET");
      return rendre(r.status === 204 ? null : corps, type, u.href, r.status);
    });
  }
  window.fetch = function (entree, o) {
    var q = typeof Request !== "undefined" && entree instanceof Request ? entree : null, u = new URL(q ? q.url : String(entree), page.href), m = String((o && o.method) || (q && q.method) || "GET").toUpperCase(), h = new Headers((o && o.headers) || (q && q.headers) || {});
    if (u.origin !== origine) return reel(entree, o);
    var fichier = /^\/api\/files\/[a-z0-9]{16}/.test(u.pathname) && !R.images[u.pathname.split("/")[3]] ? u.pathname + u.search : chemin(u.pathname + u.search); if (m === "GET" && fichier !== u.pathname + u.search && fichier !== VIDE) return reel(fichier);
    if (!/^\/(api|studio)(\/|$)/.test(u.pathname) && u.pathname !== "/") return reel(entree, o);
    var cle = m === "GET" || m === "HEAD" ? "" : noterLeGeste(u, m, h, q || (o && o.body)), c = u.pathname === AFFICHAGE && !cle && !etat && garde && copie();
    if (u.pathname === AFFICHAGE) setTimeout(function () { tenus = []; }, 300);
    if (c) { vite = true; ouvrirLeFil().catch(function () {}); return Promise.resolve(rendre(JSON.stringify(c), "application/json", u.href)); }
    return donnees.then(function (d) {
      if (h.get("rsc")) {
        var a = u.pathname.replace(/\/$/, "") || "/", avant = h.get("next-router-prefetch") ? "|pre" : "|rsc", x = d.lu[a + avant] || d.lu[a + "|rsc"] || d.lu[a + "|pre"]; u.searchParams.delete("_rsc"); if (!x) return refus(HORS, u.href, 404);
        if (avant === "|rsc" && /\/pilote$/.test(a) && (etat || garde)) return ouvrirLeFil().then(function () { return tableauDuMoment(x); }).catch(function () { return x; }).then(function (y) { return rendre(y, "text/x-component", u.href); });
        return rendre(x, "text/x-component", u.href);
      }
      // Tant que le fil s'ouvre et que rien n'a changé, la réponse gardée d'avance est la bonne.
      if (m === "GET" && !etat && !garde) { ouvrirLeFil().catch(function () {}); var y = trouver(d, u); if (y) return rendre(y, "application/json", u.href); }
      var complete = q || new Request(u.href, { method: m, headers: h, body: m === "GET" || m === "HEAD" ? undefined : o && o.body });
      return auFil(u, m, complete, d, cle).catch(function (e) { if (cle) gesteRange(cle); console.warn("visite", String(e && e.message || e)); var y = m === "GET" && trouver(d, u); return y ? rendre(y, "application/json", u.href) : refus(m === "GET" ? HORS : MOTS.ecrire, u.href, m === "GET" ? 404 : 503); });
    });
  };
  window.addEventListener("pagehide", function () { if (etat) fil.postMessage({ quoi: "garder", n: -1 }); });
  /* « Tout remettre comme au début », depuis la barre de la visite. */
  window.addEventListener("message", function (e) {
    if (e.source !== window.parent || !e.data || e.data.visite !== "remettre") return;
    var finir = function () { try { Object.keys(localStorage).forEach(function (k) { if (/^(visite|ecs|sina|es-wait|syna)/.test(k)) localStorage.removeItem(k); }); Object.keys(sessionStorage).forEach(function (k) { if (/^(visite|ecs-)/.test(k)) sessionStorage.removeItem(k); }); } catch (x) { /* rien */ } window.parent.postMessage({ visite: "remise" }, "*"); };
    ouvrirLeFil().then(function () { return dansLeFil("remettre"); }).then(finir, finir);
  });
  try { navigator.sendBeacon = function () { return true; }; } catch (e) { /* lecture seule */ }

  /* ---- Un mot en bas d'écran, et les fenêtres « voir en grand ». */
  var minuterie = 0;
  function dire(mot) {
    var x = document.getElementById("visite-mot") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "visite-mot" }));
    x.setAttribute("role", "status"); x.style.cssText = "position:fixed;left:50%;bottom:calc(88px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483000;max-width:min(92vw,420px);width:max-content;background:#0B1023;color:#fff;font:500 15px/1.4 Geist,system-ui,sans-serif;padding:12px 18px;border-radius:14px;box-shadow:0 12px 36px rgba(5,8,25,.35);text-align:center";
    x.textContent = mot; clearTimeout(minuterie); minuterie = setTimeout(function () { x.remove(); }, 3600);
  }
  function montrer(u, site, entier) {
    var f = document.createElement("div"), b = document.createElement("button"), c = site ? document.createElement("iframe") : document.createElement("img"), fermer = function () { f.remove(); document.removeEventListener("keydown", touche, true); }, touche = function (e) { if (e.key === "Escape") { e.stopPropagation(); fermer(); } };
    f.setAttribute("role", "dialog"); f.setAttribute("aria-label", site ? "Le site du client" : "L'image en grand"); f.style.cssText = "position:fixed;inset:0;z-index:2147482000;background:" + (site ? "#fff" : "rgba(5,8,20,.92)") + ";overflow:auto;display:flex;justify-content:center;align-items:" + (site ? "stretch" : "safe center");
    if (entier) c.srcdoc = entier; else c.src = u; if (site) { c.title = "Le site d'Alcôve"; c.style.cssText = "border:0;width:100%;height:100%"; } else { c.alt = ""; c.style.cssText = "max-width:min(96vw,1100px);height:auto;margin:auto;display:block"; }
    b.type = "button"; b.textContent = "Fermer"; b.style.cssText = "position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:1;min-height:46px;padding:0 22px;border:0;border-radius:999px;background:#0B1023;color:#fff;font:600 15px Geist,system-ui,sans-serif;box-shadow:0 8px 28px rgba(5,8,25,.4);cursor:pointer";
    b.onclick = fermer; f.append(c, b); document.body.append(f); document.addEventListener("keydown", touche, true); b.focus();
  }
  window.open = function (u) { ouvrir(new URL(String(u || ""), page.href)); return null; };
  function ouvrir(u) {
    if (u.pathname === "/") return accueil();
    var c = chemin(u.pathname + u.search);
    if (/\/custom-theme$/.test(u.pathname)) { if (!etat) return montrer(base + "site-seul.html", true); return void lireLeSite(u.pathname + u.search).then(function (t) { montrer(t ? null : base + "site-seul.html", true, t); }); }
    if (/\.(webp|svg|png|jpg)$/.test(c) && !u.searchParams.get("download")) return montrer(c, false);
    dire(u.protocol === "blob:" || /download|\.zip|\.pdf|export/.test(u.href) || /^\/api\//.test(u.pathname) ? FICHIER : HORS);
  }
  // Un fichier que le Studio vient de fabriquer (une image du ciel, un tableau) : la page ne peut pas le donner.
  var clic = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute("download") || /^blob:/.test(this.href)) return dire(FICHIER); return clic.call(this); };
  document.addEventListener("click", function (e) {
    // Les réponses gardées ici sont en français : passer en anglais donnerait une page à moitié traduite.
    if (e.target.closest && e.target.closest('[role="group"] > button[lang="en"]')) { e.preventDefault(); e.stopPropagation(); return dire("La visite est en français. Le vrai Studio, lui, passe en anglais."); }
    var a = e.target.closest && e.target.closest("a[href]"), h = a && a.getAttribute("href"); if (!h || h.charAt(0) === "#") return;
    var u; try { u = new URL(h, page.href); } catch (x) { return; }
    if (u.origin !== origine) return;
    if (a.target !== "_blank" && !a.hasAttribute("download") && connue(u.pathname)) return;
    e.preventDefault(); e.stopPropagation(); if (a.hasAttribute("download")) dire(FICHIER); else ouvrir(u);
  }, true);
  window.addEventListener("click", function (e) {
    var a = !e.defaultPrevented && e.target.closest && e.target.closest("a[href]"), h = a && a.getAttribute("href"); if (!h || h.charAt(0) === "#") return;
    var u = new URL(h, page.href); if (u.origin === origine) { e.preventDefault(); aller(u.href); }
  });
})();
