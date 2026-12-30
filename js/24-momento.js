/* ══════════ INVESTIRE QUESTO MESE ══════════
   Carta in cima a «Wealth»: dice se il mese è buono per investire e quanto.
   Non prevede il mercato. Guarda due cose che si sanno già:
   · la liquidità: riserva (Cash fisso di «Asset Allocation») e obiettivi restano
     fuori; quello che avanza si investe subito, senza aspettare un calo;
   · il calo del portafoglio dal suo massimo, tolti i versamenti: più è profondo,
     più riserva si può usare, mai sotto la metà.
   Un mercato ai massimi non rende mai «cattivo» un mese: il rendimento si mostra
   ma non cambia l'importo. Il mese è da saltare solo se manca la liquidità.
   Siccome si ragiona su quanta riserva deve restare, una volta investito
   l'extra non viene riproposto il mese dopo. */
const SCALINI = [[.30, .50], [.20, .70], [.10, .85], [.05, .95], [0, 1]];   // [calo dal massimo, riserva che resta]
const MINIMO_RISERVA = .5;
const giuA10 = x => Math.floor(Math.max(0, x) / 10 + 1e-6) * 10;

/* ETF già comprati nel mese in corso: contano come rata fatta */
function compratoMese(){
  const K = oggiK(); let pac = 0, etf = 0;
  try{ pac = ratePac().filter(r => kDaM(r.d) === K).reduce((t, r) => t + r.tot, 0); }catch(e){}
  try{
    const D = versatiMesi(), x = D && D.mesi[K], L = port.posizioni.lista;
    if(x) etf = x.pezzi.filter(p => p.v > 0 && L.some(y => y.nome === p.nome && /etf|obblig/i.test(y.tipo))).reduce((t, p) => t + p.v, 0);
  }catch(e){}
  return Math.max(pac, etf);
}
function caloOggi(){
  const M = storiaMesi(); if(M.length < 2) return null;
  const S = discese(indiceGiorni(M)).serie;
  return S.length ? Math.max(0, -S[S.length-1]) : null;
}

function momento(){
  const B = buste(), I = impPiano(), calo = caloOggi(), d = calo || 0;
  const rata = piano.rata != null ? piano.rata : Math.round((rataPac() || I.versa) / 10) * 10;
  const gia = compratoMese(), manca = Math.max(0, rata - gia);
  const quota = SCALINI.find(s => d >= s[0] - 1e-9)[1];
  const o = { calo, rata, gia, manca, quota, riserva:B.fisso, liq:B.liq, messi:B.messi, resta:B.fisso * quota, minimo:B.fisso * MINIMO_RISERVA };
  if(B.liq == null){ o.ora = giuA10(manca); o.extra = 0; o.max = null; }
  else {
    const libera = B.liq - B.messi;
    o.max = Math.max(0, libera - o.minimo);
    o.ora = giuA10(Math.min(o.max, Math.max(manca, libera - o.resta)));
    o.extra = Math.max(0, o.ora - manca);
  }
  const tanto = o.extra >= Math.max(100, rata * .25);
  o.stato = o.max != null && o.max < Math.max(50, Math.min(manca, rata * .5)) ? "aspetta"
    : d >= .10 && o.ora >= 50 ? "ottimo" : (d >= .05 || tanto) && o.ora >= 50 ? "buono"
    : o.ora < 50 ? "fatto" : "normale";
  if(o.stato === "aspetta" || o.stato === "fatto") o.ora = 0;
  const S = storiaMesi(), K = oggiK(), da = Math.floor(K / 12) * 12 - 1, T = S.filter(x => x.k >= da);
  o.anno = T.length >= 2 ? sommario(T).r : null;
  o.anni = Math.max(0, I.nascita + I.pensione - new Date().getFullYear());
  o.eta = I.pensione; o.rend = I.rend;
  o.futuro = x => x * Math.pow(1 + I.rend / 100, o.anni);
  return o;
}

