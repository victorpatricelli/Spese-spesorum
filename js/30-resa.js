/* ══════════ RESA DA DIVIDENDO ══════════
   Quanto rende ogni titolo in dividendi, in % sul prezzo di oggi, e ogni quanto paga.
   · La % viene dai TUOI incassi: gli ultimi pagamenti di un anno (4 se
     trimestrale, 12 se mensile…), ognuno diviso per le quote che avevi circa
     allo stacco. Sono netti: il lordo si ricava con la tassa trattenuta.
   · Se gli incassi di un anno non ci sono ancora tutti (titolo appena
     comprato, o dividendo appena cambiato) vale il dichiarato in DIV_INFO.
   DIV_INFO, controllato su internet il 1 gen 2027:
     f     pagamenti all'anno (0 = non ne paga, "acc" = li reinveste nella quota)
     m     mesi in cui di solito arrivano sul conto
     lordo per quota all'anno, nella valuta val (serve solo senza incassi)
     netto quota che resta dopo le tasse: 0,74 in Italia e ETF irlandesi;
           0,629 azioni USA con ritenuta 15%; 0,518 se trattengono il 30%
           (J&J e Google, pagati in euro: lo dicono i tuoi accrediti)
   Un titolo che non è qui si ricava dagli incassi, dal secondo in poi. */
const USA15 = .85 * .74, USA30 = .70 * .74;
const DIV_INFO = [
  { re:/vhyl/i, f:4, m:[4,7,9,12], lordo:2.4052, val:"USD", netto:.74 },          // somma delle 4 cedole del 2026
  { re:/nvidia|nvda/i, f:4, m:[4,6,10,12], lordo:1, val:"USD", netto:USA15 },      // 0,25 $ a trimestre da giugno 2026
  { re:/imeu|^msci europe ucits etf /i, f:4, m:[2,5,8,11], netto:.74 },
  { re:/google|alphabet|googl/i, f:4, m:[3,6,9,12], netto:USA30 },
  { re:/j&j|johnson|:jnj/i, f:4, m:[3,6,9,12], netto:USA30 },
  { re:/blue owl|:owl/i, f:4, m:[3,5,8,11], netto:USA15 },
  { re:/sega|government bond/i, f:2, m:[1,7], netto:.875 },
  { re:/adobe|adbe|alnylam|alny|spacex|spcx/i, f:0 },
  { re:/swrd|iwda|swda|cspx|sxr8|xmme|eimi|vwce|^(world|world spdr|s&p 500|emerging markets) /i, f:"acc" }
];
const DIV_FREQ = { 12:"mensile", 4:"trimestrale", 2:"semestrale", 1:"annuale" };
const divInfo = (nome, ticker) => DIV_INFO.find(x => x.re.test(nome + " " + (ticker || ""))) || null;

/* { f, m, netto, lordo (€ per quota all'anno), fonte } · null se non si sa */
function divAnnuo(nome, ticker){
  const I = divInfo(nome, ticker), T = tit ? (tit.titoli || []).concat(tit.chiusi || []) : [], t = T.find(x => x.nome === nome);
  const ops = T.filter(x => x.nome === nome).flatMap(x => x.ops || []);
  const D = ((sch && sch.dividendi) || []).filter(x => x[1] === nome && x[2] > 0).map(x => {
    const lim = giornoMs(x[0]) - 10 * 864e5, q = ops.reduce((s, o) => giornoMs(o.d) <= lim ? s + o.q : s, 0);
    return { t:giornoMs(x[0]), m:+x[0].slice(5,7), v:q > 1e-6 ? x[2] / q : null };
  }).filter(x => x.v != null).sort((x, y) => y.t - x.t);
  const gg = x => (oggiMs() - x.t) / 864e5;
  let f = I && I.f > 0 ? I.f : 0;
  if(!f && D.length >= 2 && gg(D[0]) < 800){
    const gap = D.slice(1).map((x, i) => (D[i].t - x.t) / 864e5).sort((x, y) => x - y)[(D.length - 1) >> 1];
    f = gap < 45 ? 12 : gap < 135 ? 4 : gap < 270 ? 2 : 1;
  }
  const tassa = I && I.netto ? I.netto : t && t.valuta === "USD" ? USA15 : t ? 1 - aliquotaTitolo(t) : .74;
  const anno = D.filter(x => gg(x) < 400).slice(0, f);
  if(I && I.lordo && anno.length < f){
    const fx = I.val === "USD" ? (typeof acq !== "undefined" && acq && acq.cambio > 0 ? acq.cambio : 1.08) : 1;
    return { f:f, m:I.m, lordo:I.lordo / fx, netto:I.lordo / fx * I.netto, fonte:"dichiarato" };
  }
  const L = f ? D.slice(0, f) : [];
  if(L.length >= 2 || (L.length && f === 1)){
    const n = L.reduce((s, x) => s + x.v, 0) / L.length * f;
    return { f:f, m:I && I.m || [...new Set(L.map(x => x.m))].sort((a, b) => a - b), netto:n, lordo:n / tassa, fonte:"dai tuoi incassi" };
  }
  if(I && !(I.f > 0)) return { f:I.f, m:[], netto:0, lordo:0, fonte:"" };
  return I ? { f:f, m:I.m, netto:null, lordo:null, fonte:"" } : null;
}

