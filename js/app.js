import { openStore, isDemo } from "./store.js";
import { EVENTS, eventOf, rank, FORMATS, format, dropped } from "./wca.js";
import { $, esc, low, icon, badge, roundsOf, roundName, roundTitle, rulesText, when, day, resultTable } from "./ui.js";

export const S = { store: null, info: {}, names: {}, rounds: {}, results: {}, admin: false, ready: {}, offline: false, error: false };
const main = $("#icerik");
let adminView = null, q = "";

/* ---------- veri ---------- */
const subs = new Map();
function onError(e) {
  console.error(e);
  S.error = true;
  render();
}
function watch(id, apply) {
  if (subs.has(id)) return;
  subs.set(id, S.store.sub(id, (d, cached) => {
    const wasReady = S.ready[id], before = JSON.stringify(S.last?.[id]);
    if (!d && cached && !wasReady && navigator.onLine) return; // sunucunun yanıtını bekle
    S.ready[id] = true;
    connection(id, cached);
    (S.last ??= {})[id] = d;
    if (wasReady && before === JSON.stringify(d)) return;
    apply(d || {});
    schedule();
  }, onError));
}
// Kısa süreli önbellek okumaları kopukluk sayılmaz; 5 saniye sürerse uyar
const stale = new Set();
let staleTimer = 0;
function connection(id, cached) {
  if (cached) stale.add(id); else stale.delete(id);
  if (!stale.size) {
    clearTimeout(staleTimer);
    staleTimer = 0;
    if (S.offline) { S.offline = false; header(); }
  } else staleTimer ||= setTimeout(() => { S.offline = true; header(); }, 5000);
}
export const watchRound = id => watch(`sonuc_${id}`, d => { S.results[id] = d.entries || {}; });
export function dropRound(id) {
  subs.get(`sonuc_${id}`)?.();
  subs.delete(`sonuc_${id}`);
  delete S.results[id];
  delete S.ready[`sonuc_${id}`];
  delete S.last?.[`sonuc_${id}`];
  connection(`sonuc_${id}`, false);
}
// Görüntülenmeyen turların dinlemesini bırak: okuma kotasını korur
function watchOnly(ids) {
  ids.forEach(watchRound);
  for (const key of [...subs.keys()]) {
    const id = key.startsWith("sonuc_") && key.slice(6);
    if (id && !ids.includes(id)) dropRound(id);
  }
}
let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  setTimeout(() => { queued = false; render(); }, 0);
}

/* ---------- üst ve alt ---------- */
function header() {
  const h = location.hash;
  const here = p => (p ? h.startsWith(p) : !h || h.startsWith("#tur-")) ? ' aria-current="page"' : "";
  const meta = [day(S.info.date), S.info.venue].filter(Boolean).join(", ");
  $("#ust").innerHTML = `<div class="wrap">
    <div class="title"><a href="#">${esc(S.info.name || "Rubik Küp Yarışması 2026")}</a>${meta ? `<p>${esc(meta)}</p>` : ""}</div>
    <nav aria-label="Ana menü"><a href="#"${here("")}>Sonuçlar</a><a href="#yarismaci"${here("#yarismaci")}>Yarışmacılar</a><a href="#yonetim"${here("#yonetim")}>${S.admin ? "Yönetim" : "Yönetici girişi"}</a></nav>
  </div>${isDemo ? `<p class="bar">Demo: isimler ve süreler örnektir. Değişiklikler yalnızca bu tarayıcıda kalır.</p>` : ""}
  ${S.info.notice ? `<p class="bar notice">${esc(S.info.notice)}</p>` : ""}
  ${!isDemo && Object.keys(S.ready).length && (S.offline || !navigator.onLine) ? `<p class="bar off">Bağlantı yok. En son alınan sonuçlar gösteriliyor, bağlantı gelince güncellenecek.</p>` : ""}`;
}
$("#alt").innerHTML = `<div class="wrap"><p>Speedcubing Türkiye</p><p>Hesaplama ve sıralama <a href="https://www.worldcubeassociation.org/regulations/">WCA kurallarına</a> göre yapılır.</p></div>`;

/* ---------- sayfalar ---------- */
const eventsInUse = () => EVENTS.filter(e => Object.values(S.rounds).some(r => r.event === e.id));
const openRounds = () => eventsInUse().flatMap(e => roundsOf(S.rounds, e.id)).filter(r => r.status === "open");

function tableFor(r, opt) {
  if (!S.ready[`sonuc_${r.id}`]) return `<p class="empty">Sonuçlar yükleniyor…</p>`;
  return resultTable(rank(S.results[r.id], r.format), r, S.names, { isFinal: roundName(S.rounds, r) === "Final", ...opt });
}

