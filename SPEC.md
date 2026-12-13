# Cohere Value Explorer: Spec & Devin Prompts

A single-page, no-build web app for modeling the value of Cohere North, Compass and models live on a customer call. It ports the layout and engine of **devin-value-explorer** to Cohere. Three things are new: a **deployment** step (Cohere's main differentiator), **adoption** as an explicit lever (the part post-sales owns), and a fix to how "months to first value" is handled.

New repo: **`cohere-value-explorer`**. This replaces the UI section of the earlier value-calculator spec. The cohere-learning-lab only links to this tool. It doesn't embed it.

---

## 0. Ground rules (apply to every prompt)

1. **Template, not copy.** Use `devin-value-explorer` for structure, styling, the engine pattern, print and presentation mode. **Do not carry over any Cognition or Devin content**: no customer names, notes, presets, product tags or ACU pricing.
2. **No invented facts.** Every default is either:
   - `published`: carries a `source` URL and `asOf` date, or
   - `assumption`: shown as "illustrative, replace with customer data."
   Customer-evidence notes appear **only** where a public source exists (see §3). Otherwise the card says *"No published Cohere metric. Use pilot data."*
3. **Unofficial.** The subtitle reads "An independent value model · not affiliated with or endorsed by Cohere." No Cohere logo. The text name "Cohere" is fine.
4. **Same stack.** Plain HTML/CSS/JS, open `index.html` directly, no dependencies. The engine goes in its own file (`engine.js`) so it can be tested in Node.

---

## 1. Layout

**Header:** Customer name · Industry · Prepared by · Presentation mode · Print / Save as PDF. Same as the Devin version.

**Sticky KPI bar (5):** Net annual value · NPV · Payback · Break-even realization · **Break-even adoption** (new).

**Tabs (4):**
1. **Your organization:** Organization · Financials. (Pricing moves to tab 3.)
2. **Where Cohere helps:** scenario presets, an industry example line, 8 use-case cards plus "Add your own."
3. **Deployment & cost** (new): deployment selector, the cost model for the selected option, a side-by-side table of all three options, and platform fees.
4. **The business case:** stat cards, value-by-use-case chart, cumulative cash chart, year table, optional business impact, "Show the math," and a new **adoption sensitivity** chart.

Presentation mode and print behave as in the Devin version, but use tab 4. The print report includes the deployment choice and its cost table.

---

## 2. Engine

### 2.1 Organization inputs (tab 1)
| Input | Default | Basis |
|---|---|---|
| Knowledge workers in scope | 2,000 | assumption |
| Fully loaded annual cost per person (USD) | 120,000 | assumption |
| Productive hours per person per year | 1,800 | assumption |
| Realization rate % | 75 | assumption |
| Period (yrs, 1–5) | 3 | assumption |
| Discount rate % | 10 | assumption ("customer's hurdle rate") |
| Adoption ramp Y1 / Y2 / Y3+ % | 60 / 90 / 100 | assumption |
| Volume growth %/yr | 0 | assumption |
| Months to first value | 2 | assumption |
| Implementation / services at signing (USD) | 150,000 | assumption ("FDE, partner, integration. Enter quote") |

`hourly = annualCost / prodHours`

### 2.2 Card formula (same as the Devin engine, with "share" renamed to adoption)
Per card: `volume` (units/yr), `hrs` (hours per unit today), `adoption` (% of this work done with Cohere), `speed` (x faster), `queriesPerUnit` (model calls per unit, used for API cost).

```
baseline   = volume * hrs
assisted   = baseline * adoption/100
saved      = assisted * (1 - 1/max(1, speed))
value      = saved * hourly * realization
queries    = volume * adoption/100 * queriesPerUnit       # per year
```

### 2.3 Deployment & cost (tab 3)
Pick one option. All three are always computed for the comparison table.

| Option | Recurring cost | Inputs (default, basis) |
|---|---|---|
| **Cohere API (SaaS)** | `queries * costPerQuery` | costPerQuery $0.02 (assumption: Cohere no longer publishes current per-token rates for Command, so enter the quote) |
| **Model Vault** (dedicated, Cohere-managed) | `instances * hourlyRate * 730 * 12` | instances 2 (assumption); hourlyRate $6.00 (assumption: "priced per instance by model and tier, see cohere.com/pricing") |
| **Private** (VPC / on-prem / air-gapped) | `gpus * gpuHourly * 730 * 12 + opsMonthly * 12` | gpus 2 (published: Command A+ runs on as few as 2× H100, cohere.com/blog/command-a-plus, May 2026); gpuHourly $3.00 (assumption); opsMonthly $10,000 (assumption) |

Plus, for every option: **annual platform / license fee** (North, Compass), default $150,000 (assumption: North and Compass pricing isn't published, so enter the quote). Optional **Model Vault Encrypted** checkbox that only adds a note: "Beta; supported models are limited, check docs." No cost change.

```
usageCost    = API: queries * costPerQuery          (scales with ramp and growth)
fixedInfra   = Vault or Private annual infra cost    (does NOT scale with ramp)
cohereCost   = usageCost + fixedInfra + platformFee
net          = value - cohereCost
roi          = net / cohereCost
```
**Breakeven volume** (shown in the comparison table): `vaultAnnual / 12 / costPerQuery` queries per month, and the same for Private. Tooltip: *"Below this volume, per-query API is cheaper. Dedicated is usually chosen for control, isolation and data residency, not cost, at lower volumes."*

### 2.4 New KPIs
```
breakEvenRealization = cohereCost / (value at 100% realization)          # as in Devin
breakEvenAdoption    = (fixedInfra + platformFee) / (value - usageCost)  # share of modeled adoption needed for net = 0
```
Show break-even adoption as "% of modeled adoption." If `value ≤ usageCost`, show "n/a, never breaks even." Tooltip: *"Adoption is the lever customer success owns."*

### 2.5 Multi-year (keep the Devin timing, with one fix)
Keep: at signing = implementation + Year-1 platform fee; later fees paid at the start of each year; ramp; growth; NPV on monthly flows; IRR; payback = first month with cumulative cash > 0.

**Fix:** in the Devin version, "months to first value" delays Year-1 benefit but doesn't reduce it, which overstates Year 1. Here:
```
Y1 benefit = value * rampY1 * (12 - m0) / 12
Y1 usage   = usageCost * rampY1 * (12 - m0) / 12
```
Fixed infrastructure (Vault or Private) is paid in full from month 1, because capacity runs before value arrives.

**Chart fix:** add a "Fee billing: annual upfront | monthly" toggle (default annual). Label each annual-fee drop on the cumulative chart ("Y2 fee"), so the sawtooth reads as intended rather than as a bug.

### 2.6 Adoption sensitivity (tab 4, new)
Bar chart of year-3 (steady-state) net value with every card's adoption scaled to 25%, 50%, 75% and 100% of modeled. Title: *"Value depends on adoption, and adoption is a post-sales outcome."*

---

## 3. Data (`data.js`)

### 3.1 Use-case cards
All `volume / hrs / adoption / speed / queriesPerUnit` values are **assumption**. `note` is the only place evidence appears.

| id | Name | Tag | Unit | vol | hrs | adopt% | speed | q/unit | Note (evidence) |
|---|---|---|---|---|---|---|---|---|---|
| research | Research & analysis | North agents | research requests | 5,000 | 4 | 30 | 3 | 20 | "RBC co-developed North for Banking; early uses include advice-centre support and capital-markets research." (RBC/Cohere announcement, Jan 2025, nasdaq.com press release) |
| search | Finding information | Compass | searches | 200,000 | 0.25 | 40 | 2 | 2 | "Draftwise: Cohere improved search result quality by 30%." (cohere.com/customer-stories) |
| support | Support triage & resolution | North | tickets | 20,000 | 2 | 40 | 2 | 10 | "CoreWeave: mean time to resolution from 4–8 days to 2–5 days, CSAT 4.9–5.0, rolled out in 90 days." (cohere.com/customer-stories/coreweave) |
| docs | Document processing & extraction | Parse | documents | 50,000 | 0.5 | 50 | 4 | 3 | No published Cohere metric. Use pilot data. |
| review | Contract & compliance review | North | contracts / filings | 2,000 | 3 | 30 | 2 | 15 | No published Cohere metric. Use pilot data. |
| drafting | Reports, memos & RFP responses | North | documents | 3,000 | 3 | 40 | 2 | 10 | No published Cohere metric. Use pilot data. |
| calls | Call & meeting summaries | Transcribe | hours of audio | 10,000 | 0.5 | 40 | 3 | 2 | No published Cohere metric. Use pilot data. |
| translate | Translation & multilingual work | Command A+ | documents | 5,000 | 1 | 40 | 3 | 5 | "Command A+ supports 48 languages." (docs.cohere.com, May 2026). This is a capability, not a customer result, so label it that way. |
| custom | Add your own | — | items | 100 | 4 | 40 | 3 | 5 | "Describe a workflow unique to this customer." |

Leave coding out. It overlaps with the Devin tool and isn't Cohere's main story.

Worked example (support card; org defaults except `hourly = 120,000 / 1,800 = 66.67`; realization 75%; API at $0.02/query):
- baseline 40,000 h → assisted 16,000 h → **saved 8,000 h** → **value $400,000/yr**
- queries = 20,000 × 0.40 × 10 = 80,000 → **usage $1,600/yr**
- with platformFee $150,000 and API deployment: **break-even adoption = 150,000 / (400,000 − 1,600) = 37.65%**; **break-even realization = 151,600 / 533,333 = 28.4%**
- Y1 with ramp 60% and m0 = 2: **benefit $200,000**, **usage $800**
- Vault 2 × $6 × 730 = **$8,760/month**; Private 2 × $3 × 730 + $10,000 = **$14,380/month**; API-vs-Vault breakeven = 8,760 / 0.02 = **438,000 queries/month**

### 3.2 Presets
Conservative / Expected / Aggressive set **adoption and speed** on every card. Expected = the card defaults. Conservative ≈ 0.6× adoption and 0.75× speed (minimum 1.5). Aggressive ≈ 1.5× adoption (maximum 80) and 1.5× speed. Label all presets as assumption.

### 3.3 Industries
Industry reorders cards and switches on its top three. Numbers never change. Example lines use **only publicly named relationships**:

| key | Label | Top 3 | Example line |
|---|---|---|---|
| financial | Financial services | research, review, support | "RBC and TD Bank work with Cohere." |
| public | Government & public sector | docs, research, translate | "Cohere has a partnership with the Government of Canada." |
| telecom | Telecom | support, search, calls | "Bell works with Cohere." |
| healthcare | Healthcare | docs, review, calls | "Ensemble partners with Cohere on healthcare AI." |
| tech | Technology | support, search, drafting | "CoreWeave and Notion use Cohere." |
| other | Other | research, search, support | — |

Each example line gets a `source` URL in `data.js`. If Devin can't find a public source for one, drop that line. Don't paraphrase it.

---

## 4. Tests (`tests/engine.test.js`, run with `node --test`, no dependencies)
- Support worked example: saved 8,000; value 400,000; usage 1,600.
- Break-even adoption 0.3765 (±0.0001); break-even realization 0.2843 (±0.0001).
- Y1 benefit with m0 = 2 and ramp 60% = 200,000 (this tests the fix).
- Vault monthly 8,760; Private monthly 14,380; breakeven 438,000.
- Speed < 1 → no savings. Adoption clamped to 0–100.
- `value ≤ usageCost` → break-even adoption returns null.
- Every `published` field in `data.js` has `source` and `asOf`; every card note without a source equals the "No published Cohere metric" string.
- No Devin/Cognition strings anywhere in the repo: grep for `Devin`, `ACU`, `Cognition`, `Nubank`, `Itaú` and fail the test if any appear (allow `devin-value-explorer` only in README credits).

---

## 5. Devin prompts

**Prompt 0: Create the repo**
> Create a new public GitHub repo `robkruns/cohere-value-explorer` with a README stub and an MIT license. Add this file as `SPEC.md` at the root. Read SPEC.md fully, then read `robkruns/devin-value-explorer` (index.html, styles.css, app.js, data.js) to learn the structure. Don't write app code yet. Reply with a short plan mapping each Devin file to its Cohere counterpart, and list anything in SPEC.md that looks ambiguous.

**Prompt 1: Engine + tests**
> In cohere-value-explorer, implement `engine.js` as pure functions (no DOM) covering SPEC §2: card math with adoption, the three deployment cost models, break-even realization and adoption, multi-year flows with the months-to-first-value fix, NPV, IRR, payback, and adoption sensitivity. Export the functions so `node --test` can import them and the browser can load them as a script. Write `tests/engine.test.js` with every test in SPEC §4 except the data and grep tests, using the worked numbers as expected values. Run `node --test` until it passes.

**Prompt 2: Data**
> Create `data.js` per SPEC §3: org defaults, deployment defaults, the 9 cards, presets and industries. Every default carries `basis` ("published" or "assumption"), and every published value carries `source` and `asOf`. Copy the evidence notes exactly as written in SPEC §3.1 and §3.3, with source URLs. Verify each URL resolves. If one doesn't, replace the note with the "No published Cohere metric" string and tell me which ones changed. Add the data and grep tests from §4 and run `node --test`.

**Prompt 3: UI (tabs 1, 2, 4)**
> Build `index.html`, `styles.css` and `app.js` using devin-value-explorer's layout and styles as the template: header, sticky KPI bar (now 5 KPIs), tab navigation, collapsible use-case cards with toggles and inline inputs, presets, industry reordering, stat cards, value-by-use-case and cumulative-cash SVG charts, year table, business impact, Show the math, presentation mode and print. All math must come from `engine.js`. Show a small "published" or "illustrative" pill next to every input. Also fix the two Devin chart issues: cap SVG text size so it doesn't scale up on wide screens, and size the value-by-use-case panel to its content. Leave a placeholder for tab 3.

**Prompt 4: Deployment & cost tab + adoption chart**
> Implement tab 3 per SPEC §2.3: the deployment selector, inputs for the selected option, the side-by-side annual cost table for all three options with breakeven volumes and the tooltip text, the platform fee, and the Model Vault Encrypted beta note. Wire the selected option into the KPI bar and business case. Add the fee-billing toggle and annual-fee labels on the cumulative chart (§2.5), and the adoption sensitivity chart on tab 4 (§2.6). Make sure the print report includes the deployment choice and the cost table.

**Prompt 5: Review pass**
> Review the whole repo against SPEC.md. (1) Recompute the §3.1 worked example in the browser and confirm every number matches. (2) Confirm there are no Devin or Cognition strings, customer names or pricing anywhere outside the README credit. (3) Check every published claim has a working source and no claim lacks one. (4) Test edge cases: 0 people in scope, all cards off, adoption 0, speed 1, period 1, m0 11. (5) Print to PDF and check the report. (6) Enable GitHub Pages from the main branch and give me the URL. List anything you changed.

---

## 6. Link from the learning lab (optional, later)
In cohere-learning-lab, add a "Value Explorer ↗" link in the header that opens the GitHub Pages URL, and one line in the README. No code sharing between the two repos.
