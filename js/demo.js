// Örnek veri: isimler ve süreler uydurmadır.
import { rank, advancing } from "./wca.js";

export function demoData() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const first = "Deniz Ege Mira Kaan Elif Çınar Defne Umut Işıl Rüzgar Ada Toprak Nehir Barış Duru Ozan Lale Poyraz İdil Sarp Asya Tuna Ekin Doruk".split(" ");
  const last = "Örnekoğlu Denemeci Sınayan Taslak Numune Modelci".split(" ");
  const list = Object.fromEntries(first.map((n, i) => [i + 1, { name: `${n} ${last[i % last.length]}` }]));
  const skill = first.map(() => 0.75 + rnd() * 1.5);
  const now = Date.now();
  const solve = (no, base) => (rnd() < 0.03 ? -1 : Math.round(base * skill[no - 1] * (0.86 + rnd() * 0.34)));
  const make = (players, base, n = 5) => Object.fromEntries(players.map((no, i) =>
    [no, { attempts: Array.from({ length: n }, () => solve(no, base)), at: now - (players.length - i) * 60000 }]));
  const all = first.map((_, i) => i + 1);
  const limit = { time: 60000 };
  const r = (event, no, status, advance = null, extra = {}) =>
    ({ event, no, format: "a", status, advance, limit, cutoff: null, start: "", ...extra });

  const rounds = {
    "333-r1": r("333", 1, "done", { type: "rank", value: 16 }),
    "333-r2": r("333", 2, "open", { type: "rank", value: 8 }),
    "333-r3": r("333", 3, "wait"),
    "222-r1": r("222", 1, "done"),
    "444-r1": r("444", 1, "wait", null, { cutoff: { attempts: 2, time: 9000 } }),
    "pyram-r1": r("pyram", 1, "done"),
    "skewb-r1": r("skewb", 1, "open"),
    "333oh-r1": r("333oh", 1, "wait"),
    "sq1-r1": r("sq1", 1, "wait"),
    "fto-r1": r("fto", 1, "wait"),
  };
  const r1 = make(all, 1050);
  rounds["333-r2"].players = advancing(rank(r1, "a"), rounds["333-r1"]);
  const r2 = make(rounds["333-r2"].players.slice(0, 13), 1010);
  const lastKey = rounds["333-r2"].players[12];
  r2[lastKey].attempts = [r2[lastKey].attempts[0], r2[lastKey].attempts[1], 0, 0, 0];
  return {
    genel: { name: "Rubik Küp Yarışması 2026", date: "", venue: "", notice: "" },
    yarismacilar: { list },
    turlar: { rounds },
    "sonuc_333-r1": { entries: r1 },
    "sonuc_333-r2": { entries: r2 },
    "sonuc_222-r1": { entries: make(all.slice(2, 20), 320) },
    "sonuc_pyram-r1": { entries: make(all.slice(5, 19), 480) },
    "sonuc_skewb-r1": { entries: make(all.slice(0, 7), 560) },
  };
}
