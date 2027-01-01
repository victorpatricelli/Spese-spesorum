/* ══════════ ACQUISTO E RATA DEL PAC ══════════
   Un vassoio di titoli: si trascinano dentro (o si toccano), le quote si
   scelgono a rotella. Due vassoi: «Rata del PAC», già pronto con l'ultima
   rata, e «Acquisto». Un tasto registra tutto, un titolo dopo l'altro: il foglio aggiorna Pz. Carico e Quote in
   PORTAFOGLIO, le quote nei mesi della scheda dell'anno e, se scelto,
   la liquidità del conto. Tutti i calcoli veri li rifà lo script. */
let acq = null, acqInvio = false, acqModo = null;
const acqCar = { pac:[], libero:[] };              // voci: { n, q, p, man (prezzo scritto a mano), tasti }
const acqContoDi = { pac:null, libero:"" };
let acqPacToccato = false, acqFatte = [];
const CHIAVE_BOZZA = "spese:bozzaacq";             // quello che stai preparando: resta anche se il telefono chiude l'app
const acqScritto = {};                             // data, commissioni, cambio: solo se li hai scritti tu
const CHIAVE_PAC = "spese:pac";                    // ultima rata registrata qui: { d, voci:[{n,q}], conto }

/* "1.234,56" → 1234.56 · "131.2" → 131.2 · "" → NaN */
function acqNum(s){
  s = String(s || "").trim().replace(/\s/g, "");
  if(!s) return NaN;
  if(s.indexOf(",") !== -1) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}
const acqFmt = (n, d) => Number(n).toLocaleString("it-IT", {minimumFractionDigits:d, maximumFractionDigits:d});
const acqQ = n => Number(n).toLocaleString("it-IT", {maximumFractionDigits:4});
const acqSym = v => v === "USD" ? "$" : "€";
const acqTitolo = n => acq && acq.titoli.find(t => t.nome === n);

function caricaAcquisto(forza, sottofondo){
  if(acq && !forza){ if(!sottofondo){ acqFirma = ""; renderAcquisto(); } if(!vecchi.buy) return; }
  const p = prendi("buy", "acqStato", [], forza);
  p.then(d => { if(!valida("buy", p)) return; vecchi.buy = false; acq = d; if(vista === "buy") renderAcquisto(); },
    err => {
      if(!valida("buy", p) || vista !== "buy" || acq) return;
      $("acqTit").innerHTML = `<div class="err" style="width:100%;margin:0"><span>${esc(err.message||err)}</span></div>`;
    });
}

const acqVoci = () => acqCar[acqModo] || [];
const acqNome = n => typeof NOME_BREVE === "undefined" ? n : (NOME_BREVE.find(x => x[0].test(n)) || [0, n])[1];
const acqPosiz = n => port && port.posizioni ? port.posizioni.lista.find(p => p.nome === n) : null;
function acqLogo(t){
  const p = acqPosiz(t.nome);
  return avatar({ nome:t.nome, ticker:t.ticker, tipo: p ? p.tipo : /etf|world|europe|emerging|s&p|bond/i.test(t.nome) ? "ETF" : "" }).replace('class="pf-av', 'draggable="false" class="pf-av sm');
}

/* ── la rata già pronta: l'ultima registrata (foglio o questo telefono) ── */
const acqPacSalvato = () => { try{ return JSON.parse(localStorage.getItem(CHIAVE_PAC)) || null; }catch(e){ return null; } };
const acqRate = () => typeof ratePac === "function" && typeof sch !== "undefined" && sch ? ratePac() : [];
function acqDaRata(){
  if(!acq || !acq.oggi || !acq.conti || acqInvio) return;
  const R = acqRate(), u = R[R.length-1], s = acqPacSalvato();
  if(!acqModo) acqModo = !u || u.d.slice(0,7) === acq.oggi.slice(0,7) ? "libero" : "pac";   // rata del mese ancora da fare: si parte da lì
  if(acqContoDi.pac == null || acq.conti.indexOf(acqContoDi.pac) === -1 && acqContoDi.pac)
    acqContoDi.pac = s && acq.conti.indexOf(s.conto) !== -1 ? s.conto : acq.conti.find(c => /fineco/i.test(c)) || "";
  if(!acqPacToccato){
    const P = typeof pacMio === "function" ? pacMio() : null;           // il PAC scritto da te vince sull'ultima rata
    const L = P ? P.voci : s && (!u || s.d >= u.d) ? s.voci : u ? u.righe.map(r => ({ n:r.titolo, q:r.q })) : [];
    const vecchie = acqCar.pac;                    // stesse voci: si tengono (prezzo compreso), le rotelle puntano a quelle
    acqCar.pac = L.filter(x => acqTitolo(x.n)).map(x => {
      const v = vecchie.find(y => y.n === x.n); if(!v) return { n:x.n, q:x.q };
      if(v.q !== x.q){ v.q = x.q; acqFirma = ""; }
      return v;
    });
  }
  if(vista === "buy" && (typeof modoOp === "undefined" || modoOp === "compra")) acqVassoio();
}

