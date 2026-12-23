/* ══════════ DIVIDENDO ══════════
   Terza voce dell'interruttore Compra / Vendi / Dividendo.
   Si scrive il lordo: la tassa si calcola al 26% e si può correggere.
   Il netto va (con Vendite.gs) nella scheda «Dividendi» e nella riga
   «Dividends EUR» della scheda dell'anno; la tassa (con Tasse.gs) nella
   scheda «Tasse» e nella riga «Taxes». L'ultimo si può annullare. */
const DIV_ALIQUOTA = 0.26;   // Fineco mostra il lordo già al netto della ritenuta estera
let dvd = null, divTit = "", divInvio = false, divTasMia = false;   // divTasMia: tassa scritta a mano

function caricaDividendo(forza, sottofondo){
  if(dvd && !forza){ if(!sottofondo) renderDividendo(); if(!vecchi.div) return; }
  const p = prendi("div", "dividendoStato", [], forza);
  p.then(d => {
    if(!valida("div", p)) return;
    vecchi.div = false; dvd = d;
    if(vista === "buy" && modoOp === "dividendo") renderDividendo();
  }, err => {
    if(!valida("div", p) || dvd) return;
    $("divTit").innerHTML = `<div class="err" style="width:100%;margin:0"><span>${esc(err.message||err)}</span></div>`;
  });
}

function renderDividendo(){
  if(divTit && !dvd.titoli.some(t => t.nome === divTit)) divTit = "";
  $("divTit").innerHTML = dvd.titoli.map(t =>
    `<button class="chip rip${t.venduto ? " venduto" : ""}${t.nome===divTit?" on":""}" data-n="${esc(t.nome)}">${esc(t.nome)}</button>`).join("")
    || `<div class="vuoto" style="width:100%">Nessun titolo.</div>`;
  if(!$("divD").value) $("divD").value = dvd.oggi;

  const u = dvd.ultimo;
  $("divUlt").innerHTML = u ? `<div class="lista"><div class="riga">
      <div class="qd" style="background:var(--sheet-2);color:var(--ink-2)"><span class="ms">payments</span></div>
      <div class="tx"><div class="t1">${esc(u.titolo)} · ${eur(Number(u.netto))}</div>
        <div class="t2">${esc(/^\d{4}-\d{2}-\d{2}$/.test(String(u.data)) ? dataLunga(u.data) : u.data)}</div></div>
      <button class="tondo rip" id="divUndo" aria-label="Annulla l'ultimo dividendo"><span class="ms">undo</span></button>
    </div></div>` : `<div class="vuoto">Nessun dividendo registrato dall'app.</div>`;
  if($("divUndo")) $("divUndo").onclick = divAnnulla;
  divControlla();
}

/* lordo, tassa e netto ai centesimi; netto = NaN se i numeri non tornano */
function divConti(){
  const l = acqNum($("divL").value), t = $("divT").value.trim() ? acqNum($("divT").value) : 0;
  const lordo = Math.round(l * 100) / 100, tassa = Math.round(t * 100) / 100;
  return { lordo, tassa, netto: lordo > 0 && tassa >= 0 && tassa < lordo ? Math.round((lordo - tassa) * 100) / 100 : NaN };
}

function divControlla(){
  if(!divTasMia){
    const l = acqNum($("divL").value);
    $("divT").value = l > 0 ? acqFmt(Math.round(l * DIV_ALIQUOTA * 100) / 100, 2) : "";
  }
  const c = divConti(), n = c.netto;
  $("divPrev").className = n > 0 ? "inch acq-prev" : "carta acq-prev";
  $("divPrev").innerHTML = n > 0
    ? `<div class="inch-sopra"><span>Netto</span><span>${esc(divTit)}</span></div>` +
      `<div class="inch-big" style="font-size:38px;line-height:44px;margin:4px 0 8px">${eur(n)}</div>` +
      `<div class="acq-row"><span>Tassa</span><b>${eur(c.tassa)} (${acqFmt(c.tassa / c.lordo * 100, 1)}%)</b></div>`
    : `<div class="acq-vuota"><span class="ms">info</span>${!(c.lordo > 0) ? "Inserisci il lordo." :
        "La tassa deve essere più bassa del lordo."}</div>`;
  $("divGo").disabled = divInvio || !divTit || !(n > 0) || !$("divD").value;
  $("divGoTxt").textContent = divInvio ? "Scrivo nel foglio…" :
    divTit && n > 0 ? "Registra " + eur(n) + " netti · " + divTit : "Registra dividendo";
}

$("divTit").onclick = e => {
  const b = e.target.closest("[data-n]"); if(!b) return;
  divTit = divTit === b.dataset.n ? "" : b.dataset.n;
  [...$("divTit").children].forEach(x => x.classList.toggle("on", x.dataset.n === divTit));
  divControlla();
};
["divL","divD"].forEach(id => $(id).addEventListener("input", divControlla));
$("divT").addEventListener("input", () => { divTasMia = true; divControlla(); });
$("divT").addEventListener("blur", () => { if(!$("divT").value.trim()){ divTasMia = false; divControlla(); } });   // svuotata: torna al 26%

$("divGo").onclick = () => {
  if(divInvio || $("divGo").disabled) return;
  const c = divConti();
  const dati = { titolo: divTit, data: $("divD").value, lordo: c.lordo, tassa: c.tassa, netto: c.netto,
                 idem: Date.now() + "-" + Math.random().toString(36).slice(2) };
  divInvio = true; divControlla(); $("divErr").innerHTML = "";
  google.script.run
    .withSuccessHandler(r => {
      divInvio = false;
      if(!r.ok){ $("divErr").innerHTML = `<div class="err"><span>${esc(r.errore)}</span></div>`; divControlla(); return; }
      vibra("ok");
      toast("Dividendo " + r.titolo + ": " + eur(Number(r.netto)) + (r.tassa ? " · tassa " + eur(Number(r.tassa)) : ""));
      if(c.tassa > 0 && r.tassa == null) r.avviso = ((r.avviso || "") + " " + SENZA_TASSE).trim();
      if(r.avviso) $("divErr").innerHTML = `<div class="err"><span>${esc(r.avviso)}</span></div>`;
      $("divL").value = ""; $("divT").value = ""; divTasMia = false; divTit = "";
      caricaDividendo(true);
    })
    .withFailureHandler(err => {
      divInvio = false; divControlla();
      $("divErr").innerHTML = `<div class="err"><span>${esc(err.message||err)}</span></div>`;
    })
    .registraDividendo(dati);
};

async function divAnnulla(){
  const u = dvd && dvd.ultimo; if(!u) return;
  const si = await chiedi("Annullare il dividendo?",
    u.titolo + " · " + eur(Number(u.netto)) + ". Tolto dalla scheda Dividendi e dal mese, con la sua tassa.", "undo", "Annulla dividendo");
  if(!si) return;
  google.script.run
    .withSuccessHandler(r => {
      if(!r.ok){ toast(r.errore, true); return; }
      toast("Dividendo annullato: " + r.titolo);
      caricaDividendo(true);
    })
    .withFailureHandler(err => toast(String(err.message||err), true))
    .annullaUltimoDividendo();
}

sicuro(() => {
  if(!cfg.url || !cfg.pin) return;
  const s = datiRicordati("div"); if(s && s.d){ dvd = s.d; vecchi.div = true; }
});
