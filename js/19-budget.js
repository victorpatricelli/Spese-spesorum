/* ══════════ BUDGET DEL MESE, CALENDARIO E «IN ARRIVO» ══════════ */

/* I conti di oggi. «Una tantum» = viaggi e spese da 100 € in su (le stesse
   «straordinarie» del Mese): se sono loro a sfondare il budget, la quota del
   giorno si calcola sulle spese normali, e lo sforamento resta scritto. */
function contiOggi(){
  const n = new Date(), m = n.getMonth()+1, a = n.getFullYear(), g = n.getDate();
  const tetto = budgetMese && budgetMese.b ? Number(budgetMese.b.TOTALE) || 0 : 0;
  const locale = haLocale();
  let tot = Number(totali.totale) || 0, oggi = 0, una = 0, unaOggi = 0;
  if(locale){
    tot = 0;
    righeLocali().forEach(r => { if(r.a !== a || r.m !== m) return; tot += r.v; const s = eStraord(r.v, r.p); if(s) una += r.v; if(r.d === g){ oggi += r.v; if(s) unaOggi += r.v; } });
  } else {
    const eq = (mm, dd, aa) => mm === m && dd === g && (aa || a) === a;
    oggi = ultime.filter(e => eq(e.m, e.d, e.a)).reduce((t, e) => t + (Number(e.v)||0), 0) +
      coda.filter(c => eq(c.spesa.m, c.spesa.d, c.spesa.a)).reduce((t, c) => t + (Number(c.spesa.v)||0), 0);
  }
  const arr = locale ? daArrivare(m, a) : { tot:0, lista:[] };
  const giorni = giorniDelMese(m, a) - g + 1;
  const senza = tetto > 0 && una > 0 && tot + arr.tot >= tetto && tot - una + arr.tot < tetto;     // solo le una tantum sfondano
  const speso = senza ? tot - una : tot, fattoOggi = senza ? oggi - unaOggi : oggi;
  const libero = tetto - speso - arr.tot;                          // tolti gli abbonamenti che devono ancora arrivare
  const quota = Math.max(0, libero + fattoOggi) / giorni;
  return { m, a, g, tetto, tot, una, oggi:fattoOggi, arr, giorni, senza, speso, libero, quota, resta:quota - fattoOggi,
    domani: giorni > 1 ? Math.max(0, libero) / (giorni - 1) : null };
}
const cifraGrande = n => { const z = spezza(n); return `€ ${z.i}<small style="margin-left:0">,${z.c}</small>`; };
/* Quota di domani se da adesso non spendi più. L'ultimo giorno del mese vale il
   budget del mese dopo (lo stesso di oggi), tolti i suoi abbonamenti. */
function quotaDomani(C){
  if(C.domani != null) return { v:C.domani, nuovo:"" };
  const d = new Date(C.a, C.m, 1), m = d.getMonth()+1, a = d.getFullYear();
  const arr = haLocale() ? daArrivare(m, a).tot : 0;
  return { v:Math.max(0, C.tetto - arr) / giorniDelMese(m, a), nuovo:MESI[m-1].toLowerCase() };
}
/* La barra: l'onda è quello che puoi ancora spendere oggi, la linea piatta è
   quello che hai già speso. A ogni spesa scorre dal valore di prima a quello
   nuovo; il ritardo negativo riprende l'animazione se la carta si ridisegna a metà. */
