/* Cohere Value Explorer: calculation engine.
   Pure functions, no DOM. Loads as a browser script (window.CohereEngine)
   or as a CommonJS module for `node --test`. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CohereEngine = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const HOURS_PER_MONTH = 730;
  const DEPLOYMENTS = ["api", "vault", "private"];

  const num = (v, d = 0) => {
    const n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : d;
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, num(v)));
  const nonNeg = (v) => Math.max(0, num(v));

  function hourlyRate(annualCost, prodHours) {
    const h = nonNeg(prodHours);
    return h > 0 ? nonNeg(annualCost) / h : null;
  }

  /* SPEC §2.2 */
  function computeCard(card, hourly, realization) {
    const volume = nonNeg(card.volume);
    const hrs = nonNeg(card.hrs);
    const adoption = clamp(card.adoption, 0, 100);
    const speed = Math.max(1, num(card.speed));
    const queriesPerUnit = nonNeg(card.queriesPerUnit);
    const r = clamp(realization, 0, 1);
    const h = hourly === null || hourly === undefined ? 0 : nonNeg(hourly);

    const baseline = volume * hrs;
    const assisted = baseline * adoption / 100;
    const saved = assisted * (1 - 1 / speed);
    const valueAt100 = saved * h;
    const value = valueAt100 * r;
    const queries = volume * adoption / 100 * queriesPerUnit;
    return { volume, hrs, adoption, speed, queriesPerUnit,
             baseline, assisted, saved, value, valueAt100, queries };
  }

  /* SPEC §2.3: monthly fixed-capacity costs and per-query API cost */
  function vaultMonthly(d) {
    return nonNeg(d.instances) * nonNeg(d.hourlyRate) * HOURS_PER_MONTH;
  }
  function privateMonthly(d) {
    return nonNeg(d.gpus) * nonNeg(d.gpuHourly) * HOURS_PER_MONTH + nonNeg(d.opsMonthly);
  }
  function breakevenQueriesPerMonth(monthlyCost, costPerQuery) {
    const c = nonNeg(costPerQuery);
    return c > 0 ? monthlyCost / c : null;
  }

  /* Annual cost of every option for a given yearly query volume. */
  function deploymentCosts(dep, queries) {
    const platformFee = nonNeg(dep.platformFee);
    const costPerQuery = nonNeg(dep.costPerQuery);
    const vm = vaultMonthly(dep);
    const pm = privateMonthly(dep);
    const opt = (usageCost, fixedInfra, monthly) => ({
      usageCost, fixedInfra, monthly, platformFee,
      total: usageCost + fixedInfra + platformFee,
      breakevenQueriesPerMonth: monthly === null ? null : breakevenQueriesPerMonth(monthly, costPerQuery),
    });
    return {
      api: opt(nonNeg(queries) * costPerQuery, 0, null),
      vault: opt(0, vm * 12, vm),
      private: opt(0, pm * 12, pm),
    };
  }

  /* SPEC §2.4 */
  function breakEvenRealization(cohereCost, valueAt100) {
    return valueAt100 > 0 ? cohereCost / valueAt100 : null;
  }
  /* Share of modeled adoption at which the steady-state year (Year 3+ ramp)
     breaks even, matching adoptionSensitivity. rampY3 defaults to 1. */
  function breakEvenAdoption(fixedInfra, platformFee, value, usageCost, rampY3) {
    const r3 = rampY3 === undefined ? 1 : rampY3;
    if (!(value > usageCost) || !(r3 > 0)) return null;
    return (fixedInfra + platformFee) / ((value - usageCost) * r3);
  }

  /* Steady-state annual totals for the enabled cards and chosen deployment. */
  function computeAnnual(model) {
    const org = model.org;
    const dep = model.deployment;
    const selected = DEPLOYMENTS.includes(dep.selected) ? dep.selected : "api";
    const hourly = hourlyRate(org.annualCost, org.prodHours);
    const realization = clamp(org.realizationPct, 0, 100) / 100;
    const cards = (model.cards || []).map((c) => Object.assign({}, c, computeCard(c, hourly, realization)));
    const on = cards.filter((c) => c.enabled !== false);
    const sum = (k) => on.reduce((s, c) => s + c[k], 0);

    const hoursSaved = sum("saved");
    const value = sum("value");
    const valueAt100 = sum("valueAt100");
    const queries = sum("queries");
    const prodHours = nonNeg(org.prodHours);
    const people = nonNeg(org.people);
    const ftes = prodHours > 0 ? hoursSaved / prodHours : null;
    const capacityShare = people > 0 && prodHours > 0 ? hoursSaved / (people * prodHours) : null;

    const options = deploymentCosts(dep, queries);
    const chosen = options[selected];
    const usageCost = chosen.usageCost;
    const fixedInfra = chosen.fixedInfra;
    const platformFee = chosen.platformFee;
    const cohereCost = chosen.total;
    const net = value - cohereCost;
    const roi = cohereCost > 0 ? net / cohereCost : null;
    DEPLOYMENTS.forEach((k) => {
      options[k].net = value - options[k].total;
    });

    return {
      selected, hourly, realization, cards, on, hoursSaved, ftes, capacityShare,
      value, valueAt100, queries, options, usageCost, fixedInfra, platformFee,
      cohereCost, net, roi,
      breakEvenRealization: breakEvenRealization(cohereCost, valueAt100),
      breakEvenAdoption: breakEvenAdoption(fixedInfra, platformFee, value, usageCost, rampFor(3, org)),
    };
  }

  /* ---------------- Multi-year (SPEC §2.5) ---------------- */

  function rampFor(t, org) {
    if (t <= 1) return clamp(org.rampY1, 0, 100) / 100;
    if (t === 2) return clamp(org.rampY2, 0, 100) / 100;
    return clamp(org.rampY3, 0, 100) / 100;
  }
  function growthFactor(t, org) {
    return Math.pow(1 + num(org.growth) / 100, t - 1);
  }

  /* NPV of dated flows {m, cf}; m in months, rate annual. */
  function npvEvents(rate, events) {
    return events.reduce((s, e) => s + e.cf / Math.pow(1 + rate, e.m / 12), 0);
  }

  /* Annualized IRR of dated flows. Infinity if NPV is positive across the
     whole bracket (return above 200%); null if negative across it. */
  function irr(events) {
    const lo = -0.99, hi = 2;
    const flo = npvEvents(lo, events), fhi = npvEvents(hi, events);
    if (!isFinite(flo) || !isFinite(fhi)) return null;
    if (flo > 0 && fhi > 0) return Infinity;
    if (flo * fhi > 0) return null;
    let a = lo, b = hi, fa = flo;
    for (let i = 0; i < 200; i++) {
      const m = (a + b) / 2;
      const fm = npvEvents(m, events);
      if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
    }
    return (a + b) / 2;
  }

  /*
    Timing:
    - At signing (m=0): implementation, plus the Year-1 platform fee when fees
      are billed annually upfront.
    - Annual billing: Year t's fee (t>=2) is paid at month (t-1)*12.
      Monthly billing: fee/12 is paid every month from month 1.
    - Benefit and usage cost start after m0 months; Year 1 is reduced to
      (12 - m0)/12 of the ramped run-rate (the months-to-first-value fix).
    - Fixed infrastructure (Vault / Private) is paid in full from month 1.
    Year rows reconcile with cash: cum[t] = cum[t-1] + netcf[t]. In annual
    billing the Year-1 fee sits in the signing payment, not the Year-1 row.
  */
  function multiYear(annual, org, opts) {
    const feeBilling = (opts && opts.feeBilling) === "monthly" ? "monthly" : "annual";
    const N = Math.round(clamp(org.period || 3, 1, 5));
    const disc = nonNeg(org.discountRate) / 100;
    const m0 = Math.round(clamp(org.firstMonths, 0, 11));
    const impl = nonNeg(org.implCost);
    const fee = annual.platformFee;
    const infraM = annual.fixedInfra / 12;

    const signing = impl + (feeBilling === "annual" ? fee : 0);
    const events = [{ m: 0, cf: -signing, kind: "signing" }];
    const monthlyCum = [{ m: 0, cf: -signing }];
    const feeMarks = [];
    const years = [];
    let cum = -signing;
    let paybackMonth = null;

    for (let t = 1; t <= N; t++) {
      const r = rampFor(t, org);
      const gf = growthFactor(t, org);
      const frac = t === 1 ? (12 - m0) / 12 : 1;
      const benefit = annual.value * r * gf * frac;
      const usage = annual.usageCost * r * gf * frac;
      const infra = annual.fixedInfra;
      const payingMonths = t === 1 ? 12 - m0 : 12;
      const yearFee = feeBilling === "annual" && t === 1 ? 0 : fee;

      if (feeBilling === "annual" && t >= 2) {
        const m = (t - 1) * 12;
        events.push({ m, cf: -fee, kind: "fee" });
        cum -= fee;
        monthlyCum.push({ m, cf: cum });
        feeMarks.push({ m, cf: cum, label: `Y${t} fee` });
      }
      for (let j = 1; j <= 12; j++) {
        const m = (t - 1) * 12 + j;
        const live = !(t === 1 && j <= m0);
        let cf = -infraM;
        if (live && payingMonths > 0) cf += (benefit - usage) / payingMonths;
        if (feeBilling === "monthly") cf -= fee / 12;
        events.push({ m, cf, kind: "op" });
        cum += cf;
        monthlyCum.push({ m, cf: cum });
      }
      const cost = usage + infra + yearFee;
      years.push({ t, ramp: r, benefit, usage, infra, fee: yearFee, cost,
                   netcf: benefit - cost, cum });
    }

    /* Payback: first month whose closing cash (after any renewal fee booked at
       that same month boundary) is positive. */
    for (let i = 0; i < monthlyCum.length; i++) {
      const p = monthlyCum[i];
      const next = monthlyCum[i + 1];
      if (p.m > 0 && p.cf > 0 && !(next && next.m === p.m)) { paybackMonth = p.m; break; }
    }

    const totalBenefit = years.reduce((s, y) => s + y.benefit, 0);
    const totalCost = impl + N * fee + years.reduce((s, y) => s + y.usage + y.infra, 0);
    const totalNet = totalBenefit - totalCost;
    const myRoi = totalCost > 0 ? totalNet / totalCost : null;
    const npv = npvEvents(disc, events);
    const hasOutflow = events.some((e) => e.cf < 0);
    const irrVal = hasOutflow ? irr(events) : null;

    return { feeBilling, N, m0, signing, events, years, monthlyCum, feeMarks,
             paybackMonth, npv, irr: irrVal, totalBenefit, totalCost, totalNet, myRoi };
  }

  /* ---------------- Adoption sensitivity (SPEC §2.6) ---------------- */
  /* Steady-state year (Year 3+ adoption, no growth) net value with every
     card's adoption scaled. Value and usage scale linearly with adoption;
     fixed infrastructure and the platform fee do not. Independent of period. */
  function adoptionSensitivity(annual, org, scales) {
    const s = scales || [0.25, 0.5, 0.75, 1];
    const r3 = rampFor(3, org);
    return s.map((k) => ({
      scale: k,
      net: (annual.value - annual.usageCost) * k * r3 - annual.fixedInfra - annual.platformFee,
    }));
  }

  function computeAll(model) {
    const annual = computeAnnual(model);
    const my = multiYear(annual, model.org, { feeBilling: model.feeBilling });
    const sensitivity = adoptionSensitivity(annual, model.org);
    return Object.assign({}, annual, { my, sensitivity });
  }

  return {
    HOURS_PER_MONTH, DEPLOYMENTS,
    clamp, hourlyRate, computeCard, vaultMonthly, privateMonthly,
    breakevenQueriesPerMonth, deploymentCosts, breakEvenRealization,
    breakEvenAdoption, computeAnnual, rampFor, growthFactor, npvEvents, irr,
    multiYear, adoptionSensitivity, computeAll,
  };
});
