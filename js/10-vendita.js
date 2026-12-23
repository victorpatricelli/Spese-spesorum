/* ══════════ VENDITA ══════════
   Stessa scheda dell'Acquisto, con l'interruttore Compra / Vendi in alto.
   Registra la vendita di un titolo: lo script (Vendite.gs) scala le quote in
   PORTAFOGLIO, aggiorna la scheda dell'anno e la liquidità, e scrive la
   plus/minusvalenza nella scheda «Vendite». Qui l'anteprima fa gli stessi
   conti per mostrarli prima di confermare. */
const SENZA_TASSE = "La tassa non è stata scritta nel foglio: aggiungi Tasse.gs in Apps Script e ridistribuisci.";
let modoOp = "compra", ven = null, venTit = "", venConto = "", venInvio = false;

function impostaModo(m){
  modoOp = m;
  [...$("modoOp").children].forEach(b => {
    const on = b.dataset.m === m;
    b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false");
  });
  $("buyBox").hidden = m !== "compra";
  $("sellBox").hidden = m !== "vendi";
  $("divBox").hidden = m !== "dividendo";
  sicuro(aggiornaTesta);
  if(m === "compra" && acq && vista === "buy"){ acqFirma = ""; renderAcquisto(); }   // le rotelle nascoste perdono la posizione
  if(m === "vendi") caricaVendita();
  if(m === "dividendo") caricaDividendo();
}
$("modoOp").onclick = e => {
  const b = e.target.closest("[data-m]"); if(!b || b.dataset.m === modoOp) return;
  impostaModo(b.dataset.m);
};

const venTitolo = () => ven && ven.titoli.find(t => t.nome === venTit);

function caricaVendita(forza, sottofondo){
  if(ven && !forza){ if(!sottofondo) renderVendita(); if(!vecchi.sell) return; }
  const p = prendi("sell", "venditaStato", [], forza);
  p.then(d => {
    if(!valida("sell", p)) return;
    vecchi.sell = false; ven = d;
    if(vista === "buy" && modoOp === "vendi") renderVendita();
  }, err => {
    if(!valida("sell", p) || ven) return;
    $("venTit").innerHTML = `<div class="err" style="width:100%;margin:0"><span>${esc(err.message||err)}</span></div>`;
  });
}

function renderVendita(){
  if(venTit && !venTitolo()) venTit = "";
  $("venTit").innerHTML = ven.titoli.map(t =>
    `<button class="chip rip${t.nome===venTit?" on":""}" data-n="${esc(t.nome)}">${esc(t.nome)}</button>`).join("")
    || `<div class="vuoto" style="width:100%">Nessun titolo da vendere in PORTAFOGLIO.</div>`;

  const conti = ven.conti || [];
  if(venConto && conti.indexOf(venConto) === -1) venConto = "";
  $("venConti").innerHTML = [""].concat(conti).map(c =>
    `<button class="chip rip${c===venConto?" on":""}" data-c="${esc(c)}">${c ? esc(c) : "Non aggiungere"}</button>`).join("");

  if(!$("venD").value) $("venD").value = ven.oggi;
  if(!$("venFx").value && ven.cambio) $("venFx").value = acqFmt(ven.cambio, 4);

  const u = ven.ultima;
  $("venUlt").innerHTML = u ? `<div class="lista"><div class="riga">
      <div class="qd" style="background:var(--sheet-2);color:var(--ink-2)"><span class="ms">sell</span></div>
      <div class="tx"><div class="t1">${esc(u.titolo)} · ${acqQ(Number(u.quote))} q</div>
        <div class="t2">${esc(/^\d{4}-\d{2}-\d{2}$/.test(String(u.data)) ? dataLunga(u.data) : u.data)} · ${eur(Number(u.incasso))} ·
          <span class="${Number(u.plus) >= 0 ? "up-t" : "down-t"}">${Number(u.plus) >= 0 ? "+" : "−"}${eur(Math.abs(Number(u.plus)))}</span></div></div>
      ${u.annullabile ? `<button class="tondo rip" id="venUndo" aria-label="Annulla l'ultima vendita"><span class="ms">undo</span></button>` : ``}
    </div></div>` : `<div class="vuoto">Nessuna vendita registrata dall'app.</div>`;
  if($("venUndo")) $("venUndo").onclick = venAnnulla;

  venAnteprima();
}

