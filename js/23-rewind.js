/* ══════════ REWIND · l'anno degli investimenti in poche schermate ══════════
   Si apre dal Portafoglio, a tutto schermo: tocca a destra per andare avanti,
   a sinistra per tornare, tieni premuto per fermare.
   Vale per ogni anno presente nella scheda «Storico»: gli anni nuovi compaiono
   da soli. L'anno in corso si apre da dicembre (con i dati «finora»).
   · mesi, versamenti, patrimonio: tit.storia (storiaMesi in 17-rendimento.js);
   · punto più basso: indiceGiorni e discese (22-statistiche.js);
   · titoli: operazioni vere, stessi conti di «Anno per anno» nella scheda del
     titolo; quelli venduti arrivano da Titoli.gs (chiusi[].ops, vendite). */
let rw = null;                       // rewind aperto: { a, S:[schermate], i, … }
const RW_DURATA = 9000;
const rwFermo = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

/* ── anni disponibili, dal più recente ── */
function anniRewind(){
  const M = storiaMesi(); if(M.length < 2) return [];
  const o = new Date(), corr = o.getFullYear();
  return [...new Set(M.slice(1).map(x => +x.m.slice(0,4)))]
    .filter(a => a < corr || (a === corr && o.getMonth() === 11)).sort((x, y) => y - x);
}

/* ── conti dell'anno ── */
function titoliAnno(a){
  const anno = String(a), out = [], C = (tit && tit.chiusi) || [], V = (tit && tit.vendite) || [];
  const metti = (nome, x, t) => { if(x && isFinite(x.eur) && Math.abs(x.eur) >= .5) out.push({ nome:nome, eur:x.eur, tot:x.totale, t:t }); };
  ((tit && tit.titoli) || []).forEach(t => metti(t.nome, analisiTitolo(t).anni.find(y => y.anno === anno), t));
  C.forEach(c => {
    const t = { nome:c.nome, tipo:c.tipo || "", ticker:"", quote:0, valore:0, ops:c.ops || [], div:c.div || [] };
    if(!t.ops.length || !operazioniVere(t)) return;
    metti(c.nome, anniVeri(t, t.ops, c.fine || []).find(y => y.anno === anno), t);
  });
  // nomi di cui c'è solo la vendita (certificati a leva): vale il risultato scritto in «Vendite»
  const conAcquisti = {};
  C.concat((tit && tit.titoli) || []).forEach(c => { if((c.ops || []).some(o => o.q > 0)) conAcquisti[c.nome] = true; });
  const soli = {};
  V.forEach(v => { if(v[0].slice(0,4) === anno && !conAcquisti[v[1]]) soli[v[1]] = (soli[v[1]] || 0) + v[3]; });
  Object.keys(soli).forEach(n => metti(n, { eur:soli[n], totale:null }, { nome:n, tipo:"", ticker:"" }));
  return out.sort((x, y) => y.eur - x.eur);
}
function datiRewind(a){
  const M = storiaMesi(), i0 = M.findIndex(x => +x.m.slice(0,4) === a);
  if(i0 < 0) return null;
  const T = M.filter((x, i) => i >= Math.max(0, i0 - 1) && +x.m.slice(0,4) <= a);
  if(T.length < 2) return null;
  const mesi = T.slice(1), anno = String(a), corr = new Date().getFullYear() === a;
  const so = sommario(T), div = mesi.reduce((s, x, i) => s + divDelMese(x, T[i]), 0), W = serieMondo(T);
  const conR = mesi.filter(x => x.r != null);
  const I = indiceGiorni(M).filter(x => x.d >= fineMese(T[0].m) && x.d <= fineMese(T[T.length-1].m));
  // acquisti veri dell'anno, anche dei titoli venduti dopo
  const acq = [];
  ((tit && tit.titoli) || []).concat((tit && tit.chiusi) || []).forEach(t =>
    (t.ops || []).forEach(o => { if(o.q > 0 && o.d.slice(0,4) === anno) acq.push({ nome:t.nome, d:o.d, e:o.e }); }));
  const perTit = (L, k) => { const p = {}; L.forEach(x => { p[x.nome] = (p[x.nome] || 0) + x[k]; });
    return Object.keys(p).map(n => ({ nome:n, v:p[n] })).sort((x, y) => y.v - x.v); };
  const ven = ((tit && tit.vendite) || []).filter(v => v[0].slice(0,4) === anno).map(v => ({ nome:v[1], d:v[0], inc:v[2], v:v[3] }));
  const dv = ((sch && sch.dividendi) || []).filter(x => x[0].slice(0,4) === anno).map(x => ({ d:x[0], nome:x[1], v:x[2] }));
  return { a:a, corr:corr, T:T, mesi:mesi, conR:conR, so:so, div:div, guad:so.mercato + div, W:W, w:W ? W[W.length-1] : null,
    I:I, giu:discese(I).lista[0] || null, tit:titoliAnno(a), completo:!!(tit && tit.vendite),
    acq:acq, acqTit:perTit(acq, "e"), ven:ven, venTit:perTit(ven, "v"), dv:dv, dvTit:perTit(dv, "v"),
    anni:[...new Set(M.slice(1).map(x => x.m.slice(0,4)))].filter(y => +y <= a).slice(-6).map(y => ({ a:y,
      r:M.slice(1).filter(x => x.m.slice(0,4) === y).reduce((p, x) => p * (1 + (x.r || 0)), 1) - 1 })) };
}

