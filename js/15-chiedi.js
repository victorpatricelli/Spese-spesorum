/* ══════════ CHIEDI · l'assistente (Gemini.gs, funzione «agente») ══════════
   Il tasto ✦ in alto apre la chat. Le domande vanno ad Apps Script, che fa
   lavorare Gemini con gli strumenti sul foglio e rimanda:
   · il testo della risposta;
   · le «azioni»: spese o budget proposti (con Conferma), grafici,
     pulsanti per aprire una schermata dell'app.
   Niente viene scritto nel foglio senza il tuo tocco su Conferma. */
const CHIAVE_CHAT = "spese:chat";
let chat = (() => { try { return JSON.parse(localStorage.getItem(CHIAVE_CHAT)) || []; } catch(e){ return []; } })();
let aiAttesa = false, aiGrafici = [];
const AI_ESEMPI = ["Quanto ho speso al bar questo mese?", "Dove sono andati i soldi a novembre?",
  "Confronta i ristoranti di quest'anno con l'anno scorso", "Registra 12 euro di pizza ieri con Revolut",
  "Quanti dividendi ho preso nel 2026 e da chi?", "Quali sono le 5 spese più grandi dell'anno?"];

function salvaChat(){ try{ localStorage.setItem(CHIAVE_CHAT, JSON.stringify(chat.slice(-40))); }catch(e){} }

/* testo della risposta: grassetto, elenchi e a capo, tutto il resto in chiaro */
function testoAi(t){
  const righe = esc(t || "").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split("\n");
  let html = "", lista = false;
  righe.forEach(r => {
    const m = r.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if(m){ if(!lista){ html += "<ul>"; lista = true; } html += "<li>" + m[1] + "</li>"; return; }
    if(lista){ html += "</ul>"; lista = false; }
    html += r.trim() ? "<p>" + r + "</p>" : "";
  });
  return html + (lista ? "</ul>" : "");
}

function azioneHtml(a, i, j){
  const id = i + "-" + j;
  if(a.tipo === "spesa"){
    const stato = a.stato === "fatta" ? `<div class="ai-ok"><span class="ms f">check_circle</span>Registrata</div>`
      : a.stato === "no" ? `<div class="ai-no">Annullata</div>`
      : `<div class="ai-az"><button type="button" class="btn rip" data-ai="no|${id}">Annulla</button>
          <button type="button" class="btn pieno rip" data-ai="spesa|${id}"><span class="ms">check</span>Conferma</button></div>`;
    return `<div class="ai-card"><div class="ai-card-t"><span class="qd sm" style="background:${col(a.categoria)}"><span class="ms f">${ico(a.categoria)}</span></span>
        <div><b>${esc(a.voce)}</b><small>${esc([a.categoria, a.sottocategoria].filter(Boolean).join(" · "))}</small></div>
        <span class="ai-imp">${eur(a.importo)}</span></div>
      <div class="ai-kv"><span><span class="ms">event</span>${a.giorno} ${MESI3[a.mese-1]} ${a.anno}</span>
        <span><span class="ms">account_balance</span>${esc(a.conto || broker)}</span>${a.nota ? `<span><span class="ms">edit_note</span>${esc(a.nota)}</span>` : ""}</div>${stato}</div>`;
  }
  if(a.tipo === "budget"){
    const stato = a.stato === "fatta" ? `<div class="ai-ok"><span class="ms f">check_circle</span>Budget salvato</div>`
      : a.stato === "no" ? `<div class="ai-no">Annullato</div>`
      : `<div class="ai-az"><button type="button" class="btn rip" data-ai="no|${id}">Annulla</button>
          <button type="button" class="btn pieno rip" data-ai="budget|${id}"><span class="ms">check</span>Conferma</button></div>`;
    return `<div class="ai-card"><div class="ai-card-t"><span class="qd sm" style="background:${a.categoria === "TOTALE" ? "var(--ink)" : col(a.categoria)}"><span class="ms f">${a.categoria === "TOTALE" ? "functions" : ico(a.categoria)}</span></span>
        <div><b>Budget ${esc(a.categoria === "TOTALE" ? "del mese" : a.categoria)}</b><small>${a.attuale ? "ora " + eur0(a.attuale) : "nessun budget ora"}</small></div>
        <span class="ai-imp">${eur0(a.valore)}</span></div>${stato}</div>`;
  }
  if(a.tipo === "grafico")
    return `<div class="ai-card ai-graf"><b class="ai-graf-t">${esc(a.titolo)}</b><div class="cbox" style="height:${a.grafico === "torta" ? 220 : 190}px"><canvas data-graf="${id}"></canvas></div></div>`;
  if(a.tipo === "apri"){
    const nomi = { categoria:"Apri " + (a.categoria || "la categoria"), mese:"Apri " + (a.mese ? MESI[a.mese-1].toLowerCase() : "il mese") + (a.anno ? " " + a.anno : ""),
      abbonamenti:"Apri abbonamenti", dividendi:"Apri dividendi", pac:"Apri il PAC", portafoglio:"Vai al portafoglio", anno:"Vai all'anno" };
    return `<button type="button" class="ai-apri rip" data-ai="apri|${id}"><span class="ms">open_in_new</span>${esc(nomi[a.schermata] || "Apri")}</button>`;
  }
  return "";
}

