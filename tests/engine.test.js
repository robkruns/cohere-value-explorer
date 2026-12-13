const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const E = require("../engine.js");
const D = require("../data.js");

const ROOT = path.join(__dirname, "..");
const near = (actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg || ""} expected ${expected}, got ${actual}`);

const defaults = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v.value]));
const ORG = Object.assign(defaults(D.ORG_DEFAULTS), defaults(D.MULTIYEAR_DEFAULTS));
const DEP = Object.assign(
  Object.fromEntries(Object.entries(D.DEPLOYMENT_DEFAULTS).filter(([k]) => k !== "selected").map(([k, v]) => [k, v.value])),
  { selected: "api" },
);
const SUPPORT = D.USE_CASES.find((u) => u.id === "support");
const supportModel = (dep) => ({
  org: ORG,
  deployment: Object.assign({}, DEP, dep),
  cards: [Object.assign({ enabled: true }, SUPPORT)],
  feeBilling: "annual",
});

test("support worked example: saved, value, usage", () => {
  const a = E.computeAnnual(supportModel());
  near(a.hourly, 66.6667, 0.001, "hourly");
  assert.equal(a.cards[0].baseline, 40000);
  assert.equal(a.cards[0].assisted, 16000);
  near(a.hoursSaved, 8000, 1e-9, "saved");
  near(a.value, 400000, 1e-6, "value");
  near(a.queries, 80000, 1e-9, "queries");
  near(a.usageCost, 1600, 1e-9, "usage");
});

test("break-even adoption and realization", () => {
  const a = E.computeAnnual(supportModel());
  near(a.breakEvenAdoption, 0.3765, 0.0001, "break-even adoption");
  near(a.breakEvenRealization, 0.2843, 0.0001, "break-even realization");
});

test("Year-1 benefit is reduced by months to first value", () => {
  const all = E.computeAll(supportModel());
  near(all.my.years[0].benefit, 200000, 1e-6, "Y1 benefit");
  near(all.my.years[0].usage, 800, 1e-9, "Y1 usage");
  near(all.my.years[1].benefit, 360000, 1e-6, "Y2 benefit");
});

test("Vault and Private monthly cost and API breakeven volume", () => {
  assert.equal(E.vaultMonthly(DEP), 8760);
  assert.equal(E.privateMonthly(DEP), 14380);
  near(E.breakevenQueriesPerMonth(E.vaultMonthly(DEP), DEP.costPerQuery), 438000, 1e-6, "breakeven");
  const opts = E.deploymentCosts(DEP, 0);
  near(opts.vault.breakevenQueriesPerMonth, 438000, 1e-6, "table breakeven vault");
  near(opts.private.breakevenQueriesPerMonth, 719000, 1e-6, "table breakeven private");
  assert.equal(opts.vault.fixedInfra, 8760 * 12);
  assert.equal(opts.private.fixedInfra, 14380 * 12);
});

test("fixed infrastructure is paid from month 1 and does not scale with ramp", () => {
  const all = E.computeAll(supportModel({ selected: "vault" }));
  assert.equal(all.usageCost, 0);
  assert.equal(all.fixedInfra, 105120);
  const m1 = all.my.events.find((e) => e.m === 1);
  near(m1.cf, -8760, 1e-9, "month 1 cash flow");
  all.my.years.forEach((y) => assert.equal(y.infra, 105120));
});

test("payback ignores a month that a renewal fee takes back below zero", () => {
  // Year 1 nets +$310K against a $300K signing payment; the $150K Y2 fee at
  // month 12 takes cash negative again, so payback must come later.
  const m = supportModel();
  m.org = Object.assign({}, ORG, { firstMonths: 0, rampY1: 77.9, rampY2: 100, implCost: 150000 });
  const my = E.computeAll(m).my;
  const atM12 = my.monthlyCum.filter((p) => p.m === 12);
  assert.ok(atM12[0].cf > 0 && atM12[1].cf < 0, "setup: month 12 crosses then renews");
  assert.ok(my.paybackMonth > 12, `payback ${my.paybackMonth}`);
});

test("IRR finds a bracketed root even when NPV is positive at 200%", () => {
  const events = [{ m: 0, cf: 100 }, { m: 12, cf: -110 }];
  near(E.irr(events), 0.1, 1e-6, "irr");
  assert.equal(E.irr([{ m: 0, cf: -100 }, { m: 12, cf: 1000 }]), Infinity);
});

test("speed below 1 produces no savings", () => {
  for (const speed of [0, 0.5, 1]) {
    const c = E.computeCard({ volume: 100, hrs: 1, adoption: 50, speed, queriesPerUnit: 1 }, 50, 1);
    assert.equal(c.saved, 0);
    assert.equal(c.value, 0);
  }
});

test("adoption is clamped to 0-100", () => {
  const hi = E.computeCard({ volume: 100, hrs: 1, adoption: 150, speed: 2, queriesPerUnit: 1 }, 50, 1);
  assert.equal(hi.adoption, 100);
  assert.equal(hi.assisted, 100);
  const lo = E.computeCard({ volume: 100, hrs: 1, adoption: -20, speed: 2, queriesPerUnit: 1 }, 50, 1);
  assert.equal(lo.adoption, 0);
  assert.equal(lo.saved, 0);
  assert.equal(lo.queries, 0);
});

test("break-even adoption is null when value <= usage cost", () => {
  assert.equal(E.breakEvenAdoption(0, 150000, 1000, 1000), null);
  assert.equal(E.breakEvenAdoption(0, 150000, 500, 1000), null);
  assert.equal(E.breakEvenAdoption(0, 150000, 0, 0), null);
});

test("fee billing: annual pays the fee upfront, monthly spreads it", () => {
  const annual = E.computeAll(supportModel()).my;
  assert.equal(annual.signing, 300000);
  assert.deepEqual(annual.feeMarks.map((f) => f.label), ["Y2 fee", "Y3 fee"]);
  const monthly = E.computeAll(Object.assign(supportModel(), { feeBilling: "monthly" })).my;
  assert.equal(monthly.signing, 150000);
  assert.equal(monthly.feeMarks.length, 0);
  near(monthly.events.find((e) => e.m === 1).cf, -12500, 1e-9, "month 1 fee");
  near(annual.totalNet, monthly.totalNet, 1e-6, "same undiscounted total");
  for (const my of [annual, monthly]) {
    let cum = -my.signing;
    my.years.forEach((y) => { cum += y.netcf; near(y.cum, cum, 1e-6, `Y${y.t} cum (${my.feeBilling})`); });
  }
  assert.equal(annual.years[0].fee, 0);
  assert.equal(monthly.years[0].fee, 150000);
});

test("adoption sensitivity uses a steady-state year and ignores period", () => {
  const sens = (period) => E.computeAll(Object.assign(supportModel(), { org: Object.assign({}, ORG, { period }) })).sensitivity;
  const s3 = sens(3);
  assert.deepEqual(s3.map((s) => s.scale), [0.25, 0.5, 0.75, 1]);
  near(s3[3].net, 400000 - 1600 - 150000, 1e-6, "100% of modeled");
  near(s3[0].net, (400000 - 1600) * 0.25 - 150000, 1e-6, "25% of modeled");
  assert.deepEqual(sens(1), s3);
});

test("edge cases stay finite", () => {
  const cases = [
    { org: { people: 0 } },
    { cards: [] },
    { card: { adoption: 0 } },
    { card: { speed: 1 } },
    { org: { period: 1 } },
    { org: { firstMonths: 11 } },
    { org: { prodHours: 0 } },
  ];
  for (const c of cases) {
    const m = supportModel();
    m.org = Object.assign({}, ORG, c.org);
    if (c.card) m.cards = [Object.assign({}, m.cards[0], c.card)];
    if (c.cards) m.cards = c.cards;
    const all = E.computeAll(m);
    assert.ok(isFinite(all.net), JSON.stringify(c));
    assert.ok(isFinite(all.my.npv), JSON.stringify(c));
    assert.equal(all.my.years.length, Math.round(m.org.period));
  }
});

test("presets derive from card defaults with rounding and caps", () => {
  for (const u of D.USE_CASES) {
    const con = D.PRESETS.conservative.cards[u.id];
    const agg = D.PRESETS.aggressive.cards[u.id];
    assert.deepEqual(D.PRESETS.expected.cards[u.id], { adoption: u.adoption, speed: u.speed });
    assert.ok(Number.isInteger(con.adoption) && Number.isInteger(agg.adoption));
    assert.ok(con.speed >= 1.5 && Number.isInteger(con.speed * 2) && Number.isInteger(agg.speed * 2));
    assert.ok(agg.adoption <= 80);
  }
});

test("every published field has source and asOf", () => {
  const fields = [
    ...Object.values(D.ORG_DEFAULTS), ...Object.values(D.MULTIYEAR_DEFAULTS),
    ...Object.values(D.DEPLOYMENT_DEFAULTS).filter((v) => typeof v === "object"),
    ...D.USE_CASES, D.CUSTOM_CASE, ...Object.values(D.PRESETS),
  ];
  for (const f of fields) {
    assert.ok(f.basis === "published" || f.basis === "assumption", `basis on ${f.label || f.name}`);
    if (f.basis === "published") assert.ok(f.source && f.asOf, `source/asOf on ${f.label}`);
  }
  for (const [k, ind] of Object.entries(D.INDUSTRIES)) {
    if (ind.example) assert.ok(ind.source, `source on industry ${k}`);
    ind.top.forEach((id) => assert.ok(D.USE_CASES.some((u) => u.id === id), `${k} top ${id}`));
  }
});

test("break-even adoption divides by the Year-3 ramp and matches sensitivity", () => {
  const m = supportModel();
  m.org = Object.assign({}, ORG, { rampY3: 80 });
  const all = E.computeAll(m);
  near(all.breakEvenAdoption, 0.3765 / 0.8, 0.0001, "break-even adoption at 80% ramp");
  const atBe = E.adoptionSensitivity(all, m.org, [all.breakEvenAdoption])[0].net;
  near(atBe, 0, 1e-6, "sensitivity at break-even");
  m.org.rampY3 = 0;
  assert.equal(E.computeAll(m).breakEvenAdoption, null);
});

test("card noteKind values are known", () => {
  const kinds = new Set(["customer", "reference", "capability", "none"]);
  for (const u of D.USE_CASES) assert.ok(kinds.has(u.noteKind), `${u.id}: ${u.noteKind}`);
  assert.equal(D.USE_CASES.find((u) => u.id === "research").noteKind, "reference");
});

test("every card note without a source is the no-metric string", () => {
  for (const u of D.USE_CASES) {
    if (u.source) assert.ok(u.asOf, `asOf on ${u.id}`);
    else assert.equal(u.note, "No published Cohere metric. Use pilot data.", u.id);
  }
  assert.equal(D.USE_CASES.length, 8);
  assert.equal(D.CUSTOM_CASE.id, "custom");
});

test("no template branding, customers or pricing in the repo", () => {
  const exempt = new Set(["SPEC.md", path.join("tests", "engine.test.js")]);
  const forbidden = /Devin|ACU|Cognition|Nubank|Itaú/;
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === ".git" || e.name === "node_modules") return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
  const hits = [];
  for (const file of walk(ROOT)) {
    const rel = path.relative(ROOT, file);
    if (exempt.has(rel)) continue;
    fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      const scrubbed = rel === "README.md" ? line.replace(/devin-value-explorer/g, "") : line;
      if (forbidden.test(scrubbed)) hits.push(`${rel}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(hits, []);
});