const STATI_MOM = {
  ottimo:  ["Ottimo mese per investire", "trending_down", "good"],
  buono:   ["Buon mese per investire", "thumb_up", "good"],
  normale: ["Mese normale: fai la rata", "autorenew", "neu"],
  fatto:   ["Sei a posto per questo mese", "check_circle", "neu"],
  aspetta: ["Meglio aspettare", "savings", "warn"]
};
const caloTxt = c => c == null ? "—" : c < .0005 ? "sul massimo" : pcs(-c);
function percheMom(o){
  if(o.stato === "aspetta") return "La liquidità è scesa vicino a metà della riserva. Prima ricostruiscila: il motivo sono i tuoi conti, non il mercato.";
  if(o.stato === "fatto") return "Hai già investito la rata e la liquidità che resta è la tua riserva.";
  const p = [];
  if(o.calo >= .05) p.push(`Il portafoglio è ${pcs(-o.calo).slice(1)} sotto il massimo: compri a prezzi più bassi.`);
  if(o.extra >= 10) p.push(o.calo >= .05 ? "Puoi aggiungere una parte della riserva." : `Hai ${eur0(o.extra)} oltre la riserva: investirli subito di solito rende più che aspettare.`);
  else p.push(o.gia >= 50 && o.manca > 0 ? "È quello che manca alla rata." : "Basta la rata: la riserva resta dov'è.");
  return p.join(" ");
}

function cartaMomento(){
  if(!port || !(port.allocazione || port.posizioni)) return ``;
  const o = momento(), s = STATI_MOM[o.stato], mese = MESI[oggiK() % 12].toLowerCase();
  return `<section class="sez"><div class="sez-t"><b>Investire a ${mese}</b><span>regola, non previsione</span></div>
    <div class="carta mom mom-${s[2]}">
      <div class="mom-t"><span class="mom-ic"><span class="ms f">${s[1]}</span></span><b>${s[0]}</b></div>
      ${o.ora ? `<div class="mom-n"><b>${eur0(o.ora)}</b><span>${o.extra >= 10 && o.manca >= 10 ? eur0(o.ora - o.extra) + " rata + " + eur0(o.extra) + " extra" : o.extra >= 10 ? "oltre la rata" : "da investire"}</span></div>` : ``}
      <p>${percheMom(o)}</p>
      <div class="pf-stats">
        <div><div class="k">Dal massimo</div><div class="v">${caloTxt(o.calo)}</div></div>
        <div><div class="k">Quest'anno</div><div class="v">${o.anno == null ? "—" : pcs(o.anno)}</div></div>
        <div><div class="k">Liquidità</div><div class="v">${o.liq == null ? "—" : eur0(o.liq)}</div></div></div>
      ${o.ora && o.anni ? `<div class="cnota"><b>${eur0(o.ora)}</b> oggi possono diventare circa <b>${eur0(o.futuro(o.ora))}</b> a ${o.eta} anni, in euro di oggi.</div>` : ``}
      <button type="button" class="vr-ob rip" id="momPiu" style="margin-top:12px"><span>Perché e dove metterli</span><span class="ms">chevron_right</span></button>
    </div></section>`;
}

/* dove metterli: voci sotto obiettivo. I soldi escono dalla liquidità, quindi il totale
   non cambia. Con un calo dal 10% in su si salta l'obbligazionario. */
