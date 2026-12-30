/* ══════════ RENDIMENTO, POSIZIONI E COMPOSIZIONE DEL PORTAFOGLIO ══════════
   Pezzi della pagina «Tutto il portafoglio» (e il grafico del patrimonio in
   Wealth). I mesi arrivano dalla scheda «Storico» (Titoli.gs → tit.storia);
   se lo script non la manda ancora, si ricavano dal valore giornaliero (XIRR)
   e dalla riga «Risparmio Investito». */

const CHIAVE_VISTA = "spese:vistaport";
let vistaPort = Object.assign({ andam:"valore", metrica:"totale", modo:"mappa", compo:"obiettivi" },
  (() => { try{ return JSON.parse(localStorage.getItem(CHIAVE_VISTA)) || {}; }catch(e){ return {}; } })());
const salvaVista = () => { try{ localStorage.setItem(CHIAVE_VISTA, JSON.stringify(vistaPort)); }catch(e){} };
let chiusiAperti = false, chNw = null;

/* intero e centesimi di un importo, senza il caso «,100» */
function spezza(n){
  const c = Math.round(Math.abs(n) * 100);
  return { i:(n < 0 ? "−" : "") + Math.floor(c / 100).toLocaleString("it-IT"), c:String(c % 100).padStart(2, "0") };
}

/* ── mese per mese ──
   v = investito a fine mese, f = versato nel mese (negativo se hai venduto),
   r = rendimento del mese, cum = versato in tutto. */
function storiaMesi(){
  const S = tit && tit.storia;
  if(S && S.length > 1) return S.map(x => ({ k:kDaM(x.m), m:x.m, v:x.v, f:x.f || 0, r:x.r, nw:x.nw, cum:x.cum, foglio:true }));
  const V = tit && tit.versati, st = (port && port.storico) || [];
  if(!V || st.length < 2) return [];
  const fine = {}; st.forEach(x => { fine[x[0].slice(0,7)] = x[1]; });
  const M = Object.keys(fine).sort();
  return M.map((m, i) => {
    const f = Number(V[m]) || 0, pr = i ? fine[M[i-1]] : null;
    return { k:kDaM(m), m:m, v:fine[m], f:f, r: pr && V[m] != null ? (fine[m] - pr - f) / pr : null, nw:null, cum:null };
  });
}

/* tratto scelto: il primo elemento è il mese di partenza (fine mese) */
function tratto(){
  const S = storiaMesi(); if(S.length < 2) return null;
  const K = S[S.length-1].k, n = { "1M":1, "3M":3, "6M":6, "1A":12 }[periodo];
  const da = periodo === "YTD" ? Math.floor(K / 12) * 12 - 1 : n ? K - n : -Infinity;
  const T = S.filter(x => x.k >= da);
  return T.length >= 2 ? T : S.slice(-2);
}
function sommario(T){
  let idx = 1, vers = 0;
  T.slice(1).forEach(x => { idx *= 1 + (x.r || 0); vers += x.f; });
  const v0 = T[0].v, v1 = T[T.length-1].v;
  return { r:idx - 1, vers:vers, v0:v0, v1:v1, mercato:v1 - v0 - vers };
}
/* confronto: l'ETF MSCI World che hai in portafoglio, prezzo di fine mese */
function serieMondo(T){
  const w = tit && (tit.titoli || []).filter(t => /IWDA|SWDA/i.test(t.ticker || ""))[0];
  if(!w) return null;
  const p = {}; (w.mesi || []).forEach(x => { if(x.pe > 0) p[x.m] = x.pe; });
  if(!T.every(x => p[x.m])) return null;
  return T.map(x => p[x.m] / p[T[0].m] - 1);
}

