/* ══════════ RIQUADRI (stile «scheda del titolo») ══════════
   Un solo riquadro che sale dal basso e può aprirne un altro sopra
   (mese → categoria → spesa): la freccia ‹ torna al precedente, anche
   col tasto Indietro del telefono.
   · Categoria   (Mese: tocca una categoria)
   · Spesa       (Oggi: tocca una spesa) con Ripeti, Modifica, Elimina
   · Abbonamenti (Mese: «Abbonamenti e casa»)
   · Mese        (Anno: «Apri ottobre»)
   · Dividendi e PAC (Portafoglio)
   Dati da Schede.gs (funzione «schede»). */
let sch = null, schOra = 0, schPila = [], schGrafici = [], schDopo = null;

(function(){ const r = datiRicordati("sch"); if(r && r.d && r.d.spese){ sch = r.d; delete sch._righe; } })();

function caricaSchede(forza){
  if(inVolo.sch) return inVolo.sch.then(() => sch);
  if(sch && !forza && Date.now() - schOra < 90000) return Promise.resolve(sch);
  // manda l'impronta della copia sul telefono: se il foglio non è cambiato torna solo { uguale }
  const p = prendi("sch", "schede", [sch && sch.hash ? sch.hash : null], true);
  return p.then(d => {
    if(!valida("sch", p)) return sch;
    schOra = Date.now();
    if(d && d.uguale && sch){ ricordaDati("sch", sch); return sch; }
    sch = d;
    if(typeof arrivanoOb === "function") sicuro(arrivanoOb);
    if(schPila.length) disegnaScheda(true);
    sicuro(aggiornaTessere);
    if(typeof datiCambiati === "function") sicuro(datiCambiati);
    return sch;
  });
}

/* ── dati comodi ── */
const kMese = (a, m) => a * 12 + m - 1;
const daK = k => ({ a: Math.floor(k / 12), m: k % 12 + 1 });
const chiaveIncome = k => { const x = daK(k); return x.a + "-" + String(x.m).padStart(2, "0"); };
const nomeMeseK = (k, anno) => { const x = daK(k); return MESI[x.m-1].toLowerCase() + (anno || x.a !== new Date().getFullYear() ? " " + x.a : ""); };
const corto = k => { const x = daK(k); return MESI3[x.m-1] + (x.a !== new Date().getFullYear() ? " ’" + String(x.a).slice(2) : ""); };
const oggiK = () => { const n = new Date(); return kMese(n.getFullYear(), n.getMonth()+1); };

function righeSch(){
  if(!sch || !sch.spese) return [];
  if(sch._righe) return sch._righe;
  // non enumerabile: non finisce nella copia salvata sul telefono
  Object.defineProperty(sch, "_righe", { value: null, writable: true, configurable: true, enumerable: false });
  sch._righe = sch.spese.map(r => ({ a:r[0], m:r[1], d:r[2], desc:r[3], v:r[4], broker:r[5], primary:r[6],
    secondary:r[7], note:r[8], riga:r[9], vd:r[10] != null ? r[10] : r[4], k:kMese(r[0], r[1]) }));
  return sch._righe;
}
const dataSpesa = e => e.d ? new Date(e.a, e.m-1, e.d) : null;
function dataLungaSpesa(e){
  const dt = dataSpesa(e);
  return dt ? GIORNI[dt.getDay()] + " " + e.d + " " + MESI[e.m-1].toLowerCase() + " " + e.a : MESI[e.m-1] + " " + e.a + " · giorno non indicato";
}
const somma = arr => arr.reduce((t, x) => t + x.v, 0);
function perMese(rr, k0, k1){
  const out = []; for(let k = k0; k <= k1; k++) out.push(0);
  rr.forEach(e => { if(e.k >= k0 && e.k <= k1) out[e.k - k0] += e.v; });
  return out;
}
const pctSu = (a, b) => b ? a / b - 1 : null;
const statoSch = () => !sch ? (inVolo.sch ? "carico" : "vuoto") : "ok";

/* ── riquadro ── */
function apriScheda(def){
  const sh = $("schSh");
  if(schPila.length) schPila[schPila.length-1].scroll = sh.querySelector(".tsh-in").scrollTop;
  schPila.push(def);
  try{ history.pushState({ scheda: schPila.length }, ""); }catch(e){}
  if(!sh.classList.contains("on")){
    sh.classList.add("on"); sh.setAttribute("aria-hidden", "false");
    document.body.classList.add("tsh-aperto");
  }
  vibra("tap");
  disegnaScheda();
  if(!sch || Date.now() - schOra > 90000) caricaSchede().catch(erroreSchede);
}
function erroreSchede(err){
  if(!schPila.length || sch) return;
  if(schPila[schPila.length-1].serveDati === false){ disegnaScheda(true); return; }
  const m = String(err && err.message || err);
  $("schBody").innerHTML = /sconosciuta/i.test(m)
    ? `<div class="carta busta" style="margin-top:6px"><div class="busta-ic spento"><span class="ms">construction</span></div>
        <h3>Manca Schede.gs</h3><p>Aggiungi il file nel progetto Apps Script e pubblica una nuova versione.</p></div>`
    : `<div class="err"><span>${esc(m)}</span></div>`;
}
function disegnaScheda(mantieni){
  const d = schPila[schPila.length-1]; if(!d) return;
  const box = $("schSh").querySelector(".tsh-in");
  const prima = box.scrollTop;
  schGrafici.forEach(c => { try{ c.destroy(); }catch(e){} }); schGrafici = [];
  const t = d.testa();
  $("schAv").innerHTML = t.av || `<span class="qd" style="background:${t.colore || "var(--ink-2)"}"><span class="ms f">${t.icona || "receipt_long"}</span></span>`;
  $("schNome").textContent = t.nome; $("schSub").textContent = t.sub || "";
  $("schIndietro").hidden = schPila.length < 2;
  if(!sch && d.serveDati !== false){
    $("schBody").innerHTML = `<div class="skel" style="height:170px;margin-top:6px"></div><div class="skel" style="height:110px"></div><div class="skel" style="height:220px"></div>`;
  } else {
    try{ d.corpo($("schBody")); }
    catch(e){ $("schBody").innerHTML = `<div class="err"><span>${esc(e.message || e)}</span></div>`; console.error(e); }
  }
  box.scrollTop = mantieni ? prima : (d.scroll || 0);
  d.scroll = 0;
}
function schIndietro(){ try{ history.back(); }catch(e){ schPopstate(); } }
function chiudiScheda(poi){
  if(!schPila.length){ if(poi) poi(); return; }
  schDopo = poi || null;
  const n = schPila.length;
  let fatto = false;
  const fine = () => { if(fatto) return; fatto = true; schChiudiOra(); };
  schFine = fine;
  try{ history.go(-n); }catch(e){ fine(); }
  setTimeout(fine, 450);          // se il browser non manda popstate
}
let schFine = null;
function schChiudiOra(){
  const sh = $("schSh");
  schPila = []; schFine = null;
  schGrafici.forEach(c => { try{ c.destroy(); }catch(e){} }); schGrafici = [];
  sh.classList.remove("on"); sh.setAttribute("aria-hidden", "true");
  if(!$("titSh").classList.contains("on")) document.body.classList.remove("tsh-aperto");
  const poi = schDopo; schDopo = null;
  if(poi) setTimeout(poi, 30);
}
function schPopstate(){
  if(!schPila.length) return;
  const n = (history.state && history.state.scheda) || 0;
  if(schFine){ if(n === 0) schFine(); return; }
  if(n < 1){ schChiudiOra(); return; }
  if(n < schPila.length){ schPila.length = n; disegnaScheda(); }
}
window.addEventListener("popstate", schPopstate);
$("schX").onclick = () => chiudiScheda();
$("schIndietro").onclick = schIndietro;
$("schSh").addEventListener("click", e => { if(e.target === $("schSh")) chiudiScheda(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && schPila.length) schIndietro(); });

/* tocchi dentro il riquadro: [data-sc="tipo|arg|arg"] */
$("schBody").addEventListener("click", e => {
  const bm = e.target.closest("[data-bm]");
  if(bm){ const d = schPila[schPila.length-1], k = Number(bm.dataset.bm); if(d && d.selK !== k){ vibra("tap"); d.selK = k; disegnaScheda(true); } return; }
  const b = e.target.closest("[data-sc]"); if(!b) return;
  const p = b.dataset.sc.split("|");
  if(p[0] === "cat") apriSchedaCategoria(p[1], Number(p[2]), Number(p[3]));
  else if(p[0] === "sp") { const e2 = righeSch()[Number(p[1])]; if(e2) apriSchedaSpesa(e2); }
  else if(p[0] === "mese") apriSchedaMese(Number(p[1]), Number(p[2]));
  else if(p[0] === "rata") chiudiScheda(vaiAllaRata);
  else if(p[0] === "tit") { const n = p.slice(1).join("|"); chiudiScheda(() => apriTitolo(n)); }
});
$("schBody").addEventListener("keydown", e => {
  if((e.key === "Enter" || e.key === " ") && e.target.matches("[data-sc],[data-bm]")){ e.preventDefault(); e.target.click(); }
});

