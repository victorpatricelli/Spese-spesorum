/* ══════════ OBIETTIVI DI RISPARMIO ══════════
   Buste dentro la liquidità che hai già: la riserva (l'importo fisso del Cash
   in «Asset Allocation») viene prima, poi gli obiettivi; il resto è libero.
   Mettere da parte non sposta soldi: dice solo a cosa servono.
   Stanno nella scheda «Obiettivi» del foglio (Schede.gs) e in una copia sul
   telefono; se lo script non li conosce ancora, restano sul telefono. */
const CHIAVE_OB = "spese:obiettivi";
let obiettivi = Object.assign({ lista:[], sporco:false }, (() => { try{ return JSON.parse(localStorage.getItem(CHIAVE_OB)) || {}; }catch(e){ return {}; } })());
let obNiente = false, obInvio = false;
const ICONE_OB = ["flag","flight","laptop_mac","directions_car","redeem","school","home","photo_camera","favorite"];
const scriviOb = () => { try{ localStorage.setItem(CHIAVE_OB, JSON.stringify(obiettivi)); }catch(e){} };

function cambiaOb(){
  obiettivi.sporco = true; scriviOb(); mandaOb();
  if(typeof prep !== "undefined") prep[PG_WEALTH] = null;
  sicuro(disegnaPiano); sicuro(renderInArrivo);
}
function mandaOb(){
  if(!obiettivi.sporco || obNiente || obInvio || !cfg.url || !cfg.pin) return;
  const foto = JSON.stringify(obiettivi.lista); obInvio = true;
  api("salvaObiettivi", [obiettivi.lista]).then(r => {
    obInvio = false;
    if(!r || !r.ok) throw new Error(r && r.errore || "Obiettivi non salvati nel foglio");
    if(JSON.stringify(obiettivi.lista) !== foto) return mandaOb();        // cambiati mentre salvava
    obiettivi.sporco = false; scriviOb();
    if(sch){ sch.obiettivi = JSON.parse(foto); delete sch.hash; }
  }).catch(e => {
    obInvio = false;
    if(/sconosciuta/i.test(String(e && e.message))) obNiente = true;      // Schede.gs non ancora aggiornato
    else if(!(e && e.rete)) toast(String(e.message || e), true);
  });
}
/* dal foglio: valgono quelli del foglio, salvo modifiche non ancora mandate */
function arrivanoOb(){
  if(obiettivi.sporco) return mandaOb();
  if(!sch || !Array.isArray(sch.obiettivi)) return;
  if(JSON.stringify(sch.obiettivi) === JSON.stringify(obiettivi.lista)) return;
  obiettivi.lista = JSON.parse(JSON.stringify(sch.obiettivi)); scriviOb();
  if(typeof prep !== "undefined") prep[PG_WEALTH] = null;
  sicuro(disegnaPiano); sicuro(renderInArrivo);
}
window.addEventListener("online", () => mandaOb());

/* ── conti ── */
function buste(){
  const c = port && port.allocazione && port.allocazione.classi.find(x => /cash|liquid/i.test(x.nome));
  const liq = c ? c.attuale : null, fisso = c && c.modo === "set" ? c.fisso || 0 : 0;
  const messi = obiettivi.lista.reduce((t, o) => t + o.messo, 0);
  return { liq, fisso, riserva: liq == null ? 0 : Math.min(liq, fisso), messi, libera: liq == null ? null : liq - Math.min(liq, fisso) - messi };
}
const COL_OB = i => P.slot[[6,1,2,4,3,5,0][i % 7]];
function passoOb(o){
  const manca = Math.max(0, o.importo - o.messo); if(!manca) return "completo";
  if(!o.entro) return "mancano " + eur0(manca);
  const k = kDaM(o.entro), n = k - oggiK() + 1;
  return n < 1 ? "scaduto a " + nomeMeseK(k) + ", mancano " + eur0(manca) : eur0(Math.ceil(manca / n)) + " al mese fino a " + nomeMeseK(k);
}

