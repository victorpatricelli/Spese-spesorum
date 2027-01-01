/* ══════════ LE TUE QUOTE ══════════
   Gli acquisti visti in quote, non solo in euro: quante ne hai aggiunte, con
   il PAC o a mano, e quanto manca al prossimo numero tondo di ogni titolo.
   · carta in «Oggi», sotto gli avvisi;
   · riquadro «Le tue quote», con gli ultimi 12 mesi, i titoli e gli acquisti.
   Gli acquisti arrivano da Titoli.gs (tutta la storia) e da «Movimenti» (i più
   recenti): se uno dei due è indietro, si aggiunge solo quello che manca. */
const QT_TIPI = { pac:["PAC", "var(--pri)"], etf:["Altri ETF", "#00A3A3"], az:["Azioni", "#7B5CD6"] };
const qtN = n => Number(n).toLocaleString("it-IT", { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : 2 });
const qtParola = n => Math.abs(n - 1) < 1e-9 ? "quota" : "quote";

function acquistiTutti(){
  const out = [], visti = {}, T = tit ? (tit.titoli || []).concat(tit.chiusi || []) : [];
  T.forEach(t => (t.ops || []).forEach(o => { if(!(o.q > 0)) return;
    out.push({ d:o.d, n:t.nome, q:o.q, e:o.e || 0, tipo:t.tipo || "", tk:t.ticker || "" });
    const k = o.d + "|" + t.nome; visti[k] = (visti[k] || 0) + o.q; }));
  const mov = {};
  ((sch && sch.movimenti) || []).forEach(x => { if(!(x[3] > 0)) return;
    const k = x[0] + "|" + x[1], m = mov[k] || (mov[k] = { d:x[0], n:x[1], q:0, e:0, tipo:"", tk:x[2] || "" });
    m.q += x[3]; m.e += x[7] || x[3] * x[4]; });
  Object.keys(mov).forEach(k => { const m = mov[k], manca = m.q - (visti[k] || 0);
    if(manca > 1e-6) out.push(Object.assign({}, m, { q:manca, e:m.e * manca / m.q })); });
  const pac = {};
  try{ ratePac().forEach(r => r.righe.forEach(x => { pac[r.d + "|" + x.titolo] = 1; })); }catch(e){}
  out.forEach(a => { a.k = kMese(+a.d.slice(0,4), +a.d.slice(5,7));
    a.t = pac[a.d + "|" + a.n] ? "pac" : (a.tipo ? /etf|obblig/i.test(a.tipo) : pacEtf({ titolo:a.n, ticker:a.tk })) ? "etf" : "az"; });
  return out.sort((x, y) => y.d.localeCompare(x.d));
}
const qtSomma = L => L.reduce((o, a) => { o.q += a.q; o.e += a.e; o[a.t].q += a.q; o[a.t].e += a.e; return o; },
  { q:0, e:0, pac:{q:0,e:0}, etf:{q:0,e:0}, az:{q:0,e:0} });

/* prossimo numero tondo: 5, 10, 25, 50, poi di 50 in 50, da 500 di 100 in 100, da 2.000 di 500 in 500 */
function traguardo(q){
  const S = [0, 5, 10, 25, 50];
  let a, b;
  if(q < 50){ const i = S.findIndex(x => x > q + 1e-9); a = S[i-1]; b = S[i]; }
  else { const p = q < 500 ? 50 : q < 2000 ? 100 : 500; a = Math.floor((q + 1e-9) / p) * p; b = a + p; }
  return { a:a, b:b, manca:b - q, pct:(q - a) / (b - a) };
}
function titoliMiei(){
  const L = port && port.posizioni ? port.posizioni.lista : tit ? tit.titoli || [] : [];
  return L.filter(p => p.quote > 0).map(p => ({ nome:p.nome, ticker:p.ticker || "", tipo:p.tipo || "", quote:p.quote, valore:p.valore || 0 }));
}
const qtBarra = S => `<div class="tit-bar qt-bar">${Object.keys(QT_TIPI).filter(t => S[t].e > 0).map((t, i) => `<i style="flex:${S[t].e} 1 0;background:${QT_TIPI[t][1]};animation-delay:${i*80}ms"></i>`).join("")}</div>
  <div class="qt-leg">${Object.keys(QT_TIPI).filter(t => S[t].q > 0).map(t => `<span><i style="background:${QT_TIPI[t][1]}"></i>${QT_TIPI[t][0]} <b>+${qtN(S[t].q)}</b></span>`).join("")}</div>`;