function renderChat(){
  aiGrafici.forEach(c => { try{ c.destroy(); }catch(e){} }); aiGrafici = [];
  const box = $("aiChat");
  if(!chat.length && !aiAttesa){
    box.innerHTML = `<div class="ai-vuota"><span class="ms f">auto_awesome</span><b>Chiedi qualcosa sui tuoi soldi</b>
      <small>Risponde con i numeri del foglio. Può anche preparare spese e budget: li salvi tu con Conferma.</small>
      <div class="ai-esempi">${AI_ESEMPI.map(t => `<button type="button" class="chip rip" data-es="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>`;
    return;
  }
  box.innerHTML = chat.map((m, i) => m.r === "u"
    ? `<div class="ai-msg tu">${esc(m.t).replace(/\n/g, "<br>")}</div>`
    : `<div class="ai-msg lui${m.errore ? " err" : ""}">${m.errore ? `<p>${esc(m.t)}</p>` : testoAi(m.t)}${(m.azioni || []).map((a, j) => azioneHtml(a, i, j)).join("")}</div>`).join("") +
    (aiAttesa ? `<div class="ai-msg lui ai-pensa"><i></i><i></i><i></i><span>${esc(aiAttesa === true ? "Guardo i tuoi dati…" : aiAttesa)}</span></div>` : "");
  // grafici
  if(window.Chart && chartDefaults()){
    box.querySelectorAll("canvas[data-graf]").forEach(cv => {
      const [i, j] = cv.dataset.graf.split("-").map(Number), a = chat[i].azioni[j];
      const torta = a.grafico === "torta", linea = a.grafico === "linea";
      const colori = a.etichette.map((e, k) => SLOT[e] ? col(e) : torta ? DIV_COLORI[k % DIV_COLORI.length] : P.primario);
      aiGrafici.push(new Chart(cv, { type: torta ? "doughnut" : linea ? "line" : "bar",
        data:{ labels:a.etichette, datasets:[{ data:a.valori, backgroundColor: linea ? sfuma(cv.getContext("2d"), null, P.primario) : colori,
          borderColor: linea ? P.primario : torta ? P.carta : undefined, borderWidth: torta ? 2 : linea ? 2.5 : 0,
          borderRadius: torta ? 0 : 6, tension:.3, fill:linea, pointRadius: linea ? 0 : undefined, maxBarThickness:28 }] },
        options:{ maintainAspectRatio:false, cutout: torta ? "58%" : undefined,
          plugins:{ legend:{ display:torta, position:"right", labels:{ boxWidth:10, boxHeight:10, usePointStyle:true, font:{ size:11 } } },
            tooltip:{ ...tip(), callbacks:{ label: c => eur(Number(c.raw) || 0) } } },
          scales: torta ? {} : { x:{ grid:{ display:false }, border:{ display:false }, ticks:{ maxRotation:0, autoSkip:true, font:{ size:10.5 } } },
            y:{ grid:grid(), border:{ display:false }, position:"right", beginAtZero:true, ticks:{ maxTicksLimit:4, callback: v => "€" + v.toLocaleString("it-IT") } } } } }));
    });
  }
  const sc = $("aiSh").querySelector(".tsh-in");
  requestAnimationFrame(() => { sc.scrollTop = sc.scrollHeight; });
}

async function inviaAi(testo){
  testo = String(testo || "").trim();
  if(!testo || aiAttesa) return;
  if(!cfg.url || !cfg.pin){ apriImpostazioni(); return; }
  chat.push({ r:"u", t:testo }); aiAttesa = true; salvaChat(); renderChat();
  $("aiTesto").value = ""; $("aiTesto").style.height = "";
  vibra("tap");
  const lenta = setTimeout(() => { if(aiAttesa){ aiAttesa = "Ci sto lavorando, qualche secondo ancora…"; renderChat(); } }, 9000);
  try{
    const r = await api("agente", [chat.filter(m => !m.errore).slice(-12).map(m => ({ r:m.r, t:m.t }))], null, 120000);
    if(!r || !r.ok) throw new Error(r && r.errore || "Nessuna risposta.");
    chat.push({ r:"m", t:r.testo || (r.azioni && r.azioni.length ? "" : "…"), azioni:r.azioni || [] });
    vibra("ok");
  }catch(e){
    const m = String(e.message || e);
    chat.push({ r:"m", errore:true, t: /sconosciuta/i.test(m) ? "Manca Gemini.gs nel progetto Apps Script (o non hai pubblicato la nuova versione)."
      : /GEMINI_API_KEY/.test(m) ? "Manca la chiave: in Apps Script aggiungi la proprietà GEMINI_API_KEY." : m });
    vibra("errore");
  }finally{
    clearTimeout(lenta); aiAttesa = false; salvaChat(); renderChat();
  }
}

