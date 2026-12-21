/* ══════════ VERSAMENTI E PIANO (nel «Tutto il portafoglio») ══════════
   Due carte in più, senza nuove richieste al foglio:
   · Versamenti mese per mese: un anello per mese, pieno quando arrivi
     all'obiettivo mensile. Quanto hai messo (o tolto) in ogni mese si
     ricava dalle quote mese per mese di Titoli.gs: (quote − quote del mese
     prima) × prezzo di fine mese, sommato su tutti i titoli.
   · Il tuo piano: proiezione del patrimonio fino a 95 anni (euro di oggi,
     rendimento reale), due obiettivi ad anello e quanto durano i risparmi.
   Le impostazioni (obiettivo, età, rendimento…) restano sul telefono. */

const CHIAVE_PIANO = "spese:piano";
let piano = (() => { try{ return JSON.parse(localStorage.getItem(CHIAVE_PIANO)) || {}; }catch(e){ return {}; } })();
let vrsMesi = 6, vrsSel = null, chPiano = null;
const salvaPiano = () => { try{ localStorage.setItem(CHIAVE_PIANO, JSON.stringify(piano)); }catch(e){} };

/* ── impostazioni ──
   Versamento e spesa sono automatici (dalle medie reali) finché non scrivi un
   numero tuo; il riquadro «tune» ha un interruttore «Automatico» per ognuno.
   · spesa: media mensile delle spese degli ultimi 12 mesi chiusi (mese in corso escluso)
   · versamento: media mensile del versato netto degli ultimi 12 mesi chiusi
     (vendite comprese), dalla riga «Risparmio Investito»; senza dati, l'ultima rata del PAC */
if(piano.v !== 2){ delete piano.versa; delete piano.spesa; piano.v = 2; salvaPiano(); }

function spesaAuto(){
  if(typeof righeSch !== "function" || !sch || !sch.spese) return null;
  const K = oggiK(), R = righeSch();
  const ult = perMese(R, K - 12, K - 1), prima = perMese(R, K - 24, K - 13);
  const n = ult.filter(x => x > 0).length;
  if(n < 3) return null;
  const media = ult.reduce((t, x) => t + x, 0) / n;
  const np = prima.filter(x => x > 0).length;
  const mediaPrima = np >= 6 ? prima.reduce((t, x) => t + x, 0) / np : null;
  return { v:media, mesi:n, trend: mediaPrima ? media / mediaPrima - 1 : null };
}
function rataPac(){
  try{ const r = ratePac(); if(r.length) return r[r.length-1].tot; }catch(e){}
  return null;
}
function versaAuto(){
  const D = versatiMesi();
  if(D){
    const K = oggiK(), fine = Math.min(D.k1, K - 1), ini = Math.max(D.k0, fine - 11);
    const n = fine - ini + 1;
    if(n >= 6){
      let tot = 0; for(let k = ini; k <= fine; k++) tot += D.mesi[k] ? D.mesi[k].v : 0;
      let totP = 0, nP = 0; for(let k = Math.max(D.k0, ini - 12); k < ini; k++){ totP += D.mesi[k] ? D.mesi[k].v : 0; nP++; }
      return { v:Math.max(0, tot / n), mesi:n, esatti:D.esatti, fonte:"media", trend: nP >= 6 && totP > 0 ? (tot / n) / (totP / nP) - 1 : null };
    }
  }
  const r = rataPac();
  return r ? { v:r, mesi:0, fonte:"pac" } : null;
}
function impPiano(){
  const sp = spesaAuto(), vs = versaAuto();
  const tondo = x => Math.round(x / 10) * 10;
  return {
    obiettivo: piano.obiettivo || 1000,
    nascita:   piano.nascita   || 2002,
    versa:     piano.versa != null ? piano.versa : tondo(vs ? vs.v : 900),
    rend:      piano.rend != null ? piano.rend : 4,
    pensione:  piano.pensione  || 67,
    spesa:     piano.spesa != null ? piano.spesa : tondo(sp ? sp.v : 1000),
    entrate:   piano.entrate != null ? piano.entrate : 0,
    autoSpesa: piano.spesa == null, autoVersa: piano.versa == null,
    infoSpesa: sp, infoVersa: vs
  };
}
const trendTxt = t => t == null ? "" : " · " + (Math.abs(t) < 0.03 ? "stabile" : (t > 0 ? "in aumento del " : "in calo del ") + Math.round(Math.abs(t) * 100) + "%") + " sui 12 mesi prima";
function fonteVersa(I){
  const x = I.infoVersa;
  if(!I.autoVersa) return "valore tuo";
  if(!x) return "nessun dato: valore di partenza";
  return x.fonte === "pac" ? "ultima rata del PAC (mancano i dati mese per mese)"
    : "media degli ultimi " + x.mesi + " mesi, vendite comprese" + (x.esatti ? "" : " (stima)") + trendTxt(x.trend);
}
function fonteSpesa(I){
  const x = I.infoSpesa;
  if(!I.autoSpesa) return "valore tuo";
  return x ? "media delle tue spese negli ultimi " + x.mesi + " mesi" + trendTxt(x.trend) : "nessun dato: valore di partenza";
}