const qtTraccia = t => `<div class="tit-trk qt-trk"><i style="width:${Math.max(2, t.pct * 100).toFixed(1)}%;background:var(--pri)"></i></div>`;

/* ── quanto dividendo aggiunge un acquisto ──
   Netto al mese, in media: i pagamenti di un anno divisi per 12, per le quote comprate.
   · titoli che ti hanno già pagato: gli ultimi pagamenti veri della scheda
     «Dividendi», divisi per le quote che avevi (così sono già netti);
   · se manca lo storico, o è fermo da oltre 200 giorni: DIV_NOTI, netto per quota
     all'anno (dic 2026; VHYL 2,13 € lordi, Nvidia 1 $ con la ritenuta USA);
   · chi non paga o reinveste (ETF ad accumulo): 0. Se non si sa: null. */
const DIV_NOTI = [[/vhyl/i, 2.13 * .74], [/nvidia|nvda/i, .585]];
const DIV_ZERO = /adobe|adbe|alnylam|alny|spacex|spcx|swrd|iwda|swda|cspx|sxr8|xmme|eimi|vwce|world|s&p|emerging/i;
function divQuota(nome, ticker){
  const T = tit ? (tit.titoli || []).concat(tit.chiusi || []) : [], ops = T.filter(t => t.nome === nome).flatMap(t => t.ops || []);
  const D = ((sch && sch.dividendi) || []).filter(x => x[1] === nome && x[2] > 0).map(x => {
    const lim = giornoMs(x[0]) - 10 * 864e5, q = ops.reduce((s, o) => giornoMs(o.d) <= lim ? s + o.q : s, 0);
    return { t:giornoMs(x[0]), v:q > 1e-6 ? x[2] / q : null };
  }).filter(x => x.v != null).sort((x, y) => y.t - x.t);
  const chi = nome + " " + (ticker || ""), noto = DIV_NOTI.find(x => x[0].test(chi)), fermo = !D.length || oggiMs() - D[0].t > 200 * 864e5;
  if(noto && (fermo || D.length < 4)) return noto[1];
  if(D.length >= 2 && oggiMs() - D[0].t < 800 * 864e5){
    const gap = D.slice(1).map((x, i) => (D[i].t - x.t) / 864e5).sort((x, y) => x - y)[(D.length - 1) >> 1];
    const f = gap < 45 ? 12 : gap < 135 ? 4 : gap < 270 ? 2 : 1, L = D.slice(0, f);      // pagamenti all'anno
    return L.reduce((s, x) => s + x.v, 0) / L.length * f;
  }
  return DIV_ZERO.test(chi) ? 0 : null;
}
const divMese = (nome, ticker, q) => { let v = null; try{ v = divQuota(nome, ticker); }catch(e){} return v == null ? null : v * q / 12; };
const qtDiv = L => L.reduce((t, a) => t + (divMese(a.n, a.tk, a.q) || 0), 0);
const divTxt = v => v >= .005 ? "+" + eur(v) + "/mese" : "";
const divChip = (v, dopo) => v >= .005 ? `<span class="div-m"><span class="ms" aria-hidden="true">payments</span>${divTxt(v)}${dopo || ""}</span>` : "";