const pcDiv = x => (x * 100).toFixed(2).replace(".", ",") + "%";

/* casella nel riquadro scuro in cima alla scheda del titolo */
function resaCella(t){
  const R = divAnnuo(t.nome, t.ticker), pr = t.quote > 0 ? t.valore / t.quote : 0;
  const v = !R ? ["—", ""] : R.f === "acc" ? ["Reinvestito", "ad accumulo"] : R.f === 0 ? ["Nessuno", ""]
    : [R.lordo && pr > 0 ? pcDiv(R.lordo / pr) : "—", (R.lordo ? "lordo · " : "") + (DIV_FREQ[R.f] || "")];
  return `<div><span>Dividendo</span><b>${v[0]}</b>${v[1] ? `<small>${v[1]}</small>` : ``}</div>`;
}

/* carta «Resa da dividendo» */
function resaCarta(t){
  const R = divAnnuo(t.nome, t.ticker), pr = t.quote > 0 ? t.valore / t.quote : 0;
  if(!R || !(R.lordo > 0) || !(pr > 0)) return ``;
  const car = t.costo > 0 ? t.costo / t.quote : 0, oggi = oggiData();
  // prossimo: la data stimata dal calendario se ti ha già pagato, altrimenti il mese solito
  let pross = "";
  const a = R.fonte !== "dichiarato" && dividendiAttesi().find(x => x.nome === t.nome);
  if(a && R.m.includes(giornoIn(a.k, a.g).getMonth() + 1)) pross = "~" + giornoIn(a.k, a.g).getDate() + " " + MESI3N[giornoIn(a.k, a.g).getMonth()];
  else if(R.m.length) pross = MESI[(R.m.find(m => m > oggi.getMonth() + 1) || R.m[0]) - 1].toLowerCase();
  const riga = (n, v) => `<div><span>${n}</span><b>${v}</b></div>`;
  return `<section class="sez" id="titResa"><div class="sez-t"><b>Resa da dividendo</b><span>${R.fonte}</span></div><div class="carta">
      <div class="tit-netto">
        <div><span>Lorda</span><b>${pcDiv(R.lordo / pr)}</b></div>
        <div><span>Netta</span><b>${pcDiv(R.netto / pr)}</b></div></div>
      <div class="tit-scal">
        ${riga("Frequenza", (DIV_FREQ[R.f] || "").replace(/^./, c => c.toUpperCase()))}
        ${R.m.length && R.m.length < 12 ? riga("Mesi", R.m.map(m => MESI3N[m - 1]).join(", ")) : ``}
        ${pross ? riga("Prossimo", pross) : ``}
        ${riga("Per quota, lordo", eur(R.lordo) + "/anno")}
        ${car > 0 ? riga("Lorda sul tuo carico", pcDiv(R.lordo / car)) : ``}
        <div class="tot"><span>Netti per te</span><b>~${eur(R.netto * t.quote)}/anno</b></div>
      </div></div></section>`;
}
