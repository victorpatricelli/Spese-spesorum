/* ══════════ PROPOSTE: che voce dare a un pagamento ══════════
   Questo file è identico in due posti:
     · nell'app (js/16-proposte.js), che ricalcola le proposte a ogni conferma;
     · in Apps Script (Proposte.gs), che decide se registrare da solo un pagamento appena arrivato.
   Non legge né scrive niente: riceve i dati e restituisce la proposta.

   Ogni voce possibile prende dei punti da cinque indizi:
     1. STESSO ESERCENTE: le conferme passate per lo stesso nome (o quasi uguale).
        Pesano di più le recenti e quelle con un importo vicino
        (Pianeta Cospa: 0,50 → bar, 6,87 → conad).
     2. PAROLE DEL NOME: marchi (Conad, Spotify…) e tipi di negozio (petroli,
        farmacia, pizzeria…), oppure una tua voce scritta nel nome (Avast).
     3. PAROLE IN COMUNE con esercenti già confermati ("CIR PETROLI DI CIRULLI S" ↔ "CIR PETROLI DI CIRULLI").
     4. VIAGGIO: se nelle 36 ore prima hai confermato almeno due pagamenti come
        weekend/vacanze, un esercente nuovo o generico va lì. I marchi e gli
        esercenti già noti restano loro (Carrefour, Deliveroo, Spotify).
     5. IMPORTO E ORA: per un esercente mai visto, le voci che confermi di
        solito con importi simili a quell'ora. È l'indizio più debole.
   Prima di cercare, i nomi dei circuiti di pagamento vengono tolti
   ("SumUp *CREPE DE MONTM" → "CREPE DE MONTM"): da soli non dicono niente.

   SICURA (solo per l'esercente già confermato): le ultime 3 conferme hanno la
   stessa voce e l'importo è nel solito intervallo (o le conferme sono almeno 3);
   se il nome è solo simile, servono almeno 2 conferme;
   mai per un nome generico come "SumUp". Solo una proposta sicura viene
   registrata da sola appena arriva.

   Provata sulle 147 conferme di «Da confermare» (12 ott – 21 dic 2026),
   ognuna con le sole conferme precedenti:
     prima: voce giusta 65%, nessuna proposta nel 30% dei casi, 1 registrazione automatica sbagliata su 74;
     ora:   voce giusta 87% (giusta fra le prime proposte nell'89%), sempre una proposta, 0 sbagliate su 64. */

var PROP_PAROLE = [
  // marchi e servizi precisi: battono anche il viaggio
  [/\bprime video\b|\bamazon prime\b/, "prime", 1],
  [/\buber ?eats\b|\bglovo\b|\bdeliveroo\b|\bjust ?eat\b/, "delivery", 1],
  [/\b(crf|carrefour)\b/, "carrefour", 1],
  [/\bconad\b/, "conad", 1],
  [/\bcoop\b/, "coop", 1],
  [/\bnatura ?si\b/, "natura si", 1],
  [/\bspotify\b/, "spotify", 1], [/\bdisney\b/, "disney", 1], [/\bperplexity\b/, "perplexity", 1],
  [/\bgoogle\b/, "google", 1], [/\b(onedrive|microsoft)\b/, "onedrive", 1], [/\bgetquin\b/, "getquin", 1],
  [/\bavast\b/, "avast", 1], [/\binvesting\b/, "investing", 1],
  [/\b(amazon|amzn)\w*/, "amazon", 1],
  [/\b(universit\w*|sapienza|uniroma\w*|roma ?tre|tor vergata)\b/, "università", 1],
  [/\b(vodafone|ho ?mobile|iliad|tim|windtre|fastweb)\b/, "telefono", 1],
  // tipi di negozio: in viaggio contano meno
  [/\b(lidl|eurospin|todis|pam|esselunga|despar|ins|md|penny|tuodi|elite|sigma|crai|simply|famila|aldi|tigre|carrefour express)\b/, "alimentari", 0],
  [/\bmacelleri\w*|\bpescheri\w*/, "macelleria", 0],
  [/\b(eni|enilive|agip|q8|ip|tamoil|esso|api|shell|repsol|carburant\w*|distributor\w*|petrol\w*)\b/, "benzina", 0],
  [/\b(autostrad\w*|telepass|pedagg\w*|sdp|aspit\w*)\b/, "autostrada", 0],
  [/\b(easypark|parchegg\w*|parking|saba|apcoa|mycicero|garage)\b/, "parcheggio", 0],
  [/\b(atac|cotral|metro|metropolitana)\b/, "metro", 0],
  [/\b(trenitalia|italo|ntv|frecciarossa)\b/, "treno", 0],
  [/\b(flixbus|itabus|clickbus)\b/, "clickbus", 0],
  [/\b(uber|free ?now|itaxi|taxi|bolt|wetaxi)\b/, "taxi", 0],
  [/\b(ryanair|easyjet|wizz\w*|ita airways|vueling|volotea|aeroport\w*)\b/, "aereo", 0],
  [/\b(booking|airbnb|hotel|albergo)\b/, "hotel", 0],
  [/\b(farmaci\w*|parafarmaci\w*|pharma\w*)\b/, "farmacia", 0],
  [/\b(mc ?donald\w*|burger king|kfc|pizzeri\w*|ristorant\w*|trattori\w*|osteri\w*|sushi|poke|kebab|trapizzino|pizza|bistrot?|brasserie)\b/, "ristorante", 0],
  [/\bpasticc\w*/, "pasticceria", 0],
  [/\b(bar|caffe|cafe|coffee|tabacchi|tabaccheria|caffetteria|gelateri\w*|brew|pub|vending|selecta|autogrill)\b/, "bar", 0],
  [/\b(decathlon|palestr\w*|fitness|gym|mcfit|virgin active)\b/, "palestra", 0],
  [/\b(zara|h&m|primark|bershka|uniqlo|ovs|nike|adidas|foot ?locker|zalando)\b/, "shopping", 0],
  [/\b(acqua ?& ?sapone|tigota|sephora|douglas|kiko|profumeri\w*|dm)\b/, "igiene", 0],
  [/\b(ikea|leroy merlin|brico\w*|jysk)\b/, "arredamento", 0],
  [/\b(media ?world|unieuro|euronics|trony|apple store)\b/, "tech", 0],
  [/\b(feltrinelli|mondadori|librer\w*)\b/, "libri", 0],
  [/\b(cinema|uci|the space|ticketone|vivaticket)\b/, "svago", 0],
  [/\b(supercell|steam|playstation|nintendo)\b/, "giochi", 0],
  [/\b(supermercat\w*|market|minimarket|generi alimentari)\b/, "alimentari", 0]
];
// voci troppo generiche per cercarle dentro il nome di un negozio
var PROP_GENERICHE = ["roma","milano","altro","weekend","vacanze","studio","svago",
  "tech","regalo","tv","affitto","commissioni","telefono","internet","luce","igiene","giochi"];
