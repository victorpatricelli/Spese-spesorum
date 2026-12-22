/* ══════════ STATISTICHE DELL'INVESTITO ══════════
   Si apre toccando «Investito» nella carta in cima al Portafoglio.
   · mesi: scheda «Storico» (storiaMesi in 17-rendimento.js), gli stessi
     rendimenti che si vedono nel resto dell'app;
   · giorni: valore giornaliero della scheda «XIRR» meno acquisti e vendite
     (tit.flussi da Titoli.gs). Senza flussi si resta ai valori di fine mese;
   · confronto: prezzo di fine mese dell'ETF MSCI World in portafoglio. */
const TASSO_LIQ = 0.025;          // rendimento della liquidità, per lo Sharpe
let statPer = "tutto";

const haFlussi = () => !!(tit && tit.flussi && tit.flussi.length);
/* dividendi netti del mese: dalla scheda Dividendi, o quello che nel rendimento non è prezzo */
const divDelMese = (x, pr) => haFlussi() ? tit.flussi.reduce((s, f) => s + (f[0].slice(0,7) === x.m ? f[2] : 0), 0)
  : x.r == null ? 0 : x.r * pr.v - (x.v - pr.v - x.f);
const giornoDi = ms => new Date(ms).toISOString().slice(0, 10);
const fineMese = m => giornoDi(+mFine(m));

/* flussi datati fra due mesi: operazioni vere + quello che manca per tornare al totale del mese (a metà mese) */
function flussiDatati(T){
  const F = haFlussi() ? tit.flussi : null, oggi = giornoDi(oggiMs()), out = [];
  T.slice(1).forEach((x, i) => {
    let resto = x.f, dv = divDelMese(x, T[i]);
    if(F) F.forEach(f => { if(f[0].slice(0,7) !== x.m) return;
      if(f[1] || f[2]) out.push([f[0], f[1] - f[2]]);
      resto -= f[1]; dv -= f[2]; });
    const meta = x.m + "-15";
    if(Math.abs(resto - dv) > 0.5) out.push([meta < oggi ? meta : oggi, resto - dv]);
  });
  return out;
}
/* XIRR del tratto; sotto gli 11 mesi non lo porta ad anno */
function xirrTratto(T){
  const a = T[0], z = T[T.length-1], t0 = +mFine(a.m), t1 = Math.min(+mFine(z.m), oggiMs());
  const F = [[t0, -a.v]].concat(flussiDatati(T).map(f => [giornoMs(f[0]), -f[1]]), [[t1, z.v]]);
  const g = (t1 - t0) / 864e5, r = g > 0 ? tassoFlussi(F, t0) : null;
  return r == null ? null : { r: g < 330 ? Math.pow(1 + r, g / 365) - 1 : r, annuo: g >= 330, anni: g / 365 };
}

/* valori giornalieri fino a oggi */
function valoriGiorno(){
  const S = ((port && port.storico) || []).slice(), T = port && port.posizioni && port.posizioni.totali;
  const m = String(port && port.aggiornato || "").match(/^(\d\d)\/(\d\d)\/(\d{4})/);
  if(m && T && T.valore > 0 && S.length){ const d = m[3] + "-" + m[2] + "-" + m[1]; if(d > S[S.length-1][0]) S.push([d, T.valore]); }
  return S;
}
/* Indice 100 = inizio. Un punto al giorno dove i conti tornano, altrimenti uno a fine mese.
   Ogni mese di giorni finisce esattamente sul rendimento dello Storico. */
