import test from "node:test";
import assert from "node:assert/strict";
import * as w from "../js/wca.js";
const eq = assert.deepEqual;

test("tuşlama ve biçim", () => {
  eq(["5", "2985", "21428", "d", "/", "s", "*", ""].map(w.typed), ["0.05", "29.85", "2:14.28", "DNF", "DNF", "DNS", "DNS", ""]);
  eq(["29.85", "2:14.28", "DNF", "", "1:70.00", "abc", "12,5"].map(w.parse), [2985, 13428, -1, 0, null, null, 1250]);
  eq(w.parse("10:30.99"), 63000);
  eq([2985, 13428, 63000, 6005, 366100 , -1, -2, 0].map(w.format), ["29.85", "2:14.28", "10:30", "1:00.05", "1:01:01", "DNF", "DNS", ""]);
  for (const v of [1, 99, 100, 5999, 6000, 59999, 60000, 359900, 360000]) eq(w.parse(w.format(v)), v);
});
test("ortalamalar", () => {
  eq(w.average([1000, 1100, 1200, 1300, 1400], "a"), 1200);
  eq(w.average([1000, 1000, 1001, 1001, 1400], "a"), 1001);
  eq(w.average([1000, 1100, 1200, 1300, -1], "a"), 1200);
  eq(w.average([1000, 1100, 1200, -2, -1], "a"), -1);
  eq(w.average([1000, 1100, 1200, 0, 0], "a"), 0);
  eq(w.average([1000, 1100, -1], "m"), -1);
  eq(w.average([60000, 60100, 60100], "m"), 60100);
  eq(w.average([1000, 1100, 1200], "3"), 0);
  eq(w.dropped([1200, 1000, 1000, 1200, 1100], "a"), [1, 3]);
});
test("sıralama ve eşitlik", () => {
  const r = w.rank({
    1: { attempts: [1000, 1100, 1200, 1300, 1400] }, 2: { attempts: [900, 1100, 1200, 1300, 1400] },
    3: { attempts: [1000, 1100, 1200, 1300, 1500] }, 4: { attempts: [-1, -1, 800, 900, 900] },
    5: { attempts: [-2, -2, -2, -2, -2] }, 6: { attempts: [-1, -1, -1, -1, -1] }, 7: { attempts: [700, 0, 0, 0, 0] },
  }, "a");
  eq(r.map(x => [x.no, x.rank]), [[2, 1], [1, 2], [3, 2], [7, 4], [4, 5], [6, 6], [5, null]]);
});
const field = list => w.rank(Object.fromEntries(list.map((t, i) => [i + 1, { attempts: Array(5).fill(t) }])), "a");
test("tur atlama", () => {
  const adv = (l, advance) => w.advancing(field(l), { format: "a", advance });
  eq(adv([1, 2, 3, 4, 5, 6, 7, 8], { type: "rank", value: 4 }), [1, 2, 3, 4]);
  eq(adv([1, 2, 3, 4], { type: "rank", value: 4 }), [1, 2, 3]);
  eq(adv([1, 2, 3, 3, 5, 6, 7, 8], { type: "rank", value: 3 }), [1, 2, 3, 4]);
  eq(adv([1, 2, 2, 2], { type: "rank", value: 3 }), [1]);
  eq(adv([1, -1, -1, -1], { type: "rank", value: 3 }), [1]);
  eq(adv([10, 20, 30, 40], { type: "result", value: 20 }), [1]);
  eq(adv([1, 2, 3, 4, 5, 6, 7, 8], { type: "percent", value: 50 }), [1, 2, 3, 4]);
});
test("baraj ve süre sınırı", () => {
  const round = { format: "a", cutoff: { attempts: 2, time: 1500 } };
  eq(w.allowedAttempts([1500, 1600, 0, 0, 0], round), 2);
  eq(w.allowedAttempts([1499, 1600, 0, 0, 0], round), 5);
  eq(w.allowedAttempts([1600, 0, 0, 0, 0], round), 5);
  eq(w.applyLimit([59999, 60000], { time: 60000 }), [59999, -1]);
  eq(w.applyLimit([3000, 3000, 500, 0], { time: 6000, cumulative: true }), [3000, -1, -2, 0]);
});
