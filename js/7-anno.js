/* ══════════ ANNO ══════════ */
function ricalcola(){
  invalida("year", "sum", "flussi");
  $("yearbody").innerHTML = `<div class="vuoto">Ricalcolo dal foglio…</div>`;
  google.script.run
    .withSuccessHandler(() => { if(typeof caricaSchede === "function") caricaSchede(true).then(() => caricaAnni(), () => caricaAnni()); else caricaAnni(); })
    .withFailureHandler(err => { $("yearbody").innerHTML = `<div class="err"><span>${esc(err.message||err)}</span></div>`; })
    .azzeraCacheStat();
}

function caricaAnni(sottofondo){
  const vede = () => vista === "year";
  sicuro(caricaFlussi);
  if(stat){ if(!sottofondo) renderAnni(); if(!vecchi.year) return; }
  if(!sottofondo && !stat) $("yearbody").innerHTML = `<div class="skel" style="height:190px"></div><div class="skel" style="height:240px"></div>`;
  const p = prendi("year", "statisticheAnnuali");
  p.then(s => {
    if(!valida("year", p)) return;
    if(!s || !s.anni || !s.anni.length){ if(vede()) $("yearbody").innerHTML=`<div class="vuoto">Nessuna scheda «Spese &lt;anno&gt;» trovata.</div>`; return; }
    vecchi.year = false; stat = s; if(vede()) renderAnni();
  }, err => { if(valida("year", p) && vede() && !stat) $("yearbody").innerHTML=`<div class="err"><span>${esc(err.message||err)}</span></div>`; });
}

/* Barre mese per mese (HTML): la barra scelta in inchiostro col valore sopra
   (all'inizio il mese più caro), il mese in corso a righe, quelli futuri appena accennati,
   la linea tratteggiata del budget mensile. Tocca una barra per il suo valore. */
