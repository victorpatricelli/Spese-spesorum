/* ══════════ SCHEDA DEL TITOLO ══════════
   Tocca una posizione nel Portafoglio: sale dal basso un riquadro con
   guadagno (prezzo + dividendi), cosa resta vendendo oggi al netto delle
   tasse, rendimento anno per anno e andamento mese per mese.
   Dati da Titoli.gs (funzione «titoli»). */
let tit = null, titAperto = "", titGraf = "valore", chTit = null, titDivTutti = false;
const MESI1 = ["G","F","M","A","M","G","L","A","S","O","N","D"];

(function(){
  const r = datiRicordati("tit");
  if(r && r.d) tit = r.d;
})();

let titOra = 0;
function caricaTitoli(forza){
  if(inVolo.tit) return inVolo.tit.then(() => tit);
  if(tit && !forza && Date.now() - titOra < 120000) return Promise.resolve(tit);
  const p = prendi("tit", "titoli", [], true);
  return p.then(d => { if(valida("tit", p)){ tit = d; titOra = Date.now(); } return tit; });
}

/* ── conti ── */
const mFine = m => { const a = +m.slice(0,4), n = +m.slice(5,7); return new Date(Date.UTC(a, n, 0)); };
const mCorto = m => MESI3N[+m.slice(5,7)-1] + " " + m.slice(2,4);
const mLungo = m => MESI[+m.slice(5,7)-1].toLowerCase() + " " + m.slice(0,4);

function aliquotaTitolo(t){
  return /obblig|bond/i.test(t.tipo) && /btp|bot|gov|stato|sega/i.test(t.nome) ? 0.125 : (tit && tit.aliquota) || 0.26;
}

function analisiTitolo(t){
  const M = (t.mesi || []).filter(x => x && x.m);
  const divMese = {};
  (t.div || []).forEach(d => { const k = d.d.slice(0,7); divMese[k] = (divMese[k]||0) + d.n; });

  const righe = M.map((x, i) => {
    const pr = i > 0 ? M[i-1] : null;
    const tenuto = pr && pr.q > 0;
    let r = null, g = null;
    if(tenuto && x.pe > 0 && pr.pe > 0){ r = x.pe / pr.pe - 1; g = pr.q * (x.pe - pr.pe); }
    else if(tenuto && pr.v > 0 && x.q != null && x.q === pr.q){ r = x.v / pr.v - 1; g = x.v - pr.v; }
    const acq = pr && x.q != null && pr.q != null && x.pe > 0 ? (x.q - pr.q) * x.pe : 0;
    return { m:x.m, v:x.v, q:x.q, pe:x.pe, r:r, g:g, div:divMese[x.m] || 0, base: tenuto ? pr.v : 0, acq:acq };
  });

  const inizioStorico = (tit && tit.titoli || []).reduce((m, x) => x.mesi && x.mesi[0] && x.mesi[0].m < m ? x.mesi[0].m : m, "9999");
  const aperto = righe.length && righe[0].q > 0 && righe[0].m > inizioStorico;
  const crescente = righe.every((x, i) => i === 0 || x.q == null || righe[i-1].q == null || x.q >= righe[i-1].q - 1e-9);
  let resto = 0;
  if(aperto && crescente && isFinite(t.latente)){
    resto = t.latente - righe.reduce((s, x) => s + (x.g || 0), 0);
    righe[0].g = resto; righe[0].apertura = true;
  }

  const anni = {};
  righe.forEach((x, i) => {
    if(i === 0 && !x.apertura) return;
    const a = x.m.slice(0,4);
    const A = anni[a] || (anni[a] = { anno:a, g:0, div:0, cap:0, nCap:0, primo:null });
    let cap = x.base + 0.5 * Math.max(0, x.acq);
    if(x.apertura) cap = 0.5 * Math.max(0, x.v - resto);
    if(x.g != null) A.g += x.g;
    if(cap > 0){ A.cap += cap; A.nCap++; if(!A.primo) A.primo = x.m; }
  });
  (t.div || []).forEach(d => { const A = anni[d.d.slice(0,4)]; if(A) A.div += d.n; });
  const listaAnni = Object.values(anni).filter(A => A.nCap > 0).map(A => {
    const capMedio = A.cap / A.nCap;
    const prezzo = A.g / capMedio, resa = A.div / capMedio;
    return { anno:A.anno, prezzo:prezzo, div:A.div, resa:resa, totale:prezzo + resa, eur:A.g + A.div, da:A.primo };
  }).sort((x,y) => y.anno.localeCompare(x.anno));

  // con le operazioni vere (date e importi) i conti sono esatti; senza, si stimano dalle quote di fine mese
  const O = operazioniVere(t);
  if(O) return { righe:righe, anni:anniVeri(t, O, M), annuo:annuoVero(t, O), veri:true };
  return { righe:righe, anni:listaAnni, annuo:xirrTitolo(t, righe, aperto ? resto : 0) };
}