function indiceGiorni(M){
  const D = valoriGiorno(), F = haFlussi() ? tit.flussi : null;
  const out = [{ d:fineMese(M[0].m), i:1 }];
  let g = null;
  if(F && D.length > 25){
    const pos = {}; D.forEach((x, i) => { pos[x[0]] = i; });
    const fl = D.map(() => 0), dv = D.map(() => 0), del = F.filter(f => pos[f[0]] > 0);
    del.forEach(f => { fl[pos[f[0]]] += f[1]; dv[pos[f[0]]] += f[2]; });
    const scarto = k => (D[k][1] - D[k-1][1] - fl[k]) / D[k-1][1];
    // un'operazione può comparire nel foglio qualche giorno dopo: la sposta solo se i conti tornano molto meglio
    del.filter(f => f[1]).forEach(f => {
      const i = pos[f[0]]; let qui = i, best = null;
      for(let l = 0; l <= 4 && i + l < D.length; l++){
        fl[qui] -= f[1]; qui = i + l; fl[qui] += f[1];
        let c = 0; for(let k = Math.max(1, i - 1); k <= Math.min(D.length - 1, i + 5); k++) c += Math.pow(scarto(k), 2);
        if(!best || c < best.c * .6) best = { c:c, l:l };
      }
      fl[qui] -= f[1]; fl[i + best.l] += f[1];
    });
    g = D.map((x, k) => k ? (x[1] - D[k-1][1] - fl[k] + dv[k]) / (D[k-1][1] + Math.max(0, fl[k])) : 0);
  }
  let base = 1;
  M.slice(1).forEach((x, n) => {
    const fine = base * (1 + (x.r || 0)), K = [];
    if(g) D.forEach((y, k) => { if(k && y[0].slice(0,7) === x.m) K.push(k); });
    const somma = F ? F.reduce((s, f) => s + (f[0].slice(0,7) === x.m ? f[1] : 0), 0) : 0;
    const completo = K.length && D[K[0]-1][0] === fineMese(M[n].m) && Math.abs(somma - x.f) < Math.max(100, x.v * .003);
    let c = 1; const C = completo ? K.map(k => c *= 1 + g[k]) : [];
    if(completo && Math.abs(c / (1 + (x.r || 0)) - 1) < .015){
      const corr = Math.log((1 + (x.r || 0)) / c);
      K.forEach((k, j) => out.push({ d:D[k][0], i:base * C[j] * Math.exp(corr * (j + 1) / K.length), g:true }));
    } else { const f = fineMese(x.m), o = giornoDi(oggiMs()); out.push({ d:f < o ? f : o, i:fine }); }
    base = fine;
  });
  return out;
}
/* serie sotto il massimo e singole discese, dalla più profonda */
function discese(I){
  let max = -1, da = null, cur = null; const L = [], S = I.map(x => {
    if(x.i >= max - 1e-12){ if(cur){ cur.fine = x.d; cur = null; } max = x.i; da = x.d; return 0; }
    const v = x.i / max - 1;
    if(!cur){ cur = { da:da, min:0, al:x.d, fine:null }; L.push(cur); }
    if(v < cur.min){ cur.min = v; cur.al = x.d; }
    return v;
  });
  return { serie:S, lista:L.sort((a, b) => a.min - b.min) };
}

/* rischio dai rendimenti mensili */
function rischio(R, anni){
  const n = R.length, m = R.reduce((s, r) => s + r, 0) / n, tot = R.reduce((p, r) => p * (1 + r), 1) - 1;
  const o = { n:n, tot:tot, annuo: anni >= 1.05 ? Math.pow(1 + tot, 1 / anni) - 1 : tot, su:R.filter(r => r > 0).length, min:Math.min(...R), max:Math.max(...R) };
  let i = 1, p = 1; o.dd = 0; R.forEach(r => { i *= 1 + r; p = Math.max(p, i); o.dd = Math.min(o.dd, i / p - 1); });
  if(n >= 6){
    const rf = TASSO_LIQ / 12;
    o.vol = Math.sqrt(R.reduce((s, r) => s + (r - m) * (r - m), 0) / (n - 1) * 12);
    const giu = Math.sqrt(R.reduce((s, r) => s + Math.pow(Math.min(0, r - rf), 2), 0) / n * 12);
    o.sharpe = o.vol > 0 ? (m - rf) * 12 / o.vol : null;
    o.sortino = giu > 0 ? (m - rf) * 12 / giu : null;
  }
  return o;
}
function legame(A, B){
  const n = A.length; if(n < 10) return null;
  const ma = A.reduce((s, x) => s + x, 0) / n, mb = B.reduce((s, x) => s + x, 0) / n;
  let ab = 0, aa = 0, bb = 0; A.forEach((x, i) => { ab += (x - ma) * (B[i] - mb); aa += (x - ma) * (x - ma); bb += (B[i] - mb) * (B[i] - mb); });
  return aa > 0 && bb > 0 ? { beta:ab / bb, corr:ab / Math.sqrt(aa * bb) } : null;
}
/* stesso valore di partenza e stessi versamenti, tutto nel MSCI World (prezzo medio del mese) */
function stessiSoldi(T, W){
  const p = W.map(x => 1 + x); let q = T[0].v / p[0];
  T.slice(1).forEach((x, i) => { q += (x.f - divDelMese(x, T[i])) / ((p[i] + p[i+1]) / 2); });
  return q * p[p.length-1];
}