/* ── carta «Andamento» ── */
function cartaAndamento(){
  const mesi = storiaMesi().length >= 2;
  if(!mesi && vistaPort.andam !== "valore") vistaPort.andam = "valore";
  return `<section class="sez"><div class="carta">
    <div class="carta-t" style="align-items:center;margin-bottom:14px"><b>Andamento</b></div>
    ${mesi ? `<div class="seg" id="andSeg" style="margin-bottom:16px">${[["valore","Valore"],["rend","Rendimento"],["mesi","Mesi"]].map(x =>
      `<button class="${x[0]===vistaPort.andam?"on":""}" data-a="${x[0]}">${x[1]}</button>`).join("")}</div>` : ``}
    <div id="andBox"></div></div></section>`;
}
const segPeriodi = () => `<div class="seg" id="periodi" style="margin-top:12px">${PERIODI.map(x =>
  `<button class="${x[0]===periodo?"on":""}" data-p="${x[0]}">${x[0]}</button>`).join("")}</div>`;
const tileStat = (k, v, d, cl) => `<div><div class="k">${k}</div><div class="v ${cl||""}">${v}</div>${d ? `<div class="d">${d}</div>` : ``}</div>`;

function disegnaAndamento(){
  const box = $("andBox"); if(!box) return;
  if(chStor){ chStor.destroy(); chStor = null; }
  if(vistaPort.andam === "mesi"){ box.innerHTML = grigliaRendimenti(); return; }
  box.innerHTML = `<div class="pf-delta" id="storDelta"></div><div class="pf-da" id="storDa"></div>
    <div class="and-fascia" id="andTip" aria-hidden="true"></div>
    <div class="cbox" style="height:200px"><canvas id="cvStor" role="img" aria-label="${vistaPort.andam === "rend" ? "Rendimento" : "Valore investito"} nel tempo"></canvas></div>
    <div id="evBox"></div>
    <div id="storLeg"></div><div class="ev-leg" id="storEv"></div>${segPeriodi()}<div class="pf-stats" id="storStats"></div>`;
  $("periodi").onclick = e => {
    const b = e.target.closest("[data-p]"); if(!b) return;
    periodo = b.dataset.p; disegnaAndamento();
  };
  if(vistaPort.andam === "rend") graficoRendimento();
  else if(periodo === "Tutto" && tit && tit.storia && tit.storia.length > 2) graficoVersato();
  else graficoStorico();
  if(typeof legendaEventi === "function") sicuro(legendaEventi);
}
function agganciaAndamento(){
  if($("andSeg")) $("andSeg").onclick = e => {
    const b = e.target.closest("[data-a]"); if(!b || b.dataset.a === vistaPort.andam) return;
    vistaPort.andam = b.dataset.a; salvaVista();
    [...$("andSeg").children].forEach(c => c.classList.toggle("on", c === b));
    disegnaAndamento();
  };
  disegnaAndamento();
}

const legenda = v => `<div class="rn-leg">${v.map(x => `<span><i style="background:${x[1]}"${x[2] ? ` class="tr"` : ``}></i>${x[0]}</span>`).join("")}</div>`;
const asseX = { grid:{display:false}, border:{display:false}, ticks:{maxTicksLimit:5, padding:6, maxRotation:0, autoSkip:true} };

/* puntini di acquisti e dividendi (26-eventi.js) */
const conEventi = date => { let p = []; sicuro(() => { if(typeof puntiEventi === "function") p = [puntiEventi(date)]; }); return p.concat(guidaDito); };

/* dito sul grafico: i dati stanno in una pillola nella fascia sopra, che segue il
   dito senza coprire la linea; sul grafico resta solo una riga verticale sottile */
const tipSopra = { enabled:false, external:({ chart, tooltip:t }) => {
  const f = $("andTip"); if(!f) return;
  if(!t.opacity || !t.body){ f.innerHTML = ""; return; }
  const righe = t.body.map((b, i) => `<span>${t.body.length > 1 ? `<i style="background:${t.labelColors[i].borderColor}"></i>` : ``}${esc(b.lines.join(" "))}</span>`).join("");
  f.innerHTML = `<div class="and-tip"><small>${esc((t.title || []).concat(t.afterBody || []).join(" · "))}</small><b>${righe}</b></div>`;
  const p = f.firstElementChild, w = p.offsetWidth, W = f.clientWidth;
  p.style.left = Math.max(0, Math.min(W - w, chart.canvas.offsetLeft + t.caretX - w / 2)) + "px";
} };
const guidaDito = { id:"guida", beforeDatasetsDraw(chart){
  const a = chart.tooltip && chart.tooltip.opacity ? chart.tooltip.getActiveElements()[0] : null; if(!a) return;
  const c = chart.ctx, r = chart.chartArea; c.save(); c.beginPath(); c.moveTo(a.element.x, r.top - 8); c.lineTo(a.element.x, r.bottom);
  c.lineWidth = 1; c.strokeStyle = P.testo3; c.setLineDash([3,3]); c.stroke(); c.restore(); } };

