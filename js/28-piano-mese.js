/* ══════════ PIANO DEL MESE, PAC VERO E MEMORIA DEI CONSIGLI ══════════
   · Il PAC vero: quali ETF, quante quote e che giorno. Lo scrivi tu una volta
     (riquadro «Il tuo PAC») e resta sul telefono. Da lì vengono la data e
     l'importo della prossima rata, la rata già pronta in «Compra» e i consigli.
   · Il piano del mese: un solo consiglio su cosa comprare, deciso una volta e
     fermo fino al mese dopo. Cambia prima solo se cambi il PAC, se la riserva
     si svuota, se il calo supera il 10% o se una voce va sopra obiettivo.
   · La memoria: una foto al giorno dei pesi (per accorgersi di cosa è cambiato)
     e, per ogni consiglio, se poi l'hai seguito. */

/* ── PAC vero ── */
function pacMio(){ const p = typeof piano !== "undefined" && piano.pac; return p && p.voci && p.voci.length ? p : null; }
function pacPrezzato(P){
  const L = port && port.posizioni ? port.posizioni.lista : [];
  return P.voci.map(v => { const p = L.find(x => x.nome === v.n); return { n:v.n, q:v.q, ticker:p ? p.ticker : "", pr:p && p.quote > 0 ? p.valore / p.quote : 0 }; });
}
const pacTot = P => pacPrezzato(P).reduce((t, v) => t + v.q * v.pr, 0);
const rataPacStimata = rataPac;
rataPac = function(){ const P = pacMio(), t = P ? pacTot(P) : 0; return t > 0 ? t : rataPacStimata(); };
const prossimaRataStimata = prossimaRata;
prossimaRata = function(){
  const P = pacMio(); if(!P || !(P.g >= 1)) return prossimaRataStimata();
  const R = sch ? ratePac() : [], u = R[R.length-1]; let k = oggiK();
  if(u && kDaM(u.d) >= k) k = kDaM(u.d) + 1;
  while(giornoIn(k, P.g) < oggiData()) k++;
  return { d:giornoIn(k, P.g), k:k, g:P.g, tot:rataPac() };
};

/* ── confronto del PAC con gli obiettivi ──
   Va bene se non compra voci sopra obiettivo e divide più o meno come serve
   (scarto sotto il 15% della rata). Altrimenti: una mossa sola, da qui a lì. */
function giudicaPac(C, P){
  const V = pacPrezzato(P).filter(v => v.pr > 0).map(v => Object.assign(v, { g:consGruppo(v.n, v.ticker, "ETF") })), ok = { tipo:"ok", L:P.voci };
  const tot = V.reduce((t, v) => t + v.q * v.pr, 0); if(!(tot > 0) || !C.voci.length) return ok;
  const libere = C.voci.filter(v => v.str && v.g !== "bond" && v.g !== "az" && !v.su), serve = libere.filter(v => v.manca > 0), tm = serve.reduce((t, v) => t + v.manca, 0);
  const euro = g => V.filter(v => v.g === g).reduce((t, v) => t + v.q * v.pr, 0);
  const fuori = V.filter(v => { const x = C.voce(v.g); return x && x.su; });
  const S = serve.map(v => ({ v:v, d:tot * v.manca / tm - euro(v.g) })).sort((x, y) => y.d - x.d);
  const a = S[0] && (S[0].d > 0 || fuori.length) ? S[0] : fuori.length && libere[0] ? { v:libere[0], d:tot } : null;
  if(!a) return ok;
  const scarto = Math.max(0, a.d / tot), verso = V.filter(v => v.g === a.v.g).sort((x, y) => y.q * y.pr - x.q * x.pr)[0] || { n:a.v.str.nome, pr:a.v.str.pr };
  const m = {}; P.voci.forEach(v => { m[v.n] = v.q; });
  let togli, b;
  if(fuori.length){ togli = fuori.map(v => ({ n:v.n, q:v.q })); b = Math.max(1, Math.floor(fuori.reduce((t, v) => t + v.q * v.pr, 0) / verso.pr + .3)); }
  else {
    const da = V.filter(v => v.g !== a.v.g && v.q > 1).map(v => { const s = S.find(x => x.v.g === v.g); return { v:v, d:s ? s.d : -euro(v.g) }; }).sort((x, y) => x.d - y.d || y.v.q * y.v.pr - x.v.q * x.v.pr).map(x => x.v)[0];
    if(!da) return Object.assign({ scarto:scarto }, ok);
    b = Math.max(1, Math.floor(Math.min(a.d, da.q * da.pr * .8) / verso.pr + .3)); togli = [{ n:da.n, q:Math.min(da.q - 1, Math.max(1, Math.round(b * verso.pr / da.pr))) }];
  }
  togli.forEach(r => { m[r.n] -= r.q; }); m[verso.n] = (m[verso.n] || 0) + b;
  const mossa = { togli:togli, metti:{ n:verso.n, q:b } };
  return fuori.length || scarto > .15 ? { tipo:"sposta", mossa:mossa, fuori:!!fuori.length, scarto:scarto, L:Object.keys(m).filter(n => m[n] > 0).map(n => ({ n:n, q:m[n] })) }
    : { tipo:"ok", L:P.voci, scarto:scarto, mossa:scarto > .08 ? mossa : null };
}