/* ── riquadro ── */
function apriStatistiche(){
  const def = {
    testa: () => ({ icona:"query_stats", colore:"var(--pri)", nome:"Statistiche", sub:"Investito" }),
    corpo: renderStatistiche, serveDati:false
  };
  apriScheda(def);
  const prima = JSON.stringify(tit && [tit.storia, tit.flussi]);
  caricaTitoli().then(() => {
    if(schPila[schPila.length-1] === def && JSON.stringify(tit && [tit.storia, tit.flussi]) !== prima) disegnaScheda(true);
  }).catch(() => {});
}
const num2 = n => n == null || !isFinite(n) ? "—" : (n < 0 ? "−" : "") + Math.abs(n).toFixed(2).replace(".", ",");
const pcn = n => n == null || !isFinite(n) ? "—" : pcs(n);
const verso = n => n == null ? "" : n >= 0 ? "up-t" : "down-t";
const durata = g => g < 60 ? g + (g === 1 ? " giorno" : " giorni") : Math.round(g / 30.4) + " mesi";

function renderStatistiche(box){
  const M = storiaMesi();
  if(M.length < 2){ box.innerHTML = `<div class="vuoto"><span class="ms">query_stats</span>Servono almeno due mesi di storico.</div>`; return; }
  const anni = [...new Set(M.slice(1).map(x => x.m.slice(0,4)))].reverse();
  if(statPer !== "tutto" && anni.indexOf(statPer) < 0) statPer = "tutto";
  const iz = statPer === "tutto" ? 0 : M.findIndex(x => x.m.slice(0,4) === statPer);
  const T = M.filter((x, i) => statPer === "tutto" || x.m.slice(0,4) === statPer || i === iz - 1);
  const u = M[M.length-1], z = T[T.length-1], X = xirrTratto(T), W = serieMondo(T);
  const R = T.slice(1).map(x => x.r || 0), nAnni = X ? X.anni : R.length / 12;
  const A = rischio(R, nAnni), Rw = W ? W.slice(1).map((x, i) => (1 + x) / (1 + W[i]) - 1) : null, B = Rw ? rischio(Rw, nAnni) : null;
  const div = T.slice(1).reduce((s, x, i) => s + divDelMese(x, T[i]), 0), so = sommario(T), guad = so.mercato + div;
  const I = indiceGiorni(M).filter(x => x.d >= fineMese(T[0].m) && x.d <= fineMese(z.m)), D = discese(I), ddMax = D.lista[0], ora = D.serie[D.serie.length-1];
  const oggiIn = z === u, giorni = I.some(x => x.g), L = Rw ? legame(R, Rw) : null;
  const Z = spezza(z.v), et = nAnni >= 1.05 ? "annuo" : "nel periodo";

  const hero = `<div class="inch tit-hero">
    <div class="inch-sopra"><span>${oggiIn ? "Investito" : "Investito a fine " + mLungo(z.m)}</span><span>da fine ${mCorto(T[0].m)}</span></div>
    <div class="inch-big">€ ${Z.i}<small style="margin-left:0">,${Z.c}</small></div>
    <div class="tit-kv">
      <div><span>XIRR</span><b class="${verso(X && X.r)}">${pcn(X && X.r)}</b><small>${X && X.annuo ? "annuo, sui tuoi versamenti" : "nel periodo"}</small></div>
      <div><span>Guadagno</span><b class="${verso(guad)}">${segno(guad)}</b><small>dividendi compresi</small></div>
      <div><span>Drawdown massimo</span><b>${pcs(ddMax ? ddMax.min : 0)}</b><small>${ddMax ? dataLunga(ddMax.al) : "mai sotto"}</small></div>
      <div><span>${oggiIn ? "Drawdown oggi" : "A fine anno"}</span><b>${ora < -.00005 ? pcs(ora) : "sul massimo"}</b><small>${ora < -.00005 ? "dal massimo" : "nessuna perdita da recuperare"}</small></div>
    </div></div>`;
  const seg = `<div class="seg" id="statPer">${[["tutto","Tutto"]].concat(anni.map(a => [a, a])).map(x =>
    `<button type="button" class="${x[0] === statPer ? "on" : ""}" data-p="${x[0]}">${x[1]}</button>`).join("")}</div>`;

  const riga = (n, v, s) => `<div class="tit-r"><span class="nm">${n}</span><span class="vl ${verso(v)}">${s || pcn(v)}</span></div>`;
  let sim = ``;
  if(W){ const w = stessiSoldi(T, W), d = z.v - w;
    sim = `<div class="tit-annuo st-sim"><div><span>Stessi soldi nel World</span><small>${d >= 0 ? "tu hai " + eur0(d) + " in più" : "tu hai " + eur0(-d) + " in meno"}</small></div><b>${eur0(w)}</b></div>`; }
  const rend = `<section class="sez"><div class="sez-t"><b>Rendimento</b><span>con dividendi</span></div><div class="carta">
    ${riga("XIRR" + (X && X.annuo ? " annuo" : ""), X && X.r)}
    ${riga("TWR " + et + ", senza versamenti", A.annuo)}
    ${nAnni >= 1.05 ? riga("TWR in tutto", A.tot) : ``}
    ${X && X.annuo ? riga("Effetto dei tuoi tempi", X.r - A.annuo, (X.r - A.annuo >= 0 ? "+" : "−") + Math.abs((X.r - A.annuo) * 100).toFixed(1).replace(".", ",") + " punti") : ``}
    ${riga("Dividendi netti", div, segno(div))}${sim}</div></section>`;

  const recupero = d => d.fine ? "ripreso in " + durata(giorniFra(d.al, d.fine)) : oggiIn ? "ancora aperto" : "aperto a fine anno";
  const dd = `<section class="sez"><div class="sez-t"><b>Drawdown</b><span>${giorni ? (I.slice(1).every(x => x.g) ? "giorno per giorno" : "giornaliero da " + mCorto(I.find(x => x.g).d)) : "a fine mese"}</span></div><div class="carta">
    <div class="cbox" style="height:180px"><canvas id="cvDd" role="img" aria-label="Distanza dal massimo nel tempo"></canvas></div>
    <div style="margin-top:12px">${D.lista.filter(d => d.min < -.005).slice(0, 4).map(d => `<div class="st-dd"><b class="down-t">${pcs(d.min)}</b>
      <span>${d.da.slice(0,4) === d.al.slice(0,4) ? dataCorta(d.da) : dataLunga(d.da)} – ${dataLunga(d.al)}</span><small>${recupero(d)}</small></div>`).join("")}</div></div></section>`;

  const rig = (n, a, b) => `<tr><td>${n}</td><td>${a}</td>${B ? `<td>${b}</td>` : ``}</tr>`;
  const f = (k, fmt) => [fmt(A[k]), B ? fmt(B[k]) : ""], ass = v => v == null ? "—" : pc1(v);
  const ris = `<section class="sez"><div class="sez-t"><b>Rischio</b><span>${A.n} mes${A.n === 1 ? "e" : "i"}</span></div><div class="carta">
    <table class="st-tab"><thead><tr><th></th><th>Tu</th>${B ? `<th>MSCI World</th>` : ``}</tr></thead><tbody>
      ${rig("Rendimento " + et, ...f("annuo", pcn))}${rig("Volatilità annua", ...f("vol", ass))}
      ${rig("Sharpe", ...f("sharpe", num2))}${rig("Sortino", ...f("sortino", num2))}
      ${rig("Drawdown a fine mese", ...f("dd", pcn))}${rig("Mese migliore", ...f("max", pcn))}${rig("Mese peggiore", ...f("min", pcn))}
      ${rig("Mesi in salita", A.su + "/" + A.n, B ? B.su + "/" + B.n : "")}</tbody></table>
    ${L ? `<div class="pf-stats">${tileStat("Beta", num2(L.beta), "sul World")}${tileStat("Correlazione", num2(L.corr), "col World")}${tileStat("Liquidità", pc1(TASSO_LIQ), "base Sharpe")}</div>` : ``}</div></section>`;

  // 12 mesi mobili: ogni punto è il rendimento dei 12 mesi prima
  const mob = [], Wt = serieMondo(M);
  if(statPer === "tutto") for(let i = 12; i < M.length; i++) mob.push({ m:M[i].m, r:M.slice(i - 11, i + 1).reduce((p, x) => p * (1 + (x.r || 0)), 1) - 1, w:Wt ? (1 + Wt[i]) / (1 + Wt[i-12]) - 1 : null });
  const mobH = mob.length >= 4 ? `<section class="sez"><div class="sez-t"><b>Rendimento a 12 mesi</b><span>mese dopo mese</span></div><div class="carta">
    <div class="cbox" style="height:180px"><canvas id="cvMob" role="img" aria-label="Rendimento dei 12 mesi precedenti"></canvas></div>
    ${Wt ? legenda([["Tu", "var(--pri)"], ["MSCI World", "var(--ink-3)", true]]) : ``}</div></section>` : ``;

  let conc = ``; const pos = port && port.posizioni && port.posizioni.lista;
  if(oggiIn && pos && pos.filter(p => p.valore > 0).length > 2){
    const t = pos.reduce((s, p) => s + p.valore, 0), q = pos.map(p => p.valore / t).sort((a, b) => b - a), et2 = pos.filter(p => /etf|obblig/i.test(p.tipo)).reduce((s, p) => s + p.valore, 0) / t;
    conc = `<section class="sez"><div class="sez-t"><b>Concentrazione</b><span>oggi</span></div><div class="carta"><div class="pf-stats" style="margin-top:0;border-top:none">
      ${tileStat("Più grande", pc1(q[0]), "del totale")}${tileStat("Primi 3", pc1(q[0] + q[1] + q[2]), "del totale")}${tileStat("In ETF", pc1(et2), "del totale")}</div></div></section>`;
  }
  box.innerHTML = hero + seg + rend + dd + ris + mobH + conc;
  $("statPer").onclick = e => { const b = e.target.closest("[data-p]"); if(!b || b.dataset.p === statPer) return; statPer = b.dataset.p; disegnaScheda(true); };
  graficoDiscese(I, D.serie); if(mobH) graficoMobile(mob);
}