const ondaMossa = { da:0, a:null, t:0 };
const ONDA_D = "M0 14" + Array.from({length:50}, () => "q7 -13 14 0t14 0").join("");
function barraOnda(resta, stato){
  const a = Math.min(1, Math.max(0, resta)) * 100;
  if(ondaMossa.a === null || Math.abs(a - ondaMossa.a) > .05){ ondaMossa.da = ondaMossa.a === null ? 0 : ondaMossa.a; ondaMossa.a = a; ondaMossa.t = Date.now(); }
  const r = Math.min(900, Date.now() - ondaMossa.t);
  return `<div class="onda ${stato}" role="img" aria-label="Resta il ${Math.round(a)}% della quota di oggi" style="--da:${ondaMossa.da.toFixed(1)}%;--a:${a.toFixed(1)}%;--r:-${r}ms;--f:-${Date.now() % 2400}ms">
      <div class="onda-v"><svg viewBox="0 0 1400 28" width="1400" height="28" aria-hidden="true"><path d="${ONDA_D}"/></svg></div><i></i><u></u></div>`;
}
function cartaQuota(C, meseRiga){
  const pct = C.quota > 0 ? C.oggi / C.quota : C.oggi > 0 ? 9.99 : 0, oltre = C.tot - C.tetto;
  const pill = C.senza ? `<span class="pill bad"><span class="ms">error</span>${oltre > 0 ? "mese oltre di " + eur0(oltre) : "budget quasi finito"}</span>`
    : C.quota <= 0 ? `<span class="pill bad"><span class="ms">block</span>budget finito</span>`
    : C.resta < 0 ? `<span class="pill bad">${eur0(-C.resta)} oltre la quota</span>` : pct >= .8 ? `<span class="pill warn">quasi finita</span>` : ``;
  const D = quotaDomani(C), diff = D.v - C.quota;
  const delta = D.nuovo ? `<small>inizia ${D.nuovo}</small>` : Math.abs(diff) < .005 ? `<small>come oggi</small>`
    : `<small class="${diff > 0 ? "up-t" : "down-t"}">${diff > 0 ? "+" : "−"}${eur(Math.abs(diff))} rispetto a oggi</small>`;
  return `<div class="inch-sopra"><span>${C.senza ? "Oggi puoi spendere, una tantum escluse" : "Oggi puoi spendere"}</span><span class="ms q-vai" aria-hidden="true">chevron_right</span></div>
    <div class="q-top q-oggi"><div class="q-v">${cifraGrande(Math.max(0, C.resta))}</div><div class="q-r">${pill}</div></div>
    ${barraOnda(C.quota > 0 ? C.resta / C.quota : 0, pct > 1 || C.quota <= 0 ? "bad" : pct >= .8 ? "warn" : "good")}
    <div class="inch-righe"><span>Spesi oggi <b>${eur(C.oggi)}</b></span><span>su ${eur(C.quota)}</span></div>
    <div class="q-dom"><span class="ms" aria-hidden="true">wb_twilight</span><div><span>Domani, se ti fermi qui</span>${delta}</div><b>${eur(D.v)}</b></div>${rigaAvanzo(C)}${meseRiga}`;
}

/* ── «Da investire a fine mese» ──
   Quello che entra di sicuro ogni mese, meno la rata del PAC, gli imprevisti e
   le spese del mese. Le spese future si contano alla quota di oggi: così ogni
   euro non speso oggi si vede subito nella cifra finale.
   · entra: mediana degli ultimi 12 mesi della scheda «Income», senza vendite,
     dividendi e interessi (la mediana non si fa spostare dal mese doppio);
   · rata: la stessa di Wealth. Entra e imprevisti si possono cambiare a mano. */
