/* ══════════ ACQUISTI E DIVIDENDI SUL GRAFICO ══════════
   Puntini sulla linea dell'andamento: viola quando hai comprato, verdi quando
   hai incassato un dividendo. Quelli troppo vicini si uniscono in uno solo.
   Toccandone uno si apre, sotto il grafico, un riquadro piccolo con quote, importi e titoli.
   I due tipi si accendono e si spengono dalla legenda sotto il grafico. */
const EV_TIPI = { acq:["Acquisti", "#7B5CD6"], div:["Dividendi", "#1B8A4B"] };
const EV_VICINI = 13, EV_TOCCO = 22;           // pixel: sotto cui due puntini si uniscono, e distanza utile del dito
const evAcceso = t => !(vistaPort.evNo || []).includes(t);

function eventiGrafico(){
  const D = sch && sch.dividendi ? sch.dividendi.map(x => ({ d:x[0], n:x[1], e:x[2] }))
    : ((tit && tit.titoli) || []).flatMap(t => (t.div || []).map(x => ({ d:x.d, n:t.nome, e:x.n })));
  return acquistiTutti().map(a => ({ tipo:"acq", d:a.d, n:a.n, q:a.q, e:a.e, t:a.t }))
    .concat(D.filter(x => x.e > 0).map(x => Object.assign({ tipo:"div" }, x)))
    .sort((x, y) => x.d.localeCompare(y.d));
}

/* date: una per punto del grafico, giorni «2026-12-30» o mesi «2026-12» */
function puntiEventi(date){
  const mesi = date[0].length === 7, n = date.length;
  const E = eventiGrafico().map(e => {
    let i;
    if(mesi) i = date.indexOf(e.d.slice(0,7));
    else if(e.d < date[0]) i = -1;
    else { i = date.findIndex(x => x >= e.d); if(i === -1) i = n - 1; }      // oggi, prima che il foglio salvi il valore della sera
    return Object.assign(e, { i:i });
  }).filter(e => e.i >= 0 && !(mesi && e.i === 0 && periodo !== "Tutto"));   // il primo mese è solo il punto di partenza
  const gruppi = chart => {
    const pt = chart.getDatasetMeta(0).data, out = [];
    ["acq", "div"].forEach(t => {
      if(!evAcceso(t)) return;
      let g = null;
      E.forEach(e => { if(e.tipo !== t || !pt[e.i]) return;
        if(!g || pt[e.i].x - pt[g.i0].x >= EV_VICINI){ g = { tipo:t, i0:e.i, L:[] }; out.push(g); }
        g.L.push(e); g.i1 = e.i; });
    });
    out.forEach(g => { const p = pt[Math.round((g.i0 + g.i1) / 2)]; g.x = p.x; g.y = p.y; });
    // un dividendo vicino a un acquisto si sposta sopra, così si toccano tutti e due
    out.filter(g => g.tipo === "div").forEach(g => {
      if(out.some(a => a.tipo === "acq" && Math.abs(a.x - g.x) < EV_VICINI && Math.abs(a.y - g.y) < EV_VICINI)) g.y += g.y - 15 < chart.chartArea.top ? 15 : -15; });
    return out;
  };
  return { id:"eventi",
    afterDatasetsDraw(chart){
      const c = chart.ctx, G = chart.$ev = gruppi(chart);
      c.save();
      G.forEach(g => { const su = chart.$evSu === g.tipo + g.i0;
        c.beginPath(); c.arc(g.x, g.y, (g.L.length > 1 ? 5.5 : 4.5) + (su ? 2 : 0), 0, 7);
        c.fillStyle = EV_TIPI[g.tipo][1]; c.fill(); c.lineWidth = 2; c.strokeStyle = P.superficie; c.stroke(); });
      c.restore();
    },
    afterEvent(chart, a){
      const e = a.event; if(e.type !== "click") return;
      const v = (chart.$ev || []).map(g => ({ g:g, r:Math.hypot(g.x - e.x, g.y - e.y) })).filter(x => x.r <= EV_TOCCO).sort((x, y) => x.r - y.r)[0];
      chiudiEv(chart);
      if(v) apriEv(chart, v.g);
    } };
}