let annoSel = null, barraSel = null;
function barreMesi(a){
  const corrente = a.anno === stat.annoCorrente, mc = stat.meseCorrente;
  const tetto = budgetMese && budgetMese.b ? Number(budgetMese.b.TOTALE) : 0;
  const max = Math.max(1, ...a.mensili, tetto * 1.04);
  const piuCaro = a.mensili.indexOf(Math.max(...a.mensili));
  const sel = barraSel != null ? barraSel : piuCaro;
  const alt = 132;                                   // altezza utile in px
  const linea = tetto > 0 ? `<span class="tetto" style="bottom:${Math.round(tetto / max * alt)}px"></span>` : "";
  return `<div class="barre" id="barre">${linea}${a.mensili.map((v,i) => {
      const futuro = corrente && i+1 > mc, inCorso = corrente && i+1 === mc;
      const h = Math.max(4, Math.round(v / max * alt));
      const cls = (futuro || !v ? "zero" : "") + (inCorso ? " corso" : "") + (i === sel ? " sel" : "");
      return `<div data-i="${i}" title="${MESI[i]} · ${eur0(v)}" role="button" aria-label="${MESI[i]} ${eur0(v)}">` +
        (i === sel && v ? `<span class="tip${i > 9 ? " dx" : i < 2 ? " sx" : ""}" style="bottom:${h + 6}px">${eur0(v)}</span>` : "") +
        // la parte sopra il budget è rossa
        `<i class="${cls.trim()}" style="height:${h}px">${tetto && v > tetto ? `<s style="height:${Math.max(3, h - Math.round(tetto / max * alt))}px"></s>` : ""}</i></div>`;
    }).join("")}</div>
    <div class="mesi12">${MESI3.map((m,i) => `<span class="${i===sel?"on":""}">${m}</span>`).join("")}</div>
    ${a.mensili[sel] ? `<div class="apri-mese"><button type="button" class="btn tenue rip" data-apri="${sel}">
      <span class="ms">calendar_month</span>Dettagli di ${MESI[sel].toLowerCase()}${a.anno !== new Date().getFullYear() ? " " + a.anno : ""}<span class="ms">chevron_right</span></button></div>` : ""}`;
}
let disegnaCatAnno = () => {};
function renderAnni(){
  const s = stat, anni = s.anni;
  if(!annoSel || !anni.some(x => x.anno === annoSel)) annoSel = anni[anni.length-1].anno;
  const idx = anni.findIndex(x => x.anno === annoSel);
  const a = anni[idx], prec = idx > 0 ? anni[idx-1] : null;
  const corrente = a.anno === s.annoCorrente;
  const tetto = budgetMese && budgetMese.b ? Number(budgetMese.b.TOTALE) : 0;

  // segmenti: gli ultimi tre anni (gli altri si scelgono dalla tabella)
  const seg = anni.slice(-3).map(x => `<button type="button" class="${x.anno===annoSel?"on":""}" data-anno="${x.anno}">${x.anno}</button>`).join("");

  const proiez = corrente ? a.media * 12 : a.totale;
  const confr = prec ? (corrente ? a.ytd - prec.ytd : a.totale - prec.totale) : null;
  const confrBase = prec ? (corrente ? prec.ytd : prec.totale) : 0;
  const confrPct = confrBase ? confr / confrBase : 0;
  const pillConfr = prec && !Math.round(confrPct*100) ? `<span class="pill neu">come nel ${prec.anno}</span>` : prec ? `<span class="pill ${confr > 0 ? "bad" : "good"}"><span class="ms">${confr > 0 ? "north_east" : "south_east"}</span>${
      confr > 0 ? "+" : confr < 0 ? "−" : ""}${Math.round(Math.abs(confrPct)*100)}% vs ${prec.anno}</span>` : "";
  const piuCaro = a.mensili.indexOf(Math.max(...a.mensili));
  const notaConfr = prec ? `Rispetto al ${prec.anno}${corrente ? " nello stesso periodo" : ""}: <b>${segno(confr)}</b> (allora ${eur0(confrBase)}).` : "Primo anno registrato.";
  const notaBudget = tetto ? ` Con il budget di ${eur0(tetto)} al mese l'anno vale <b>${eur0(tetto*12)}</b>${corrente ? `: al ritmo attuale chiudi ${proiez > tetto*12 ? "sopra" : "sotto"} di ${eur0(Math.abs(tetto*12 - proiez))}` : ""}.` : "";
  const hero = `<div class="inch">
    <div class="inch-sopra"><span>Speso nel ${a.anno}${corrente ? " · fino a " + MESI[s.meseCorrente-1].toLowerCase() : ""}</span>${pillConfr}</div>
    <div class="inch-big">${eur0(a.totale)}</div>
    <div class="inch-righe" style="margin-top:4px"><span>media <b>${eur0(a.media)}</b> al mese</span>
      <span>${corrente ? `proiezione <b>${eur0(proiez)}</b>` : `più caro <b>${a.mensili[piuCaro] ? MESI[piuCaro].toLowerCase() : "—"}</b>`}</span></div>
    <div class="inch-nota">${notaConfr}${notaBudget}</div></div>`;
  if(flussiAnno !== annoSel){ flussiAnno = annoSel; nodoSel = null; }

  // categorie con la variazione sull'anno prima
  const mappaPrec = {};
  if(prec) prec.categorie.forEach(c => mappaPrec[c.nome] = c.valore);
  const catRighe = a.categorie.slice(0,10).map(c => {
    const p = mappaPrec[c.nome] || 0, d = p ? (c.valore/p - 1)*100 : null;
    return `<div class="crow apri" data-catanno="${esc(c.nome)}" role="button" tabindex="0"><span class="qd" style="background:${col(c.nome)}"><span class="ms f">${ico(c.nome)}</span></span>
      <div class="nm"><b>${esc(c.nome)}</b><small>${a.totale ? Math.round(c.valore/a.totale*100) : 0}% dell'anno · ${eur0(c.valore / (corrente ? s.meseCorrente : 12))}/mese</small></div>
      <div class="vl"><b>${eur0(c.valore)}</b>${
        !prec ? "" : corrente
          // anno in corso: il confronto in % con un anno intero sarebbe falsato, quindi solo il valore di allora
          ? `<small>${prec.anno}: ${p ? eur0(p) : "—"}</small>`
          : `<small style="color:${d===null?P.testo3:(d>0?P.male:P.bene)}">${d===null ? "nuova" : (d>0?"+":"") + Math.round(d) + "% su " + prec.anno}</small>`}</div></div>`;
  }).join("");

  const righe = anni.slice().reverse().map(x => `
    <tr data-anno="${x.anno}" class="${x.anno===annoSel?"sel":""}"><td><span>${x.anno}</span></td>
      <td>${eur0(x.totale)}</td><td>${eur0(x.media)}</td>
      <td>${x.piuAlto.mese?MESI3[x.piuAlto.mese-1]:"—"}</td><td>${x.righe}</td></tr>`).join("");

  const piedi = `<div class="piedi"><span>Mese più caro: <b>${a.mensili[piuCaro] ? MESI[piuCaro].toLowerCase() + " · " + eur0(a.mensili[piuCaro]) : "—"}</b></span>${
    corrente ? `<span><b>${MESI[s.meseCorrente-1].toLowerCase()}</b> in corso</span>` : ""}</div>`;

  $("yearbody").innerHTML = `<div class="seg hl-on tabmesi" id="anniSeg">${seg}</div>${hero}
    <section class="sez"><div class="carta">
      <div class="carta-t"><b>Entrate e uscite</b><span>tocca un flusso</span></div>
      <div id="flussiBox"></div></div></section>
    <section class="sez"><div class="carta">
      <div class="carta-t"><b>Mese per mese</b><span>${tetto ? `<i class="gg-tr"></i>budget ${eur0(tetto)}` : "tocca una barra"}</span></div>
      <div id="barreBox">${barreMesi(a)}</div>${piedi}</div></section>

    <section class="sez"><div class="carta">
      <div class="carta-t"><b>Cumulato da gennaio</b><span>confronto con gli anni prima</span></div>
      <div class="cbox"><canvas id="cvCum" role="img" aria-label="Spesa cumulata per anno"></canvas></div>
      <div class="leg" id="legCum"></div></div></section>

    <section class="sez"><div class="sez-t" style="align-items:center"><b>Categorie ${a.anno}</b>${segCat()}</div>
      <div class="carta" id="catAnnoBox"></div></section>

    <section class="sez"><div class="sez-t" style="align-items:center"><b>Tutti gli anni</b>
        <button class="btn testo rip" onclick="ricalcola()"><span class="ms">refresh</span>Ricalcola</button></div>
      <div class="carta" style="padding-top:12px"><table class="tbl" id="tblAnni"><thead><tr>
        <th>Anno</th><th>Totale</th><th>Media</th><th>Picco</th><th>Voci</th>
      </tr></thead><tbody>${righe}</tbody></table></div></section>`;
  disegnaCatAnno = () => {
    const box = $("catAnnoBox"), mappa = vistaCat === "mappa" && a.categorie.length; if(!box) return;
    box.classList.toggle("con-mappa", !!mappa);
    const seg = box.previousElementSibling.querySelector("[data-segcat]"); if(seg) seg.outerHTML = segCat();
    if(!mappa){ box.innerHTML = a.categorie.length ? striscia(a.categorie) + `<div style="margin-top:6px">${catRighe}</div>` : `<div class="vuoto">Nessuna categoria.</div>`; return; }
    box.innerHTML = `<div></div>`;
    mappaCategorie(box.firstElementChild, a.categorie, "data-catanno", c => eur0(c.valore / (corrente ? s.meseCorrente : 12)) + "/mese", 320);
  };
  sicuro(disegnaCatAnno);
  sicuro(aggiornaTesta);
  sicuro(disegnaFlussi);

  if(!window.Chart){
    $("yearbody").insertAdjacentHTML("beforeend",
      `<div class="err"><span>Non riesco a caricare la libreria dei grafici.</span></div>`);
    return;
  }
  chartDefaults();
  const ultimi = anni.slice(0, idx+1).slice(-3);
  // anno scelto in inchiostro pieno, quelli prima in grigio tratteggiato
  const tinte = [P.altro, P.testo3, P.primario].slice(-ultimi.length);
  if(chCum) chCum.destroy();
  const ds = ultimi.map((x,i)=>{
    let acc=0; const cum=x.mensili.map(v=>{acc+=v; return acc;});
    const ultimoMese = x.anno===s.annoCorrente ? s.meseCorrente : 12;
    const scelto = x.anno===annoSel;
    return {label:String(x.anno),
      data:cum.map((v,j)=> j<ultimoMese ? v : null),
      borderColor:tinte[i],borderWidth:scelto?2.5:1.75,borderDash:scelto?[]:[5,4],
      pointRadius:0,pointHoverRadius:5,tension:.3,fill:scelto,
      backgroundColor:c=>sfuma(c.chart.ctx,c.chart.chartArea,tinte[i].slice(0,7))};
  });
  chCum = new Chart($("cvCum"),{type:"line",data:{labels:MESI3,datasets:ds},
    options:{maintainAspectRatio:false,interaction:{mode:"index",intersect:false},
      plugins:{legend:{display:false},
        tooltip:{...tip(),displayColors:true,boxWidth:8,boxHeight:8,usePointStyle:true,
          callbacks:{label:c=>c.raw==null?null:c.dataset.label+": "+eur0(c.raw)}}},
      scales:{x:{grid:{display:false},border:{display:false},ticks:{padding:4,maxRotation:0,autoSkip:true,autoSkipPadding:6}},
        y:{grid:grid(),border:{display:false},position:"right",ticks:{maxTicksLimit:5,padding:6,callback:asseEur}}}}});
  $("legCum").innerHTML = ds.slice().reverse().map(d =>
    `<span><i class="lin" style="border-top-color:${d.borderColor};border-top-style:${d.borderDash.length?"dashed":"solid"}"></i>${d.label}</span>`).join("");
}
$("yearbody").addEventListener("click", e => {
  const fl = e.target.closest("[data-flu]");
  if(fl){                                    // Sankey: tocca un nodo o un flusso
    vibra("tap");
    nodoSel = nodoSel === fl.dataset.flu ? null : fl.dataset.flu;
    disegnaFlussi();
    return;
  }
  const ap = e.target.closest("[data-apri]");
  if(ap){                                    // «Apri ottobre»: riepilogo di quel mese
    vibra("tap");
    vaiAlMese(Number(ap.dataset.apri) + 1, annoSel);
    $("nav").querySelector('[data-v="sum"]').click();
    return;
  }
  const b = e.target.closest("[data-anno]");
  if(b){
    const n = Number(b.dataset.anno);
    if(n !== annoSel){ vibra("tap"); annoSel = n; barraSel = null; renderAnni();
      if(b.tagName === "TR") window.scrollTo({top:0, behavior:"smooth"}); }
    return;
  }
  const bar = e.target.closest("#barre [data-i]");
  if(bar && stat){
    barraSel = Number(bar.dataset.i);
    const a = stat.anni.find(x => x.anno === annoSel);
    if(a) $("barreBox").innerHTML = barreMesi(a);
  }
});

