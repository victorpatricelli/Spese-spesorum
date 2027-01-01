/* ══════════ SUGGERIMENTI ══════════
   Tante regole, pochissime a schermo, e a volte nessuna.
   · «Tutto il portafoglio»: il piano del mese (28-piano-mese.js), fermo, e sotto
     un suggerimento solo se c'è qualcosa da dire;
   · Wealth e Settimana: uno, o niente;
   · riquadri di titolo, quote, PAC e dividendi: uno.

   Da dove vengono: obiettivi di «Asset Allocation», riserva, PAC, aree del
   mondo, storico, dividendi, budget. Nessuna previsione sui mercati e nessun
   invito a vendere.

   Una regola è  [id, pagine, tema, peso, funzione(C)]  e la funzione torna null
   oppure { t:titolo, d:testo, ic:icona, az:azione, p:peso diverso, no:cosa evitare }.
   · pagine: P portafoglio, W wealth, S settimana, Q quote, A pac, D dividendi,
     più «e» se è un evento (altre regole e frasi alternative: 29-consigli-altri.js)

   Quando escono da soli:
   · peso da 85 in su: urgente, sempre;
   · evento: appena succede, tre giorni al massimo, poi riposa 20 giorni;
   · tutto il resto: al massimo uno ogni quattro giorni per pagina, e lo stesso
     non torna prima di 25 giorni. Negli altri giorni silenzio.
   Con «Un consiglio» si chiede comunque. Quelli che ignori scendono di voto. */
const CHIAVE_CONS = "spese:consigli";
let consMem = Object.assign({ visti:{}, no:{}, oggi:{} }, (() => { try{ return JSON.parse(localStorage.getItem(CHIAVE_CONS)) || {}; }catch(e){ return {}; } })());
const salvaCons = () => { try{ localStorage.setItem(CHIAVE_CONS, JSON.stringify(consMem)); }catch(e){} };
const CONS_NO = 30, CONS_RIPOSO = 25, CONS_RIPOSO_EV = 20, CONS_DURATA_EV = 3, CONS_PAUSA = 4;   // giorni
const COMM_ETF = 3.5;                            // commissione tipica di un ordine singolo su Fineco
const consGiorno = () => Math.round(oggiMs() / 864e5);

/* ── parole e numeri ── */
const cQ = n => qtN(n) + " " + qtParola(n);
const cN = n => esc(acqNome(n));
const cMesi = n => n === 1 ? "1 mese" : n < 24 ? n + " mesi" : (n / 12).toLocaleString("it-IT", { maximumFractionDigits:1 }) + " anni";
const cGiorni = n => n <= 0 ? "oggi" : n === 1 ? "domani" : "fra " + n + " giorni";
const cElenco = L => L.length < 2 ? L.join("") : L.slice(0, -1).join(", ") + " e " + L[L.length-1];
const cPunti = x => Math.abs(x * 100).toLocaleString("it-IT", { maximumFractionDigits:1 }) + " punti";
const cMaiu = s => s.charAt(0).toUpperCase() + s.slice(1);

