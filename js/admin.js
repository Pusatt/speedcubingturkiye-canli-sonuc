import { S, watchRound } from "./app.js";
import { isDemo } from "./store.js";
import { EVENTS, eventOf, FORMATS, NONE, DNS, format, typed, parse, fill, best, average, rank, advancing, allowedAttempts, applyLimit, maxLaterRounds } from "./wca.js";
import { $, esc, low, icon, badge, roundsOf, roundName, roundTitle, rulesText, when, resultTable, toast, dialog, ask } from "./ui.js";

const TABS = { giris: "Sonuç girişi", turlar: "Turlar", kisiler: "Yarışmacılar", bilgi: "Yarışma bilgileri" };
let tab = "giris", round = "", drawn = "", root, person = null, tries = [], edited = false;

export const leave = () => { drawn = ""; };

async function write(changes, done) {
  try {
    const p = S.store.write(changes);
    if (!navigator.onLine) toast("Bağlantı yok. Kayıt bu cihazda bekliyor, bağlantı gelince gönderilecek.", true);
    await p;
    if (done) toast(done);
    return true;
  } catch (e) {
    console.error(e);
    toast(e.code === "permission-denied" ? "Kaydedilmedi: bu hesabın yazma yetkisi yok. Çıkış yapıp yeniden girin." : "Kaydedilmedi. Bağlantıyı kontrol edip yeniden deneyin.", true);
    return false;
  }
}

const allRounds = () => EVENTS.flatMap(e => roundsOf(S.rounds, e.id));
const get = id => (S.rounds[id] ? { id, ...S.rounds[id] } : null);
const nextOf = r => roundsOf(S.rounds, r.event).find(x => x.no === r.no + 1);
const prevOf = r => roundsOf(S.rounds, r.event).find(x => x.no === r.no - 1);
const isFinal = r => !nextOf(r);
const rowsOf = r => rank(S.results[r.id], r.format);

export function render(el) {
  root = el;
  if (!S.admin) return login();
  allRounds().forEach(r => watchRound(r.id));
  if (!S.ready.turlar || !S.ready.yarismacilar) {
    root.innerHTML = `<div class="wrap"><p class="empty">Yükleniyor…</p></div>`;
    drawn = "";
    return;
  }
  if (!S.rounds[round]) {
    round = (allRounds().find(r => r.status === "open") || allRounds()[0])?.id || "";
    drawn = "";
  }
  const key = tab === "giris" ? `giris:${round}:${JSON.stringify(S.rounds[round])}` : tab;
  if (tab === "giris" && drawn === key) return drawList();
  if (tab === "bilgi" && drawn === key) return;
  if (tab === "kisiler" && drawn === key) return drawPeople();
  // Tur ayarı değişince yarım kalan girişi koru
  const keep = tab === "giris" && drawn.startsWith(`giris:${round}:`) ? { person, vals: [...root.querySelectorAll(".try")].map(i => i.value), who: $("#who")?.value } : null;
  drawn = key;
  root.innerHTML = `<div class="wrap"><div class="adminbar"><nav class="tabs" aria-label="Yönetim">${Object.entries(TABS).map(([k, t]) =>
    `<button type="button" data-tab="${k}"${k === tab ? ' aria-current="page"' : ""}>${t}</button>`).join("")}</nav><button type="button" class="quiet" id="cikis">Çıkış yap</button></div><div id="govde"></div></div>`;
  root.querySelectorAll("[data-tab]").forEach(b => (b.onclick = () => { tab = b.dataset.tab; drawn = ""; reset(); render(root); }));
  $("#cikis").onclick = () => S.store.logout();
  ({ giris: entry, turlar: roundsTab, kisiler: peopleTab, bilgi: infoTab })[tab]($("#govde"));
  if (keep && keep.who) {
    $("#who").value = keep.who;
    if (keep.person) { select(keep.person, true); root.querySelectorAll(".try").forEach((i, n) => { i.value = keep.vals[n] || ""; }); readTries(); }
  }
}