/* ══════════ ENTRATE E USCITE (Sankey) ══════════
   A sinistra da dove arrivano i soldi (scheda «Income» del foglio, tramite
   flussi() in Flussi.gs), al centro il totale, a destra dove vanno: le categorie
   di spesa dell'anno (le stesse di sotto) e quello che resta, cioè il risparmio.
   Se in un anno si spende più di quanto entra, a sinistra compare «Dal patrimonio».
   Il risparmio si divide ancora in «Investito» e «Non investito»: l'investito è la
   riga «Risparmio Investito» delle schede degli anni (acquisti meno vendite). */
let flussiDati = null, flussiErr = null, flussiAnno = null, nodoSel = null;
function caricaFlussi(){
  if(flussiDati === null){ const r = datiRicordati("flussi"); if(r && r.d) flussiDati = r.d; }
  if(inVolo.flussi) return;
  const p = prendi("flussi", "flussi");
  const ridisegna = () => { if(vista === "year" && stat && $("flussiBox")) sicuro(disegnaFlussi); };
  p.then(d => { if(!valida("flussi", p)) return; flussiDati = d; flussiErr = null; ridisegna(); },
         e => { if(!valida("flussi", p)) return; flussiErr = (e && e.message) || String(e); ridisegna(); });
  // l'investito arriva con i titoli del portafoglio
  if(typeof caricaTitoli === "function" && cfg.url && cfg.pin) caricaTitoli().then(ridisegna, () => {});
}

