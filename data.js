/* Cohere Value Explorer: defaults, use cases, presets and industries.
   Every default carries `basis`: "published" values also carry `source` and
   `asOf`; "assumption" values are illustrative and should be replaced with
   customer data. */

const NO_METRIC = "No published Cohere metric. Use pilot data.";

const ORG_DEFAULTS = {
  people:         { value: 2000,   basis: "assumption", label: "Knowledge workers in scope" },
  annualCost:     { value: 120000, basis: "assumption", label: "Fully loaded annual cost per person (USD)" },
  prodHours:      { value: 1800,   basis: "assumption", label: "Productive hours per person per year" },
  realizationPct: { value: 75,     basis: "assumption", label: "Realization rate %" },
};

const MULTIYEAR_DEFAULTS = {
  period:       { value: 3,      basis: "assumption", label: "Period (yrs)" },
  discountRate: { value: 10,     basis: "assumption", label: "Discount rate %", helper: "Customer's hurdle rate." },
  rampY1:       { value: 60,     basis: "assumption", label: "Adoption ramp Y1 %" },
  rampY2:       { value: 90,     basis: "assumption", label: "Adoption ramp Y2 %" },
  rampY3:       { value: 100,    basis: "assumption", label: "Adoption ramp Y3+ %" },
  growth:       { value: 0,      basis: "assumption", label: "Volume growth %/yr" },
  firstMonths:  { value: 2,      basis: "assumption", label: "Months to first value" },
  implCost:     { value: 150000, basis: "assumption", label: "Implementation / services at signing (USD)",
                  helper: "FDE, partner, integration. Enter quote." },
};

const DEPLOYMENT_OPTIONS = {
  api:     { label: "Cohere API (SaaS)", short: "API",
             blurb: "Pay per model call on Cohere's shared platform." },
  vault:   { label: "Model Vault", short: "Model Vault",
             blurb: "Dedicated, Cohere-managed model instances." },
  private: { label: "Private deployment", short: "Private",
             blurb: "Your VPC, on-prem or air-gapped GPUs, run by your team." },
};

const DEPLOYMENT_DEFAULTS = {
  selected: "api",
  costPerQuery: { value: 0.02, basis: "assumption", option: "api", label: "Cost per model call (USD)",
                  helper: "Cohere no longer publishes current per-token rates for Command, so enter the quote." },
  instances:    { value: 2, basis: "assumption", option: "vault", label: "Instances" },
  hourlyRate:   { value: 6.0, basis: "assumption", option: "vault", label: "Hourly rate per instance (USD)",
                  helper: "Priced per instance by model and tier, see cohere.com/pricing." },
  gpus:         { value: 2, basis: "published", option: "private", label: "GPUs",
                  helper: "Command A+ runs on as few as 2× H100.",
                  source: "https://cohere.com/blog/command-a-plus", asOf: "2026-05-20" },
  gpuHourly:    { value: 3.0, basis: "assumption", option: "private", label: "GPU hourly cost (USD)" },
  opsMonthly:   { value: 10000, basis: "assumption", option: "private", label: "Operations per month (USD)" },
  platformFee:  { value: 150000, basis: "assumption", label: "Annual platform / license fee (USD)",
                  helper: "North and Compass pricing isn't published, so enter the quote." },
};

const VAULT_ENCRYPTED_NOTE = "Beta; supported models are limited, check docs.";

const BREAKEVEN_TOOLTIP = "Below this volume, per-query API is cheaper. Dedicated is usually chosen for control, isolation and data residency, not cost, at lower volumes.";

/* Canonical order; an industry floats its top three to the front.
   Numbers are assumptions; `note` is the only place evidence appears.
   noteKind: "customer" (published customer result), "capability"
   (published product capability, not a customer result) or "none". */
