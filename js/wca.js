// WCA kuralları (1 Nisan 2026 sürümü). Süreler santisaniye cinsinden tam sayıdır.
export const DNF = -1, DNS = -2, NONE = 0;

const ao5 = { formats: ["a"], cutoff: 2 }, mo3 = { formats: ["m"], cutoff: 1 };
export const EVENTS = [
  { id: "333", name: "3x3x3 Küp", short: "3x3", ...ao5 },
  { id: "222", name: "2x2x2 Küp", short: "2x2", ...ao5 },
  { id: "444", name: "4x4x4 Küp", short: "4x4", ...ao5 },
  { id: "555", name: "5x5x5 Küp", short: "5x5", ...ao5 },
  { id: "666", name: "6x6x6 Küp", short: "6x6", ...mo3 },
  { id: "777", name: "7x7x7 Küp", short: "7x7", ...mo3 },
  { id: "333oh", name: "3x3x3 Tek El", short: "Tek el", ...ao5 },
  { id: "333bf", name: "3x3x3 Gözü Kapalı", short: "3x3 göz kapalı", formats: ["5"], cutoff: 0 },
  { id: "444bf", name: "4x4x4 Gözü Kapalı", short: "4x4 göz kapalı", formats: ["3"], cutoff: 0 },
  { id: "555bf", name: "5x5x5 Gözü Kapalı", short: "5x5 göz kapalı", formats: ["3"], cutoff: 0 },
  { id: "clock", name: "Clock", short: "Clock", ...ao5 },
  { id: "minx", name: "Megaminx", short: "Megaminx", ...ao5 },
  { id: "pyram", name: "Pyraminx", short: "Pyraminx", ...ao5 },
  { id: "skewb", name: "Skewb", short: "Skewb", ...ao5 },
  { id: "sq1", name: "Square-1", short: "Square-1", ...ao5 },
  { id: "fto", name: "FTO", short: "FTO", ...ao5, unofficial: true },
];
export const eventOf = id => EVENTS.find(e => e.id === id) || { id, name: id, short: id, ...ao5 };

export const FORMATS = {
  a: { n: 5, avg: true, name: "Ortalama (Ao5)", avgName: "Ortalama" },
  m: { n: 3, avg: true, name: "Ortalama (Mo3)", avgName: "Ortalama" },
  3: { n: 3, avg: false, name: "En iyi (Bo3)" },
  5: { n: 5, avg: false, name: "En iyi (Bo5)" },
};

export function format(v) {
  if (v === DNF) return "DNF";
  if (v === DNS) return "DNS";
  if (!v) return "";
  const s = Math.floor(v / 100), cs = String(v % 100).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
  if (v >= 60000) { // 9f2: 10 dakika ve üstü tam saniye
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
  }
  return s >= 60 ? `${Math.floor(s / 60)}:${ss}.${cs}` : `${s}.${cs}`;
}

// Tuşlanan rakamlar: "2985" → 29.85, "21428" → 2:14.28. D veya / → DNF, S veya * → DNS.
export function typed(raw) {
  const t = String(raw).toUpperCase();
  if (/[D/]/.test(t)) return "DNF";
  if (/[S*]/.test(t)) return "DNS";
  const d = t.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7);
  if (!d) return "";
  const p = d.padStart(3, "0"), cs = p.slice(-2), rest = p.slice(0, -2);
  if (rest.length <= 2) return `${rest}.${cs}`;
  if (rest.length <= 4) return `${rest.slice(0, -2)}:${rest.slice(-2)}.${cs}`;
  return `${rest.slice(0, -4)}:${rest.slice(-4, -2)}:${rest.slice(-2)}.${cs}`;
}

// Metni süreye çevirir. Boşsa 0, geçersizse null.
export function parse(text) {
  const t = String(text ?? "").trim().toUpperCase().replace(",", ".");
  if (!t || t === "-") return NONE;
  if (t === "DNF") return DNF;
  if (t === "DNS") return DNS;
  const m = t.match(/^(?:(?:(\d+):)?(\d+):)?(\d+)(?:\.(\d{1,2}))?$/);
  if (!m) return null;
  const [, h, min, sec, cs] = m;
  if (min !== undefined && +sec >= 60) return null;
  if (h !== undefined && +min >= 60) return null;
  const v = ((+(h || 0)) * 3600 + (+(min || 0)) * 60 + +sec) * 100 + +(cs || "0").padEnd(2, "0");
  return v >= 60000 ? Math.floor(v / 100) * 100 : v; // 9f2: saniyeye kes
}

export const fill = (attempts, f) => Array.from({ length: FORMATS[f].n }, (_, i) => attempts?.[i] || NONE);