/* rendimento cumulato, al netto dei versamenti, contro il MSCI World */
function graficoRendimento(){
  const T = tratto(); if(!T) return;
  const X = sommario(T), W = serieMondo(T);
  let a = 1; const Y = T.map((x, i) => { if(i) a *= 1 + (x.r || 0); return a - 1; });
  const cl = X.r >= 0 ? "up-t" : "down-t", w1 = W ? W[W.length-1] : null;
  $("storDelta").innerHTML = `<span class="${cl}">${pcs(X.r)}</span>`;
  $("storDa").textContent = "da fine " + mLungo(T[0].m) + " · senza i versamenti" + (T[0].foglio ? ", con dividendi" : "");
  $("storStats").innerHTML = tileStat("Versato", segno(X.vers), "nel periodo") +
    tileStat("Dal mercato", segno(X.mercato), "nel periodo", X.mercato >= 0 ? "up-t" : "down-t") +
    (W ? tileStat("Sul World", (X.r - w1 >= 0 ? "+" : "−") + Math.abs((X.r - w1) * 100).toFixed(1).replace(".", ","), "punti", X.r >= w1 ? "up-t" : "down-t")
       : tileStat("Valore", eur0(X.v1), "oggi"));
  $("storLeg").innerHTML = W ? legenda([["Tu " + pcs(X.r), "var(--pri)"], ["MSCI World " + pcs(w1), "var(--ink-3)", true]]) : ``;
  if(!chartDefaults()) return;
  const n = T.length, tinta = P.primario, ds = [{ label:"Tu", data:Y, borderColor:tinta, borderWidth:2.5, tension:.3, fill:true,
    backgroundColor:c => sfuma(c.chart.ctx, c.chart.chartArea, tinta),
    pointRadius:c => c.dataIndex === n-1 ? 4 : 0, pointBackgroundColor:tinta, pointBorderColor:P.superficie, pointBorderWidth:2, pointHoverRadius:5 }];
  if(W) ds.push({ label:"MSCI World", data:W, borderColor:P.testo3, borderWidth:1.75, borderDash:[5,4], tension:.3, fill:false, pointRadius:0, pointHoverRadius:4 });
  chStor = new Chart($("cvStor"), { type:"line", plugins:conEventi(T.map(x => x.m)), data:{ labels:T.map(x => mCorto(x.m)), datasets:ds },
    options:{ maintainAspectRatio:false, interaction:{mode:"index", intersect:false}, layout:{padding:{top:8, right:6}},
      plugins:{ legend:{display:false}, tooltip:{ ...tip(), ...tipSopra, callbacks:{
        title:t => mLungo(T[t[0].dataIndex].m),
        label:c => c.dataset.label + "  " + pcs(c.raw),
        afterBody:t => { const x = T[t[0].dataIndex]; return t[0].dataIndex && x.r != null ? ["nel mese " + pcs(x.r)] : []; } } } },
      scales:{ x:asseX, y:{ grid:grid(), border:{display:false}, grace:"8%", position:"right",
        ticks:{ padding:6, maxTicksLimit:5, callback:v => (v*100).toLocaleString("it-IT", {maximumFractionDigits:1}) + "%" } } } } });
}