/* ── versato netto mese per mese, dai titoli ── */
const kDaM = m => (+m.slice(0,4)) * 12 + (+m.slice(5,7)) - 1;
const mDaK = k => Math.floor(k / 12) + "-" + String(k % 12 + 1).padStart(2, "0");
function versatiMesi(){
  const T = tit && tit.titoli;
  if(!T || !T.length) return null;
  let k0 = Infinity, k1 = -Infinity;
  const mappe = T.map(t => {
    const m = {};
    (t.mesi || []).forEach(x => { if(x && x.m){ const k = kDaM(x.m); m[k] = x; if(k < k0) k0 = k; if(k > k1) k1 = k; } });
    return { nome:t.nome, m:m };
  });
  if(!isFinite(k0) || k1 <= k0) return null;
  const prezzo = x => x.pe > 0 ? x.pe : x.q > 0 && x.v > 0 ? x.v / x.q : 0;
  const out = {};
  for(let k = k0 + 1; k <= k1; k++){
    let tot = 0; const pezzi = [];
    mappe.forEach(t => {
      const c = t.m[k], p = t.m[k-1];
      let f = 0;
      if(c && p && c.q != null && p.q != null){
        const dq = c.q - p.q;
        if(Math.abs(dq) > 1e-9) f = dq * (prezzo(c) || prezzo(p));
      } else if(c && !p && c.q > 0) f = c.q * prezzo(c);                 // comprato per la prima volta
      else if(!c && p && p.q > 0) f = -p.q * prezzo(p);                   // venduto tutto
      if(Math.abs(f) >= 0.5){ tot += f; pezzi.push({ nome:t.nome, v:f }); }
    });
    out[k] = { k:k, v:tot, pezzi:pezzi.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), stima:true };
  }
  // cifre esatte dalla riga «Risparmio Investito» delle schede degli anni, se Titoli.gs le manda
  const V = tit.versati;
  let esatti = false;
  if(V && typeof V === "object"){
    Object.keys(V).forEach(m => {
      if(!/^\d{4}-\d{2}$/.test(m) || V[m] == null || V[m] === "") return;
      const k = kDaM(m), v = Number(V[m]); if(!isFinite(v)) return;
      out[k] = Object.assign(out[k] || { k:k, pezzi:[] }, { v:v, stima:false });
      if(k < k0 + 1) k0 = k - 1; if(k > k1) k1 = k;
      esatti = true;
    });
  }
  return { k0:k0 + 1, k1:k1, mesi:out, esatti:esatti };
}