const CHIAVE_AV = "spese:avanzo", IMPREVISTI = 100;
let avPref = (() => { try{ return JSON.parse(localStorage.getItem(CHIAVE_AV)) || {}; }catch(e){ return {}; } })();
const salvaAv = () => { try{ localStorage.setItem(CHIAVE_AV, JSON.stringify(avPref)); }catch(e){} };
function entraAuto(){
  if(!sch || !sch.entrate) return null;
  const K = oggiK(), L = [];
  for(let k = K - 12; k < K; k++){
    const x = sch.entrate[chiaveIncome(k)]; if(!x || !x.voci) continue;
    const t = Object.keys(x.voci).filter(v => !/divid|interess|sell|vendit|cedol/i.test(v)).reduce((s, v) => s + (Number(x.voci[v]) || 0), 0);
    if(t > 0) L.push(t);
  }
  if(L.length < 3) return null;
  L.sort((x, y) => x - y);
  const h = L.length >> 1;
  return L.length % 2 ? L[h] : (L[h-1] + L[h]) / 2;
}
function avanzo(C){
  const entra = avPref.entra != null ? avPref.entra : entraAuto();
  const rata = piano.rata != null ? piano.rata : rataPac();
  const imprevisti = avPref.imprevisti != null ? avPref.imprevisti : IMPREVISTI;
  // la riserva di liquidità viene prima: finché è sotto, i soldi vanno lì
  try{ const B = buste(); if(B.liq != null){ const s = B.liq - B.messi < B.fisso - 1; if(avPref.sotto !== s){ avPref.sotto = s; salvaAv(); } } }catch(e){}
  const o = { entra, rata, imprevisti, futuri:C.quota * (C.giorni - 1), sotto:!!avPref.sotto, ok:entra != null && rata != null };
  o.fine = C.tot + C.arr.tot + o.futuri;
  if(o.ok) o.tot = entra - rata - imprevisti - o.fine;
  return o;
}
function rigaAvanzo(C){
  if(typeof rataPac !== "function" || typeof buste !== "function") return "";      // prima apertura: arriva fra un attimo
  const A = avanzo(C), r = C.resta, dove = A.sotto ? "Per la liquidità, a fine mese" : "Da investire a fine mese";
  const nota = r >= .005 ? `<small class="up-t">+${eur(r)} se oggi non spendi più</small>`
    : r <= -.005 ? `<small class="down-t">−${eur(-r)} per la spesa di oggi</small>` : `<small>quota di oggi già usata</small>`;
  if(!A.ok) return r >= .005 ? `<div class="q-dom q-av"><span class="ms" aria-hidden="true">savings</span><div><span>Se oggi non spendi più</span><small>in più a fine mese, da investire</small></div><b>${eur(r)}</b></div>` : "";
  return `<div class="q-dom q-av"><span class="ms" aria-hidden="true">savings</span><div><span>${dove}</span>${A.tot > 0 ? nota : `<small>rata e spese usano già tutto</small>`}</div><b>${eur0(Math.max(0, A.tot))}</b></div>`;
}
function sezioneAvanzo(C){
  const A = avanzo(C), riga = (n, v, c) => `<div${c ? ` class="${c}"` : ``}><span>${n}</span><b>${v}</b></div>`;
  const mod = `<button type="button" class="btn testo rip sc-largo" id="avMod" style="margin-top:8px"><span class="ms">tune</span>${A.entra == null ? "Scrivi quanto entra ogni mese" : "Cambia entrate e imprevisti"}</button>`;
  if(!A.ok) return `<section class="sez"><div class="sez-t"><b>Da investire a fine mese</b></div><div class="carta"><div class="cnota" style="margin-top:0">${A.entra == null ? "Per il conto serve quanto entra ogni mese." : "Per il conto serve la rata del PAC: apri una volta il Portafoglio."}</div>${mod}</div></section>`;
  const f = C.giorni - 1, zero = [1, 3, 5].filter(n => n <= f);
  return `<section class="sez"><div class="sez-t"><b>${A.sotto ? "Per la liquidità, a fine mese" : "Da investire a fine mese"}</b><span>se resti nella quota</span></div><div class="carta">
      <div class="tit-scal" style="margin-top:0">
        ${riga("Entra ogni mese", eur0(A.entra))}
        ${riga("Rata del PAC", "−" + eur0(A.rata))}
        ${riga("Imprevisti", "−" + eur0(A.imprevisti))}
        ${riga("Già spesi", "−" + eur0(C.tot))}
        ${C.arr.tot ? riga("Abbonamenti in arrivo", "−" + eur0(C.arr.tot)) : ""}
        ${f ? riga(`${f} giorn${f === 1 ? "o" : "i"} a ${eur(C.quota)}`, "−" + eur0(A.futuri)) : ""}
        ${riga(A.tot >= 0 ? "Avanzano" : "Mancano", eur0(Math.abs(A.tot)), "tot")}</div>
      ${zero.length && C.quota > 0 ? `<div class="pf-stats">${zero.map(n => tileStat(n === 1 ? "1 giorno a zero" : n + " giorni a zero", "+" + eur0(n * C.quota), "", "up-t")).join("")}</div>` : ``}
      <div class="cnota">${A.sotto ? "La liquidità è sotto la riserva: prima riempi quella, poi investi. " : ""}Un giorno senza spese conta solo se non recuperi quei soldi nei giorni dopo.</div>${mod}</div></section>`;
}
function apriSchedaAvanzo(){
  apriScheda({ testa: () => ({ icona:"savings", colore:"var(--pri)", nome:"Quanto avanza", sub:"Entrate e imprevisti" }), corpo: box => {
    const a = entraAuto(), v = x => x == null ? "" : String(Math.round(x)).replace(".", ",");
    box.innerHTML = `<div class="carta pn-form">
        <label class="pn-c"><span class="pn-et">Entra ogni mese</span><span class="pn-in"><input type="text" id="avEntra" inputmode="decimal" autocomplete="off" value="${v(avPref.entra)}" placeholder="${a == null ? "0" : v(a)}"><i>€</i></span>
          <small>${a == null ? "solo le entrate sicure, senza vendite e dividendi" : `vuoto = automatico: ${eur0(a)}, il mese tipico dell'ultimo anno senza vendite e dividendi`}</small></label>
        <label class="pn-c"><span class="pn-et">Imprevisti al mese</span><span class="pn-in"><input type="text" id="avImp" inputmode="decimal" autocomplete="off" value="${v(avPref.imprevisti)}" placeholder="${IMPREVISTI}"><i>€</i></span>
          <small>università, visite, viaggi: restano fuori da quello che investi</small></label></div>
      <button type="button" class="cta rip sc-largo" id="avSalva" style="margin-top:14px"><span class="ms">check</span><span>Salva</span></button>`;
    $("avSalva").onclick = () => {
      [["avEntra", "entra"], ["avImp", "imprevisti"]].forEach(([id, k]) => { const n = parseFloat($(id).value.replace(/\./g, "").replace(",", ".")); if(isFinite(n) && n >= 0) avPref[k] = n; else delete avPref[k]; });
      salvaAv(); vibra("tap"); sicuro(renderQuota);
      chiudiScheda();
    };
  } });
}

/* ── riquadro «Budget» ── */
function apriSchedaBudget(){
  apriScheda({ testa: () => { const n = new Date(); return { icona:"account_balance_wallet", colore:"var(--pri)", nome:"Budget di " + MESI[n.getMonth()].toLowerCase(), sub:"Quanto resta e come finisce il mese" }; },
    corpo: renderSchedaBudget });
}
function renderSchedaBudget(box){
  const C = contiOggi(), r = riepilogoLocale(C.m, C.a);
  if(!r){ box.innerHTML = vuotoSch("Nessuna spesa questo mese."); return; }
  if(!(C.tetto > 0)){ box.innerHTML = `<div class="inch tit-hero"><div class="inch-sopra"><span>Speso finora</span></div><div class="inch-big">${eur0(C.tot)}</div></div>
      <button type="button" class="cta rip sc-largo" id="bgMod" style="margin-top:14px"><span class="ms">edit</span><span>Imposta il budget</span></button>`; agganciaMod(); return; }
  const hero = `<div class="inch tit-hero">${cartaQuota(C, "").replace(/<span class="ms q-vai"[^]*?<\/span>/, `<span>${C.giorni} giorn${C.giorni === 1 ? "o" : "i"} alla fine</span>`)}
    ${kvHtml([["Restano nel mese", C.libero >= 0 ? eur0(C.libero) : "−" + eur0(-C.libero)], [C.senza ? "Spese normali" : "Spesi nel mese", eur0(C.speso)]])}</div>`;

  const resto = r.proiezione - r.totale - C.arr.tot, fine = r.proiezione, fineN = fine - C.una;
  const esito = x => x > C.tetto ? `<b class="down-t">${eur0(x - C.tetto)} oltre</b>` : `<b class="up-t">${eur0(C.tetto - x)} sotto</b>`;
  const riga = (n, v, c) => `<div${c ? ` class="${c}"` : ``}><span>${n}</span><b>${v}</b></div>`;
  const conto = `<section class="sez"><div class="sez-t"><b>Come finisce il mese</b><span>stima</span></div><div class="carta">
      <div class="tit-scal" style="margin-top:0">
        ${riga("Spese normali", eur0(C.tot - C.una))}
        ${riga("Abbonamenti in arrivo" + (C.arr.lista.length ? ` (${C.arr.lista.length})` : ""), eur0(C.arr.tot))}
        ${riga(`${C.giorni - 1} giorni al tuo ritmo, ${eur0(r.ritmo)} l'uno`, eur0(resto))}
        ${C.una ? riga("Fine mese, senza una tantum", eur0(fineN), "tot") + riga("Una tantum", eur0(C.una)) : ""}
        ${riga("Fine mese", eur0(fine), "tot")}</div>
      <div class="bg-esiti">${C.una ? `<div><span>Senza una tantum</span>${esito(fineN)}</div>` : ``}<div><span>In tutto</span>${esito(fine)}</div></div>
      <div class="cnota">Budget ${eur0(C.tetto)}. Una tantum: viaggi e spese da ${eur0(SOGLIA_STRAORD)} in su.</div></div></section>`;

  const passato = r.giorniTrascorsi / r.giorniMese, spesa = {}; r.categorie.forEach(c => spesa[c.nome] = c.valore);
  const cat = Object.keys(r.budget).filter(k => k !== "TOTALE").map(k => ({ nome:k, b:r.budget[k], v:spesa[k] || 0 })).map(x => Object.assign(x, { q:x.v / x.b })).sort((x, y) => y.q - x.q);
  const catH = cat.length ? `<section class="sez"><div class="sez-t"><b>Categorie</b><span>${cat.filter(x => x.q > 1).length} oltre il budget</span></div><div class="carta">
      ${cat.map(x => { const st = x.q > 1 ? ["bad", "+" + eur0(x.v - x.b)] : x.q > passato + .15 ? ["warn", "va veloce"] : ["", "restano " + eur0(x.b - x.v)];
        return `<div class="crow apri" data-sc="cat|${esc(x.nome)}|${C.m}|${C.a}" role="button" tabindex="0"><span class="qd" style="background:${col(x.nome)}"><span class="ms f">${ico(x.nome)}</span></span>
          <div class="nm"><b>${esc(x.nome)}</b><small>${eur0(x.v)} di ${eur0(x.b)}</small><div class="trk"><i style="width:${Math.min(100, Math.max(0, x.q*100)).toFixed(1)}%;background:${x.q > 1 ? "var(--bad)" : col(x.nome)}"></i></div></div>
          <div class="vl"><small class="${st[0]}">${st[1]}</small></div><span class="ms giu" aria-hidden="true">chevron_right</span></div>`; }).join("")}</div></section>` : "";

  const per = {}; righeLocali().filter(e => e.a === C.a && e.m === C.m && eStraord(e.v, e.p)).forEach(e => { const x = per[e.desc] || (per[e.desc] = { n:0, v:0, p:e.p }); x.n++; x.v += e.v; });
  const lu = Object.keys(per).sort((x, y) => per[y].v - per[x].v);
  const unaH = lu.length ? `<section class="sez"><div class="sez-t"><b>Una tantum</b><span>${eur0(C.una)}</span></div><div class="carta">
      ${lu.map(k => `<div class="tit-r"><i class="pf-dot" style="background:${col(per[k].p)}"></i><span class="nm"><b class="sc-voce">${esc(k)}</b> · ${per[k].n} spes${per[k].n === 1 ? "a" : "e"}</span><span class="vl">${eur0(per[k].v)}</span></div>`).join("")}</div></section>` : "";

  // ultimi 6 mesi: normali contro una tantum, col budget di oggi come riferimento
  const K = oggiK(), R = righeSch(), S = [];
  for(let k = K - 5; k <= K; k++){ const e = R.filter(x => x.k === k), u = somma(e.filter(x => eStraord(x.v, x.primary))), t = somma(e); if(e.length) S.push({ k, u:Math.max(0, u), n:t - u }); }
  const max = Math.max(C.tetto, ...S.map(x => x.n)) * 1.05;
  const storia = S.length > 1 ? `<section class="sez"><div class="sez-t"><b>Spese normali, mese per mese</b><span>una tantum a parte</span></div><div class="carta">
      ${S.reverse().map((x, i) => `<div class="tit-anno"><div class="h"><b>${nomeMeseK(x.k).replace(/^./, c => c.toUpperCase())}</b><small>${x.u ? "+ " + eur0(x.u) + " una tantum" : ""}</small><span class="${x.n > C.tetto ? "down-t" : ""}">${eur0(x.n)}</span></div>
        <div class="tit-trk bg-trk"><i style="width:${(x.n/max*100).toFixed(1)}%;background:${x.n > C.tetto ? "var(--bad)" : "var(--pri)"};animation-delay:${i*50}ms"></i><u style="left:${(C.tetto/max*100).toFixed(1)}%"></u></div></div>`).join("")}
      <div class="cnota">La tacca è il budget di oggi, ${eur0(C.tetto)}.</div></div></section>` : "";
  box.innerHTML = hero + sezioneAvanzo(C) + conto + catH + unaH + storia + `<button type="button" class="btn tenue rip sc-largo" id="bgMod" style="margin-top:16px"><span class="ms">edit</span>Modifica i budget</button>`;
  agganciaMod();
  $("avMod").onclick = apriSchedaAvanzo;
}
function agganciaMod(){
  $("bgMod").onclick = () => chiudiScheda(() => { $("nav").querySelector('[data-v="sum"]').click(); if($("bpanel").hidden) $("bopen").click(); $("bsec").scrollIntoView({behavior:"smooth", block:"start"}); });
}

/* ── «In arrivo» in Oggi: i prossimi tre eventi ── */
function prossimiEventi(n, giorni){
  const oggi = oggiData(), fine = new Date(oggi); fine.setDate(fine.getDate() + giorni);
  const K = oggiK(); let L = [];
  for(let k = K; k <= kData(fine); k++) L = L.concat(eventiMese(k));
  return L.filter(x => x.d >= oggi && x.d <= fine).slice(0, n);
}
const fraQuanto = d => { const g = Math.round((d - oggiData()) / 864e5); return g < 0 ? "non ancora visto" : g === 0 ? "oggi" : g === 1 ? "domani" : "tra " + g + " giorni"; };
const valoreEv = e => (e.tipo === "div" ? "+" : "") + (e.fatto || e.tipo === "prog" ? "" : "~") + (e.tipo === "pac" || e.tipo === "ob" ? eur0(e.v) : eur(e.v));
const rigaEv = e => { const g = e.fatto && e.i != null ? ` data-sc="sp|${e.i}" role="button" tabindex="0"` : e.tipo === "div" && port && port.posizioni && port.posizioni.lista.some(p => p.nome === e.nome) ? ` data-sc="tit|${esc(e.nome)}" role="button" tabindex="0"` : "";
  return `<div class="sc-pross${e.fatto ? " cl-fatto" : ""}"${g}><div class="sc-cal"><small>${MESI3[e.d.getMonth()]}</small><b>${e.d.getDate()}</b></div>
    <div class="nm"><b>${esc(e.nome)}</b><small><i class="pf-dot cl-p" style="background:${ABB_TIPI[e.tipo][1]}"></i>${e.fatto ? (e.tipo === "div" ? "incassato" : e.tipo === "pac" ? "versata" : "pagato") : e.tipo === "ob" ? "scadenza obiettivo" : fraQuanto(e.d)}${e.annuale ? " · annuale" : ""}</small></div>
    <b class="vl${e.tipo === "div" ? " up-t" : ""}">${valoreEv(e)}</b></div>`; };
function renderInArrivo(){
  const box = $("arrivoBox"); if(!box) return;
  if(!sch || !sch.spese){ box.innerHTML = ""; return; }
  const L = prossimiEventi(3, 31);
  box.innerHTML = `<section class="sez" style="margin-top:18px"><div class="sez-t" style="align-items:center"><b>In arrivo</b><button type="button" class="btn testo rip" id="apriCal"><span class="ms">calendar_month</span>Calendario</button></div>
    ${L.length ? `<div class="carta cl-arr">${L.map(rigaEv).join("")}</div>` : `<div class="vuoto" style="padding:14px">Niente nei prossimi 30 giorni.</div>`}</section>`;
  $("apriCal").onclick = apriSchedaCalendario;
  const c = box.querySelector(".cl-arr"); if(c) c.onclick = apriSchedaCalendario;
}

/* ── calendario ── */
function apriSchedaCalendario(){
  apriScheda({ k:oggiK(), g:null, testa: () => ({ icona:"calendar_month", colore:"var(--pri)", nome:"Calendario", sub:"Abbonamenti, PAC e dividendi" }), corpo: renderCalendario });
}
function renderCalendario(box){
  const def = schPila[schPila.length-1], K = oggiK(), x = daK(def.k), L = agendaMese(def.k), oggi = oggiData();
  const n = new Date(x.a, x.m, 0).getDate(), vuoti = (new Date(x.a, x.m-1, 1).getDay() + 6) % 7;
  const per = {}; L.forEach(e => (per[e.d.getDate()] = per[e.d.getDate()] || []).push(e));
  const tot = t => L.filter(e => t.indexOf(e.tipo) >= 0).reduce((s, e) => s + e.v, 0);
  const celle = Array.from({length:vuoti}, () => `<span></span>`).join("") + Array.from({length:n}, (_, i) => {
    const g = i + 1, ev = per[g] || [], d = new Date(x.a, x.m-1, g), tipi = [...new Set(ev.map(e => e.tipo))];
    return `<button type="button" class="cl-g${+d === +oggi ? " oggi" : ""}${def.g === g ? " sel" : ""}${d < oggi ? " prima" : ""}" data-g="${g}"${ev.length ? "" : " disabled"} aria-label="${g} ${MESI[x.m-1]}${ev.length ? ": " + esc(ev.map(e => e.nome).join(", ")) : ""}">
      <b>${g}</b><span>${tipi.slice(0,3).map(t => `<i style="background:${ABB_TIPI[t][1]}"></i>`).join("")}</span></button>`; }).join("");
  const lista = def.g ? (per[def.g] || []) : L, poi = lista.filter(e => !e.fatto), gia = lista.filter(e => e.fatto).reverse();
  const usati = [...new Set(L.map(e => e.tipo))];
  box.innerHTML = `<div class="carta" style="margin-top:6px"><div class="cl-nav"><button type="button" class="frec rip" data-p="-1" aria-label="Mese prima"${def.k <= K - 12 ? " disabled" : ""}><span class="ms">chevron_left</span></button>
      <b>${MESI[x.m-1]} ${x.a}</b><button type="button" class="frec rip" data-p="1" aria-label="Mese dopo"${def.k >= K + 12 ? " disabled" : ""}><span class="ms">chevron_right</span></button></div>
      <div class="cl-set">${["L","M","M","G","V","S","D"].map(s => `<small>${s}</small>`).join("")}</div><div class="cl-gr">${celle}</div>
      ${usati.length ? `<div class="rn-leg cl-leg">${usati.map(t => `<span><i style="background:${ABB_TIPI[t][1]}"></i>${ABB_TIPI[t][0]}</span>`).join("")}</div>` : ``}
      <div class="pf-stats">${tileStat("Escono", eur0(tot(["spesa","prog"])))}${tileStat("Investi", eur0(tot(["pac"])))}${tileStat("Entrano", eur0(tot(["div"])), "", "up-t")}</div></div>
    ${def.g ? `<button type="button" class="btn testo rip" id="clTutti" style="margin-top:10px"><span class="ms">close</span>Solo il ${def.g} ${MESI3[x.m-1]}: mostra tutto il mese</button>` : ``}
    ${poi.length ? `<section class="sez"><div class="sez-t"><b>In arrivo</b><span>importi stimati con ~</span></div><div class="carta">${poi.map(rigaEv).join("")}</div></section>` : ``}
    ${gia.length ? `<section class="sez"><div class="sez-t"><b>Già successi</b><span>${gia.length}</span></div><div class="carta">${gia.map(rigaEv).join("")}</div></section>` : ``}
    ${L.length ? `` : vuotoSch("Niente in questo mese.")}`;
  box.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { vibra("tap"); def.k += Number(b.dataset.p); def.g = null; disegnaScheda(true); });
  box.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { vibra("tap"); def.g = def.g === +b.dataset.g ? null : +b.dataset.g; disegnaScheda(true); });
  if($("clTutti")) $("clTutti").onclick = () => { def.g = null; disegnaScheda(true); };
}

/* ══════════ migliorie d'uso ══════════ */

/* Nuova spesa: quanto resta nella categoria scelta, contando l'importo che stai scrivendo */
function restaCategoria(voce, v){
  const b = budgetMese && budgetMese.b ? Number(budgetMese.b[voce.primary]) || 0 : 0;
  if(!b || !totali.perCategoria) return "";
  const dopo = b - (Number(totali.perCategoria[voce.primary]) || 0) - (v || 0);
  return `<span class="${dopo < 0 ? "down-t" : ""}">${esc(voce.primary)}: ${dopo < 0 ? eur0(-dopo) + " oltre" : (v ? "dopo restano " : "restano ") + eur0(dopo)} su ${eur0(b)}</span>`;
}

/* Ricerca su tutte le spese di tutti gli anni (se c'è la copia sul telefono) */
function cercaOvunque(q){
  const p = q.split(/\s+/), t = righeSch().filter(e => { const s = [e.desc, e.primary, e.secondary, e.broker, e.note, MESI[e.m-1], e.a].join(" ").toLowerCase(); return p.every(x => s.indexOf(x) >= 0); });
  t.sort((x, y) => y.k - x.k || y.d - x.d || y.riga - x.riga);
  const K = oggiK(), a12 = somma(t.filter(e => e.k > K - 12 && e.k <= K));
  if(!t.length) return `<div class="vuoto"><span class="ms">search_off</span>Nessuna spesa con «${esc(q)}».</div>`;
  return `<div class="carta cr-tot"><div><span>${t.length} spes${t.length === 1 ? "a" : "e"}</span><b>${eur0(somma(t))}</b></div><div><span>Ultimi 12 mesi</span><b>${eur0(a12)}</b></div><div><span>Al mese</span><b>${eur0(a12 / 12)}</b></div></div>
    <div class="lista">${t.slice(0, 40).map(e => rigaSpesa(e)).join("")}</div>${t.length > 40 ? `<div class="cnota">Le 40 più recenti di ${t.length}. Aggiungi un mese o un anno per restringere.</div>` : ``}`;
}
$("list").addEventListener("click", ev => {
  const r = ev.target.closest('[data-sc^="sp|"]'); if(!r) return;
  ev.stopImmediatePropagation(); const e = righeSch()[Number(r.dataset.sc.split("|")[1])]; if(e) apriSchedaSpesa(e);
}, true);

/* Mese: si cambia mese anche scorrendo col dito */
(() => {
  let x0 = 0, y0 = 0, ok = false;
  const v = $("viewSum");
  v.addEventListener("touchstart", e => { ok = e.touches.length === 1 && !e.target.closest("canvas,input,.seg,.chip"); if(ok){ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; } }, {passive:true});
  v.addEventListener("touchend", e => {
    if(!ok) return; ok = false;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if(Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return;
    const b = $(dx < 0 ? "meseDopo" : "mesePrima"); if(b.disabled) return;
    b.click();
    $("sumbody").classList.remove("da-dx", "da-sx"); void $("sumbody").offsetWidth; $("sumbody").classList.add(dx < 0 ? "da-dx" : "da-sx");
  }, {passive:true});
})();

// tutta la carta di Oggi apre il budget
// dopo mezzanotte la carta riparte con la quota del giorno nuovo
document.addEventListener("visibilitychange", () => { if(!document.hidden) sicuro(renderQuota); });
$("qcard").addEventListener("click", e => { if(!e.target.closest("[data-azione]") && haLocale()) apriSchedaBudget(); });
sicuro(renderQuota); sicuro(renderInArrivo);