/* tutto lo storico: valore contro quanto hai versato */
function graficoVersato(){
  const T = storiaMesi(), u = T[T.length-1], tinta = P.primario, n = T.length, g = u.v - u.cum;
  $("storDelta").innerHTML = eur0(u.v);
  $("storDa").textContent = "da " + mLungo(T[0].m);
  $("storLeg").innerHTML = legenda([["Valore", "var(--pri)"], ["Versato", "var(--ink-3)", true]]);
  $("storStats").innerHTML = tileStat("Versato", eur0(u.cum), "in tutto") +
    tileStat("Differenza", segno(g), "", g >= 0 ? "up-t" : "down-t") + tileStat("Rendimento", pcs(sommario(T).r), "da " + mCorto(T[0].m));
  if(!chartDefaults()) return;
  chStor = new Chart($("cvStor"), { type:"line", plugins:conEventi(T.map(x => x.m)), data:{ labels:T.map(x => mCorto(x.m)), datasets:[
      { label:"Valore", data:T.map(x => x.v), borderColor:tinta, borderWidth:2.5, tension:.3, fill:1, backgroundColor:tinta + "26",
        pointRadius:c => c.dataIndex === n-1 ? 4 : 0, pointBackgroundColor:tinta, pointBorderColor:P.superficie, pointBorderWidth:2, pointHoverRadius:5 },
      { label:"Versato", data:T.map(x => x.cum), borderColor:P.testo3, borderWidth:1.75, borderDash:[5,4], tension:0, pointRadius:0, pointHoverRadius:4, fill:false }]},
    options:{ maintainAspectRatio:false, interaction:{mode:"index", intersect:false}, layout:{padding:{top:8, right:6}},
      plugins:{ legend:{display:false}, tooltip:{ ...tip(), ...tipSopra, callbacks:{
        title:t => mLungo(T[t[0].dataIndex].m), label:c => c.dataset.label + "  " + eur0(c.raw),
        afterBody:t => { const x = T[t[0].dataIndex]; return ["differenza " + segno(x.v - x.cum)]; } } } },
      scales:{ x:asseX, y:{ grid:grid(), border:{display:false}, grace:"8%", position:"right",
        ticks:{ padding:6, maxTicksLimit:4, callback:asseEur } } } } });
}

/* griglia anno × mese col totale dell'anno */
function grigliaRendimenti(){
  const S = storiaMesi().slice(1).filter(x => x.r != null);
  if(!S.length) return ``;
  const anni = {}; S.forEach(x => { const a = x.m.slice(0,4); (anni[a] = anni[a] || {})[+x.m.slice(5,7)] = x; });
  const max = Math.max(.02, ...S.map(x => Math.abs(x.r)));
  const cella = (x, n) => x ? `<div class="${x.r >= 0 ? "up" : "down"}" style="--a:${(.14 + Math.abs(x.r) / max * .62).toFixed(2)}"><small>${MESI1[n-1]}</small>
      <span>${(x.r >= 0 ? "+" : "−") + Math.abs(x.r*100).toFixed(1).replace(".", ",")}</span></div>` : `<div class="vuota"><small>${MESI1[n-1]}</small><span>·</span></div>`;
  const best = S.reduce((a, b) => b.r > a.r ? b : a), worst = S.reduce((a, b) => b.r < a.r ? b : a), su = S.filter(x => x.r > 0).length;
  return `<div class="tit-gr rn-gr">${Object.keys(anni).sort().reverse().map(a => {
      const t = Object.values(anni[a]).reduce((p, x) => p * (1 + x.r), 1) - 1;
      return `<div class="rn-anno"><div class="rn-h"><b>${a}</b><span class="${t >= 0 ? "up-t" : "down-t"}">${pcs(t)}</span></div>
        <div class="tit-grm">${Array.from({length:12}, (_, i) => cella(anni[a][i+1], i+1)).join("")}</div></div>`; }).join("")}</div>
    <div class="pf-stats">${tileStat("Migliore", pcs(best.r), mCorto(best.m), "up-t")}${tileStat("Peggiore", pcs(worst.r), mCorto(worst.m), "down-t")}${
      tileStat("In salita", su + "/" + S.length, "mesi")}</div>`;
}