function eventList(current) {
  return `<ul class="events">${eventsInUse().map(e => `<li>${icon(e.id)}<b>${esc(e.name)}</b><span>${roundsOf(S.rounds, e.id).map(r =>
    `<a class="${esc(r.status)}" href="#tur-${esc(r.id)}"${r.id === current ? ' aria-current="page"' : ""}>${roundName(S.rounds, r)}${r.status === "open" ? badge("open") : r.status === "wait" ? `<small>${when(r.start) || "Başlamadı"}</small>` : `<small>Bitti</small>`}</a>`).join("")}</span></li>`).join("")}</ul>`;
}

function home() {
  if (!Object.keys(S.rounds).length) {
    watchOnly([]);
    return `<div class="wrap"><p class="empty">Yarışma programı henüz eklenmedi. Turlar açıklandığında burada listelenecek.</p></div>`;
  }
  const live = openRounds();
  watchOnly(live.slice(0, 3).map(r => r.id));
  return `<div class="wrap">
    ${live.slice(0, 3).map(r => `<section class="live">
      <header><h1>${icon(r.event)}${esc(roundTitle(S.rounds, r))}</h1>${badge("open")}<p>${rulesText(r, roundName(S.rounds, r) === "Final").map(t => `<span>${esc(t)}</span>`).join("")}</p></header>
      ${tableFor(r, { limit: 8 })}
      <a class="more" href="#tur-${esc(r.id)}">Tüm sıralamayı gör</a></section>`).join("")
    || `<p class="empty">Şu anda devam eden tur yok. Biten turların sonuçları aşağıda.</p>`}
    <section><h2>Tüm etkinlikler</h2>${eventList()}</section></div>`;
}

function roundPage(id) {
  const r = S.rounds[id] && { id, ...S.rounds[id] };
  if (!r) return `<div class="wrap"><p class="empty">Bu tur bulunamadı. <a href="#">Tüm sonuçlara dön</a></p></div>`;
  watchOnly([id]);
  const isFinal = roundName(S.rounds, r) === "Final", sib = roundsOf(S.rounds, r.event);
  const count = Object.keys(S.results[id] || {}).length;
  return `<div class="wrap">
    <nav class="rail" aria-label="Etkinlikler">${eventsInUse().map(e => {
      const rs = roundsOf(S.rounds, e.id), to = rs.find(x => x.status === "open") || rs.findLast(x => x.status === "done") || rs[0];
      return `<a href="#tur-${esc(to.id)}"${e.id === r.event ? ' aria-current="page"' : ""}>${icon(e.id)}<span>${esc(e.short)}</span></a>`;
    }).join("")}</nav>
    <section class="live"><header><h1>${icon(r.event)}${esc(eventOf(r.event).name)}</h1>${badge(r.status)}
      <p>${rulesText(r, isFinal).map(t => `<span>${esc(t)}</span>`).join("")}${eventOf(r.event).unofficial ? "<span>WCA'da resmî etkinlik değil</span>" : ""}</p></header>
      <div class="tools">${sib.length > 1 ? `<nav class="tabs" aria-label="Turlar">${sib.map(x => `<a href="#tur-${esc(x.id)}"${x.id === id ? ' aria-current="page"' : ""}>${roundName(S.rounds, x)}</a>`).join("")}</nav>` : "<b>Final</b>"}
      <label class="find"><span>Yarışmacı ara</span><input id="q" type="search" value="${esc(q)}" placeholder="İsim veya numara" autocomplete="off"></label></div>
      ${tableFor(r)}
      ${count ? `<p class="key"><i class="up"></i>${isFinal ? "Kürsü" : r.status === "done" ? "Üst tura çıkanlar" : "Şu anki sıralamaya göre üst tura çıkanlar"}${r.format === "a" ? `<span>Parantez içindeki en iyi ve en kötü çözüm ortalamaya katılmaz.</span>` : ""}</p>` : ""}
    </section></div>`;
}

function people() {
  watchOnly([]);
  const list = Object.entries(S.names).sort((a, b) => a[1].name.localeCompare(b[1].name, "tr"));
  return `<div class="wrap"><div class="tools"><h1>Yarışmacılar</h1>
    <label class="find"><span>Yarışmacı ara</span><input id="q" type="search" value="${esc(q)}" placeholder="İsim veya numara" autocomplete="off"></label></div>
    ${list.length ? `<ul class="people">${list.map(([no, c]) => `<li data-q="${esc(low(c.name))} ${esc(no)}"><a href="#yarismaci-${esc(no)}">${esc(c.name)}</a><small>${esc(no)}</small></li>`).join("")}</ul>`
      : `<p class="empty">Yarışmacı listesi henüz eklenmedi.</p>`}</div>`;
}

