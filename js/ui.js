import { FORMATS, eventOf, format, dropped, advancing } from "./wca.js";

export const $ = (s, el = document) => el.querySelector(s);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const low = s => String(s ?? "").toLocaleLowerCase("tr");

export const icon = id => `<span class="cubing-icon event-${esc(id)}" aria-hidden="true"></span>`;
export const STATUS = { wait: "Başlamadı", open: "Canlı", done: "Bitti" };
export const badge = s => `<span class="status ${esc(s)}">${STATUS[s] || ""}</span>`;

export const roundsOf = (rounds, event) =>
  Object.entries(rounds).filter(([, r]) => r.event === event).map(([id, r]) => ({ id, ...r })).sort((a, b) => a.no - b.no);
export const roundName = (rounds, r) =>
  r.no >= Math.max(...roundsOf(rounds, r.event).map(x => x.no)) ? "Final" : `${r.no}. tur`;
export const roundTitle = (rounds, r) => `${eventOf(r.event).name}, ${roundName(rounds, r)}`;

export const when = s => {
  const d = s && new Date(s);
  return d && !isNaN(d) ? d.toLocaleString("tr-TR", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
};
export const day = s => {
  const d = s && new Date(`${s}T12:00`);
  return d && !isNaN(d) ? d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) : "";
};

export function advanceText(r, isFinal) {
  if (isFinal || !r.advance) return "";
  const { type, value } = r.advance;
  return type === "rank" ? `İlk ${value} üst tura çıkar` : type === "percent" ? `İlk %${value} üst tura çıkar` : `${format(value)} altı üst tura çıkar`;
}
export const rulesText = (r, isFinal) => [
  FORMATS[r.format].name,
  r.limit && `Süre sınırı ${format(r.limit.time)}${r.limit.cumulative ? " (toplam)" : ""}`,
  r.cutoff && `Baraj: ilk ${r.cutoff.attempts} denemede ${format(r.cutoff.time)} altı`,
  advanceText(r, isFinal),
].filter(Boolean);

// Çözüm dağılımı: turdaki tüm süreler ortak eksende
function scale(rows) {
  const all = rows.flatMap(r => r.attempts.filter(a => a > 0)).sort((a, b) => a - b);
  if (all.length < 2) return null;
  const min = all[0], max = Math.max(all[Math.floor((all.length - 1) * 0.95)], min + 1);
  return { min, max, x: v => Math.min(100, ((v - min) / (max - min)) * 100).toFixed(1) };
}
function strip(r, sc, f) {
  if (!sc) return "";
  const drop = dropped(r.attempts, f);
  const dots = r.attempts.map((a, i) => (a > 0 ? `<i class="${drop.includes(i) ? "out" : ""}" style="left:${sc.x(a)}%"></i>` : "")).join("");
  return `<span class="strip" aria-hidden="true"><span>${r.average > 0 ? `<b style="left:${sc.x(r.average)}%"></b>` : ""}${dots}</span></span>`;
}

// opt: { limit, admin, isFinal }
export function resultTable(rows, round, names, opt = {}) {
  if (!rows.length) return `<p class="empty">Bu turda henüz sonuç yok. İlk süre girildiğinde burada görünecek.</p>`;
  const f = round.format, F = FORMATS[f], sc = scale(rows);
  const up = new Set(opt.isFinal ? rows.filter(r => r.rank <= 3 && r.best > 0).map(r => r.no) : advancing(rows, round));
  const shown = opt.limit ? rows.slice(0, opt.limit) : rows;
  const cell = (r, i, drop) => {
    const a = r.attempts[i], t = format(a);
    return `<td class="num att">${t ? (drop.includes(i) ? `<span class="paren">(${t})</span>` : t) : ""}</td>`;
  };
  return `<table class="results ${F.avg ? "" : "noavg"}">
  <thead><tr><th class="num rk">Sıra</th><th class="nm">Yarışmacı</th>
  ${Array.from({ length: F.n }, (_, i) => `<th class="num att">${i + 1}</th>`).join("")}
  ${F.avg ? `<th class="num avg">${F.avgName}</th>` : ""}<th class="num bst">En iyi</th>
  ${opt.admin ? "" : `<th class="dist">${sc ? `<span class="axis"><span>${format(sc.min)}</span><span>Çözüm dağılımı</span><span>${format(sc.max)}+</span></span>` : ""}</th>`}</tr></thead>
  <tbody>${shown.map(r => {
    const drop = dropped(r.attempts, f), name = esc(names[r.no]?.name || `Yarışmacı ${r.no}`);
    return `<tr class="${up.has(r.no) ? "up" : ""}" data-no="${r.no}" data-q="${esc(low(names[r.no]?.name))} ${r.no}">
    <td class="num rk">${r.rank ?? ""}</td>
    <td class="nm">${opt.admin ? `<button type="button" class="link" data-edit="${r.no}">${name}</button>` : `<a href="#yarismaci-${r.no}">${name}</a>`}<small>${r.no}</small></td>
    ${r.attempts.map((_, i) => cell(r, i, drop)).join("")}
    ${F.avg ? `<td class="num avg">${format(r.average)}</td>` : ""}
    <td class="num bst">${format(r.best)}</td>
    ${opt.admin ? "" : `<td class="dist">${strip(r, sc, f)}</td>`}</tr>`;
  }).join("")}</tbody></table>`;
}

export function toast(text, bad) {
  const box = $("#bildirim"), p = document.createElement("p");
  p.textContent = text;
  if (bad) p.className = "bad";
  box.append(p);
  setTimeout(() => p.remove(), bad ? 7000 : 3000);
}

// Form penceresi. onSubmit(FormData) hata metni döndürürse pencere açık kalır.
export function dialog(html, onSubmit) {
  const d = $("#pencere");
  d.innerHTML = `<form method="dialog">${html}<p class="error" role="alert"></p></form>`;
  const form = $("form", d);
  form.onsubmit = e => {
    e.preventDefault();
    const err = onSubmit?.(new FormData(form));
    if (typeof err === "string") $(".error", d).textContent = err; else d.close();
  };
  $("[data-close]", d)?.addEventListener("click", () => d.close());
  d.showModal();
  return d;
}
export const ask = (title, text, ok) => new Promise(res => {
  let yes = false;
  const d = dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p>
    <div class="actions"><button type="button" class="quiet" data-close>Vazgeç</button><button class="primary">${esc(ok)}</button></div>`,
  () => { yes = true; });
  d.addEventListener("close", () => res(yes), { once: true });
});
