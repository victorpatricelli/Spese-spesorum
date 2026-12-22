/* ══════════ AGENDA: COSA ESCE E COSA ENTRA ══════════
   Un elenco solo di eventi con data, usato dal calendario, dalla carta
   «In arrivo» e dalla previsione del mese:
   · abbonamenti e voci di casa (data tipica degli ultimi addebiti);
   · spese già registrate con data futura;
   · dividendi attesi (stesso mese dell'anno prima, se c'è; se no l'ultimo);
   · rate del PAC; scadenze degli obiettivi.
   Sta prima di 14-locale.js, che lo usa per la previsione. */

const ABB_TIPI = { spesa:["Abbonamenti e casa","var(--bad)"], prog:["Già registrate","var(--c-altro)"], pac:["PAC","var(--pri)"],
  div:["Dividendi","var(--good)"], ob:["Obiettivi","var(--c7)"] };
const aMezzanotte = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const oggiData = () => aMezzanotte(new Date());
const kData = d => kMese(d.getFullYear(), d.getMonth() + 1);
const giornoIn = (k, g) => { const x = daK(k); return new Date(x.a, x.m - 1, Math.min(g || 1, new Date(x.a, x.m, 0).getDate())); };

/* analisiAbbonamenti() scorre tutte le spese: si rifà solo se le spese o il giorno cambiano */
let abbMemo = null;
function abbonamenti(){
  const R = righeSch(), g = oggiData().getTime();
  if(!abbMemo || abbMemo.R !== R || abbMemo.g !== g) abbMemo = { R:R, g:g, L:analisiAbbonamenti().filter(x => x.tipo !== "fermo") };
  return abbMemo.L;
}
const nomiFissi = () => new Set(abbonamenti().filter(x => x.tipo === "mensile").map(x => x.nome));

/* addebiti attesi di un mese, quelli non ancora registrati */
function addebitiMese(k){
  const K = oggiK(); if(k < K) return [];
  const out = [];
  abbonamenti().forEach(x => {
    let g = x.giorno;
    if(x.tipo === "annuale"){
      if(!x.prossimo || k < kData(x.prossimo) || (k - kData(x.prossimo)) % 12) return;
      g = x.prossimo.getDate();
    } else {
      if(k === K){
        if(x.ult.k >= K) return;                                             // già addebitato
        if(coda.some(c => ricK(c.spesa.desc) === ricK(x.nome) && Number(c.spesa.m) === daK(K).m)) return;
        // il foglio sa quali ricorrenti hai saltato e il giorno esatto delle altre
        if(typeof ricCaricate !== "undefined" && ricCaricate){
          const r = ricTrova(x.nome); if(!r) return;
          g = r.giorno || g;
        }
      }
      if(x.ult.k > K && k <= x.ult.k) return;
    }
    out.push({ d:giornoIn(k, g), tipo:"spesa", nome:x.nome, v:x.ult.v, primary:x.primary, annuale:x.tipo === "annuale" });
  });
  return out;
}

/* dividendi: chi paga con regolarità e hai ancora in portafoglio */
function dividendiAttesi(){
  const D = (sch && sch.dividendi) || [], per = {}, oggi = oggiData();
  D.forEach(x => (per[x[1]] = per[x[1]] || []).push({ d:x[0], n:x[2], k:kMese(+x[0].slice(0,4), +x[0].slice(5,7)) }));
  const out = [];
  Object.keys(per).forEach(nome => {
    const L = per[nome].sort((a, b) => a.d < b.d ? -1 : 1);
    if(L.length < 2 || !(port && port.posizioni && port.posizioni.lista.some(p => p.nome === nome && p.quote > 0))) return;
    const gap = []; for(let i = 1; i < L.length; i++) if(L[i].k > L[i-1].k) gap.push(L[i].k - L[i-1].k);
    if(!gap.length) return;
    gap.sort((a, b) => a - b);
    const passo = gap[Math.floor(gap.length / 2)], u = L[L.length-1]; if(passo > 12) return;
    let k = u.k + passo; const g = +u.d.slice(8,10);
    while(giornoIn(k, g) < oggi) k += passo;
    out.push({ nome:nome, passo:passo, k:k, g:g, lista:L, ult:u });
  });
  return out;
}
const stimaDiv = (x, k) => { const y = x.lista.filter(e => e.k === k - 12); return y.length ? y.reduce((t, e) => t + e.n, 0) : x.ult.n; };