/* ---------- giriş ---------- */
function login() {
  if (drawn === "login") return;
  drawn = "login";
  root.innerHTML = `<div class="wrap"><form class="login"><h1>Yönetici girişi</h1>
    <label>Şifre<input type="password" id="sifre" autocomplete="current-password" required></label>
    ${isDemo ? "<p>Demo sürümünde herhangi bir şifreyle girebilirsiniz.</p>" : ""}
    <p class="error" role="alert"></p><button class="primary">Giriş yap</button></form></div>`;
  $("#sifre").focus();
  $(".login").onsubmit = async e => {
    e.preventDefault();
    const b = $(".login button"), err = $(".login .error");
    b.disabled = true;
    err.textContent = "";
    try { await S.store.login($("#sifre").value); } catch (x) {
      console.error(x);
      err.textContent = /invalid-credential|wrong-password|user-not-found|invalid-login/.test(x.code) ? "Şifre yanlış."
        : x.code === "auth/too-many-requests" ? "Çok fazla deneme yapıldı. Birkaç dakika sonra yeniden deneyin."
        : /operation-not-allowed|configuration-not-found/.test(x.code) ? "Yönetici hesabı henüz açılmamış. README'deki kurulum adımlarını tamamlayın."
        : "Giriş yapılamadı. Bağlantıyı kontrol edip yeniden deneyin.";
      b.disabled = false;
    }
  };
}

/* ---------- sonuç girişi ---------- */
function reset() { person = null; tries = []; edited = false; }

function entry(el) {
  const r = get(round);
  if (!r) { el.innerHTML = setupHtml(); bindSetup(el); return; }
  const n = FORMATS[r.format].n;
  el.innerHTML = `<div class="entry"><form id="giris" autocomplete="off">
    <label>Tur<select id="tur">${allRounds().map(x => `<option value="${esc(x.id)}"${x.id === round ? " selected" : ""}>${esc(roundTitle(S.rounds, x))}${x.status === "open" ? " (canlı)" : ""}</option>`).join("")}</select></label>
    <p class="hint">${rulesText(r, isFinal(r)).map(t => `<span>${esc(t)}</span>`).join("")}</p>
    ${r.status === "open" ? "" : `<p class="note">Bu tur ${r.status === "done" ? "bitti" : "henüz başlamadı"}. ${r.status === "done" ? "Yine de düzeltme yapabilirsiniz." : `<button type="button" class="link" id="ac">Turu başlat</button>`}</p>`}
    <fieldset${r.status === "wait" ? " disabled" : ""}>
    <label>Yarışmacı<input id="who" placeholder="Numara veya isim" enterkeyhint="next"></label>
    <div id="bul" class="suggest"></div>
    <div class="tries">${Array.from({ length: n }, (_, i) => `<label><span>${i + 1}</span><input class="try" inputmode="text" aria-label="${i + 1}. çözüm" enterkeyhint="next" disabled></label>`).join("")}</div>
    <p id="uyari" class="note" role="status" hidden></p>
    <dl class="calc">${FORMATS[r.format].avg ? `<div><dt>Ortalama</dt><dd id="ort"></dd></div>` : ""}<div><dt>En iyi</dt><dd id="eniyi"></dd></div></dl>
    <div class="actions"><button type="button" class="quiet" id="temizle">Temizle</button><button class="primary" id="kaydet" disabled>Sonucu kaydet</button></div>
    </fieldset>
    <p class="hint">Nokta koymadan yazın: 2985, 29.85 olur; 21428, 2:14.28 olur. D veya / DNF, S veya * DNS yazar. Enter sonraki kutuya geçer.</p>
  </form><div id="liste"></div></div>`;
  $("#tur").onchange = e => { round = e.target.value; reset(); drawn = ""; render(root); };
  if ($("#ac")) $("#ac").onclick = () => setStatus(r, "open");
  const who = $("#who");
  who.oninput = () => { person = null; edited = false; root.querySelectorAll(".try").forEach(i => { i.value = ""; i.disabled = true; }); readTries(); suggest(); };
  who.onkeydown = e => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const m = matches();
    if (m.length) select(m[0]);
  };
  const boxes = [...root.querySelectorAll(".try")];
  boxes.forEach((b, i) => {
    b.oninput = () => { b.value = typed(b.value); edited = true; readTries(); };
    b.onfocus = () => b.select();
    b.onblur = () => normalize();
    b.onkeydown = e => {
      if ((e.key === "Backspace" || e.key === "Delete") && /^DN/.test(b.value)) { e.preventDefault(); b.value = ""; edited = true; readTries(); }
      if (e.key === "ArrowUp" && i) { e.preventDefault(); boxes[i - 1].focus(); }
      const down = e.key === "ArrowDown";
      if (e.key !== "Enter" && !down) return;
      e.preventDefault();
      normalize();
      const next = boxes.slice(i + 1).find(x => !x.disabled);
      if (next) next.focus(); else if (!down) $("#kaydet").focus();
    };
  });
  $("#temizle").onclick = clear;
  $("#giris").onsubmit = e => { e.preventDefault(); save(); };
  readTries();
  drawList();
  if (r.status !== "wait" && matchMedia("(min-width: 900px)").matches) who.focus();
}

