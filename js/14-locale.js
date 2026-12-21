/* ══════════ MESE E ANNO CALCOLATI SUL TELEFONO ══════════
   Con la copia delle spese di Schede.gs (sch) l'app non chiede più al foglio
   il riepilogo di ogni mese o le statistiche degli anni: li calcola qui, con le
   stesse regole di riepilogoMese() e statisticheAnnuali() in Spese.gs.
   Cambiare mese o anno è istantaneo e funziona anche offline.
   Le spese ancora in coda (non ancora nel foglio) sono già contate.
   Il foglio resta l'originale: a ogni apertura l'app gli chiede se qualcosa è
   cambiato e, se sì, riscarica la copia. Senza Schede.gs si torna a chiedere al foglio. */

const SOGLIA_STRAORD = 100, CAT_STRAORD = ["Travel"], MESI_STORICO_L = 3, GIORNI_FIDUCIA = 14;
const eStraord = (v, p) => v >= SOGLIA_STRAORD || CAT_STRAORD.indexOf(String(p)) !== -1;
const haLocale = () => !!(sch && Array.isArray(sch.spese));

function oggiRoma(){
  const n = new Date();
  return { anno:n.getFullYear(), mese:n.getMonth()+1, giorno:n.getDate() };
}

/* righe del foglio + spese in coda, come [{a,m,d,v,p,desc}] */
function righeLocali(){
  const out = righeSch().map(e => ({ a:e.a, m:e.m, d:e.d, v:e.v, p:e.primary, desc:e.desc }));
  coda.filter(c => c.stato !== "errore").forEach(c => {
    const s = c.spesa, v = Number(s.v) || 0; if(!v) return;
    const voce = voceDaNome(s.desc);
    out.push({ a:Number(s.a) || annoPerMese(Number(s.m)), m:Number(s.m), d:Number(s.d) || 0, v:v,
      p:c.primary || (voce ? voce.primary : ""), desc:String(s.desc) });
  });
  return out;
}

function ritmoStoricoL(R, mese, anno, fissi){
  const ritmi = [];
  let m = mese, a = anno;
  for(let k = 0; k < MESI_STORICO_L; k++){
    m--; if(m < 1){ m = 12; a--; }
    let base = 0, n = 0;
    R.forEach(r => { if(r.a !== a || r.m !== m || !r.v) return; n++; if(!eStraord(r.v, r.p) && !fissi.has(r.desc)) base += r.v; });
    if(n) ritmi.push(base / new Date(a, m, 0).getDate());
  }
  return ritmi.length ? ritmi.reduce((x, y) => x + y, 0) / ritmi.length : null;
}