/* ── carta in Wealth ── */
function cartaObiettivi(){
  const B = buste(), L = obiettivi.lista;
  const barra = B.liq > 0 ? `<div class="pf-split" style="margin:0 0 8px">${[[B.riserva, "var(--ink-3)"]].concat(L.map((o, i) => [o.messo, COL_OB(i)]), [[Math.max(0, B.libera), "var(--sheet-3)"]])
      .filter(x => x[0] > 0).map(x => `<i style="flex:${x[0]} 1 0;background:${x[1]}"></i>`).join("")}</div>
    <div class="ob-lib"><span>Liquidità <b>${eur0(B.liq)}</b></span><span class="${B.libera < 0 ? "down-t" : ""}">${B.libera < 0 ? "assegnati <b>" + eur0(-B.libera) + "</b> di troppo" : "da assegnare <b>" + eur0(B.libera) + "</b>"}</span></div>` : ``;
  const ris = B.fisso ? `<div class="pn-r">${anelloOb(B.riserva / B.fisso, "var(--ink-3)")}<div class="nm"><b>Riserva</b><small>${eur0(B.riserva)} di ${eur0(B.fisso)} · dal foglio</small></div></div>` : ``;
  return `<section class="sez"><div class="sez-t" style="align-items:center"><b>Obiettivi</b><button type="button" class="btn testo rip" data-ob="nuovo"><span class="ms">add</span>Nuovo</button></div><div class="carta">${barra}
    <div class="pn-ob">${ris}${L.map((o, i) => `<div class="pn-r ob-r" data-ob="${esc(o.id)}" role="button" tabindex="0">${anelloOb(o.importo ? o.messo / o.importo : 0, COL_OB(i))}
      <div class="nm"><b><span class="ms">${esc(o.icona || "flag")}</span>${esc(o.nome)}</b><small>${eur0(o.messo)} di ${eur0(o.importo)} · ${passoOb(o)}</small></div><span class="ms giu" aria-hidden="true">chevron_right</span></div>`).join("")}</div>
    ${L.length ? `` : `<button type="button" class="vr-ob rip" data-ob="nuovo" style="margin-top:12px"><span>Un viaggio, un acquisto: dai un nome ai soldi${B.libera > 0 ? " liberi" : ""}</span><span class="ms">add</span></button>`}</div></section>`;
}
$("wealthbody").addEventListener("click", e => {
  const b = e.target.closest("[data-ob]"); if(!b) return;
  if(b.dataset.ob === "nuovo") moduloOb(null); else apriOb(b.dataset.ob);
});
$("wealthbody").addEventListener("keydown", e => { if((e.key === "Enter" || e.key === " ") && e.target.matches(".ob-r")){ e.preventDefault(); e.target.click(); } });
const trovaOb = id => obiettivi.lista.find(o => o.id === id);
const numOb = s => { const v = parseFloat(String(s).replace(/\./g, "").replace(",", ".")); return isFinite(v) ? Math.round(v * 100) / 100 : NaN; };

/* ── riquadro di un obiettivo ── */
function apriOb(id){
  let segno1 = 1;
  apriScheda({ serveDati:false,
    testa: () => { const o = trovaOb(id) || { nome:"Obiettivo" }; return { icona:o.icona || "flag", colore:COL_OB(Math.max(0, obiettivi.lista.indexOf(o))), nome:o.nome, sub:o.entro ? "entro " + nomeMeseK(kDaM(o.entro), true) : "senza scadenza" }; },
    corpo: box => {
      const o = trovaOb(id); if(!o){ box.innerHTML = vuotoSch("Obiettivo eliminato."); return; }
      const q = o.importo ? o.messo / o.importo : 0, B = buste();
      box.innerHTML = `<div class="inch tit-hero"><div class="inch-sopra"><span>Messi da parte</span><span>${Math.round(q*100)}%</span></div>
          <div class="inch-big">${eur0(o.messo)}<small>di ${eur0(o.importo)}</small></div><div class="inch-bar"><i class="${q >= 1 ? "good" : ""}" style="width:${Math.min(100, q*100).toFixed(1)}%"></i></div>
          <div class="inch-righe"><span>${passoOb(o)}</span>${B.libera != null ? `<span>da assegnare <b>${eur0(Math.max(0, B.libera))}</b></span>` : ``}</div></div>
        <section class="sez"><div class="carta"><div class="seg" id="obSegno">${[[1,"Aggiungi"],[-1,"Togli"]].map(x => `<button type="button" class="${x[0] === segno1 ? "on" : ""}" data-s="${x[0]}">${x[1]}</button>`).join("")}</div>
          <div class="pf-quick" id="obQuick" style="margin-top:12px">${[10,20,50,100,200].map(v => `<button type="button" class="chip rip" data-q="${v}">${v}</button>`).join("")}</div>
          <div class="ob-altro"><div class="campo"><span class="ms">euro</span><input type="text" id="obAltro" inputmode="decimal" placeholder="Altro importo" autocomplete="off" aria-label="Altro importo"></div><button type="button" class="btn pieno rip" id="obOk">OK</button></div></div></section>
        <div class="sc-az"><button type="button" class="btn rip" id="obMod"><span class="ms">edit</span>Modifica</button><button type="button" class="btn rip sc-elimina" id="obDel"><span class="ms">delete</span>Elimina</button></div>`;
      const muovi = v => {
        if(!(v > 0)) return toast("Scrivi un importo", true);
        const prima = o.messo; o.messo = Math.max(0, Math.round((o.messo + segno1 * v) * 100) / 100);
        vibra("ok"); cambiaOb(); disegnaScheda(true);
        const L = buste().libera;
        toast(o.messo >= o.importo && prima < o.importo ? "Obiettivo raggiunto" : segno1 > 0 && L != null && L < 0 ? "Hai assegnato " + eur0(-L) + " più della liquidità libera" : (segno1 > 0 ? "Aggiunti " : "Tolti ") + eur0(Math.abs(o.messo - prima)), segno1 > 0 && L != null && L < 0);
      };
      $("obSegno").onclick = e => { const b = e.target.closest("[data-s]"); if(!b) return; segno1 = +b.dataset.s; [...$("obSegno").children].forEach(c => c.classList.toggle("on", c === b)); };
      $("obQuick").onclick = e => { const b = e.target.closest("[data-q]"); if(b) muovi(+b.dataset.q); };
      $("obOk").onclick = () => muovi(numOb($("obAltro").value));
      $("obAltro").onkeydown = e => { if(e.key === "Enter") $("obOk").click(); };
      $("obMod").onclick = () => moduloOb(o);
      $("obDel").onclick = async () => {
        if(!await chiedi("Eliminare «" + o.nome + "»?", o.messo ? "I " + eur0(o.messo) + " messi da parte tornano fra quelli liberi." : "Lo tolgo dall'elenco.", "delete", "Elimina")) return;
        obiettivi.lista = obiettivi.lista.filter(x => x !== o); cambiaOb(); chiudiScheda();
      };
    } });
}