function venAnteprima(){
  const t = venTitolo();
  const usd = !!t && t.valuta === "USD";
  $("venFxBox").style.display = usd ? "" : "none";
  $("venPlab").textContent = "Prezzo" + (t ? " " + acqSym(t.valuta) : "");
  $("venPic").textContent = usd ? "attach_money" : "euro";
  $("venHint").textContent = t && t.ticker ? t.ticker : "";
  $("venTutte").style.visibility = t ? "visible" : "hidden";
  $("venPos").style.display = t ? "" : "none";
  if(t) $("venPos").innerHTML = `<span class="ms">inventory_2</span>Hai <b>${acqQ(t.quote)} quote</b> · costo <b>${eur(t.costoEur * t.quote)}</b>`;
  $("venContoHint").textContent = venConto ? "nel mese della vendita" : "facoltativo";

  const q = acqNum($("venQ").value), p = acqNum($("venP").value);
  const c = $("venC").value.trim() ? acqNum($("venC").value) : 0;
  const tas = $("venTas").value.trim() ? acqNum($("venTas").value) : 0;
  const fx = acqNum($("venFx").value);
  const troppe = !!t && q > t.quote + 1e-9;
  const ok = !!t && q > 0 && !troppe && p > 0 && c >= 0 && tas >= 0 && !(tas > 0 && tas >= (usd ? p * q / fx : p * q) - c) && (!usd || fx > 0) && !!$("venD").value;
  $("venGo").disabled = !ok || venInvio;
  $("venPrev").className = ok ? "inch acq-prev" : "carta acq-prev";
  if(!ok){
    $("venPrev").innerHTML = `<div class="acq-vuota"><span class="ms">info</span>${!t ? "Scegli il titolo." :
      !(q > 0) ? "Inserisci le quote." : troppe ? "Hai solo " + acqQ(t.quote) + " quote." :
      !(p > 0) ? "Inserisci il prezzo." : !(c >= 0) ? "Commissioni non valide." :
      usd && !(fx > 0) ? "Inserisci il cambio EUR/USD." : !$("venD").value ? "Scegli la data." : "Tassa non valida."}</div>`;
    return;
  }

  const incasso = (usd ? p * q / fx : p * q) - c;
  const costo = q * t.costoEur;
  const plus = incasso - costo;
  const resto = Math.round((t.quote - q) * 1e6) / 1e6;
  const freccia = `<span class="ms">arrow_forward</span>`;
  $("venPrev").innerHTML =
    `<div class="inch-sopra"><span>Incassi${c ? ", commissioni tolte" : ""}</span><span>${esc(t.nome)}</span></div>` +
    `<div class="inch-big" style="font-size:38px;line-height:44px;margin:4px 0 8px">${eur(incasso)}</div>` +
    `<div class="acq-row"><span>${plus >= 0 ? "Plusvalenza" : "Minusvalenza"}</span><b class="${plus >= 0 ? "su" : "giu"}">${plus >= 0 ? "+" : "−"}${eur(Math.abs(plus))} (${plus >= 0 ? "+" : "−"}${acqFmt(Math.abs(costo ? plus / costo * 100 : 0), 1)}%)</b></div>` +
    (tas ? `<div class="acq-row"><span>Tassa trattenuta</span><b>−${eur(tas)}</b></div><div class="acq-row"><span>Ti resta</span><b>${eur(incasso - tas)}</b></div>`
      : plus > 0 ? `<div class="acq-row"><span>Tassa al 26%, se non hai minus da scalare</span><b>${eur(plus * .26)}</b></div>` : ``) +
    `<div class="acq-row"><span>Costo delle quote vendute</span><b>${eur(costo)}</b></div>` +
    `<div class="acq-row"><span>Quote</span><b>${acqQ(t.quote)}${freccia}${resto > 0 ? acqQ(resto) : "0 · esce da PORTAFOGLIO"}</b></div>` +
    (usd ? `<div class="acq-row"><span>In dollari</span><b>${acqFmt(p*q, 2)} $ a ${acqFmt(fx, 4)}</b></div>` : ``) +
    (venConto ? `<div class="acq-row"><span>Aggiunto a</span><b>${esc(venConto)}</b></div>` : ``);
}