/* pezzi riutilizzati */
const vuotoSch = t => `<div class="vuoto" style="padding:18px 4px">${t}</div>`;
function rigaSpesa(e, extra){
  const i = righeSch().indexOf(e);
  return `<div class="riga" ${i >= 0 ? `data-sc="sp|${i}" role="button" tabindex="0"` : ""}>${icona(e.primary)}
    <span class="tx"><div class="t1">${esc(e.desc)}</div>
    <div class="t2">${e.d ? e.d + " " + MESI3[e.m-1] : MESI3[e.m-1]}${e.a !== new Date().getFullYear() ? " " + e.a : ""} · ${esc(extra || e.secondary || e.primary)}${e.note ? " · " + esc(e.note) : ""}</div></span>
    <span class="v">${it(e.v)}</span></div>`;
}
function barreHtml(valori, etichette, sel, colore, media){
  const max = Math.max(1, ...valori, media || 0);
  return `<div class="sc-bar">${media ? `<span class="sc-media" style="bottom:${(media/max*100).toFixed(1)}%"></span>` : ""}${valori.map((v, i) =>
    `<div title="${etichette[i]} · ${eur0(v)}"><i style="height:${v ? Math.max(3, v/max*100).toFixed(1) : 0}%;background:${i === sel ? colore : "var(--sheet-3)"};animation-delay:${i*25}ms"></i></div>`).join("")}</div>
    <div class="sc-barl">${etichette.map((t, i) => `<span class="${i === sel ? "on" : ""}">${t}</span>`).join("")}</div>`;
}
/* 12 colonne colorate e toccabili: sopra la somma del mese, sotto le spese del mese toccato.
   Il mese scelto resta nel riquadro aperto (def.selK). nascondiSe: mese per cui il dettaglio c'è già più in basso. */
function barreCliccabili(rr, K, colore, selBase, media, nascondiSe){
  const def = schPila[schPila.length-1] || {};
  if(def.selK == null || def.selK < K - 11 || def.selK > K) def.selK = selBase;
  const sel = def.selK;
  const mesi = []; for(let k = K - 11; k <= K; k++) mesi.push({ k:k, v:somma(rr.filter(e => e.k === k)) });
  const max = Math.max(0.01, ...mesi.map(x => x.v), media || 0);
  const lab = v => v >= 1000 ? (v/1000).toLocaleString("it-IT", { maximumFractionDigits:1 }) + "k" : v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(".", ",");
  const barre = `<div class="sc-bar sc-bardiv sc-barsp">${media ? `<span class="sc-media" style="bottom:${(media/max*120).toFixed(1)}px"></span>` : ""}${mesi.map((x, i) => {
      const h = x.v > 0 ? Math.max(3, x.v/max*100).toFixed(1) : 0;
      return `<div data-bm="${x.k}" class="${x.k === sel ? "sel" : ""}" role="button" tabindex="0" aria-label="${nomeMeseK(x.k, true)} ${eur(x.v)}">
        ${x.v > 0 ? `<b class="sc-somma" style="bottom:calc(${h}% + 5px);animation-delay:${300 + i*25}ms">${lab(x.v)}</b>` : ""}
        <span class="sc-pila" style="height:${h}%;animation-delay:${i*25}ms"><i style="flex:1 1 0;background:${colore}"></i></span></div>`; }).join("")}</div>
    <div class="sc-barl">${mesi.map(x => `<span class="${x.k === sel ? "on" : ""}">${MESI3[daK(x.k).m - 1].slice(0,1).toUpperCase()}</span>`).join("")}</div>`;
  if(sel === nascondiSe) return barre;
  const del = rr.filter(e => e.k === sel).sort((x, y) => y.d - x.d || y.riga - x.riga);
  const tot = somma(del);
  return barre + `<div class="sc-dmese">
    <div class="sc-dmese-t"><b>${nomeMeseK(sel, true).replace(/^./, c => c.toUpperCase())}</b><span style="color:var(--ink)">${del.length ? eur(tot) + " · " + del.length + (del.length === 1 ? " spesa" : " spese") : "nessuna spesa"}</span></div>
    ${del.length ? `<div class="lista sc-dlista">${del.slice(0, 12).map(e => rigaSpesa(e)).join("")}</div>` : ""}
    ${del.length > 12 ? `<div class="cnota">e altre ${del.length - 12}</div>` : ""}</div>`;
}
function kvHtml(coppie){
  return `<div class="tit-kv">${coppie.map(x => `<div><span>${x[0]}</span><b>${x[1]}</b></div>`).join("")}</div>`;
}
const pillDelta = (d, testo, inverti) => d == null ? "" :
  `<span class="pill ${(inverti ? d < 0 : d > 0) ? "bad" : "good"}"><span class="ms">${d > 0 ? "north_east" : "south_east"}</span>${pcs(d)} ${testo}</span>`;