const assePct = { padding:6, maxTicksLimit:5, callback:v => (v * 100).toLocaleString("it-IT", { maximumFractionDigits:1 }).replace("-", "−") + "%" };
function graficoDiscese(I, S){
  if(!chartDefaults()) return;
  // asse del tempo vero: i punti di fine mese e quelli giornalieri non hanno lo stesso passo
  const pt = I.map((x, i) => ({ x:giornoMs(x.d), y:S[i] })), a = pt[0].x, b = pt[pt.length-1].x, tinta = P.male;
  schGrafici.push(new Chart($("cvDd"), { type:"line", data:{ datasets:[{ data:pt, borderColor:tinta, borderWidth:2, tension:0, pointRadius:0, pointHoverRadius:5,
      pointHoverBackgroundColor:tinta, fill:"origin", backgroundColor:tinta + "2E" }] },
    options:{ maintainAspectRatio:false, parsing:false, interaction:{ mode:"nearest", axis:"x", intersect:false }, layout:{ padding:{ top:6, right:6 } },
      plugins:{ legend:{ display:false }, tooltip:{ ...tip(), callbacks:{ title:t => dataLunga(I[t[0].dataIndex].d), label:c => c.raw.y < -.00005 ? pcs2(c.raw.y) + " dal massimo" : "sul massimo" } } },
      scales:{ x:{ type:"linear", min:a, max:b, grid:{ display:false }, border:{ display:false },
          afterBuildTicks:s => { s.ticks = [0, 1, 2, 3].map(k => ({ value:a + (b - a) * (k + .5) / 4 })); },
          ticks:{ padding:6, maxRotation:0, autoSkip:false, callback:v => mCorto(giornoDi(v)) } },
        y:{ max:0, grid:grid(), border:{ display:false }, position:"right", grace:"8%", ticks:assePct } } } }));
}
function graficoMobile(V){
  if(!chartDefaults()) return;
  const n = V.length, ds = [{ label:"Tu", data:V.map(x => x.r), borderColor:P.primario, borderWidth:2.5, tension:.3, pointRadius:c => c.dataIndex === n-1 ? 4 : 0,
    pointBackgroundColor:P.primario, pointBorderColor:P.superficie, pointBorderWidth:2, pointHoverRadius:5 }];
  if(V[0].w != null) ds.push({ label:"MSCI World", data:V.map(x => x.w), borderColor:P.testo3, borderWidth:1.75, borderDash:[5,4], tension:.3, pointRadius:0, pointHoverRadius:4 });
  schGrafici.push(new Chart($("cvMob"), { type:"line", data:{ labels:V.map(x => mCorto(x.m)), datasets:ds },
    options:{ maintainAspectRatio:false, interaction:{ mode:"index", intersect:false }, layout:{ padding:{ top:8, right:6 } },
      plugins:{ legend:{ display:false }, tooltip:{ ...tip(), callbacks:{ title:t => "12 mesi fino a " + mLungo(V[t[0].dataIndex].m), label:c => c.dataset.label + "  " + pcs(c.raw) } } },
      scales:{ x:asseX, y:{ grid:grid(), border:{ display:false }, grace:"8%", position:"right", ticks:assePct } } } }));
}
