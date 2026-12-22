/* ══════════ MAPPE A RIQUADRI ══════════
   Un solo disegno per tutta l'app: posizioni, composizione, aree del mondo,
   categorie del mese e dell'anno. Area = quanto pesa, colore = cosa dice.
   Le tessere restano le stesse quando cambi misura o filtro: si spostano e
   cambiano colore invece di sparire e ricomparire. Qui anche il calendario
   colorato delle spese giorno per giorno. */

/* asse degli importi uguale in tutti i grafici: 0 · 500 · 1,5k · 40k · 2M */
const asseEur = v => { const a = Math.abs(v), f = (n, u) => (v < 0 ? "−" : "") + n.toLocaleString("it-IT", { maximumFractionDigits:1 }) + u;
  return a >= 1e6 ? f(a / 1e6, "M") : a >= 1000 ? f(a / 1000, "k") : f(a, ""); };

/* treemap «squarified»: voci già ordinate, a = area */
function riquadri(voci, W, H){
  const tot = voci.reduce((s, x) => s + x.a, 0), out = [];
  let r = voci.map(x => ({ x:x, a:x.a / tot * W * H })), X = 0, Y = 0, w = W, h = H;
  const peggio = (fila, lato) => { const s = fila.reduce((t, i) => t + i.a, 0); return Math.max(...fila.map(i => Math.max(lato*lato*i.a/(s*s), s*s/(lato*lato*i.a)))); };
  while(r.length){
    const lato = Math.min(w, h); let fila = [r[0]], i = 1;
    while(i < r.length && peggio(fila.concat(r[i]), lato) <= peggio(fila, lato)) fila.push(r[i++]);
    const s = fila.reduce((t, k) => t + k.a, 0), sp = s / lato; let o = 0;
    fila.forEach(k => { const l = k.a / sp; out.push(w >= h ? { x:k.x, l:X, t:Y + o, w:sp, h:l } : { x:k.x, l:X + o, t:Y, w:l, h:sp }); o += l; });
    if(w >= h){ X += sp; w -= sp; } else { Y += sp; h -= sp; }
    r = r.slice(fila.length);
  }
  return out;
}

/* larghezza di un testo in semigrassetto, per 1px di corpo */
const tela = document.createElement("canvas").getContext("2d");
function larghezzaTesto(t){
  tela.font = "600 100px " + (getComputedStyle(document.body).fontFamily || "sans-serif");
  return tela.measureText(t).width / 100 || .1;
}
/* finestra ridimensionata o telefono girato: la mappa si ricalcola da sola */
const occhioMappe = window.ResizeObserver ? new ResizeObserver(L => L.forEach(o => {
  const b = o.target, d = b._mappa, w = b.clientWidth;
  if(!d || !w || Math.abs(w - d.w) < 2 || !b.isConnected) return;
  requestAnimationFrame(() => { if(b._mappa === d && b.querySelector(".rn-mappa")) disegnaMappa(b, d.voci, d.H); });
})) : null;