function riepilogoLocale(mese, anno){
  const oggi = oggiRoma(), R = righeLocali();
  const dati = R.filter(r => r.a === anno);
  if(!dati.length && !R.some(r => r.a === anno - 1)) return null;
  const kM = anno*12 + mese, kO = oggi.anno*12 + oggi.mese;
  const stato = kM === kO ? "corrente" : kM < kO ? "chiuso" : "futuro";
  const giorniMese = new Date(anno, mese, 0).getDate();
  const giorniTrascorsi = stato === "corrente" ? oggi.giorno : stato === "chiuso" ? giorniMese : 0;
  const perGiorno = new Array(giorniMese).fill(0), perCategoria = {};
  // gli abbonamenti non fanno parte del ritmo: si contano uno per uno, alla loro data
  const fissi = nomiFissi(), arrivo = stato === "chiuso" ? { tot:0, lista:[] } : daArrivare(mese, anno);
  let fissiAOggi = 0;
  let totale = 0, spesoAOggi = 0, straordAOggi = 0, numStraord = 0, senzaCategoria = 0;
  const mesePrec = mese > 1 ? mese - 1 : 12, annoPrec = mese > 1 ? anno : anno - 1;
  const nelConfronto = d => stato === "chiuso" || d <= giorniTrascorsi;
  let totalePrec = 0, totalePrecParziale = 0, minSpesa = null, maxSpesa = null, numSpese = 0;

  R.forEach(r => {
    if(!r.v) return;
    if(r.a === anno && r.m === mese){
      totale += r.v; numSpese++;
      if(r.d >= 1 && r.d <= giorniMese) perGiorno[r.d - 1] += r.v;
      if(r.p) perCategoria[r.p] = (perCategoria[r.p] || 0) + r.v; else senzaCategoria += r.v;
      if(!(r.d > giorniTrascorsi)){ spesoAOggi += r.v; if(eStraord(r.v, r.p)){ straordAOggi += r.v; numStraord++; } else if(fissi.has(r.desc)) fissiAOggi += r.v; }
      const voce = { desc:r.desc, valore:r.v, giorno:r.d, primary:r.p || "" };
      if(r.v > 0 && (!minSpesa || r.v < minSpesa.valore)) minSpesa = voce;
      if(!maxSpesa || r.v > maxSpesa.valore) maxSpesa = voce;
    } else if(r.a === annoPrec && r.m === mesePrec){
      totalePrec += r.v; if(nelConfronto(r.d)) totalePrecParziale += r.v;
    }
  });

  const cumulata = []; let acc = 0; perGiorno.forEach(v => { acc += v; cumulata.push(acc); });
  const media = giorniTrascorsi > 0 ? spesoAOggi / giorniTrascorsi : 0;
  const ritmoMese = giorniTrascorsi > 0 ? (spesoAOggi - straordAOggi - fissiAOggi) / giorniTrascorsi : null;
  const ritmoStorico = stato === "chiuso" ? null : ritmoStoricoL(R, mese, anno, fissi);
  let ritmo = 0;
  if(stato !== "chiuso"){
    if(ritmoMese === null) ritmo = ritmoStorico || 0;
    else if(ritmoStorico === null) ritmo = ritmoMese;
    else { const peso = Math.min(1, giorniTrascorsi / GIORNI_FIDUCIA); ritmo = peso*ritmoMese + (1-peso)*ritmoStorico; }
  }
  const proiezione = totale + ritmo * (giorniMese - giorniTrascorsi) + arrivo.tot;
  const giorniChiusi = stato === "corrente" ? giorniTrascorsi - 1 : giorniTrascorsi;
  let piuCaro = { giorno:0, valore:0 }, giorniZero = 0;
  perGiorno.slice(0, giorniTrascorsi).forEach((v, i) => {
    if(v > piuCaro.valore) piuCaro = { giorno:i+1, valore:v };
    if(i < giorniChiusi && v === 0) giorniZero++;
  });
  const categorie = Object.keys(perCategoria).map(k => ({ nome:k, valore:perCategoria[k] })).sort((a, b) => b.valore - a.valore);
  const budget = Object.assign({}, sch.budget || {});
  const tetto = budget.TOTALE || 0;
  const giorniRimasti = stato === "corrente" ? giorniMese - giorniTrascorsi + 1 : stato === "futuro" ? giorniMese : 0;
  const spesoOggi = stato === "corrente" ? perGiorno[giorniTrascorsi - 1] : 0;
  return {
    mese, anno, stato, meseCorrente: stato === "corrente", totale, spesoAOggi, programmate: totale - spesoAOggi, spesoOggi,
    perGiorno, cumulata, giorniMese, giorniTrascorsi, giorniRimasti, media, ritmo, ritmoMese, ritmoStorico,
    straordinarie: { totale:straordAOggi, num:numStraord, soglia:SOGLIA_STRAORD }, proiezione, categorie, piuCaro, giorniZero,
    mesePrec, totalePrec, totalePrecParziale, annoPrec,
    confronto: stato === "futuro" ? null : { tipo: stato === "corrente" ? "pari giorno" : "mese intero",
      attuale: stato === "corrente" ? spesoAOggi : totale, precedente: totalePrecParziale, mese: mesePrec, anno: annoPrec },
    senzaCategoria, minSpesa, maxSpesa, numSpese, mediaSpesa: numSpese ? totale / numSpese : 0,
    budget, tetto, residuo: tetto ? tetto - totale : 0,
    quotaOggi: stato === "corrente" && tetto ? Math.max(0, tetto - arrivo.tot - (totale - spesoOggi)) / giorniRimasti : 0,
    inArrivo: arrivo.tot, arrivi: arrivo.lista.map(x => ({ g:x.d.getDate(), v:x.v, nome:x.nome })),
    locale: true
  };
}