/* ── nuovo / modifica ── */
function moduloOb(o){
  let icona = o ? o.icona || "flag" : "flag";
  apriScheda({ serveDati:false, testa: () => ({ icona:"flag", colore:"var(--pri)", nome:o ? "Modifica obiettivo" : "Nuovo obiettivo", sub:"Quanto ti serve e per quando" }),
    corpo: box => {
      const n = new Date(), min = mDaK(oggiK());
      box.innerHTML = `<div class="carta pn-form" style="margin-top:6px">
          <label class="pn-c"><span class="pn-et">Nome</span><span class="pn-in"><input type="text" id="obNome" maxlength="40" value="${o ? esc(o.nome) : ""}" placeholder="Viaggio, computer…" autocomplete="off"></span></label>
          <label class="pn-c"><span class="pn-et">Quanto ti serve</span><span class="pn-in"><input type="text" id="obImp" inputmode="decimal" value="${o ? String(o.importo).replace(".", ",") : ""}" placeholder="0" autocomplete="off"><i>€</i></span></label>
          ${o ? `` : `<label class="pn-c"><span class="pn-et">Già messi da parte</span><span class="pn-in"><input type="text" id="obMesso" inputmode="decimal" placeholder="0" autocomplete="off"><i>€</i></span></label>`}
          <label class="pn-c"><span class="pn-et">Entro (facoltativo)</span><span class="pn-in"><input type="month" id="obEntro" value="${o ? o.entro || "" : ""}" min="${min}"></span></label>
          <div class="ob-ic" id="obIc" role="radiogroup" aria-label="Icona">${ICONE_OB.map(i => `<button type="button" class="${i === icona ? "on" : ""}" data-i="${i}" role="radio" aria-checked="${i === icona}" aria-label="${i}"><span class="ms">${i}</span></button>`).join("")}</div></div>
        <div id="obErr"></div><button type="button" class="cta rip sc-largo" id="obSalva" style="margin-top:14px"><span class="ms">check</span><span>${o ? "Salva" : "Crea obiettivo"}</span></button>`;
      $("obIc").onclick = e => { const b = e.target.closest("[data-i]"); if(!b) return; icona = b.dataset.i; [...$("obIc").children].forEach(c => { c.classList.toggle("on", c === b); c.setAttribute("aria-checked", c === b); }); };
      $("obSalva").onclick = () => {
        const nome = $("obNome").value.trim(), imp = numOb($("obImp").value), messo = o ? o.messo : numOb($("obMesso").value || "0"), entro = /^\d{4}-\d{2}$/.test($("obEntro").value) ? $("obEntro").value : "";
        const err = t => { $("obErr").innerHTML = `<div class="err" style="margin-top:12px"><span>${t}</span></div>`; };
        if(!nome) return err("Dai un nome all'obiettivo."); if(!(imp > 0)) return err("Scrivi quanto ti serve."); if(!(messo >= 0)) return err("L'importo già messo da parte non è valido.");
        if(o) Object.assign(o, { nome, importo:imp, entro, icona });
        else obiettivi.lista.push({ id:Date.now().toString(36) + Math.random().toString(36).slice(2,5), nome, importo:imp, messo, entro, icona });
        vibra("ok"); cambiaOb(); if(schPila.length > 1) schIndietro(); else chiudiScheda();
      };
    } });
}
sicuro(arrivanoOb); sicuro(renderInArrivo);