/* voci: { k, a, colore, f (0…1), nome, breve, val, sub, av (html), attr: [nome, valore] } */
function disegnaMappa(box, voci, H){
  if(!box) return;
  voci = voci.filter(x => x.a > 0).sort((a, b) => b.a - a.a);
  const W = Math.max(260, box.clientWidth || 326);
  if(occhioMappe && !box._mappa) occhioMappe.observe(box);
  box._mappa = { voci:voci, H:H, w:box.clientWidth };
  let m = box.firstElementChild;
  if(!m || !m.classList.contains("rn-mappa")){ box.innerHTML = `<div class="rn-mappa"></div>`; m = box.firstElementChild; }
  m.style.height = H + "px";
  const vecchie = {}; [...m.children].forEach(n => vecchie[n.dataset.k] = n);
  const nuova = !m.children.length;
  riquadri(voci, W, H).forEach((q, i) => {
    const x = q.x;
    let n = vecchie[x.k];
    if(n) delete vecchie[x.k];
    else {
      n = document.createElement(x.attr ? "button" : "div");
      if(x.attr){ n.type = "button"; n.setAttribute(x.attr[0], x.attr[1]); }
      n.dataset.k = x.k; n.innerHTML = "<span></span>";
      if(nuova) n.style.animationDelay = Math.min(i * 28, 300) + "ms";
      m.appendChild(n);
    }
    const g = q.w > 112 && q.h > 88, p = q.w < 66 || q.h < 52;
    n.className = "rn-q" + (g ? " g" : p ? " p" : "");
    if(x.attr) n.setAttribute("aria-label", x.nome + " " + (x.val || "") + (x.sub ? ", " + x.sub : ""));
    n.title = x.nome + (x.val ? " · " + x.val : "");
    const pc = v => (v * 100).toFixed(3) + "%";
    n.style.left = pc(q.l / W); n.style.top = pc(q.t / H); n.style.width = pc(q.w / W); n.style.height = pc(q.h / H);
    const s = n.firstElementChild;
    s.style.setProperty("--tc", x.colore); s.style.setProperty("--tf", (x.f == null ? 1 : x.f).toFixed(3));
    // spazio vero dentro la tessera (4 = fessura fra i riquadri): logo, nome e valore entrano solo se ci stanno
    const stretta = !p && q.h < 92, orlo = p ? 7 : 20, alto = q.h - 4 - (p ? 10 : stretta ? 12 : 18), largo = q.w - 4 - orlo;
    if(stretta) n.classList.add("c");
    const rN = g ? 22 : p ? 14 : 16, rV = g ? 20 : p ? 13 : 16, min = q.w < 44 ? 8.5 : 10;
    const sp = p ? -.03 : 0, em = t => larghezzaTesto(t) + sp * t.length;       // larghezza per 1px di corpo
    const testo = x.breve && em(x.nome) * 11 > largo ? x.breve : x.nome;
    const corpo = Math.max(min, Math.min(g ? 17 : 13, largo / em(testo)));
    const conNome = alto >= rN && q.w > 30 && (em(testo) * min <= largo + .5 || !x.av);   // meglio l'icona che un nome mozzato
    const conVal = x.val && alto >= rV + (conNome ? rN : 0) && em(x.val) * (g ? 15 : p ? 10.5 : 12) <= largo + 1;
    const conSub = g && x.sub && q.h > 118;
    const resto = alto - (conNome ? rN : 0) - (conVal ? rV : 0) - (conSub ? 18 : 0) - (conNome || conVal ? 3 : 0);
    const lato = Math.floor(Math.min(g ? 36 : 30, resto, conNome || conVal ? largo : q.w - 10));
    const conAv = x.av && lato >= (conNome ? 18 : 12);
    s.style.setProperty("--av", lato + "px");
    s.innerHTML = (conAv ? `<em>${x.av}</em>` : ``) +
      (conNome ? `<b style="font-size:${corpo.toFixed(1)}px">${esc(testo)}</b>` : ``) + (conVal ? `<small>${x.val}</small>` : ``) +
      (conSub ? `<small class="s2">${x.sub}</small>` : ``);
  });
  Object.values(vecchie).forEach(n => n.remove());
}

/* ── categorie: mappa o elenco, scelta ricordata (vale per Mese e Anno) ── */
let vistaCat = (() => { try{ return localStorage.getItem("spese:vistacat") || "mappa"; }catch(e){ return "mappa"; } })();
const segCat = () => `<div class="seg rn-modo" data-segcat>${[["mappa","grid_view","Mappa"],["lista","view_list","Elenco"]].map(x =>
  `<button type="button" class="${x[0] === vistaCat ? "on" : ""}" data-vc="${x[0]}" aria-label="${x[2]}" aria-pressed="${x[0] === vistaCat}"><span class="ms">${x[1]}</span></button>`).join("")}</div>`;
function cambiaVistaCat(v){
  vistaCat = v; try{ localStorage.setItem("spese:vistacat", v); }catch(e){}
  vibra("tap");
  if(vista === "sum") renderCategorie(); else if(vista === "year") disegnaCatAnno();
}
document.addEventListener("click", e => { const b = e.target.closest("[data-vc]"); if(b && b.dataset.vc !== vistaCat) cambiaVistaCat(b.dataset.vc); });

/* attr: «data-cat» o «data-catanno»; sotto(c) = seconda riga nelle tessere grandi */
function mappaCategorie(box, cat, attr, sotto, H){
  const L = cat.filter(c => c.valore > 0), tot = L.reduce((t, c) => t + c.valore, 0) || 1;
  // le briciole (sotto il 2,5%) stanno insieme: toccandole si apre l'elenco
  const piccole = L.filter(c => c.valore / tot < .025), unite = piccole.length > 1;
  const voci = L.filter(c => !unite || c.valore / tot >= .025).map(c => ({ k:c.nome, a:c.valore, nome:c.nome, colore:col(c.nome), f:1,
    val:eur0(c.valore), sub:sotto(c, tot), av:`<i class="ms f" style="color:${col(c.nome)}">${ico(c.nome)}</i>`, attr:[attr, c.nome] }));
  if(unite){ const v = piccole.reduce((t, c) => t + c.valore, 0);
    voci.push({ k:"__altre", a:v, nome:piccole.length + " altre", colore:P.altro, f:1, val:eur0(v), av:`<i class="ms">more_horiz</i>`, attr:["data-vc", "lista"] }); }
  disegnaMappa(box, voci, H);
}

/* ══════════ GIORNO PER GIORNO: calendario colorato ══════════
   Scala a radice: l'affitto non spegne le spese di tutti i giorni. */