/* ══════════ posizioni: una lista sola, tre misure ══════════ */
const datiTit = nome => tit && (tit.titoli || []).find(x => x.nome === nome);
function misure(pos){
  const tot = pos.lista.reduce((s, p) => s + p.valore, 0) || 1;
  return pos.lista.filter(p => p.valore > 0).map(p => {      // righe pronte ma ancora a zero quote: fuori
    const t = datiTit(p.nome), base = p.varEur != null ? p.valore - p.varEur : 0;
    const g = t && t.guadagno != null ? t.guadagno : p.costo ? p.valore - p.costo : null;
    return { p:p, oggi: base > 0 ? p.varEur / base : null, oggiE: base > 0 ? p.varEur : null,
      totale: g != null && p.costo ? g / p.costo : p.rend, totaleE:g, peso:p.valore / tot, pesoE:p.valore };
  });
}
const gruppoPos = p => /obblig|bond/i.test(p.tipo) ? "Obbligazioni" : /etf/i.test(p.tipo) ? "ETF" : "Azioni";
function posFiltrate(pos){
  const m = vistaPort.metrica;
  return misure(pos).filter(x => filtroPos === "Tutti" || filtroPos === gruppoPos(x.p))
    .sort((a, b) => (b[m] == null ? -9 : b[m]) - (a[m] == null ? -9 : a[m]));
}
function cartaPosizioni(pos){
  return `<section class="sez"><div class="sez-t" style="align-items:center"><b>Posizioni</b>
      <div class="seg rn-modo" id="posModo">${[["mappa","grid_view","Mappa"],["lista","view_list","Elenco"]].map(x =>
        `<button class="${x[0]===vistaPort.modo?"on":""}" data-v="${x[0]}" aria-label="${x[2]}"><span class="ms">${x[1]}</span></button>`).join("")}</div></div>
    <div class="seg" id="posMis" style="margin-bottom:10px">${[["oggi","Oggi"],["totale","Totale"],["peso","Peso"]].map(x =>
      `<button class="${x[0]===vistaPort.metrica?"on":""}" data-m="${x[0]}">${x[1]}</button>`).join("")}</div>
    <div class="rn-fil" id="posFiltro">${["Tutti","ETF","Azioni"].concat(pos.lista.some(p => p.valore > 0 && gruppoPos(p) === "Obbligazioni") ? ["Obbligazioni"] : []).map(f =>
      `<button class="chip rip${f===filtroPos?" on":""}" data-f="${f}">${f}</button>`).join("")}<span id="posSint"></span></div>
    <div id="posBox"></div></section>`;
}
function disegnaPosizioni(){
  const box = $("posBox"), pos = port && port.posizioni; if(!box || !pos) return;
  const m = vistaPort.metrica, L = posFiltrate(pos), S = L.reduce((s, x) => s + (x[m + "E"] || 0), 0);
  $("posSint").innerHTML = !L.length ? `` : m === "peso" ? `<b>${eur0(S)}</b>` : `${m === "totale" && L.some(x => datiTit(x.p.nome)) ? `<small>con dividendi</small> ` : ``}<b class="${S >= 0 ? "up-t" : "down-t"}">${segno(S)}</b>`;
  if(!L.length){ box.innerHTML = `<div class="vuoto">Nessuna posizione.</div>`; return; }
  let testa = ``;
  if(m === "oggi"){
    const su = L.filter(x => x.oggi > .00005).length, giu = L.filter(x => x.oggi < -.00005).length, pari = L.length - su - giu;
    testa = su + giu ? `<div class="rn-brd"><span class="up-t">${su} su</span><div class="pf-brd">${[[su,"var(--good)"],[pari,"var(--sheet-3)"],[giu,"var(--bad)"]]
      .filter(x => x[0]).map(x => `<i style="flex:${x[0]} 1 0;background:${x[1]}"></i>`).join("")}</div><span class="down-t">${giu} giù</span></div>`
      : `<div class="pf-mvnote" style="margin:0 0 10px"><span class="ms">bedtime</span>Mercati chiusi o prezzi non ancora aggiornati.</div>`;
  }
  if(vistaPort.modo === "mappa"){ mappaPosizioni(box, L, m); $("posTesta").innerHTML = testa; }
  else box.innerHTML = testa + listaPosizioni(L, m);
}
function listaPosizioni(L, m){
  const maxP = Math.max(...L.map(x => x.peso));
  return `<div class="lista">` + L.map(x => {
    const p = x.p, v = x[m], cl = v == null || Math.abs(v) < .00005 ? "neu" : v > 0 ? "up" : "down";
    const pill = v == null ? `` : m === "peso" ? `<span class="pf-pill neu">${pc1(v)}</span>` : `<span class="pf-pill ${cl}">${m === "oggi" ? pcs2(v) : pcs(v)}</span>`;
    const euro = m === "peso" || x[m + "E"] == null ? `` : `<span class="rn-eu">${segno(x[m + "E"])}</span>`;
    const sotto = [p.quote != null ? p.quote.toLocaleString("it-IT") + " quote" : "", fmtPrezzo(prezzoOggi(p))].filter(Boolean).join(" · ");
    return `<div class="riga pf-pos" data-tit="${esc(p.nome)}" role="button" tabindex="0" aria-label="Dettagli di ${esc(p.nome)}">${avatar(p)}
      <span class="tx"><div class="t1">${esc(p.nome.replace(/ UCITS ETF$/i, ""))}</div><div class="t2">${sotto}</div>${
        m === "peso" ? `<div class="rn-peso"><i style="width:${(x.peso / maxP * 100).toFixed(1)}%"></i></div>` : ``}</span>
      <span class="dx"><span class="v">${eur0(p.valore)}</span><span class="rn-pl">${euro}${pill}</span></span></div>`;
  }).join("") + `</div>`;
}

