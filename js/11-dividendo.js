/* ══════════ DIVIDENDO ══════════
   Terza voce dell'interruttore Compra / Vendi / Dividendo.
   Un dividendo netto va (con Vendite.gs) nella scheda «Dividendi» e nella
   riga «Dividends EUR» della scheda dell'anno. L'ultimo si può annullare. */
let dvd = null, divTit = "", divInvio = false;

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

function divControlla(){
  const n = acqNum($("divN").value);
  $("divGo").disabled = divInvio || !divTit || !(n > 0) || !$("divD").value;
  $("divGoTxt").textContent = divInvio ? "Scrivo nel foglio…" :
    divTit && n > 0 ? "Registra " + eur(n) + " · " + divTit : "Registra dividendo";
}

$("divTit").onclick = e => {
  const b = e.target.closest("[data-n]"); if(!b) return;
  divTit = divTit === b.dataset.n ? "" : b.dataset.n;
  [...$("divTit").children].forEach(x => x.classList.toggle("on", x.dataset.n === divTit));
  divControlla();
};
["divN","divD"].forEach(id => $(id).addEventListener("input", divControlla));

$("divGo").onclick = () => {
  if(divInvio || $("divGo").disabled) return;
  const dati = { titolo: divTit, data: $("divD").value, netto: acqNum($("divN").value),
                 idem: Date.now() + "-" + Math.random().toString(36).slice(2) };
  divInvio = true; divControlla(); $("divErr").innerHTML = "";
  google.script.run
    .withSuccessHandler(r => {
      divInvio = false;
      if(!r.ok){ $("divErr").innerHTML = `<div class="err"><span>${esc(r.errore)}</span></div>`; divControlla(); return; }
      vibra("ok");
      toast("Dividendo " + r.titolo + ": " + eur(Number(r.netto)));
      if(r.avviso) $("divErr").innerHTML = `<div class="err"><span>${esc(r.avviso)}</span></div>`;
      $("divN").value = ""; divTit = "";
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
    u.titolo + " · " + eur(Number(u.netto)) + ". Tolto dalla scheda Dividendi e dal mese.", "undo", "Annulla dividendo");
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