function statisticheLocali(){
  const oggi = oggiRoma(), R = righeLocali();
  const perAnno = {};
  R.forEach(r => {
    if(!r.v || !(r.m >= 1 && r.m <= 12)) return;
    const A = perAnno[r.a] || (perAnno[r.a] = { mensili:new Array(12).fill(0), totale:0, righe:0, ytd:0, categorie:{} });
    A.mensili[r.m-1] += r.v; A.totale += r.v; A.righe++;
    if(r.m < oggi.mese || (r.m === oggi.mese && r.d <= oggi.giorno)) A.ytd += r.v;
    if(r.p) A.categorie[r.p] = (A.categorie[r.p] || 0) + r.v;
  });
  const anni = Object.keys(perAnno).map(Number).sort((a, b) => a - b).map(anno => {
    const r = perAnno[anno], mesiAttivi = r.mensili.filter(v => v > 0).length;
    let piuAlto = { mese:0, valore:0 }, piuBasso = { mese:0, valore:Infinity };
    r.mensili.forEach((v, i) => { if(v > piuAlto.valore) piuAlto = { mese:i+1, valore:v }; if(v > 0 && v < piuBasso.valore) piuBasso = { mese:i+1, valore:v }; });
    if(piuBasso.valore === Infinity) piuBasso = { mese:0, valore:0 };
    return { anno, mensili:r.mensili, totale:r.totale, ytd:r.ytd, righe:r.righe, mesiAttivi,
      media: mesiAttivi ? r.totale / mesiAttivi : 0, piuAlto, piuBasso,
      categorie: Object.keys(r.categorie).map(k => ({ nome:k, valore:r.categorie[k] })).sort((a, b) => b.valore - a.valore) };
  });
  return { anni, meseCorrente:oggi.mese, annoCorrente:oggi.anno, locale:true };
}

/* ── aggancio a Mese e Anno: se c'è la copia, niente richieste al foglio ── */
const caricaRiepilogoFoglio = caricaRiepilogo;
caricaRiepilogo = function(sottofondo){
  if(!haLocale()) return caricaRiepilogoFoglio(sottofondo);
  if(!sottofondo) segmentiMesi();
  const m = parseInt($("mm").value,10) || new Date().getMonth()+1, a = getAnno();
  const r = riepilogoLocale(m, a);
  delete inVolo.sum; delete ultimaRichiesta.sum;          // una risposta del foglio ancora in viaggio non sovrascrive
  vecchi.sum = false;
  if(!r){ riep = null; if(vista === "sum") $("sumbody").innerHTML = `<div class="vuoto">Nessun dato per questo mese.</div>`; return; }
  riep = r; riepChiave = chiaveMese();
  ricordaBudget(r.budget);
  if(vista === "sum") renderRiepilogo();
  sicuro(renderBudgetFields);
};
const caricaAnniFoglio = caricaAnni;
caricaAnni = function(sottofondo){
  if(!haLocale()) return caricaAnniFoglio(sottofondo);
  sicuro(caricaFlussi);
  delete inVolo.year; delete ultimaRichiesta.year;
  vecchi.year = false;
  stat = statisticheLocali();
  if(!stat.anni.length){ if(vista === "year") $("yearbody").innerHTML = `<div class="vuoto">Nessuna spesa registrata.</div>`; return; }
  if(vista === "year") renderAnni();
};

/* copia nuova dal foglio (o modificata qui): ridisegna quello che si vede */
function datiCambiati(){
  riep = null; stat = null;
  if(vista === "sum") caricaRiepilogo(); else caricaRiepilogo(true);
  if(vista === "year") caricaAnni();
  sicuro(renderQuota);
  if(typeof renderInArrivo === "function") sicuro(renderInArrivo);
}
function salvaCopia(){ if(sch){ delete sch._righe; ricordaDati("sch", sch); } }

/* una spesa appena scritta entra subito nella copia, senza aspettare il foglio */
function aggiungiACopia(s, res){
  if(!haLocale() || !res || !res.ok || !res.riga) return;
  const a = Number(res.anno || s.a), v = Number(s.v) || 0;
  sch.spese = sch.spese.filter(x => !(x[0] === a && x[9] === res.riga));
  sch.spese.push([a, Number(s.m), Number(s.d) || 0, String(s.desc), v, String(s.broker || ""),
    String(res.primary || ""), String(res.secondary || ""), String(s.note || ""), res.riga, v]);
  delete sch.hash;                       // la copia non è più identica al foglio: alla prossima apertura si riscarica
  salvaCopia(); datiCambiati();
}
function togliDaCopia(a, riga){
  if(!haLocale()) return;
  sch.spese = sch.spese.filter(x => !(x[0] === Number(a) && x[9] === Number(riga)));
  delete sch.hash; salvaCopia(); datiCambiati();
}

/* all'apertura e al rientro nell'app: chiede al foglio se è cambiato qualcosa */
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "visible" && cfg.url && cfg.pin) caricaSchede(true).catch(() => {});
});
if(haLocale()){ invalida("sum", "year"); datiCambiati(); }
if(cfg.url && cfg.pin) caricaSchede(true).catch(() => {});