/* ── pezzi delle schermate ── */
const rwMese = m => MESI[+m.slice(5,7)-1].toLowerCase();
const rwPunti = x => Math.abs(x * 100).toFixed(1).replace(".", ",");
/* cifra che sale da zero: il testo finale c'è già, l'animazione lo riscrive */
const rwNum = (v, tipo) => `<span class="rw-num" data-v="${v}" data-t="${tipo}">${rwScrivi(v, tipo)}</span>`;
function rwScrivi(v, tipo){ return tipo === "pc" ? pcs(v) : tipo === "seg" ? segno(v) : tipo === "n" ? String(Math.round(v)) : eur0(v); }
const rwTesta = (sopra, grande, sotto) => `<div class="rw-testa"><p class="rw-sopra">${sopra}</p><h2 class="rw-big">${grande}</h2>${sotto ? `<p class="rw-sotto">${sotto}</p>` : ``}</div>`;
function rwAvatar(nome, t){
  const p = port && port.posizioni && port.posizioni.lista.find(x => x.nome === nome);
  return avatar(p || Object.assign({ nome:nome, ticker:"", tipo:"" }, t || {}));
}
const rwNome = n => esc(String(n).replace(/ UCITS ETF$/i, "").replace(/ e warrant$/i, ""));
/* elenco con barre: larghezza = quota del più grande in valore assoluto */
function rwLista(L, val, sub){
  const max = Math.max(...L.map(x => Math.abs(x.v)), .01);
  return `<div class="rw-lista">${L.map((x, i) => `<div class="rw-riga" style="--i:${i}">${rwAvatar(x.nome, x.t)}
    <div class="rw-rt"><b>${rwNome(x.nome)}</b>${sub && sub(x) ? `<small>${sub(x)}</small>` : ``}<i style="width:${Math.max(2, Math.abs(x.v) / max * 100).toFixed(1)}%"></i></div>
    <span>${val(x.v)}</span></div>`).join("")}</div>`;
}
/* linee disegnate a mano in SVG: serie = [{ y:[…], cl }] sullo stesso asse */
function rwLinee(serie, area, et){
  const W = 320, H = 190, tutti = [].concat(...serie.map(s => s.y)), lo = Math.min(0, ...tutti), hi = Math.max(0, ...tutti), k = hi - lo || 1;
  const py = v => 8 + (hi - v) / k * (H - 16);
  const via = s => s.y.map((v, i) => (i ? "L" : "M") + (s.x ? s.x[i] * W : i / (s.y.length - 1) * W).toFixed(1) + " " + py(v).toFixed(1)).join("");
  return `<div class="rw-graf"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <line class="zero" x1="0" x2="${W}" y1="${py(0).toFixed(1)}" y2="${py(0).toFixed(1)}"/>
      ${area ? `<path class="area" d="${via(serie[0])}L${W} ${py(0).toFixed(1)}L0 ${py(0).toFixed(1)}Z"/>` : ``}
      ${serie.slice().reverse().map(s => `<path class="linea ${s.cl || ""}" d="${via(s)}"/>`).join("")}</svg>
    ${et ? `<div class="rw-assi">${et.map(x => `<span>${x}</span>`).join("")}</div>` : ``}</div>`;
}