const USE_CASES = [
  {
    id: "research", name: "Research & analysis", tag: "North agents", unit: "research requests",
    volume: 5000, hrs: 4, adoption: 30, speed: 3, queriesPerUnit: 20, basis: "assumption",
    noteKind: "customer",
    note: "RBC co-developed North for Banking; early uses include advice-centre support and capital-markets research.",
    source: "https://www.prnewswire.com/news-releases/rbc-and-cohere-partner-to-develop-the-next-generation-of-highly-secure-generative-ai-solutions-for-financial-services-302346783.html",
    asOf: "2025-01-09",
  },
  {
    id: "search", name: "Finding information", tag: "Compass", unit: "searches",
    volume: 200000, hrs: 0.25, adoption: 40, speed: 2, queriesPerUnit: 2, basis: "assumption",
    noteKind: "customer",
    note: "Draftwise: Cohere improved search result quality by 30%.",
    source: "https://cohere.com/customer-stories/draftwise", asOf: "2025-07-15",
  },
  {
    id: "support", name: "Support triage & resolution", tag: "North", unit: "tickets",
    volume: 20000, hrs: 2, adoption: 40, speed: 2, queriesPerUnit: 10, basis: "assumption",
    noteKind: "customer",
    note: "CoreWeave: mean time to resolution from 4–8 days to 2–5 days, CSAT 4.9–5.0, rolled out in 90 days.",
    source: "https://cohere.com/customer-stories/coreweave", asOf: "2026-02-03",
  },
  {
    id: "docs", name: "Document processing & extraction", tag: "Parse", unit: "documents",
    volume: 50000, hrs: 0.5, adoption: 50, speed: 4, queriesPerUnit: 3, basis: "assumption",
    noteKind: "none", note: NO_METRIC,
  },
  {
    id: "review", name: "Contract & compliance review", tag: "North", unit: "contracts / filings",
    volume: 2000, hrs: 3, adoption: 30, speed: 2, queriesPerUnit: 15, basis: "assumption",
    noteKind: "none", note: NO_METRIC,
  },
  {
    id: "drafting", name: "Reports, memos & RFP responses", tag: "North", unit: "documents",
    volume: 3000, hrs: 3, adoption: 40, speed: 2, queriesPerUnit: 10, basis: "assumption",
    noteKind: "none", note: NO_METRIC,
  },
  {
    id: "calls", name: "Call & meeting summaries", tag: "Transcribe", unit: "hours of audio",
    volume: 10000, hrs: 0.5, adoption: 40, speed: 3, queriesPerUnit: 2, basis: "assumption",
    noteKind: "none", note: NO_METRIC,
  },
  {
    id: "translate", name: "Translation & multilingual work", tag: "Command A+", unit: "documents",
    volume: 5000, hrs: 1, adoption: 40, speed: 3, queriesPerUnit: 5, basis: "assumption",
    noteKind: "capability",
    note: "Command A+ supports 48 languages.",
    source: "https://cohere.com/blog/command-a-plus", asOf: "2026-05-20",
  },
];

const CUSTOM_CASE = {
  id: "custom", name: "Add your own", tag: null, unit: "items",
  volume: 100, hrs: 4, adoption: 40, speed: 3, queriesPerUnit: 5, basis: "assumption",
  noteKind: "custom", note: "Describe a workflow unique to this customer.",
};

/* Presets set adoption and speed on every standard card, derived from the
   card defaults. Adoption rounds to whole percents, speed to the nearest 0.5. */
const roundHalf = (x) => Math.round(x * 2) / 2;
const PRESET_RULES = {
  conservative: { label: "Conservative", adoption: (a) => Math.round(a * 0.6),
                  speed: (s) => Math.max(1.5, roundHalf(s * 0.75)) },
  expected:     { label: "Expected", adoption: (a) => a, speed: (s) => s },
  aggressive:   { label: "Aggressive", adoption: (a) => Math.min(80, Math.round(a * 1.5)),
                  speed: (s) => roundHalf(s * 1.5) },
};
const PRESETS = Object.fromEntries(Object.entries(PRESET_RULES).map(([key, rule]) => [key, {
  label: rule.label,
  basis: "assumption",
  cards: Object.fromEntries(USE_CASES.map((u) => [u.id, {
    adoption: rule.adoption(u.adoption), speed: rule.speed(u.speed),
  }])),
}]));

/* Industry reorders cards and switches on its top three. Numbers never change.
   Example lines use only publicly named relationships, each with a source. */
const INDUSTRIES = {
  financial: {
    label: "Financial services", top: ["research", "review", "support"],
    example: "RBC and TD Bank work with Cohere.",
    source: [
      "https://www.prnewswire.com/news-releases/rbc-and-cohere-partner-to-develop-the-next-generation-of-highly-secure-generative-ai-solutions-for-financial-services-302346783.html",
      "https://stories.td.com/ca/en/news/2026-09-22-td-announces-2425-million-strategic-relationship-with-cohere",
    ],
  },
  public: {
    label: "Government & public sector", top: ["docs", "research", "translate"],
    example: "Cohere has a partnership with the Government of Canada.",
    source: "https://cohere.com/blog/cohere-partnership-canada-government",
  },
  telecom: {
    label: "Telecom", top: ["support", "search", "calls"],
    example: "Bell works with Cohere.",
    source: "https://www.bce.ca/news-and-media/newsroom?article=%2FBell-Canada-and-Cohere-forge-strategic-partnership-to-deliver-sovereign-AI-powered-solutions-for-government-and-business",
  },
  healthcare: {
    label: "Healthcare", top: ["docs", "review", "calls"],
    example: "Ensemble partners with Cohere on healthcare AI.",
    source: "https://cohere.com/blog/ensemble-partnership",
  },
  tech: {
    label: "Technology", top: ["support", "search", "drafting"],
    example: "CoreWeave and Notion use Cohere.",
    source: [
      "https://cohere.com/customer-stories/coreweave",
      "https://cohere.com/blog/enterprise-search",
    ],
  },
  other: {
    label: "Other", top: ["research", "search", "support"],
    example: null,
  },
};

if (typeof module === "object" && module.exports) {
  module.exports = {
    NO_METRIC, ORG_DEFAULTS, MULTIYEAR_DEFAULTS, DEPLOYMENT_OPTIONS, DEPLOYMENT_DEFAULTS,
    VAULT_ENCRYPTED_NOTE, BREAKEVEN_TOOLTIP, USE_CASES, CUSTOM_CASE, PRESETS, INDUSTRIES,
  };
}