/* mappa: area = valore, colore = misura scelta (disegno in 21-mappe.js) */
const NOME_BREVE = [[/^government bond$/i, "SEGA"], [/s&p/i, "S&P 500"], [/msci world/i, "MSCI World"], [/msci europe/i, "Europe"], [/emerging/i, "Emergenti"], [/blue owl/i, "Blue Owl"], [/johnson/i, "J&J"]];
function mappaPosizioni(box, L, m){
  const voci = L.filter(x => x.p.valore > 0);
  // la scala dei colori si ferma a un massimo, così un titolo estremo non spegne gli altri
  const tetto = m === "oggi" ? .02 : m === "totale" ? .3 : Math.max(...voci.map(x => x.peso));
  if(!$("posMappa")) box.innerHTML = `<div id="posTesta"></div><div id="posMappa"></div><div id="posScala"></div>`;
  disegnaMappa($("posMappa"), voci.map(x => {
    const v = x[m], e = x[m + "E"];
    return { k:x.p.nome, a:x.p.valore, nome:(NOME_BREVE.find(n => n[0].test(x.p.nome)) || [0, x.p.nome])[1], breve:simboloTicker(x.p.ticker),
      colore: m === "peso" ? "var(--pri)" : v == null || Math.abs(v) < .00005 ? "var(--sheet-3)" : v >= 0 ? "var(--good)" : "var(--bad)", f: v == null ? 0 : Math.min(1, Math.abs(v) / tetto),
      val: v == null ? "" : m === "peso" ? pc1(v) : m === "oggi" ? pcs2(v) : pcs(v), sub: e == null ? "" : m === "peso" ? eur0(e) : segno(e),
      av: avatar(x.p).replace('class="pf-av', 'class="pf-av sm'), attr:["data-tit", x.p.nome] };
  }), 380);
  const t = pcb(tetto) + "%";
  $("posScala").innerHTML = m === "peso" ? `` : `<div class="rn-scala"><span>−${t}</span><i></i><span>+${t}</span></div>`;
}
function agganciaPosizioni(){
  const scegli = (id, attr, fa) => { if($(id)) $(id).onclick = e => {
    const b = e.target.closest("[data-" + attr + "]"); if(!b) return;
    fa(b.dataset[attr]); salvaVista();
    $(id).querySelectorAll("[data-" + attr + "]").forEach(c => c.classList.toggle("on", c === b));
    disegnaPosizioni();
  }; };
  scegli("posModo", "v", v => vistaPort.modo = v);
  scegli("posMis", "m", v => vistaPort.metrica = v);
  scegli("posFiltro", "f", v => filtroPos = v);
  disegnaPosizioni();
}