/* ── carta 1: anelli ── */
const kCorto = v => { const a = Math.abs(v), s = v < -0.5 ? "-" : "";
  return a >= 1000 ? s + (a/1000).toLocaleString("it-IT", { maximumFractionDigits: a >= 10000 ? 0 : 1 }) + "K" : s + Math.round(a); };
function anello(x, ob, sel){
  const R = 25, C = 2 * Math.PI * R;
  const v = x ? x.v : 0, zero = !x || Math.abs(v) < 0.5;
  const q = zero ? 0 : v < 0 ? 1 : Math.min(1, v / ob);
  const cls = zero ? "zero" : v < 0 ? "neg" : v >= ob ? "ok" : "su";
  const k = x ? x.k : 0;
  return `<button type="button" class="vr-a ${cls}${sel ? " sel" : ""}" data-vk="${k}" aria-label="${MESI[k % 12]}: ${zero ? "nessun versamento" : segno(v)}">
    <span class="vr-o"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="tr" cx="30" cy="30" r="${R}"/>
      ${q ? `<circle class="ar" cx="30" cy="30" r="${R}" stroke-dasharray="${(C*q).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 30 30)"/>` : ``}</svg>
      <span class="vr-n">${zero ? `<span class="ms">close</span>` : kCorto(v)}</span></span>
    <small>${MESI3[k % 12]}</small></button>`;
}
function cartaVersamenti(){
  const D = versatiMesi();
  if(!D) return null;
  const I = impPiano(), ob = I.obiettivo, K = D.k1;
  const lista = []; for(let k = Math.max(D.k0, K - vrsMesi + 1); k <= K; k++) lista.push(D.mesi[k] || { k:k, v:0, pezzi:[] });
  if(vrsSel == null || !lista.some(x => x.k === vrsSel)) vrsSel = K;
  const anno = Math.floor(K / 12), daAnno = [];
  for(let k = anno * 12; k <= K; k++) if(k >= D.k0) daAnno.push(D.mesi[k] ? D.mesi[k].v : 0);
  const totAnno = daAnno.reduce((t, x) => t + x, 0);
  const ult12 = []; for(let k = Math.max(D.k0, K - 11); k <= K; k++) ult12.push(D.mesi[k] ? D.mesi[k].v : 0);
  const media = ult12.length ? ult12.reduce((t, x) => t + x, 0) / ult12.length : 0;
  const centrati = ult12.filter(v => v >= ob).length;

  const s = D.mesi[vrsSel] || { k:vrsSel, v:0, pezzi:[] };
  const acq = s.pezzi.filter(p => p.v > 0), ven = s.pezzi.filter(p => p.v < 0);
  const riga = p => `<div class="tit-r"><i class="pf-dot" style="background:${p.v >= 0 ? "var(--pri)" : "var(--bad)"}"></i>
      <span class="nm">${esc(p.nome)}</span><span class="vl ${p.v >= 0 ? "up" : "down"}-t">${segno(p.v)}</span></div>`;
  const dett = `<div class="vr-det">
      <div class="vr-dt"><b>${MESI[s.k % 12]} ${Math.floor(s.k / 12)}${s.k === oggiK() ? " · in corso" : ""}</b>
        <span class="${s.v >= 0 ? "" : "down-t"}">${Math.abs(s.v) < 0.5 ? "nessun movimento" : segno(s.v)}</span></div>
      ${s.pezzi.length && D.esatti ? `<div class="cnota" style="margin:2px 0 0">per titolo, stima:</div>` : ``}
      ${s.pezzi.length ? (acq.length ? acq.map(riga).join("") : ``) + (ven.length ? ven.map(riga).join("") : ``)
        : `<div class="cnota" style="margin-top:4px">Nessun acquisto né vendita in questo mese.</div>`}
      ${Math.abs(s.v) >= 0.5 ? `<div class="cnota">${s.v >= ob ? "Obiettivo del mese centrato." : s.v > 0 ? "Mancavano " + eur0(ob - s.v) + " all'obiettivo." : "Mese di vendite: hai tolto più di quanto hai messo."}</div>` : ``}
    </div>`;

  return `<div class="carta-t" style="align-items:center"><b>Versamenti mese per mese</b>
      <div class="seg" id="vrsN" style="width:104px">${[6,12].map(n => `<button class="${n === vrsMesi ? "on" : ""}" data-n="${n}">${n}M</button>`).join("")}</div></div>
    <div class="vr-anelli${vrsMesi > 6 ? " due" : ""}" id="vrsAnelli">${lista.map(x => anello(x, ob, x.k === vrsSel)).join("")}</div>
    <button type="button" class="vr-ob rip" id="vrsOb"><span>Obiettivo mensile</span><b>${eur0(ob)}</b><span class="ms">edit</span></button>
    <div class="pf-stats">
      <div><div class="k">Nel ${anno}</div><div class="v">${segno(totAnno)}</div><div class="d">netto, vendite tolte</div></div>
      <div><div class="k">Media 12 mesi</div><div class="v">${eur0(media)}</div><div class="d">al mese</div></div>
      <div><div class="k">Centrati</div><div class="v">${centrati}/${ult12.length}</div><div class="d">mesi sopra ${eur0(ob)}</div></div></div>
    ${dett}
    <div class="cnota">${D.esatti ? "Totali dalla riga «Risparmio Investito» delle schede degli anni. Il dettaglio per titolo è una stima: quote comprate o vendute × prezzo di fine mese."
      : "Stima: quote comprate o vendute × prezzo di fine mese, quindi può scostarsi da «Risparmio Investito»."}</div>`;
}