/* azioni sulle proposte */
async function azioneAi(tipo, i, j){
  const m = chat[i], a = m && m.azioni && m.azioni[j]; if(!a) return;
  if(tipo === "no"){ a.stato = "no"; salvaChat(); renderChat(); return; }
  if(tipo === "spesa"){
    const voce = voceDaNome(a.voce);
    const id = Date.now() + "-" + Math.random().toString(36).slice(2,7);
    coda.push({ id:id, stato:"attesa", primary:voce ? voce.primary : a.categoria, secondary:voce ? voce.secondary : a.sottocategoria,
      spesa:{ idem:id, a:a.anno, m:a.mese, d:a.giorno, desc:a.voce, v:a.importo, broker:a.conto || broker, note:a.nota || "" } });
    salvaCoda(); invalida("sum", "year");
    a.stato = "fatta"; salvaChat(); renderChat();
    paint(); drena(); toast("Spesa in invio al foglio");
    return;
  }
  if(tipo === "budget"){
    const b = Object.assign({}, (typeof haLocale === "function" && haLocale() && sch.budget) || (budgetMese && budgetMese.b) || {});
    b[a.categoria] = a.valore;
    const voci = Object.keys(b).map(n => ({ nome:n, valore:Number(b[n]) })).filter(x => x.valore > 0);
    try{
      const r = await api("salvaBudget", [voci]);
      if(!r || !r.ok) throw new Error(r && r.errore || "Errore.");
      if(typeof haLocale === "function" && haLocale()){ sch.budget = r.budget || b; salvaCopia(); }
      ricordaBudget(r.budget || b); invalida("sum");
      a.stato = "fatta"; salvaChat(); renderChat(); toast("Budget salvato");
    }catch(e){ toast(String(e.message || e), true); }
    return;
  }
  if(tipo === "apri"){
    const oggi = new Date(), mm = a.mese || oggi.getMonth()+1, aa = a.anno || oggi.getFullYear();
    const vai = v => { chiudiAi(); setTimeout(() => $("nav").querySelector(`[data-v="${v}"]`).click(), 60); };
    if(a.schermata === "categoria") apriSchedaCategoria(a.categoria, mm, aa);
    else if(a.schermata === "mese") apriSchedaMese(mm, aa);
    else if(a.schermata === "abbonamenti") apriSchedaAbbonamenti();
    else if(a.schermata === "dividendi") apriSchedaDividendi();
    else if(a.schermata === "pac") apriSchedaPac();
    else if(a.schermata === "portafoglio") vai("port");
    else if(a.schermata === "anno") vai("year");
  }
}

/* apertura e chiusura (il tasto Indietro chiude) */
function apriAi(){
  const sh = $("aiSh");
  if(sh.classList.contains("on")) return;
  sh.classList.add("on"); sh.setAttribute("aria-hidden", "false");
  document.body.classList.add("tsh-aperto");
  try{ history.pushState({ ai:true }, ""); }catch(e){}
  renderChat();
  setTimeout(() => { if(!chat.length) $("aiTesto").focus(); }, 350);
}
function chiudiAi(daIndietro){
  const sh = $("aiSh");
  if(!sh.classList.contains("on")) return;
  sh.classList.remove("on"); sh.setAttribute("aria-hidden", "true");
  if(!$("titSh").classList.contains("on") && !$("schSh").classList.contains("on")) document.body.classList.remove("tsh-aperto");
  if(!daIndietro){ try{ if(history.state && history.state.ai) history.back(); }catch(e){} }
}
window.addEventListener("popstate", () => {
  const s = history.state || {};
  if(!s.ai && !s.scheda) chiudiAi(true);
});

$("aiBtn").onclick = () => { vibra("tap"); apriAi(); };
$("aiX").onclick = () => chiudiAi();
$("aiSh").addEventListener("click", e => { if(e.target === $("aiSh")) chiudiAi(); });
$("aiNuova").onclick = async () => {
  if(!chat.length) return;
  if(await chiedi("Nuova conversazione?", "Cancello questa chat dal telefono. Nel foglio non cambia niente.", "edit_square", "Cancella")){
    chat = []; salvaChat(); renderChat();
  }
};
$("aiForm").onsubmit = e => { e.preventDefault(); inviaAi($("aiTesto").value); };
$("aiTesto").addEventListener("keydown", e => {
  if(e.key === "Enter" && !e.shiftKey && window.matchMedia("(hover:hover)").matches){ e.preventDefault(); inviaAi($("aiTesto").value); }
});
$("aiTesto").addEventListener("input", () => {
  const t = $("aiTesto"); t.style.height = ""; t.style.height = Math.min(120, t.scrollHeight) + "px";
});
$("aiChat").addEventListener("click", e => {
  const es = e.target.closest("[data-es]"); if(es){ inviaAi(es.dataset.es); return; }
  const b = e.target.closest("[data-ai]"); if(!b || b.disabled) return;
  const [tipo, rif] = b.dataset.ai.split("|"), [i, j] = rif.split("-").map(Number);
  b.disabled = true; azioneAi(tipo, i, j);
});