/* ══════════ CATEGORIA ══════════ */
function apriSchedaCategoria(nome, m, a){
  apriScheda({
    testa: () => ({ icona: ico(nome), colore: col(nome), nome: nome, sub: MESI[m-1] + " " + a }),
    corpo: box => renderCategoria(box, nome, m, a)
  });
}
function renderCategoria(box, nome, m, a){
  const R = righeSch(), K = kMese(a, m), tutte = R.filter(e => e.primary === nome);
  const delMese = tutte.filter(e => e.k === K).sort((x, y) => y.d - x.d || y.riga - x.riga);
  const tot = somma(delMese);
  const serie = perMese(tutte, K - 11, K);
  const prima = serie.slice(0, 11), attivi = prima.filter(v => v > 0).length;
  const media = attivi ? prima.reduce((t, v) => t + v, 0) / 11 : 0;
  const annoPrima = somma(tutte.filter(e => e.k === K - 12));
  const budget = sch.budget && Number(sch.budget[nome]) || 0;
  const corrente = K === oggiK();

  const pctB = budget ? tot / budget : 0;
  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>Speso a ${MESI[m-1].toLowerCase()}${a !== new Date().getFullYear() ? " " + a : ""}</span><span>${delMese.length} spes${delMese.length === 1 ? "a" : "e"}</span></div>
    <div class="inch-big">${eur0(tot)}${budget ? `<small>di ${eur0(budget)}</small>` : ""}</div>
    ${budget ? `<div class="inch-bar"><i class="${pctB >= 1 ? "bad" : pctB >= .8 ? "warn" : ""}" style="width:${Math.min(100, pctB*100).toFixed(1)}%"></i></div>
      <div class="inch-righe"><span>${Math.round(pctB*100)}% del budget</span><span>${tot > budget ? eur0(tot - budget) + " oltre" : "restano " + eur0(budget - tot)}</span></div>` : ""}
    <div class="pf-chips">${media ? pillDelta(pctSu(tot, media), "vs media", false) : ""}${annoPrima ? pillDelta(pctSu(tot, annoPrima), "vs " + MESI3[m-1] + " " + (a-1), false) : ""}</div>
    ${kvHtml([["Media mensile", media ? eur0(media) : "—"], [MESI[m-1] + " " + (a-1), annoPrima ? eur0(annoPrima) : "—"]])}
    ${corrente && tot && media ? `<div class="sc-nota-inch">${tot > media ? "Sei sopra la media di " + eur0(tot - media) : "Ti restano " + eur0(media - tot) + " per stare nella media"}</div>` : ""}</div>`;

  const etich = serie.map((_, i) => MESI3[daK(K - 11 + i).m - 1].slice(0, 1).toUpperCase());
  const andamento = `<section class="sez"><div class="sez-t"><b>Ultimi 12 mesi</b><span>${eur0(serie.reduce((t,v)=>t+v,0))} in tutto</span></div><div class="carta">
      ${barreCliccabili(tutte, K, col(nome), K, media, K)}
      <div class="leg"><span>tocca un mese per le sue spese</span><span><i class="lin" style="border-top-color:var(--ink-3);border-top-style:dashed"></i>media ${eur0(media)}</span></div></div></section>`;

  // sottocategorie del mese
  const sotto = {};
  delMese.forEach(e => sotto[e.secondary || "—"] = (sotto[e.secondary || "—"] || 0) + e.v);
  const ls = Object.keys(sotto).map(k => ({ nome:k, v:sotto[k] })).sort((x, y) => y.v - x.v);
  const sottoH = ls.length > 1 ? `<section class="sez"><div class="sez-t"><b>Sottocategorie</b><span>${MESI[m-1].toLowerCase()}</span></div><div class="carta">
      ${ls.map(s => `<div class="srow"><b>${esc(s.nome)}</b><span>${eur(s.v)}</span>
        <div class="trk"><i style="width:${(s.v/ls[0].v*100).toFixed(1)}%;background:${col(nome)}"></i></div>
        <small>${tot ? Math.round(s.v/tot*100) : 0}%</small></div>`).join("")}</div></section>` : "";

  // voci negli ultimi 12 mesi
  const voci12 = {};
  tutte.filter(e => e.k > K - 12 && e.k <= K).forEach(e => { const x = voci12[e.desc] || (voci12[e.desc] = { n:0, v:0 }); x.n++; x.v += e.v; });
  const lv = Object.keys(voci12).map(k => ({ nome:k, n:voci12[k].n, v:voci12[k].v })).sort((x, y) => y.v - x.v).slice(0, 6);
  const vociH = lv.length ? `<section class="sez"><div class="sez-t"><b>Dove va</b><span>ultimi 12 mesi</span></div><div class="carta">
      ${lv.map(x => `<div class="tit-r"><span class="nm"><b class="sc-voce">${esc(x.nome)}</b> · ${x.n} volt${x.n === 1 ? "a" : "e"}</span>
        <span class="vl">${eur0(x.v)}</span><span class="pc">${eur0(x.v / 12)}/mese</span></div>`).join("")}</div></section>` : "";

  const lista = `<section class="sez"><div class="sez-t"><b>Spese di ${MESI[m-1].toLowerCase()}</b><span>tocca per i dettagli</span></div>
    ${delMese.length ? `<div class="lista">${delMese.map(e => rigaSpesa(e)).join("")}</div>` : vuotoSch("Nessuna spesa in questa categoria.")}</section>`;

  box.innerHTML = hero + andamento + sottoH + vociH + lista;
}


/* ══════════ SPESA ══════════ */
let schModifica = false;
function trovaRiga(e){
  if(e.riga && e.vd != null) return e;
  const R = righeSch(), a = e.a || getAnno();
  const c = R.filter(x => x.a === a && x.m === e.m && x.d === (Number(e.d) || 0) && x.desc === e.desc && Math.abs(x.v - Number(e.v)) < 0.01);
  return c.length ? c[c.length-1] : null;
}
function apriSchedaSpesa(e){
  schModifica = false;
  let rif = e;
  apriScheda({
    testa: () => { const r = trovaRiga(rif) || rif; return { icona: ico(r.primary), colore: col(r.primary), nome: r.desc, sub: [r.primary, r.secondary].filter(Boolean).join(" · ") }; },
    corpo: box => { const r = trovaRiga(rif); if(r) rif = r; renderSpesa(box, rif, !!r, nuova => { rif = nuova; }); },
    serveDati: false
  });
}
function renderSpesa(box, e, trovata, aggiorna){
  const R = righeSch();
  const intero = Math.trunc(e.v), cent = Math.round((e.v - intero) * 100);
  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>${esc(dataLungaSpesa(e).replace(/^./, c => c.toUpperCase()))}</span>${e.broker ? `<span>${esc(e.broker)}</span>` : ""}</div>
    <div class="inch-big">€ ${intero.toLocaleString("it-IT")}<small style="margin-left:0">,${String(cent).padStart(2,"0")}</small></div>
    ${kvHtml([["Categoria", esc(e.primary || "—")], ["Sottocategoria", esc(e.secondary || "—")]])}
    ${e.note ? `<div class="sc-nota-inch"><span class="ms">edit_note</span>${esc(e.note)}</div>` : ""}</div>`;

  const puo = trovata && sch;
  const azioni = `<div class="sc-az">
    <button type="button" class="btn pieno rip" id="scRipeti"><span class="ms">replay</span>Ripeti</button>
    <button type="button" class="btn rip" id="scModifica" ${puo ? "" : "disabled"}><span class="ms">edit</span>Modifica</button>
    <button type="button" class="btn rip sc-elimina" id="scElimina" ${puo ? "" : "disabled"}><span class="ms">delete</span>Elimina</button></div>
    ${!puo ? `<div class="cnota">${sch ? "Non trovo la riga nel foglio: aggiorna e riprova." : inVolo.sch ? "Carico la riga dal foglio…" : "Per modificare o eliminare serve Schede.gs nel progetto Apps Script."}</div>` : ""}`;

  // la stessa voce nel tempo
  const K = oggiK();
  const stesse = R.filter(x => x.desc === e.desc).sort((x, y) => y.k - x.k || y.d - x.d || y.riga - x.riga);
  const anno12 = stesse.filter(x => x.k > K - 12);
  const tot12 = somma(anno12);
  const date = anno12.map(dataSpesa).filter(Boolean).sort((x, y) => x - y);
  const passo = date.length > 2 ? (date[date.length-1] - date[0]) / 864e5 / (date.length - 1) : null;
  const serie = perMese(stesse, K - 11, K);
  const vociH = sch && stesse.length > 1 ? `<section class="sez"><div class="sez-t"><b>${esc(e.desc)} nel tempo</b><span>ultimi 12 mesi</span></div><div class="carta">
      <div class="tit-netto">
        <div><span>Totale</span><b>${eur0(tot12)}</b></div>
        <div><span>${anno12.length} volt${anno12.length === 1 ? "a" : "e"}</span><b>${anno12.length ? eur(tot12 / anno12.length) : "—"}</b></div></div>
      <div class="tit-cfr">
        <div><span>Al mese</span><b>${eur0(tot12 / 12)}</b></div>
        <div><span>Ogni</span><b>${passo ? (passo < 1.5 ? "giorno" : Math.round(passo) + " giorni") : "—"}</b></div>
        <div><span>Più cara</span><b>${anno12.length ? eur(Math.max(...anno12.map(x => x.v))) : "—"}</b></div></div>
      <div style="margin-top:14px">${barreCliccabili(stesse, K, col(e.primary), Math.max(K - 11, Math.min(K, e.k)), 0, null)}</div></div></section>` : "";
  const altre = stesse.filter(x => x !== e).slice(0, 6);
  const altreH = altre.length ? `<section class="sez"><div class="sez-t"><b>Le altre volte</b><span>${stesse.length - 1} in tutto</span></div>
      <div class="lista">${altre.map(x => rigaSpesa(x, x.broker || x.secondary)).join("")}</div></section>` : "";

  box.innerHTML = hero + (schModifica && puo ? moduloModifica(e) : azioni) + vociH + altreH;

  if(schModifica && puo){ collegaModulo(e, aggiorna); return; }
  $("scRipeti").onclick = () => chiudiScheda(() => ripeti(e));
  if(puo){
    $("scModifica").onclick = () => { schModifica = true; disegnaScheda(true); };
    $("scElimina").onclick = () => eliminaDaScheda(e);
  }
}