/* investito netto dell'anno (acquisti − vendite); null se il foglio non ce l'ha */
function investitoAnno(anno, finoA){
  const V = typeof tit !== "undefined" && tit && tit.versati;
  if(!V) return null;
  let tot = 0, n = 0;
  for(let m = 1; m <= (finoA || 12); m++){
    const x = V[anno + "-" + String(m).padStart(2, "0")];
    if(x == null || x === "" || !isFinite(Number(x))) continue;
    tot += Number(x); n++;
  }
  return n ? tot : null;
}

function nodiFlussi(a, f){
  // sinistra: le entrate; le voci minuscole (sotto il 2%) finiscono in «Altre entrate»
  const E = f.totale, S = a.totale;
  let sx = [], piccole = 0;
  f.voci.forEach(v => { if(v.valore >= E * 0.02 || f.voci.length <= 4) sx.push({nome:v.nome, v:v.valore, tipo:"in"}); else piccole += v.valore; });
  if(piccole > 0) sx.push({nome:"Altre entrate", v:piccole, tipo:"in"});
  if(S > E) sx.push({nome:"Dal patrimonio", v:S - E, tipo:"deficit"});
  // destra: le prime 6 categorie, le altre in «Altro», poi il risparmio
  const cats = a.categorie.filter(c => c.valore > 0);
  let dx = cats.slice(0, 6).map(c => ({nome:c.nome, v:c.valore, tipo:"cat"}));
  const resto = cats.slice(6).reduce((t, c) => t + c.valore, 0);
  if(resto > 0) dx.push({nome:"Altro", v:resto, tipo:"cat"});
  if(E > S) dx.push({nome:"Risparmio", v:E - S, tipo:"risp"});
  return {sx, dx, E, S, T: Math.max(E, S)};
}