function person(no) {
  const c = S.names[no];
  if (!c) return `<div class="wrap"><p class="empty">Bu numarada yarışmacı yok. <a href="#yarismaci">Yarışmacı listesine dön</a></p></div>`;
  const ids = eventsInUse().flatMap(e => roundsOf(S.rounds, e.id)).filter(r => r.status !== "wait");
  watchOnly(ids.map(r => r.id));
  const blocks = eventsInUse().map(e => {
    const rows = roundsOf(S.rounds, e.id).map(r => [r, S.results[r.id] && rank(S.results[r.id], r.format).find(x => x.no === +no)]).filter(x => x[1]).reverse();
    if (!rows.length) return "";
    return `<section class="mine"><h2>${icon(e.id)}${esc(e.name)}</h2>
      <table class="results own"><thead><tr><th class="rd">Tur</th><th class="num rk">Sıra</th><th class="num avg">Ortalama</th><th class="num bst">En iyi</th><th class="num all">Çözümler</th></tr></thead><tbody>
      ${rows.map(([r, x]) => {
        const d = dropped(x.attempts, r.format);
        return `<tr><td class="rd"><a href="#tur-${esc(r.id)}">${roundName(S.rounds, r)}</a></td><td class="num rk">${x.rank ?? ""}</td><td class="num avg">${FORMATS[r.format].avg ? format(x.average) : ""}</td><td class="num bst">${format(x.best)}</td>
        <td class="num all">${x.attempts.map((a, i) => `<span class="${d.includes(i) ? "paren" : ""}">${d.includes(i) ? `(${format(a)})` : format(a)}</span>`).join("")}</td></tr>`;
      }).join("")}</tbody></table></section>`;
  }).join("");
  const loading = ids.some(r => !S.ready[`sonuc_${r.id}`]);
  return `<div class="wrap"><h1>${esc(c.name)}</h1><p class="sub">Yarışmacı numarası ${esc(no)}</p>
    ${blocks || `<p class="empty">${loading ? "Sonuçlar yükleniyor…" : "Bu yarışmacının henüz sonucu yok."}</p>`}</div>`;
}

/* ---------- yönlendirme ---------- */
function filterRows() {
  const t = low(q).trim();
  main.querySelectorAll("[data-q]").forEach(el => { el.hidden = !!t && !el.dataset.q.includes(t); });
}
main.addEventListener("input", e => {
  if (e.target.id === "q") { q = e.target.value; filterRows(); }
});

export function render() {
  header();
  const h = location.hash;
  if (S.error && !S.ready.turlar) {
    if (h !== "#yonetim") {
      main.innerHTML = `<div class="wrap"><p class="empty">Sonuçlara ulaşılamadı. İnternet bağlantınızı kontrol edip sayfayı yenileyin.</p></div>`;
      return;
    }
  }
  if (h === "#yonetim") {
    if (!adminView) {
      adminView = "loading";
      import("./admin.js").then(m => { adminView = m; render(); });
    } else if (adminView !== "loading") adminView.render(main);
    return;
  }
  if (adminView && adminView !== "loading") adminView.leave();
  if (!["genel", "yarismacilar", "turlar"].every(k => S.ready[k])) return;
  const focus = document.activeElement?.id === "q" && [document.activeElement.selectionStart, document.activeElement.selectionEnd];
  const m = h.match(/^#yarismaci-(\d+)$/);
  main.innerHTML = h.startsWith("#tur-") ? roundPage(h.slice(5)) : m ? person(m[1]) : h === "#yarismaci" ? people() : home();
  filterRows();
  if (focus) { $("#q")?.focus(); $("#q")?.setSelectionRange(...focus); }
  const cur = $(".rail [aria-current]");
  if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - 60;
}

addEventListener("hashchange", () => {
  if (location.hash === "#icerik") return;
  q = "";
  render();
  scrollTo(0, 0);
});
addEventListener("online", header);
addEventListener("offline", header);

try {
  S.store = await openStore();
  S.store.onAuth(a => { S.admin = a; render(); });
  watch("genel", d => { S.info = d; document.title = `${d.name || "Rubik Küp Yarışması 2026"} canlı sonuçlar`; });
  watch("yarismacilar", d => { S.names = d.list || {}; });
  watch("turlar", d => { S.rounds = d.rounds || {}; });
} catch (e) { onError(e); }