function moduloModifica(e){
  const lista = voci.length ? voci.map(v => v.entry) : [e.desc];
  if(lista.indexOf(e.desc) < 0) lista.unshift(e.desc);
  const cc = conti.slice(); if(e.broker && cc.indexOf(e.broker) < 0) cc.push(e.broker);
  const data = e.a + "-" + String(e.m).padStart(2,"0") + "-" + String(e.d || 1).padStart(2,"0");
  return `<section class="sez"><div class="carta sc-mod">
    <div class="carta-t"><b>Modifica</b><span>riga ${e.riga} di «Spese ${e.a}»</span></div>
    <label class="etich">Importo €</label>
    <div class="campo"><span class="ms">euro</span><input type="text" id="mImp" inputmode="decimal" value="${String(e.vd).replace(".", ",")}" autocomplete="off"></div>
    <label class="etich">Voce</label>
    <div class="campo sc-sel"><span class="ms">sell</span><select id="mVoce">${lista.map(v => `<option${v === e.desc ? " selected" : ""}>${esc(v)}</option>`).join("")}</select></div>
    <label class="etich">Data</label>
    <div class="campo"><span class="ms">event</span><input type="date" id="mData" value="${data}" min="${e.a}-01-01" max="${e.a}-12-31"></div>
    <label class="etich">Conto</label>
    <div class="seg" id="mConto">${cc.map(c => `<button type="button" class="${c === e.broker ? "on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <label class="etich">Nota</label>
    <div class="campo"><span class="ms">edit_note</span><input type="text" id="mNota" value="${esc(e.note || "")}" placeholder="Nota (facoltativa)" autocomplete="off"></div>
    <div id="mErr"></div>
    <div class="sc-az" style="margin-top:14px">
      <button type="button" class="btn rip" id="mNo">Annulla</button>
      <button type="button" class="btn pieno rip" id="mSi" style="flex:2"><span class="ms">save</span>Salva nel foglio</button></div>
    <div class="cnota">Se cambi importo o conto, la differenza si sistema sulla liquidità di questo mese.</div>
  </div></section>`;
}
function collegaModulo(e, aggiorna){
  let conto = e.broker;
  $("mConto").onclick = ev => {
    const b = ev.target.closest("[data-c]"); if(!b) return;
    conto = b.dataset.c;
    [...$("mConto").children].forEach(x => x.classList.toggle("on", x === b));
  };
  $("mNo").onclick = () => { schModifica = false; disegnaScheda(true); };
  $("mSi").onclick = async () => {
    const v = Math.round(calcola($("mImp").value.trim()) * 100) / 100;
    const dt = $("mData").value.split("-");
    const err = t => { $("mErr").innerHTML = `<div class="err" style="margin-top:12px"><span>${esc(t)}</span></div>`; };
    if(!(v > 0)) return err("Importo non valido.");
    if(dt.length !== 3 || Number(dt[0]) !== e.a) return err("La data deve restare nel " + e.a + ".");
    const nuovo = { m:Number(dt[1]), d:Number(dt[2]), desc:$("mVoce").value, v:v, broker:conto, note:$("mNota").value.trim() };
    const b = $("mSi"); b.disabled = true; b.innerHTML = `<span class="ms gira">progress_activity</span>Salvo…`;
    try{
      const r = await api("modificaSpesa", [{ a:e.a, riga:e.riga, prima:{ m:e.m, d:e.d, desc:e.desc, v:e.vd }, nuovo:nuovo }]);
      if(!r || !r.ok) throw new Error(r && r.errore || "Errore sconosciuto.");
      const nuova = Object.assign({}, e, nuovo, { vd:v, v:(r.totale && Math.abs(r.totale - e.v) > 0.004 ? r.totale : v), riga:r.riga, k:kMese(e.a, nuovo.m),
        primary:r.primary || e.primary, secondary:r.secondary || e.secondary });
      schModifica = false;
      aggiorna(nuova);
      dopoScrittura("Spesa aggiornata", r.liquidita);
      disegnaScheda(true);
    }catch(x){
      b.disabled = false; b.innerHTML = `<span class="ms">save</span>Salva nel foglio`;
      err(String(x.message || x));
    }
  };
}
async function eliminaDaScheda(e){
  const si = await chiedi("Eliminare la spesa?",
    "«" + e.desc + "» da " + eur(e.v) + " del " + (e.d ? e.d + " " : "") + MESI[e.m-1].toLowerCase() +
    ": tolgo la riga dal foglio e rimetto l'importo sul saldo" + (e.broker ? " di " + e.broker : "") + ".", "delete", "Elimina");
  if(!si) return;
  try{
    const r = await api("eliminaSpesa", [{ a:e.a, riga:e.riga, prima:{ m:e.m, d:e.d, desc:e.desc, v:e.vd } }]);
    if(!r || !r.ok) throw new Error(r && r.errore || "Errore sconosciuto.");
    if(sch && sch.spese){ sch.spese = sch.spese.filter(x => !(x[0] === e.a && x[9] === e.riga));
      sch.spese.forEach(x => { if(x[0] === e.a && x[9] > e.riga) x[9]--; }); delete sch._righe; }
    dopoScrittura("Spesa eliminata", r.liquidita);
    if(schPila.length > 1) schIndietro(); else chiudiScheda();
  }catch(x){ toast(String(x.message || x), true); }
}
function dopoScrittura(msg, liq){
  const l = (liq || []).filter(x => x && x.fatto);
  toast(msg + (l.length ? " · saldo " + l.map(x => x.conto).join(", ") + " sistemato" : ""));
  vibra("ok");
  invalida("sum", "year");
  sicuro(refresh); sicuro(precaricaTutto);
  caricaSchede(true).catch(() => {});
}


/* ══════════ ABBONAMENTI E CASA ══════════
   Stesso criterio delle ricorrenti (Ricorrenti.gs): categoria Subscriptions
   e voci di casa. Mensile = addebitata in almeno 2 degli ultimi 3 mesi;
   annuale = vista negli ultimi 13 mesi ma non tutti i mesi. */
const ABB_CASA = ["telefono", "internet", "affitto", "tv", "luce", "condominio"];
function analisiAbbonamenti(){
  const R = righeSch(), K = oggiK(), n = new Date();
  const gruppi = {};
  R.filter(e => e.primary === "Subscriptions" || ABB_CASA.indexOf(e.desc) >= 0)
   .forEach(e => (gruppi[e.desc] = gruppi[e.desc] || []).push(e));
  const out = [];
  Object.keys(gruppi).forEach(nome => {
    const g = gruppi[nome].sort((x, y) => x.k - y.k || x.d - y.d);
    const ult = g[g.length-1];
    const mesi3 = new Set(g.filter(e => e.k > K - 3).map(e => e.k)).size;
    const casa = ABB_CASA.indexOf(nome) >= 0;
    let tipo = mesi3 >= 2 ? "mensile" : ult.k > K - 13 ? "annuale" : "fermo";
    if(casa && tipo === "annuale" && g.length > 2) tipo = "fermo";   // una bolletta isolata non è un abbonamento
    if(casa && g.length <= 2 && tipo !== "mensile") return;
    const giorni = g.slice(-4).map(e => e.d).filter(Boolean).sort((a, b) => a - b);
    const giorno = giorni.length ? giorni[Math.floor(giorni.length / 2)] : 1;
    let prossimo = null;
    if(tipo === "mensile"){
      const giaQuesto = ult.k === K;
      const base = giaQuesto ? new Date(n.getFullYear(), n.getMonth() + 1, 1) : new Date(n.getFullYear(), n.getMonth(), 1);
      prossimo = new Date(base.getFullYear(), base.getMonth(), Math.min(giorno, new Date(base.getFullYear(), base.getMonth()+1, 0).getDate()));
    } else if(tipo === "annuale"){
      prossimo = new Date(ult.a + 1, ult.m - 1, ult.d || giorno);
    }
    const prec = g.length > 1 ? g[g.length-2] : null;
    const cambio = tipo === "mensile" && prec && Math.abs(ult.v - prec.v) >= 0.05 ? ult.v - prec.v : 0;
    const anno = somma(g.filter(e => e.k > K - 12));
    out.push({ nome:nome, tipo:tipo, ult:ult, prec:prec, prossimo:prossimo, giorno:giorno, cambio:cambio, anno12:anno, n:g.length,
      alMese: tipo === "mensile" ? ult.v : tipo === "annuale" ? ult.v / 12 : 0, primary:ult.primary });
  });
  return out.sort((x, y) => y.alMese - x.alMese);
}
function apriSchedaAbbonamenti(){
  apriScheda({
    testa: () => ({ icona:"subscriptions", colore:col("Subscriptions"), nome:"Abbonamenti e casa", sub:"Spese che tornano ogni mese o ogni anno" }),
    corpo: renderAbbonamenti
  });
}
function renderAbbonamenti(box){
  const L = analisiAbbonamenti(), oggi = new Date(); oggi.setHours(0,0,0,0);
  const attivi = L.filter(x => x.tipo !== "fermo");
  const alMese = attivi.reduce((t, x) => t + x.alMese, 0);
  const mens = attivi.filter(x => x.tipo === "mensile"), ann = attivi.filter(x => x.tipo === "annuale");
  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>Costo al mese</span><span>${attivi.length} attivi</span></div>
    <div class="inch-big">${eur(alMese).replace(/,(\d\d)$/, '<small style="margin-left:0">,$1</small>')}</div>
    ${kvHtml([["All'anno", eur0(alMese * 12)], ["Spesi negli ultimi 12 mesi", eur0(attivi.reduce((t, x) => t + x.anno12, 0))]])}</div>`;

  const fra = d => Math.round((d - oggi) / 864e5);
  const quando = d => { const g = fra(d); return g < 0 ? "atteso il " + d.getDate() + " " + MESI3[d.getMonth()] : g === 0 ? "oggi" : g === 1 ? "domani" : "tra " + g + " giorni"; };
  const prossimi = attivi.filter(x => x.prossimo && fra(x.prossimo) <= 31).sort((x, y) => x.prossimo - y.prossimo);
  const prossH = prossimi.length ? `<section class="sez"><div class="sez-t"><b>Prossimi addebiti</b><span>${eur0(prossimi.reduce((t, x) => t + x.ult.v, 0))} in 30 giorni</span></div><div class="carta">
      ${prossimi.map(x => `<div class="sc-pross"><div class="sc-cal"><small>${MESI3[x.prossimo.getMonth()]}</small><b>${x.prossimo.getDate()}</b></div>
        <div class="nm"><b>${esc(x.nome)}</b><small>${quando(x.prossimo)}${x.tipo === "annuale" ? " · annuale" : ""}</small></div>
        <b class="vl">${eur(x.ult.v)}</b></div>`).join("")}</div></section>` : "";

  const riga = x => {
    const i = righeSch().indexOf(x.ult);
    const cambio = x.cambio ? `<span class="pf-pill ${x.cambio > 0 ? "down" : "up"}">${x.cambio > 0 ? "+" : "−"}${eur(Math.abs(x.cambio))}</span>` : "";
    return `<div class="riga" data-sc="sp|${i}" role="button" tabindex="0">${icona(x.primary)}
      <span class="tx"><div class="t1">${esc(x.nome)}</div>
      <div class="t2">${x.tipo === "annuale" ? "ogni anno · prossimo " + (x.prossimo ? x.prossimo.getDate() + " " + MESI3[x.prossimo.getMonth()] + " " + x.prossimo.getFullYear() : "—")
        : x.tipo === "mensile" ? "il " + (x.prossimo ? x.prossimo.getDate() : "") + " di ogni mese · " + eur0(x.anno12) + " in 12 mesi"
        : "ultimo: " + (x.ult.d ? x.ult.d + " " : "") + MESI3[x.ult.m-1] + " " + x.ult.a}</div></span>
      <span class="dx"><span class="v">${it(x.ult.v)}</span>${cambio}</span></div>`;
  };
  const sezione = (t, s, arr) => arr.length ? `<section class="sez"><div class="sez-t"><b>${t}</b><span>${s}</span></div><div class="lista">${arr.map(riga).join("")}</div></section>` : "";
  const fermi = L.filter(x => x.tipo === "fermo" && x.ult.k > oggiK() - 24);
  box.innerHTML = hero + prossH +
    sezione("Ogni mese", eur(mens.reduce((t, x) => t + x.alMese, 0)) + " al mese", mens) +
    sezione("Ogni anno", eur0(ann.reduce((t, x) => t + x.ult.v, 0)) + " all'anno", ann) +
    sezione("Non più addebitati", "da più di un anno o fermi", fermi) +
    (L.length ? "" : vuotoSch("Nessun abbonamento trovato nelle spese.")) +
    `<div class="cnota" style="margin-top:12px">Contano la categoria Subscriptions e le voci di casa (telefono, internet, affitto, tv…). La data del prossimo addebito è stimata dagli ultimi.</div>`;
}