/* ── proiezione ── */
function proiezione(I, patrimonio){
  const oggi = new Date(), annoOra = oggi.getFullYear();
  const r = Math.pow(1 + I.rend / 100, 1/12) - 1;
  const annoPens = I.nascita + I.pensione, annoFine = I.nascita + 95;
  const prelievo = Math.max(0, I.spesa - I.entrate);
  let P = patrimonio, versato = patrimonio, finito = null;
  const punti = [{ anno:annoOra, eta:annoOra - I.nascita, p:P, v:versato }];
  for(let a = annoOra; a < annoFine; a++){
    for(let m = (a === annoOra ? oggi.getMonth() + 1 : 0); m < 12; m++){
      P = P > 0 ? P * (1 + r) : P;
      if(a < annoPens){ P += I.versa; versato += I.versa; }
      else { P -= prelievo; if(P < 0 && finito == null) finito = a; }
    }
    punti.push({ anno:a + 1, eta:a + 1 - I.nascita, p:P, v:versato });
  }
  const alla = punti.find(x => x.anno === annoPens) || punti[punti.length-1];
  // capitale che basta a prelevare fino a 95 anni (rendita al rendimento reale)
  const mesi = Math.max(1, (annoFine - annoPens) * 12);
  const serve = prelievo ? (r > 0 ? prelievo * (1 - Math.pow(1 + r, -mesi)) / r : prelievo * mesi) : 0;
  // libertà: 25 volte la spesa annua (prelievo del 4%)
  const liberta = I.spesa * 12 * 25;
  const quando = punti.find(x => x.anno <= annoPens && x.p >= liberta);
  return { punti, annoPens, alla, serve, finito, liberta, quando, prelievo };
}