function matches() {
  const t = low($("#who").value).trim();
  if (!t) return [];
  if (/^\d+$/.test(t)) return S.names[+t] ? [+t] : [];
  return Object.entries(S.names).filter(([, c]) => low(c.name).includes(t)).map(([no]) => +no).slice(0, 6);
}
function suggest() {
  const m = matches(), box = $("#bul");
  box.innerHTML = m.map(no => `<button type="button" data-no="${no}">${esc(S.names[no].name)}<small>${no}</small></button>`).join("")
    || ($("#who").value.trim() ? `<p>Eşleşen yarışmacı yok.</p>` : "");
  box.querySelectorAll("button").forEach(b => (b.onclick = () => select(+b.dataset.no)));
}
function select(no, quiet) {
  const r = get(round);
  person = +no;
  edited = false;
  $("#who").value = S.names[no]?.name || no;
  $("#bul").innerHTML = "";
  const a = fill(S.results[round]?.[no]?.attempts, r.format);
  const boxes = [...root.querySelectorAll(".try")];
  boxes.forEach((b, i) => { b.value = format(a[i]); b.disabled = false; });
  readTries();
  if (!quiet) {
    (boxes.find(b => !b.value && !b.disabled) || boxes[0]).focus();
    $("#giris").scrollIntoView({ block: "nearest" });
  }
}
// Süre sınırını uygular, sonuçları kutulara geri yazar
function normalize() {
  const r = get(round);
  if (!r || person === null) return;
  const boxes = [...root.querySelectorAll(".try")], vals = boxes.map(b => parse(b.value));
  if (vals.includes(null)) return;
  const lim = applyLimit(vals, r.limit);
  lim.forEach((v, i) => { if (edited || v !== vals[i]) boxes[i].value = format(v); });
  if (lim.some((v, i) => v !== vals[i])) { edited = true; toast(`Süre sınırı (${format(r.limit.time)}) aşıldı, sonuç DNF/DNS yapıldı.`, true); }
  readTries();
}
function readTries() {
  const r = get(round), boxes = [...root.querySelectorAll(".try")];
  if (!r || !boxes.length) return;
  const raw = boxes.map(b => parse(b.value));
  boxes.forEach((b, i) => b.setAttribute("aria-invalid", raw[i] === null));
  tries = raw.map(v => v ?? NONE);
  const allowed = allowedAttempts(tries, r), extra = tries.slice(allowed).some(v => v !== NONE);
  if (person !== null) boxes.forEach((b, i) => { b.disabled = i >= allowed && !b.value; });
  const last = tries.findLastIndex(v => v !== NONE), gap = tries.slice(0, last + 1).includes(NONE);
  const msg = raw.includes(null) ? "Geçersiz süre: saniye 60'tan küçük olmalı."
    : extra ? "Baraj geçilemedi. Sonraki çözümleri silin."
    : gap ? "Arada boş çözüm var. Süreleri sırayla girin."
    : person !== null && allowed < boxes.length ? "Baraj geçilemedi, kalan çözümler yapılmaz."
    : person !== null && r.players && !r.players.includes(person) ? "Bu yarışmacı tura kalanlar listesinde değil." : "";
  $("#uyari").textContent = msg;
  $("#uyari").hidden = !msg;
  if ($("#ort")) $("#ort").textContent = format(average(tries, r.format)) || "–";
  $("#eniyi").textContent = format(best(tries)) || "–";
  $("#kaydet").disabled = person === null || last < 0 || raw.includes(null) || extra || gap;
}
function clear() {
  reset();
  $("#who").value = "";
  $("#bul").innerHTML = "";
  root.querySelectorAll(".try").forEach(b => { b.value = ""; b.disabled = true; });
  readTries();
  $("#who").focus();
}
async function save() {
  normalize();
  if ($("#kaydet").disabled) return;
  const r = get(round), no = person, attempts = [...tries], name = S.names[no].name;
  const changes = { [`sonuc_${r.id}`]: [[["entries", String(no)], { attempts, at: Date.now() }]] };
  if (r.players && !r.players.includes(no)) {
    if (!await ask("Listede olmayan yarışmacı", `${name} bu tura kalanlar arasında değil. Tura eklensin mi?`, "Tura ekle")) return;
    changes.turlar = [[["rounds", r.id, "players"], [...r.players, no]]];
  }
  const next = nextOf(r);
  if (next && next.status !== "wait" && !await ask("Sonraki tur başladı", `Bu değişiklik üst tura çıkanları etkileyebilir. ${roundName(S.rounds, next)} listesi kendiliğinden değişmez.`, "Yine de kaydet")) return;
  if (round === r.id && person === no) clear();
  write(changes, `${name} kaydedildi.`);
}