/* ══════════ composizione: obiettivi e aree del mondo ══════════ */
function cartaComposizione(a){
  const geo = tit && tit.geo && tit.geo.length;
  if(!geo) vistaPort.compo = "obiettivi";
  return `<section class="sez"><div class="sez-t"><b>Composizione</b><span>attuale · obiettivo</span></div><div class="carta">
    ${geo ? `<div class="seg" id="cmpSeg" style="margin-bottom:16px">${[["obiettivi","Obiettivi"],["aree","Aree del mondo"]].map(x =>
      `<button class="${x[0]===vistaPort.compo?"on":""}" data-c="${x[0]}">${x[1]}</button>`).join("")}</div>` : ``}
    <div id="cmpBox"></div></div></section>`;
}
function bloccoAree(){
  const G = tit.geo.slice().sort((x, y) => y.quota - x.quota);
  const colori = G.map((x, i) => P.slot[ORDINE_COLORI[i % ORDINE_COLORI.length]]);
  const scala = Math.max(...G.map(x => Math.max(x.quota, x.target || 0))) * 1.08 || 1;
  return `<div id="areeMappa"></div>` +
    G.map((x, i) => {
      const d = x.target == null ? null : Math.round((x.quota - x.target) * 1000) / 10;
      const chip = d == null ? `` : Math.abs(d) <= 2 ? `<span class="pf-chip ok">in linea</span>`
        : `<span class="pf-chip ${d < 0 ? "warn" : "over"}">${d < 0 ? "−" : "+"}${Math.abs(d).toLocaleString("it-IT")} punti</span>`;
      return rigaAllo(colori[i], x.nome, x.quota / scala * 100, x.target != null ? x.target / scala * 100 : null,
        `<b>${pc1(x.quota)}</b> · ${eur0(x.valore)}${x.target != null ? ` · obiettivo ${pcb(x.target)}%` : ``}`, chip, i * 50);
    }).join("");
}
function disegnaComposizione(){
  const box = $("cmpBox"); if(!box) return;
  if(vistaPort.compo === "aree"){
    box.innerHTML = bloccoAree();
    disegnaMappa($("areeMappa"), tit.geo.slice().sort((x, y) => y.quota - x.quota).map((x, i) => ({ k:x.nome, a:x.quota, nome:x.nome, colore:P.slot[ORDINE_COLORI[i % ORDINE_COLORI.length]], f:1, val:pc1(x.quota), sub:eur0(x.valore) })), 210);
  }
  else { box.innerHTML = bloccoAllocazione(port.allocazione); graficoAllocazione(); }
}
function agganciaComposizione(){
  if($("cmpSeg")) $("cmpSeg").onclick = e => {
    const b = e.target.closest("[data-c]"); if(!b) return;
    vistaPort.compo = b.dataset.c; salvaVista();
    [...$("cmpSeg").children].forEach(c => c.classList.toggle("on", c === b));
    disegnaComposizione();
  };
  disegnaComposizione();
}

