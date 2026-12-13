# Cohere Value Explorer

An independent value model for Cohere North, Compass and Cohere models ·
not affiliated with or endorsed by Cohere.

A single-page browser tool for modeling the business value of Cohere on a
customer call: where it saves time, what each deployment option costs, and
how the multi-year case and break-even points move as you change the inputs.
Plain HTML, CSS and JavaScript: no build step, no dependencies, no server.

## Quick start

1. Get the code:

   ```bash
   git clone https://github.com/robkruns/cohere-value-explorer.git
   cd cohere-value-explorer
   ```

   Or download the ZIP from GitHub (**Code → Download ZIP**) and unzip it.

2. Open `index.html` in a browser:

   - **macOS:** `open index.html`
   - **Windows:** `start index.html` (or double-click the file)
   - **Linux:** `xdg-open index.html`

   Any current Chrome, Edge, Firefox or Safari works. The page loads straight
   from the file system; nothing is fetched from the network.

3. Optional: serve it over HTTP instead (useful if a browser policy blocks
   `file://` pages):

   ```bash
   python3 -m http.server 8000
   # then open http://localhost:8000
   ```

## Running the tests

The calculation engine and data are covered by Node's built-in test runner.
You need Node.js 18 or later; there is nothing to install.

```bash
node --version   # v18+
node --test
```

The suite checks the worked example below, every break-even formula,
deployment costs, annual and monthly fee billing, payback and IRR, adoption
sensitivity, edge cases (0 people, all cards off, adoption 0, speed 1,
period 1, 11 months to first value), that every published figure has a
source and `asOf` date, and that no template branding or customer names
leak into the repo.

## Using the tool

**Header:** customer name, industry and prepared-by name (all appear in the
page title and the printed report), **Presentation mode**, and
**Print / Save as PDF**.

**KPI bar (sticky):** net annual value, NPV, payback, break-even realization
and break-even adoption. Updates live on every tab.

1. **Your organization:** knowledge workers in scope, fully loaded cost,
   productive hours, realization rate, and the multi-year inputs (period,
   discount rate, adoption ramp, volume growth, months to first value,
   implementation cost). Every input carries a basis pill: *illustrative*
   (an assumption to replace) or *published* (links to its source).
2. **Where Cohere helps:** Conservative / Expected / Aggressive presets,
   eight use-case cards plus one custom card. Each card has volume, hours
   per unit, adoption %, speed-up and model calls per unit, a live result,
   and the derived values for all three presets. Choosing an industry
   reorders the cards, switches on its top three and shows a published
   customer example; it never changes the numbers.
3. **Deployment & cost:** choose Cohere API (SaaS), Model Vault or Private
   deployment and enter that option's costs, the annual platform / license
   fee, and annual or monthly fee billing. A side-by-side table shows the
   annual cost of all three options and the monthly call volume where Model
   Vault or Private becomes cheaper than the API. Model Vault Encrypted is a
   checkbox that adds a note; it does not change cost.
4. **The business case:** stat cards, value-by-use-case and cumulative cash
   charts (with `Y2 fee`, `Y3 fee` markers under annual billing), the
   adoption sensitivity chart, the year-by-year table, an optional business
   impact section (excluded from ROI and NPV), and **Show the math**, which
   prints every formula with the current numbers.

**Presentation mode** jumps to the business case, hides the tabs and inputs,
and enlarges stats and charts for screen sharing.

**Print / Save as PDF** always prints the business case, whichever tab is
open: summary, deployment choice, the three-option cost table, assumptions,
use cases with evidence and sources, multi-year table and adoption
sensitivity. In the print dialog choose **Save as PDF** and enable
**Background graphics** for shaded tables.

## How the model works

Per use case, with `hourly = annual cost ÷ productive hours`:

```text
baseline = volume × hours per unit
assisted = baseline × adoption%
saved    = assisted × (1 − 1 / speed)        (speed below 1 saves nothing)
value    = saved × hourly × realization
calls    = volume × adoption% × calls per unit
```

Deployment cost (the platform / license fee applies to all three):

| Option | Annual cost |
| --- | --- |
| Cohere API | calls × cost per call |
| Model Vault | instances × hourly rate × 730 × 12 |
| Private | GPUs × GPU hourly × 730 × 12 + ops per month × 12 |

Break-even KPIs:

```text
break-even realization = Cohere cost ÷ value at 100% realization
break-even adoption    = (fixed infra + platform fee) ÷ ((value − usage cost) × Year-3 ramp)
```

Break-even adoption is a share of the modeled adoption in the steady-state
year, so it lines up with the sensitivity chart; it shows *n/a* when value
never covers usage cost.

Multi-year timing: implementation is paid at signing. With annual billing
the Year-1 fee is also paid at signing and later fees at the start of each
year; with monthly billing the fee is paid as fee ÷ 12 each month. Fixed
infrastructure runs monthly from month 1. The first *N* months of Year 1
have no benefit or usage cost. NPV discounts monthly flows; payback is the
first month with positive cumulative cash.

Adoption sensitivity shows a steady-state year (Year 3+ adoption):
`(value − usage) × scale × Year-3 ramp − fixed infra − platform fee` at 25%,
50%, 75% and 100% of modeled adoption.

### Worked example

Support card only, defaults, Cohere API: 20,000 tickets × 2 hrs = 40,000
baseline hours; 40% adoption = 16,000 assisted; 2× speed = 8,000 hours saved;
× $66.67/hr × 75% = **$400,000**. 80,000 calls × $0.02 = $1,600 usage.
Break-even realization 28.4%, break-even adoption 37.65% of modeled.
Model Vault at defaults costs $8,760/month and breaks even with the API at
438,000 calls/month.

## Sources and defaults

Every default is labeled. *Published* figures (customer results, Command A+
hardware) link to their source with an as-of date in `data.js`. Everything
else is an illustrative assumption: replace it with customer data and a
quote. Cohere does not publish current North, Compass or per-call pricing,
so cost inputs default to placeholders.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure; loads the three scripts below in order |
| `engine.js` | Pure calculation engine (no DOM); `window.CohereEngine` in the browser, CommonJS in Node |
| `data.js` | Defaults, deployment options, use cases, presets, industries and sources |
| `app.js` | Reads inputs, calls the engine, renders cards, charts, tables and the print report |
| `styles.css` | Screen, presentation and print styles |
| `tests/engine.test.js` | `node --test` suite |
| `SPEC.md` | Full specification |

## Credits

Structure adapted from
[robkruns/devin-value-explorer](https://github.com/robkruns/devin-value-explorer).
MIT licensed; see [LICENSE](LICENSE).