function disegnaFlussi(){
  const box = $("flussiBox");
  if(!box || !stat) return;
  const a = stat.anni.find(x => x.anno === annoSel);
  const f = flussiDati && flussiDati.anni && flussiDati.anni[annoSel];
  if(!a) return;
  if(!f || !f.totale){
    const manca = flussiErr && /sconosciuta/i.test(flussiErr);
    box.innerHTML = `<div class="vuoto" style="padding:18px 4px">${
      manca ? "Per vedere le entrate aggiungi il file <b>Flussi.gs</b> all'Apps Script e pubblica una nuova versione."
      : flussiErr ? esc(flussiErr)
      : !flussiDati ? "Carico le entrate dalla scheda «Income»…"
      : `Nessuna entrata del ${a.anno} nella scheda «Income».`}</div>`;
    return;
  }

  const {sx, dx, E, S, T} = nodiFlussi(a, f);
  const W = Math.max(300, Math.round(box.clientWidth || 340));
  const LW = Math.round(W * 0.27), NW = 9, G = 6, LH = 30;  // spazio etichette, larghezza nodi, distanza, riga etichetta
  const k = 300 / T;                                       // px per euro: il totale è alto 300 px
  const xL = LW, xR = W - LW - NW;
  const corrente = a.anno === stat.annoCorrente, risp = E - S;
  const inv = investitoAnno(a.anno, corrente ? stat.meseCorrente : 12);
  // il risparmio si apre in due solo se c'è davvero qualcosa di investito
  const daRisp = risp > 0 && inv > 0.5 ? Math.min(inv, risp) : 0;
  const xC = Math.round(daRisp ? xL + (xR - xL) * .42 : W / 2 - NW / 2), xM = Math.round(xC + (xR - xC) * .5);
  if(daRisp){
    dx.pop();
    dx.push({nome:"Investito", v:daRisp, tipo:"inv"});
    if(risp - daRisp > 0.5) dx.push({nome:"Non investito", v:risp - daRisp, tipo:"fermo"});
  }
  const delRisp = d => d.tipo === "inv" || d.tipo === "fermo";

  const colore = d => d.tipo === "risp" || d.tipo === "inv" ? P.bene : d.tipo === "fermo" ? P.testo3 : d.tipo === "deficit" ? P.male
                    : d.tipo === "in" ? P.primario : col(d.nome);
  // ogni nodo ha uno spazio alto almeno quanto la sua etichetta, così il nome
  // resta sempre accanto alla sua barra; le colonne poi si centrano in verticale
  const spazio = d => Math.max(d.v * k, LH);
  const altCol = arr => arr.reduce((t, d) => t + spazio(d), 0) + (arr.length - 1) * G;
  const H = Math.ceil(Math.max(altCol(sx), altCol(dx), T * k));
  const impila = arr => {
    let y = (H - altCol(arr)) / 2;
    arr.forEach(d => { d.h = Math.max(1.5, d.v * k); d.y = y + (spazio(d) - d.v * k) / 2; d.ly = y + spazio(d) / 2 - LH / 2; y += spazio(d) + G; });
  };
  impila(sx); impila(dx);
  const cH = T * k, cY = (H - cH) / 2;

  const banda = (x0, a0, b0, x1, a1, b1) => {
    const m = (x0 + x1) / 2;
    return `M${x0},${a0}C${m},${a0} ${m},${a1} ${x1},${a1}L${x1},${b1}C${m},${b1} ${m},${b0} ${x0},${b0}Z`;
  };
  const acceso = d => !nodoSel || nodoSel === d.nome || (nodoSel === "Risparmio" && delRisp(d));
  let links = "", nodi = "", yc = cY;
  sx.forEach(d => {
    const h = d.v * k;
    links += `<path data-flu="${esc(d.nome)}" d="${banda(xL + NW, d.y, d.y + h, xC, yc, yc + h)}" fill="${colore(d)}" opacity="${acceso(d) ? .32 : .08}"/>`;
    yc += h;
  });
  yc = cY;
  dx.filter(d => !delRisp(d)).forEach(d => {
    const h = d.v * k;
    links += `<path data-flu="${esc(d.nome)}" d="${banda(xC + NW, yc, yc + h, xR, d.y, d.y + h)}" fill="${colore(d)}" opacity="${acceso(d) ? .32 : .08}"/>`;
    yc += h;
  });
  if(daRisp){                                  // colonna in più: risparmio → investito / non investito
    const parti = dx.filter(delRisp), h = risp * k;
    const ult = parti[parti.length - 1], yM = Math.min(H - h, Math.max(0, (yc + (parti[0].y + ult.y + ult.h - h) / 2) / 2));
    const on = !nodoSel || nodoSel === "Risparmio" || parti.some(d => d.nome === nodoSel);
    links += `<path data-flu="Risparmio" d="${banda(xC + NW, yc, yc + h, xM, yM, yM + h)}" fill="${P.bene}" opacity="${on ? .32 : .08}"/>`;
    let ym = yM;
    parti.forEach(d => {
      links += `<path data-flu="${esc(d.nome)}" d="${banda(xM + NW, ym, ym + d.v * k, xR, d.y, d.y + d.v * k)}" fill="${colore(d)}" opacity="${acceso(d) ? .32 : .08}"/>`;
      ym += d.v * k;
    });
    nodi += `<rect data-flu="Risparmio" x="${xM}" y="${yM}" width="${NW}" height="${Math.max(1.5, h)}" rx="2.5" fill="${P.bene}" opacity="${on ? 1 : .35}"/>`;
    if(h >= 74) nodi += `<text data-flu="Risparmio" transform="translate(${xM - 5},${yM + h / 2}) rotate(-90)" text-anchor="middle" font-size="11.5" font-weight="600" fill="${P.testo}" opacity="${on ? 1 : .45}">Risparmio</text>`;
  }
  [...sx.map(d => [d, xL]), ...dx.map(d => [d, xR])].forEach(([d, x]) => {
    nodi += `<rect data-flu="${esc(d.nome)}" x="${x}" y="${d.y}" width="${NW}" height="${d.h}" rx="2.5" fill="${colore(d)}" opacity="${acceso(d) ? 1 : .35}"/>`;
  });
  nodi += `<rect x="${xC}" y="${cY}" width="${NW}" height="${cH}" rx="2.5" fill="${P.testo}"/>`;

  // etichette: accanto al nodo, nello spazio che gli è riservato
  const etichette = (arr, x, ancora) => {
    const pos = arr.map(d => ({d, y: d.ly}));
    return pos.map(({d, y}) => {
      const base = d.tipo === "in" || d.tipo === "deficit" ? T : E;
      const q = base ? d.v / base * 100 : 0, pct = q > 0 && q < 1 ? "<1" : Math.round(q);
      const nome = d.nome.length > 14 ? d.nome.slice(0, 13) + "…" : d.nome;
      const op = acceso(d) ? 1 : .45;
      return `<g data-flu="${esc(d.nome)}" opacity="${op}" style="cursor:pointer">
        <rect x="${ancora === "end" ? x - LW + 2 : x}" y="${y}" width="${LW - 4}" height="${LH}" fill="transparent"/>
        <text x="${x}" y="${y + 12}" text-anchor="${ancora}" font-size="12.5" font-weight="600" fill="${d.tipo === "risp" || d.tipo === "inv" ? P.bene : P.testo}">${esc(nome)}</text>
        <text x="${x}" y="${y + 25}" text-anchor="${ancora}" font-size="11" fill="${P.testo3}">${eur0(d.v)} · ${pct}%</text></g>`;
    }).join("");
  };
  const testi = etichette(sx, xL - 6, "end") + etichette(dx, xR + NW + 6, "start");

  const tasso = E ? risp / E : 0;
  const cifra = (t, v, c) => `<div style="flex:1;min-width:0"><small style="display:block;font-size:12px;color:${P.testo3}">${t}</small>
      <b style="font-size:16px;font-weight:700;white-space:nowrap;${c ? "color:" + c : ""}">${v}</b></div>`;
  const sopra = `<div style="display:flex;gap:10px;margin:0 0 14px">${cifra("Entrate", eur0(E))}${cifra("Uscite", eur0(S))}${
      cifra(risp >= 0 ? "Risparmio" : "Sotto di", eur0(Math.abs(risp)) + (risp >= 0 ? ` <small style="font-weight:500;font-size:12px">${Math.round(tasso*100)}%</small>` : ""), risp >= 0 ? P.bene : P.male)}</div>`;

  let dett = "";
  if(nodoSel){
    const d = [...sx, ...dx].find(x => x.nome === nodoSel) || (daRisp && nodoSel === "Risparmio" ? {nome:"Risparmio", v:risp, tipo:"risp"} : null);
    if(d){
      const frase = d.tipo === "in" ? `${Math.round(d.v / E * 100)}% delle entrate · ${eur0(d.v / (corrente ? f.mesi || 12 : 12))}/mese`
        : d.tipo === "deficit" ? "spese coperte con i risparmi degli anni prima"
        : d.tipo === "risp" ? `${Math.round(d.v / E * 100)}% di quello che è entrato è rimasto`
        : d.tipo === "inv" ? `${Math.round(d.v / risp * 100)}% del risparmio · acquisti meno vendite`
        : d.tipo === "fermo" ? `${Math.round(d.v / risp * 100)}% del risparmio non è finito in titoli`
        : `${Math.round(d.v / S * 100)}% delle uscite · ${Math.round(d.v / E * 100)}% delle entrate`;
      dett = `<div class="piedi"><span><b>${esc(d.nome)}</b> · ${eur0(d.v)}</span><span>${frase}</span></div>`;
    }
  }
  if(!dett) dett = `<div class="piedi"><span>Entrate dalla scheda «Income»${corrente ? " fino a " + MESI[(f.mesi || stat.meseCorrente) - 1].toLowerCase() : ""}</span></div>`;

  // casi che il disegno non può mostrare: investito più del risparmio, oppure più vendite che acquisti
  if(!nodoSel && inv != null){
    const oltre = inv - Math.max(0, risp);
    if(inv < -0.5) dett += `<div class="piedi"><span>Nel ${a.anno} hai venduto titoli per <b>${eur0(-inv)}</b> più di quanto hai comprato</span></div>`;
    else if(inv > 0.5 && oltre > 0.5) dett += `<div class="piedi"><span>Hai investito <b>${eur0(inv)}</b>${risp > 0 ? `: ${eur0(oltre)} più del risparmio dell'anno` : ", tutto preso da quello che avevi già"}</span></div>`;
  }

  box.innerHTML = `${sopra}<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img"
      aria-label="Entrate ${eur0(E)}, uscite ${eur0(S)}${daRisp ? `, investiti ${eur0(inv)}` : ""} nel ${a.anno}" style="display:block;overflow:visible;font-family:inherit">
      ${links}${nodi}${testi}</svg>${dett}`;
}