/* ══════════ guadagno da quando investi ══════════ */
function cartaGuadagno(){
  const C = tit && tit.chiusi; if(!C || !C.length) return ``;
  const T = tit.titoli || [], somma = (l, k) => l.reduce((s, x) => s + (x[k] || 0), 0);
  const parti = [["Titoli che hai ora", somma(T, "latente"), "var(--pri)"],
    ["Vendite chiuse", somma(T, "realizzata") + somma(C, "realizzata"), "var(--warn)"],
    ["Dividendi netti", somma(T, "dividendi") + somma(C, "dividendi"), "var(--good)"]];
  const tot = parti.reduce((s, x) => s + x[1], 0), pos = parti.filter(x => x[1] > 0);
  const cl = v => v >= 0 ? "up-t" : "down-t";
  return `<section class="sez"><div class="sez-t"><b>Guadagno in tutto</b><span>da quando investi</span></div><div class="carta">
    <div class="pf-delta ${cl(tot)}">${segno(tot)}</div>
    <div class="tit-bar" style="margin-top:14px">${pos.map((x, i) => `<i style="flex:${x[1]} 1 0;background:${x[2]};animation-delay:${i*80}ms"></i>`).join("")}</div>
    ${parti.map(x => `<div class="tit-r"><i class="pf-dot" style="background:${x[2]}"></i><span class="nm">${x[0]}</span>
      <span class="vl ${cl(x[1])}">${segno(x[1])}</span></div>`).join("")}
    <button type="button" class="vr-ob rip" id="chiusiBtn" aria-expanded="${chiusiAperti}" style="margin-top:12px"><span>Titoli venduti</span><b>${C.length}</b><span class="ms">${chiusiAperti ? "expand_less" : "expand_more"}</span></button>
    <div id="chiusiBox"${chiusiAperti ? `` : ` hidden`}>${C.map(x => `<div class="tit-r"><span class="nm">${esc(x.nome)}</span>
      <span class="vl ${cl(x.guadagno)}">${segno(x.guadagno)}</span></div>`).join("")}</div></div></section>`;
}
function agganciaGuadagno(){
  if($("chiusiBtn")) $("chiusiBtn").onclick = () => {
    chiusiAperti = !chiusiAperti; $("chiusiBox").hidden = !chiusiAperti;
    $("chiusiBtn").setAttribute("aria-expanded", chiusiAperti);
    $("chiusiBtn").lastElementChild.textContent = chiusiAperti ? "expand_less" : "expand_more";
  };
}

/* ══════════ Wealth: patrimonio nel tempo ══════════ */
function cartaPatrimonio(){
  const S = storiaMesi().filter(x => x.nw > 0); if(S.length < 3) return ``;
  const u = S[S.length-1], p = S.length > 12 ? S[S.length-13] : S[0], d = u.nw - p.nw;
  return `<section class="sez"><div class="carta"><div class="carta-t"><b>Patrimonio nel tempo</b><span>da ${mCorto(S[0].m)}</span></div>
    <div class="pf-delta">${segno(d)}<small class="${d >= 0 ? "up-t" : "down-t"}">${pcs(d / p.nw)} in ${u.k - p.k} mesi</small></div>
    <div class="cbox" style="height:190px;margin-top:12px"><canvas id="cvNw" role="img" aria-label="Patrimonio mese per mese"></canvas></div>
    ${legenda([["Investito", "var(--pri)"], ["Liquidità", "color-mix(in srgb,var(--pri) 38%,var(--sheet))"]])}</div></section>`;
}
function graficoPatrimonio(){
  if(!$("cvNw") || !chartDefaults()) return;
  const S = storiaMesi().filter(x => x.nw > 0), liq = P.primario + "61";   // stesso blu, più chiaro
  if(chNw) chNw.destroy();
  chNw = new Chart($("cvNw"), { type:"bar", data:{ labels:S.map(x => mCorto(x.m)), datasets:[
      { label:"Investito", data:S.map(x => x.v), backgroundColor:P.primario, stack:"a", borderRadius:2, categoryPercentage:.9, barPercentage:.85 },
      { label:"Liquidità", data:S.map(x => Math.max(0, x.nw - x.v)), backgroundColor:liq, stack:"a", borderRadius:2, categoryPercentage:.9, barPercentage:.85 }]},
    options:{ maintainAspectRatio:false, interaction:{mode:"index", intersect:false}, layout:{padding:{top:6, right:6}},
      plugins:{ legend:{display:false}, tooltip:{ ...tip(), callbacks:{ title:t => mLungo(S[t[0].dataIndex].m),
        label:c => c.dataset.label + "  " + eur0(c.raw), afterBody:t => ["patrimonio " + eur0(S[t[0].dataIndex].nw)] } } },
      scales:{ x:Object.assign({ stacked:true }, asseX), y:{ stacked:true, grid:grid(), border:{display:false}, position:"right",
        ticks:{ padding:6, maxTicksLimit:4, callback:asseEur } } } } });
}