/* operazioni di Acquisti, Movimenti e Vendite: buone solo se danno le quote che hai oggi */
function operazioniVere(t){
  const O = t.ops || [];
  if(!O.length) return null;
  let q = 0;
  for(const o of O){ q += o.q; if(q < -1e-6) return null; }
  return Math.abs(q - t.quote) < 1e-6 ? O : null;
}
const giornoMs = d => Date.parse(d + "T00:00:00Z");
function oggiMs(){ const o = new Date(); return Date.UTC(o.getFullYear(), o.getMonth(), o.getDate()); }

/* anno per anno: valore finale − iniziale − acquisti + vendite, sul capitale medio dei giorni in cui l'avevi.
   La somma degli anni è il guadagno totale. */
function anniVeri(t, O, M){
  const val = {}; M.forEach(x => { val[x.m] = x.v; });
  const a0 = +O[0].d.slice(0,4), fine = oggiMs(), a1 = new Date(fine).getUTCFullYear(), out = [];
  let q = 0, vIni = 0;
  for(let a = a0; a <= a1; a++){
    const del = O.filter(o => +o.d.slice(0,4) === a), qIni = q;
    const da = Date.UTC(a, 0, 1), al = a === a1 ? fine : Date.UTC(a + 1, 0, 1);
    let k = vIni, somma = 0, giorni = 0, prima = da, primo = qIni > 0 ? a + "-01" : null, flussi = 0;
    const passo = ora => { const g = Math.max(0, (ora - prima) / 864e5); if(q > 1e-9){ somma += k * g; giorni += g; } prima = ora; };
    del.forEach(o => {
      passo(giornoMs(o.d));
      if(o.q > 0){ if(q <= 1e-9) k = 0; k += o.e; flussi += o.e; if(!primo) primo = o.d.slice(0,7); }
      else { k *= q > 0 ? Math.max(0, 1 + o.q / q) : 0; flussi -= o.e; }
      q += o.q;
    });
    passo(al);
    const vFin = a === a1 ? t.valore : q > 1e-9 ? val[a + "-12"] : 0;
    if(vFin == null){ vIni = null; continue; }      // manca la scheda di quell'anno
    const g = vIni == null ? null : vFin - vIni - flussi;
    vIni = vFin;
    if(g == null || !primo) continue;
    const div = (t.div || []).reduce((s, d) => s + (+d.d.slice(0,4) === a ? d.n : 0), 0);
    const cap = giorni > 0 ? somma / giorni : del.reduce((s, o) => s + Math.max(0, o.q > 0 ? o.e : 0), 0);
    if(cap > 0) out.push({ anno:String(a), prezzo:g / cap, div:div, resa:div / cap, totale:(g + div) / cap, eur:g + div, da:primo });
  }
  return out.reverse();
}

/* rendimento annuo (XIRR) con date e importi veri */
function annuoVero(t, O){
  const t0 = giornoMs(O[0].d), fine = oggiMs();
  const F = O.map(o => [giornoMs(o.d), o.q > 0 ? -o.e : o.e]);
  (t.div || []).forEach(d => { const x = giornoMs(d.d); if(x >= t0) F.push([x, d.n]); });
  F.push([fine, t.valore]);
  if((fine - t0) / 864e5 < 330) return null;
  const r = tassoFlussi(F, t0);
  return r == null ? null : { r:r, da:O[0].d.slice(0,7) };
}