function renderAcquisto(){
  $("acqTit").innerHTML = acq.titoli.map(t =>
    `<button type="button" class="chip acq-ch" data-n="${esc(t.nome)}">${acqLogo(t)}${esc(acqNome(t.nome))}</button>`).join("")
    || `<div class="vuoto" style="width:100%">Nessun titolo in PORTAFOGLIO.</div>`;
  ["pac","libero"].forEach(k => acqCar[k] = acqCar[k].filter(x => acqTitolo(x.n)));
  if(!$("acqD").value) $("acqD").value = acq.oggi;
  if(!$("acqFx").value && acq.cambio) $("acqFx").value = acqFmt(acq.cambio, 4);

  const u = acq.ultimo;
  $("acqUlt").innerHTML = u ? `<div class="lista"><div class="riga">
      <div class="qd" style="background:var(--sheet-2);color:var(--ink-2)"><span class="ms">shopping_bag</span></div>
      <div class="tx"><div class="t1">${esc(u.titolo)} · ${acqQ(Number(u.quote))} q</div>
        <div class="t2">${esc(/^\d{4}-\d{2}-\d{2}$/.test(String(u.data)) ? dataLunga(u.data) : u.data)} · ${acqFmt(Number(u.prezzo), 2)} ${acqSym(u.valuta)}${u.eur ? " · " + eur(Number(u.eur)) : ""}</div></div>
      <button class="tondo rip" id="acqUndo" aria-label="Annulla l'ultimo acquisto"><span class="ms">undo</span></button>
    </div></div>` : `<div class="vuoto">Nessun acquisto registrato dall'app.</div>`;
  if($("acqUndo")) $("acqUndo").onclick = acqAnnulla;
  acqDaRata();
  if(!acqModo){ acqModo = "libero"; }
  acqVassoio();
}

/* ── prezzo proposto: quello di oggi dal foglio, messo una volta sola ──
   Poi non si muove più: cambia solo se lo scrivi tu. Se svuoti il campo torna
   quello di oggi. (Finché c'è solo la copia salvata si aspetta quello fresco.) */
function acqPrezzi(){
  if(!acq) return;
  const oggi = acqGiorno();
  ["pac","libero"].forEach(k => acqCar[k].forEach(x => {
    if(x.man || x.dubbio || (x.p && x.fisso && (x.fisso === oggi || k === "libero" || acqPacToccato))) return;
    const campi = [...document.querySelectorAll("#acqVas [data-p]")].filter(i => i.dataset.p === x.n);
    if(campi.indexOf(document.activeElement) !== -1) return;          // ci stai scrivendo
    const p = acqPosiz(x.n), v = p && prezzoOggi(p); if(!v) return;
    x.p = acqFmt(v.v, v.v < 10 ? 3 : 2).replace(/\./g, "");
    x.fisso = vecchi.port ? null : oggi;
    if(k === acqModo) campi.forEach(i => { i.value = x.p; });
  }));
  acqAnteprima();
}

/* ── bozza: quello che hai scelto, salvato sul telefono fino a fine giornata ── */
function acqGiorno(){ const n = new Date(); return n.getFullYear() + "-" + (n.getMonth()+1) + "-" + n.getDate(); }
function acqSalvaBozza(){
  try{
    if(!acqPacToccato && !acqCar.libero.length){ localStorage.removeItem(CHIAVE_BOZZA); return; }
    localStorage.setItem(CHIAVE_BOZZA, JSON.stringify({ g:acqGiorno(), modo:acqModo, pac: acqPacToccato ? acqCar.pac : null,
      libero:acqCar.libero, conto:acqContoDi, scritto:acqScritto, fatte:acqFatte }));
  }catch(e){}
}
function acqRiprendiBozza(){
  let b = null; try{ b = JSON.parse(localStorage.getItem(CHIAVE_BOZZA)); }catch(e){}
  if(!b || b.g !== acqGiorno()) return;
  if(b.pac){ acqCar.pac = b.pac; acqPacToccato = true; }
  acqCar.libero = b.libero || []; acqFatte = b.fatte || [];
  Object.assign(acqContoDi, b.conto || {}); acqModo = b.modo || null;
  Object.assign(acqScritto, b.scritto || {});
  Object.keys(acqScritto).forEach(id => { if($(id)) $(id).value = acqScritto[id]; });
}