/* ── carta in Oggi ── */
function renderQuote(){
  const box = $("quoteBox"); if(!box) return;
  const A = acquistiTutti(), T = titoliMiei();
  if(!A.length){ box.innerHTML = ""; return; }
  const K = oggiK(), M = A.filter(a => a.k === K), nomeK = k => nomeMeseK(k);
  const per = {}; M.forEach(a => { per[a.n] = (per[a.n] || 0) + a.q; });
  let testa;
  if(M.length){
    const S = qtSomma(M);
    testa = `<div class="qt-t"><b>+${qtN(S.q)}</b><div><span>${qtParola(S.q)} comprate a ${nomeK(K)}</span><small>${eur0(S.e)} investiti</small>${divChip(qtDiv(M), " di dividendi")}</div><span class="ms" aria-hidden="true">chevron_right</span></div>
      ${qtBarra(S)}
      <div class="qt-chip">${Object.keys(per).map(n => `<span>${esc(acqNome(n))} <b>+${qtN(per[n])}</b></span>`).join("")}</div>`;
  } else {
    const u = A[0].k, S = qtSomma(A.filter(a => a.k === u)); let p = null; try{ p = prossimaRata(); }catch(e){}
    testa = `<div class="qt-t"><b>0</b><div><span>quote comprate a ${nomeK(K)}</span><small>a ${nomeK(u)} erano ${qtN(S.q)}</small></div><span class="ms" aria-hidden="true">chevron_right</span></div>
      ${p ? `<div class="qt-pross"><span class="ms">autorenew</span><span>Prossima rata verso il ${p.d.getDate()} ${MESI3[p.d.getMonth()]}</span><b>${eur0(p.tot)}</b></div>` : ``}`;
  }
  // il titolo più vicino a un numero tondo, fra quelli che ha senso comprare (27-consigli.js)
  const V = T.filter(t => typeof titoloConsigliabile !== "function" || titoloConsigliabile(t.nome)).map(t => Object.assign({ nome:t.nome, quote:t.quote }, traguardo(t.quote))).filter(t => t.pct > 0).sort((x, y) => y.pct - x.pct)[0];
  const vic = V ? `<div class="qt-vic"><div class="inch-righe"><span><b>${esc(acqNome(V.nome))}</b> · ${qtN(V.quote)} quote</span><span>${qtN(V.manca)} per arrivare a ${qtN(V.b)}</span></div>${qtTraccia(V)}</div>` : ``;
  box.innerHTML = `<section class="sez" style="margin-top:18px"><div class="sez-t" style="align-items:center"><b>Le tue quote</b><button type="button" class="btn testo rip" id="qtCompra"><span class="ms">add</span>Compra</button></div>
    <div class="carta qt-carta" id="qtCarta" role="button" tabindex="0" aria-label="Apri Le tue quote">${testa}${vic}</div></section>`;
  $("qtCompra").onclick = () => { vibra("tap"); vaiACompra(); };
  $("qtCarta").onclick = () => { vibra("tap"); apriSchedaQuote(); };
  $("qtCarta").onkeydown = e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); apriSchedaQuote(); } };
}
function vaiACompra(){
  acqModo = "libero"; impostaModo("compra");
  $("nav").querySelector('[data-v="buy"]').click(); requestAnimationFrame(muoviIndicatore);
}

