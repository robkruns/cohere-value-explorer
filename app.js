(() => {
  "use strict";

  const E = window.CohereEngine;

  /* ================= Formatting ================= */

  const fmtUSD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const fmtUSD2 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtRate = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const fmtNum = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const fmtInt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

  const ok = (n) => n !== null && n !== undefined && isFinite(n);
  const money = (n) => ok(n) ? fmtUSD.format(n) : "n/a";
  const num = (n, d = 1) => ok(n) ? new Intl.NumberFormat("en-US", { maximumFractionDigits: d }).format(n) : "n/a";
  const int = (n) => ok(n) ? fmtInt.format(Math.round(n)) : "n/a";
  const pct = (x) => ok(x) ? fmtNum.format(x * 100) + "%" : "n/a";
  const irrTxt = (v) => v === null ? "n/a" : v === Infinity ? ">200%" : pct(v);

  function fmtMoneyShort(n) {
    if (!ok(n)) return "n/a";
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    if (abs >= 1e6) return sign + "$" + fmtNum.format(abs / 1e6) + "M";
    if (abs >= 1e4) return sign + "$" + fmtNum.format(abs / 1e3) + "K";
    return fmtUSD.format(n);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  const asList = (s) => (Array.isArray(s) ? s : s ? [s] : []);
  const sourceLinks = (src) => asList(src).map((u, i) =>
    `<a class="src-link" href="${escapeHtml(u)}" target="_blank" rel="noopener" title="${escapeHtml(u)}">[${i + 1}]</a>`).join("");

  /* ================= DOM refs ================= */

  const $ = (id) => document.getElementById(id);
  const el = {
    customerName: $("customerName"),
    preparedBy: $("preparedBy"),
    industry: $("industry"),
    printNames: $("printNames"),
    presetButtons: $("presetButtons"),
    ucCount: $("ucCount"),
    ucExample: $("ucExample"),
    useCaseList: $("useCaseList"),
    depOptions: $("depOptions"),
    depInputs: $("depInputs"),
    feeInputs: $("feeInputs"),
    vaultExtras: $("vaultExtras"),
    vaultEncrypted: $("vaultEncrypted"),
    encryptedNote: $("encryptedNote"),
    compareTable: $("compareTable"),
    compareCaption: $("compareCaption"),
    dashDeploy: $("dashDeploy"),
    roiStats: $("roiStats"),
    mySubhead: $("mySubhead"),
    myCards: $("myCards"),
    ucChart: $("ucChart"),
    cumChart: $("cumChart"),
    cumCaption: $("cumCaption"),
    sensChart: $("sensChart"),
    yearTable: $("yearTable"),
    yearNote: $("yearNote"),
    mathContent: $("mathContent"),
    printReport: $("printReport"),
    bizEnabled: $("bizEnabled"),
    bizImpact: document.querySelector(".biz-impact"),
    presentBtn: $("presentBtn"),
  };

  /* ================= Basis pills & numeric fields ================= */

  function pill(def) {
    const published = def.basis === "published";
    const node = document.createElement(published && def.source ? "a" : "span");
    node.className = "pill " + (published ? "pill-published" : "pill-illustrative");
    node.textContent = published ? "published" : "illustrative";
    if (published && def.source) {
      node.href = asList(def.source)[0];
      node.target = "_blank";
      node.rel = "noopener";
      node.title = `Source: ${asList(def.source).join(", ")} (as of ${def.asOf})`;
    } else {
      node.title = "Illustrative assumption. Replace with customer data or a quote.";
    }
    return node;
  }

  const STEPS = {
    people: 1, annualCost: 1000, prodHours: 50, realizationPct: 1, period: 1, discountRate: 0.5,
    rampY1: 5, rampY2: 5, rampY3: 5, growth: 1, firstMonths: 1, implCost: 1000,
    costPerQuery: 0.001, instances: 1, hourlyRate: 0.25, gpus: 1, gpuHourly: 0.25, opsMonthly: 500, platformFee: 1000,
  };
  const LIMITS = {
    realizationPct: [0, 100], period: [1, 5], discountRate: [0, 100], rampY1: [0, 100], rampY2: [0, 100],
    rampY3: [0, 100], growth: [-100, 100], firstMonths: [0, 11],
  };

  const inputs = {};
  function field(container, key, def) {
    const g = document.createElement("div");
    g.className = "input-group";
    if (def.option) g.dataset.option = def.option;
    const lab = document.createElement("label");
    lab.htmlFor = key;
    const txt = document.createElement("span");
    txt.textContent = def.label;
    lab.append(txt, " ", pill(def));
    const inp = document.createElement("input");
    inp.type = "number";
    inp.id = key;
    inp.value = def.value;
    inp.step = STEPS[key] || "any";
    const lim = LIMITS[key] || [0, null];
    inp.min = lim[0];
    if (lim[1] !== null) inp.max = lim[1];
    g.append(lab, inp);
    if (def.helper) {
      const h = document.createElement("p");
      h.className = "helper";
      h.textContent = def.helper;
      g.append(h);
    }
    container.append(g);
    inputs[key] = inp;
    inp.addEventListener("input", recalc);
  }

  Object.entries(ORG_DEFAULTS).forEach(([k, d]) => field($("orgInputs"), k, d));
  Object.entries(MULTIYEAR_DEFAULTS).forEach(([k, d]) => field($("finInputs"), k, d));
  const DEP_KEYS = Object.keys(DEPLOYMENT_DEFAULTS).filter((k) => k !== "selected");
  DEP_KEYS.forEach((k) => {
    const d = DEPLOYMENT_DEFAULTS[k];
    field(d.option ? el.depInputs : el.feeInputs, k, d);
  });
  el.encryptedNote.textContent = VAULT_ENCRYPTED_NOTE;

  /* ================= Static setup: industry, presets, deployment ================= */

  Object.keys(INDUSTRIES).forEach((key) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = INDUSTRIES[key].label;
    el.industry.appendChild(opt);
  });
  el.industry.value = "other";

  Object.keys(PRESETS).forEach((key) => {
    const b = document.createElement("button");
    b.className = "btn preset-btn" + (key === "expected" ? " active" : "");
    b.dataset.preset = key;
    b.type = "button";
    b.textContent = PRESETS[key].label;
    b.addEventListener("click", () => applyPreset(key));
    el.presetButtons.appendChild(b);
  });

  Object.entries(DEPLOYMENT_OPTIONS).forEach(([key, o]) => {
    const lab = document.createElement("label");
    lab.className = "dep-option";
    lab.innerHTML = `<input type="radio" name="deployment" value="${key}" />` +
      `<span class="dep-title">${escapeHtml(o.label)}</span><span class="dep-blurb">${escapeHtml(o.blurb)}</span>`;
    el.depOptions.appendChild(lab);
  });
  const depRadio = (k) => el.depOptions.querySelector(`input[value="${k}"]`);
  depRadio(DEPLOYMENT_DEFAULTS.selected).checked = true;
  const selectedDep = () => (el.depOptions.querySelector("input:checked") || {}).value || "api";
  const feeBilling = () => (document.querySelector('input[name="feeBilling"]:checked') || {}).value || "annual";

  el.depOptions.addEventListener("change", recalc);
  document.querySelectorAll('input[name="feeBilling"]').forEach((r) => r.addEventListener("change", recalc));
  el.vaultEncrypted.addEventListener("change", recalc);

  /* ================= Use-case cards ================= */

  const cardEls = [];

  function inlineInput(id, value) {
    const i = document.createElement("input");
    i.type = "number";
    i.id = id;
    i.value = value;
    i.step = "any";
    i.min = "0";
    return i;
  }

  function noteHtml(def) {
    if (def.noteKind === "customer") {
      return `<span class="note-kind">What customers report:</span> ${escapeHtml(def.note)} ${sourceLinks(def.source)}`;
    }
    if (def.noteKind === "reference") {
      return `<span class="note-kind">Public reference, no result claimed:</span> ${escapeHtml(def.note)} ${sourceLinks(def.source)}`;
    }
    if (def.noteKind === "capability") {
      return `<span class="note-kind">Published capability, not a customer result:</span> ${escapeHtml(def.note)} ${sourceLinks(def.source)}`;
    }
    return escapeHtml(def.note);
  }

  function presetLine(def) {
    return Object.entries(PRESETS).map(([key, p]) => {
      const v = p.cards[def.id];
      return `<span class="uc-preset" data-preset="${key}">${escapeHtml(p.label)} ${v.adoption}% · ${num(v.speed)}x</span>`;
    }).join("");
  }

  function buildCard(def, isCustom) {
    const fields = {};
    const card = document.createElement("div");
    card.className = "uc-card off";
    card.dataset.id = def.id;

    const head = document.createElement("div");
    head.className = "uc-head";
    const chevron = document.createElement("span");
    chevron.className = "uc-chevron";
    chevron.textContent = "▸";
    head.appendChild(chevron);

    let nameNode;
    if (isCustom) {
      nameNode = document.createElement("input");
      nameNode.type = "text";
      nameNode.id = `uc-${def.id}-name`;
      nameNode.value = def.name;
      nameNode.className = "uc-custom-name";
      fields.name = nameNode;
    } else {
      nameNode = document.createElement("span");
      nameNode.className = "uc-name";
      nameNode.textContent = def.name;
    }
    head.appendChild(nameNode);

    if (def.tag) {
      const tag = document.createElement("span");
      tag.className = "uc-tag";
      tag.textContent = def.tag;
      head.appendChild(tag);
    }
    const badge = document.createElement("span");
    badge.className = "uc-badge";
    badge.style.display = "none";
    head.appendChild(badge);

    const toggle = document.createElement("label");
    toggle.className = "uc-toggle";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = `uc-${def.id}-on`;
    fields.on = cb;
    toggle.append(cb, "On");
    head.appendChild(toggle);
    card.appendChild(head);

    const one = document.createElement("div");
    one.className = "uc-one";
    card.appendChild(one);

    if (!isCustom) {
      const presets = document.createElement("div");
      presets.className = "uc-presets";
      presets.innerHTML = presetLine(def);
      card.appendChild(presets);
    }

    const body = document.createElement("div");
    body.className = "uc-body";
    const sentence = document.createElement("p");
    sentence.className = "uc-sentence";
    const mk = (key, val) => {
      const inp = inlineInput(`uc-${def.id}-${key}`, val);
      fields[key] = inp;
      return inp;
    };
    sentence.append("Each year your organization handles about ", mk("volume", def.volume), " ");
    if (isCustom) {
      const unitInp = document.createElement("input");
      unitInp.type = "text";
      unitInp.id = `uc-${def.id}-unit`;
      unitInp.value = def.unit;
      unitInp.className = "uc-unit";
      fields.unit = unitInp;
      sentence.appendChild(unitInp);
    } else {
      sentence.append(def.unit);
    }
    sentence.append(". Each takes about ", mk("hrs", def.hrs), " hours. Let's say ", mk("adoption", def.adoption),
      "% of this work is done with Cohere, and it goes ", mk("speed", def.speed), "x faster. ", pill(def));
    body.appendChild(sentence);

    const result = document.createElement("p");
    result.className = "uc-result";
    body.appendChild(result);

    const qLine = document.createElement("p");
    qLine.className = "uc-sentence uc-sub";
    const q = mk("queriesPerUnit", def.queriesPerUnit);
    q.classList.add("narrow");
    qLine.append("Model usage: about ", q, " model calls per unit (drives API cost). ", pill(def));
    body.appendChild(qLine);

    const note = document.createElement("p");
    note.className = "uc-note";
    note.innerHTML = noteHtml(def);
    if (def.source) note.appendChild(pill(Object.assign({}, def, { basis: "published" })));
    body.appendChild(note);
    card.appendChild(body);

    head.tabIndex = 0;
    head.setAttribute("role", "button");
    head.setAttribute("aria-expanded", "false");
    const toggleExpanded = () => head.setAttribute("aria-expanded", String(card.classList.toggle("expanded")));
    head.addEventListener("click", (e) => {
      if (e.target.closest("input, label")) return;
      toggleExpanded();
    });
    head.addEventListener("keydown", (e) => {
      if (e.target !== head || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      toggleExpanded();
    });
    cb.addEventListener("change", () => {
      cb.dataset.userTouched = "1";
      recalc();
    });
    ["volume", "hrs", "queriesPerUnit"].forEach((k) => fields[k].addEventListener("input", recalc));
    ["adoption", "speed"].forEach((k) => fields[k].addEventListener("input", () => { setActivePreset(null); recalc(); }));
    if (isCustom) {
      fields.name.addEventListener("input", recalc);
      fields.unit.addEventListener("input", recalc);
    }

    el.useCaseList.appendChild(card);
    const entry = { def, el: card, fields, badge, isCustom };
    cardEls.push(entry);
    return entry;
  }

  USE_CASES.forEach((d) => buildCard(d, false));
  buildCard(CUSTOM_CASE, true);

  /* ================= Industry & presets ================= */

  function applyIndustry() {
    const ind = INDUSTRIES[el.industry.value] || INDUSTRIES.other;
    const top = ind.top;
    const order = [...top, ...USE_CASES.map((u) => u.id).filter((id) => !top.includes(id))];
    cardEls.forEach((c) => {
      if (c.isCustom) { c.el.style.order = "999"; return; }
      c.el.style.order = order.indexOf(c.def.id);
      const isTop = top.includes(c.def.id);
      const showBadge = isTop && el.industry.value !== "other";
      c.badge.style.display = showBadge ? "" : "none";
      c.badge.textContent = showBadge ? `Common in ${ind.label}` : "";
      if (!c.fields.on.dataset.userTouched) c.fields.on.checked = isTop;
    });
    el.ucExample.innerHTML = ind.example ? `“${escapeHtml(ind.example)}” ${sourceLinks(ind.source)}` : "";
    recalc();
  }
  el.industry.addEventListener("change", applyIndustry);

  let activePreset = "expected";
  function setActivePreset(key) {
    activePreset = key;
    document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("active", b.dataset.preset === key));
    document.querySelectorAll(".uc-preset").forEach((s) => s.classList.toggle("active", s.dataset.preset === key));
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    cardEls.forEach((c) => {
      const v = p.cards[c.def.id];
      if (c.isCustom || !v) return;
      c.fields.adoption.value = v.adoption;
      c.fields.speed.value = v.speed;
    });
    setActivePreset(key);
    recalc();
  }

  /* ================= Read & compute ================= */

  const val = (inp) => { const v = parseFloat(inp.value); return isFinite(v) ? v : 0; };

  function readModel() {
    const org = {};
    [...Object.keys(ORG_DEFAULTS), ...Object.keys(MULTIYEAR_DEFAULTS)].forEach((k) => {
      const lim = LIMITS[k];
      const blank = inputs[k].value.trim() === "";
      org[k] = lim && !blank ? Math.min(lim[1], Math.max(lim[0], val(inputs[k]))) : val(inputs[k]);
    });
    const deployment = { selected: selectedDep() };
    DEP_KEYS.forEach((k) => { deployment[k] = val(inputs[k]); });
    const cards = cardEls.map((c) => ({
      entry: c,
      id: c.def.id,
      isCustom: c.isCustom,
      tag: c.def.tag,
      name: c.isCustom ? (c.fields.name.value.trim() || c.def.name) : c.def.name,
      unit: c.isCustom ? (c.fields.unit.value.trim() || c.def.unit) : c.def.unit,
      enabled: c.fields.on.checked,
      volume: val(c.fields.volume),
      hrs: val(c.fields.hrs),
      adoption: val(c.fields.adoption),
      speed: val(c.fields.speed),
      queriesPerUnit: val(c.fields.queriesPerUnit),
    }));
    return { org, deployment, cards, feeBilling: feeBilling() };
  }

  function computeAll() {
    const model = readModel();
    const R = E.computeAll(model);
    R.model = model;
    R.org = model.org;
    R.dep = model.deployment;
    R.encrypted = R.selected === "vault" && el.vaultEncrypted.checked;
    const n = (id) => Math.max(0, val($(id)));
    R.biz = {
      enabled: el.bizEnabled.checked,
      monthsEarly: n("bizMonths"),
      valuePerMonth: n("bizValuePerMonth"),
      hoursAvoided: n("bizCsat"),
      valuePerHour: n("bizCsatCost"),
    };
    R.biz.revenue = R.biz.monthsEarly * R.biz.valuePerMonth;
    R.biz.hoursValue = R.biz.hoursAvoided * R.biz.valuePerHour;
    return R;
  }

  const depLabel = (k) => DEPLOYMENT_OPTIONS[k].label;
  const billingTxt = (b) => b === "monthly" ? "monthly (fee ÷ 12 each month)" : "annual upfront";

  /* ================= Render: header / print names ================= */

  function renderHeader(R) {
    const ind = INDUSTRIES[el.industry.value] || INDUSTRIES.other;
    const cust = el.customerName.value.trim();
    const prep = el.preparedBy.value.trim();
    const custInd = cust ? `${cust} · ${ind.label}` : ind.label;
    document.title = `Cohere Value Explorer · ${[custInd, prep].filter(Boolean).join(" / ")}`;

    const who = cust || "the customer";
    const pb = R.my.paybackMonth === null ? "beyond the analysis period" : `in ${R.my.paybackMonth} months`;
    const be = R.breakEvenRealization === null || R.breakEvenRealization > 1 ? "" :
      ` The case holds even if only <strong>${pct(R.breakEvenRealization)}</strong> of freed hours are realized.`;
    const lines = [
      `<div class="p-line p-customer">${escapeHtml(custInd)}</div>`,
      `<div class="p-line p-summary">Over ${R.my.N} year${R.my.N === 1 ? "" : "s"} on ${escapeHtml(depLabel(R.selected))}, ` +
        `${escapeHtml(who)} could see an NPV of <strong>${fmtMoneyShort(R.my.npv)}</strong> at ${fmtNum.format(R.org.discountRate)}%, ` +
        `with payback ${pb}.${be}</div>`,
    ];
    if (prep) lines.push(`<div class="p-line">Prepared by: ${escapeHtml(prep)}</div>`);
    lines.push(`<div class="p-line">${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</div>`);
    el.printNames.innerHTML = lines.join("");
  }
  el.customerName.addEventListener("input", recalc);
  el.preparedBy.addEventListener("input", recalc);

  /* ================= Render: cards ================= */

  function renderCards(R) {
    const stdOn = R.on.filter((c) => !c.isCustom).length;
    el.ucCount.textContent = `${stdOn} of ${USE_CASES.length} areas explored`;
    const api = R.selected === "api";
    R.cards.forEach((c) => {
      const card = c.entry.el;
      card.classList.toggle("off", !c.enabled);
      const one = card.querySelector(".uc-one");
      const res = card.querySelector(".uc-result");
      const usage = api ? ` · API usage ~${fmtMoneyShort(c.queries * R.dep.costPerQuery)}/yr` : "";
      if (!c.enabled) {
        one.textContent = "Off. Toggle on to model this use case.";
        res.textContent = "Off.";
      } else if (R.hourly === null) {
        one.textContent = `Frees ~${int(c.saved)} hrs/yr. Value n/a (set productive hours).`;
        res.textContent = one.textContent;
      } else {
        one.textContent = `Frees ~${int(c.saved)} hrs/yr, worth ~${fmtMoneyShort(c.value)} · ${int(c.queries)} model calls/yr${usage}`;
        res.innerHTML = `That frees about <strong>${int(c.saved)}</strong> hours, worth about <strong>${fmtMoneyShort(c.value)}</strong> a year.`;
      }
    });
  }

  /* ================= Render: KPI bar ================= */

  function kpiSet(id, text, cls) {
    const v = $(id).querySelector(".kpi-value");
    v.textContent = text;
    v.className = "kpi-value" + (cls ? " " + cls : "");
  }

  function renderKpi(R) {
    kpiSet("kpiNet", fmtMoneyShort(R.net), R.net < 0 ? "negative" : "");
    kpiSet("kpiNpv", fmtMoneyShort(R.my.npv), R.my.npv < 0 ? "negative" : "");
    kpiSet("kpiPayback", R.my.paybackMonth === null ? "n/a" : R.my.paybackMonth + " mo");
    kpiSet("kpiBeRealization", pct(R.breakEvenRealization),
      R.breakEvenRealization === null ? "na" : R.breakEvenRealization > 1 ? "negative" : "");
    const bea = R.breakEvenAdoption;
    kpiSet("kpiBeAdoption", bea === null ? "n/a, never breaks even" : pct(bea),
      bea === null ? "na negative" : bea > 1 ? "negative" : "");
  }

  /* ================= Render: deployment tab ================= */

  function renderDeployment(R) {
    const sel = R.selected;
    el.depInputs.querySelectorAll(".input-group").forEach((g) => { g.hidden = g.dataset.option !== sel; });
    el.depOptions.querySelectorAll(".dep-option").forEach((l) =>
      l.classList.toggle("active", l.querySelector("input").value === sel));
    el.vaultExtras.hidden = sel !== "vault";
    el.encryptedNote.hidden = !el.vaultEncrypted.checked;
    el.compareTable.innerHTML = compareTableHtml(R, true);
    el.compareCaption.textContent =
      `Modeled volume: ${int(R.queries / 12)} model calls/month (${int(R.queries)}/yr) at steady state. ` +
      `API cost scales with usage, ramp and growth; Model Vault and Private infrastructure is a fixed monthly cost.`;
  }

  function compareTableHtml(R, interactive) {
    const keys = E.DEPLOYMENTS;
    const o = R.options;
    const head = keys.map((k) =>
      `<th class="${k === R.selected ? "sel" : ""}">${escapeHtml(DEPLOYMENT_OPTIONS[k].short)}${k === R.selected ? " ✓" : ""}</th>`).join("");
    const row = (label, f, cls) => `<tr${cls ? ` class="${cls}"` : ""}><td>${label}</td>` +
      keys.map((k) => `<td class="${k === R.selected ? "sel" : ""}">${f(o[k], k)}</td>`).join("") + "</tr>";
    const info = interactive
      ? ` <span class="info" tabindex="0" title="${escapeHtml(BREAKEVEN_TOOLTIP)}">ⓘ</span>`
      : "";
    return `<thead><tr><th></th>${head}</tr></thead><tbody>` +
      row("Usage cost / yr", (x) => money(x.usageCost)) +
      row("Fixed infrastructure / yr", (x) => money(x.fixedInfra)) +
      row("Platform / license fee / yr", (x) => money(x.platformFee)) +
      row("Total Cohere cost / yr", (x) => money(x.total), "total") +
      row("Net annual value", (x) => `<span class="${x.net < 0 ? "neg" : ""}">${money(x.net)}</span>`) +
      row("Fixed cost / month", (x, k) => k === "api" ? "—" : money(x.monthly)) +
      row(`Breakeven vs API, calls / month${info}`, (x, k) =>
        k === "api" ? "—" : x.breakevenQueriesPerMonth === null ? "n/a" : int(x.breakevenQueriesPerMonth)) +
      `</tbody>`;
  }

  /* ================= Render: business case stats ================= */

  function stat(label, valueText, sub, cls, title) {
    return `<div class="stat"${title ? ` title="${escapeHtml(title)}"` : ""}><span class="stat-label">${label}</span>` +
      `<span class="stat-value${cls ? " " + cls : ""}">${valueText}</span>` +
      (sub ? `<span class="stat-sub">${sub}</span>` : "") + `</div>`;
  }

  function renderStats(R) {
    el.dashDeploy.innerHTML = `Deployment: <strong>${escapeHtml(depLabel(R.selected))}</strong>` +
      (R.encrypted ? ` · Model Vault Encrypted (${escapeHtml(VAULT_ENCRYPTED_NOTE)})` : "") +
      ` · fee billing ${billingTxt(R.my.feeBilling)}`;
    const costParts = [`usage ${fmtMoneyShort(R.usageCost)}`];
    if (R.fixedInfra > 0) costParts.push(`infra ${fmtMoneyShort(R.fixedInfra)}`);
    costParts.push(`fee ${fmtMoneyShort(R.platformFee)}`);
    const bea = R.breakEvenAdoption;
    el.roiStats.innerHTML =
      stat("Hours saved / yr", int(R.hoursSaved), "knowledge-work hours") +
      stat("FTEs freed", R.ftes === null ? "n/a" : R.ftes.toFixed(1),
        R.capacityShare === null ? "person-equivalents" : `${pct(R.capacityShare)} of in-scope capacity`) +
      stat("Value of time", fmtMoneyShort(R.value), `after ${fmtNum.format(R.org.realizationPct)}% realization`) +
      stat("Cohere cost / yr", fmtMoneyShort(R.cohereCost), costParts.join(" + ")) +
      stat("Net annual value", fmtMoneyShort(R.net), "value − Cohere cost", R.net < 0 ? "negative" : "") +
      stat("Annual ROI", R.roi === null ? "n/a" : pct(R.roi), "net ÷ Cohere cost", R.roi < 0 ? "negative" : "") +
      stat("Break-even realization", pct(R.breakEvenRealization), "Cohere cost ÷ value at 100% realization") +
      stat("Break-even adoption", bea === null ? "n/a" : pct(bea),
        bea === null ? "never breaks even" : "% of modeled adoption", bea === null || bea > 1 ? "negative" : "",
        "Adoption is the lever customer success owns.");

    const my = R.my;
    el.mySubhead.textContent = `${my.N}-year financials`;
    el.myCards.innerHTML =
      stat(`NPV (${my.N} yr)`, fmtMoneyShort(my.npv), `at ${fmtNum.format(R.org.discountRate)}% discount`, my.npv < 0 ? "negative" : "") +
      stat("Payback", my.paybackMonth === null ? "n/a" : my.paybackMonth + " mo",
        my.paybackMonth === null ? `not within ${my.N} yr` : "cumulative cash > 0") +
      stat("Multi-year ROI", my.myRoi === null ? "n/a" : pct(my.myRoi), "incl. implementation", my.myRoi < 0 ? "negative" : "") +
      stat("IRR", irrTxt(my.irr), my.irr === null ? "n/a" : "annualized");
  }

  /* ================= Render: charts ================= */

  const NS = "http://www.w3.org/2000/svg";
  const TEXT_SCALE_CAP = 1.25;
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  }
  /* Cap rendered width so viewBox-relative text never grows past 1.5x its
     design size on wide screens; height follows the content. */
  function frame(svg, W, H) {
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.maxWidth = `${W * TEXT_SCALE_CAP}px`;
  }
  const MUTED = "#5b6b7f";

  function renderUcChart(R) {
    const svg = el.ucChart;
    const rows = R.on.filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
    if (!rows.length) {
      frame(svg, 340, 40);
      svg.appendChild(svgEl("text", { x: 170, y: 24, "text-anchor": "middle", "font-size": "12", fill: MUTED },
        "Switch on use cases to see value"));
      return;
    }
    const W = 340, rowH = 40, padL = 4, padR = 64, padT = 4;
    const H = rows.length * rowH + padT + 6;
    frame(svg, W, H);
    const barMax = W - padL - padR;
    const maxV = Math.max(...rows.map((c) => c.value), 1);
    rows.forEach((c, i) => {
      const y = padT + i * rowH;
      const w = Math.max(2, (c.value / maxV) * barMax);
      svg.appendChild(svgEl("text", { x: padL, y: y + 11, "font-size": "10.5", fill: MUTED }, c.name));
      svg.appendChild(svgEl("rect", { x: padL, y: y + 16, width: w, height: 14, rx: 3, fill: "#2f5fd0", opacity: "0.85" }));
      svg.appendChild(svgEl("text", { x: padL + w + 5, y: y + 27, "font-size": "10.5", "font-weight": "600", fill: "#1f9d63" },
        fmtMoneyShort(c.value)));
    });
  }

  function renderCumChart(R) {
    const svg = el.cumChart;
    const pts = R.my.monthlyCum;
    const W = 340, H = 220, padL = 52, padR = 12, padT = 18, padB = 26;
    frame(svg, W, H);
    el.cumCaption.textContent = `Fee billing: ${billingTxt(R.my.feeBilling)}. Change it on Deployment & cost.`;
    const vals = pts.map((p) => p.cf);
    let minV = Math.min(0, ...vals), maxV = Math.max(0, ...vals);
    if (minV === maxV) { minV -= 1; maxV += 1; }
    const pad = (maxV - minV) * 0.1;
    minV -= pad; maxV += pad;
    const maxM = Math.max(12, pts[pts.length - 1].m);
    const X = (m) => padL + (m / maxM) * (W - padL - padR);
    const Y = (v) => padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB);

    for (let i = 0; i <= 3; i++) {
      const gv = minV + ((maxV - minV) * i) / 3;
      svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: Y(gv), y2: Y(gv), stroke: "#eef1f5" }));
      svg.appendChild(svgEl("text", { x: padL - 6, y: Y(gv) + 3, "text-anchor": "end", "font-size": "9.5", fill: MUTED }, fmtMoneyShort(gv)));
    }
    svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: Y(0), y2: Y(0), stroke: "#c3ccd8", "stroke-width": "1.5" }));
    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${X(p.m).toFixed(1)},${Y(p.cf).toFixed(1)}`).join(" ");
    svg.appendChild(svgEl("path", { d, fill: "none", stroke: "#2f5fd0", "stroke-width": "2" }));

    R.my.feeMarks.forEach((f) => {
      svg.appendChild(svgEl("circle", { cx: X(f.m), cy: Y(f.cf), r: 2.5, fill: "#d9534f" }));
      svg.appendChild(svgEl("text", { x: X(f.m) + 4, y: Y(f.cf) + 12, "font-size": "9", "font-weight": "600", fill: "#d9534f" }, f.label));
    });
    if (R.my.paybackMonth !== null) {
      const p = pts.filter((q) => q.m === R.my.paybackMonth).pop();
      if (p) {
        svg.appendChild(svgEl("circle", { cx: X(p.m), cy: Y(p.cf), r: 4, fill: "#1f9d63" }));
        const anchor = X(p.m) > W - 60 ? "end" : X(p.m) < padL + 40 ? "start" : "middle";
        svg.appendChild(svgEl("text", { x: X(p.m), y: Y(p.cf) - 8, "text-anchor": anchor, "font-size": "10", "font-weight": "700", fill: "#1f9d63" },
          `payback · M${R.my.paybackMonth}`));
      }
    }
    for (let m = 0; m <= maxM; m += 12) {
      svg.appendChild(svgEl("text", { x: X(m), y: H - 8, "text-anchor": "middle", "font-size": "9.5", fill: MUTED }, `M${m}`));
    }
  }

  function renderSensChart(R) {
    const svg = el.sensChart;
    const rows = R.sensitivity;
    const W = 480, H = 210, padL = 56, padR = 12, padT = 18, padB = 34;
    frame(svg, W, H);
    let minV = Math.min(0, ...rows.map((r) => r.net)), maxV = Math.max(0, ...rows.map((r) => r.net));
    if (minV === maxV) { minV -= 1; maxV += 1; }
    const pad = (maxV - minV) * 0.12;
    minV -= minV < 0 ? pad : 0;
    maxV += maxV > 0 ? pad : 0;
    const Y = (v) => padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB);
    const slot = (W - padL - padR) / rows.length;
    const bw = Math.min(64, slot * 0.55);

    for (let i = 0; i <= 3; i++) {
      const gv = minV + ((maxV - minV) * i) / 3;
      svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: Y(gv), y2: Y(gv), stroke: "#eef1f5" }));
      svg.appendChild(svgEl("text", { x: padL - 6, y: Y(gv) + 3, "text-anchor": "end", "font-size": "9.5", fill: MUTED }, fmtMoneyShort(gv)));
    }
    rows.forEach((r, i) => {
      const cx = padL + slot * i + slot / 2;
      const y0 = Y(0), y1 = Y(r.net);
      const neg = r.net < 0;
      svg.appendChild(svgEl("rect", {
        x: cx - bw / 2, y: Math.min(y0, y1), width: bw, height: Math.max(1, Math.abs(y1 - y0)), rx: 3,
        fill: neg ? "#d9534f" : "#1f9d63", opacity: "0.85",
      }));
      svg.appendChild(svgEl("text", {
        x: cx, y: neg ? y1 + 12 : y1 - 5, "text-anchor": "middle", "font-size": "10.5", "font-weight": "600",
        fill: neg ? "#d9534f" : "#1f9d63",
      }, fmtMoneyShort(r.net)));
      svg.appendChild(svgEl("text", { x: cx, y: H - 18, "text-anchor": "middle", "font-size": "10.5", "font-weight": "600", fill: "#17202b" },
        `${Math.round(r.scale * 100)}%`));
    });
    svg.appendChild(svgEl("line", { x1: padL, x2: W - padR, y1: Y(0), y2: Y(0), stroke: "#c3ccd8", "stroke-width": "1.5" }));
    svg.appendChild(svgEl("text", { x: padL + (W - padL - padR) / 2, y: H - 4, "text-anchor": "middle", "font-size": "9.5", fill: MUTED },
      "share of modeled adoption"));
  }

  /* ================= Render: year table ================= */

  function yearRows(R, f) {
    const my = R.my;
    const signingLabel = my.feeBilling === "annual" ? "implementation + Y1 fee" : "implementation";
    let html = `<tr><td>At signing <span class="muted">(${signingLabel})</span></td><td>—</td><td>${f(my.signing)}</td>` +
      `<td class="neg">${f(-my.signing)}</td><td class="neg">${f(-my.signing)}</td></tr>`;
    my.years.forEach((y) => {
      html += `<tr><td>Year ${y.t}</td><td>${f(y.benefit)}</td><td>${f(y.cost)}</td>` +
        `<td${y.netcf < 0 ? ' class="neg"' : ""}>${f(y.netcf)}</td><td${y.cum < 0 ? ' class="neg"' : ""}>${f(y.cum)}</td></tr>`;
    });
    return html;
  }

  function renderYearTable(R) {
    el.yearTable.innerHTML = `<thead><tr><th></th><th>Benefit</th><th>Cohere cost</th><th>Net cash flow</th><th>Cumulative</th></tr></thead>` +
      `<tbody>${yearRows(R, fmtMoneyShort)}</tbody>`;
    el.yearNote.textContent = `Cost = usage + fixed infrastructure + platform fee. ` +
      (R.my.feeBilling === "annual"
        ? "Annual billing: the Year-1 fee is paid at signing and each later fee at the start of its year."
        : "Monthly billing: the platform fee is paid as fee ÷ 12 every month.") +
      ` First ${R.my.m0} month${R.my.m0 === 1 ? "" : "s"} of Year 1 have no benefit or usage cost; fixed infrastructure runs from month 1.`;
  }

  /* ================= Render: math ================= */

  function mathRow(formulaText, resultText) {
    const div = document.createElement("div");
    div.className = "math-row";
    div.append(spanEl("formula", formulaText), spanEl("result", resultText));
    return div;
  }
  function spanEl(cls, text) {
    const s = document.createElement("span");
    s.className = cls;
    s.textContent = text;
    return s;
  }
  function mathSection(text) {
    const d = document.createElement("div");
    d.className = "math-section";
    d.textContent = text;
    return d;
  }

  function renderMath(R) {
    const m = el.mathContent;
    const o = R.org, dep = R.dep, my = R.my;
    const add = (...nodes) => nodes.forEach((n) => m.appendChild(n));
    m.innerHTML = "";
    const hr = R.hourly === null ? "n/a" : fmtUSD2.format(R.hourly);

    add(mathSection("Hourly rate & per-use-case math"));
    add(mathRow(`Hourly cost = ${money(o.annualCost)} ÷ ${int(o.prodHours)} productive hrs`, R.hourly === null ? "n/a" : hr + "/hr"));
    R.on.forEach((c) => {
      add(mathRow(`${c.name}: baseline = ${num(c.volume, 0)} × ${num(c.hrs, 2)} hrs`, int(c.baseline) + " hrs"));
      add(mathRow(`  → with Cohere = ${int(c.baseline)} × ${num(c.adoption)}% adoption`, int(c.assisted) + " hrs"));
      add(mathRow(`  → saved = ${int(c.assisted)} × (1 − 1/${num(c.speed)})`, int(c.saved) + " hrs"));
      add(mathRow(`  → value = ${int(c.saved)} × ${hr} × ${num(o.realizationPct)}% realization`, money(c.value)));
      add(mathRow(`  → model calls = ${num(c.volume, 0)} × ${num(c.adoption)}% × ${num(c.queriesPerUnit)} per unit`, int(c.queries) + " /yr"));
    });
    if (!R.on.length) add(mathRow("No use cases switched on", "—"));

    add(mathSection(`Deployment: ${depLabel(R.selected)}`));
    add(mathRow(`API usage = ${int(R.queries)} calls × ${fmtRate.format(dep.costPerQuery)}`, money(R.options.api.usageCost)));
    add(mathRow(`Model Vault = ${num(dep.instances)} instances × ${fmtUSD2.format(dep.hourlyRate)}/hr × 730 hrs`,
      money(R.options.vault.monthly) + "/mo"));
    add(mathRow(`Private = ${num(dep.gpus)} GPUs × ${fmtUSD2.format(dep.gpuHourly)}/hr × 730 hrs + ${money(dep.opsMonthly)} ops`,
      money(R.options.private.monthly) + "/mo"));
    add(mathRow("Breakeven vs API = monthly fixed cost ÷ cost per call",
      `Vault ${int(R.options.vault.breakevenQueriesPerMonth)} · Private ${int(R.options.private.breakevenQueriesPerMonth)} /mo`));

    add(mathSection("Annual totals (steady state)"));
    add(mathRow("Hours saved / yr", int(R.hoursSaved) + " hrs"));
    add(mathRow("FTEs freed = hours ÷ productive hrs", R.ftes === null ? "n/a" : R.ftes.toFixed(2)));
    add(mathRow("Value = hours × hourly × realization", money(R.value)));
    add(mathRow(`Cohere cost = usage ${money(R.usageCost)} + infra ${money(R.fixedInfra)} + fee ${money(R.platformFee)}`, money(R.cohereCost)));
    add(mathRow("Net annual value = value − Cohere cost", money(R.net)));
    add(mathRow("Annual ROI = net ÷ Cohere cost", R.roi === null ? "n/a" : pct(R.roi)));
    add(mathRow(`Break-even realization = ${money(R.cohereCost)} ÷ ${money(R.valueAt100)} (value at 100%)`, pct(R.breakEvenRealization)));
    add(mathRow(`Break-even adoption = (${money(R.fixedInfra)} + ${money(R.platformFee)}) ÷ ((${money(R.value)} − ${money(R.usageCost)}) × ${num(o.rampY3)}% Y3+ ramp)`,
      R.breakEvenAdoption === null ? "n/a, never breaks even" : pct(R.breakEvenAdoption) + " of modeled"));

    add(mathSection(`Multi-year (${my.N} yrs, ${fmtNum.format(o.discountRate)}% discount)`));
    add(mathRow("Ramp applied", `Y1 ${num(o.rampY1)}% · Y2 ${num(o.rampY2)}% · Y3+ ${num(o.rampY3)}% · growth ${num(o.growth)}%/yr`));
    add(mathRow(`At signing = implementation${my.feeBilling === "annual" ? " + Year-1 platform fee" : ""}`, money(-my.signing)));
    add(mathRow(`Fee billing: ${billingTxt(my.feeBilling)}`, my.feeBilling === "annual" ? "Y2+ at year start" : money(R.platformFee / 12) + "/mo"));
    add(mathRow(`Y1 benefit = ${money(R.value)} × ${num(o.rampY1)}% × (12 − ${my.m0}) ÷ 12`, money(my.years[0].benefit)));
    add(mathRow(`Y1 usage = ${money(R.usageCost)} × ${num(o.rampY1)}% × (12 − ${my.m0}) ÷ 12`, money(my.years[0].usage)));
    my.years.forEach((y) => add(mathRow(
      `Year ${y.t}: benefit ${fmtMoneyShort(y.benefit)} − usage ${fmtMoneyShort(y.usage)} − infra ${fmtMoneyShort(y.infra)}${y.fee ? " − fee " + fmtMoneyShort(y.fee) : ""}`,
      `net ${fmtMoneyShort(y.netcf)} · cum ${fmtMoneyShort(y.cum)}`)));
    add(mathRow(`NPV = Σ monthly cash flows ÷ (1 + ${num(o.discountRate)}%)^(month/12)`, money(my.npv)));
    add(mathRow("Multi-year ROI = (benefits − all costs) ÷ all costs", my.myRoi === null ? "n/a" : pct(my.myRoi)));
    add(mathRow("Payback = first month with cumulative cash > 0", my.paybackMonth === null ? "not within period" : `month ${my.paybackMonth}`));
    add(mathRow("IRR (annualized, monthly flows)", irrTxt(my.irr)));

    add(mathSection("Adoption sensitivity (steady-state year, Year 3+ adoption)"));
    R.sensitivity.forEach((s) => add(mathRow(
      `(${money(R.value)} − ${money(R.usageCost)}) × ${Math.round(s.scale * 100)}% × ${num(o.rampY3)}% − infra − fee`, money(s.net))));

    if (R.biz.enabled) {
      add(mathSection("Business impact (excluded from ROI & NPV)"));
      add(mathRow(`Earlier delivery = ${int(R.biz.monthsEarly)} mo × ${money(R.biz.valuePerMonth)}`, money(R.biz.revenue)));
      add(mathRow(`Customer-facing hours = ${int(R.biz.hoursAvoided)} × ${money(R.biz.valuePerHour)}`, money(R.biz.hoursValue)));
    }
  }

  /* ================= Render: print report ================= */

  function renderPrintReport(R) {
    const o = R.org, dep = R.dep, my = R.my;
    let html = `<h2>Assumptions</h2><table><tbody>` +
      `<tr><td>Knowledge workers in scope</td><td>${int(o.people)}</td></tr>` +
      `<tr><td>Fully loaded cost / person / yr</td><td>${money(o.annualCost)}</td></tr>` +
      `<tr><td>Productive hours / person / yr</td><td>${int(o.prodHours)}</td></tr>` +
      `<tr><td>Hourly rate</td><td>${R.hourly === null ? "n/a" : fmtUSD2.format(R.hourly) + " /hr"}</td></tr>` +
      `<tr><td>Realization rate</td><td>${num(o.realizationPct)}%</td></tr>` +
      `<tr><td>Implementation / services (at signing)</td><td>${money(o.implCost)}</td></tr>` +
      `<tr><td>Months to first value</td><td>${my.m0}</td></tr>` +
      `<tr><td>Adoption ramp</td><td>Y1 ${num(o.rampY1)}% · Y2 ${num(o.rampY2)}% · Y3+ ${num(o.rampY3)}%</td></tr>` +
      `<tr><td>Discount rate</td><td>${num(o.discountRate)}%</td></tr>` +
      `<tr><td>Annual volume growth</td><td>${num(o.growth)}%</td></tr>` +
      `</tbody></table>` +
      `<p class="note">All inputs are illustrative assumptions unless marked published.</p>`;

    html += `<h2>Deployment: ${escapeHtml(depLabel(R.selected))}</h2><table><tbody>`;
    if (R.selected === "api") {
      html += `<tr><td>Cost per model call (illustrative)</td><td>${fmtRate.format(dep.costPerQuery)}</td></tr>`;
    } else if (R.selected === "vault") {
      html += `<tr><td>Instances (illustrative)</td><td>${num(dep.instances)}</td></tr>` +
        `<tr><td>Hourly rate per instance (illustrative)</td><td>${fmtUSD2.format(dep.hourlyRate)}</td></tr>`;
      if (R.encrypted) html += `<tr><td>Model Vault Encrypted</td><td>${escapeHtml(VAULT_ENCRYPTED_NOTE)}</td></tr>`;
    } else {
      html += `<tr><td>GPUs (published: Command A+ runs on as few as 2× H100)</td><td>${num(dep.gpus)}</td></tr>` +
        `<tr><td>GPU hourly cost (illustrative)</td><td>${fmtUSD2.format(dep.gpuHourly)}</td></tr>` +
        `<tr><td>Operations / month (illustrative)</td><td>${money(dep.opsMonthly)}</td></tr>`;
    }
    html += `<tr><td>Platform / license fee / yr (illustrative)</td><td>${money(dep.platformFee)}</td></tr>` +
      `<tr><td>Fee billing</td><td>${billingTxt(my.feeBilling)}</td></tr></tbody></table>`;
    html += `<h3>Annual cost: all three options</h3><table class="compare">${compareTableHtml(R, false)}</table>` +
      `<p class="note">Modeled volume ${int(R.queries / 12)} model calls/month. ${escapeHtml(BREAKEVEN_TOOLTIP)}</p>`;

    html += `<h2>Use cases: annual impact</h2>`;
    const rows = [...R.on].sort((a, b) => b.value - a.value);
    if (!rows.length) {
      html += `<p class="note">No use cases switched on.</p>`;
    } else {
      html += `<table><thead><tr><th>Use case</th><th>Product</th><th>Adoption</th><th>Speed</th><th>Hrs saved</th><th>Value</th><th>Model calls / yr</th></tr></thead><tbody>`;
      rows.forEach((c) => {
        html += `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.tag || "—")}</td><td>${num(c.adoption)}%</td><td>${num(c.speed)}x</td>` +
          `<td>${int(c.saved)}</td><td>${money(c.value)}</td><td>${int(c.queries)}</td></tr>`;
      });
      html += `</tbody></table>`;
      html += `<h3>Evidence</h3>`;
      rows.forEach((c) => {
        const d = c.entry.def;
        const prefix = d.noteKind === "customer" ? "Customer result: " : d.noteKind === "reference" ? "Public reference: " : d.noteKind === "capability" ? "Published capability, not a customer result: " : "";
        const src = asList(d.source).map((u) => ` <span class="src">${escapeHtml(u)}</span>`).join("");
        html += `<p class="evidence">• <strong>${escapeHtml(c.name)}</strong>: ${prefix}${escapeHtml(d.note)}${src}</p>`;
      });
    }

    html += `<h2>${my.N}-year financials</h2>`;
    html += `<p class="note">NPV ${money(my.npv)} at ${num(o.discountRate)}% (monthly flows) · Payback ${my.paybackMonth === null ? "not within period" : my.paybackMonth + " months"} · ` +
      `Multi-year ROI ${my.myRoi === null ? "n/a" : pct(my.myRoi)} · IRR ${irrTxt(my.irr)}</p>`;
    html += `<table><thead><tr><th></th><th>Benefit</th><th>Cohere cost</th><th>Net cash flow</th><th>Cumulative</th></tr></thead><tbody>${yearRows(R, money)}</tbody></table>`;

    html += `<h2>Adoption sensitivity</h2><p class="note">Value depends on adoption, and adoption is a post-sales outcome. Steady-state year (Year 3+ adoption).</p>`;
    html += `<table><thead><tr><th>Share of modeled adoption</th>${R.sensitivity.map((s) => `<th>${Math.round(s.scale * 100)}%</th>`).join("")}</tr></thead>` +
      `<tbody><tr><td>Net annual value</td>${R.sensitivity.map((s) => `<td>${money(s.net)}</td>`).join("")}</tr></tbody></table>` +
      `<p class="note">Break-even adoption: ${R.breakEvenAdoption === null ? "n/a, never breaks even" : pct(R.breakEvenAdoption) + " of modeled adoption"}.</p>`;

    if (R.biz.enabled) {
      html += `<h2>Business impact <span class="note">(not included in ROI or NPV)</span></h2><table><tbody>` +
        `<tr><td>Months delivered earlier</td><td>${int(R.biz.monthsEarly)}</td></tr>` +
        `<tr><td>Value of earlier delivery</td><td>${money(R.biz.revenue)}</td></tr>` +
        `<tr><td>Customer-facing hours avoided / yr</td><td>${int(R.biz.hoursAvoided)}</td></tr>` +
        `<tr><td>Value of hours avoided</td><td>${money(R.biz.hoursValue)}</td></tr></tbody></table>`;
    }
    el.printReport.innerHTML = html;
  }

  /* ================= Recalc ================= */

  function recalc() {
    const R = computeAll();
    renderHeader(R);
    renderKpi(R);
    renderCards(R);
    renderDeployment(R);
    renderStats(R);
    renderUcChart(R);
    renderCumChart(R);
    renderSensChart(R);
    renderYearTable(R);
    renderMath(R);
    renderPrintReport(R);
  }

  ["bizMonths", "bizValuePerMonth", "bizCsat", "bizCsatCost"].forEach((id) => $(id).addEventListener("input", recalc));
  el.bizEnabled.addEventListener("change", () => {
    el.bizImpact.classList.toggle("on", el.bizEnabled.checked);
    recalc();
  });

  $("printBtn").addEventListener("click", () => window.print());

  function setMTab(name) {
    document.querySelectorAll(".maintab-btn").forEach((b) => b.classList.toggle("active", b.dataset.mtab === name));
    document.querySelectorAll(".mtab-pane").forEach((p) => p.classList.toggle("active", p.dataset.pane === name));
  }
  document.querySelectorAll(".maintab-btn").forEach((b) => b.addEventListener("click", () => setMTab(b.dataset.mtab)));
  document.querySelectorAll("[data-goto]").forEach((b) => b.addEventListener("click", () => setMTab(b.dataset.goto)));

  el.presentBtn.addEventListener("click", () => {
    const on = document.body.classList.toggle("present");
    el.presentBtn.setAttribute("aria-pressed", String(on));
    el.presentBtn.textContent = on ? "Exit presentation" : "Presentation mode";
    setMTab("business");
  });

  /* ================= Init ================= */

  setActivePreset("expected");
  applyIndustry();
})();