let giornoSel = null, giornoChiave = "";
function calendarioGiorni(r){
  const box = $("giorniBox"); if(!box) return;
  const ch = r.mese + "-" + r.anno; if(giornoChiave !== ch){ giornoChiave = ch; giornoSel = null; }
  const oggi = r.giorniTrascorsi, corrente = (r.stato || "corrente") === "corrente";
  const vuoti = (new Date(r.anno, r.mese - 1, 1).getDay() + 6) % 7, max = Math.max(1, ...r.perGiorno);
  const attesi = {}; (r.arrivi || []).forEach(x => attesi[x.g] = (attesi[x.g] || 0) + x.v);
  const num = v => Math.round(v).toLocaleString("it-IT", { useGrouping:"always" });
  const celle = r.perGiorno.map((v, i) => {
    const g = i + 1, futuro = g > oggi, att = futuro ? attesi[g] : 0, f = v > 0 ? Math.sqrt(v / max) : 0;
    const cl = (v > 0 ? "" : " zero") + (futuro ? " fut" : "") + (corrente && g === oggi ? " oggi" : "") + (g === giornoSel ? " sel" : "");
    return `<button type="button" class="gg-c${cl}" data-gg="${g}" style="--f:${f.toFixed(3)}" aria-pressed="${g === giornoSel}" aria-label="${g} ${MESI[r.mese-1].toLowerCase()}: ${v ? eur(v) + (futuro ? " programmati" : "") : att ? eur(att) + " in arrivo" : "nessuna spesa"}">
      <small>${g}</small><b>${Math.round(v) ? num(v) : att ? "~" + num(att) : ""}</b></button>`;
  }).join("");
  box.innerHTML = `<div class="cl-set">${["L","M","M","G","V","S","D"].map(s => `<small>${s}</small>`).join("")}</div>
    <div class="gg-gr">${`<span></span>`.repeat(vuoti)}${celle}</div><div id="ggDett"></div>
    <div class="gg-leg"><span>meno</span>${[.15,.4,.65,.9].map(f => `<i style="--f:${f}"></i>`).join("")}<span>più</span>${
      Object.keys(attesi).length ? `<span class="fine">~ abbonamenti in arrivo</span>` : ``}</div>`;
  dettaglioGiorno(r);
}
function dettaglioGiorno(r){
  const d = $("ggDett"); if(!d) return;
  if(giornoSel == null){ d.innerHTML = ``; return; }
  const v = r.perGiorno[giornoSel - 1] || 0, dt = new Date(r.anno, r.mese - 1, giornoSel);
  const L = haLocale() ? righeSch().filter(e => e.a === r.anno && e.m === r.mese && e.d === giornoSel).sort((x, y) => y.v - x.v) : [];
  const att = giornoSel > r.giorniTrascorsi ? (r.arrivi || []).filter(x => x.g === giornoSel) : [];
  d.innerHTML = `<div class="sc-dmese"><div class="sc-dmese-t"><b>${GIORNI[dt.getDay()].replace(/^./, c => c.toUpperCase())} ${giornoSel}</b><span style="color:var(--ink)">${v ? eur(v) : att.length ? "in arrivo" : "nessuna spesa"}</span></div>
    ${L.length ? `<div class="lista sc-dlista">${L.map(e => rigaSpesa(e)).join("")}</div>` : ``}
    ${att.map(x => `<div class="tit-r"><span class="nm">${esc(x.nome)}</span><span class="vl">~${eur(x.v)}</span></div>`).join("")}</div>`;
}
$("sumbody").addEventListener("click", e => {
  const s = e.target.closest('[data-sc^="sp|"]');
  if(s){ const x = righeSch()[Number(s.dataset.sc.split("|")[1])]; if(x) apriSchedaSpesa(x); return; }
  const b = e.target.closest("[data-gg]"); if(!b || !riep) return;
  const g = Number(b.dataset.gg); giornoSel = giornoSel === g ? null : g; vibra("tap");
  $("giorniBox").querySelectorAll("[data-gg]").forEach(c => { const qui = Number(c.dataset.gg) === giornoSel; c.classList.toggle("sel", qui); c.setAttribute("aria-pressed", qui); });
  dettaglioGiorno(riep);
});
$("sumbody").addEventListener("keydown", e => { if((e.key === "Enter" || e.key === " ") && e.target.matches("[data-sc]")){ e.preventDefault(); e.target.click(); } });

/* linea sottile sotto il dito nei grafici a linea */
const mirino = { id:"mirino", beforeDatasetsDraw(c){
  const t = c.tooltip, a = t && t.getActiveElements && t.getActiveElements();
  if(c.config.type !== "line" || !a || !a.length || !t.opacity) return;
  const x = a[0].element.x, z = c.chartArea, k = c.ctx;
  k.save(); k.strokeStyle = P.testo3; k.globalAlpha = .55; k.lineWidth = 1; k.beginPath(); k.moveTo(x, z.top); k.lineTo(x, z.bottom); k.stroke(); k.restore();
} };
if(window.Chart) Chart.register(mirino);