/* ══════════ MESE (dall'Anno) ══════════ */
function apriSchedaMese(m, a){
  apriScheda({
    testa: () => ({ icona:"calendar_month", colore:"var(--hl)", nome:MESI[m-1] + " " + a, sub:"Entrate, uscite e categorie" }),
    corpo: box => renderMese(box, m, a)
  });
}
function renderMese(box, m, a){
  const R = righeSch(), K = kMese(a, m);
  const rr = R.filter(e => e.k === K);
  const tot = somma(rr);
  const inc = sch.entrate && sch.entrate[chiaveIncome(K)];
  const E = inc ? inc.t : null, risp = E != null ? E - tot : null;
  // media dei 12 mesi prima (solo mesi con spese)
  const prima = perMese(R, K - 12, K - 1).filter(v => v > 0);
  const media = prima.length ? prima.reduce((t, v) => t + v, 0) / prima.length : 0;
  const annoPrima = somma(R.filter(e => e.k === K - 12));

  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>Speso</span><span>${rr.length} spese</span></div>
    <div class="inch-big">${eur0(tot)}</div>
    <div class="pf-chips">${media ? pillDelta(pctSu(tot, media), "vs media 12 mesi") : ""}${annoPrima ? pillDelta(pctSu(tot, annoPrima), "vs " + (a-1)) : ""}</div>
    ${kvHtml([["Media 12 mesi", media ? eur0(media) : "—"], [MESI[m-1] + " " + (a-1), annoPrima ? eur0(annoPrima) : "—"]])}</div>`;

  const flussi = E != null ? `<section class="sez"><div class="sez-t"><b>Entrate e risparmio</b><span>scheda «Income»</span></div><div class="carta">
      <div class="tit-netto"><div><span>Entrate</span><b>${eur0(E)}</b></div>
        <div><span>${risp >= 0 ? "Risparmiato" : "Sotto di"}</span><b class="${risp >= 0 ? "up" : "down"}-t">${eur0(Math.abs(risp))}</b></div></div>
      ${E > 0 ? `<div class="sc-ris"><i style="width:${Math.min(100, tot/E*100).toFixed(1)}%"></i></div>
        <div class="inch-righe sc-ris-l"><span>uscite ${Math.round(tot/E*100)}%</span><span>${risp >= 0 ? "risparmio " + Math.round(risp/E*100) + "%" : ""}</span></div>` : ""}
      <div class="tit-scal">${Object.keys(inc.voci).filter(k => inc.voci[k]).sort((x, y) => inc.voci[y] - inc.voci[x]).map(k =>
        `<div><span>${esc(k)}</span><b>${eur(inc.voci[k])}</b></div>`).join("")}</div></div></section>` : "";

  const cat = {};
  rr.forEach(e => { if(e.primary) cat[e.primary] = (cat[e.primary] || 0) + e.v; });
  const lc = Object.keys(cat).map(k => ({ nome:k, valore:cat[k] })).sort((x, y) => y.valore - x.valore);
  const budget = sch.budget || {};
  const catH = lc.length ? `<section class="sez"><div class="sez-t"><b>Categorie</b><span>tocca per i dettagli</span></div><div class="carta">
      ${striscia(lc)}<div style="margin-top:6px">${lc.map(c => {
        const b = Number(budget[c.nome]) || 0, oltre = b && c.valore > b;
        return `<div class="crow apri" data-sc="cat|${esc(c.nome)}|${m}|${a}" role="button" tabindex="0">
          <span class="qd" style="background:${col(c.nome)}"><span class="ms f">${ico(c.nome)}</span></span>
          <div class="nm"><b>${esc(c.nome)}</b><small>${tot ? Math.round(c.valore/tot*100) : 0}% del mese</small>
            <div class="trk"><i style="width:${(c.valore/lc[0].valore*100).toFixed(1)}%;background:${oltre ? P.male : col(c.nome)}"></i></div></div>
          <div class="vl"><b>${eur0(c.valore)}</b><small class="${oltre ? "bad" : ""}">${b ? (oltre ? "+" + eur0(c.valore - b) + " sul budget" : "di " + eur0(b)) : ""}</small></div>
          <span class="ms giu" aria-hidden="true">chevron_right</span></div>`;
      }).join("")}</div></div></section>` : "";

  const grandi = rr.slice().sort((x, y) => y.v - x.v).slice(0, 5);
  const grandiH = grandi.length ? `<section class="sez"><div class="sez-t"><b>Le spese più grandi</b><span>${eur0(somma(grandi))} · ${tot ? Math.round(somma(grandi)/tot*100) : 0}% del mese</span></div>
      <div class="lista">${grandi.map(e => rigaSpesa(e)).join("")}</div></section>` : "";

  box.innerHTML = hero + flussi + catH + grandiH +
    `<button type="button" class="btn tenue rip sc-largo" id="scVaiMese"><span class="ms">calendar_month</span>Apri ${MESI[m-1].toLowerCase()} nella scheda Mese</button>`;
  $("scVaiMese").onclick = () => chiudiScheda(() => { vaiAlMese(m, a); $("nav").querySelector('[data-v="sum"]').click(); });
}


/* ══════════ DIVIDENDI ══════════ */
function apriSchedaDividendi(){
  const def = {
    testa: () => ({ icona:"payments", colore:"var(--good)", nome:"Dividendi", sub:"Netti, già tassati · scheda «Dividendi»" }),
    corpo: renderDividendi
  };
  apriScheda(def);
  // le operazioni dei titoli (quote giorno per giorno) servono al confronto per quota
  const prima = JSON.stringify(tit && tit.titoli);
  caricaTitoli().then(() => { if(schPila[schPila.length-1] === def && JSON.stringify(tit && tit.titoli) !== prima) disegnaScheda(true); }, () => {});
}

/* ── confronto con i 12 mesi prima ──
   Il totale scende anche solo perché hai venduto chi pagava. Qui la differenza
   si divide in tre: titoli venduti, quote comprate, dividendo per quota.
   «Per quota» confronta ogni incasso con quello dello stesso periodo di un anno
   prima, alle quote di adesso, solo per i titoli che hai ancora. Le quote sono
   quelle di 10 giorni prima dell'incasso (circa la data di stacco). */
function confrontoDiv(D, K){
  const ora = D.filter(x => x.k > K - 12 && x.k <= K), prec = D.filter(x => x.k > K - 24 && x.k <= K - 12);
  const som = l => l.reduce((t, x) => t + x.n, 0), T0 = som(ora), T1 = som(prec);
  if(!(T1 > 0) || !(port && port.posizioni)) return null;
  const haOra = n => port.posizioni.lista.some(p => p.nome === n && p.quote > 0);
  const venduti = som(ora.filter(x => !haOra(x.nome))) - som(prec.filter(x => !haOra(x.nome)));
  const quote = x => {
    const t = tit && (tit.titoli || []).find(y => y.nome === x.nome), O = t && operazioniVere(t); if(!O) return 0;
    const lim = giornoMs(x.d) - 10 * 864e5;
    return O.reduce((q, o) => giornoMs(o.d) <= lim ? q + o.q : q, 0);
  };
  const per = {}; let a = 0, b = 0;
  ora.filter(x => haOra(x.nome)).forEach(x => {
    const q = quote(x); if(!(q > 0)) return;
    const y = prec.filter(z => z.nome === x.nome && Math.abs(giornoMs(x.d) - giornoMs(z.d) - 365 * 864e5) <= 25 * 864e5)[0];
    const qy = y ? quote(y) : 0; if(!(qy > 0)) return;
    const p = per[x.nome] || (per[x.nome] = { a:0, b:0, n:0 }), v = y.n / qy * q;
    p.a += x.n; p.b += v; p.n++; a += x.n; b += v;
  });
  const quota = b > 0 ? { p:a / b - 1, eur:a - b, titoli:Object.keys(per) } : null;
  Object.keys(per).forEach(n => { per[n].p = per[n].a / per[n].b - 1; });
  return { tot:T0 / T1 - 1, eur:T0 - T1, prima:T1, venduti:venduti, quota:quota, per:per,
    comprate:T0 - T1 - venduti - (quota ? quota.eur : 0) };
}
function renderDividendi(box){
  const D = (sch.dividendi || []).map(x => ({ d:x[0], nome:x[1], n:x[2], k:kMese(+x[0].slice(0,4), +x[0].slice(5,7)) }));
  if(!D.length){ box.innerHTML = vuotoSch("Nessun dividendo nella scheda «Dividendi»."); return; }
  const K = oggiK();
  const ult12 = D.filter(x => x.k > K - 12), tot12 = ult12.reduce((t, x) => t + x.n, 0);
  const totale = D.reduce((t, x) => t + x.n, 0);
  const prec12 = D.filter(x => x.k > K - 24 && x.k <= K - 12).reduce((t, x) => t + x.n, 0);
  const C = confrontoDiv(D, K);
  const valore = port && port.posizioni ? port.posizioni.totali.valore : 0;
  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>Ultimi 12 mesi</span><span>${ult12.length} incassi</span></div>
    <div class="inch-big">${eur(tot12).replace(/,(\d\d)$/, '<small style="margin-left:0">,$1</small>')}</div>
    <div class="pf-chips">${prec12 ? pillDelta(pctSu(tot12, prec12), "vs 12 mesi prima", true) : ""}
      <span class="pill neu"><span class="ms">calendar_month</span>${eur(tot12 / 12)} al mese</span></div>
    ${kvHtml([["Da sempre", eur0(totale)], ["Rendita sul portafoglio", valore ? (tot12 / valore * 100).toFixed(2).replace(".", ",") + "%" : "—"]])}</div>`;

  const verso = v => v > 0.5 ? "up-t" : v < -0.5 ? "down-t" : "";
  const rigaC = (nome, sotto, v) => `<div class="tit-r"><span class="nm"><b class="sc-voce">${nome}</b><small style="display:block;color:var(--ink-3);font-size:12px">${sotto}</small></span><span class="vl ${verso(v)}">${segno(v)}</span></div>`;
  const confH = !C ? "" : `<section class="sez"><div class="sez-t"><b>Rispetto a un anno fa</b><span>12 mesi su 12 mesi</span></div><div class="carta">
      ${C.quota ? `<div class="tit-r"><span class="nm"><b class="sc-voce">Dividendo per quota</b><small style="display:block;color:var(--ink-3);font-size:12px">a parità di quote, solo titoli che hai ancora</small></span><b class="${verso(C.quota.p * 100)}" style="font-size:22px">${pcs(C.quota.p)}</b></div>` : ""}
      <div class="tit-r"><span class="nm"><b class="sc-voce">Totale incassato</b><small style="display:block;color:var(--ink-3);font-size:12px">${eur0(C.prima)} → ${eur0(tot12)}</small></span><b class="${verso(C.eur)}" style="font-size:22px">${pcs(C.tot)}</b></div>
      <div class="cnota" style="margin:14px 0 2px">Da dove viene la differenza di <b>${segno(C.eur)}</b></div>
      ${rigaC("Titoli venduti", "pagavano e non li hai più", C.venduti)}
      ${rigaC("Quote comprate", C.quota ? "più quote e titoli nuovi" : "e variazioni dei dividendi", C.comprate)}
      ${C.quota ? rigaC("Dividendi per quota", "aumenti, tagli e cambio col dollaro", C.quota.eur) : ""}</div></section>`;

  // un colore per titolo: i più generosi degli ultimi 12 mesi prendono i colori, gli altri il grigio
  const ordine = {};
  D.filter(x => x.k > K - 12).forEach(x => ordine[x.nome] = (ordine[x.nome] || 0) + x.n);
  const nomi12 = Object.keys(ordine).sort((x, y) => ordine[y] - ordine[x]);
  const colDiv = n => { const i = nomi12.indexOf(n); return i >= 0 && i < DIV_COLORI.length ? DIV_COLORI[i] : "var(--c-altro)"; };
  const mesi = [];
  for(let k = K - 11; k <= K; k++){
    const per = {};
    D.filter(x => x.k === k).forEach(x => per[x.nome] = (per[x.nome] || 0) + x.n);
    const pezzi = Object.keys(per).map(n => ({ nome:n, v:per[n] })).sort((x, y) => nomi12.indexOf(x.nome) - nomi12.indexOf(y.nome));
    mesi.push({ k:k, tot:pezzi.reduce((t, x) => t + x.v, 0), pezzi:pezzi });
  }
  if(schDivMese == null || !mesi.some(x => x.k === schDivMese)){
    const ult = mesi.slice().reverse().find(x => x.tot > 0); schDivMese = ult ? ult.k : K;
  }
  const max = Math.max(0.01, ...mesi.map(x => x.tot), tot12 / 12);
  const barre = `<div class="sc-bar sc-bardiv">${tot12 ? `<span class="sc-media" style="bottom:${(tot12/12/max*120).toFixed(1)}px"></span>` : ""}${mesi.map((x, i) =>
    `<div data-dm="${x.k}" class="${x.k === schDivMese ? "sel" : ""}" role="button" tabindex="0" aria-label="${nomeMeseK(x.k, true)} ${eur(x.tot)}">
      ${x.tot ? `<b class="sc-somma" style="bottom:calc(${Math.max(3, x.tot/max*100).toFixed(1)}% + 5px);animation-delay:${300 + i*25}ms">${x.tot >= 10 ? Math.round(x.tot) : x.tot.toFixed(1).replace(".", ",")}</b>` : ""}
      <span class="sc-pila" style="height:${x.tot ? Math.max(3, x.tot/max*100).toFixed(1) : 0}%;animation-delay:${i*25}ms">${x.pezzi.slice().reverse().map(p =>
        `<i style="flex:${p.v} 1 0;background:${colDiv(p.nome)}"></i>`).join("")}</span></div>`).join("")}</div>
    <div class="sc-barl">${mesi.map(x => `<span class="${x.k === schDivMese ? "on" : ""}">${MESI3[daK(x.k).m - 1].slice(0,1).toUpperCase()}</span>`).join("")}</div>`;
  const sel = mesi.find(x => x.k === schDivMese);
  const dettMese = sel ? `<div class="sc-dmese">
      <div class="sc-dmese-t"><b>${nomeMeseK(sel.k, true).replace(/^./, c => c.toUpperCase())}</b><span>${sel.tot ? eur(sel.tot) : "nessun dividendo"}</span></div>
      ${sel.pezzi.slice().sort((x, y) => y.v - x.v).map(p => {
        const inc = D.filter(x => x.k === sel.k && x.nome === p.nome);
        return `<div class="tit-r"><i class="pf-dot" style="background:${colDiv(p.nome)}"></i>
          <span class="nm"><b class="sc-voce">${esc(p.nome)}</b> · ${inc.map(x => +x.d.slice(8,10)).join(", ")} ${MESI3[daK(sel.k).m - 1]}</span>
          <span class="vl">${eur(p.v)}</span><span class="pc">${sel.tot ? Math.round(p.v / sel.tot * 100) : 0}%</span></div>`; }).join("")}</div>` : "";
  const graf = `<section class="sez"><div class="sez-t"><b>Mese per mese</b><span>tocca un mese</span></div><div class="carta">
      ${barre}
      <div class="leg">${nomi12.slice(0, DIV_COLORI.length).map(n => `<span><i style="background:${colDiv(n)}"></i>${esc(n)}</span>`).join("")}${
        nomi12.length > DIV_COLORI.length ? `<span><i style="background:var(--c-altro)"></i>altri</span>` : ""}
        <span><i class="lin" style="border-top-color:var(--ink-3);border-top-style:dashed"></i>media ${eur(tot12/12)}</span></div>
      ${dettMese}
      <div class="tit-dvanni" style="margin-top:12px">${[...new Set(D.map(x => x.d.slice(0,4)))].sort().reverse().map(a =>
        `<span><small>${a}</small>${eur(D.filter(x => x.d.slice(0,4) === a).reduce((t, x) => t + x.n, 0))}</span>`).join("")}</div></div></section>`;

  // per titolo
  const per = {};
  D.forEach(x => { const p = per[x.nome] || (per[x.nome] = { nome:x.nome, tot:0, n:0, t12:0, ult:x, lista:[] });
    p.tot += x.n; p.n++; if(x.k > K - 12) p.t12 += x.n; if(x.d > p.ult.d) p.ult = x; p.lista.push(x); });
  const posDi = n => port && port.posizioni && port.posizioni.lista.find(p => p.nome === n);
  const lp = Object.values(per).sort((x, y) => y.t12 - x.t12 || y.tot - x.tot);
  const vecchi = lp.filter(p => p.t12 < 0.005 && !posDi(p.nome));
  const lpv = lp.filter(p => vecchi.indexOf(p) < 0);
  const maxT = Math.max(...lp.map(p => p.t12), 0.01);
  const perH = `<section class="sez"><div class="sez-t"><b>Chi paga</b><span>ultimi 12 mesi · da sempre</span></div><div class="carta">
    ${lpv.map(p => { const pos = posDi(p.nome);
      return `<div class="crow${pos ? " apri" : ""}" ${pos ? `data-sc="tit|${esc(p.nome)}" role="button" tabindex="0"` : ""}>
        ${avatar(pos || { nome:p.nome, ticker:"", tipo:/etf|msci|world|europe|emerging|s&p/i.test(p.nome) ? "ETF" : "" }).replace('class="pf-av', 'class="pf-av sm')}
        <div class="nm"><b>${esc(p.nome)}</b><small>${pos ? (C && C.per[p.nome] ? "per quota " + pcs(C.per[p.nome].p) : p.n + " incass" + (p.n === 1 ? "o" : "i")) + " · ultimo " + dataCorta(p.ult.d) : "venduto · ultimo " + dataLunga(p.ult.d)}</small>
          <div class="trk"><i style="width:${(p.t12/maxT*100).toFixed(1)}%;background:${colDiv(p.nome)}"></i></div></div>
        <div class="vl"><b>${eur(p.t12)}</b><small>${eur0(p.tot)} in tutto</small></div></div>`; }).join("")}
    ${vecchi.length ? `<div class="crow"><span class="pf-av sm mono" style="background:var(--ink-3)">+${vecchi.length}</span>
      <div class="nm"><b>Venduti da più di un anno</b><small>${esc(vecchi.slice(0, 4).map(p => p.nome).join(", "))}${vecchi.length > 4 ? "…" : ""}</small></div>
      <div class="vl"><b>${eur0(vecchi.reduce((t, p) => t + p.tot, 0))}</b><small>in tutto</small></div></div>` : ""}</div></section>`;

  // attesi: stessa stima del calendario (18-agenda.js)
  const attesi = [], limite = oggiData(); limite.setDate(limite.getDate() + 95);
  dividendiAttesi().forEach(x => { for(let k = x.k; giornoIn(k, x.g) <= limite; k += x.passo) attesi.push({ nome:x.nome, quando:giornoIn(k, x.g), n:stimaDiv(x, k), passo:x.passo }); });
  attesi.sort((x, y) => x.quando - y.quando);
  const attH = attesi.length ? `<section class="sez"><div class="sez-t"><b>In arrivo</b><span>stima · prossimi 3 mesi</span></div><div class="carta">
      ${attesi.map(x => `<div class="sc-pross"><div class="sc-cal"><small>${MESI3[x.quando.getMonth()]}</small><b>~${x.quando.getDate()}</b></div>
        <div class="nm"><b>${esc(x.nome)}</b><small>${x.passo === 1 ? "ogni mese" : x.passo === 3 ? "ogni trimestre" : x.passo === 6 ? "ogni semestre" : x.passo === 12 ? "ogni anno" : "ogni " + x.passo + " mesi"}</small></div>
        <b class="vl">~${eur(x.n)}</b></div>`).join("")}
      <div class="cnota">Importo dello stesso mese dell'anno scorso, se c'è; altrimenti dell'ultimo incasso.</div></div></section>` : "";

  const lista = `<section class="sez"><div class="sez-t"><b>Ultimi incassi</b><span>${D.length} in tutto</span></div><div class="carta">
      <div class="tit-dvl">${D.slice(0, schDivTutti ? D.length : 8).map(x => `<div><span class="ms">payments</span><span class="d">${dataLunga(x.d)} · ${esc(x.nome)}</span><b>+${eur(x.n)}</b></div>`).join("")}</div>
      ${D.length > 8 ? `<button class="btn testo rip tit-piu" id="scDivPiu">${schDivTutti ? "Mostra meno" : "Mostra tutti"}</button>` : ""}</div></section>`;

  box.innerHTML = hero + confH + graf + attH + perH + lista;
  if($("scDivPiu")) $("scDivPiu").onclick = () => { schDivTutti = !schDivTutti; disegnaScheda(true); };
  box.querySelectorAll("[data-dm]").forEach(el => {
    const vai = () => { const k = Number(el.dataset.dm); if(k === schDivMese) return; vibra("tap"); schDivMese = k; disegnaScheda(true); };
    el.onclick = vai;
    el.onkeydown = ev => { if(ev.key === "Enter" || ev.key === " "){ ev.preventDefault(); vai(); } };
  });
}
let schDivTutti = false, schDivMese = null;
const DIV_COLORI = ["#1B8A4B", "#4285F4", "#F29900", "#D93085", "#7B5CD6", "#00A3A3", "#E8603C", "#8D6E63"];