/* tasso annuo che azzera i flussi [[ms, euro], …] */
function tassoFlussi(F, t0){
  const vpn = r => F.reduce((s, f) => s + f[1] / Math.pow(1 + r, (f[0] - t0) / 864e5 / 365), 0);
  let lo = -0.95, hi = 5, flo = vpn(lo);
  if(flo * vpn(hi) > 0) return null;
  for(let k = 0; k < 120; k++){
    const mid = (lo + hi) / 2, fm = vpn(mid);
    if(Math.abs(fm) < 1e-6) return mid;
    if(flo * fm < 0) hi = mid; else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}

/* rendimento annuo «da quando c'è lo storico», con acquisti e dividendi alle loro date */
function xirrTitolo(t, righe, resto){
  const i0 = righe.findIndex(x => x.q > 0);
  if(i0 < 0) return null;
  const flussi = [];
  const ini = righe[i0];
  flussi.push([mFine(ini.m), -(ini.v - (resto || 0))]);
  for(let i = i0 + 1; i < righe.length; i++){
    const x = righe[i], pr = righe[i-1];
    if(x.q == null || pr.q == null) return null;            // quote illeggibili: meglio nessun dato che uno sbagliato
    const dq = x.q - pr.q;
    if(Math.abs(dq) > 1e-9){ if(!(x.pe > 0)) return null; flussi.push([mFine(x.m), -dq * x.pe]); }   // venduto tutto: serve l'operazione vera
  }
  (t.div || []).forEach(d => {
    const dt = new Date(d.d + "T00:00:00Z");
    if(dt > mFine(ini.m)) flussi.push([dt, d.n]);
  });
  const oggi = new Date(); const fine = new Date(Date.UTC(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()));
  flussi.push([fine, t.valore]);
  const giorni = (fine - flussi[0][0]) / 864e5;
  if(giorni < 330 || !(ini.v - (resto || 0) > 0)) return null;
  const r = tassoFlussi(flussi, +flussi[0][0]);
  return r == null ? null : { r:r, da:ini.m };
}

/* ── apertura e chiusura ── */
function apriTitolo(nome){
  const sh = $("titSh");
  titAperto = nome; titDivTutti = false;
  const t0 = port && port.posizioni && port.posizioni.lista.find(p => p.nome === nome);
  testaTitolo(t0 || { nome:nome, tipo:"", ticker:"" });
  const t = tit && tit.titoli && tit.titoli.find(x => x.nome === nome);
  if(t) renderTitolo(t);
  else $("titBody").innerHTML = `<div class="skel" style="height:150px;margin-top:6px"></div>
    <div class="skel" style="height:96px"></div><div class="skel" style="height:220px"></div>`;
  if(!sh.classList.contains("on")){
    sh.classList.add("on"); sh.setAttribute("aria-hidden", "false");
    document.body.classList.add("tsh-aperto");
    try{ history.pushState({ titolo:true }, ""); }catch(e){}
  }
  sh.querySelector(".tsh-in").scrollTop = 0;
  caricaTitoli().then(() => {
    if(titAperto !== nome || !$("titSh").classList.contains("on")) return;
    const n = tit && tit.titoli && tit.titoli.find(x => x.nome === nome);
    if(n) renderTitolo(n);
    else if(!t) $("titBody").innerHTML = `<div class="vuoto"><span class="ms">search_off</span>Non trovo ${esc(nome)} nel foglio.</div>`;
  }, err => {
    if(titAperto !== nome || t) return;
    const m = String(err && err.message || err);
    $("titBody").innerHTML = /sconosciuta/i.test(m)
      ? `<div class="carta busta" style="margin-top:6px"><div class="busta-ic spento"><span class="ms">construction</span></div>
          <h3>Manca Titoli.gs</h3><p>Aggiungi il file nel progetto Apps Script e pubblica una nuova versione.</p></div>`
      : `<div class="err"><span>${esc(m)}</span></div>`;
  });
}

function chiudiTitolo(daIndietro){
  const sh = $("titSh");
  if(!sh.classList.contains("on")) return;
  sh.classList.remove("on"); sh.setAttribute("aria-hidden", "true");
  document.body.classList.remove("tsh-aperto");
  titAperto = "";
  if(!daIndietro){ try{ if(history.state && history.state.titolo) history.back(); }catch(e){} }
}

function testaTitolo(p){
  $("titAv").innerHTML = avatar(p);
  $("titNome").textContent = p.nome;
  const tk = simboloTicker(p.ticker);
  $("titSub").textContent = [p.tipo, tk].filter(Boolean).join(" · ");
}

/* ── disegno ── */
function renderTitolo(t){
  testaTitolo(t);
  const A = analisiTitolo(t);
  const costo = t.costo || 0, valore = t.valore || 0;
  const guadagno = t.guadagno != null ? t.guadagno : t.latente + t.realizzata + t.dividendi;
  const aliq = aliquotaTitolo(t);
  const imposta = Math.max(0, t.latente) * aliq;
  const nettoVendita = valore - imposta;
  const guadNetto = t.latente - imposta + t.realizzata + t.dividendi;
  const pct = x => costo > 0 ? x / costo : 0;
  const cl = x => x >= 0 ? "up" : "down";
  const pv = x => x == null ? "—" : pcs(x);

  const po = prezzoOggi(t);
  // confronto col carico solo se sono nella stessa valuta
  const dPz = po && t.pz > 0 && (po.s === "$\u00a0") === (t.valuta === "USD") ? po.v / t.pz - 1 : null;
  const Z = spezza(valore);
  const oggi = t.varOggi != null && isFinite(t.varOggi)
    ? `<span class="pill ${t.varOggi >= 0 ? "good" : "bad"}"><span class="ms">${t.varOggi >= 0 ? "trending_up" : "trending_down"}</span>oggi ${segno(t.varOggi)}${
        t.varOggiPct != null ? " · " + pcs2(t.varOggiPct) : ""}</span>` : ``;
  const hero = `<div class="inch tit-hero">
      <div class="inch-sopra"><span>Valore attuale</span><span>${t.quote.toLocaleString("it-IT")} quote</span></div>
      <div class="inch-big">€ ${Z.i}<small>,${Z.c}</small></div>
      <div class="pf-chips">
        <span class="pill ${guadagno >= 0 ? "good" : "bad"}"><span class="ms">savings</span>${segno(guadagno)} · ${pcs(pct(guadagno))}</span>${oggi}</div>
      <div class="tit-kv">
        <div><span>Prezzo oggi</span><b>${po ? fmtPrezzo(po) : "—"}</b>${dPz != null ? `<small>${pcs(dPz)} sul carico</small>` : ``}</div>
        <div><span>Prezzo di carico</span><b>${t.pz ? (t.valuta === "USD" ? "$\u00a0" : "€\u00a0") + t.pz.toLocaleString("it-IT",{maximumFractionDigits:2}) : "—"}</b></div>
        <div><span>Costo</span><b>${eur0(costo)}</b></div>
        ${resaCella(t)}
      </div></div>`;

  /* guadagno scomposto */
  const parti = [["Prezzo", t.latente, "var(--pri)"]];
  if(Math.abs(t.dividendi) >= 0.5) parti.push(["Dividendi netti", t.dividendi, "var(--good)"]);
  if(Math.abs(t.realizzata) >= 0.5) parti.splice(1, 0, ["Vendite chiuse", t.realizzata, "var(--warn)"]);
  const pos = parti.filter(x => x[1] > 0);
  const barra = pos.length ? `<div class="tit-bar">${pos.map((x,i) =>
      `<i style="flex:${x[1]} 1 0;background:${x[2]};animation-delay:${i*80}ms"></i>`).join("")}</div>` : ``;
  const rend = `<section class="sez"><div class="sez-t"><b>Rendimento</b><span>da quando lo hai</span></div><div class="carta">
      ${barra}
      ${parti.map(x => `<div class="tit-r"><i class="pf-dot" style="background:${x[2]}"></i><span class="nm">${x[0]}</span>
        <span class="vl ${cl(x[1])}-t">${segno(x[1])}</span><span class="pc">${pcs(pct(x[1]))}</span></div>`).join("")}
      <div class="tit-r tot"><span class="nm">Totale</span><span class="vl ${cl(guadagno)}-t">${segno(guadagno)}</span><span class="pc">${pcs(pct(guadagno))}</span></div>
      ${A.annuo ? `<div class="tit-annuo"><div><span>Annuo</span><b class="${cl(A.annuo.r)}-t">${pcs(A.annuo.r)}</b></div>
        <small>dal ${mLungo(A.annuo.da)} · prezzo e dividendi</small></div>` : ``}
    </div></section>`;

  /* se vendi oggi */
  const vendi = `<section class="sez"><div class="sez-t"><b>Se vendi oggi</b><span>tasse ${String(aliq*100).replace(".",",")}%</span></div><div class="carta">
      <div class="tit-netto">
        <div><span>Guadagno netto</span><b class="${cl(guadNetto)}-t">${segno(guadNetto)}</b></div>
        <div><span>Rendimento netto</span><b class="${cl(guadNetto)}-t">${pcs(pct(guadNetto))}</b></div></div>
      <div class="tit-scal">
        <div><span>Incasso lordo</span><b>${eur(valore)}</b></div>
        <div><span>Plusvalenza</span><b>${t.latente >= 0 ? "+" : "−"}${eur(Math.abs(t.latente))}</b></div>
        <div><span>Imposta</span><b>${imposta > 0 ? "−" + eur(imposta) : eur(0)}</b></div>
        <div class="tot"><span>Incasso netto</span><b>${eur(nettoVendita)}</b></div>
      </div>
      <div class="tit-cfr">
        <div><span>Lordo</span><b>${pcs(pct(guadagno))}</b></div>
        <div><span>Netto</span><b>${pcs(pct(guadNetto))}</b></div>
        <div><span>Tasse</span><b>${imposta > 0 ? "−" + eur0(imposta) : "—"}</b></div>
      </div></div></section>`;

  /* anno per anno */
  const maxA = Math.max(0.0001, ...A.anni.map(y => Math.abs(y.totale)));
  const anniH = A.anni.length ? `<section class="sez"><div class="sez-t"><b>Anno per anno</b><span>prezzo + dividendi</span></div><div class="carta">
      ${A.anni.map((y, i) => {
        const corrente = y.anno === String(new Date().getFullYear());
        const parz = y.da && y.da.slice(5,7) !== "01" ? "da " + MESI3N[+y.da.slice(5,7)-1] : corrente ? "da inizio anno" : "anno intero";
        const w = Math.min(100, Math.abs(y.totale) / maxA * 100);
        return `<div class="tit-anno">
          <div class="h"><b>${y.anno}</b><small>${parz}</small><span class="${cl(y.totale)}-t">${pcs(y.totale)}</span></div>
          <div class="tit-trk"><i class="${cl(y.totale)}" style="width:${w.toFixed(1)}%;animation-delay:${i*70}ms"></i></div>
          <div class="f"><span>prezzo <b>${pcs(y.prezzo)}</b></span><span>dividendi <b>${y.div ? eur(y.div) + " · " + pcs(y.resa) : "—"}</b></span><span><b class="${cl(y.eur)}-t">${segno(y.eur)}</b></span></div>
        </div>`;
      }).join("")}</div></section>` : ``;

  /* andamento mensile */
  const R = A.righe;
  const mesiH = R.length >= 2 ? `<section class="sez"><div class="sez-t"><b>Andamento mensile</b><span>${mCorto(R[0].m)} – ${mCorto(R[R.length-1].m)}</span></div><div class="carta">
      <div class="seg" id="titGrSeg" style="margin-bottom:12px">${[["valore","Valore"],["mesi","Mese per mese"]].map(x =>
        `<button class="${x[0]===titGraf?"on":""}" data-g="${x[0]}">${x[1]}</button>`).join("")}</div>
      <div class="cbox" style="height:190px"><canvas id="cvTit" role="img" aria-label="Andamento mensile di ${esc(t.nome)}"></canvas></div>
      ${grigliaMesi(R)}
    </div></section>` : ``;

  /* dividendi */
  const D = t.div || [];
  let divH = ``;
  if(D.length){
    const perAnno = {};
    D.forEach(d => { const a = d.d.slice(0,4); perAnno[a] = (perAnno[a]||0) + d.n; });
    const anniD = Object.keys(perAnno).sort().reverse();
    const vis = titDivTutti ? D : D.slice(0, 5);
    divH = `<section class="sez"><div class="sez-t"><b>Dividendi</b><span>${D.length} incass${D.length === 1 ? "o" : "i"} · netti</span></div><div class="carta">
      <div class="tit-dvtot"><b>${eur(D.reduce((s,d)=>s+d.n,0))}</b>
        <div class="tit-dvanni">${anniD.map(a => `<span><small>${a}</small>${eur(perAnno[a])}</span>`).join("")}</div></div>
      <div class="tit-dvl">${vis.map(d => `<div><span class="ms">payments</span><span class="d">${dataLunga(d.d)}</span><b>+${eur(d.n)}</b></div>`).join("")}</div>
      ${D.length > 5 ? `<button class="btn testo rip tit-piu" id="titDivPiu">${titDivTutti ? "Mostra meno" : "Mostra tutti"}</button>` : ``}
    </div></section>`;
  }

  $("titBody").innerHTML = hero + rend + resaCarta(t) + vendi + anniH + mesiH + divH;

  if($("titGrSeg")) $("titGrSeg").onclick = e => {
    const b = e.target.closest("[data-g]"); if(!b || b.dataset.g === titGraf) return;
    titGraf = b.dataset.g;
    [...$("titGrSeg").children].forEach(c => c.classList.toggle("on", c.dataset.g === titGraf));
    graficoTitolo(t, R);
  };
  if($("titDivPiu")) $("titDivPiu").onclick = () => { titDivTutti = !titDivTutti; renderTitolo(t); };
  graficoTitolo(t, R);
}

function grigliaMesi(R){
  const anni = {};
  R.forEach((x, i) => { if(i === 0) return; (anni[x.m.slice(0,4)] = anni[x.m.slice(0,4)] || {})[+x.m.slice(5,7)] = x; });
  const lista = Object.keys(anni).sort().reverse();
  const tutti = R.map(x => x.r).filter(r => r != null);
  const max = Math.max(0.02, ...tutti.map(Math.abs));
  const cella = (x, n) => {
    if(!x || x.r == null) return `<div class="vuota"><small>${MESI1[n-1]}</small><span>·</span></div>`;
    const a = Math.min(1, Math.abs(x.r) / max), c = x.r >= 0 ? "up" : "down";
    return `<div class="${c}" style="--a:${(0.14 + a*0.62).toFixed(2)}" title="${mLungo(x.m)}"><small>${MESI1[n-1]}</small>
      <span>${(x.r >= 0 ? "+" : "−") + Math.abs(x.r*100).toFixed(1).replace(".",",")}</span>${x.div ? `<i></i>` : ``}</div>`;
  };
  return `<div class="tit-gr">${lista.map(a => `<div class="tit-gra"><b>${a}</b>
      <div class="tit-grm">${Array.from({length:12}, (_, k) => cella(anni[a][k+1], k+1)).join("")}</div></div>`).join("")}
    <div class="tit-grleg"><span><i class="up"></i>in salita</span><span><i class="down"></i>in discesa</span><span><i class="dv"></i>dividendo</span></div></div>`;
}

function graficoTitolo(t, R){
  if(!$("cvTit") || !chartDefaults()) return;
  if(chTit) chTit.destroy();
  const lab = R.map(x => mCorto(x.m));
  if(titGraf === "valore"){
    const tinta = P.primario, n = R.length;
    chTit = new Chart($("cvTit"), {type:"line",
      data:{labels:lab, datasets:[{data:R.map(x => x.v), borderColor:tinta, borderWidth:2.5, tension:.3,
        pointRadius:c => c.dataIndex === n-1 ? 4 : R[c.dataIndex].div ? 3 : 0,
        pointBackgroundColor:c => R[c.dataIndex].div && c.dataIndex !== n-1 ? P.bene : tinta,
        pointBorderColor:P.superficie, pointBorderWidth:2, pointHoverRadius:5,
        fill:true, backgroundColor:c => sfuma(c.chart.ctx, c.chart.chartArea, tinta)}]},
      options:{maintainAspectRatio:false, interaction:{mode:"index", intersect:false}, layout:{padding:{top:8,right:6}},
        plugins:{legend:{display:false}, tooltip:{...tip(), callbacks:{
          title:x => mLungo(R[x[0].dataIndex].m),
          label:c => { const x = R[c.dataIndex]; return eur0(x.v) + (x.q ? "  ·  " + x.q.toLocaleString("it-IT") + " quote" : ""); },
          afterLabel:c => { const x = R[c.dataIndex]; return [x.r != null ? "mese " + pcs(x.r) : "", x.div ? "dividendo +" + eur(x.div) : ""].filter(Boolean).join("  ·  "); }}}},
        scales:{x:{grid:{display:false}, border:{display:false}, ticks:{maxTicksLimit:5, padding:6, maxRotation:0}},
          y:{grid:grid(), border:{display:false}, grace:"8%", position:"right",
            ticks:{padding:6, maxTicksLimit:4, callback:v => v >= 1000 ? (v/1000).toLocaleString("it-IT",{maximumFractionDigits:1}) + "k" : Math.round(v)}}}}});
  } else {
    const dati = R.slice(1), ultimo = dati.length - 1;
    chTit = new Chart($("cvTit"), {type:"bar",
      data:{labels:lab.slice(1), datasets:[{data:dati.map(x => x.r == null ? null : x.r*100),
        backgroundColor:dati.map((x, i) => (x.r >= 0 ? P.bene : P.male) + (i === ultimo ? "" : "B3")),
        borderRadius:4, borderSkipped:false, maxBarThickness:18}]},
      options:{maintainAspectRatio:false, layout:{padding:{top:6,right:6}},
        plugins:{legend:{display:false}, tooltip:{...tip(), callbacks:{
          title:x => mLungo(dati[x[0].dataIndex].m),
          label:c => { const x = dati[c.dataIndex]; return x.r == null ? "—" : pcs(x.r) + (x.g != null ? "  ·  " + segno(x.g) : ""); },
          afterLabel:c => { const x = dati[c.dataIndex]; return x.div ? "dividendo +" + eur(x.div) : ""; }}}},
        scales:{x:{grid:{display:false}, border:{display:false}, ticks:{maxTicksLimit:6, maxRotation:0, padding:4}},
          y:{grid:grid(), border:{display:false}, position:"right", grace:"12%",
            ticks:{padding:6, maxTicksLimit:5, callback:v => v.toLocaleString("it-IT",{maximumFractionDigits:1}) + "%"}}}}});
  }
}

/* ── collegamenti ── */
$("portbody").addEventListener("click", e => {
  const r = e.target.closest("[data-tit]"); if(!r) return;
  apriTitolo(r.dataset.tit);
});
$("portbody").addEventListener("keydown", e => {
  if(e.key !== "Enter" && e.key !== " ") return;
  const r = e.target.closest("[data-tit]"); if(!r) return;
  e.preventDefault(); apriTitolo(r.dataset.tit);
});
$("titX").onclick = () => chiudiTitolo();
$("titSh").addEventListener("click", e => { if(e.target === $("titSh")) chiudiTitolo(); });
window.addEventListener("popstate", () => chiudiTitolo(true));
document.addEventListener("keydown", e => { if(e.key === "Escape") chiudiTitolo(); });
