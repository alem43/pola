// End-to-end check against a running server: node scripts/smoke.mjs [baseUrl]
// Covers the edge cases from the MVP spec. Creates real data, so point it at a dev database.
import assert from "node:assert/strict";

const BASE = process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:3000";
let passed = 0;

async function call(method, path, body, headers = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: body !== undefined ? { "content-type": "application/json", ...headers } : headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function check(name, fn) {
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const today = new Date().toISOString().slice(0, 10);

const { data: created, status } = await call("POST", "/api/groups", { name: "Ski weekend", baseCurrency: "EUR", members: ["Ana", "Marko", "Lejla", "Emir"] });
assert.equal(status, 201, JSON.stringify(created));
const { token, memberIds } = created;
const [ana, marko, lejla, emir] = memberIds;
const g = `/api/g/${token}`;
const state = async () => (await call("GET", g)).data;
const expense = (o) => ({ actorId: ana, type: "expense", currency: "EUR", date: today, ...o });

console.log(`group ${token}`);

await check("landing example: four expenses, three transfers", async () => {
  for (const [title, amountMinor, paidBy] of [["Chalet", 48000, ana], ["Lift passes", 31200, marko], ["Groceries", 8640, lejla], ["Ćevapi and beer", 6480, emir]]) {
    const r = await call("POST", `${g}/expenses`, expense({ title, amountMinor, paidBy, split: { mode: "equal", memberIds } }));
    assert.equal(r.status, 201, JSON.stringify(r.data));
  }
  const s = await state();
  assert.equal(sum(s.balances), 0);
  assert.deepEqual(s.transfers, [
    { from: emir, to: ana, amountMinor: 17100 },
    { from: lejla, to: marko, amountMinor: 7620 },
    { from: lejla, to: ana, amountMinor: 7320 },
  ]);
});

await check("10.00 / 3 -> 3.34, 3.33, 3.33", async () => {
  const r = await call("POST", `${g}/expenses`, expense({ title: "Coffee", amountMinor: 1000, paidBy: ana, split: { mode: "equal", memberIds: [lejla, ana, marko] } }));
  const e = (await state()).expenses.find((x) => x.id === r.data.id);
  assert.deepEqual([e.shares[ana], e.shares[marko], e.shares[lejla]], [334, 333, 333]);
});

await check("0.01 split three ways -> 0.01, 0, 0", async () => {
  const r = await call("POST", `${g}/expenses`, expense({ title: "Gum", amountMinor: 1, paidBy: ana, split: { mode: "equal", memberIds: [ana, marko, lejla] } }));
  const e = (await state()).expenses.find((x) => x.id === r.data.id);
  assert.deepEqual([e.shares[ana], e.shares[marko], e.shares[lejla]], [1, 0, 0]);
});

await check("JPY expense in a EUR group", async () => {
  const r = await call("POST", `${g}/expenses`, expense({ title: "Ramen", amountMinor: 1000, currency: "JPY", fxRate: "0.0062", paidBy: marko, split: { mode: "equal", memberIds } }));
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const e = (await state()).expenses.find((x) => x.id === r.data.id);
  assert.equal(e.amountBaseMinor, 620);
  assert.equal(sum(e.shares), 620);
  assert.equal(sum(e.sharesOriginal), 1000);
  assert.equal((await state()).expenses.find((x) => x.currency === "EUR").sharesOriginal, undefined);
});

await check("BAM uses the fixed peg", async () => {
  const fx = await call("GET", `/api/fx?from=BAM&to=EUR&date=${today}`);
  assert.equal(fx.data.source, "peg");
  const r = await call("POST", `${g}/expenses`, expense({ title: "Fuel", amountMinor: 19558, currency: "BAM", fxRate: fx.data.rate, paidBy: emir, split: { mode: "equal", memberIds } }));
  const e = (await state()).expenses.find((x) => x.id === r.data.id);
  assert.equal(e.amountBaseMinor, 10000);
});

await check("foreign currency without a rate is rejected, manual RSD rate works", async () => {
  const bad = await call("POST", `${g}/expenses`, expense({ title: "Burek", amountMinor: 50000, currency: "RSD", paidBy: lejla, split: { mode: "equal", memberIds } }));
  assert.equal(bad.status, 400);
  const ok = await call("POST", `${g}/expenses`, expense({ title: "Burek", amountMinor: 50000, currency: "RSD", fxRate: "0.0085", paidBy: lejla, split: { mode: "equal", memberIds } }));
  assert.equal(ok.status, 201);
});

await check("exact split must add up", async () => {
  const r = await call("POST", `${g}/expenses`, expense({ title: "Tickets", amountMinor: 1000, paidBy: ana, split: { mode: "exact", amounts: [{ memberId: ana, amountMinor: 500 }, { memberId: marko, amountMinor: 400 }] } }));
  assert.equal(r.status, 400);
});

await check("shares split with weights", async () => {
  const r = await call("POST", `${g}/expenses`, expense({ title: "Wine", amountMinor: 900, paidBy: ana, split: { mode: "shares", weights: [{ memberId: ana, weight: "2" }, { memberId: marko, weight: "1" }] } }));
  const e = (await state()).expenses.find((x) => x.id === r.data.id);
  assert.deepEqual([e.shares[ana], e.shares[marko]], [600, 300]);
});

await check("items split with extras", async () => {
  const r = await call("POST", `${g}/expenses`, expense({
    title: "Dinner", amountMinor: 4400, paidBy: marko,
    split: { mode: "items", extrasMinor: 400, items: [
      { name: "Pizza", qty: 1, priceMinor: 1200, memberIds: [ana] },
      { name: "Pasta", qty: 1, priceMinor: 800, memberIds: [marko] },
      { name: "Wine", qty: 1, priceMinor: 2000, memberIds: [ana, marko] },
    ] },
  }));
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const e = (await state()).expenses.find((x) => x.id === r.data.id);
  assert.deepEqual([e.shares[ana], e.shares[marko]], [2420, 1980]);
  assert.equal(e.items.length, 3);
});

await check("editing the amount recomputes shares", async () => {
  const s = await state();
  const coffee = s.expenses.find((x) => x.title === "Coffee");
  const r = await call("PATCH", `${g}/expenses/${coffee.id}`, expense({ title: "Coffee", amountMinor: 1200, paidBy: ana, split: { mode: "equal", memberIds: [ana, marko, lejla] } }));
  assert.equal(r.status, 200);
  const e = (await state()).expenses.find((x) => x.id === coffee.id);
  assert.deepEqual([e.shares[ana], e.shares[marko], e.shares[lejla]], [400, 400, 400]);
});

await check("delete and restore move balances back and forth", async () => {
  const before = await state();
  const chalet = before.expenses.find((x) => x.title === "Chalet");
  assert.equal((await call("DELETE", `${g}/expenses/${chalet.id}?actor=${ana}`)).status, 200);
  const mid = await state();
  assert.equal(mid.balances[ana], before.balances[ana] - 48000 + 12000);
  assert.equal(sum(mid.balances), 0);
  assert.equal((await call("POST", `${g}/expenses/${chalet.id}/restore`, { actorId: ana })).status, 200);
  assert.deepEqual((await state()).balances, before.balances);
});

await check("can't remove someone with a balance", async () => {
  const r = await call("PATCH", `${g}/members/${emir}`, { archived: true, actorId: ana });
  assert.equal(r.status, 409);
});

await check("rename shows up everywhere and in the log", async () => {
  assert.equal((await call("PATCH", `${g}/members/${lejla}`, { name: "Lejla H.", actorId: ana })).status, 200);
  const s = await state();
  assert.equal(s.members.find((m) => m.id === lejla).name, "Lejla H.");
  const log = await call("GET", `${g}/activity`);
  assert.ok(log.data.entries.some((a) => a.action === "member.rename" && a.payload.to === "Lejla H."));
});

await check("duplicate names are refused", async () => {
  const r = await call("POST", `${g}/members`, { name: "ana", actorId: ana });
  assert.equal(r.status, 409);
});

await check("settlement reduces the debt", async () => {
  const before = (await state()).balances[emir];
  const r = await call("POST", `${g}/expenses`, { actorId: emir, type: "settlement", title: "Payment", amountMinor: 5000, currency: "EUR", paidBy: emir, date: today, split: { mode: "exact", amounts: [{ memberId: ana, amountMinor: 5000 }] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal((await state()).balances[emir], before + 5000);
  const self = await call("POST", `${g}/expenses`, { type: "settlement", title: "Payment", amountMinor: 100, currency: "EUR", paidBy: emir, date: today, split: { mode: "exact", amounts: [{ memberId: emir, amountMinor: 100 }] } });
  assert.equal(self.status, 400);
});

await check("zero, negative, fractional and huge amounts are rejected", async () => {
  for (const amountMinor of [0, -100, 10.5, 1e13]) {
    const r = await call("POST", `${g}/expenses`, expense({ title: "Bad", amountMinor, paidBy: ana, split: { mode: "equal", memberIds } }));
    assert.equal(r.status, 400, `amount ${amountMinor}`);
  }
});

await check("someone from another group can't be used", async () => {
  const other = (await call("POST", "/api/groups", { name: "Other", baseCurrency: "EUR", members: ["Zed"] })).data;
  const r = await call("POST", `${g}/expenses`, expense({ title: "Sneaky", amountMinor: 100, paidBy: other.memberIds[0], split: { mode: "equal", memberIds } }));
  assert.equal(r.status, 400);
});

await check("single-member group has no transfers", async () => {
  const solo = (await call("POST", "/api/groups", { name: "Solo", baseCurrency: "EUR", members: ["Me"] })).data;
  await call("POST", `/api/g/${solo.token}/expenses`, { title: "Lunch", amountMinor: 1500, currency: "EUR", paidBy: solo.memberIds[0], date: today, split: { mode: "equal", memberIds: solo.memberIds } });
  const s = (await call("GET", `/api/g/${solo.token}`)).data;
  assert.deepEqual(s.transfers, []);
});

await check("bad input is handled cleanly", async () => {
  assert.equal((await call("GET", "/api/g/not-a-real-token-xxxx")).status, 404);
  assert.equal((await call("GET", "/api/g/AAAAAAAAAAAAAAAAAAAAA")).status, 404);
  assert.equal((await call("POST", `${g}/expenses`, "{not json")).status, 400);
  assert.equal((await call("POST", `${g}/expenses`, "x", { "content-type": "text/plain" })).status, 415);
  assert.equal((await call("POST", "/api/groups", { name: "", baseCurrency: "EUR", members: ["A"] })).status, 400);
  assert.equal((await call("POST", "/api/groups", { name: "X", baseCurrency: "XYZ", members: ["A"] })).status, 400);
  const r = await call("POST", `${g}/expenses`, expense({ title: "<script>alert(1)</script>", amountMinor: 100, paidBy: ana, split: { mode: "equal", memberIds: [ana] } }));
  assert.equal(r.status, 201);
});

await check("receipt scan needs a pass", async () => {
  const form = new FormData();
  form.append("image", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), "r.jpg");
  const res = await fetch(`${BASE}${g}/receipt`, { method: "POST", body: form });
  assert.equal(res.status, 402);
});

await check("balances always sum to zero", async () => {
  const s = await state();
  assert.equal(sum(s.balances), 0);
  for (const e of s.expenses) assert.equal(sum(e.shares), e.amountBaseMinor, e.title);
});

console.log(`\n${passed} checks passed`);