/* ══════════ PAC ══════════
   Una rata non dipende da quali ETF contiene, così il PAC si può cambiare.
   Un giorno di «Movimenti» è una rata se:
   · l'hai registrato da «Rata del PAC» (lo ricorda il telefono), oppure
   · quel giorno hai comprato almeno tre ETF diversi, oppure
   · gli stessi ETF (almeno due) nelle stesse quote tornano in un altro giorno.
   Gli acquisti a mano (es. 20 ottobre: World ed EM una volta sola) restano fuori. */
const PAC_GAMBE = [["World", /world|swrd|iwda|swda/i], ["Europa", /europ|imeu|meud/i], ["Emergenti", /emerging|xmme|eimi/i]];
const PAC_ETF = /etf|world|europ|emerging|s&p|bond|iwda|swda|swrd|imeu|meud|xmme|eimi|cspx|sxr8|vhyl|vwce|sega/i;   // titoli non più in portafoglio
const CHIAVE_PACG = "spese:pacgiorni";             // { "2027-01-22": ["World SPDR", "VHYL", …] }
function pacGiorni(){
  let g = {};
  try{ g = JSON.parse(localStorage.getItem(CHIAVE_PACG)) || {}; }catch(e){}
  try{ const u = JSON.parse(localStorage.getItem("spese:pac")); if(u && u.d && u.voci && !g[u.d]) g[u.d] = u.voci.map(v => v.n); }catch(e){}
  return g;
}
function segnaPac(d, titolo){
  const g = pacGiorni(), l = g[d] || (g[d] = []);
  if(l.indexOf(titolo) === -1) l.push(titolo);
  try{ localStorage.setItem(CHIAVE_PACG, JSON.stringify(g)); }catch(e){}
}
function pacEtf(r){
  const p = port && port.posizioni && port.posizioni.lista.find(x => x.nome === r.titolo);
  return p && p.tipo ? /etf|obblig/i.test(p.tipo) : PAC_ETF.test(r.titolo + " " + r.ticker);
}
function ratePac(){
  const M = (sch.movimenti || []).map(x => ({ d:x[0], titolo:x[1], ticker:x[2], q:x[3], p:x[4], valuta:x[5], c:x[6], e:x[7] }));
  const giorni = {}, segnati = pacGiorni(), volte = {};
  M.forEach(x => (giorni[x.d] = giorni[x.d] || []).push(x));
  const G = Object.keys(giorni).sort().map(d => {
    const etf = giorni[d].filter(pacEtf), q = {};
    etf.forEach(r => { q[r.titolo] = (q[r.titolo] || 0) + r.q; });
    const nomi = Object.keys(q).sort(), firma = nomi.map(n => n + "×" + q[n]).join("|");
    volte[firma] = (volte[firma] || 0) + 1;
    return { d:d, etf:etf, n:nomi.length, firma:firma, mie:giorni[d].filter(r => (segnati[d] || []).indexOf(r.titolo) !== -1) };
  });
  return G.map(g => ({ d:g.d, righe: g.mie.length ? g.mie : g.n >= 3 || (g.n === 2 && volte[g.firma] > 1) ? g.etf : [] }))
    .filter(g => g.righe.length)
    .map(g => ({ d:g.d, righe:g.righe, tot:g.righe.reduce((t, r) => t + (r.e || r.q * r.p), 0) }));
}
function apriSchedaPac(){
  apriScheda({
    testa: () => ({ av:`<span class="pf-av etf" style="background:linear-gradient(135deg,#4285F4,#34A853)"><span class="ms f">autorenew</span></span>`,
      nome:"Piano di accumulo", sub:"Rate da «Movimenti» · Fineco" }),
    corpo: renderPac
  });
}
function renderPac(box){
  const rate = ratePac();
  const vai = `<button type="button" class="cta rip" data-sc="rata" style="margin:12px 0 4px"><span class="ms">autorenew</span><span>Registra una rata</span></button>`;
  if(!rate.length){ box.innerHTML = vuotoSch("Nessuna rata del PAC nella scheda «Movimenti».") + vai; return; }
  const lista = port && port.posizioni ? port.posizioni.lista : [];
  const prezzo = r => { const p = lista.find(x => x.nome === r.titolo) || lista.find(x => x.ticker && x.ticker === r.ticker);
    return p && p.quote ? p.valore / p.quote : null; };
  const versato = rate.reduce((t, r) => t + r.tot, 0);
  let oggiV = 0, manca = false;
  rate.forEach(r => r.righe.forEach(x => { const p = prezzo(x); if(p == null) manca = true; oggiV += x.q * (p == null ? x.p : p); }));
  const guad = oggiV - versato;
  const ultima = rate[rate.length-1];
  const rataOggi = ultima.righe.reduce((t, x) => t + x.q * (prezzo(x) || x.p), 0);

  const pross = prossimaRata().d, fra = Math.round((pross - oggiData()) / 864e5);

  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>Versato col PAC</span><span>${rate.length} rat${rate.length === 1 ? "a" : "e"}</span></div>
    <div class="inch-big">${eur0(versato)}</div>
    <div class="pf-chips"><span class="pill ${guad >= 0 ? "good" : "bad"}"><span class="ms">savings</span>${segno(guad)} · ${pcs(versato ? guad/versato : 0)}</span></div>
    ${kvHtml([["Valore oggi", eur0(oggiV)], ["Prossima rata", "~" + pross.getDate() + " " + MESI3[pross.getMonth()] + (fra <= 31 ? " · " + (fra === 0 ? "oggi" : fra + " gg") : "")]])}</div>`;

  const gamba = x => (PAC_GAMBE.find(([, re]) => re.test(x.titolo + " " + x.ticker)) || ["", acqNome(x.titolo)]).filter(v => typeof v === "string" && v)[0];
  const coloreG = { World:"#4285F4", Europa:"#1B6D35", Emergenti:"#EA4335" }, ordine = Object.keys(coloreG);
  rate.slice().reverse().forEach(t => t.righe.forEach(x => { const g = gamba(x); if(coloreG[g]) return;   // gli altri ETF: un colore a testa
    coloreG[g] = ["#F29900", "#7B5CD6", "#00A3A3", "#D93085"][(ordine.length - 3) % 4]; ordine.push(g); }));
  const rataH = `<section class="sez"><div class="sez-t"><b>La rata di adesso</b><span>${eur0(rataOggi)} ai prezzi di oggi</span></div><div class="carta">
      <div class="tit-bar">${ultima.righe.map((x, i) => `<i style="flex:${x.q * (prezzo(x) || x.p)} 1 0;background:${coloreG[gamba(x)] || "var(--ink-3)"};animation-delay:${i*80}ms"></i>`).join("")}</div>
      ${ultima.righe.map(x => { const v = x.q * (prezzo(x) || x.p);
        return `<div class="tit-r"><i class="pf-dot" style="background:${coloreG[gamba(x)] || "var(--ink-3)"}"></i><span class="nm"><b class="sc-voce">${esc(x.titolo)}</b> · ${x.q} quote</span>
          <span class="vl">${eur0(v)}</span><span class="pc">${rataOggi ? Math.round(v / rataOggi * 100) : 0}%</span></div>`; }).join("")}
      <div class="cnota">Composizione dell'ultima rata (${dataLunga(ultima.d)}).</div></div></section>`;

  const max = Math.max(...rate.map(r => r.tot));
  const storia = `<section class="sez"><div class="sez-t"><b>Rate</b><span>dalla più recente</span></div><div class="carta">
      ${rate.slice().reverse().map((r, i) => `<div class="tit-anno">
        <div class="h"><b>${dataCorta(r.d)}</b><small>${r.d.slice(0,4)}</small><span>${eur0(r.tot)}</span></div>
        <div class="tit-trk"><i class="up" style="width:${(r.tot/max*100).toFixed(1)}%;background:var(--pri);animation-delay:${i*60}ms"></i></div>
        <div class="f sc-f">${r.righe.slice().sort((x, y) => ordine.indexOf(gamba(x)) - ordine.indexOf(gamba(y))).map(x => `<span>${esc(gamba(x))} <b>${x.q}</b> × ${x.p.toLocaleString("it-IT", { maximumFractionDigits:2 })}</span>`).join("")}</div></div>`).join("")}
      ${manca ? `<div class="cnota">Per gli ETF non più in portafoglio uso il prezzo d'acquisto.</div>` : ""}</div></section>`;

  box.innerHTML = hero + vai + rataH + storia +
    `<div class="cnota" style="margin-top:12px">Contano le rate registrate da «Rata del PAC», qualunque ETF ci sia dentro, e i giorni di «Movimenti» con almeno tre ETF. Gli altri acquisti a mano restano fuori.</div>`;
}