function anelloOb(q, colore){
  const R = 30, C = 2 * Math.PI * R, f = Math.max(0, Math.min(1, q));
  return `<span class="pn-o"><svg viewBox="0 0 72 72" aria-hidden="true"><circle class="tr" cx="36" cy="36" r="${R}"/>
    ${f ? `<circle class="ar" cx="36" cy="36" r="${R}" stroke="${colore}" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/>` : ``}</svg>
    <b>${q >= 1 ? `<span class="ms">check</span>` : Math.round(q * 100) + "%"}</b></span>`;
}
function cartaPiano(){
  const a = port && port.allocazione, pos = port && port.posizioni;
  const patrimonio = a ? a.totale : pos ? pos.totali.valore : 0;
  if(!(patrimonio > 0)) return ``;
  const I = impPiano(), X = proiezione(I, patrimonio);
  const etaOra = new Date().getFullYear() - I.nascita;
  const qLib = patrimonio / X.liberta, qPen = X.serve ? Math.max(0, X.alla.p) / X.serve : 1;
  const obiettivi = `<div class="pn-ob">
      <div class="pn-r">${anelloOb(qPen, "var(--pri)")}<div class="nm"><b>Pensione a ${I.pensione} anni</b>
        <small>${qPen >= 1 ? "ci arrivi: " + eur0(X.alla.p) + " previsti" : "previsti " + eur0(Math.max(0, X.alla.p)) + " su " + eur0(X.serve)}</small></div></div>
      <div class="pn-r">${anelloOb(qLib, "var(--good)")}<div class="nm"><b>Libertà finanziaria</b>
        <small>${qLib >= 1 ? "raggiunta: il 4% del patrimonio copre le spese" : eur0(X.liberta) + " · " + (X.quando ? "al ritmo attuale nel " + X.quando.anno + " (" + X.quando.eta + " anni)" : "non prima della pensione")}</small></div></div>
    </div>`;
  const dura = X.finito ? `${X.finito} · a ${X.finito - I.nascita} anni` : `oltre i 95 anni`;
  return `<div class="sez-t"><b>Il tuo piano</b><span>euro di oggi · stima</span></div><div class="carta">
    ${obiettivi}
    <div class="cbox" style="height:220px;margin-top:14px"><canvas id="cvPiano" role="img" aria-label="Patrimonio previsto anno per anno"></canvas></div>
    <div class="st-leg"><span><i></i>Patrimonio</span><span><i class="tr"></i>Versato</span>${X.finito ? `<span><i style="background:var(--bad)"></i>Scoperto</span>` : ``}</div>
    <div class="tit-scal" style="margin-top:12px">
      <div><span>Patrimonio previsto a ${I.pensione} anni</span><b>${eur0(Math.max(0, X.alla.p))}</b></div>
      <div><span>Poi prelevi al mese</span><b>${eur0(X.prelievo)}</b></div>
      <div class="tot"><span>I risparmi durano fino al</span><b class="${X.finito ? "down-t" : "up-t"}">${dura}</b></div>
    </div>
    <button type="button" class="vr-ob rip" id="pnImp" style="margin-top:12px"><span>Versi ${eur0(I.versa)}/mese${I.autoVersa ? " (media reale)" : ""} · spendi ${eur0(I.spesa)}/mese${I.autoSpesa ? " (media reale)" : ""} · ${String(I.rend).replace(".", ",")}% l'anno · ${etaOra} anni</span><span class="ms">tune</span></button>
    <div class="cnota">Rendimento reale, cioè già al netto dell'inflazione: tutti gli importi sono in euro di oggi. Patrimonio di partenza: ${eur0(patrimonio)} (con la liquidità).</div>
  </div>`;
}