/* ── il piano, fermo per tutto il mese ── */
function pianoMese(C){
  const M = consMem, P = pacMio(), firma = JSON.stringify([P && P.voci, C.stop, C.calo >= .1, C.sopra.filter(v => v.g !== "az").map(v => v.g).sort()]);
  let x = M.piano;
  if(!x || x.k !== C.K || x.firma !== firma){
    // rata già fatta: il piano del mese non si riscrive a cose fatte
    if(!(x && x.k === C.K && C.fatta && JSON.stringify(P && P.voci) === JSON.stringify(x.pac))){
      const G = C.stop ? { tipo:"stop", L:[] } : P ? giudicaPac(C, P) : { tipo:"proposta", L:quoteDa(C, C.rata).map(r => ({ n:r.n, q:r.q })) };
      const nuovo = { k:C.K, firma:firma, pac:P && P.voci, tipo:G.tipo, mossa:G.mossa || null, fuori:!!G.fuori, scarto:G.scarto || 0, L:G.L };
      if(x && x.k !== C.K){ (M.storia = M.storia || {})[x.k] = { L:x.L, tipo:x.tipo }; Object.keys(M.storia).forEach(k => { if(+k < C.K - 12) delete M.storia[k]; }); }
      // con dati vecchi o a metà si mostra, ma non si fissa
      if(!vecchi.port && tit && sch && (nuovo.L.length || G.tipo === "stop")){ M.piano = nuovo; salvaCons(); }
      x = nuovo;
    }
  }
  return x;
}
const comprateIn = (C, n, k) => C.acq.filter(a => a.k === k && a.n === n).reduce((t, a) => t + a.q, 0);
function statoPiano(C){
  const x = C.pm; if(!x) return null;
  const R = x.L.map(r => { const p = C.p(r.n); return { n:r.n, q:r.q, pr:p ? p.pr : 0, fatte:comprateIn(C, r.n, C.K) }; });
  const resta = R.map(r => ({ n:r.n, q:Math.max(0, r.q - r.fatte), pr:r.pr })).filter(r => r.q > 1e-6);
  const s = x.tipo === "stop" ? "stop" : !R.length ? "vuoto" : C.fatta || !resta.length ? "fatto" : resta.reduce((t, r) => t + r.q * r.pr, 0) < R.reduce((t, r) => t + r.q * r.pr, 0) - 1 ? "parte" : "fare";
  return { s:s, R:R, resta:resta, eur:R.reduce((t, r) => t + r.q * r.pr, 0), restaEur:resta.reduce((t, r) => t + r.q * r.pr, 0) };
}
function testoPiano(C){
  const x = C.pm, S = C.sp; if(!x || !S || S.s === "vuoto") return null;
  const mese = MESI[C.mese-1].toLowerCase(), data = C.pross ? C.pross.d.getDate() + " " + MESI[C.pross.d.getMonth()].toLowerCase() : "";
  const quando = C.pross ? (C.fra === 0 ? " La rata è oggi." : C.fra === 1 ? " La rata è domani." : ` Rata ${/^(8|11) /.test(data) ? "l'" : "il "}${data}.`) : "";
  if(S.s === "stop") return { ic:"savings", su:true, t:"Rata in pausa: prima la riserva", d:`La liquidità è ${eur0(C.B.liq)} e la riserva ${eur0(C.B.fisso)}. Si riparte da sola quando risale.` };
  if(S.s === "fatto"){ const i = C.K % 3; return { ic:"check_circle", ok:true, t:["Tutto a posto", "Mese sistemato", "Hai già fatto la tua parte"][i],
    d:`La rata di ${mese} è fatta: non c'è altro da comprare.${data ? ` Ci si rivede ${/^(8|11) /.test(data) ? "l'" : "il "}${data}.` : ""}` }; }
  if(S.s === "parte") return { ic:"timelapse", t:`Mancano ${cPiano(S.resta)}`, d:`Il resto del piano di ${mese} è già comprato. Servono circa ${eur0(S.restaEur)}.` };
  if(x.tipo === "sposta"){ const m = x.mossa; return { ic:"swap_horiz", t:`Una modifica al PAC: togli ${cPiano(m.togli)}, aggiungi ${cPiano([m.metti])}`,
    d:`${x.fuori ? "Quello che togli è in una voce già sopra obiettivo." : "Così la rata va di più dove manca."} Diventa ${cPiano(x.L)}, circa ${eur0(S.eur)}.` }; }
  if(x.tipo === "ok") return { ic:"verified", ok:true, t:`Il tuo PAC va bene così: ${cPiano(x.L)}`, d:`Circa ${eur0(S.eur)}, sulle voci giuste.${quando}` };
  return { ic:"shopping_bag", t:cMaiu(cPiano(x.L)), d:`Circa ${eur0(S.eur)}, dove manca di più. È una proposta: scrivi il tuo PAC vero e ti dico se va già bene.` };
}
function pianoHtml(C){
  const x = testoPiano(C); if(!x) return "";
  const B = pacMio() || C.sp.s === "stop" ? ["piano", "checklist", "Vedi il piano"] : ["pacmod", "edit", "Scrivi il tuo PAC"];
  return `<div class="cons-r"><span class="cons-ic${x.su ? " su" : x.ok ? " ok" : ""}"><span class="ms f" aria-hidden="true">${x.ic}</span></span>
    <div class="cons-tx"><b>${articoli(x.t)}</b><p>${articoli(x.d)}</p><button type="button" class="cons-az rip" data-piano="${B[0]}"><span class="ms" aria-hidden="true">${B[1]}</span>${B[2]}</button></div></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-piano]"); if(!b) return; vibra("tap");
  if(b.dataset.piano === "pacmod") apriPacMio(); else apriPianoMese();
});

/* ── riquadro «Il piano del mese» ── */
function apriPianoMese(){
  apriScheda({ testa: () => ({ icona:"checklist", colore:"var(--pri)", nome:"Il piano di " + MESI[new Date().getMonth()].toLowerCase(), sub:"Fermo fino al mese prossimo" }), corpo:renderPianoMese });
}
function renderPianoMese(box){
  const C = quadro(), S = C && C.sp; if(!S){ box.innerHTML = vuotoSch("Apri prima il Portafoglio."); return; }
  const T = testoPiano(C), fatteTot = S.R.reduce((t, r) => t + Math.min(r.fatte, r.q) * r.pr, 0), q = S.eur ? fatteTot / S.eur : 0;
  const riga = (n, v) => `<div class="tit-r"><span class="nm">${n}</span><span class="vl">${v}</span></div>`;
  const quote = S.R.length ? `<section class="sez"><div class="sez-t"><b>Quote</b><span>comprate su previste</span></div><div class="carta">${S.R.map(r => { const p = C.p(r.n) || { nome:r.n, ticker:"" };
    return `<div class="crow">${avatar({ nome:p.nome, ticker:p.ticker, tipo:"ETF" }).replace('class="pf-av', 'class="pf-av sm')}<div class="nm"><b>${cN(r.n)}</b><small>${eur0(r.q * r.pr)} ai prezzi di oggi</small>
      <div class="tit-trk qt-trk"><i style="width:${Math.min(100, r.fatte / r.q * 100).toFixed(1)}%;background:var(--good)"></i></div></div><div class="vl"><b>${qtN(r.fatte)}/${qtN(r.q)}</b></div></div>`; }).join("")}</div></section>` : "";
  const perche = C.voci.filter(v => v.g !== "bond").length ? `<section class="sez"><div class="sez-t"><b>Perché queste</b><span>peso oggi · obiettivo</span></div><div class="carta">
    ${C.voci.filter(v => v.g !== "bond").map(v => `<div class="tit-r"><i class="pf-dot" style="background:${v.giu ? "var(--warn)" : v.su ? "var(--ink-3)" : "var(--good)"}"></i><span class="nm"><b class="sc-voce">${esc(v.et)}</b> · ${v.giu ? "indietro" : v.su ? "sopra, non serve" : "in linea"}</span><span class="vl">${pc1(v.peso)}</span><span class="pc">${pcb(v.quota)}%</span></div>`).join("")}</div></section>` : "";
  const N = consConti(), M = consMem.storia || {}, mesi = Object.keys(M).map(Number).filter(k => M[k].L.length).sort((x, y) => y - x).slice(0, 6);
  const memoria = `<section class="sez"><div class="sez-t"><b>Consigli seguiti</b><span>si impara col tempo</span></div><div class="carta">
    ${N.si + N.no ? riga("Seguiti", N.si) + riga("Non seguiti", N.no) : ""}${N.aperti ? riga("In attesa", N.aperti) : ""}${N.nascosti ? riga("Nascosti da te", N.nascosti) : ""}
    <div class="cnota"${N.si + N.no + N.aperti + N.nascosti ? "" : ` style="margin-top:0"`}>Contano solo quelli che si possono controllare: compra questo, oppure non aggiungere quello. Dopo tre settimane guardo i tuoi acquisti: quelli che ignori escono più di rado, tranne gli urgenti.</div></div></section>`;
  const storia = mesi.length ? `<section class="sez"><div class="sez-t"><b>Mesi prima</b><span>piano e acquisti</span></div><div class="carta">${mesi.map(k => { const L = M[k].L, ok = L.every(r => comprateIn(C, r.n, k) >= r.q - 1e-6), n = L.reduce((t, r) => t + Math.min(r.q, comprateIn(C, r.n, k)), 0);
    return `<div class="tit-r"><span class="nm"><b class="sc-voce">${cMaiu(nomeMeseK(k))}</b> · ${cPiano(L)}</span><span class="vl ${ok ? "up-t" : ""}">${ok ? "fatto" : qtN(n) + "/" + qtN(L.reduce((t, r) => t + r.q, 0))}</span></div>`; }).join("")}</div></section>` : "";
  box.innerHTML = `<div class="inch tit-hero"><div class="inch-sopra"><span>${S.s === "fatto" ? "Fatto" : S.s === "stop" ? "In pausa" : "Da comprare"}</span><span>${C.pross ? "rata " + C.pross.d.getDate() + " " + MESI3[C.pross.d.getMonth()] : ""}</span></div>
      <div class="inch-big">${eur0(S.s === "parte" ? S.restaEur : S.eur)}</div>${S.R.length ? `<div class="inch-bar"><i class="${q >= .999 ? "good" : ""}" style="width:${Math.min(100, q * 100).toFixed(1)}%"></i></div>` : ``}
      <div class="inch-righe"><span>${T ? articoli(T.t) : ""}</span></div></div>
    <div class="qt-az"><button type="button" class="cta rip" data-sc="rata"><span class="ms">autorenew</span><span>Registra la rata</span></button><button type="button" class="btn tenue rip" data-piano="pacmod"><span class="ms">edit</span>Il tuo PAC</button></div>
    ${quote}${perche}${memoria}${storia}`;
}

/* ── riquadro «Il tuo PAC» ── */
function apriPacMio(){
  const P = pacMio(), R = sch ? ratePac() : [], u = R[R.length-1], q = {};
  (P ? P.voci : u ? u.righe.map(r => ({ n:r.titolo, q:r.q })) : []).forEach(v => { q[v.n] = (q[v.n] || 0) + v.q; });
  const pr = prossimaRataStimata(); let giorno = P ? P.g : pr ? pr.g : "";
  apriScheda({ testa: () => ({ icona:"tune", colore:"var(--pri)", nome:"Il tuo PAC", sub:"Com'è impostato su Fineco" }), corpo: box => {
    const L = (port && port.posizioni ? port.posizioni.lista : []).filter(p => /etf|obblig/i.test(p.tipo) && p.quote > 0).sort((x, y) => (q[y.nome] || 0) - (q[x.nome] || 0) || y.valore - x.valore);
    box.innerHTML = `<div class="inch tit-hero"><div class="inch-sopra"><span>Ogni rata</span><span>ai prezzi di oggi</span></div><div class="inch-big" id="pacTot"></div></div>
      <section class="sez"><div class="sez-t"><b>Quote per rata</b></div><div class="carta">${L.map(p => `<div class="crow">${avatar(p).replace('class="pf-av', 'class="pf-av sm')}<div class="nm"><b>${cN(p.nome)}</b><small>${eur(p.valore / p.quote)} l'una</small></div>
        <div class="pac-st" data-n="${esc(p.nome)}"><button type="button" data-v="-1" aria-label="Una in meno di ${esc(p.nome)}"><span class="ms">remove</span></button><b aria-live="polite">${q[p.nome] || 0}</b><button type="button" data-v="1" aria-label="Una in più di ${esc(p.nome)}"><span class="ms">add</span></button></div></div>`).join("")}</div></section>
      <section class="sez"><div class="carta pn-form"><label class="pn-c"><span class="pn-et">Giorno della rata</span><span class="pn-in"><input type="text" inputmode="numeric" id="pacG" value="${giorno}" autocomplete="off"><i>del mese</i></span><small>quello in cui Fineco compra: l'app lo usa per la data della prossima rata</small></label></div></section>
      <button type="button" class="cta rip sc-largo" id="pacSalva" style="margin-top:14px"><span class="ms">check</span><span>Salva il PAC</span></button>
      ${P ? `<button type="button" class="btn testo rip sc-largo" id="pacVia" style="margin-top:6px">Torna a dedurlo dall'ultima rata</button>` : ``}
      <div class="cnota">Resta su questo telefono e non cambia niente su Fineco: se modifichi il piano lì, aggiornalo anche qui.</div>`;
    const conto = () => { $("pacTot").textContent = eur0(L.reduce((t, p) => t + (q[p.nome] || 0) * p.valore / p.quote, 0)); };
    conto();
    box.querySelectorAll(".pac-st").forEach(s => { s.onclick = e => { const b = e.target.closest("[data-v]"); if(!b) return; const n = s.dataset.n; q[n] = Math.max(0, (q[n] || 0) + Number(b.dataset.v)); s.querySelector("b").textContent = q[n]; vibra("tap"); conto(); }; });
    const finito = () => { delete piano.rata; salvaPiano(); consMemo = null; prep[PG_PORT] = prep[PG_WEALTH] = null;
      chiudiScheda(() => { if(vista === "port"){ if(pagPort === PG_PORT) sicuro(renderPortafoglio); else sicuro(disegnaPiano); } sicuro(renderQuote); sicuro(renderQuota); sicuro(renderInArrivo); sicuro(acqDaRata); }); };
    $("pacG").oninput = () => { giorno = $("pacG").value; };
    $("pacSalva").onclick = () => {
      const voci = L.filter(p => q[p.nome] > 0).map(p => ({ n:p.nome, q:q[p.nome] })), g = parseInt(giorno, 10);
      if(!voci.length) return toast("Metti almeno una quota", true);
      if(!(g >= 1 && g <= 31)) return toast("Scrivi il giorno, da 1 a 31", true);
      piano.pac = { voci:voci, g:g, dal:giornoDi(oggiMs()), tot:Math.round(L.reduce((t, p) => t + (q[p.nome] || 0) * p.valore / p.quote, 0)) };
      vibra("ok"); finito(); toast("PAC salvato");
    };
    if($("pacVia")) $("pacVia").onclick = () => { delete piano.pac; finito(); };
  } });
}

/* ══════════ memoria ══════════ */
/* una foto al giorno, solo con i dati freschi del foglio */
function fotografa(C){
  if(vecchi.port || !tit) return; const g = consGiorno(), F = consMem.foto = (consMem.foto || []).filter(f => g - f.g <= 100 && f.g !== g), pesi = {};
  C.voci.forEach(v => { pesi[v.g] = [Math.round(v.peso * 1e4) / 1e4, v.giu ? -1 : v.su ? 1 : 0]; });
  F.push({ g:g, tot:Math.round(C.tot), patr:Math.round(C.patr), liq:C.B.liq == null ? null : Math.round(C.B.liq), calo:C.calo == null ? null : Math.round(C.calo * 1e4) / 1e4, pesi:pesi });
}
/* la foto più recente di almeno «da» giorni fa e non più vecchia di «a» */
const fotoDi = (da, a) => { const g = consGiorno(); return (consMem.foto || []).filter(f => g - f.g >= da && g - f.g <= a).pop() || null; };

/* consigli controllabili: {compra:[titoli]} oppure {evita:[voci]} */
function consSegna(x){
  const seg = x.az && x.az[0] === "prep" ? { c:x.az[1].map(r => r.n) } : x.no ? { e:[].concat(x.no) } : null; if(!seg) return;
  const L = consMem.log = consMem.log || {}; if(!L[x.id]) L[x.id] = Object.assign({ d:giornoDi(oggiMs()) }, seg);
}
const CONS_ESITO = 21;
function consVerifica(C){
  const L = consMem.log || {}, E = consMem.esiti = consMem.esiti || {}; if(!sch || !C.acq.length) return;
  Object.keys(L).forEach(id => { const x = L[id], giorni = (oggiMs() - giornoMs(x.d)) / 864e5, e = E[id] = E[id] || { s:0, n:0 };
    const dopo = C.acq.filter(a => a.d >= x.d);
    if(x.c){ if(dopo.some(a => x.c.indexOf(a.n) >= 0)){ e.s++; delete L[id]; } else if(giorni >= CONS_ESITO){ e.n++; delete L[id]; } }
    else { const g = a => a.t === "az" ? "az" : consGruppo(a.n, a.tk, a.t === "az" ? "Azioni" : "ETF"); if(dopo.some(a => x.e.indexOf(g(a)) >= 0 || x.e.indexOf(a.n) >= 0)){ e.n++; delete L[id]; } else if(giorni >= CONS_ESITO){ e.s++; delete L[id]; } } });
}
function consConti(){ const E = consMem.esiti || {}, g = consGiorno(); return { si:Object.values(E).reduce((t, e) => t + e.s, 0), no:Object.values(E).reduce((t, e) => t + e.n, 0), aperti:Object.keys(consMem.log || {}).length, nascosti:Object.keys(consMem.no).filter(k => consMem.no[k] > g).length }; }
/* quanto pesa l'esperienza: da −24 a +10 punti */
function consStima(id){ const e = (consMem.esiti || {})[id], x = (consMem.scarti || {})[id] || 0; return Math.max(-24, Math.min(10, (e ? e.s * 4 - e.n * 8 : 0) - x * 8)); }

/* ── si aggiunge al quadro ── */
function quadroPiu(C){
  const prova = (f, v) => { try{ const x = f(); return x == null ? v : x; }catch(e){ return v; } };
  C.pac = pacMio(); C.pm = prova(() => pianoMese(C), null); C.sp = prova(() => statoPiano(C), null);
  // da qui in poi «il piano» è quello fisso: tutte le regole parlano delle stesse quote
  if(C.pm && C.sp){ const R = C.sp.s === "fatto" || C.sp.s === "stop" ? [] : C.sp.resta.map(r => { const p = C.p(r.n); return { n:r.n, q:r.q, pr:r.pr, v:p && C.voce(p.g) }; }).filter(r => r.v && !r.v.su); R.resto = C.pac ? 0 : C.piano.resto; R.spesa = C.sp.restaEur; C.piano = R; }
  prova(() => consVerifica(C)); prova(() => fotografa(C));
  C.f7 = fotoDi(5, 12); C.f30 = fotoDi(20, 45);
  C.sett = C.f7 && C.f7.tot > 0 ? prova(() => { const dal = giornoDi(oggiMs() - (consGiorno() - C.f7.g) * 864e5), n = C.acq.filter(a => a.d > dal).reduce((t, a) => t + a.e, 0); return (C.tot - C.f7.tot - n) / C.f7.tot; }, null) : null;
  C.caloMax = (consMem.foto || []).slice(-60).reduce((m, f) => Math.max(m, f.calo || 0), 0);
  const o = port.posizioni.totali && port.posizioni.totali.varOggi; C.oggiV = o != null && C.tot - o > 0 ? o / (C.tot - o) : null; C.oggiE = o || 0;
  const qui = C.S.find(x => x.k === C.K); C.rMese = qui && qui.r != null ? qui.r : null;
  C.pos.forEach(p => { const T = prova(() => datiTit(p.nome), null), M = T ? (T.mesi || []).filter(x => x.pe > 0) : []; p.m3 = M.length >= 4 ? p.pr / M[M.length-4].pe - 1 : null; p.m12 = M.length >= 13 ? p.pr / M[M.length-13].pe - 1 : null;
    const O = T && T.ops || []; p.primo = O.length ? O[0].d : null; p.div12 = ((sch && sch.dividendi) || []).filter(x => x[1] === p.nome && oggiMs() - giornoMs(x[0]) < 365 * 864e5).reduce((t, x) => t + x[2], 0); });
  C.azV = C.pos.filter(p => p.g === "az").reduce((t, p) => t + p.v, 0);
  C.abb = prova(() => abbonamenti().filter(x => x.tipo === "mensile").reduce((t, x) => t + x.ult.v, 0), 0);
  C.arriv = ((sch && sch.dividendi) || []).filter(x => { const n = (oggiMs() - giornoMs(x[0])) / 864e5; return n >= 0 && n <= 4; }).map(x => ({ nome:x[1], n:x[2] })).sort((x, y) => y.n - x.n);
  C.spese6 = prova(() => perMese(righeSch(), C.K - 6, C.K - 1), []);
  const d = C.etf ? C.etf.pr : 0; C.inQ = e => d ? qtN(Math.round(e / d * 10) / 10) + " " + qtParola(Math.round(e / d * 10) / 10) + " di " + cN(C.etf.nome) : eur0(e);
  return C;
}