var PROP_VIAGGIO = ["weekend", "vacanze"];
// circuiti e lettori di carte: il nome vero (se c'è) viene dopo l'asterisco
var PROP_CIRCUITO = /^(sum ?up|sq|i?zettle|sp|paypal|pp|nexi|satispay|hpy|stripe|myp|ccv|axepta)\s*\*+\s*/i;
var PROP_SOLO_CIRCUITO = /^\s*(sum ?up|nayax( vending)?|satispay|paypal|i?zettle)\s*$/i;
var PROP_VUOTE = ["roma","italia","srl","srls","spa","societa","respon","store","shop","italy","paris","della","delle"];

function propNorm(s) {
  return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "").replace(/[^a-z0-9&]+/g, " ").trim();
}
/** Nome ridotto all'essenziale per confrontare due esercenti (senza codici e forme societarie). */
function propNome(s) {
  return propNorm(String(s == null ? "" : s).replace(PROP_CIRCUITO, "")).split(" ").filter(function (t) {
    return t && !/^\d+$/.test(t) && ["srl","srls","spa","snc","sas","sa","ltd","gmbh","it","www","com"].indexOf(t) === -1;
  }).join(" ");
}
function propDice(a, b) {
  a = a.replace(/ /g, ""); b = b.replace(/ /g, "");
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  var c = {}, n = 0, i, k;
  for (i = 0; i < a.length - 1; i++) { k = a.substr(i, 2); c[k] = (c[k] || 0) + 1; }
  for (i = 0; i < b.length - 1; i++) { k = b.substr(i, 2); if (c[k] > 0) { c[k]--; n++; } }
  return 2 * n / (a.length + b.length - 2);
}
/** Stesso esercente: uguale, uno contenuto nell'altro parola per parola, o quasi uguale. */
function propSimile(na, nb) {
  if (!na || !nb) return false;
  if (na === nb) return true;
  var ta = na.split(" "), tb = nb.split(" ");
  var corto = ta.length <= tb.length ? ta : tb, lungo = ta.length <= tb.length ? tb : ta;
  if (corto.join("").length >= 4 && corto.every(function (t) { return lungo.indexOf(t) !== -1; })) return true;
  return Math.min(na.length, nb.length) >= 4 && propDice(na, nb) >= 0.85;
}
function propParole(n) {
  return n.split(" ").filter(function (t) { return t.length >= 4 && PROP_VUOTE.indexOf(t) === -1; });
}

/**
 * storia: pagamenti già confermati, dal più vecchio al più nuovo: { es, voce, imp, t } (t = millisecondi)
 * p:      il pagamento da proporre: { es, imp, t }
 * voci:   le voci di «Categorie Spese»: [{ entry, primary, secondary }]
 * → { voce, motivo, sicura, alternative: [{ voce, motivo, forza }] }   (voce = '' se non c'è niente)
 *   motivo: 'esercente' | 'parole' | 'parole simili' | 'viaggio' | 'importo e ora'
 */