function drawList() {
  const r = get(round), box = $("#liste");
  if (!r || !box) return;
  const rows = rowsOf(r), have = new Set(rows.map(x => x.no));
  const expected = (r.players || []).filter(no => !have.has(no));
  box.innerHTML = `<header><h2>${icon(r.event)}${esc(roundTitle(S.rounds, r))}</h2>${badge(r.status)}<p>${rows.length}${r.players ? ` / ${r.players.length}` : ""} sonuç</p></header>
    ${resultTable(rows, r, S.names, { admin: true, isFinal: isFinal(r) })}
    ${rows.length ? `<p class="hint">Düzeltmek için yarışmacının adına basın.</p><div class="actions left"><button type="button" class="quiet" id="sil">Bir sonucu sil</button><button type="button" class="quiet" id="csv">CSV indir</button></div>` : ""}
    ${expected.length ? `<h3>Sonucu beklenenler</h3><ul class="waiting">${expected.map(no => `<li><button type="button" class="link" data-edit="${no}">${esc(S.names[no]?.name || no)}</button><small>${no}</small><button type="button" class="quiet" data-out="${no}">Çekildi</button></li>`).join("")}</ul>` : ""}`;
  box.querySelectorAll("[data-edit]").forEach(b => (b.onclick = () => {
    if (r.status === "wait") return toast("Önce turu başlatın.", true);
    if (S.names[b.dataset.edit]) select(+b.dataset.edit);
  }));
  box.querySelectorAll("[data-out]").forEach(b => (b.onclick = async () => {
    const no = +b.dataset.out, prev = prevOf(r);
    const sub = prev && rowsOf(prev).find(x => x.best > 0 && !r.players.includes(x.no));
    if (await ask("Yarışmacı çekildi", `${S.names[no]?.name || no} listeden çıkarılsın mı?${sub ? ` Sıradaki yarışmacı: ${S.names[sub.no]?.name} (${sub.no}). Yerine girecekse adını yazıp sonucunu girin.` : ""}`, "Listeden çıkar"))
      write({ turlar: [[["rounds", r.id, "players"], r.players.filter(x => x !== no)]] }, "Listeden çıkarıldı.");
  }));
  if ($("#sil")) $("#sil").onclick = () => dialog(`<h2>Sonuç sil</h2><label>Yarışmacı<select name="no">${rows.map(x => `<option value="${x.no}"${x.no === person ? " selected" : ""}>${esc(S.names[x.no]?.name || x.no)} (${x.no})</option>`).join("")}</select></label>
    <p>Bu turdaki bütün çözümleri silinir.</p><div class="actions"><button type="button" class="quiet" data-close>Vazgeç</button><button class="danger">Sonucu sil</button></div>`,
  d => { if (+d.get("no") === person) clear(); write({ [`sonuc_${r.id}`]: [[["entries", d.get("no")], undefined]] }, "Sonuç silindi."); });
  if ($("#csv")) $("#csv").onclick = () => {
    const F = FORMATS[r.format], cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const lines = [["Sıra", "No", "Yarışmacı", ...Array.from({ length: F.n }, (_, i) => i + 1), ...(F.avg ? ["Ortalama"] : []), "En iyi"],
      ...rows.map(x => [x.rank ?? "", x.no, S.names[x.no]?.name || "", ...x.attempts.map(format), ...(F.avg ? [format(x.average)] : []), format(x.best)])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.map(l => l.map(cell).join(";")).join("\r\n")], { type: "text/csv" }));
    a.download = `${r.id}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}

/* ---------- turlar ---------- */
const newRound = (event, no, extra) => ({ event, no, format: eventOf(event).formats[0], status: "wait", start: "", limit: { time: 60000 }, cutoff: null, advance: null, ...extra });
const DEFAULTS = [["333", 1], ["333", 2], ["333", 3], ["222", 1], ["444", 1], ["pyram", 1], ["skewb", 1], ["333oh", 1], ["sq1", 1], ["fto", 1]];
const defaultRounds = () => DEFAULTS.map(([e, no]) => [["rounds", `${e}-r${no}`], newRound(e, no, e === "333" && no < 3 ? { advance: { type: "percent", value: 75 } } : {})]);

const setupHtml = () => `<div class="setup"><h1>Yarışmayı kurun</h1><p>Henüz tur yok. Eski sitedeki yarışmacıları ve skorları aktarabilir ya da boş bir programla başlayabilirsiniz.</p>
  <div class="actions left"><button type="button" class="primary" id="aktar">Eski siteden aktar</button><button type="button" class="quiet" id="bos">Boş programla başla</button></div>
  <p class="hint">Program: 3x3 (3 tur), 2x2, 4x4, Pyraminx, Skewb, tek el, Square-1 ve FTO. Sonradan değiştirebilirsiniz.</p></div>`;
function bindSetup(el) {
  $("#bos", el).onclick = () => write({ turlar: defaultRounds() }, "Program oluşturuldu.");
  $("#aktar", el).onclick = async e => {
    e.target.disabled = true;
    try {
      const { changes, people, results, bad } = convertOld(await S.store.readOld());
      if (!people) toast("Eski sitede yarışmacı bulunamadı.", true);
      else await write(changes, `${people} yarışmacı ve ${results} sonuç aktarıldı.`);
      if (bad) toast(`${bad} sonuç okunamadığı için aktarılmadı.`, true);
    } catch (x) {
      console.error(x);
      toast(isDemo ? "Demo sürümünde eski siteye bağlanılmaz." : "Eski sitenin verisine ulaşılamadı. Boş programla başlayabilirsiniz.", true);
    }
    e.target.disabled = false;
  };
}
const OLD = { "3x3_1": "333-r1", "3x3_2": "333-r2", "3x3_final": "333-r3", "2x2": "222-r1", "4x4": "444-r1", Pyraminx: "pyram-r1", Skewb: "skewb-r1", FTO: "fto-r1", "3x3_OH": "333oh-r1", "Square-1": "sq1-r1" };
export function convertOld({ competitors, scores }) {
  const list = competitors.filter(c => Number.isInteger(+c.num) && c.name && low(c.name).trim() !== "deneme"), nos = new Set(list.map(c => +c.num));
  const changes = { yarismacilar: list.map(c => [["list", String(+c.num)], { name: String(c.name).trim() }]) };
  const rounds = Object.fromEntries(defaultRounds().map(([p, v]) => [p[1], v]));
  let results = 0, bad = 0;
  for (const s of scores) {
    if (!nos.has(+s.num)) continue;
    const id = OLD[s.category], a = Array.from({ length: 5 }, (_, i) => parse(s.solves?.[i]));
    if (!id || a.includes(null)) { bad++; continue; }
    if (a.every(v => v === NONE)) continue;
    (changes[`sonuc_${id}`] ??= []).push([["entries", String(+s.num)], { attempts: a, at: s.updatedAt || Date.now() }]);
    rounds[id].status = "open";
    results++;
  }
  // Sonraki turu başlamış olan turlar bitmiştir
  for (const [a, b] of [["333-r2", "333-r3"], ["333-r1", "333-r2"]]) if (rounds[b].status !== "wait") rounds[a].status = "done";
  changes.turlar = Object.entries(rounds).map(([id, r]) => [["rounds", id], r]);
  return { changes, people: list.length, results, bad };
}

function roundsTab(el) {
  drawn = ""; // her veri değişiminde yeniden çizilir
  const used = EVENTS.filter(e => roundsOf(S.rounds, e.id).length), free = EVENTS.filter(e => !used.includes(e));
  if (!used.length) { el.innerHTML = setupHtml(); bindSetup(el); return; }
  el.innerHTML = `${used.map(e => {
    const rs = roundsOf(S.rounds, e.id);
    return `<section class="rounds"><header><h2>${icon(e.id)}${esc(e.name)}</h2>${rs.length < 4 ? `<button type="button" class="quiet" data-add="${e.id}">Tur ekle</button>` : ""}</header>
    <ul>${rs.map(r => {
      const n = Object.keys(S.results[r.id] || {}).length, later = rs.length - r.no;
      const warn = n && r.status !== "wait" && later > maxLaterRounds(n) ? `${n} yarışmacılı turdan sonra en fazla ${maxLaterRounds(n)} tur yapılabilir (WCA 9m).` : "";
      return `<li><div><b>${roundName(S.rounds, r)}</b>${badge(r.status)}<p>${[when(r.start), ...rulesText(r, isFinal(r)), n && `${n} sonuç`, r.players && `${r.players.length} yarışmacı kaldı`].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join("")}</p>${warn ? `<p class="note">${warn}</p>` : ""}</div>
      <div class="actions">${r.status === "wait" ? `<button type="button" class="primary" data-set="open" data-id="${r.id}">Başlat</button>` : r.status === "open" ? `<button type="button" class="primary" data-set="done" data-id="${r.id}">Bitir</button>` : `<button type="button" class="quiet" data-set="open" data-id="${r.id}">Yeniden aç</button>`}
      <button type="button" class="quiet" data-edit="${r.id}">Ayarlar</button>${r.no === rs.length ? `<button type="button" class="quiet" data-del="${r.id}">Sil</button>` : ""}</div></li>`;
    }).join("")}</ul></section>`;
  }).join("")}
  <form class="inline" id="ekle"><label>Yeni etkinlik<select name="e">${free.map(e => `<option value="${e.id}">${esc(e.name)}</option>`).join("")}</select></label><button class="primary"${free.length ? "" : " disabled"}>Etkinlik ekle</button></form>`;
  el.querySelectorAll("[data-set]").forEach(b => (b.onclick = () => setStatus(get(b.dataset.id), b.dataset.set)));
  el.querySelectorAll("[data-edit]").forEach(b => (b.onclick = () => editRound(get(b.dataset.edit))));
  el.querySelectorAll("[data-add]").forEach(b => (b.onclick = async () => {
    const rs = roundsOf(S.rounds, b.dataset.add), last = rs.at(-1);
    if (last.status !== "wait" && !await ask("Tur ekle", `${roundName(S.rounds, last)} başladı. WCA 9p2a gereği final başladıktan sonra tur eklemek için kürsüdekilerin onayı gerekir.`, "Tur ekle")) return;
    write({ turlar: [
      [["rounds", `${last.event}-r${last.no + 1}`], newRound(last.event, last.no + 1)],
      ...(last.advance ? [] : [[["rounds", last.id, "advance"], { type: "percent", value: 75 }]]),
    ] }, "Tur eklendi.");
  }));
  el.querySelectorAll("[data-del]").forEach(b => (b.onclick = async () => {
    const r = get(b.dataset.del), n = Object.keys(S.results[r.id] || {}).length;
    if (await ask("Turu sil", `${roundTitle(S.rounds, r)}${n ? ` ve içindeki ${n} sonuç` : ""} silinecek. Bu işlem geri alınamaz.`, "Turu sil"))
      write({ turlar: [[["rounds", r.id], undefined]], [`sonuc_${r.id}`]: null }, "Tur silindi.");
  }));
  $("#ekle").onsubmit = e => {
    e.preventDefault();
    const id = new FormData(e.target).get("e");
    write({ turlar: [[["rounds", `${id}-r1`], newRound(id, 1)]] }, "Etkinlik eklendi.");
  };
}

async function setStatus(r, status) {
  const path = k => ["rounds", r.id, k], changes = [[path("status"), status]];
  const prev = prevOf(r), empty = !Object.keys(S.results[r.id] || {}).length;
  if (status === "open" && prev && empty) {
    if (prev.status !== "done") return toast(`Önce ${roundName(S.rounds, prev)} bitirilmeli.`, true);
    const up = advancing(rowsOf(prev), prev);
    if (!up.length) return toast(`${roundName(S.rounds, prev)} sonuçlarından üst tura çıkan yok. Sonuçları ve tur ayarlarını kontrol edin.`, true);
    if (!await ask("Turu başlat", `${up.length} yarışmacı ${roundName(S.rounds, r)} listesine eklenecek: ${up.map(no => S.names[no]?.name || no).join(", ")}.`, "Turu başlat")) return;
    changes.push([path("players"), up]);
  }
  if (status === "done") {
    const rows = rowsOf(r), n = FORMATS[r.format].n;
    const half = rows.filter(x => x.attempts.includes(NONE) && allowedAttempts(x.attempts, r) === n && x.attempts.some(a => a !== DNS));
    const miss = (r.players || []).filter(no => !rows.some(x => x.no === no));
    const text = [half.length && `Çözümleri eksik: ${half.map(x => S.names[x.no]?.name || x.no).join(", ")}.`, miss.length && `Sonucu yok: ${miss.map(no => S.names[no]?.name || no).join(", ")}.`].filter(Boolean).join(" ");
    if (text && !await ask("Tur tamamlanmadı", text, "Yine de bitir")) return;
  }
  write({ turlar: changes }, status === "open" ? "Tur başladı." : "Tur bitti.");
}

function editRound(r) {
  const e = eventOf(r.event), F = FORMATS[r.format], final = isFinal(r), begun = Object.keys(S.results[r.id] || {}).length > 0, adv = r.advance || { type: "percent", value: 75 };
  dialog(`<h2>${esc(roundTitle(S.rounds, r))}</h2>
    ${begun ? `<p class="note">Bu turda sonuç var. WCA 9p2a: ayarlar tur başladıktan sonra değiştirilmemelidir.</p>` : ""}
    <p>Biçim: ${F.name}</p>
    <label>Başlangıç<input type="datetime-local" name="start" value="${esc(r.start)}"></label>
    <div class="two"><label>Süre sınırı<input name="limit" value="${format(r.limit?.time || 60000)}" required></label>
    <label>Sınırın kapsamı<select name="cum"><option value="">Her çözüm için</option><option value="1"${r.limit?.cumulative ? " selected" : ""}>Tüm çözümlerin toplamı</option></select></label></div>
    ${e.cutoff ? `<label>Baraj (ilk ${e.cutoff} denemede, boşsa yok)<input name="cut" value="${r.cutoff ? format(r.cutoff.time) : ""}" placeholder="1:30.00"></label>` : ""}
    ${final ? "" : `<div class="two"><label>Üst tura çıkış<select name="type"><option value="rank">İlk kaç kişi</option><option value="percent"${adv.type === "percent" ? " selected" : ""}>Yüzde</option><option value="result"${adv.type === "result" ? " selected" : ""}>Sonuç şu sürenin altında</option></select></label>
    <label>Değer<input name="val" value="${adv.type === "result" ? format(adv.value) : adv.value}" required></label></div><p class="hint">Seçim ne olursa olsun en fazla %75 üst tura çıkar (WCA 9p1).</p>`}
    <p class="hint">Süreleri 10:00 veya 1:30.00 biçiminde yazın.</p>
    <div class="actions"><button type="button" class="quiet" data-close>Vazgeç</button><button class="primary">Ayarları kaydet</button></div>`,
  d => {
    const limit = parse(d.get("limit")), cut = parse(d.get("cut") || "");
    if (!(limit > 0)) return "Süre sınırını 10:00 gibi yazın.";
    if (cut === null || cut < 0) return "Barajı 1:30.00 gibi yazın ya da boş bırakın.";
    let advance = null;
    if (!final) {
      const type = d.get("type"), value = type === "result" ? parse(d.get("val")) : Number(d.get("val"));
      if (!(value > 0) || (type !== "result" && !Number.isInteger(value))) return "Üst tura çıkış değeri geçersiz.";
      if (type === "percent" && value > 75) return "En fazla %75 seçilebilir (WCA 9p1).";
      advance = { type, value };
    }
    const at = k => ["rounds", r.id, k];
    write({ turlar: [[at("start"), d.get("start")], [at("limit"), { time: limit, cumulative: !!d.get("cum") }], [at("cutoff"), cut ? { attempts: e.cutoff, time: cut } : null], [at("advance"), advance]] }, "Ayarlar kaydedildi.");
  });
}

/* ---------- yarışmacılar ---------- */
const freeNo = () => Math.max(0, ...Object.keys(S.names).map(Number)) + 1;
function peopleTab(el) {
  el.innerHTML = `<form class="inline" id="kisi"><label class="no">Numara<input name="no" inputmode="numeric" pattern="[0-9]{1,5}" required></label><label>Ad soyad<input name="name" required maxlength="80"></label><button class="primary">Yarışmacı ekle</button><button type="button" class="quiet" id="toplu">Toplu ekle</button></form><div id="kisiler"></div>`;
  const f = $("#kisi");
  f.no.value = freeNo();
  f.onsubmit = e => {
    e.preventDefault();
    const no = String(+f.no.value), name = f.elements.name.value.trim();
    if (!name || no === "0") return;
    if (S.names[no]) return toast(`${no} numarası ${S.names[no].name} adına kayıtlı.`, true);
    write({ yarismacilar: [[["list", no], { name }]] }, `${name} eklendi.`);
    f.elements.name.value = "";
    f.no.value = Math.max(freeNo(), +no + 1);
    f.elements.name.focus();
  };
  $("#toplu").onclick = () => dialog(`<h2>Toplu ekle</h2><label>Her satıra bir isim yazın<textarea name="t" rows="10" required></textarea></label><p class="hint">Numaralar ${freeNo()} ile başlar ve sırayla verilir.</p>
    <div class="actions"><button type="button" class="quiet" data-close>Vazgeç</button><button class="primary">Yarışmacıları ekle</button></div>`, d => {
    const names = d.get("t").split("\n").map(x => x.trim().slice(0, 80)).filter(Boolean), start = freeNo();
    if (!names.length) return "En az bir isim yazın.";
    write({ yarismacilar: names.map((name, i) => [["list", String(start + i)], { name }]) }, `${names.length} yarışmacı eklendi.`);
  });
  drawPeople();
}
function drawPeople() {
  const box = $("#kisiler"), list = Object.entries(S.names).sort((a, b) => a[0] - b[0]);
  const f = $("#kisi");
  if (f && document.activeElement?.form !== f) f.no.value = freeNo();
  box.innerHTML = list.length ? `<ul class="waiting">${list.map(([no, c]) => `<li><b>${esc(c.name)}</b><small>${esc(no)}</small><button type="button" class="quiet" data-ren="${esc(no)}">Adı düzelt</button><button type="button" class="quiet" data-rm="${esc(no)}">Sil</button></li>`).join("")}</ul>` : `<p class="empty">Henüz yarışmacı yok. Yukarıdan tek tek veya topluca ekleyin.</p>`;
  box.querySelectorAll("[data-ren]").forEach(b => (b.onclick = () => {
    const no = b.dataset.ren;
    dialog(`<h2>Adı düzelt</h2><label>Ad soyad<input name="name" value="${esc(S.names[no].name)}" required maxlength="80"></label><div class="actions"><button type="button" class="quiet" data-close>Vazgeç</button><button class="primary">Adı kaydet</button></div>`, d => {
      const name = d.get("name").trim();
      if (!name) return "İsim boş olamaz.";
      write({ yarismacilar: [[["list", no, "name"], name]] }, "Ad kaydedildi.");
    });
  }));
  box.querySelectorAll("[data-rm]").forEach(b => (b.onclick = async () => {
    const no = b.dataset.rm, name = S.names[no].name;
    if (allRounds().some(r => !S.ready[`sonuc_${r.id}`])) return toast("Sonuçlar hâlâ yükleniyor. Birazdan yeniden deneyin.", true);
    const used = allRounds().filter(r => S.results[r.id]?.[no] || r.players?.includes(+no));
    if (used.length) return toast(`${name} silinemez, şu turlarda kaydı var: ${used.map(r => roundTitle(S.rounds, r)).join("; ")}.`, true);
    if (await ask("Yarışmacıyı sil", `${name} listeden silinecek.`, "Yarışmacıyı sil")) write({ yarismacilar: [[["list", no], undefined]] }, `${name} silindi.`);
  }));
}

/* ---------- bilgiler ---------- */
function infoTab(el) {
  const i = S.info;
  el.innerHTML = `<form class="info" id="bilgi"><label>Yarışma adı<input name="name" value="${esc(i.name || "Rubik Küp Yarışması 2026")}" required maxlength="80"></label>
    <label>Tarih<input type="date" name="date" value="${esc(i.date)}"></label><label>Yer<input name="venue" value="${esc(i.venue)}" maxlength="120"></label>
    <label>Duyuru<textarea name="notice" rows="3" maxlength="300">${esc(i.notice)}</textarea></label><p class="hint">Duyuru bütün sayfaların üstünde görünür. Kaldırmak için boş bırakıp kaydedin.</p>
    <button class="primary">Bilgileri kaydet</button></form>`;
  $("#bilgi").onsubmit = e => {
    e.preventDefault();
    const d = new FormData(e.target);
    write({ genel: ["name", "date", "venue", "notice"].map(k => [[k], d.get(k).trim()]) }, "Bilgiler kaydedildi.");
  };
}