/* ── vassoio ── */
let acqFirma = "";
const ACQ_ALT = 40;
function acqVassoio(forza){
  const V = acqVoci(), box = $("acqVas");
  [...$("acqModo").children].forEach(b => { const on = b.dataset.k === acqModo; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  $("acqTit").querySelectorAll("[data-n]").forEach(b => { const on = V.some(x => x.n === b.dataset.n); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("acqConti").innerHTML = [""].concat(acq.conti).map(c =>
    `<button class="chip rip${c === (acqContoDi[acqModo] || "") ? " on" : ""}" data-c="${esc(c)}">${c ? esc(c) : "Non scalare"}</button>`).join("");
  // non si ridisegna mentre stai girando una rotella, solo se cambia cosa c'è dentro
  const firma = acqModo + JSON.stringify(V.map(x => [x.n, !!x.tasti, box.clientWidth > 0]));
  if(!forza && firma === acqFirma && box.isConnected && box.children.length){ acqPrezzi(); return; }
  acqFirma = firma;
  box.className = "acq-vas n" + Math.min(3, V.length);
  box.innerHTML = V.length ? V.map(x => { const t = acqTitolo(x.n); return `<div class="acq-col" data-col="${esc(x.n)}">
      <button type="button" class="acq-via" data-via="${esc(x.n)}" aria-label="Togli ${esc(x.n)}"><span class="ms">close</span></button>
      ${acqLogo(t)}<b class="acq-n" title="${esc(x.n)}">${esc(acqNome(x.n))}</b>
      ${x.tasti ? `<div class="acq-man"><input type="text" inputmode="decimal" data-q="${esc(x.n)}" value="${x.q ? String(x.q).replace(".", ",") : ""}" placeholder="0" aria-label="Quote di ${esc(x.n)}" autocomplete="off"></div>`
        : `<div class="acq-rw"><i></i><div class="acq-ruota" data-r="${esc(x.n)}" tabindex="0" role="spinbutton" aria-label="Quote di ${esc(x.n)}"></div></div>`}
      <button type="button" class="acq-tasti" data-tasti="${esc(x.n)}">quote<span class="ms">${x.tasti ? "unfold_more" : "keyboard"}</span></button>
      <label class="acq-pr"><span>${acqSym(t.valuta)}</span><input type="text" inputmode="decimal" data-p="${esc(x.n)}" value="${esc(x.p || "")}" placeholder="prezzo" aria-label="Prezzo di ${esc(x.n)}" autocomplete="off"></label>
      <small class="acq-sub" data-s="${esc(x.n)}"></small></div>`; }).join("")
    : `<div class="acq-qui"><span class="ms">place_item</span>Trascina qui un titolo, o toccalo</div>`;
  V.forEach(x => { if(!x.tasti) acqRuota([...box.querySelectorAll("[data-r]")].find(e => e.dataset.r === x.n), x); });
  acqPrezzi();
}

/* rotella delle quote: da 0 in su, si aggiorna mentre gira */
function acqRuota(el, x){
  if(!el) return;
  const q0 = Math.max(0, Math.round(x.q || 0)), N = Math.max(60, q0 * 2 + 20);
  let h = ""; for(let i = 0; i <= N; i++) h += `<div class="acq-o">${i}</div>`;
  el.innerHTML = h;
  let sel = -1, pronto = false;
  const segna = i => { if(i === sel) return false; if(el.children[sel]) el.children[sel].classList.remove("sel"); el.children[i].classList.add("sel"); sel = i;
    el.setAttribute("aria-valuenow", i); return true; };
  el.setAttribute("aria-valuemin", 0); el.setAttribute("aria-valuemax", N);
  const posa = () => { el.scrollTop = q0 * ACQ_ALT; };
  segna(q0); posa();
  requestAnimationFrame(() => { posa(); setTimeout(() => { pronto = true; }, 100); });
  el.onscroll = () => {
    if(!pronto || !el.clientHeight || acqInvio) return;
    if(segna(Math.max(0, Math.min(N, Math.round(el.scrollTop / ACQ_ALT))))){ x.q = sel; acqTocca(); vibra("rotella"); acqAnteprima(); }
  };
  const vai = i => el.scrollTo({ top:Math.max(0, Math.min(N, i)) * ACQ_ALT, behavior:"smooth" });
  el.onclick = e => { const o = e.target.closest(".acq-o"); if(o) vai([...el.children].indexOf(o)); };
  el.onkeydown = e => { const d = { ArrowUp:-1, ArrowDown:1, PageUp:-10, PageDown:10 }[e.key]; if(d){ e.preventDefault(); vai(sel + d); } };
}
const acqTocca = () => { if(acqModo === "pac") acqPacToccato = true; acqSalvaBozza(); };
function acqMetti(n, modo){
  if(acqInvio || !acqTitolo(n)) return;
  if(modo) acqModo = modo;
  if(!acqVoci().some(x => x.n === n)){ acqVoci().push({ n:n, q:1 }); acqTocca(); vibra("ok"); }
  acqVassoio();
}
function acqTogli(n){ if(acqInvio) return; acqCar[acqModo] = acqVoci().filter(x => x.n !== n); acqTocca(); vibra("tap"); acqVassoio(); }

/* ── conti dell'anteprima ── */
function acqConti(){
  const L = acqVoci().filter(x => x.q > 0), fx = acqNum($("acqFx").value);
  const righe = L.map(x => { const t = acqTitolo(x.n), usd = t.valuta === "USD", p = acqNum(x.p);
    return { x:x, t:t, usd:usd, p:p, eur: usd ? p * x.q / fx : p * x.q }; });
  const netto = righe.reduce((s, r) => s + r.eur, 0), c = $("acqC").value.trim() ? acqNum($("acqC").value) : 0;
  // le commissioni si dividono in proporzione, al centesimo: l'ultimo prende il resto
  let resto = Math.round(c * 100);
  righe.forEach((r, i) => { const k = i === righe.length - 1 ? resto : Math.round(c * 100 * r.eur / netto); r.c = k / 100; resto -= k; });
  const err = !acqVoci().length ? "Metti un titolo nel vassoio." : !L.length ? "Scegli quante quote." :
    righe.some(r => !(r.p > 0)) ? "Manca il prezzo di " + acqNome(righe.find(r => !(r.p > 0)).t.nome) + "." :
    !(c >= 0) ? "Commissioni non valide." : righe.some(r => r.usd) && !(fx > 0) ? "Inserisci il cambio EUR/USD." : !$("acqD").value ? "Scegli la data." : "";
  return { righe:righe, fx:fx, c:c, tot:netto + c, err:err };
}
/* dividendi netti che si aggiungono, al mese */
function acqDividendi(R){
  if(typeof divMese !== "function") return "";
  const V = R.map(r => divMese(r.t.nome, r.t.ticker, r.x.q)), v = V.reduce((t, x) => t + (x || 0), 0);
  return v >= .005 ? `<div class="acq-div">${divChip(v)}<small>di dividendi netti, in media</small></div>`
    : V.some(x => x == null) ? "" : `<div class="acq-div"><small>Nessun dividendo in più: ${R.length === 1 ? "questo titolo li reinveste o non li paga" : "questi titoli li reinvestono o non li pagano"}</small></div>`;
}
function acqRataDelMese(){
  const m = $("acqD").value.slice(0,7);
  return acqModo === "pac" && m ? acqRate().find(r => r.d.slice(0,7) === m) : null;
}
function acqAnteprima(){
  if(!acq || acqInvio) return;
  const S = acqConti(), pac = acqModo === "pac", conto = acqContoDi[acqModo] || "";
  $("acqFxBox").style.display = acqVoci().some(x => acqTitolo(x.n).valuta === "USD") ? "" : "none";
  $("acqContoHint").textContent = conto ? "nel mese dell'acquisto" : "facoltativo";
  $("acqClab").textContent = S.righe.length > 1 ? "Commissioni totali €" : "Commissioni €";
  document.querySelectorAll("#acqVas [data-s]").forEach(e => { const r = S.righe.find(k => k.x.n === e.dataset.s);
    e.textContent = r && r.eur > 0 && isFinite(r.eur) ? eur0(r.eur) : r ? "" : "saltato"; });
  const gia = acqRataDelMese();
  $("acqGia").innerHTML = gia ? `<div class="avv"><span class="ms">event_available</span><span>La rata di ${MESI[+gia.d.slice(5,7)-1].toLowerCase()} c'è già: ${eur0(gia.tot)} il ${dataCorta(gia.d)}.</span></div>` : ``;
  $("acqGo").disabled = !!S.err;
  $("acqGoTxt").textContent = pac ? "Registra la rata" : S.righe.length > 1 ? "Registra " + S.righe.length + " acquisti" : "Registra acquisto";
  $("acqPrev").className = S.err ? "carta acq-prev" : "inch acq-prev";
  if(S.err){ $("acqPrev").innerHTML = `<div class="acq-vuota"><span class="ms">info</span>${esc(S.err)}</div>`; return; }
  const fr = `<span class="ms">arrow_forward</span>`;
  $("acqPrev").innerHTML = `<div class="inch-sopra"><span>Spendi${S.c ? ", commissioni incluse" : ""}</span><span>${conto ? "da " + esc(conto) : ""}</span></div>
    <div class="inch-big" style="font-size:38px;line-height:44px;margin:4px 0 8px">${eur(S.tot)}</div>${acqDividendi(S.righe)}` +
    S.righe.map(r => { const q = r.t.quote + r.x.q, pz = ((r.t.pz || 0) * r.t.quote + r.p * r.x.q + r.c * (r.usd ? S.fx : 1)) / q;
      return `<div class="acq-row"><span>${esc(acqNome(r.t.nome))}</span><b>${acqQ(r.t.quote)}${fr}${acqQ(q)} quote<small>carico ${acqFmt(r.t.pz || 0, 2)}${fr}${acqFmt(pz, 2)} ${acqSym(r.t.valuta)}</small></b></div>`; }).join("");
}

/* ── tocchi, campi, trascinamento ── */
$("acqModo").onclick = e => { const b = e.target.closest("[data-k]"); if(!b || acqInvio || !acq || b.dataset.k === acqModo) return; vibra("tap"); acqModo = b.dataset.k; $("acqErr").innerHTML = ""; acqVassoio(); acqSalvaBozza(); };
$("acqVas").onclick = e => {
  const v = e.target.closest("[data-via]"); if(v){ acqTogli(v.dataset.via); return; }
  const k = e.target.closest("[data-tasti]"); if(!k || acqInvio) return;
  const x = acqVoci().find(y => y.n === k.dataset.tasti); x.tasti = !x.tasti; if(!x.tasti) x.q = Math.round(x.q || 0);
  acqVassoio();
  if(x.tasti){ const i = [...$("acqVas").querySelectorAll("[data-q]")].find(y => y.dataset.q === x.n); i.focus(); i.select(); }
};
$("acqVas").addEventListener("input", e => {
  const d = e.target.dataset, x = acqVoci().find(y => y.n === (d.q || d.p)); if(!x) return;
  if(d.q){ const q = acqNum(e.target.value); x.q = q > 0 ? q : 0; acqTocca(); }
  else { x.p = e.target.value; x.man = !!x.p.trim(); if(!x.man) x.fisso = null; acqTocca(); }
  acqAnteprima();
});
$("acqVas").addEventListener("focusout", e => { if(e.target.dataset.p) setTimeout(() => { acqPrezzi(); acqSalvaBozza(); }, 0); });
$("acqConti").onclick = e => {
  const b = e.target.closest("[data-c]"); if(!b || acqInvio) return;
  acqContoDi[acqModo] = b.dataset.c; acqTocca();
  [...$("acqConti").children].forEach(x => x.classList.toggle("on", x === b));
  acqAnteprima();
};
["acqC","acqFx","acqD"].forEach(id => $(id).addEventListener("input", () => { acqScritto[id] = $(id).value; acqTocca(); acqAnteprima(); }));

/* Trascinare: di lato l'elenco scorre, verso il basso il titolo si stacca e segue
   il dito fino al vassoio (o su «Rata del PAC» / «Acquisto»). Un tocco fa lo stesso. */
(() => {
  let g = null, fatto = 0;
  const sopra = (el, x, y, m) => { const r = el.getBoundingClientRect(); return x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m; };
  const fine = (e, lascia) => {
    if(!g) return; const k = g; g = null;
    if(!k.ombra) return;
    fatto = Date.now(); k.ombra.remove(); k.b.classList.remove("presa"); $("acqVas").classList.remove("qui");
    [...$("acqModo").children].forEach(b => b.classList.remove("qui"));
    if(!lascia) return;
    const t = [...$("acqModo").children].find(b => sopra(b, e.clientX, e.clientY, 0));
    if(t) acqMetti(k.b.dataset.n, t.dataset.k); else if(sopra($("acqVas"), e.clientX, e.clientY, 20)) acqMetti(k.b.dataset.n);
  };
  $("acqTit").addEventListener("pointerdown", e => {
    const b = e.target.closest("[data-n]"); if(!b || acqInvio || e.button || g) return;
    g = { b:b, x:e.clientX, y:e.clientY, id:e.pointerId };
  });
  window.addEventListener("pointermove", e => {
    if(!g || e.pointerId !== g.id) return;
    if(!g.ombra){
      const dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
      if(Math.max(dx, dy) < 7) return;
      if(e.pointerType !== "mouse" && dx > dy) { g = null; return; }     // sta scorrendo l'elenco
      g.ombra = g.b.cloneNode(true); g.ombra.className = "chip acq-ch acq-ombra"; document.body.appendChild(g.ombra);
      g.b.classList.add("presa"); vibra("tap");
    }
    g.ombra.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-70%) scale(1.06)`;
    const tab = [...$("acqModo").children].find(b => sopra(b, e.clientX, e.clientY, 0));
    [...$("acqModo").children].forEach(b => b.classList.toggle("qui", b === tab));
    $("acqVas").classList.toggle("qui", !tab && sopra($("acqVas"), e.clientX, e.clientY, 20));
  });
  window.addEventListener("pointerup", e => { if(g && e.pointerId === g.id) fine(e, true); });
  window.addEventListener("pointercancel", e => { if(g && e.pointerId === g.id) fine(e, false); });
  $("acqTit").addEventListener("dragstart", e => e.preventDefault());
  $("acqTit").onclick = e => {
    const b = e.target.closest("[data-n]"); if(!b || Date.now() - fatto < 350) return;
    if(acqVoci().some(x => x.n === b.dataset.n)) acqTogli(b.dataset.n); else acqMetti(b.dataset.n);
  };
})();

/* ── registra: un titolo dopo l'altro ──
   Se la rete cade a metà non si sa se il foglio ha scritto: prima di riprovare
   si rileggono le quote, così lo stesso acquisto non entra due volte. */
$("acqGo").onclick = async () => {
  if(acqInvio || $("acqGo").disabled) return;
  const S = acqConti(); if(S.err) return;
  const modo = acqModo, conto = acqContoDi[modo] || "", data = $("acqD").value, gia = acqRataDelMese();
  if(gia && !acqFatte.some(x => x.m === modo) && !await chiedi("Un'altra rata?", "La rata di " + MESI[+gia.d.slice(5,7)-1].toLowerCase() + " è già registrata (" + dataCorta(gia.d) + "). Ne aggiungo una seconda?", "event_repeat", "Registra lo stesso")) return;
  if(acqInvio) return;
  acqInvio = true; $("acqGo").disabled = true; $("buyBox").classList.add("acq-lav"); $("acqErr").innerHTML = "";
  const uguale = (a, b) => Math.abs(a - b) < 1e-6;
  let errore = "", scritti = 0;
  try{
    $("acqGoTxt").textContent = "Controllo le quote…";
    let ora = await api("acqStato", [], null, 45000);
    const quoteOra = n => { const t = ora.titoli.find(y => y.nome === n); return t ? Number(t.quote) : 0; };
    for(let i = 0; i < S.righe.length; i++){
      const r = S.righe[i], x = r.x;
      const segna = () => { acqFatte.push({ n:x.n, q:x.q, m:modo }); acqCar[modo] = acqCar[modo].filter(y => y !== x); scritti++; if(modo === "pac"){ acqPacToccato = true; if(typeof segnaPac === "function") segnaPac(data, x.n); } acqSalvaBozza(); };
      if(x.dubbio && uguale(quoteOra(x.n), x.dubbio.prima + x.dubbio.q)){ x.q = x.dubbio.q; segna(); continue; }   // l'altra volta era passato
      const prima = quoteOra(x.n);
      $("acqGoTxt").textContent = S.righe.length > 1 ? "Scrivo " + (i + 1) + " di " + S.righe.length + "…" : "Scrivo nel foglio…";
      let e;
      try{
        x.dubbio = { prima:prima, q:x.q }; if(modo === "pac") acqPacToccato = true; acqSalvaBozza();
        e = await api("registraAcquisto", [{ titolo:x.n, data:data, quote:x.q, prezzo:r.p, commissioni:r.c, cambio:r.usd ? S.fx : null, conto:conto,
          idem: Date.now() + "-" + Math.random().toString(36).slice(2) }], null, 45000);
      }catch(err){
        await new Promise(ok => setTimeout(ok, 2500));
        ora = await api("acqStato", [], null, 45000).catch(() => { throw new Error(acqNome(x.n) + ": non so se il foglio l'ha scritto. Quando torna la rete tocca di nuovo «Registra»: controllo prima di riscrivere."); });
        if(uguale(quoteOra(x.n), prima + x.q)){ segna(); continue; }
        throw new Error(acqNome(x.n) + " non registrato: " + (err.message || err));
      }
      if(!e || !e.ok){ delete x.dubbio; acqSalvaBozza(); throw new Error(acqNome(x.n) + " non registrato: " + (e && e.errore || "errore sconosciuto")); }
      segna();
    }
  }catch(err){ errore = String(err.message || err); }
  acqInvio = false; $("buyBox").classList.remove("acq-lav");
  const fatte = acqFatte.filter(x => x.m === modo);
  if(errore && scritti && modo === "pac") acqPacToccato = true;      // restano solo quelli da scrivere
  if(scritti){
    invalida("port");
    if(errore){                                  // restano solo le commissioni dei titoli ancora da scrivere
      const k = S.righe.filter(r => acqCar[modo].indexOf(r.x) !== -1).reduce((t, r) => t + r.c, 0);
      $("acqC").value = k > 0 ? acqFmt(k, 2) : "";
    }
    caricaPortafoglio(false, true);
    if(typeof caricaSchede === "function") caricaSchede(true).catch(() => {});
    if(typeof ven !== "undefined"){ invalida("sell"); ven = null; }
  }
  if(errore) $("acqErr").innerHTML = `<div class="err"><span>${esc((fatte.length ? fatte.map(x => acqNome(x.n)).join(", ") + " già nel foglio. " : "") + errore)}</span></div>`;
  else {
    vibra("ok");
    const dv = typeof divMese === "function" ? fatte.reduce((t, x) => t + (divMese(x.n, (acqTitolo(x.n) || {}).ticker, x.q) || 0), 0) : 0;
    toast((modo === "pac" ? "Rata registrata: +" + acqQ(fatte.reduce((t, x) => t + x.q, 0)) + " quote" + (fatte.length === S.righe.length ? " · " + eur(S.tot) : "") : fatte.map(x => "+" + acqQ(x.q) + " " + acqNome(x.n)).join(", ") + (fatte.length === 1 && S.righe.length === 1 ? " · ora ne hai " + acqQ(S.righe[0].t.quote + fatte[0].q) : "") + " · " + eur(S.tot)) + (dv >= .005 ? " · " + divTxt(dv) + " di dividendi" : ""));
    if(modo === "pac"){
      try{ localStorage.setItem(CHIAVE_PAC, JSON.stringify({ d:data, voci:fatte.map(x => ({ n:x.n, q:x.q })), conto:conto })); }catch(e){}
      acqPacToccato = false;
    }
    acqCar[modo] = []; acqFatte = acqFatte.filter(x => x.m !== modo); $("acqC").value = "";
    ["acqC","acqFx","acqD"].forEach(id => delete acqScritto[id]); acqSalvaBozza();
  }
  acqVassoio(true);
  if(scritti) caricaAcquisto(true);
};

/* dalla scheda del PAC: «Registra la rata» */
function vaiAllaRata(){
  acqModo = "pac"; impostaModo("compra");
  $("nav").querySelector('[data-v="buy"]').click(); requestAnimationFrame(muoviIndicatore);
}

async function acqAnnulla(){
  const u = acq && acq.ultimo; if(!u) return;
  const si = await chiedi("Annullare l'acquisto?",
    u.titolo + " · " + acqQ(Number(u.quote)) + " quote del " + u.data +
    ". PORTAFOGLIO, mesi e liquidità tornano com'erano.", "undo", "Annulla acquisto");
  if(!si) return;
  google.script.run
    .withSuccessHandler(r => {
      if(!r.ok){ toast(r.errore, true); return; }
      toast("Acquisto annullato: " + r.titolo);
      invalida("port");
      caricaAcquisto(true); caricaPortafoglio(false, true);
    })
    .withFailureHandler(err => toast(String(err.message||err), true))
    .annullaUltimoAcquisto();
}

/* ══════════ budget ══════════ */
function renderBudgetFields(){
  if(!riep) return;
  const b = riep.budget || {};
  const nomi = ["TOTALE"].concat(Object.keys(b).filter(k=>k!=="TOTALE"));
  riep.categorie.forEach(c => { if(nomi.indexOf(c.nome)===-1) nomi.push(c.nome); });
  $("bfields").innerHTML = nomi.map(n =>
    `<div class="bedit"><label>${n==="TOTALE"?`<span class="qd sm" style="background:var(--ink);color:var(--paper)"><span class="ms">functions</span></span><b>Totale mese</b>`
      : `<span class="qd sm" style="background:${col(n)}"><span class="ms f">${ico(n)}</span></span>${esc(n)}`}</label>
      <input type="text" inputmode="numeric" data-b="${esc(n)}" value="${b[n]||""}" placeholder="—"></div>`).join("");
}
$("bopen").onclick = () => {
  const p = $("bpanel");
  p.hidden = !p.hidden;
  if(!p.hidden) renderBudgetFields();
};
$("bclose").onclick = () => { $("bpanel").hidden = true; };
$("bsave").onclick = () => {
  const v = [...$("bfields").querySelectorAll("input")].map(i=>({
    nome:i.dataset.b, valore:parseFloat(String(i.value).replace(",","."))
  })).filter(x=>x.valore>0);
  if(!v.length){ toast("Nessun valore valido", true); return; }
  $("bsave").disabled = true;
  google.script.run
    .withSuccessHandler(res => {
      $("bsave").disabled = false;
      if(!res.ok){ toast(res.errore, true); return; }
      if(typeof haLocale === "function" && haLocale()){ sch.budget = {}; v.forEach(x => sch.budget[x.nome] = x.valore); salvaCopia(); }
      $("bpanel").hidden = true; invalida("sum"); caricaRiepilogo(); toast("Budget salvato");
    })
    .withFailureHandler(err => { $("bsave").disabled=false; toast(String(err.message||err), true); })
    .salvaBudget(v);
};

let tt;
function toast(msg, bad){
  const t = $("toast");
  $("toasttxt").textContent = msg;
  t.querySelector(".ms").textContent = bad ? "error" : "check_circle";
  t.classList.toggle("bad", !!bad); t.classList.add("on");
  clearTimeout(tt); tt = setTimeout(()=>t.classList.remove("on"), msg.length > 60 ? 4000 : 2600);
}

/* cambio tema chiaro/scuro: rilegge i colori e ridisegna la vista aperta */
function ridisegna(){
  leggiPalette(); paint();
  prep.length = 0;                       // anche le pagine accanto del Portafoglio vanno rifatte coi colori nuovi
  if(vista==="sum" && riep) renderRiepilogo();
  if(vista==="year" && stat) renderAnni();
  if(vista==="port" && pagPort===PG_PORT && port) renderPortafoglio();
  if(vista==="port" && pagPort===PG_SETT && setDati) renderSettimana(false);
  if(vista==="port" && pagPort===PG_WEALTH && port) sicuro(disegnaWealth);
  if(vista==="buy" && acq) renderAcquisto();
  if(typeof titAperto !== "undefined" && titAperto && tit && tit.titoli){ const t = tit.titoli.find(x => x.nome === titAperto); if(t) renderTitolo(t); }
}
if(window.matchMedia){
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  // con un tema scelto a mano, il cambio del telefono non conta
  const aggiorna = () => { if(pref.tema === "system"){ applicaTema("system"); ridisegna(); } };
  if(mq.addEventListener) mq.addEventListener("change", aggiorna); else if(mq.addListener) mq.addListener(aggiorna);
}

document.addEventListener("visibilitychange", () => {
  if(document.visibilityState!=="visible") return;
  // il portafoglio cambia ogni giorno: al rientro nell'app lo rilegge
  // in sottofondo anche se sei su un'altra scheda: i dati vecchi restano finché arrivano i nuovi
  caricaPortafoglio(true, vista!=="port");
  caricaAcquisto(true, vista!=="buy");
  caricaWallet();   // i pagamenti arrivati mentre l'app era chiusa
  caricaRicorrenti();
  if(vista==="port" && pagPort===PG_SETT && !setDati) caricaSettimana();
  const n = new Date();
  if(parseInt($("mm").value,10) !== n.getMonth()+1){
    $("mm").value = n.getMonth()+1; $("dd").value = n.getDate(); $("yy").value = n.getFullYear();
    ruotaMesi(); ruotaGiorni();
    invalida("sum", "year"); refresh();
  }
  drena();
});

const now = new Date();
$("dd").value = now.getDate();
$("mm").value = now.getMonth()+1;
$("yy").value = now.getFullYear();
caricaCoda();
// voci e conti dell'ultima volta, così l'app è usabile subito (anche offline)
try{
  const st = JSON.parse(localStorage.getItem(CHIAVE_STATO) || "null");
  if(st){
    voci = st.voci || []; if(st.conti && st.conti.length){ conti = st.conti; renderConti(); }
    // totali e ultime spese salvati, se sono dello stesso mese: si vedono subito e
    // vengono sostituiti appena risponde il foglio. Finché non arriva la risposta
    // fresca l'annullamento resta spento (il numero di riga potrebbe essere cambiato).
    if(st.totali && st.m === now.getMonth()+1 && st.a === now.getFullYear()){
      totali = st.totali; totaliChiave = st.m + "-" + st.a;
      ultime = (st.ultime || []).map(e => Object.assign({}, e, {annullabile:false}));
    }
  }
}catch(e){}
sicuro(ruotaMesi);
sicuro(ruotaGiorni);
sicuro(paint);
// Mese, Anno, Portafoglio e Acquisto dell'ultima volta: a schermo subito, poi arrivano quelli freschi
sicuro(() => {
  if(!cfg.url || !cfg.pin) return;
  const s = datiRicordati("sum");  if(s && s.d && s.mese === chiaveMese()){ riep = s.d; riepChiave = s.mese; vecchi.sum = true; }
  const y = datiRicordati("year"); if(y && y.d && y.d.anni && y.d.anni.length){ stat = y.d; vecchi.year = true; }
  const f = datiRicordati("port"); if(f && f.d){ port = f.d; vecchi.port = true; }
  const b = datiRicordati("buy");  if(b && b.d){ acq = b.d; vecchi.buy = true; }
  acqRiprendiBozza();
});
if(cfg.url && cfg.pin){ sicuro(refresh); sicuro(drena); precaricaTutto(); sicuro(salvaCfgSw); sicuro(attivaControlloInSottofondo); }
else apriImpostazioni();

/* Scorciatoie sull'icona (tenendola premuta): aprono direttamente una scheda. */
(function(){
  let v = null;
  try{ v = new URLSearchParams(location.search).get("v"); }catch(e){}
  const btn = v && v !== "add" ? $("nav").querySelector(`[data-v="${v}"]`) : null;
  if(btn && cfg.url && cfg.pin) btn.click();
  requestAnimationFrame(muoviIndicatore);
  document.body.classList.toggle("con-cta", vista === "add");
  $("ctaBar").hidden = vista !== "add";
  sicuro(aggiornaTesta);
})();

// rete tornata: invia la coda; e un tentativo ogni 30 secondi se resta qualcosa
window.addEventListener("online", () => { refresh(); drena(); });
setInterval(() => { if(coda.some(c => c.stato==="attesa")) drena(); }, 30000);
