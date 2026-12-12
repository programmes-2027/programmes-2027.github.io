/* Recherche par question : même moteur que « Que dit le CAE ? » (mots, synonymes, regroupement), index construit dans le navigateur
   à partir du contenu déjà déchiffré. Rien n'est ajouté en clair au dépôt. */
window.RechercheQ = (function () {
  "use strict";
  var STOP = {}; ("a ai ainsi alors au aucun aussi autre autres aux avec avoir c ce cela celle celles celui ces cet cette ceux chaque ci comme comment d dans de des donc dont du elle elles en encore entre est et etre eu eux fait faut il ils j je l la le les leur leurs lui m ma mais me meme mes moi moins mon n ne ni nos notre nous on ont ou par parce pas peu peut peuvent plus pour pourquoi qu quand que quel quelle quelles quels qui quoi s sa sans se sera ses si son sont sous sur t ta te tel tes toi ton tous tout toute toutes tres tu un une vers vos votre vous y faire doit doivent faudrait propose proposent proposer dit disent dire programme programmes candidat candidats mesure mesures pense pensent veut veulent").split(" ").forEach(function (w) { STOP[w] = 1; });
  var fold = function (s) { return String(s || "").toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  var stem = function (w) {
    if (/^\d/.test(w) || w.length < 4) return w; if (w.length > 5 && /aux$/.test(w)) w = w.slice(0, -2) + "l"; if (/[sx]$/.test(w)) w = w.slice(0, -1);
    if (w.length > 5 && /r$/.test(w)) w = w.slice(0, -1); if (w.length > 4 && /e$/.test(w)) w = w.slice(0, -1); if (w.length > 4 && /e$/.test(w)) w = w.slice(0, -1);
    if (w.length > 4 && w[w.length - 1] === w[w.length - 2]) w = w.slice(0, -1); return w; };
  var tokens = function (s) { return (fold(s).match(/[a-z0-9]+/g) || []).filter(function (w) { return (w.length > 1 || /\d/.test(w)) && !STOP[w]; }).map(stem); };
  var SYN = {}, RAW = { riche: "patrimoine fortune isf ifi", isf: "ifi fortune patrimoine", taxe: "impot", etranger: "immigration", migrant: "immigration", immigre: "immigration", chomeur: "chomage", chomage: "assurance indemnisation", patron: "employeurs", charge: "cotisations", cotisation: "charges", prof: "enseignants", professeur: "enseignants", ecole: "education eleves", loyer: "logement", maison: "logement", appartement: "logement", voiture: "automobile vehicule", essence: "carburants tva", retraite: "pensions age depart", heritage: "successions", succession: "heritages", prison: "places peines", police: "securite", hopital: "sante", medecin: "sante", nucleaire: "reacteurs epr energie", climat: "ecologie climatique", dette: "deficit", deficit: "dette", fonctionnaire: "agents publics", ia: "intelligence artificielle", rsa: "allocation sociale", pme: "tpe" };
  Object.keys(RAW).forEach(function (k) { SYN[stem(k)] = RAW[k].split(" ").map(stem); });
  // verbes et mots vagues : ils précisent le sens mais ne suffisent jamais à retenir une fiche
  var VAGUE = {}; "augmenter augmentation hausse hausser relever baisser baisse reduire reduction diminuer supprimer suppression fin creer rendre mettre donner aider changer reformer reforme limiter plafonner obliger interdire autoriser mieux moins grand bon nouveau francais france etat pays gens argent question besoin chose effet efficace vraiment jamais toujours prix cout coute couter euro milliard an annee niveau public publique national".split(" ").forEach(function (w) { VAGUE[stem(w)] = 1; });
  function Index(docs) { // docs: [{titre, texte, ...}] ; le titre compte triple
    var P = new Map(), L = [], avg; docs.forEach(function (d, i) { var m = new Map(), t = tokens(d.texte), h = tokens(d.titre + " " + (d.tags || "")); h.forEach(function (x) { m.set(x, (m.get(x) || 0) + 3); }); t.forEach(function (x) { m.set(x, (m.get(x) || 0) + 1); }); L.push(t.length + 3 * h.length); m.forEach(function (f, x) { if (!P.has(x)) P.set(x, []); P.get(x).push([i, f]); }); });
    avg = L.reduce(function (a, b) { return a + b; }, 0) / (L.length || 1); this.P = P; this.L = L; this.avg = avg; this.docs = docs; }
  Index.prototype.find = function (text) {
    var self = this, q = tokens(text).filter(function (x, i, a) { return a.indexOf(x) === i; }), W = new Map(), N = this.docs.length, S = new Map(), hit = new Map();
    var fort = q.filter(function (t) { return !VAGUE[t]; }); if (!fort.length) fort = q; q.forEach(function (t) { W.set(t, [VAGUE[t] ? .25 : 1, t]); }); q.forEach(function (t) { (SYN[t] || []).forEach(function (x) { if (!W.has(x)) W.set(x, [.45, t]); }); });
    W.forEach(function (w, t) { var p = self.P.get(t); if (!p) return; var idf = Math.log(1 + (N - p.length + .5) / (p.length + .5)); p.forEach(function (x) { var i = x[0], f = x[1]; S.set(i, (S.get(i) || 0) + w[0] * idf * f * 2.2 / (f + 1.2 * (.4 + .6 * self.L[i] / self.avg))); if (!hit.has(i)) hit.set(i, new Set()); hit.get(i).add(w[1]); }); });
    // couverture calculée sur les mots porteurs seulement
    var idfs = {}, tot = 0; fort.forEach(function (t) { var n = (self.P.get(t) || []).length; idfs[t] = Math.log(1 + (N - n + .5) / (n + .5)); tot += idfs[t]; });
    var R = []; S.forEach(function (s, i) { var c = 0; hit.get(i).forEach(function (t) { c += idfs[t] || 0; }); var t1 = tokens(self.docs[i].titre).slice(0, 3), tete = fort.some(function (t) { return t1.indexOf(t) >= 0; }); if (c) R.push({ d: self.docs[i], tete: tete, s: (tete ? 1.5 : 1) * s * (.25 + .75 * c / tot), c: c / tot }); });
    return R.sort(function (a, b) { return b.s - a.s; });
  };
  var phrase = function (text, q) { // la phrase qui porte la question
    var Q = {}; tokens(q).forEach(function (t) { Q[t] = 1; (SYN[t] || []).forEach(function (x) { Q[x] = Q[x] || .4; }); });
    var S = String(text || "").replace(/\*\*[^*]+\*\*\s*/g, "").replace(/\s+/g, " ").match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?](?=\S)|$)+/g) || [], b = "", v = -1;
    S.forEach(function (s, i) { if (s.trim().length < 35) return; var n = 0, seen = {}; tokens(s).forEach(function (t) { if (Q[t] && !seen[t]) { seen[t] = 1; n += Q[t]; } }); n -= i * .02; if (n > v) { v = n; b = s.trim(); } }); return b; };
  return { Index: Index, tokens: tokens, phrase: phrase };
})();