/* ══════════ collegamenti con il resto dell'app ══════════ */
// Oggi: tocca una spesa registrata → riquadro della spesa (Ripeti è dentro)
$("list").addEventListener("click", ev => {
  if(ev.target.closest("button")) return;
  const r = ev.target.closest("[data-u]"); if(!r) return;
  ev.stopImmediatePropagation();
  const e = ultime[Number(r.dataset.u)]; if(e) apriSchedaSpesa(Object.assign({ a:getAnno() }, e));
}, true);
$("list").addEventListener("keydown", ev => {
  if((ev.key === "Enter" || ev.key === " ") && ev.target.matches("[data-u]")){
    ev.preventDefault(); ev.stopImmediatePropagation();
    const e = ultime[Number(ev.target.dataset.u)]; if(e) apriSchedaSpesa(Object.assign({ a:getAnno() }, e));
  }
}, true);

// Mese: tocca una categoria → riquadro della categoria
$("sumcat").addEventListener("click", e => {
  const c = e.target.closest("[data-cat]"); if(!c || !riep) return;
  e.stopImmediatePropagation();
  apriSchedaCategoria(c.dataset.cat, riep.mese, riep.anno);
}, true);
$("sumcat").addEventListener("keydown", e => {
  if((e.key === "Enter" || e.key === " ") && e.target.matches("[data-cat]") && riep){
    e.preventDefault(); e.stopImmediatePropagation(); apriSchedaCategoria(e.target.dataset.cat, riep.mese, riep.anno);
  }
}, true);
$("sumcat").addEventListener("click", e => { if(e.target.closest("#vaiAbb")) apriSchedaAbbonamenti(); });