export function best(attempts) {
  const ok = attempts.filter(a => a > 0);
  if (ok.length) return Math.min(...ok);
  return attempts.includes(DNF) ? DNF : attempts.includes(DNS) ? DNS : NONE;
}

const worth = a => (a > 0 ? a : Infinity);

// Ao5'te sayılmayan iki çözümün sırası: [en iyi, en kötü]
export function dropped(attempts, f) {
  if (f !== "a" || attempts.length < 5 || attempts.includes(NONE)) return [];
  const o = attempts.map((a, i) => i).sort((x, y) => {
    const a = worth(attempts[x]), b = worth(attempts[y]);
    return a === b ? x - y : a - b;
  });
  return [o[0], o[4]];
}

export function average(attempts, f) {
  if (!FORMATS[f].avg) return NONE;
  const a = fill(attempts, f);
  if (a.includes(NONE)) return NONE;
  const drop = dropped(a, f), counted = a.filter((_, i) => !drop.includes(i));
  if (counted.some(x => x < 0)) return DNF; // 9f9, 9f11
  const mean = counted.reduce((s, x) => s + x, 0) / counted.length;
  return mean > 60000 ? Math.round(mean / 100) * 100 : Math.round(mean); // 9f1, 9f2
}

// Baraj: ilk N denemeden en az biri barajdan kesin olarak iyi olmalı (9g)
export function meetsCutoff(attempts, cutoff) {
  return !cutoff || attempts.slice(0, cutoff.attempts).some(a => a > 0 && a < cutoff.time);
}
export function allowedAttempts(attempts, round) {
  const n = FORMATS[round.format].n;
  if (!round.cutoff) return n;
  const phase = attempts.slice(0, round.cutoff.attempts);
  return phase.length === round.cutoff.attempts && !phase.includes(NONE) && !meetsCutoff(attempts, round.cutoff)
    ? round.cutoff.attempts : n;
}

// Süre sınırına ulaşan çözüm DNF olur (A1a4); toplam sınırda sonrakiler DNS olur (A1a2)
export function applyLimit(attempts, limit) {
  if (!limit) return [...attempts];
  if (!limit.cumulative) return attempts.map(a => (a > 0 && a >= limit.time ? DNF : a));
  let total = 0, over = false;
  return attempts.map(a => {
    if (over) return a === NONE ? NONE : DNS;
    if (a > 0) { total += a; if (total >= limit.time) { over = true; return DNF; } }
    return a;
  });
}

// Sıralama (9f6, 9f13–9f15). entries: { no: {attempts} }
export function rank(entries, f) {
  const rows = Object.entries(entries || {}).map(([no, e]) => {
    const attempts = fill(e.attempts, f);
    return { no: +no, attempts, best: best(attempts), average: average(attempts, f), at: e.at || 0 };
  }).filter(r => r.attempts.some(a => a !== NONE));
  const key = r => (FORMATS[f].avg ? [worth(r.average), worth(r.best)] : [worth(r.best), 0]);
  // 9f5a: yalnızca DNS olan yarışmacının sonucu yok sayılır
  const noResult = r => r.attempts.every(a => a === DNS || a === NONE);
  const cmp = (a, b) => {
    if (noResult(a) !== noResult(b)) return noResult(a) ? 1 : -1;
    const x = key(a), y = key(b);
    return (x[0] === y[0] ? 0 : x[0] - y[0]) || (x[1] === y[1] ? 0 : x[1] - y[1]);
  };
  rows.sort((a, b) => cmp(a, b) || a.no - b.no);
  rows.forEach((r, i) => {
    r.rank = noResult(r) ? null : i && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

// Üst tura çıkanların numaraları. advance: {type: "rank"|"percent"|"result", value}
export function advancing(rows, round) {
  const adv = round.advance;
  if (!adv) return [];
  const ranked = rows.filter(r => r.rank);
  const max = Math.floor(ranked.length * 0.75); // 9p1
  const main = r => (FORMATS[round.format].avg ? r.average : r.best);
  const want = adv.type === "percent" ? Math.floor(ranked.length * Math.min(adv.value, 75) / 100) : adv.value;
  let out = ranked.filter(r => r.best > 0 && // 9p4
    (adv.type === "result" ? main(r) > 0 && main(r) < adv.value : r.rank <= want));
  // %75 aşılırsa sınırdaki eşit derecelilerin tamamı elenir; eşitler birbirinden ayrılmaz
  while (out.length > max) {
    const last = out[out.length - 1].rank;
    out = out.filter(r => r.rank !== last);
  }
  return out.map(r => r.no);
}

// 9m: bu turdan sonra en fazla kaç tur yapılabilir
export const maxLaterRounds = n => (n <= 7 ? 0 : n <= 15 ? 1 : n <= 99 ? 2 : 3);