/* PAC: giorno tipico delle ultime rate, dal mese dopo l'ultima */
function prossimaRata(){
  const rate = sch ? ratePac() : []; if(!rate.length) return null;
  const gg = rate.slice(-3).map(r => +r.d.slice(8,10)).sort((a, b) => a - b), g = gg[Math.floor(gg.length / 2)];
  const u = rate[rate.length-1]; let k = kMese(+u.d.slice(0,4), +u.d.slice(5,7)) + 1;
  while(giornoIn(k, g) < oggiData()) k++;
  const pos = port && port.posizioni ? port.posizioni.lista : [];
  const tot = u.righe.reduce((t, r) => { const p = pos.find(x => x.nome === r.titolo); return t + r.q * (p && p.quote ? p.valore / p.quote : r.p); }, 0);
  return { d:giornoIn(k, g), k:k, g:g, tot:tot };
}

/* tutti gli eventi futuri di un mese */
function eventiMese(k){
  const oggi = oggiData(), K = oggiK(), out = addebitiMese(k);
  righeLocali().forEach(r => { if(r.d && kMese(r.a, r.m) === k){ const d = new Date(r.a, r.m-1, r.d); if(d > oggi) out.push({ d:d, tipo:"prog", nome:r.desc, v:r.v, primary:r.p }); } });
  dividendiAttesi().forEach(x => { if(k >= x.k && (k - x.k) % x.passo === 0) out.push({ d:giornoIn(k, x.g), tipo:"div", nome:x.nome, v:stimaDiv(x, k) }); });
  const p = prossimaRata(); if(p && k >= p.k) out.push({ d:giornoIn(k, p.g), tipo:"pac", nome:"Rata del PAC", v:p.tot });
  if(typeof obiettivi !== "undefined") obiettivi.lista.forEach(o => { if(o.entro && kDaM(o.entro) === k) out.push({ d:giornoIn(k, 31), tipo:"ob", nome:o.nome, v:o.importo, id:o.id }); });
  return out.sort((a, b) => a.d - b.d);
}
/* quelli già successi: addebiti, dividendi incassati, rate */
function fattiMese(k){
  const nomi = new Set(abbonamenti().map(x => x.nome)), oggi = oggiData(), out = [], m = chiaveIncome(k);
  righeSch().forEach((e, i) => { if(e.k === k && e.d && nomi.has(e.desc) && dataSpesa(e) <= oggi) out.push({ d:dataSpesa(e), tipo:"spesa", nome:e.desc, v:e.v, primary:e.primary, fatto:true, i:i }); });
  ((sch && sch.dividendi) || []).forEach(x => { if(x[0].slice(0,7) === m) out.push({ d:giornoIn(k, +x[0].slice(8,10)), tipo:"div", nome:x[1], v:x[2], fatto:true }); });
  ratePac().forEach(r => { if(r.d.slice(0,7) === m) out.push({ d:giornoIn(k, +r.d.slice(8,10)), tipo:"pac", nome:"Rata del PAC", v:r.tot, fatto:true }); });
  return out;
}
const agendaMese = k => fattiMese(k).concat(eventiMese(k)).sort((a, b) => a.d - b.d);

/* abbonamenti ancora da pagare in un mese: totale e giorno (per il grafico) */
function daArrivare(mese, anno){
  if(!sch || !sch.spese) return { tot:0, lista:[] };
  const L = addebitiMese(kMese(anno, mese)).sort((a, b) => a.d - b.d);
  return { tot:L.reduce((t, x) => t + x.v, 0), lista:L };
}