$("venTit").onclick = e => {
  const b = e.target.closest("[data-n]"); if(!b) return;
  venTit = venTit === b.dataset.n ? "" : b.dataset.n;
  [...$("venTit").children].forEach(x => x.classList.toggle("on", x.dataset.n === venTit));
  venAnteprima();
};
$("venConti").onclick = e => {
  const b = e.target.closest("[data-c]"); if(!b) return;
  venConto = b.dataset.c;
  [...$("venConti").children].forEach(x => x.classList.toggle("on", x.dataset.c === venConto));
  venAnteprima();
};
$("venTutte").onclick = () => {
  const t = venTitolo(); if(!t) return;
  $("venQ").value = acqQ(t.quote).replace(/\./g, "");
  venAnteprima();
};
["venQ","venP","venC","venTas","venFx","venD"].forEach(id => $(id).addEventListener("input", venAnteprima));

$("venGo").onclick = () => {
  if(venInvio || $("venGo").disabled) return;
  const t = venTitolo();
  const dati = {
    titolo: venTit, data: $("venD").value,
    quote: acqNum($("venQ").value), prezzo: acqNum($("venP").value),
    commissioni: $("venC").value.trim() ? acqNum($("venC").value) : 0,
    tassa: $("venTas").value.trim() ? Math.round(acqNum($("venTas").value) * 100) / 100 : 0,
    cambio: t && t.valuta === "USD" ? acqNum($("venFx").value) : null,
    conto: venConto,
    idem: Date.now() + "-" + Math.random().toString(36).slice(2)
  };
  venInvio = true; $("venGo").disabled = true; $("venGoTxt").textContent = "Scrivo nel foglio…";
  $("venErr").innerHTML = "";
  const fine = () => { venInvio = false; $("venGoTxt").textContent = "Registra vendita"; };
  google.script.run
    .withSuccessHandler(r => {
      fine();
      if(!r.ok){ $("venErr").innerHTML = `<div class="err"><span>${esc(r.errore)}</span></div>`; venAnteprima(); return; }
      vibra("ok");
      const pl = Number(r.plus);
      toast(r.titolo + ": venduto · " + (pl >= 0 ? "+" : "−") + eur(Math.abs(pl)) + (r.conto ? " · " + eur(Number(r.incasso) - (Number(r.tassa) || 0)) + " su " + r.conto : ""));
      if(dati.tassa > 0 && r.tassa == null) r.avviso = ((r.avviso || "") + " " + SENZA_TASSE).trim();
      if(r.avviso) $("venErr").innerHTML = `<div class="err"><span>${esc(r.avviso)}</span></div>`;
      $("venQ").value = ""; $("venP").value = ""; $("venC").value = ""; $("venTas").value = "";
      venTit = "";
      invalida("port", "buy");                    // quote e portafoglio vanno riletti
      caricaVendita(true); caricaAcquisto(false, true); caricaPortafoglio(false, true);
    })
    .withFailureHandler(err => {
      fine();
      $("venErr").innerHTML = `<div class="err"><span>${esc(err.message||err)}</span></div>`;
      venAnteprima();
    })
    .registraVendita(dati);
};

async function venAnnulla(){
  const u = ven && ven.ultima; if(!u) return;
  const si = await chiedi("Annullare la vendita?",
    u.titolo + " · " + acqQ(Number(u.quote)) + " quote del " + (/^\d{4}-\d{2}-\d{2}$/.test(String(u.data)) ? dataLunga(u.data) : u.data) +
    ". PORTAFOGLIO, mesi e liquidità tornano com'erano.", "undo", "Annulla vendita");
  if(!si) return;
  google.script.run
    .withSuccessHandler(r => {
      if(!r.ok){ toast(r.errore, true); return; }
      toast("Vendita annullata: " + r.titolo);
      invalida("port", "buy");
      caricaVendita(true); caricaAcquisto(false, true); caricaPortafoglio(false, true);
    })
    .withFailureHandler(err => toast(String(err.message||err), true))
    .annullaUltimaVendita();
}

// dati dell'ultima volta, così la pagina Vendi si vede subito
sicuro(() => {
  if(!cfg.url || !cfg.pin) return;
  const s = datiRicordati("sell"); if(s && s.d){ ven = s.d; vecchi.sell = true; }
});
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState === "visible" && cfg.url && cfg.pin) caricaVendita(true, !(vista === "buy" && modoOp === "vendi"));
});