function doveMom(o){
  const a = port && port.allocazione; if(!a || !o.ora) return [];
  const V = vociFinali(a, a.totale).filter(v => v.modo === "rel" && !(o.calo >= .10 && /bond|obblig/i.test(v.nome + " " + (v.classe || ""))));
  let g = V.map(v => Math.max(0, v.obiettivo - v.attuale)), t = g.reduce((s, x) => s + x, 0);
  if(!(t > 0)){ g = V.map(v => v.obiettivo); t = g.reduce((s, x) => s + x, 0); }
  return t > 0 ? V.map((v, i) => ({ nome:v.nome, v:o.ora * g[i] / t })).filter(x => x.v >= 1).sort((x, y) => y.v - x.v) : [];
}
function apriMomento(){
  apriScheda({ serveDati:false,
    testa: () => ({ icona:"event_available", colore:"var(--pri)", nome:"Investire questo mese", sub:"Come nasce il consiglio" }),
    corpo: box => {
      const o = momento(), D = doveMom(o), col = coloriVoci();
      const r = (n, v) => `<div class="tit-r"><span class="nm">${n}</span><span class="vl">${v}</span></div>`;
      const fasce = SCALINI.slice().reverse(), qui = SCALINI.find(s => (o.calo || 0) >= s[0] - 1e-9);
      box.innerHTML = `
        <section class="sez" style="margin-top:6px"><div class="sez-t"><b>Il conto</b></div><div class="carta">
          ${r("Liquidità", o.liq == null ? "—" : eur0(o.liq))}
          ${o.messi ? r("Messi da parte per gli obiettivi", "−" + eur0(o.messi)) : ``}
          ${r("Riserva da tenere adesso", eur0(o.resta))}
          ${r("Rata del mese", eur0(o.rata))}
          ${r("ETF già comprati questo mese", eur0(o.gia))}
          ${r("<b>Da investire</b>", "<b>" + eur0(o.ora) + "</b>")}
          <label class="pn-c" style="margin-top:12px"><span class="pn-et">La tua rata mensile</span>
            <span class="pn-in"><input type="text" inputmode="numeric" id="momRata" value="${Math.round(o.rata)}" autocomplete="off"><i>€</i></span>
            <small>${piano.rata != null ? "valore tuo; lascialo vuoto per tornare all'ultima rata del PAC" : "dall'ultima rata del PAC: cambiala se hai modificato il piano"}</small></label>
          <button type="button" class="btn rip sc-largo" id="momSalva" style="margin-top:10px">Salva la rata</button>
        </div></section>
        ${D.length ? `<section class="sez"><div class="sez-t"><b>Dove metterli</b><span>dai tuoi obiettivi</span></div><div class="carta">
          ${D.map(x => `<div class="tit-r"><i class="pf-dot" style="background:${col[x.nome] || P.altro}"></i><span class="nm">${esc(x.nome)}</span><span class="vl">${eur0(x.v)}</span></div>`).join("")}
          <div class="cnota">Verso le voci sotto obiettivo in «Asset Allocation».${o.calo >= .10 ? " Con un calo così le obbligazioni si saltano." : ""} Per importi piccoli scegli solo la prima.</div></div></section>` : ``}
        <section class="sez"><div class="sez-t"><b>Quanta riserva usare</b><span>calo dal massimo</span></div><div class="carta">
          ${fasce.map((s, i) => `<div class="tit-r mom-f${s === qui ? " on" : ""}"><span class="nm">${i ? "da −" + Math.round(s[0] * 100) + "%" : "meno di −5%"}</span>
            <span class="vl">${s[1] === 1 ? "niente" : "fino a " + eur0(o.riserva * (1 - s[1]))}</span></div>`).join("")}
          <div class="cnota">Mai sotto ${eur0(o.minimo)}. Gli importi sono in tutto, non al mese.</div></div></section>
        <section class="sez"><div class="carta"><div class="cnota" style="margin:0">
          <b>Un mercato ai massimi non rende cattivo il mese.</b> Nessuno sa quando arriva un calo e aspettarlo spesso costa più di quanto fa risparmiare. Per questo la rata c'è sempre e il rendimento dell'anno è solo un'informazione.
          Le soglie sono una regola semplice, non un segnale garantito: dopo un calo i prezzi possono scendere ancora. La stima sul futuro usa il ${String(o.rend).replace(".", ",")}% reale l'anno del tuo piano.</div></div></section>`;
      $("momSalva").onclick = () => {
        const t = $("momRata").value.trim(), v = parseFloat(t.replace(/\./g, "").replace(",", "."));
        if(!t) delete piano.rata; else if(isFinite(v) && v >= 0) piano.rata = v; else return;
        salvaPiano(); vibra("tap"); chiudiScheda(() => sicuro(disegnaPiano));
      };
    }});
}
$("wealthbody").addEventListener("click", e => { if(e.target.closest("#momPiu")) apriMomento(); });

// la carta di Oggi mostra «Da investire a fine mese» solo quando tutti i conti sono caricati
sicuro(renderQuota);