// Anno: «Apri ottobre» → riquadro del mese; categorie dell'anno → riquadro della categoria
$("yearbody").addEventListener("click", e => {
  const ap = e.target.closest("[data-apri]");
  if(ap){ e.stopImmediatePropagation(); apriSchedaMese(Number(ap.dataset.apri) + 1, annoSel); return; }
  const c = e.target.closest("[data-catanno]");
  if(c && stat){
    e.stopImmediatePropagation();
    const mese = annoSel === stat.annoCorrente ? stat.meseCorrente : 12;
    apriSchedaCategoria(c.dataset.catanno, mese, annoSel);
  }
}, true);

// Portafoglio: tessere sotto il patrimonio
$("pfTessere").onclick = e => {
  const b = e.target.closest("[data-t]"); if(!b) return;
  if(b.dataset.t === "div") apriSchedaDividendi(); else apriSchedaPac();
};
function aggiornaTessere(){
  if(!sch || !$("pfTessere")) return;
  sicuro(acqDaRata);
  const K = oggiK();
  const d12 = (sch.dividendi || []).filter(x => kMese(+x[0].slice(0,4), +x[0].slice(5,7)) > K - 12).reduce((t, x) => t + x[2], 0);
  const r = ratePac(), u = r[r.length-1];
  $("tsDiv").textContent = d12 ? eur0(d12) + "/anno" : "Netti, per titolo";
  $("tsPac").textContent = u ? "rata " + dataCorta(u.d) : "Rate e valore";
}
caricaSchede().then(aggiornaTessere, () => {});
setTimeout(aggiornaTessere, 0);