/* ── riquadro ── */
let qtTutti = false;
function apriSchedaQuote(){
  qtTutti = false;
  apriScheda({ testa: () => ({ icona:"stacks", colore:"var(--pri)", nome:"Le tue quote", sub:"PAC, ETF e azioni comprati" }), corpo: renderSchedaQuote });
  if(cfg.url && cfg.pin) caricaTitoli().then(() => { if(schPila.length && schPila[schPila.length-1].corpo === renderSchedaQuote) disegnaScheda(true); }).catch(() => {});
}
function renderSchedaQuote(box){
  const A = acquistiTutti(), T = titoliMiei(), K = oggiK(), A12 = A.filter(a => a.k > K - 12 && a.k <= K), S = qtSomma(A12);
  if(!A.length){ box.innerHTML = vuotoSch("Nessun acquisto registrato."); return; }
  const mesi = Array.from({ length:12 }, (_, i) => { const k = K - 11 + i; return { k:k, S:qtSomma(A12.filter(a => a.k === k)) }; });
  const max = Math.max(1, ...mesi.map(x => x.S.e)), attivi = mesi.filter(x => x.S.q > 0).length;
  const hero = `<div class="inch tit-hero"><div class="inch-sopra"><span>Comprate in 12 mesi</span><span>${attivi} mes${attivi === 1 ? "e" : "i"} su 12</span></div>
    <div class="inch-big">+${qtN(S.q)}<small>${qtParola(S.q)}</small></div>
    ${kvHtml([["Investiti", eur0(S.e)], ["Dividendi aggiunti", divTxt(qtDiv(A12)) || "—"]])}</div>
    <div class="qt-az"><button type="button" class="cta rip" data-sc="rata"><span class="ms">autorenew</span><span>Rata del PAC</span></button>
      <button type="button" class="btn tenue rip" id="qtAltro"><span class="ms">shopping_bag</span>Azione o ETF</button></div>`;
  const grafico = `<section class="sez"><div class="sez-t"><b>Mese per mese</b><span>euro investiti</span></div><div class="carta">
      <div class="qt-mesi">${mesi.map(x => `<div title="${eur0(x.S.e)}"><small>${x.S.q ? "+" + qtN(Math.round(x.S.q)) : ""}</small><div class="qt-col">${["az","etf","pac"].map(t => x.S[t].e ? `<i style="height:${(x.S[t].e / max * 100).toFixed(1)}%;background:${QT_TIPI[t][1]}"></i>` : "").join("")}</div><span>${MESI3[x.k % 12].charAt(0).toUpperCase()}</span></div>`).join("")}</div>
      ${qtBarra(S)}<div class="cnota">Sopra ogni colonna, le quote comprate nel mese.</div></div></section>`;
  const somma1 = (n, f) => A.filter(a => a.n === n && f(a)).reduce((t, a) => t + a.q, 0);
  const righe = T.map(t => Object.assign(t, traguardo(t.quote), { m:somma1(t.nome, a => a.k === K), y:somma1(t.nome, a => a.k > K - 12) })).sort((x, y) => y.valore - x.valore);
  const titoli = righe.length ? `<section class="sez"><div class="sez-t"><b>Titoli</b><span>verso il prossimo numero tondo</span></div><div class="carta">
      ${righe.map(t => `<div class="crow apri" data-sc="tit|${esc(t.nome)}" role="button" tabindex="0">${avatar(t).replace('class="pf-av', 'class="pf-av sm')}
        <div class="nm"><b>${esc(acqNome(t.nome))}</b><small>${t.m ? `<span class="up-t">+${qtN(t.m)} questo mese</span>` : t.y ? "+" + qtN(t.y) + " in 12 mesi" : "nessun acquisto in 12 mesi"}</small>${qtTraccia(t)}</div>
        <div class="vl"><b>${qtN(t.quote)}</b><small>−${qtN(t.manca)} a ${qtN(t.b)}</small></div></div>`).join("")}</div></section>` : ``;
  const L = qtTutti ? A : A.slice(0, 8);
  const ultimi = `<section class="sez"><div class="sez-t"><b>Acquisti</b><span>${A.length} in tutto</span></div><div class="carta">
      ${L.map(a => `<div class="tit-r"><i class="pf-dot" style="background:${QT_TIPI[a.t][1]}"></i><span class="nm"><b class="sc-voce">${esc(acqNome(a.n))}</b><small class="qt-d">${dataLunga(a.d)} · ${a.t === "az" ? "azione" : a.t === "etf" ? "ETF" : "PAC"}</small>${divChip(divMese(a.n, a.tk, a.q))}</span><span class="vl">+${qtN(a.q)}</span><span class="pc">${eur0(a.e)}</span></div>`).join("")}
      ${A.length > 8 && !qtTutti ? `<button type="button" class="btn testo rip sc-largo" id="qtPiu">Mostra tutti</button>` : ``}
      <div class="cnota">${"«/mese» è il dividendo netto che quelle quote portano in media, ai pagamenti dell'ultimo anno. Arriva di solito ogni tre mesi."}</div></div></section>`;
  box.innerHTML = hero + grafico + titoli + ultimi;
  $("qtAltro").onclick = () => chiudiScheda(vaiACompra);
  if($("qtPiu")) $("qtPiu").onclick = () => { qtTutti = true; disegnaScheda(true); };
}

/* ── si aggiorna con le spese, coi titoli e dopo ogni acquisto ── */
const datiCambiatiQt = datiCambiati;
datiCambiati = function(){ datiCambiatiQt(); sicuro(renderQuote); };
const caricaTitoliQt = caricaTitoli;
caricaTitoli = function(forza){ return caricaTitoliQt(forza).then(t => { sicuro(renderQuote); return t; }); };
sicuro(renderQuote);