/* ── le schermate ── */
function schermateRewind(D){
  const S = [], a = D.a, u = D.T[D.T.length-1], r = D.so.r, ancora = D.corr ? " finora" : "";
  const agg = String(port && port.aggiornato || "").match(/^(\d\d)\/(\d\d)/);
  const giorno = agg ? +agg[1] + " " + MESI[+agg[2]-1].toLowerCase() : rwMese(u.m);
  const primo = D.T[0], daGennaio = primo.m.slice(5) === "12";

  /* 1 · copertina: la forma in basso è il rendimento vero dell'anno */
  const t0 = giornoMs(D.I[0].d), t1 = giornoMs(D.I[D.I.length-1].d) || 1;
  const xs = D.I.map(x => (giornoMs(x.d) - t0) / Math.max(1, t1 - t0)), lo = Math.min(...D.I.map(x => x.i)), hi = Math.max(...D.I.map(x => x.i));
  const prof = D.I.map((x, i) => (i ? "L" : "M") + (xs[i] * 320).toFixed(1) + " " + (20 + (hi - x.i) / (hi - lo || 1) * 170).toFixed(1)).join("");
  S.push({ c:"blu", h:`<div class="rw-cop"><p class="rw-sopra">Rewind degli investimenti</p><h2 class="rw-anno" aria-label="${a}">${String(a).split("").map((c, i) => `<span style="--i:${i}">${c}</span>`).join("")}</h2>
      <p class="rw-sotto">${D.corr ? `Il tuo anno fino al ${giorno}. A gennaio si chiude con i dati definitivi.` : "Il tuo anno, dall'inizio alla fine."}</p></div>
    <svg class="rw-monte" viewBox="0 0 320 260" preserveAspectRatio="none" aria-hidden="true"><path d="${prof}L320 260L0 260Z"/></svg>` });

  /* 2 · rendimento contro il mondo */
  let c = 1; const Y = D.T.map((x, i) => { if(i) c *= 1 + (x.r || 0); return c - 1; }), diff = D.w == null ? 0 : (Math.round(r * 1000) - Math.round(D.w * 1000)) / 1000;   // coi decimali che si vedono
  S.push({ c:"notte", h:rwTesta("Rendimento" + ancora, rwNum(r, "pc"), D.w == null ? "Dividendi compresi, versamenti esclusi."
      : `L'MSCI World ha fatto ${pcs(D.w)}: ${Math.abs(diff) < .0005 ? "siete pari." : diff > 0 ? `l'hai battuto di ${rwPunti(diff)} punti.` : `ti ha battuto di ${rwPunti(diff)} punti.`}`) +
    rwLinee([{ y:Y }].concat(D.W ? [{ y:D.W, cl:"mondo" }] : []), true, [mCorto(D.T[0].m), mCorto(u.m)]) +
    (D.W ? `<div class="rw-leg"><span><i></i>Tu</span><span><i class="mondo"></i>MSCI World</span></div>` : ``) });

  /* 3 · da dove arriva la crescita */
  const vers = D.so.vers, merc = D.so.mercato, sc = Math.max(D.so.v0, D.so.v1, D.so.v0 + vers) || 1;
  const pas = (n, da, al, v, cl, i) => `<div class="rw-pas" style="--i:${i}"><span>${n}</span><div><i class="${cl}" style="left:${(Math.min(da, al) / sc * 100).toFixed(1)}%;width:${Math.max(.8, Math.abs(al - da) / sc * 100).toFixed(1)}%"></i></div><b>${v}</b></div>`;
  S.push({ c:"verde", h:rwTesta(D.guad >= 0 ? "I tuoi soldi hanno guadagnato" : "I tuoi soldi hanno perso", rwNum(D.guad, "seg"),
      `${segno(merc)} dai prezzi${Math.abs(D.div) >= .5 ? ` e ${segno(D.div)} di dividendi netti` : ""}, prima delle tasse sulle vendite.`) +
    `<div class="rw-scala">${pas(daGennaio ? "A inizio anno" : "A " + rwMese(primo.m), 0, D.so.v0, eur0(D.so.v0), "base", 0)}
      ${pas(vers >= 0 ? "Versati" : "Ritirati", D.so.v0, D.so.v0 + vers, segno(vers), "versa", 1)}
      ${pas("Dai prezzi", D.so.v0 + vers, D.so.v1, segno(merc), "merc", 2)}
      ${pas(D.corr ? "Oggi" : "A fine anno", 0, D.so.v1, eur0(D.so.v1), "fine", 3)}</div>` });

  /* 4 · mese per mese */
  if(D.conR.length >= 2){
    const best = D.conR.reduce((x, y) => y.r > x.r ? y : x), worst = D.conR.reduce((x, y) => y.r < x.r ? y : x);
    const su = D.conR.filter(x => x.r > 0).length, up = Math.max(0, best.r), dn = Math.max(0, -worst.r), alt = up + dn || 1;
    S.push({ c:"crema", h:rwTesta("Il mese migliore", MESI[+best.m.slice(5,7)-1], `${pcs(best.r)} in un mese. Il peggiore è stato ${rwMese(worst.m)}, ${pcs(worst.r)}.`) +
      `<div class="rw-mesi" style="--su:${(up / alt).toFixed(4)}">${Array.from({ length:12 }, (_, i) => {
        const x = D.conR.find(y => +y.m.slice(5,7) === i + 1), cl = x === best ? "best" : x === worst ? "worst" : "";
        return `<div style="--i:${i}">${x ? `<i class="${x.r >= 0 ? "su" : "giu"} ${cl}" style="height:${(Math.abs(x.r) / alt * 100).toFixed(1)}%"></i>` : ``}</div>`; }).join("")}</div>
      <div class="rw-mesil">${MESI1.map(m => `<span>${m}</span>`).join("")}</div>
      <p class="rw-piede">${su} mes${su === 1 ? "e" : "i"} in salita su ${D.conR.length}</p>` });
  }

  /* 5 · la discesa più profonda */
  if(D.giu && D.giu.min < -.01){
    const g = D.giu, max = []; let m = 0; D.I.forEach(x => { m = Math.max(m, x.i); max.push(x.i / m - 1); });
    const rec = g.fine ? `Ti sei ripreso in ${durata(giorniFra(g.al, g.fine))}.` : D.corr ? "Non è ancora tornato al massimo." : "A fine anno non era ancora tornato al massimo.";
    S.push({ c:"prugna", h:rwTesta("La discesa più dura", rwNum(g.min, "pc"), `Dal ${dataCorta(g.da)} al ${dataCorta(g.al)}. ${rec}`) +
      rwLinee([{ y:max, x:xs }], true, [mCorto(D.T[0].m), mCorto(u.m)]) + `<p class="rw-piede">Distanza dal massimo raggiunto nell'anno</p>` });
  }

  /* 6-7 · titoli */
  const su5 = D.tit.filter(x => x.eur > 0).slice(0, 5), giu = D.tit.filter(x => x.eur < 0).reverse().slice(0, 5);
  const nota = D.completo ? "" : `<p class="rw-piede">Solo i titoli che hai ancora: per contare i venduti aggiorna Titoli.gs.</p>`;
  const conPc = x => x.tot == null ? "" : pcs(x.tot), righe = L => L.map(x => ({ nome:x.nome, v:x.eur, tot:x.tot, t:x.t }));
  if(su5.length) S.push({ c:"blu", h:rwTesta(D.corr ? "Il titolo dell'anno, finora" : "Il titolo dell'anno", rwNome(su5[0].nome),
      `Ti ha fatto guadagnare ${eur0(su5[0].eur)}, dividendi compresi.`) + rwLista(righe(su5), segno, conPc) + nota });
  if(giu.length) S.push({ c:"notte", h:rwTesta("Chi ha frenato di più", rwNome(giu[0].nome), `Ti è costato ${eur0(-giu[0].eur)}${giu[0].tot != null ? `, ${pcs(giu[0].tot)} nell'anno` : ""}.`) +
      rwLista(righe(giu), segno, conPc) + nota });

  /* 8 · acquisti */
  if(D.acq.length){
    const gg = new Set(D.acq.map(x => x.d)).size, tot = D.acq.reduce((s, x) => s + x.e, 0);
    S.push({ c:"verde", h:rwTesta("Hai comprato in", `${rwNum(gg, "n")} giorn${gg === 1 ? "o" : "i"}`, `In tutto ${eur0(tot)}, anche con i soldi delle vendite.`) +
      rwLista(D.acqTit.slice(0, 5), eur0) + nota });
  }

  /* 9 · vendite */
  if(D.ven.length){
    const tot = D.ven.reduce((s, x) => s + x.v, 0), inc = D.ven.reduce((s, x) => s + x.inc, 0);
    const L = D.venTit.slice().sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 5);
    S.push({ c:"prugna", h:rwTesta(tot >= 0 ? "Vendendo hai guadagnato" : "Vendendo hai perso", rwNum(tot, "seg"),
      `${eur0(inc)} incassati. È il risultato da quando avevi comprato, non solo di quest'anno.`.replace("di quest'anno", "del " + a)) + rwLista(L, segno) });
  }

  /* 10 · dividendi */
  if(D.dv.length){
    const tot = D.dv.reduce((s, x) => s + x.v, 0), prima = sch.dividendi.filter(x => x[0].slice(0,4) === String(a - 1)).reduce((s, x) => s + x[2], 0);
    S.push({ c:"crema", h:rwTesta("Dividendi netti", rwNum(tot, "eur"), `${D.dv.length} accredit${D.dv.length === 1 ? "o" : "i"}${prima > 0 ? `. Nel ${a - 1} erano ${eur0(prima)}` : ""}.`) + rwLista(D.dvTit.slice(0, 5), eur0) });
  }

  /* 11 · patrimonio */
  if(primo.nw > 0 && u.nw > 0){
    const d = u.nw - primo.nw, N = D.T.filter(x => x.nw > 0), mx = Math.max(...N.map(x => x.nw));
    S.push({ c:"terra", h:rwTesta(D.corr ? "Il tuo patrimonio oggi" : "Il tuo patrimonio a fine anno", rwNum(u.nw, "eur"),
        `${segno(d)} rispetto a ${daGennaio ? "fine " + (a - 1) : rwMese(primo.m)}: investimenti e liquidità insieme.`) +
      `<div class="rw-torri">${N.map((x, i) => `<div style="--i:${i}"><i style="height:${(x.nw / mx * 100).toFixed(1)}%"><u style="height:${(Math.min(1, x.v / x.nw) * 100).toFixed(1)}%"></u></i><span>${MESI1[+x.m.slice(5,7)-1]}</span></div>`).join("")}</div>
      <div class="rw-leg"><span><i class="inv"></i>Investito</span><span><i class="liq"></i>Liquidità</span></div>` });
  }

  /* 12 · riassunto e anni a confronto */
  const mxA = Math.max(...D.anni.map(x => Math.abs(x.r)), .01), voce = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
  const altri = anniRewind().filter(y => y !== a);
  S.push({ c:"notte", fine:true, h:`<div class="rw-testa"><p class="rw-sopra">Rewind</p><h2 class="rw-big">Il ${a} in breve</h2></div>
    <div class="rw-kv">${voce("Rendimento", pcs(r))}${voce("Guadagno", segno(D.guad))}${voce(vers >= 0 ? "Versati" : "Ritirati", eur0(Math.abs(vers)))}${voce(D.corr ? "Investito oggi" : "Investito a fine anno", eur0(D.so.v1))}${
      su5.length ? voce("Titolo dell'anno", rwNome(su5[0].nome)) : ``}${D.dv.length ? voce("Dividendi", eur0(D.dv.reduce((s, x) => s + x.v, 0))) : ``}</div>
    ${D.anni.length > 1 ? `<div class="rw-anni">${D.anni.map((x, i) => `<div class="${+x.a === a ? "qui" : ""}" style="--i:${i}"><span>${x.a}</span><div><i class="${x.r < 0 ? "giu" : ""}" style="width:${Math.max(1.5, Math.abs(x.r) / mxA * 100).toFixed(1)}%"></i></div><b>${pcs(x.r)}</b></div>`).join("")}</div>` : ``}
    <div class="rw-az"><button type="button" data-rw="0">Rivedi</button>${altri.slice(0, 2).map(y => `<button type="button" data-rwa="${y}">Rewind ${y}</button>`).join("")}<button type="button" class="pieno" data-rwx="1">Chiudi</button></div>` });
  return S;
}

/* ── carta nel Portafoglio: in alto a dicembre e gennaio, in fondo il resto dell'anno ── */
const rewindInAlto = () => { const m = new Date().getMonth(); return m === 11 || m === 0; };
function cartaRewind(){
  if(!(tit && tit.storia && tit.storia.length > 1)) return ``;
  const A = anniRewind(); if(!A.length) return ``;
  const a = A[0], nuovo = rewindInAlto();
  return `<section class="sez rw-sez"><button type="button" class="rw-carta rip" data-rewind="${a}"><span class="rw-ct"><small>Rewind</small><b>Il tuo ${a}</b>
      <em>${nuovo && a === new Date().getFullYear() ? "Com'è andato l'anno, finora" : "Com'è andato l'anno dei tuoi investimenti"}</em></span><span class="ms f">play_arrow</span></button>
    ${A.length > 1 ? `<div class="rw-altri">${A.slice(1).map(y => `<button type="button" class="chip rip" data-rewind="${y}">${y}</button>`).join("")}</div>` : ``}</section>`;
}
$("portbody").addEventListener("click", e => { const b = e.target.closest("[data-rewind]"); if(b) apriRewind(+b.dataset.rewind); });

/* ── apertura e chiusura ── */
document.body.insertAdjacentHTML("beforeend", `<div class="rw" id="rw" role="dialog" aria-modal="true" aria-label="Rewind degli investimenti" hidden>
  <div class="rw-in"><div class="rw-barre" id="rwBarre" aria-hidden="true"></div>
  <div class="rw-top"><span id="rwCont"></span><button type="button" id="rwPausa" aria-label="Pausa"><span class="ms f">pause</span></button><button type="button" id="rwX" aria-label="Chiudi"><span class="ms">close</span></button></div>
  <div class="rw-pag" id="rwPag" aria-live="polite"></div></div></div>`);

async function apriRewind(a){
  if(rw) return;
  vibra("tap");
  // la copia dei dividendi può non essere ancora arrivata: la aspetta poco, poi parte lo stesso
  if(!sch) await Promise.race([caricaSchede().catch(() => {}), new Promise(ok => setTimeout(ok, 4000))]);
  if(rw || !preparaRewind(a)){ if(!rw) toast("Non ci sono ancora i dati del " + a, true); return; }
  rw.da = document.activeElement;
  $("rw").hidden = false; document.body.classList.add("rw-aperto");
  try{ history.pushState({ rewind:true }, ""); }catch(e){}
  vaiRewind(0); $("rwX").focus({ preventScroll:true });
}
function preparaRewind(a){
  const D = datiRewind(a); if(!D) return false;
  const da = rw && rw.da;
  if(rw) cancelAnimationFrame(rw.raf);
  rw = { a:a, S:schermateRewind(D), i:0, t:0, pausa:rwFermo(), premuto:false, raf:0, da:da };
  $("rwBarre").innerHTML = rw.S.map(() => `<i><u></u></i>`).join("");
  return true;
}
function chiudiRewind(daIndietro){
  if(!rw) return;
  cancelAnimationFrame(rw.raf);
  const da = rw.da; rw = null;
  $("rw").hidden = true; $("rwPag").innerHTML = ""; document.body.classList.remove("rw-aperto");
  if(!daIndietro){ try{ if(history.state && history.state.rewind) history.back(); }catch(e){} }
  if(da && da.isConnected) da.focus({ preventScroll:true });
}
window.addEventListener("popstate", () => { if(rw && !(history.state && history.state.rewind)) chiudiRewind(true); });

function vaiRewind(i){
  if(!rw || i < 0) i = 0;
  if(!rw || i >= rw.S.length) return;
  rw.i = i; rw.t = 0; rw.prima = 0;
  const s = rw.S[i];
  $("rw").dataset.c = s.c;
  $("rwPag").innerHTML = `<div class="rw-s${s.fine ? " ultima" : ""}">${s.h}</div>`;
  $("rwPag").scrollTop = 0;
  $("rwCont").textContent = "Rewind " + rw.a;
  [...$("rwBarre").children].forEach((b, k) => { b.firstElementChild.style.transform = `scaleX(${k < i ? 1 : 0})`; });
  segnaPausa(); contaRewind();
  cancelAnimationFrame(rw.raf); rw.raf = requestAnimationFrame(passoRewind);
}
/* avanza da solo; in pausa, col dito giù o sull'ultima schermata resta fermo */
function passoRewind(ora){
  if(!rw) return;
  const dt = rw.prima ? Math.min(100, ora - rw.prima) : 0; rw.prima = ora;
  const ultima = rw.i === rw.S.length - 1;
  if(!rw.pausa && !rw.premuto && !document.hidden) rw.t += dt;
  $("rwBarre").children[rw.i].firstElementChild.style.transform = `scaleX(${ultima || rwFermo() ? 1 : Math.min(1, rw.t / RW_DURATA)})`;
  if(ultima) return;
  if(rw.t >= RW_DURATA) return vaiRewind(rw.i + 1);
  rw.raf = requestAnimationFrame(passoRewind);
}
function segnaPausa(){
  const b = $("rwPausa");
  b.hidden = rw.i === rw.S.length - 1 || rwFermo();
  b.firstElementChild.textContent = rw.pausa ? "play_arrow" : "pause";
  b.setAttribute("aria-label", rw.pausa ? "Riprendi" : "Pausa");
}
function contaRewind(){
  if(rwFermo()) return;
  $("rwPag").querySelectorAll(".rw-num").forEach(el => {
    const v = +el.dataset.v, t = el.dataset.t, fine = el.textContent, t0 = performance.now();
    const passo = ora => {
      if(!el.isConnected) return;
      const k = Math.min(1, Math.max(0, (ora - t0) / 900)), f = 1 - Math.pow(1 - k, 4);
      el.textContent = k < 1 ? rwScrivi(v * f, t) : fine;
      if(k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}

/* ── gesti: tocco a destra o a sinistra, scorri di lato, giù per chiudere, tieni premuto per fermare ── */
(() => {
  const box = $("rw"); let x0 = 0, y0 = 0, t0 = 0, giu = false;
  // lo scorrimento delle pagine del Portafoglio e dei mesi ascolta tutto il documento: qui non deve arrivare
  ["touchstart", "touchmove", "touchend", "touchcancel"].forEach(n => box.addEventListener(n, e => e.stopPropagation(), { passive:true }));
  box.addEventListener("pointerdown", e => {
    if(!rw || e.target.closest("button") || (e.pointerType === "mouse" && e.button)) return;
    giu = true; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); rw.premuto = true;
  });
  box.addEventListener("pointerup", e => {
    if(!giu || !rw) return;
    giu = false; rw.premuto = false;
    const dx = e.clientX - x0, dy = e.clientY - y0, ms = performance.now() - t0;
    if(dy > 90 && dy > Math.abs(dx) * 1.3 && $("rwPag").scrollTop <= 0) return chiudiRewind();
    if(Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) return vaiRewind(rw.i + (dx < 0 ? 1 : -1));
    if(ms > 350 || Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
    const r = box.firstElementChild.getBoundingClientRect();
    vaiRewind(rw.i + (e.clientX - r.left < r.width * .3 ? -1 : 1));
  });
  box.addEventListener("pointercancel", () => { giu = false; if(rw) rw.premuto = false; });
  box.addEventListener("contextmenu", e => e.preventDefault());
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if(!b || !rw) return;
    if(b.id === "rwX" || b.dataset.rwx) return chiudiRewind();
    if(b.id === "rwPausa"){ rw.pausa = !rw.pausa; segnaPausa(); return; }
    if(b.dataset.rwa){ if(preparaRewind(+b.dataset.rwa)) vaiRewind(0); return; }
    if(b.dataset.rw) vaiRewind(+b.dataset.rw);
  });
  document.addEventListener("keydown", e => {
    if(!rw) return;
    const k = e.key;
    if(k === "Escape") chiudiRewind();
    else if(k === "ArrowRight") vaiRewind(rw.i + 1);
    else if(k === "ArrowLeft") vaiRewind(rw.i - 1);
    else if(k === "Tab"){                      // il fuoco resta dentro
      const B = [...box.querySelectorAll("button")].filter(b => !b.hidden), n = B.indexOf(document.activeElement);
      B[(n + (e.shiftKey ? -1 : 1) + B.length) % B.length].focus();
    } else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
})();

// il Portafoglio può essersi disegnato prima che questo file fosse pronto
prep.length = 0;
if(vista === "port" && pagPort === PG_PORT && port) sicuro(renderPortafoglio);