function graficoPiano(){
  const cv = $("cvPiano"); if(!cv || !chartDefaults()) return;
  const a = port.allocazione, patrimonio = a ? a.totale : port.posizioni.totali.valore;
  const I = impPiano(), X = proiezione(I, patrimonio), S = X.punti;
  const iPens = S.findIndex(x => x.anno === X.annoPens), tinta = P.primario;
  const linea = {
    id:"lineaPens",
    afterDatasetsDraw(c){
      if(iPens < 0) return;
      const x = c.scales.x.getPixelForValue(iPens), y = c.chartArea, ctx = c.ctx;
      ctx.save(); ctx.strokeStyle = P.testo3; ctx.setLineDash([4,4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y.top); ctx.lineTo(x, y.bottom); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = P.testo2; ctx.font = "600 10px " + Chart.defaults.font.family;
      ctx.textAlign = x > y.right - 60 ? "right" : "left"; ctx.fillText("pensione", x + (ctx.textAlign === "left" ? 5 : -5), y.top + 10);
      ctx.restore();
    }};
  if(chPiano) chPiano.destroy();
  chPiano = new Chart(cv, { type:"line", plugins:[linea],
    data:{ labels:S.map(x => String(x.anno)), datasets:[
      { label:"Patrimonio", data:S.map((x, i) => x.p >= 0 ? x.p : i && S[i-1].p >= 0 ? 0 : null), borderColor:tinta, borderWidth:2.5, tension:.35,
        pointRadius:c => c.dataIndex === 0 ? 4 : 0, pointBackgroundColor:tinta, pointBorderColor:P.superficie, pointBorderWidth:2,
        pointHoverRadius:5, fill:true, backgroundColor:c => sfuma(c.chart.ctx, c.chart.chartArea, tinta) },
      { label:"Versato", data:S.map(x => x.anno <= X.annoPens ? x.v : null), borderColor:P.testo3, borderWidth:1.5,
        borderDash:[5,4], pointRadius:0, pointHoverRadius:0, fill:false, spanGaps:false },
      { label:"Scoperto", data:S.map((x, i) => x.p < 0 ? x.p : S[i+1] && S[i+1].p < 0 ? 0 : null), borderColor:P.male, borderWidth:2, tension:.3,
        pointRadius:0, pointHoverRadius:4, fill:"origin", backgroundColor:P.male + "33" }]},
    options:{ maintainAspectRatio:false, interaction:{ mode:"index", intersect:false }, layout:{ padding:{ top:8, right:6 } },
      plugins:{ legend:{ display:false }, tooltip:{ ...tip(), callbacks:{
        title:t => { const x = S[t[0].dataIndex]; return x.anno + " · " + x.eta + " anni"; },
        label:c => c.raw == null || c.datasetIndex === 1 ? null
          : c.datasetIndex === 2 ? "Scoperto  " + eur0(c.raw) : "Patrimonio  " + eur0(c.raw),
        afterBody:t => { const x = S[t[0].dataIndex];
          return x.anno <= X.annoPens && x.p > 0 ? ["versato " + eur0(x.v), "crescita " + segno(x.p - x.v)] : x.anno > X.annoPens ? ["prelievi " + eur0(X.prelievo) + "/mese"] : ""; } } } },
      scales:{ x:{ grid:{ display:false }, border:{ display:false }, ticks:{ maxTicksLimit:6, padding:6, maxRotation:0 } },
        y:{ grid:grid(), border:{ display:false }, grace:"6%", position:"right", min: X.finito ? undefined : 0,
          ticks:{ padding:6, maxTicksLimit:5, callback:v => Math.abs(v) >= 1e6 ? (v/1e6).toLocaleString("it-IT",{ maximumFractionDigits:1 }) + "M" : Math.round(v/1000) + "k" } } } } });
}

/* ── riquadro delle impostazioni ── */
function apriImpPiano(soloObiettivo){
  apriScheda({ serveDati:false,
    testa: () => ({ icona: soloObiettivo ? "flag" : "tune", colore:"var(--pri)", nome: soloObiettivo ? "Obiettivo mensile" : "Il tuo piano",
      sub: soloObiettivo ? "Quanto vuoi investire ogni mese" : "Restano su questo telefono" }),
    corpo: box => {
      const I = impPiano();
      // [chiave, etichetta, unità, valore, nota, automatico?]
      const campi = soloObiettivo ? [["obiettivo", "Obiettivo di versamento al mese", "€", I.obiettivo, "", null]] : [
        ["versa", "Versi ogni mese fino alla pensione", "€", I.versa, fonteVersa(I), I.autoVersa],
        ["spesa", "Spesa al mese in pensione", "€", I.spesa, fonteSpesa(I), I.autoSpesa],
        ["rend", "Rendimento reale all'anno", "%", I.rend, "dopo l'inflazione: 4% è la media di lungo periodo di un portafoglio azionario globale", null],
        ["pensione", "Età della pensione", "anni", I.pensione, "", null],
        ["entrate", "Pensione pubblica o altre entrate al mese", "€", I.entrate, "si tolgono dai prelievi", null],
        ["nascita", "Anno di nascita", "", I.nascita, "", null]];
      const auto = {};
      box.innerHTML = `<div class="carta pn-form">${campi.map(c => { if(c[5] != null) auto[c[0]] = c[5];
        return `<label class="pn-c"><span class="pn-et">${c[1]}${c[5] != null ? `<button type="button" class="pn-auto${c[5] ? " on" : ""}" data-auto="${c[0]}"><span class="ms">${c[5] ? "auto_mode" : "edit"}</span>${c[5] ? "Automatico" : "Manuale"}</button>` : ``}</span>
          <span class="pn-in"><input type="text" inputmode="decimal" data-k="${c[0]}" value="${String(c[3]).replace(".", ",")}" autocomplete="off"${c[5] ? " readonly" : ""}>${c[2] ? `<i>${c[2]}</i>` : ``}</span>
          ${c[4] ? `<small data-nota="${c[0]}">${c[4]}</small>` : ``}</label>`; }).join("")}</div>
        <button type="button" class="cta rip sc-largo" id="pnSalva" style="margin-top:14px"><span class="ms">check</span><span>Salva</span></button>
        ${soloObiettivo ? `` : `<button type="button" class="btn testo rip sc-largo" id="pnReset" style="margin-top:6px">Tutto automatico e valori di partenza</button>`}`;
      // interruttore Automatico / Manuale
      box.querySelectorAll("[data-auto]").forEach(b => b.onclick = e => {
        e.preventDefault();
        const k = b.dataset.auto, inp = box.querySelector(`[data-k="${k}"]`), nota = box.querySelector(`[data-nota="${k}"]`);
        auto[k] = !auto[k]; vibra("tap");
        b.classList.toggle("on", auto[k]);
        b.innerHTML = `<span class="ms">${auto[k] ? "auto_mode" : "edit"}</span>${auto[k] ? "Automatico" : "Manuale"}`;
        if(auto[k]){
          const J = Object.assign({}, I, k === "versa" ? { autoVersa:true } : { autoSpesa:true });
          const v = k === "versa" ? Math.round((I.infoVersa ? I.infoVersa.v : 900) / 10) * 10 : Math.round((I.infoSpesa ? I.infoSpesa.v : 1000) / 10) * 10;
          inp.value = String(v); inp.readOnly = true;
          if(nota) nota.textContent = k === "versa" ? fonteVersa(J) : fonteSpesa(J);
        } else { inp.readOnly = false; inp.focus(); if(nota) nota.textContent = "valore tuo: resta fisso"; }
      });
      // scrivere un numero in un campo automatico lo rende manuale
      box.querySelectorAll("[data-k]").forEach(i => i.addEventListener("focus", () => {
        const b = box.querySelector(`[data-auto="${i.dataset.k}"]`);
        if(b && auto[i.dataset.k]) b.click();
      }));
      $("pnSalva").onclick = () => {
        box.querySelectorAll("[data-k]").forEach(i => {
          const k = i.dataset.k;
          if(auto[k]){ delete piano[k]; return; }
          const v = parseFloat(String(i.value).replace(/\./g, "").replace(",", "."));
          if(isFinite(v) && v >= 0) piano[k] = v;
        });
        if(piano.nascita && (piano.nascita < 1920 || piano.nascita > new Date().getFullYear())) delete piano.nascita;
        if(piano.pensione && piano.pensione < 30) delete piano.pensione;
        if(!piano.obiettivo) delete piano.obiettivo;
        salvaPiano(); vibra("tap");
        chiudiScheda(() => sicuro(disegnaPiano));
      };
      if($("pnReset")) $("pnReset").onclick = () => {
        piano = { v:2, obiettivo:piano.obiettivo };
        if(!piano.obiettivo) delete piano.obiettivo;
        salvaPiano(); chiudiScheda(() => sicuro(disegnaPiano));
      };
    }});
}

/* ── pagina «Wealth» del Portafoglio ── */
function heroWealth(){
  const a = port && port.allocazione, pos = port && port.posizioni;
  const patrimonio = a ? a.totale : pos ? pos.totali.valore : 0;
  const I = impPiano(), X = proiezione(I, patrimonio);
  const intero = Math.trunc(patrimonio), cent = Math.round((patrimonio - intero) * 100);
  const D = versatiMesi();
  let anno = null, tot = 0;
  if(D){ anno = Math.floor(D.k1 / 12); for(let k = anno * 12; k <= D.k1; k++) if(D.mesi[k]) tot += D.mesi[k].v; }
  const quota = X.liberta ? Math.min(1, patrimonio / X.liberta) : 0;
  return `<div class="inch">
    <div class="inch-sopra"><span>Patrimonio oggi</span><span>${new Date().getFullYear() - I.nascita} anni</span></div>
    <div class="inch-big">€ ${intero.toLocaleString("it-IT")}<small style="margin-left:0">,${String(cent).padStart(2,"0")}</small></div>
    <div class="pf-chips">
      ${anno ? `<span class="pill ${tot >= 0 ? "good" : "bad"}"><span class="ms">add_card</span>versati nel ${anno} ${segno(tot)}</span>` : ``}
      <span class="pill neu"><span class="ms">elderly</span>a ${I.pensione} anni ~${eur0(Math.max(0, X.alla.p))}</span></div>
    <div class="inch-bar"><i style="width:${(quota*100).toFixed(1)}%"></i></div>
    <div class="inch-righe"><span>Libertà finanziaria <b>${Math.round(quota*100)}%</b></span><span>obiettivo <b>${eur0(X.liberta)}</b></span></div>
  </div>`;
}

function disegnaWealth(){
  const box = $("wealthbody");
  if(!box || !port) return;
  const vh = cartaVersamenti();
  const vers = vh ? `<section class="sez"><div class="carta">${vh}</div></section>`
    : tit || titErrW ? `` : `<section class="sez"><div class="skel" style="height:190px"></div></section>`;
  const pn = cartaPiano();
  box.innerHTML = heroWealth() + vers + (pn ? `<section class="sez">${pn}</section>` : ``);
  sicuro(aggiornaTesta);
  if($("vrsN")) $("vrsN").onclick = e => { const b = e.target.closest("[data-n]"); if(!b) return; vrsMesi = +b.dataset.n; sicuro(disegnaWealth); };
  if($("vrsAnelli")) $("vrsAnelli").onclick = e => { const b = e.target.closest("[data-vk]"); if(!b) return; vibra("tap"); vrsSel = +b.dataset.vk; sicuro(disegnaWealth); };
  if($("vrsOb")) $("vrsOb").onclick = () => apriImpPiano(true);
  if($("pnImp")) $("pnImp").onclick = () => apriImpPiano(false);
  graficoPiano();
}
const disegnaPiano = () => { if(vista === "port" && pagPort === PG_WEALTH) disegnaWealth(); };
let titErrW = false;
const vedeWealth = () => vista === "port" && pagPort === PG_WEALTH;

function caricaWealth(){
  if(port) sicuro(disegnaWealth);
  else { $("wealthbody").innerHTML = `<div class="skel" style="height:200px"></div><div class="skel" style="height:300px"></div>`; caricaPortafoglio(false, true); }
  caricaTitoli(!tit).then(() => { if(vedeWealth() && port) sicuro(disegnaWealth); },
    err => { titErrW = true; if(vedeWealth() && port) sicuro(disegnaWealth); });
}