/* ── il riquadro ── */
function chiudiEv(chart){
  const p = $("evPop"); if(p) p.remove();
  const c = chart || chStor; if(c && c.$evSu){ c.$evSu = null; try{ c.draw(); }catch(e){} }
}
function apriEv(chart, g){
  vibra("tap");
  chart.$evSu = g.tipo + g.i0;
  chart.setActiveElements([]); chart.tooltip.setActiveElements([], { x:0, y:0 }); chart.update("none");
  const acq = g.tipo === "acq", L = g.L, tot = L.reduce((t, e) => t + e.e, 0), d0 = L[0].d, d1 = L[L.length-1].d;
  // stesso titolo e stesso giorno: una riga sola
  const R = []; L.slice().reverse().forEach(e => { const r = R.find(x => x.n === e.n && x.d === e.d); if(r){ r.e += e.e; r.q += e.q || 0; } else R.push(Object.assign({}, e)); });
  const miei = titoliMiei(), piuGiorni = d0 !== d1;
  const box = document.createElement("div");
  box.id = "evPop"; box.className = "ev-pop"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", EV_TIPI[g.tipo][0]);
  box.innerHTML = `<div class="ev-t"><i style="background:${EV_TIPI[g.tipo][1]}"></i><b>${acq ? "+" + qtN(L.reduce((t, e) => t + e.q, 0)) + " quote" : "+" + eur(tot)}</b><span>${acq ? eur0(tot) : L.length === 1 ? "dividendo" : L.length + " dividendi"}</span></div>
    <small class="ev-d">${piuGiorni ? dataCorta(d0) + " – " + dataLunga(d1) : dataLunga(d1)}</small>
    <div class="ev-l">${R.map(e => { const t = miei.find(x => x.nome === e.n);
      return `<${t ? `button type="button" data-ev="${esc(e.n)}"` : "div"} class="ev-r"><span><b>${esc(acqNome(e.n))}</b>${acq || piuGiorni ? `<small>${[piuGiorni ? dataCorta(e.d) : "", acq ? (e.t === "pac" ? "PAC" : e.t === "etf" ? "ETF" : "azione") : ""].filter(Boolean).join(" · ")}</small>` : ""}</span>
        <span class="v">${acq ? "+" + qtN(e.q) + `<small>${eur0(e.e)}</small>` : "+" + eur(e.e)}</span></${t ? "button" : "div"}>`; }).join("")}</div>`;
  // sotto il grafico, con la punta verso il puntino: non copre né la linea né i tasti
  const base = $("evBox"), W = base.clientWidth, w = Math.min(W, 250), x = chart.canvas.offsetLeft + g.x;
  const sx = Math.max(0, Math.min(W - w, x - w / 2));
  if($("andTip")) $("andTip").innerHTML = "";
  box.style.width = w + "px"; box.style.marginLeft = sx + "px";
  box.style.setProperty("--punta", Math.max(16, Math.min(w - 16, x - sx)) + "px");
  base.appendChild(box);
  box.onclick = ev => { const b = ev.target.closest("[data-ev]"); if(b){ const n = b.dataset.ev; chiudiEv(chart); apriTitolo(n); } };
}
document.addEventListener("click", e => { if($("evPop") && !e.target.closest("#evPop") && !(chStor && e.target === chStor.canvas)) chiudiEv(); });

/* ── legenda: accende e spegne i puntini ── */
function legendaEventi(){
  const b = $("storEv"); if(!b || !chStor) return;
  b.innerHTML = Object.keys(EV_TIPI).map(t => `<button type="button" class="ev-chip${evAcceso(t) ? " on" : ""}" data-evt="${t}" aria-pressed="${evAcceso(t)}"><i style="background:${EV_TIPI[t][1]}"></i>${EV_TIPI[t][0]}</button>`).join("");
  b.onclick = e => { const x = e.target.closest("[data-evt]"); if(!x) return;
    const t = x.dataset.evt, no = (vistaPort.evNo || []).filter(y => y !== t); if(evAcceso(t)) no.push(t);
    vistaPort.evNo = no; salvaVista(); vibra("tap"); chiudiEv(); chStor.draw(); legendaEventi(); };
}