/* articolo giusto davanti a una percentuale: «all'8,8%», «lo 0,4%», «dell'1,2%» */
const ART = { al:["all'", "allo "], il:["l'", "lo "], dal:["dall'", "dallo "], del:["dell'", "dello "] };
const articoli = s => s.replace(/(^|[\s(])(al|il|dal|del)(lo)? (\d+)(,\d+)?%/gi, (m, a, p, lo, n, d) => {
  const k = p.toLowerCase(), v = /^8|^11$|^1$/.test(n) ? ART[k][0] : n === "0" ? ART[k][1] : k + " ";
  return a + (p.charAt(0) === k.charAt(0) ? v : cMaiu(v)) + n + (d || "") + "%"; });

/* a quale voce degli obiettivi appartiene un titolo */
const CONS_GRUPPI = [["bond", /bond|obblig|gov|sega|aggregate/i], ["sp", /s&p|cspx|sxr8|vuaa/i], ["eu", /europ|imeu|meud|smea/i],
  ["em", /emerging|xmme|eimi/i], ["az", /satell|azion|single/i], ["mondo", /world|iwda|swda|swrd|vhyl|vwce|acwi/i]];
function consGruppo(nome, ticker, tipo){
  if(tipo && !/etf|obblig|bond/i.test(tipo)) return "az";
  const g = CONS_GRUPPI.find(x => x[1].test(nome + " " + (ticker || ""))); return g ? g[0] : "altro";
}
const CONS_NOMI = { mondo:"World", sp:"S&P 500", eu:"Europa", em:"Emergenti", az:"Azioni singole", bond:"Obbligazioni" };
const AREA_ETF = [[/asia em|latina|medio oriente|africa/i, "em"], [/europa/i, "eu"], [/giappone|pacifico/i, "mondo"], [/nord america|usa/i, "mondo"]];

/* ══════════ il quadro di adesso, calcolato una volta per tutte le regole ══════════ */
let consMemo = null;
function quadro(){
  const firma = [port, tit, sch, budgetMese, consGiorno(), JSON.stringify(piano), JSON.stringify(obiettivi.lista), typeof totali !== "undefined" ? totali.totale : 0];
  if(consMemo && consMemo.firma.every((x, i) => x === firma[i])) return consMemo.C;
  const C = creaQuadro(); consMemo = { firma:firma, C:C }; return C;
}
function creaQuadro(){
  if(!port || !port.posizioni || !port.posizioni.lista.length) return null;
  const C = {}, prova = (f, v) => { try{ const x = f(); return x == null ? v : x; }catch(e){ return v; } };
  const o = new Date(); C.K = oggiK(); C.g = o.getDate(); C.mese = o.getMonth() + 1; C.anno = o.getFullYear();
  C.acq = prova(acquistiTutti, []);
  C.rate = prova(ratePac, []); C.ultRata = C.rate[C.rate.length-1] || null;
  const ms = d => Math.round((oggiMs() - giornoMs(d)) / 864e5);
  C.tot = port.posizioni.lista.reduce((t, p) => t + (p.valore || 0), 0);
  C.pos = port.posizioni.lista.filter(p => p.quote > 0 && p.valore > 0).map(p => {
    const A = C.acq.filter(a => a.n === p.nome), u = A[0], T = prova(() => datiTit(p.nome), null);
    const pr = p.valore / p.quote, M = T ? (T.mesi || []).filter(x => x.pe > 0).slice(-12).map(x => x.pe) : [];
    const mx = M.length >= 6 ? Math.max(pr, ...M) : null;
    return { nome:p.nome, ticker:p.ticker || "", q:p.quote, v:p.valore, pr:pr, peso:p.valore / C.tot, g:consGruppo(p.nome, p.ticker, p.tipo),
      carico:p.costo > 0 ? p.costo / p.quote : null, rend:p.costo > 0 ? p.valore / p.costo - 1 : null,
      oggi:p.varEur != null && p.valore - p.varEur > 0 ? p.varEur / (p.valore - p.varEur) : null,
      ult:u ? { giorni:ms(u.d), pr:u.q > 0 && u.e > 0 ? u.e / u.q : null, q:u.q, d:u.d } : null,
      y:A.filter(a => a.k > C.K - 12).reduce((t, a) => t + a.q, 0), sottoMax:mx ? 1 - pr / mx : null,
      div:prova(() => divQuota(p.nome, p.ticker), null), usd:prova(() => valutaTitolo(p) === "USD", false) };
  });
  C.p = n => C.pos.find(x => x.nome === n);
  const inRata = {}; if(C.ultRata) C.ultRata.righe.forEach(r => { inRata[r.titolo] = (inRata[r.titolo] || 0) + r.q; });
  C.inRata = inRata;

  // voci degli obiettivi: quanto manca e con quale titolo riempirle (quello che compri adesso)
  const a = port.allocazione;
  C.patr = a ? a.totale : C.tot;
  C.voci = a ? prova(() => vociFinali(a, a.totale), []).filter(v => v.modo === "rel" && v.obiettivo > 0).map(v => {
    const g = /bond|obblig/i.test(v.classe || "") ? "bond" : consGruppo(v.nome, "", "");
    const L = C.pos.filter(p => p.g === g);
    const str = g === "az" ? null : L.slice().sort((x, y) => (inRata[y.nome] || 0) * y.pr - (inRata[x.nome] || 0) * x.pr ||
      (x.ult ? x.ult.giorni : 1e5) - (y.ult ? y.ult.giorni : 1e5))[0] || null;
    const base = v.classe ? (a.classi.find(c => c.nome === v.classe) || {}).attuale || 0 : a.totale;
    return { nome:v.nome, et:CONS_NOMI[g] || v.nome, g:g, att:v.attuale, ob:v.obiettivo, manca:v.obiettivo - v.attuale, str:str,
      peso:base ? v.attuale / base : 0, quota:(v.quota || 0), su:v.attuale > v.obiettivo * 1.1, giu:v.attuale < v.obiettivo * .9 };
  }) : [];
  C.voce = g => C.voci.find(v => v.g === g) || null;
  C.sotto = C.voci.filter(v => v.giu && v.g !== "bond" && v.g !== "az").sort((x, y) => y.manca - x.manca);
  C.sopra = C.voci.filter(v => v.su).sort((x, y) => x.manca - y.manca);
  // un titolo «da comprare»: è un ETF, la sua voce non è sopra obiettivo ed è quello che usi adesso
  // due ETF sullo stesso indice: vale solo l'ultimo che hai comprato
  const gemelli = C.pos.filter(p => /iwda|swda|swrd/i.test(p.ticker)).sort((x, y) => (x.ult ? x.ult.giorni : 1e5) - (y.ult ? y.ult.giorni : 1e5));
  C.buono = p => { if(!p || p.g === "az" || p.g === "altro" || gemelli.indexOf(p) > 0) return false; const v = C.voce(p.g); if(!v || v.su) return false;
    return v.str === p || !!inRata[p.nome] || !!(p.ult && p.ult.giorni <= 45); };

  // soldi
  C.mom = prova(momento, null); C.B = prova(buste, { liq:null, fisso:0, messi:0 });
  C.calo = C.mom ? C.mom.calo : null; C.stop = !!C.mom && C.mom.stato === "aspetta";
  C.rata = C.mom && C.mom.rata > 0 ? C.mom.rata : C.ultRata ? C.ultRata.tot : 0;
  C.ora = C.mom && C.mom.ora >= 50 ? C.mom.ora : 0;
  C.extra = C.B.liq == null ? 0 : Math.max(0, C.B.liq - C.B.messi - C.B.fisso - (C.mom ? C.mom.manca : 0));
  C.imp = C.ora || C.rata; C.quando = C.ora ? "Questo mese" : "Con la prossima rata";
  C.fatta = !!C.mom && C.rata > 0 && C.mom.gia >= C.rata * .6;
  C.pross = prova(prossimaRata, null); C.fra = C.pross ? Math.round((C.pross.d - oggiData()) / 864e5) : null;
  C.I = prova(impPiano, null); C.X = C.I ? prova(() => proiezione(C.I, C.patr), null) : null;
  C.eta = C.I ? C.anno - C.I.nascita : null; C.anniP = C.I ? Math.max(0, C.I.pensione - C.eta) : 0;
  C.cresce = (v, n) => v * Math.pow(1 + C.I.rend / 100, n);
  C.gratis = C.eta != null && C.eta < 30;

  // tempo
  C.S = prova(storiaMesi, []); C.ms = C.S.find(x => x.k === C.K - 1) || null;
  C.ult3 = C.S.filter(x => x.k < C.K && x.r != null).slice(-3);
  C.nelMese = k => C.acq.filter(x => x.k === k).reduce((t, x) => t + x.e, 0);
  C.fila = 0; for(let k = C.nelMese(C.K) > 0 ? C.K : C.K - 1; C.nelMese(k) > 0 && C.fila < 60; k--) C.fila++;
  const V = prova(versatiMesi, null);
  C.vAnno = V ? Object.keys(V.mesi).filter(k => Math.floor(k / 12) === C.anno).reduce((t, k) => t + V.mesi[k].v, 0) : null;
  C.vPrec = V ? Object.keys(V.mesi).filter(k => Math.floor(k / 12) === C.anno - 1).reduce((t, k) => t + V.mesi[k].v, 0) : null;
  C.geo = ((tit && tit.geo) || []).filter(x => x.target != null);

  // dividendi
  C.divAnno = C.pos.reduce((t, p) => t + (p.div || 0) * p.q, 0);
  C.paga = C.pos.filter(p => p.div > 0 && C.buono(p)).sort((x, y) => y.div / y.pr - x.div / x.pr)[0] || null;
  const D = (sch && sch.dividendi) || [];
  C.div30 = D.filter(x => { const n = ms(x[0]); return n >= 0 && n <= 35; }).reduce((t, x) => t + x[2], 0);
  C.div12 = D.filter(x => { const n = ms(x[0]); return n >= 0 && n < 365; }).reduce((t, x) => t + x[2], 0);
  C.attesi = prova(() => dividendiAttesi().map(x => { const d = giornoIn(x.k, x.g); return { nome:x.nome, n:stimaDiv(x, x.k), d:d, fra:Math.round((d - oggiData()) / 864e5) }; }).sort((x, y) => x.fra - y.fra), []);

  // spese
  C.oggi = prova(contiOggi, null); C.av = C.oggi ? prova(() => avanzo(C.oggi), null) : null;
  C.tetto = budgetMese && budgetMese.b ? Number(budgetMese.b.TOTALE) || 0 : 0;
  C.speseP = prova(() => perMese(righeSch(), C.K - 1, C.K - 1)[0], 0);
  C.etf = C.pos.filter(p => C.buono(p)).sort((x, y) => (inRata[y.nome] || 0) * y.pr - (inRata[x.nome] || 0) * x.pr)[0] || null;   // l'ETF di riferimento
  C.piano = C.stop ? [] : prova(() => quoteDa(C, C.imp), []);
  return quadroPiu(C);
}

/* quali e quante quote intere con x euro: diviso in proporzione a quanto manca a
   ogni voce azionaria, poi col resto un'altra quota dove serve di più */
function quoteDa(C, x){
  let L = C.voci.filter(v => v.str && v.g !== "bond" && v.g !== "az" && v.manca > 0), peso = v => v.manca;
  if(!L.length){ L = C.voci.filter(v => v.str && v.g !== "bond" && v.g !== "az" && !v.su); peso = v => v.ob; }
  L = L.sort((y, z) => peso(z) - peso(y)).slice(0, 3);                 // al massimo tre voci: una rata, non un mercatino
  const tot = L.reduce((t, v) => t + peso(v), 0); if(!(tot > 0) || !(x > 0)) return [];
  // se nella rata la stessa voce ha più ETF (World SPDR e VHYL), si divide come nella rata
  const R = L.flatMap(v => { const S = C.pos.filter(p => p.g === v.g && C.inRata[p.nome] && C.buono(p)), T = S.length > 1 ? S : [v.str], w = T.reduce((t, p) => t + (C.inRata[p.nome] || 1) * p.pr, 0);
    return T.map(p => { const e = x * peso(v) / tot * (C.inRata[p.nome] || 1) * p.pr / w; return { v:v, n:p.nome, pr:p.pr, e:e, q:Math.floor(e / p.pr + 1e-9) }; }); });
  let resto = x - R.reduce((t, r) => t + r.q * r.pr, 0);
  for(let i = 0; i < 50; i++){
    const r = R.filter(y => y.pr <= resto).sort((y, z) => (z.e - z.q * z.pr) - (y.e - y.q * y.pr))[0]; if(!r) break;
    r.q++; resto -= r.pr;
  }
  const out = R.filter(r => r.q > 0).sort((y, z) => z.q * z.pr - y.q * y.pr);
  out.resto = resto; out.spesa = x - resto; return out;
}
const cPiano = L => cElenco(L.map(r => qtN(r.q) + " " + cN(r.n)));
// altri ETF che compri e contano nella stessa voce, ma non sono nel conto
const cAnche = C => { const p = C.pos.find(x => C.buono(x) && !C.piano.some(r => r.n === x.nome) && C.piano.some(r => r.v.g === x.g)), r = p && C.piano.find(y => y.v.g === p.g); return p ? ` Al posto di ${cN(r.n)} vale anche ${cN(p.nome)}: è nella stessa voce.` : ""; };
const cPrep = L => ["prep", L.map(r => ({ n:r.n, q:r.q }))];
const senzaComm = C => C.gratis ? " Dentro il PAC non paghi commissioni." : "";

/* ══════════ LE REGOLE ══════════ */
const CONSIGLI = [
/* ── quali quote ── */
["quote-mese", "QA", "compra", 72, C => C.piano.length && { ic:"shopping_bag", t:`Il piano del mese: ${cPiano(C.piano)}`,
  d:`Circa ${eur0(C.piano.spesa)}, sulle voci più lontane dal tuo obiettivo.${cAnche(C) || senzaComm(C)}`, az:cPrep(C.piano) }],
["voce-prima", "WSQA", "compra", 62, C => { const v = C.sotto[0]; if(C.stop || !v || !v.str) return null; const n = Math.ceil(v.manca / v.str.pr);
  return { ic:"flag", t:`${v.et}: ${cQ(n)} per arrivare all'obiettivo`, d:`Oggi pesa il ${pc1(v.peso)}, l'obiettivo è ${pcb(v.quota)}%. È la voce più indietro: ${cQ(n)} di ${cN(v.str.nome)} valgono ${eur0(n * v.str.pr)}, da fare un po' alla volta.`, az:["tit", v.str.nome] }; }],
["voce-seconda", "Q", "compra", 52, C => { const v = C.sotto[1]; if(C.stop || !v || !v.str) return null; const n = Math.max(1, Math.floor(C.imp * .35 / v.str.pr));
  return { ic:"flag", t:`Non dimenticare ${v.et}: ${cQ(n)}`, d:`Mancano ${eur0(v.manca)} all'obiettivo. ${cMaiu(cQ(n))} di ${cN(v.str.nome)} costano ${eur0(n * v.str.pr)}, circa un terzo della rata.`, az:cPrep([{ n:v.str.nome, q:n }]) }; }],
["voce-chiude", "WQ", "compra", 74, C => { const v = C.sotto.slice().reverse().find(x => x.str && x.manca <= C.imp); if(C.stop || !v) return null; const n = Math.ceil(v.manca / v.str.pr);
  return { ic:"task_alt", t:`${v.et}: ${cQ(n)} e sei a posto`, d:`Mancano solo ${eur0(v.manca)}: con ${cN(v.str.nome)} ci arrivi in una volta.`, az:cPrep([{ n:v.str.nome, q:n }]) }; }],
["una-in-piu", "QA", "compra", 60, C => { const L = C.piano; if(!L.length || !(L.resto > 0)) return null;
  const r = L.slice().sort((x, y) => x.pr - y.pr)[0], m = r.pr - L.resto; if(!(m > 0 && m <= 25)) return null;
  return { ic:"add_circle", t:`${C.quando}, con ${eur0(Math.ceil(m))} in più: ${cPiano(L.map(x => x === r ? { n:x.n, q:x.q + 1 } : x))}`, d:`La rata da ${eur0(C.imp)} lascia ${eur0(L.resto)} di resto: aggiungendo poco entra una quota in più di ${cN(r.n)}.`, az:cPrep(L.map(x => x === r ? { n:x.n, q:x.q + 1 } : x)) }; }],
["tondo", "Q", "compra", 58, C => { if(C.stop) return null; const L = C.pos.filter(C.buono).map(p => ({ p:p, k:traguardo(p.q) })).filter(x => x.k.manca * x.p.pr <= C.imp && x.k.pct > .3).sort((x, y) => x.k.manca * x.p.pr - y.k.manca * y.p.pr)[0];
  return L && { ic:"trophy", t:`${cN(L.p.nome)}: ${cQ(L.k.manca)} per arrivare a ${qtN(L.k.b)}`, d:`Ne hai ${qtN(L.p.q)}. Costano ${eur0(L.k.manca * L.p.pr)} e la voce non è sopra obiettivo: il numero tondo è solo una scusa in più.`, az:cPrep([{ n:L.p.nome, q:L.k.manca }]) }; }],
["valore-tondo", "Q", "compra", 46, C => { if(C.stop) return null; const L = C.pos.filter(C.buono).map(p => { const s = p.v < 10000 ? 1000 : 5000, b = Math.ceil(p.v / s + 1e-9) * s; return { p:p, b:b, n:Math.ceil((b - p.v) / p.pr) }; }).filter(x => x.n * x.p.pr <= C.imp).sort((x, y) => x.n * x.p.pr - y.n * y.p.pr)[0];
  return L && { ic:"trophy", t:`${cN(L.p.nome)}: ${cQ(L.n)} per arrivare a ${eur0(L.b)}`, d:`Oggi sei a ${eur0(L.p.v)}. Sono ${eur0(L.n * L.p.pr)}, dentro la rata.`, az:cPrep([{ n:L.p.nome, q:L.n }]) }; }],
["sotto-massimo", "PSQ", "compra", 64, C => { if(C.stop) return null; const v = C.sotto.filter(x => x.str && x.str.sottoMax >= .05).sort((x, y) => y.str.sottoMax - x.str.sottoMax)[0]; if(!v) return null; const n = Math.floor(C.imp / v.str.pr); if(n < 1) return null;
  return { ic:"trending_down", t:`${cN(v.str.nome)}: ${pc1(v.str.sottoMax)} sotto il massimo`, d:`È anche sotto obiettivo. Con ${eur0(C.imp)} ne prendi ${cQ(n)}. Può scendere ancora: conta che ti serve, non il prezzo.`, az:["tit", v.str.nome] }; }],
["meno-di-prima", "QA", "compra", 55, C => { if(C.stop) return null; const p = C.pos.filter(x => C.buono(x) && x.ult && x.ult.pr && x.ult.giorni > 10 && x.pr < x.ult.pr * .98).sort((x, y) => x.pr / x.ult.pr - y.pr / y.ult.pr)[0]; if(!p) return null;
  return { ic:"sell", t:`${cN(p.nome)}: costa meno dell'ultima volta`, d:`${eur(p.pr)} contro ${eur(p.ult.pr)} del ${dataCorta(p.ult.d)}: la stessa cifra compra più quote.`, az:["tit", p.nome] }; }],
["piu-di-prima", "PQA", "testa", 42, C => { const p = C.pos.filter(x => C.buono(x) && x.ult && x.ult.pr && x.pr > x.ult.pr * 1.06).sort((x, y) => y.pr / y.ult.pr - x.pr / x.ult.pr)[0]; if(!p) return null;
  return { ic:"trending_up", t:`${cN(p.nome)}: prezzo salito dall'ultimo acquisto`, d:`${pcs(p.pr / p.ult.pr - 1)} dal ${dataCorta(p.ult.d)}. Aspettare che torni a quel prezzo è una scommessa: la rata fa la media da sola.`, az:["tit", p.nome] }; }],
["extra-quote", "PWQ", "compra", 82, C => { if(C.stop || C.extra < 300 || C.extra < C.rata * .25) return null; const L = quoteDa(C, giuA10(C.extra)); if(!L.length) return null;
  return { ic:"savings", t:`Oltre la riserva hai ${eur0(C.extra)}: ${cPiano(L)}`, d:"Rata esclusa. Se non ti servono per spese vicine, puoi usarli per le voci rimaste indietro.", az:cPrep(L) }; }],
["avanzo-quote", "PWQ", "compra", 57, C => { const A = C.av; if(C.stop || !A || !A.ok || A.sotto || !(A.tot >= 40) || !C.etf) return null; const n = Math.floor(A.tot / C.etf.pr); if(n < 1) return null;
  return { ic:"savings", t:`Se il mese va così, avanzano ${cQ(n)}`, d:`A fine mese restano circa ${eur0(A.tot)} oltre la rata: bastano per ${cQ(n)} di ${cN(C.etf.nome)}.` }; }],
["dividendi-quote", "PDQA", "compra", 56, C => { if(C.stop || !C.etf || C.div30 < C.etf.pr) return null; const n = Math.floor(C.div30 / C.etf.pr);
  return { ic:"payments", t:`I dividendi dell'ultimo mese pagano ${cQ(n)}`, d:`Hai incassato ${eur(C.div30)}: se li lasci su Fineco coprono ${cQ(n)} di ${cN(C.etf.nome)} nella prossima rata.` }; }],

/* ── pesi ── */
["sopra-prima", "PWSQA", "pesi", 60, C => { const v = C.sopra.find(x => x.g !== "az" && x.g !== "bond"); return v && { ic:"balance", t:`${v.et}: per ora basta così`, d:`Sei ${eur0(-v.manca)} sopra obiettivo. Non serve vendere: compra altro e il suo peso scende da solo.` }; }],
["sopra-seconda", "PSQ", "pesi", 44, C => { const v = C.sopra.filter(x => x.g !== "az" && x.g !== "bond")[1]; return v && { ic:"balance", t:`Anche ${v.et} è sopra obiettivo`, d:`Pesa il ${pc1(v.peso)} contro il ${pcb(v.quota)}% che vuoi. Per ora non aggiungere quote, guarda le altre voci.` }; }],
["sopra-tempo", "PWA", "pesi", 46, C => { const v = C.sopra.find(x => x.g !== "bond"), q = v && v.quota > 1 ? v.quota / 100 : v && v.quota; if(!v || !(q > 0) || !(C.rata > 0)) return null; const n = Math.ceil((v.att / q - C.tot) / C.rata); if(!(n > 1 && n < 240)) return null;
  return { ic:"hourglass", t:`${v.et}: in linea in circa ${cMesi(n)}`, d:`Senza vendere e a prezzi fermi, mettendo la rata da ${eur0(C.rata)} sulle altre voci.${n > 36 ? " Soldi in più sulle altre voci accorciano i tempi." : ""}` }; }],
["in-linea", "PWS", "pesi", 48, C => C.voci.length > 2 && !C.sotto.length && !C.sopra.length && { ic:"verified", t:"Tutte le voci sono vicine all'obiettivo", d:"Nessuna è fuori di oltre il 10%. Basta dividere la rata secondo i tuoi pesi." }],
["tante-fuori", "PS", "pesi", 40, C => { const n = C.sotto.length + C.sopra.length; return n >= 4 && { ic:"tune", t:`${n} voci lontane dall'obiettivo: una alla volta`, d:`Parti da ${C.sotto[0] ? C.sotto[0].et : "quella più indietro"}. I pesi si sistemano con i versamenti di molti mesi, non con un solo acquisto.` }; }],
["ritmo-sotto", "PWA", "pesi", 48, C => { const v = C.sotto[0], r = v && C.piano.find(x => x.v === v); if(!v || !r) return null; const n = Math.ceil(v.manca / (r.q * r.pr)); if(!(n > 1 && n < 120)) return null;
  return { ic:"hourglass", t:`${v.et}: ancora ${cMesi(n)} a questo ritmo`, d:`Con ${cQ(r.q)} a rata di ${cN(r.n)}, a prezzi fermi. Mancano ${eur0(v.manca)}.` }; }],
["obiettivi-mancano", "P", "pesi", 45, C => !C.voci.length && { ic:"flag", t:"Scrivi i tuoi obiettivi", d:"Nella scheda «Asset Allocation» non trovo percentuali: con quelle l'app sa dirti quali quote mancano." }],
["etf-quota", "PS", "pesi", 34, C => { const e = C.pos.filter(p => p.g !== "az").reduce((t, p) => t + p.peso, 0); return e >= .8 && { ic:"stacks", t:`ETF al ${pc1(e)} dell'investito`, d:"La parte diversificata regge il portafoglio. Le singole azioni spostano poco, ed è il loro posto." }; }],

/* ── obbligazioni ── */
["bond-zero", "PW", "bond", 54, C => { const v = C.voce("bond"); return v && v.att < 1 && !(C.calo >= .1) && { ic:"account_balance", t:"Obbligazioni: sei ancora a zero", d:`L'obiettivo è ${eur0(v.ob)}. Puoi partire con i soldi fuori dalla rata, per esempio ${eur0(Math.ceil(v.ob / 400) * 100)} alla volta per quattro volte.` }; }],
["bond-avvio", "PW", "bond", 50, C => { const v = C.voce("bond"); return v && v.att >= 1 && v.giu && !(C.calo >= .1) && v.str && { ic:"account_balance", t:`Obbligazioni: ${cQ(Math.ceil(v.manca / v.str.pr))} all'obiettivo`, d:`Sei a ${eur0(v.att)} su ${eur0(v.ob)}. Servono ad avere una parte stabile quando le azioni scendono.`, az:["tit", v.str.nome] }; }],
["bond-calo", "PW", "bond", 80, C => { const v = C.voce("bond"); return v && v.giu && C.calo >= .1 && { ic:"account_balance", t:"Obbligazioni: possono aspettare", d:`Con il portafoglio ${pc1(C.calo)} sotto il massimo, secondo la tua regola i nuovi soldi vanno prima alle azioni.` }; }],
["bond-pieno", "PW", "bond", 40, C => { const v = C.voce("bond"); return v && v.att > 0 && !v.giu && { ic:"account_balance", t:v.su ? "Obbligazioni sopra obiettivo" : "Obbligazioni a posto", d:`Hai ${eur0(v.att)} su ${eur0(v.ob)}. I prossimi acquisti possono andare tutti alle azioni.` }; }],
["bond-tasse", "W", "bond", 30, C => { const v = C.voce("bond"); return v && v.giu && { ic:"percent", t:"Titoli di Stato: tasse al 12,5%", d:"Gli ETF di governativi euro pagano meno del 26% degli altri ETF. Conta quando confronti il rendimento con un conto deposito." }; }],

/* ── azioni singole ── */
["az-sopra", "PWSQ", "azioni", 66, C => { const v = C.voce("az"); return v && v.su && { ic:"pie_chart", t:`Azioni singole al ${pc1(v.peso)}: niente nuove quote`, d:`L'obiettivo è ${pcb(v.quota)}%, sei sopra di ${eur0(-v.manca)}. Ogni euro in un ETF riporta l'equilibrio senza vendere.` }; }],
["az-sotto", "PQ", "azioni", 40, C => { const v = C.voce("az"); return v && v.giu && { ic:"pie_chart", t:`C'è spazio per ${eur0(v.manca)} in azioni`, d:`Sono al ${pc1(v.peso)}, l'obiettivo è ${pcb(v.quota)}%. È un limite, non un obbligo: puoi anche restare sotto.` }; }],
["az-linea", "P", "azioni", 30, C => { const v = C.voce("az"); return v && !v.su && !v.giu && { ic:"pie_chart", t:"Azioni singole nella misura giusta", d:`Sono al ${pc1(v.peso)}. Prima di una nuova, decidi quale altra non vuoi più far crescere.` }; }],
["az-nuova", "PW", "azioni", 42, C => { const v = C.voce("az"); if(!v || !v.su) return null; const s = C.pos.filter(p => p.g === "az").reduce((t, p) => t + p.v, 0), e = C.etf; if(!e) return null;
  return { ic:"add_shopping_cart", t:"Un'azione nuova da 2.000 €?", d:`Porterebbe le azioni al ${pc1((s + 2000) / (C.tot + 2000))}. La stessa cifra vale ${cQ(Math.floor(2000 / e.pr))} di ${cN(e.nome)}.` }; }],
["az-grande", "PS", "azioni", 58, C => { const p = C.pos.filter(x => x.g === "az" && x.peso >= .05).sort((x, y) => y.peso - x.peso)[0]; return p && { ic:"warning", t:`${cN(p.nome)} pesa il ${pc1(p.peso)}`, d:`Se perdesse metà del valore, il portafoglio scenderebbe del ${pc1(p.peso / 2)}. Meglio non aggiungerne.`, az:["tit", p.nome] }; }],
["az-regina", "P", "azioni", 34, C => { const L = C.pos.filter(x => x.g === "az").sort((x, y) => y.v - x.v), s = L.reduce((t, p) => t + p.v, 0); return L.length >= 4 && L[0].v / s > .3 && { ic:"pie_chart", t:`${cN(L[0].nome)} è il ${pc1(L[0].v / s)} delle tue azioni`, d:"Le altre contano molto meno: se compri ancora azioni, non partire da questa.", az:["tit", L[0].nome] }; }],
["az-tante", "P", "azioni", 36, C => { const n = C.pos.filter(x => x.g === "az").length; return n >= 10 && { ic:"list", t:`${n} azioni da seguire`, d:"Oltre una decina, ognuna pesa poco ma chiede tempo. Un ETF fa lo stesso lavoro da solo." }; }],
["az-piccole", "P", "azioni", 32, C => { const p = C.pos.filter(x => x.g === "az" && x.peso < .018).sort((x, y) => x.peso - y.peso)[0]; return p && { ic:"zoom_in", t:`${cN(p.nome)}: peso ${pc1(p.peso)}`, d:`Anche con un +30% il portafoglio salirebbe solo dello ${pc1(p.peso * .3)}. Aggiungerne per «farla contare» aumenta solo il rischio.`, az:["tit", p.nome] }; }],
["az-recenti", "PSQ", "azioni", 50, C => { const A = C.acq.filter(a => a.k > C.K - 3), az = A.filter(a => a.t === "az").reduce((t, a) => t + a.e, 0), et = A.reduce((t, a) => t + a.e, 0) - az; return az > 500 && az > et * .5 && { ic:"pie_chart", t:`Negli ultimi 3 mesi ${eur0(az)} in azioni`, d:`In ETF ne hai messi ${eur0(et)}. Per i tuoi obiettivi la parte grande va agli ETF.` }; }],
["az-giu", "PS", "testa", 40, C => { const p = C.pos.filter(x => x.g === "az" && x.rend < -.15).sort((x, y) => x.rend - y.rend)[0]; return p && { ic:"psychology", t:`${cN(p.nome)} a ${pcs(p.rend)}: il carico non conta`, d:"Comprarne altre per abbassare il prezzo medio non cambia l'azienda. Chiediti se oggi la compreresti da zero.", az:["tit", p.nome] }; }],
["az-su", "PS", "testa", 34, C => { const p = C.pos.filter(x => x.g === "az" && x.rend > .3).sort((x, y) => y.rend - x.rend)[0]; return p && { ic:"psychology", t:`${cN(p.nome)} a ${pcs(p.rend)}: niente rincorse`, d:`Ha già fatto la sua parte e pesa il ${pc1(p.peso)}. Aggiungerne perché è salita vuol dire inseguire il prezzo.`, az:["tit", p.nome] }; }],
["az-crolla", "PS", "testa", 78, C => { const p = C.pos.filter(x => x.g === "az" && x.oggi <= -.07).sort((x, y) => x.oggi - y.oggi)[0]; return p && { ic:"bolt", t:`${cN(p.nome)} oggi ${pcs(p.oggi)}`, d:`Sul portafoglio vale ${pcs(p.oggi * p.peso)}. Prima di comprare il ribasso leggi la notizia: domani il prezzo ci sarà ancora.`, az:["tit", p.nome] }; }],
["az-vola", "PS", "testa", 70, C => { const p = C.pos.filter(x => x.g === "az" && x.oggi >= .07).sort((x, y) => y.oggi - x.oggi)[0]; return p && { ic:"bolt", t:`${cN(p.nome)} oggi ${pcs(p.oggi)}`, d:"Bella giornata, ma dopo un salto così comprare di corsa vuol dire pagare l'entusiasmo.", az:["tit", p.nome] }; }],

/* ── aree del mondo ── */
["area-sotto", "PWS", "aree", 52, C => { const x = C.geo.filter(y => y.target - y.quota > .02).sort((y, z) => (z.target - z.quota) - (y.target - y.quota))[0]; if(!x) return null; const g = (AREA_ETF.find(y => y[0].test(x.nome)) || [])[1], v = g && C.voce(g);
  return { ic:"public", t:`${esc(x.nome)}: ${cPunti(x.target - x.quota)} sotto`, d:`Sei al ${pc1(x.quota)}, l'obiettivo è ${pc1(x.target)}.${v && v.str && !v.su ? " La strada è " + cN(v.str.nome) + "." : ""}`, az:v && v.str && !v.su ? ["tit", v.str.nome] : null }; }],
["area-sopra", "PW", "aree", 46, C => { const x = C.geo.filter(y => y.quota - y.target > .02).sort((y, z) => (z.quota - z.target) - (y.quota - y.target))[0]; return x && { ic:"public", t:`${esc(x.nome)}: ${cPunti(x.quota - x.target)} di troppo`, d:`Pesa il ${pc1(x.quota)} contro il ${pc1(x.target)} che vuoi. Scende da sola se compri le altre aree.` }; }],
["area-usa", "PW", "aree", 44, C => { const x = C.geo.find(y => /nord america|usa/i.test(y.nome)), v = C.voce("em"); return x && x.quota > x.target + .01 && v && v.str && !v.su && { ic:"public", t:`USA e Canada al ${pc1(x.quota)}`, d:`Gli Emergenti non ne contengono, il World per circa il 70%: ogni quota di ${cN(v.str.nome)} abbassa questo peso.`, az:["tit", v.str.nome] }; }],
["area-giappone", "PW", "aree", 36, C => { const x = C.geo.find(y => /giappone/i.test(y.nome)), p = C.pos.find(y => /vhyl/i.test(y.nome)); return x && p && x.target > x.quota && { ic:"public", t:`Giappone al ${pc1(x.quota)}, obiettivo ${pc1(x.target)}`, d:"VHYL ne contiene più del World: qualche quota aiuta senza un ETF dedicato.", az:["tit", p.nome] }; }],
["area-linea", "PW", "aree", 32, C => C.geo.length > 3 && C.geo.every(y => Math.abs(y.quota - y.target) <= .02) && { ic:"public", t:"Le aree del mondo sono in linea", d:"Nessuna è fuori di oltre 2 punti. Continua con i pesi di adesso." }],

/* ── doppioni ── */
["doppio-mondo", "PQ", "doppi", 38, C => { const L = C.pos.filter(p => /iwda|swda|swrd/i.test(p.ticker)); if(L.length < 2) return null; const n = L.slice().sort((x, y) => (x.ult ? x.ult.giorni : 1e5) - (y.ult ? y.ult.giorni : 1e5))[0];
  return { ic:"content_copy", t:"Due ETF World, un solo indice", d:`${cElenco(L.map(p => cN(p.nome)))} seguono lo stesso MSCI World e valgono insieme ${eur0(L.reduce((t, p) => t + p.v, 0))}. Continua con ${cN(n.nome)}, l'altro può restare fermo.` }; }],
["doppio-sp", "P", "doppi", 36, C => { const v = C.voce("sp"); return v && v.att > 0 && !v.giu && { ic:"content_copy", t:"L'S&P 500 è già dentro il World", d:"Circa il 70% del World sono azioni americane. Comprare il World aumenta anche quelle, senza aggiungere quote di S&P." }; }],

/* ── liquidità ── */
["riserva-vuota", "W", "liquidita", 96, C => C.stop && { ic:"savings", t:"Prima la riserva, poi le quote", d:`Hai ${eur0(C.B.liq)} su ${eur0(C.B.fisso)}: sei vicino a metà. Salta gli extra, e se serve anche la rata, finché non risale.`, az:["mom"] }],
["riserva-sotto", "PW", "liquidita", 58, C => { const m = C.B.liq == null ? 0 : C.B.fisso + C.B.messi - C.B.liq; return !C.stop && m >= 50 && { ic:"savings", t:`Mancano ${eur0(m)} alla riserva`, d:"La rata va avanti. Gli acquisti extra aspettano che la liquidità torni al suo posto.", az:["mom"] }; }],
["riserva-dopo-rata", "PWA", "liquidita", 62, C => { if(C.stop || C.B.liq == null || C.fatta || !(C.rata > 0)) return null; const r = C.B.liq - C.B.messi - C.rata; return r < C.B.fisso * .9 && { ic:"savings", t:`Dopo la rata resteranno ${eur0(Math.max(0, r))}`, d:`La riserva che vuoi è ${eur0(C.B.fisso)}: le prossime entrate servono prima a riempirla.`, az:["mom"] }; }],
["riserva-piena", "PW", "liquidita", 40, C => C.B.liq != null && C.B.fisso > 0 && Math.abs(C.extra) < 300 && C.B.liq - C.B.messi >= C.B.fisso && { ic:"savings", t:"La riserva è piena", d:"Da qui in poi quello che avanza può diventare quote." }],
["extra-tanto", "W", "liquidita", 84, C => C.rata > 0 && C.extra > C.rata * 3 && { ic:"savings", t:`${eur0(C.extra)} fermi oltre la riserva`, d:`Investirli subito in media rende di più. Se ti pesa, dividili in tre mesi da ${eur0(C.extra / 3)} con date già scelte.`, az:["mom"] }],
["extra-poco", "WA", "liquidita", 46, C => C.extra >= 30 && C.extra < 300 && { ic:"savings", t:`${eur0(C.extra)} in più: mettili nella rata`, d:C.gratis ? "Da soli pagherebbero la commissione, dentro il PAC no." : "Da soli la commissione peserebbe troppo: uniscili alla prossima rata." }],
["obiettivo-vicino", "PW", "liquidita", 68, C => { const x = obiettivi.lista.filter(o => o.entro && o.messo < o.importo).map(o => ({ o:o, n:kDaM(o.entro) - C.K })).filter(y => y.n >= 0 && y.n <= 4).sort((y, z) => y.n - z.n)[0]; return x && { ic:x.o.icona || "flag", t:`Prima «${esc(x.o.nome)}», poi le quote extra`, d:`Mancano ${eur0(x.o.importo - x.o.messo)} ${x.n ? "e " + (x.n === 1 ? "un mese" : x.n + " mesi") : "entro questo mese"}. Soldi con una data vicina non vanno in azioni.` }; }],
["obiettivo-troppo", "W", "liquidita", 88, C => C.B.libera < -50 && { ic:"flag", t:`Obiettivi: ${eur0(-C.B.libera)} di troppo`, d:"Hai assegnato più della liquidità libera. Riduci un obiettivo o aspetta la prossima entrata prima di comprare extra." }],
["obiettivo-pieno", "W", "liquidita", 44, C => { const o = obiettivi.lista.find(x => x.importo > 0 && x.messo >= x.importo); return o && { ic:o.icona || "flag", t:`«${esc(o.nome)}» è completo`, d:"Quello che mettevi da parte ogni mese ora può andare nella rata." }; }],

/* ── mercato: cosa fare, non cosa succederà ── */
["massimi", "PWS", "mercato", 44, C => C.calo != null && C.calo < .005 && { ic:"landscape", t:"Sei sul massimo: la rata si fa lo stesso", d:"I massimi sono normali in un portafoglio che cresce. Chi aspetta un calo spesso ricompra più in alto." }],
["calo-2", "PWS", "mercato", 36, C => C.calo >= .02 && C.calo < .05 && { ic:"water", t:`${pc1(C.calo)} sotto il massimo: normale`, d:"Succede più volte l'anno. Non cambia niente nel piano: stessa rata, stesse voci." }],
["calo-5", "PWS", "mercato", 74, C => !C.stop && C.calo >= .05 && C.calo < .1 && { ic:"trending_down", t:`Portafoglio a −${pc1(C.calo)} dal massimo`, d:`La stessa rata compra circa il ${pc1(1 / (1 - C.calo) - 1)} di quote in più. La tua regola permette fino a ${eur0(C.B.fisso * .05)} di riserva.`, az:["mom"] }],
["calo-10", "PWS", "mercato", 90, C => !C.stop && C.calo >= .1 && C.calo < .2 && { ic:"trending_down", t:`−${pc1(C.calo)}: è il momento previsto dal piano`, d:`Oltre alla rata puoi usare fino a ${eur0(C.B.fisso * .15)} di riserva, sulle voci azionarie più indietro.`, az:["mom"] }],
["calo-20", "PWS", "mercato", 93, C => !C.stop && C.calo >= .2 && C.calo < .3 && { ic:"trending_down", t:`−${pc1(C.calo)}: qui si vede il piano`, d:`Fino a ${eur0(C.B.fisso * .3)} di riserva in tutto, divisi in più mesi: nessuno sa dov'è il fondo.`, az:["mom"] }],
["calo-30", "PWS", "mercato", 95, C => !C.stop && C.calo >= .3 && { ic:"trending_down", t:`−${pc1(C.calo)}: un calo raro`, d:`Fino a metà della riserva, ${eur0(C.B.fisso * .5)}, e mai di più. L'altra metà serve a dormire e a non vendere.`, az:["mom"] }],
["mese-rosso", "PWS", "mercato", 54, C => C.ms && C.ms.r <= -.03 && { ic:"calendar_month", t:`${cMaiu(nomeMeseK(C.K - 1))} ha chiuso a ${pcs(C.ms.r)}`, d:"La rata di questo mese compra a prezzi più bassi. Saltarla proprio adesso toglie il vantaggio del PAC." }],
["mese-verde", "PS", "mercato", 42, C => C.ms && C.ms.r >= .03 && { ic:"calendar_month", t:`${cMaiu(nomeMeseK(C.K - 1))} ha chiuso a ${pcs(C.ms.r)}`, d:"Buon mese, ma non è un motivo per comprare di più adesso: resta sulla solita rata." }],
["tre-su", "PS", "mercato", 32, C => C.ult3.length === 3 && C.ult3.every(x => x.r > 0) && { ic:"trending_up", t:"Tre mesi positivi di fila", d:"Quando va bene si tende a prendere più rischio. I pesi che hai scelto valgono anche adesso." }],
["tre-giu", "PWS", "mercato", 56, C => C.ult3.length === 3 && C.ult3.every(x => x.r < 0) && { ic:"trending_down", t:"Tre mesi negativi di fila", d:"È la parte noiosa del piano, e quella che conta: le quote comprate ora costano meno di tre mesi fa." }],

/* ── ritmo del PAC ── */
["rata-vicina", "PWA", "ritmo", 86, C => !C.fatta && C.fra != null && C.fra >= (C.pac ? 1 : 0) && C.fra <= (C.pac ? 2 : 4) && { ic:"event", t:`Rata ${cGiorni(C.fra)}: circa ${eur0(C.pross.tot)}`, d:(C.pac ? "" : "Data stimata dalle ultime. ") + "Controlla che su Fineco ci siano i soldi, dividendi compresi, o gli ordini non partono.", az:["pac"] }],
["rata-ritardo", "PWA", "ritmo", 80, C => C.ultRata && !(C.pac && C.g <= C.pac.g + 5) && C.pross && !C.fatta && C.g >= C.pross.g + 6 && kDaM(C.ultRata.d) < C.K && { ic:"event_busy", t:"Questo mese non vedo la rata", d:`Di solito arriva verso il ${C.pross.g}. Se Fineco l'ha eseguita, registrala; se è stata rifiutata, controlla il saldo.`, az:["rata"] }],
["rata-sopra", "PA", "ritmo", 63, C => { const v = !C.pac && C.sopra.find(x => x.g !== "az" && C.ultRata && C.ultRata.righe.some(r => consGruppo(r.titolo, r.ticker, "ETF") === x.g)); return v && { ic:"tune", t:`Nell'ultima rata c'era ancora ${v.et}`, d:`È una voce sopra obiettivo. Se hai già cambiato il PAC su Fineco è tutto a posto: l'app se ne accorge alla prossima rata.`, az:["pac"] }; }],
["rata-manca", "PA", "ritmo", 56, C => { const v = !C.pac && C.sotto.find(x => C.ultRata && !C.ultRata.righe.some(r => consGruppo(r.titolo, r.ticker, "ETF") === x.g)); return v && { ic:"tune", t:`${v.et}: manca nella tua rata`, d:`La voce è sotto obiettivo di ${eur0(v.manca)}. Una o due quote al mese nel PAC la riportano su senza pensarci.`, az:["pac"] }; }],
["fila", "PSQA", "ritmo", 44, C => C.fila >= 3 && { ic:"local_fire_department", t:`${C.fila} mesi di fila con almeno un acquisto`, d:"La costanza conta più del prezzo di ogni singola quota. Il prossimo mese allunga la serie." }],
["fermo", "PWQA", "ritmo", 76, C => !C.stop && C.acq.length && C.acq[0].k < C.K - 1 && { ic:"pause_circle", t:`Nessun acquisto da ${cMesi(C.K - C.acq[0].k)}`, d:`Se non è una scelta, riparti piccolo: ${C.etf ? cQ(1) + " di " + cN(C.etf.nome) + " costa " + eur0(C.etf.pr) : "anche una quota sola"}.` }],
["rate-tonde", "PA", "ritmo", 48, C => C.rate.length && (C.rate.length % 12 === 0 || C.rate.length === 6) && { ic:"celebration", t:`${C.rate.length} rate del PAC`, d:`In tutto ${eur0(C.rate.reduce((t, r) => t + r.tot, 0))}, messi senza dover scegliere il momento.`, az:["pac"] }],
["mese-record", "PQ", "ritmo", 50, C => { const o = C.nelMese(C.K - 1), L = []; for(let k = C.K - 12; k < C.K - 1; k++) L.push(C.nelMese(k)); return C.g <= 15 && o > 0 && o >= Math.max(...L) && { ic:"celebration", t:`${cMaiu(nomeMeseK(C.K - 1))}: il mese con più acquisti dell'ultimo anno`, d:`${eur0(o)} in tutto. Questo mese basta la rata: non serve superarsi.`, az:["quote"] }; }],
["quote-anno", "QAP", "ritmo", 38, C => { const e = C.etf; return e && e.y >= 5 && { ic:"stacks", t:`${cN(e.nome)}: +${cQ(e.y)} in 12 mesi`, d:`Ora ne hai ${qtN(e.q)}. Allo stesso ritmo, fra un anno sono ${qtN(Math.round(e.q + e.y))}.`, az:["tit", e.nome] }; }],

/* ── anno e stagioni ── */
["anno-nuovo", "PWQA", "anno", 70, C => C.mese === 1 && C.g <= 15 && C.rata > 0 && C.etf && { ic:"calendar_today", t:`Nuovo anno: 12 rate fanno ${eur0(C.rata * 12)}`, d:`Ai prezzi di oggi sarebbero circa ${cQ(Math.floor(C.rata * 12 / C.etf.pr))} di ${cN(C.etf.nome)}, se andasse tutto lì.${C.vPrec > 0 ? " L'anno scorso hai versato " + eur0(C.vPrec) + "." : ""}` }],
["rata-inflazione", "WA", "anno", 54, C => C.mese <= 2 && C.rata > 0 && { ic:"upgrade", t:`Ritocco di gennaio: +${eur0(Math.max(5, C.rata * .02))} al mese`, d:"È il 2% della rata: serve solo a tenere il passo dei prezzi. Se il budget non lo regge, lascia com'è." }],
["primo-trimestre", "PW", "anno", 36, C => C.mese === 4 && C.vAnno != null && C.I && { ic:"calendar_today", t:`Tre mesi: versati ${eur0(C.vAnno)}`, d:`A questo ritmo chiudi l'anno a circa ${eur0(C.vAnno * 4)}.` }],
["meta-anno", "PW", "anno", 46, C => (C.mese === 6 || C.mese === 7) && C.vAnno != null && C.I && { ic:"calendar_today", t:`Metà anno: versati ${eur0(C.vAnno)}`, d:C.vAnno >= C.I.obiettivo * 6 ? "Sei in pari con il tuo obiettivo mensile, o avanti." : `Per l'obiettivo di ${eur0(C.I.obiettivo * 12)} servono circa ${eur0((C.I.obiettivo * 12 - C.vAnno) / (13 - C.mese))} al mese.` }],
["estate", "PW", "anno", 30, C => C.mese === 8 && { ic:"beach_access", t:"Agosto: lascia lavorare la rata", d:"Se le vacanze pesano sul mese, riduci gli extra, non il PAC." }],
["fine-anno", "PW", "anno", 52, C => C.mese >= 11 && C.vAnno != null && C.I && { ic:"calendar_today", t:C.vAnno >= C.I.obiettivo * 12 ? "Obiettivo dell'anno raggiunto" : `Mancano ${eur0(C.I.obiettivo * 12 - C.vAnno)} all'obiettivo dell'anno`, d:C.vAnno >= C.I.obiettivo * 12 ? `Versati ${eur0(C.vAnno)}. Quello che avanza può andare alla riserva.` : `Versati ${eur0(C.vAnno)}. Se i soldi non ci sono, va bene così: non usare la riserva per un numero.` }],
["ribilancia-anno", "PW", "anno", 48, C => C.mese === 1 && C.sotto[0] && C.sopra[0] && { ic:"balance", t:"Gennaio: rivedi i pesi una volta sola", d:`Più indietro: ${C.sotto[0].et}. Più avanti: ${C.sopra[0].et}. Decidi ora la composizione della rata e non toccarla ogni mese.`, az:["pac"] }],
["bollo", "W", "anno", 26, C => (C.mese === 12 || C.mese === 1) && { ic:"receipt_long", t:`Bollo sui titoli: circa ${eur0(C.tot * .002)} l'anno`, d:"È lo 0,2% di quello che hai investito. Tienine un po' sul conto, così non tocca la rata." }],

/* ── dividendi ── */
["div-un-euro", "D", "dividendi", 50, C => { const p = C.paga; if(!p || C.stop) return null; const n = Math.ceil(12 / p.div); return { ic:"payments", t:`+€ 1 al mese: ${cQ(n)} di ${cN(p.nome)}`, d:`Costano ${eur0(n * p.pr)} e portano circa ${eur(n * p.div)} netti l'anno, in media.`, az:cPrep([{ n:p.nome, q:n }]) }; }],
["div-decina", "PWD", "dividendi", 54, C => { const p = C.paga, m = C.divAnno / 12; if(!p || !(m > 1)) return null; const b = Math.ceil(m / 10 + 1e-6) * 10, n = Math.ceil((b - m) * 12 / p.div), r = Math.ceil(n * p.pr / 100) * 100;
  return { ic:"payments", t:`Da ${eur0(m)} a ${eur0(b)} al mese di dividendi`, d:`Servono circa ${cQ(n)} di ${cN(p.nome)}, ${eur0(r)} ai prezzi di oggi. Netti, in media sull'anno.`, az:["tit", p.nome] }; }],
["div-cento", "WD", "dividendi", 42, C => { const p = C.paga, m = C.divAnno / 12; return p && m > 1 && m < 100 && { ic:"payments", t:`Dividendi: sei al ${Math.round(m)}% dei 100 € al mese`, d:`Circa ${eur0(m)} netti al mese in media. Per il resto servono ${eur0((100 - m) * 12 / (p.div / p.pr))} in ${cN(p.nome)}: è un obiettivo di anni.` }; }],
["div-prossimo", "PSD", "dividendi", 52, C => { const x = C.attesi.find(y => y.fra <= 30 && y.n >= 2); return x && { ic:"event", t:`${cN(x.nome)} dovrebbe pagare ${cGiorni(x.fra)}`, d:`Circa ${eur(x.n)} netti${C.etf ? x.n >= C.etf.pr ? ", abbastanza per " + cQ(Math.floor(x.n / C.etf.pr)) + " di " + cN(C.etf.nome) : ", il " + Math.round(x.n / C.etf.pr * 100) + "% di una quota di " + cN(C.etf.nome) : ""}.`, az:["div"] }; }],
["div-anno-quote", "DP", "dividendi", 46, C => C.etf && C.div12 >= C.etf.pr && { ic:"payments", t:`Un anno di dividendi: ${cQ(Math.floor(C.div12 / C.etf.pr))}`, d:`Hai incassato ${eur0(C.div12)} in 12 mesi. Reinvestiti tutti in ${cN(C.etf.nome)} sono quote comprate senza versare niente.` }],
["div-accumulo", "D", "dividendi", 36, C => { const L = C.pos.filter(p => p.g !== "az" && p.div === 0); return L.length && { ic:"autorenew", t:"Chi non paga, reinveste da solo", d:`${cElenco(L.slice(0, 3).map(p => cN(p.nome)))} tengono i dividendi dentro la quota, senza il 26% di tasse oggi. Per crescere bastano loro.` }; }],
["div-vhyl-primo", "PD", "dividendi", 44, C => { const p = C.pos.find(x => /vhyl/i.test(x.nome)); return p && !((sch && sch.dividendi) || []).some(x => /vhyl|high div/i.test(x[1])) && p.div > 0 && { ic:"hourglass", t:"VHYL: il primo dividendo deve ancora arrivare", d:`Paga ogni tre mesi. Con ${cQ(p.q)} la stima è circa ${eur(p.q * p.div / 4)} netti a volta.`, az:["tit", p.nome] }; }],
["div-chi", "D", "dividendi", 40, C => { const L = C.pos.filter(p => p.div > 0).sort((x, y) => y.div * y.q - x.div * x.q), p = L[0]; return p && C.divAnno > 0 && p.div * p.q / C.divAnno > .4 && { ic:"pie_chart", t:`${cN(p.nome)} porta il ${Math.round(p.div * p.q / C.divAnno * 100)}% dei tuoi dividendi`, d:C.paga && C.paga !== p ? `Per dipendere meno da un titolo solo, le prossime quote a dividendo possono essere ${cN(C.paga.nome)}.` : "Tutto il resto pesa poco.", az:["tit", p.nome] }; }],
["div-resa", "D", "dividendi", 32, C => { const r = C.divAnno / C.tot; return r > 0 && { ic:"percent", t:`Il portafoglio rende il ${(r * 100).toFixed(2).replace(".", ",")}% netto in dividendi`, d:"È solo una parte del guadagno: il resto cresce nel prezzo delle quote." }; }],

/* ── costi ── */
["pac-gratis", "PWA", "costi", 40, C => C.gratis && C.rata > 0 && { ic:"money_off", t:`Ancora ${cMesi((30 - C.eta) * 12)} di PAC senza commissioni`, d:"Gli ETF comprali dentro il piano Fineco. Fuori dal piano ogni ordine costa 3–4 €." }],
["ordine-minimo", "PQ", "costi", 42, C => ({ ic:"receipt_long", t:`Ordini singoli: meglio sopra ${eur0(700)}`, d:`Con 3–4 € a ordine, ${eur0(200)} ne perdono subito quasi il ${Math.round(COMM_ETF / 200 * 100)}%. Da ${eur0(700)} in su la spesa scende allo 0,5%.` })],
["ordini-tanti", "Q", "costi", 40, C => { const n = new Set(C.acq.filter(a => a.k > C.K - 3 && a.t !== "pac").map(a => a.d + a.n)).size; return n >= 5 && { ic:"receipt_long", t:`${n} acquisti fuori dal PAC in 3 mesi`, d:`A 3–4 € l'uno sono circa ${eur0(n * COMM_ETF)}. Riunirli nella rata ne fa risparmiare la maggior parte.` }; }],

/* ── spese e quote ── */
["budget-quote", "PWQ", "spese", 46, C => { const d = C.tetto - C.speseP; return C.etf && C.tetto > 0 && C.speseP > 50 && d >= C.etf.pr * .5 && { ic:"shopping_cart_off", t:`${cMaiu(nomeMeseK(C.K - 1))}: ${eur0(d)} sotto il budget`, d:`Valgono ${qtN(Math.floor(d / C.etf.pr * 10) / 10)} quote di ${cN(C.etf.nome)}.${C.B.liq != null && C.B.liq < C.B.fisso ? " Prima però completa la riserva." : ""}` }; }],
["budget-sopra", "W", "spese", 44, C => { const d = C.speseP - C.tetto; return C.etf && C.tetto > 0 && d >= 50 && { ic:"shopping_cart", t:`${cMaiu(nomeMeseK(C.K - 1))}: ${eur0(d)} sopra il budget`, d:`Sono ${qtN(Math.round(d / C.etf.pr * 10) / 10)} quote di ${cN(C.etf.nome)} in meno. Non recuperarle con la riserva: basta tornare nel budget.` }; }],
["giorno-zero", "WQ", "spese", 36, C => C.etf && C.oggi && C.oggi.quota >= 5 && { ic:"event_available", t:`Un giorno senza spese vale ${eur(C.oggi.quota)}`, d:`${Math.ceil(C.etf.pr / C.oggi.quota)} giorni così pagano una quota di ${cN(C.etf.nome)}.` }],
["cena-quota", "WQ", "spese", 28, C => C.etf && { ic:"restaurant", t:`Una quota di ${cN(C.etf.nome)} costa ${eur0(C.etf.pr)}`, d:`${Math.max(1, Math.round(C.etf.pr / 25)) === 1 ? "Più o meno una cena" : "Più o meno " + Math.round(C.etf.pr / 25) + " cene"} fuori. Tienilo come metro quando un acquisto ti sembra piccolo.` }],
["risparmio-doppio", "W", "spese", 34, C => C.I && { ic:"join", t:"Spendere meno conta due volte", d:`${eur0(50)} al mese in meno si investono, e abbassano di ${eur0(50 * 12 * 25)} il capitale che ti serve per vivere di rendita.` }],

/* ── lungo periodo ── */
["rata-pensione", "WA", "futuro", 46, C => C.I && C.anniP > 5 && C.rata > 0 && { ic:"rocket_launch", t:`La rata di oggi: ${eur0(C.cresce(C.rata, C.anniP))} a ${C.I.pensione} anni`, d:`In euro di oggi, con il ${String(C.I.rend).replace(".", ",")}% reale del tuo piano. È una stima, non una promessa.` }],
["quota-pensione", "WQ", "futuro", 38, C => C.I && C.etf && C.anniP > 5 && { ic:"rocket_launch", t:`Una quota da ${eur0(C.etf.pr)} può valerne ${eur0(C.cresce(C.etf.pr, C.anniP))}`, d:`${cN(C.etf.nome)}, a ${C.I.pensione} anni, con il rendimento del tuo piano. Le quote comprate adesso hanno più tempo di tutte.` }],
["rata-50", "WA", "futuro", 50, C => { if(!C.I || !C.X || !(C.X.liberta > 0)) return null; const Y = proiezione(Object.assign({}, C.I, { versa:C.I.versa + 50 }), C.patr), d = Y.alla.p - C.X.alla.p, n = C.X.quando && Y.quando ? C.X.quando.anno - Y.quando.anno : 0;
  return { ic:"upgrade", t:`${eur0(50)} in più al mese: +${eur0(d)} a ${C.I.pensione} anni`, d:`${n > 0 ? "La libertà finanziaria arriverebbe " + (n === 1 ? "un anno" : n + " anni") + " prima. " : ""}Solo se il budget li regge: una rata che salti vale meno di una più piccola.` }; }],
["quota-mese-piu", "WQA", "futuro", 44, C => C.I && C.etf && { ic:"add_circle", t:`Una quota in più ogni mese: ${eur0(C.etf.pr)}`, d:(() => { const r = Math.pow(1 + C.I.rend / 100, 1/12) - 1, n = 120, v = C.etf.pr * (r ? (Math.pow(1 + r, n) - 1) / r : n); return `In dieci anni sono 120 quote di ${cN(C.etf.nome)} e circa ${eur0(v)}, in euro di oggi.`; })() }],
["portafoglio-lavora", "WP", "futuro", 42, C => { if(!C.I || !(C.rata > 0)) return null; const m = C.tot * C.I.rend / 1200; return { ic:"engineering", t:`Il portafoglio può crescere di ${eur0(m)} al mese`, d:m >= C.rata ? "Più della tua rata: ormai lavora più lui di te." : `È la media attesa dal piano, il ${Math.round(m / C.rata * 100)}% della rata. Alcuni mesi saranno negativi.` }; }],
["sorpasso", "W", "futuro", 40, C => { if(!C.I || !(C.I.versa > 0) || !(C.I.rend > 0)) return null; const s = C.I.versa * 1200 / C.I.rend, x = C.X && C.X.punti.find(p => p.p >= s); return x && C.tot < s && { ic:"merge", t:`Nel ${x.anno} il rendimento può superare la rata`, d:`Succede intorno a ${eur0(s)}. Fino ad allora contano soprattutto i tuoi versamenti.` }; }],
["liberta-passo", "W", "futuro", 42, C => C.X && C.X.liberta > C.patr && C.rata > 0 && { ic:"flight_takeoff", t:`Libertà finanziaria: sei al ${Math.round(C.patr / C.X.liberta * 100)}%`, d:`${C.X.quando ? "Al ritmo attuale nel " + C.X.quando.anno + ". " : ""}Mancano ${eur0(C.X.liberta - C.patr)}, crescita compresa: non li devi versare tutti tu.` }],
["rendita-mille", "W", "futuro", 30, C => ({ ic:"payments", t:"Ogni 1.000 € investiti: circa € 3 al mese", d:"È la regola del 4% l'anno: quanto potresti prelevare a lungo. Una stima prudente la usa solo come ordine di grandezza." })],
["aspettare-anno", "WA", "futuro", 34, C => C.I && C.anniP > 10 && C.rata > 0 && { ic:"schedule", t:`Saltare un anno di rate costa ${eur0(C.cresce(C.rata * 12, C.anniP))}`, d:`È quanto varrebbero a ${C.I.pensione} anni. Meglio una rata dimezzata che una pausa lunga.` }],
["calo-prova", "W", "testa", 38, C => ({ ic:"psychology", t:`Prova: il portafoglio scende a ${eur0(C.tot * .7)}`, d:"Un −30% capita a tutti, prima o poi. Decidi adesso cosa compreresti, così quel giorno non devi scegliere di fretta.", az:["mom"] })],

/* ── traguardi ── */
["patrimonio-10k", "PWS", "traguardi", 48, C => { const b = Math.ceil(C.patr / 10000 + 1e-9) * 10000, m = b - C.patr; return m <= 4000 && { ic:"trophy", t:`${eur0(m)} a ${eur0(b)} di patrimonio`, d:C.rata > 0 && m > C.rata ? `Meno di ${Math.ceil(m / C.rata)} rate, anche senza aiuto dal mercato.` : "Ci sei quasi." }; }],
["investito-10k", "PS", "traguardi", 40, C => { const b = Math.ceil(C.tot / 10000 + 1e-9) * 10000, m = b - C.tot; return m <= 3000 && { ic:"trophy", t:`Investito: ${eur0(m)} a ${eur0(b)}`, d:C.etf ? `Cioè circa ${cQ(Math.ceil(m / C.etf.pr))} di ${cN(C.etf.nome)}, se tutto il resto restasse fermo.` : "" }; }],
["investito-passato", "PWS", "traguardi", 60, C => { const s = Math.floor(C.tot / 10000) * 10000, x = C.ms; return x && s > 0 && x.v < s && C.tot >= s && { ic:"celebration", t:`Hai superato ${eur0(s)} investiti`, d:"Un buon momento per non cambiare niente: stessa rata, stesse voci." }; }],
["guadagno-versato", "PW", "traguardi", 32, C => { const c = C.pos.reduce((t, p) => t + (p.carico || 0) * p.q, 0), g = C.tot - c; return c > 0 && g > 0 && C.rata > 0 && g / C.rata >= 3 && { ic:"savings", t:`Il guadagno vale ${Math.floor(g / C.rata)} rate`, d:`${eur0(g)} sulle quote che hai. Sono già al lavoro: non serve incassarli per contarli.` }; }]
];

/* ══════════ regole del singolo titolo ══════════ */
const CONS_TIT = [
["sotto", 70, (C, p, v) => C.buono(p) && v.giu && !C.stop && { ic:"flag", t:`Voce ${v.et} sotto obiettivo: questo serve`, d:`Mancano ${eur0(v.manca)}, circa ${cQ(Math.ceil(v.manca / p.pr))}. Con la rata puoi prenderne un po' ogni mese.`, az:(() => { const r = C.piano.find(x => x.n === p.nome); return r ? cPrep([r]) : null; })() }],
["rata", 62, (C, p) => { const r = C.piano.find(x => x.n === p.nome); return r && { ic:"shopping_bag", t:`Nel piano del mese: ${cQ(r.q)}`, d:`Circa ${eur0(r.q * r.pr)}, la parte che tocca a questa voce.${senzaComm(C)}`, az:cPrep([r]) }; }],
["sopra", 76, (C, p, v) => v && v.su && p.g !== "az" && { ic:"balance", t:`Voce ${v.et} sopra obiettivo`, d:`Di ${eur0(-v.manca)}. Tieni quello che hai: per ora altre quote non servono.` }],
["linea", 44, (C, p, v) => v && !v.su && !v.giu && p.g !== "az" && { ic:"verified", t:`Voce ${v.et} in linea`, d:`Pesa il ${pc1(v.peso)}, l'obiettivo è ${pcb(v.quota)}%. Basta la sua parte della rata.` }],
["vecchio", 74, (C, p, v) => p.g === "mondo" && v && v.str && v.str !== p && !C.inRata[p.nome] && !(p.ult && p.ult.giorni <= 45) && { ic:"content_copy", t:`Adesso compri ${cN(v.str.nome)}`, d:"Questo può restare fermo e crescere da solo: nella voce World contano insieme." }],
["az-sopra", 64, (C, p, v) => p.g === "az" && v && v.su && { ic:"pie_chart", t:"Azioni già sopra obiettivo", d:`Sono al ${pc1(v.peso)} contro ${pcb(v.quota)}%. Con un acquisto da ${eur0(1000)} salirebbero al ${pc1((v.att + 1000) / (C.tot + 1000))}.` }],
["az-sotto", 46, (C, p, v) => p.g === "az" && v && v.giu && { ic:"pie_chart", t:`Spazio per azioni: ${eur0(v.manca)}`, d:`Se questa ti convince ancora, sono al massimo ${cQ(Math.floor(v.manca / p.pr))}. Meglio se divise fra più titoli.` }],
["az-pesante", 82, (C, p) => p.g === "az" && p.peso >= .05 && { ic:"warning", t:`Pesa già il ${pc1(p.peso)}`, d:`Un −50% toglierebbe il ${pc1(p.peso / 2)} al portafoglio. Non aggiungerne.` }],
["az-leggera", 40, (C, p) => p.g === "az" && p.peso < .018 && { ic:"zoom_in", t:`Pesa il ${pc1(p.peso)}`, d:`Un +30% sposterebbe il portafoglio dello ${pc1(p.peso * .3)}. Va bene così: una scommessa piccola resta piccola.` }],
["tondo", 56, (C, p) => { const k = traguardo(p.q); return C.buono(p) && !C.stop && k.manca * p.pr <= C.imp && { ic:"trophy", t:`${cQ(k.manca)} per arrivare a ${qtN(k.b)}`, d:`Costano ${eur0(k.manca * p.pr)}, dentro una rata.`, az:cPrep([{ n:p.nome, q:k.manca }]) }; }],
["tondo-lontano", 34, (C, p) => { const k = traguardo(p.q), r = C.piano.find(x => x.n === p.nome); return C.buono(p) && r && k.manca > r.q && { ic:"trophy", t:`Quota ${qtN(k.b)} in circa ${cMesi(Math.ceil(k.manca / r.q))}`, d:`Ne mancano ${qtN(k.manca)}, a ${qtN(r.q)} per rata.` }; }],
["perdita", 60, (C, p) => p.g === "az" && p.rend < -.15 && { ic:"psychology", t:`A ${pcs(p.rend)}: comprane solo se la compreresti oggi`, d:(() => { const c = p.carico * .9, n = p.pr < c ? Math.ceil(p.q * (p.carico - c) / (c - p.pr)) : null; return n ? `Per abbassare il carico del 10% servirebbero ${cQ(n)}, altri ${eur0(n * p.pr)} sullo stesso titolo.` : "Il prezzo di carico non dice niente sul futuro."; })() }],
["perdita-etf", 54, (C, p) => p.g !== "az" && p.rend < -.05 && { ic:"psychology", t:"In perdita, ma è un indice", d:"Un ETF diversificato in calo non chiede una decisione: se la voce è sotto obiettivo, la rata compra più quote." }],
["guadagno", 48, (C, p) => p.g === "az" && p.rend > .3 && { ic:"psychology", t:`A ${pcs(p.rend)}: niente rincorse`, d:`Anche senza nuove quote pesa già il ${pc1(p.peso)}.` }],
["meno", 58, (C, p) => C.buono(p) && p.ult && p.ult.pr && p.ult.giorni > 10 && p.pr < p.ult.pr * .98 && { ic:"sell", t:`Costa il ${pc1(1 - p.pr / p.ult.pr)} in meno dell'ultimo acquisto`, d:`${eur(p.pr)} contro ${eur(p.ult.pr)} del ${dataCorta(p.ult.d)}.` }],
["piu", 42, (C, p) => C.buono(p) && p.ult && p.ult.pr && p.pr > p.ult.pr * 1.05 && { ic:"trending_up", t:`${pcs(p.pr / p.ult.pr - 1)} dall'ultimo acquisto`, d:"Non aspettare il prezzo di allora: potrebbe non tornare." }],
["massimo", 52, (C, p) => C.buono(p) && p.sottoMax >= .05 && { ic:"trending_down", t:`${pc1(p.sottoMax)} sotto il massimo dell'ultimo anno`, d:`Con ${eur0(C.imp)} sono ${cQ(Math.floor(C.imp / p.pr))}. Un calo non è un segnale, ma qui gli acquisti erano già previsti.` }],
["dividendo", 50, (C, p) => p.div > 0 && C.buono(p) && !C.stop && { ic:"payments", t:`${cQ(Math.ceil(12 / p.div))} in più: +€ 1 al mese`, d:`Ogni quota porta circa ${eur(p.div)} netti l'anno e costa ${eur(p.pr)}.`, az:cPrep([{ n:p.nome, q:Math.ceil(12 / p.div) }]) }],
["stacco", 56, (C, p) => { const x = C.attesi.find(y => y.nome === p.nome && y.fra <= 35); return x && { ic:"event", t:`Dividendo ${cGiorni(x.fra)}, circa ${eur(x.n)}`, d:"Comprare apposta prima non conviene: allo stacco il prezzo scende più o meno della stessa cifra." }; }],
["accumulo", 30, (C, p) => p.g !== "az" && p.div === 0 && { ic:"autorenew", t:"Reinveste da solo i dividendi", d:"Non vedi accrediti, ma restano dentro la quota e non paghi tasse finché non vendi." }],
["commissione", 44, (C, p) => p.g === "az" && { ic:"receipt_long", t:`Se ne compri, almeno ${cQ(Math.max(1, Math.ceil(COMM_ETF / .01 / p.pr)))}`, d:`Un ordine costa 3–4 €: con meno quote la commissione supera l'1% di quello che compri.` }],
["peso10", 36, (C, p, v) => { if(!C.buono(p) || !v) return null; const n = Math.max(1, Math.round(C.imp / p.pr)), s = C.voci.filter(x => x.g !== "bond").reduce((t, x) => t + x.att, 0); return { ic:"balance", t:`${cQ(n)} in più: dal ${pc1(v.att / s)} al ${pc1((v.att + n * p.pr) / (s + n * p.pr))}`, d:`È quanto sposterebbe il peso di ${v.et} una rata messa tutta qui.` }; }],
["fermo-anno", 38, (C, p) => p.g !== "az" && p.y === 0 && C.acq.length > 5 && { ic:"pause_circle", t:"Nessuna quota nuova da un anno", d:"Il peso cambia solo con il prezzo. Se la voce è a posto, va bene così." }],
["carico", 32, (C, p) => { const r = C.piano.find(x => x.n === p.nome); return r && p.carico && p.pr > p.carico && { ic:"calculate", t:`Carico da ${eur(p.carico)} a ${eur((p.carico * p.q + r.q * p.pr) / (p.q + r.q))}`, d:`Succede con ${cQ(r.q)} ai prezzi di oggi. Il carico che sale è normale in un titolo che cresce.` }; }],
["dollaro", 30, (C, p) => p.usd && { ic:"currency_exchange", t:"Il prezzo è in dollari", d:"Il tuo risultato dipende anche dal cambio: può salire in dollari e scendere in euro, o il contrario." }],
["sp", 46, (C, p, v) => p.g === "sp" && { ic:"content_copy", t:"È già dentro il World", d:"Ogni quota di World compra anche le stesse aziende americane: qui puoi lasciar fare al tempo." }]
];

/* ══════════ scelta ══════════ */
const consCaso = s => { let h = 2166136261; for(let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/* frase da usare: la prossima della lista a ogni nuova uscita, ferma per tutto il giorno */
function consFrase(id, x){
  const v = consMem.visti[id], n = v ? (v.u === consGiorno() ? v.t - 1 : v.t) : 0, F = CONS_FRASI[id] || {};
  const scegli = (base, alt) => { const L = (alt ? alt.map(y => y || base) : [].concat(base)); return L[n % L.length]; };
  x.t = scegli(x.t, F.t); x.d = scegli(x.d, F.d) || ""; return x;
}
function consApplica(r, f){ let x = null; try{ x = f(); if(x && x.t) x = consFrase(r.id, Object.assign({}, x)); }catch(e){ x = null; }
  if(!x || !x.t || /NaN|undefined|Infinity/.test(x.t + x.d)) return null; x.t = articoli(x.t); x.d = articoli(x.d); return Object.assign({ id:r.id, tema:r.tema, p:r.p }, x); }
function consValidi(pag){
  const C = quadro(); if(!C) return [];
  if(pag.startsWith("T:")){ const p = C.p(pag.slice(2)), L = []; if(!p) return L; const v = C.voce(p.g);
    CONS_TIT.forEach(r => { const x = consApplica({ id:pag + ":" + r[0], tema:r[0], p:r[1] }, () => r[2](C, p, v)); if(x) L.push(x); }); return L; }
  return CONSIGLI.filter(r => r[1].indexOf(pag) >= 0).map(r => consApplica({ id:r[0], tema:r[2], p:r[3] }, () => r[4](C))).filter(Boolean)
    .map(x => { if(!x.no && x.id in CONS_EVITA) x.no = CONS_EVITA[x.id] || C.sopra.filter(v => v.g !== "az").map(v => v.g); return x; });
}
/* parole che contano, per non ripetersi: radici di 5 lettere, senza quelle di tutti i giorni */
const CONS_COMUNI = /^(quest|quell|quota|quote|circa|mesi|mese|world|emerg|europ|azion|porta|obiet|prima|ancor|sopra|sotto)/;
const consRadici = t => [...new Set(String(t).toLowerCase().replace(/&[a-z]+;|[^a-zà-ú ]/g, " ").split(/\s+/).filter(w => w.length >= 5).map(w => w.slice(0, 5)).filter(w => !CONS_COMUNI.test(w)))];
const consComuni = (a, b) => a.filter(w => b.indexOf(w) >= 0).length;

/* Cosa mostrare. «chiesto» = hai toccato «Un consiglio»: valgono tutte, anche nei giorni di silenzio. */
function consScegli(pag){
  const g = consGiorno(), M = consMem, C = quadro(); if(!C) return [];
  if(M.v !== 2){ M.visti = {}; M.pausa = {}; M.parole = []; M.v = 2; }
  if(!M.oggi || M.oggi.g !== g) M.oggi = { g:g, scelti:{}, salta:{}, chiesto:{} };
  Object.keys(M.visti).forEach(k => { if(g - M.visti[k].u > 200) delete M.visti[k]; });
  M.parole = (M.parole || []).filter(x => g - x.g <= 5);
  const T = pag.startsWith("T:"), auto = "PWS".indexOf(pag) >= 0, O = M.oggi, chiesto = !!O.chiesto[pag], altrove = {};
  Object.keys(O.scelti).forEach(k => { if(k !== pag && !k.startsWith("T:")) O.scelti[k].forEach(id => { altrove[id] = true; }); });
  const salta = O.salta[pag] || [], prima = O.scelti[pag] || [], fermo = C.sp && C.sp.s === "fatto";
  let L = consValidi(pag).filter(x => !(M.no[x.id] > g));
  const urg = x => x.p >= (altrove[x.id] ? 95 : 85);
  const pronto = x => {
    if(urg(x) || prima.indexOf(x.id) >= 0) return true;
    const v = M.visti[x.id], giorni = v ? g - v.u : 999;
    if(!auto) return x.p + consStima(x.id) >= 38;
    if(altrove[x.id]) return false;
    if(CONS_EVENTI.has(x.id)) return !v || giorni > CONS_RIPOSO_EV || (giorni <= 1 && v.n < CONS_DURATA_EV);
    // stato delle cose: solo ogni tanto, e mai a riempire un mese già sistemato
    return x.p + consStima(x.id) >= (fermo ? 46 : 38) && giorni > CONS_RIPOSO * (consStima(x.id) <= -16 ? 2 : 1) && g - ((M.pausa || {})[pag] || 0) >= CONS_PAUSA;
  };
  if(chiesto){ const N = L.filter(x => salta.indexOf(x.id) < 0); if(N.length) L = N; else delete O.salta[pag]; } else L = L.filter(pronto);
  const dette = (M.parole || []).filter(x => x.g !== g || x.pag !== pag).flatMap(x => x.w), pianoW = pag === "P" && C.sp ? consRadici((testoPiano(C) || {}).t || "") : [];
  const voto = x => { const v = M.visti[x.id]; return (urg(x) ? 1000 + x.p * 10 : 0) + x.p + consStima(x.id) + consCaso(x.id + g + pag) * (urg(x) ? .9 : 26) - 7 * consComuni(consRadici(x.t), dette) - 20 * consComuni(consRadici(x.t), pianoW)
    - (v && v.u !== g && g - v.u < 12 && !CONS_EVENTI.has(x.id) ? 24 : 0) - (altrove[x.id] ? 60 : 0) + (prima.indexOf(x.id) >= 0 && !urg(x) ? 200 : 0) + (CONS_EVENTI.has(x.id) && auto ? 14 : 0); };
  L = L.map(x => Object.assign(x, { voto:voto(x) })).sort((x, y) => y.voto - x.voto);
  const out = L.slice(0, 1);
  // in Portafoglio un secondo solo quando succedono davvero due cose importanti
  if(pag === "P" && out[0] && !chiesto){ const s = L.find(x => x !== out[0] && x.p >= 72 && CONS_EVENTI.has(x.id) && x.tema !== out[0].tema && consComuni(consRadici(x.t), consRadici(out[0].t)) < 2); if(s && out[0].p >= 72) out.push(s); }
  O.scelti[pag] = out.map(x => x.id);
  out.forEach(x => { const v = M.visti[x.id];
    if(!v || v.u !== g) M.visti[x.id] = { u:g, n:v && g - v.u === 1 ? v.n + 1 : 1, t:(v ? v.t : 0) + 1 };
    if(auto && !chiesto && !urg(x) && !CONS_EVENTI.has(x.id)) (M.pausa = M.pausa || {})[pag] = g;
    consSegna(x); });
  if(!T){ M.parole = M.parole.filter(x => !(x.g === g && x.pag === pag)); if(out.length) M.parole.push({ g:g, pag:pag, w:out.flatMap(x => consRadici(x.t)) }); }
  salvaCons();
  return out;
}

/* ══════════ disegno e tocchi ══════════ */
const CONS_TASTI = { prep:["shopping_bag", "Prepara acquisto"], mom:["calculate", "Vedi il conto"], tit:["open_in_new", "Apri il titolo"], pac:["autorenew", "Apri il PAC"], rata:["autorenew", "Registra la rata"], div:["payments", "Apri i dividendi"], quote:["stacks", "Le tue quote"], pacmod:["edit", "Il tuo PAC"] };
const consVivi = {};
function consHtml(pag){
  const C = quadro(), L = consScegli(pag); consVivi[pag] = L;
  const P = pag === "P" && C ? pianoHtml(C) : ""; if(!L.length && !P) return "";
  const capo = P ? "Il piano di " + MESI[C.mese-1].toLowerCase() : L.length > 1 ? "Suggerimenti" : "Suggerimento";
  return `<div class="sez-t" style="align-items:center"><b>${capo}</b><button type="button" class="btn testo rip" data-cons-altro><span class="ms">${L.length ? "refresh" : "lightbulb"}</span>${L.length ? "Un altro" : "Un consiglio"}</button></div>
    <div class="carta cons">${P}${L.map((x, i) => { const a = x.az && CONS_TASTI[x.az[0]], qui = a && !(x.az[0] === "pac" && pag === "A") && !(x.az[0] === "quote" && pag === "Q") && !(x.az[0] === "div" && pag === "D");
      return `<div class="cons-r"><span class="cons-ic${x.p >= 85 ? " su" : ""}"><span class="ms f" aria-hidden="true">${x.ic || "lightbulb"}</span></span>
        <div class="cons-tx"><b>${x.t}</b>${x.d ? `<p>${x.d}</p>` : ``}${qui ? `<button type="button" class="cons-az rip" data-cons-az="${i}"><span class="ms" aria-hidden="true">${a[0]}</span>${a[1]}</button>` : ``}</div>
        <button type="button" class="cons-x" data-cons-no="${i}" aria-label="Non mi serve: nascondi per un mese"><span class="ms">close</span></button></div>`; }).join("")}</div>`;
}
function mettiCons(box, pag, dove){
  if(!box) return; const s = document.createElement("section"); s.className = "sez cons-sez"; s.dataset.cons = pag;
  s.innerHTML = consHtml(pag); if(!s.innerHTML) return;
  if(dove && dove.parentNode) dove.after(s); else if(dove === null) box.prepend(s); else box.append(s);
}
/* mette le quote nel vassoio di «Compra»: non registra niente */
function preparaAcquisto(L){
  acqModo = "libero";
  L.forEach(r => { const x = acqCar.libero.find(y => y.n === r.n); if(x){ x.q = r.q; x.tasti = false; } else acqCar.libero.push({ n:r.n, q:r.q }); });
  acqFirma = ""; acqSalvaBozza(); vaiACompra();
  toast("Quote nel vassoio: registra dopo averle comprate");
}
function consAzione(az){
  const fai = () => ({ prep:() => preparaAcquisto(az[1]), mom:apriMomento, tit:() => apriTitolo(az[1]), pac:apriSchedaPac, rata:vaiAllaRata, div:apriSchedaDividendi, quote:apriSchedaQuote, pacmod:apriPacMio })[az[0]]();
  if($("titSh").classList.contains("on")){ chiudiTitolo(); setTimeout(fai, 320); }
  else if(schPila.length) chiudiScheda(fai); else fai();
}
document.addEventListener("click", e => {
  const s = e.target.closest && e.target.closest("[data-cons]"); if(!s) return;
  const pag = s.dataset.cons, L = consVivi[pag] || [], rifai = () => { const h = consHtml(pag); if(h) s.innerHTML = h; else s.remove(); };
  const a = e.target.closest("[data-cons-az]"), no = e.target.closest("[data-cons-no]");
  if(a){ const x = L[+a.dataset.consAz]; if(x){ vibra("tap"); (consMem.scarti = consMem.scarti || {})[x.id] = 0; consAzione(x.az); } }
  else if(no){ const x = L[+no.dataset.consNo]; if(!x) return; vibra("tap"); consMem.no[x.id] = consGiorno() + CONS_NO; const S = consMem.scarti = consMem.scarti || {}; S[x.id] = (S[x.id] || 0) + 1; if(consMem.log) delete consMem.log[x.id]; consMem.oggi.scelti[pag] = []; rifai(); toast("Non lo rivedi per un mese"); }
  else if(e.target.closest("[data-cons-altro]")){ vibra("tap"); const o = consMem.oggi.salta; consMem.oggi.chiesto[pag] = true; o[pag] = (o[pag] || []).concat(L.map(x => x.id)); consMem.oggi.scelti[pag] = []; rifai(); }
});

/* ── dove compaiono ── */
const renderPortafoglioCs = renderPortafoglio;
renderPortafoglio = function(){ renderPortafoglioCs(); sicuro(() => mettiCons($("portbody"), "P", null)); };
const disegnaWealthCs = disegnaWealth;
disegnaWealth = function(){ disegnaWealthCs(); sicuro(() => { const b = $("wealthbody"), m = b.querySelector(".mom"); if(port) mettiCons(b, "W", m ? m.closest(".sez") : b.firstElementChild); }); };
const renderStatoSettimanaCs = renderStatoSettimana;
renderStatoSettimana = function(){ renderStatoSettimanaCs(); if(setStato && setStato.stato !== "errore") sicuro(() => mettiCons($("setbody"), "S")); };
const renderSettimanaCs = renderSettimana;
renderSettimana = function(x){ renderSettimanaCs(x); sicuro(() => { const f = $("setbody").querySelector(".st-fine"); mettiCons($("setbody"), "S", f ? f.closest(".sez").previousElementSibling : undefined); }); };
const renderTitoloCs = renderTitolo;
renderTitolo = function(t){ renderTitoloCs(t); sicuro(() => mettiCons($("titBody"), "T:" + t.nome, $("titBody").firstElementChild)); };
const consInScheda = (f, pag, dopo) => function(box){ f(box); sicuro(() => { if(box.querySelector(".inch")) mettiCons(box, pag, box.querySelector(dopo) || box.querySelector(".inch")); }); };
renderSchedaQuote = consInScheda(renderSchedaQuote, "Q", ".qt-az");
const renderPacCs = renderPac;
renderPac = consInScheda(box => { renderPacCs(box); const b = box.querySelector('.cta[data-sc="rata"]'); if(b) b.insertAdjacentHTML("afterend", `<button type="button" class="btn rip sc-largo" data-piano="pacmod" style="margin-top:8px"><span class="ms">edit</span>${pacMio() ? "Modifica il tuo PAC" : "Scrivi il tuo PAC"}</button>`); }, "A", '[data-piano="pacmod"]');
renderDividendi = consInScheda(renderDividendi, "D", ".inch");

/* «Le tue quote» in Oggi: il numero tondo vale solo per quello che ha senso comprare */
function titoloConsigliabile(nome){ let C = null; try{ C = quadro(); }catch(e){} return !C || !C.voci.length || C.buono(C.p(nome)); }