function proponiVoce(storia, p, voci) {
  var nomi = {};
  voci.forEach(function (v) { nomi[String(v.entry).toLowerCase()] = v.entry; });
  var fatte = (storia || []).filter(function (r) { return r && r.voce && nomi[String(r.voce).toLowerCase()]; })
    .map(function (r) { return { n: propNome(r.es), voce: nomi[String(r.voce).toLowerCase()], imp: Number(r.imp) || 0, t: Number(r.t) || 0 }; });
  var punti = {}, motivo = {};
  function add(v, w, m) {
    v = nomi[String(v).toLowerCase()];
    if (!v || !(w > 0)) return;
    punti[v] = (punti[v] || 0) + w;
    if (!motivo[v]) motivo[v] = m;
  }
  var imp = Number(p.imp) || 0, t = Number(p.t) || 0, ora = new Date(t).getHours();
  var n = propNome(p.es), generico = PROP_SOLO_CIRCUITO.test(String(p.es || ""));
  var esatte = fatte.filter(function (r) { return r.n === n && n; });
  var simili = esatte.length ? [] : fatte.filter(function (r) { return propSimile(r.n, n); });
  var vicinanza = function (a, b) { return a > 0 && b > 0 ? Math.exp(-Math.abs(Math.log((a + 0.5) / (b + 0.5))) * 1.2) : 0.5; };

  // 1. stesso esercente
  [[esatte, 4], [simili, 3]].forEach(function (g) {
    var lst = g[0];
    lst.forEach(function (r, j) {
      var w = g[1] * Math.pow(0.75, lst.length - 1 - j) * (0.35 + 0.65 * vicinanza(imp, r.imp)) * (generico ? 0.4 : 1);
      add(r.voce, w, "esercente");
    });
  });

  // 2. parole del nome
  var nn = propNorm(String(p.es || "").replace(PROP_CIRCUITO, "")), kw = null;
  for (var i = 0; i < PROP_PAROLE.length; i++) {
    if (PROP_PAROLE[i][0].test(nn) && nomi[PROP_PAROLE[i][1]]) { kw = PROP_PAROLE[i]; break; }
  }
  if (kw) add(kw[1], kw[2] ? 6 : 2, "parole");
  else {
    var dentro = voci.filter(function (v) {
      var e = propNorm(v.entry);
      return e.length >= 3 && PROP_GENERICHE.indexOf(e) === -1 &&
        new RegExp("\\b" + e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(nn);
    }).sort(function (a, b) { return b.entry.length - a.entry.length; });
    if (dentro.length) add(dentro[0].entry, 6, "parole");
  }

  // 3. parole in comune con esercenti già confermati
  var mie = propParole(n);
  if (mie.length && !esatte.length) {
    fatte.slice(-300).forEach(function (r) {
      var com = propParole(r.n).filter(function (x) { return mie.indexOf(x) !== -1; }).length;
      if (com) add(r.voce, 0.8 * com / mie.length, "parole simili");
    });
  }

  // 4. viaggio in corso
  if (t) {
    var vicine = fatte.filter(function (r) { return r.t && t - r.t >= 0 && t - r.t <= 36 * 3600000; });
    var viaggio = vicine.filter(function (r) { return PROP_VIAGGIO.indexOf(r.voce.toLowerCase()) !== -1; });
    if (viaggio.length >= 2 && viaggio.length >= vicine.length / 2) add(viaggio[viaggio.length - 1].voce, esatte.length ? 1.5 : 5, "viaggio");
  }

  // 5. importo e ora
  if (!esatte.length && imp > 0) {
    fatte.slice(-400).forEach(function (r) {
      if (PROP_VIAGGIO.indexOf(r.voce.toLowerCase()) !== -1 || !(r.imp > 0)) return;
      var dh = r.t && t ? Math.abs(new Date(r.t).getHours() - ora) : 6;
      dh = Math.min(dh, 24 - dh);
      add(r.voce, 0.08 * Math.exp(-Math.abs(Math.log((imp + 0.5) / (r.imp + 0.5))) * 2.5) * Math.exp(-dh / 3), "importo e ora");
    });
  }

  var ordine = Object.keys(punti).sort(function (a, b) { return punti[b] - punti[a]; });
  if (!ordine.length) return { voce: "", motivo: "", sicura: false, alternative: [] };
  var top = ordine[0], base = esatte.length ? esatte : simili, sicura = false;
  if (base.length && !generico && motivo[top] === "esercente") {
    var ultime = base.slice(-3).every(function (r) { return r.voce === top; });
    var imps = base.filter(function (r) { return r.voce === top && r.imp > 0; }).map(function (r) { return r.imp; });
    var solito = imps.length >= 3 || (imps.length > 0 && imp >= Math.min.apply(null, imps) / 4 && imp <= Math.max.apply(null, imps) * 4);
    // un nome solo simile (es. «PIZZERIA» dentro «PIZZERIA DA MARIO») deve avere almeno 2 conferme
    sicura = ultime && solito && (esatte.length > 0 || base.length >= 2);
  }
  return {
    voce: top, motivo: motivo[top], sicura: sicura,
    // forza = punti rispetto alla prima (1 = alla pari): l'app mostra solo le alternative credibili
    alternative: ordine.slice(1, 4).map(function (v) { return { voce: v, motivo: motivo[v], forza: Math.round(punti[v] / punti[top] * 100) / 100 }; })
  };
}
