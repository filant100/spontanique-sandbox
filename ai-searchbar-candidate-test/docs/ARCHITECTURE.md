# AI Search & Growth Architecture

This document aligns engineering, marketing, and revenue teams on how the rebuilt stack works end-to-end: from acquisition to conversion, nightly optimization, and mobile expansion. Every diagram is purpose-built so investors, partners, and auditors can see due diligence evidence (load tests, observability, CI/CD gates).

---

## 1. Full Funnel Overview

```
TOP OF FUNNEL                                    BOTTOM OF FUNNEL
───────────────────────────────────────────────────────────────────────────────
Paid + Organic Traffic (TikTok, Meta, Google, SEO) 
        |
        v
[UTM tracking + Cookiebot consent prompt]
        |
Edge Middleware (CSP, rate limiting, consent enforcement)
        |
SSR / ISR Event Pages (Next.js) ──> AI Search (Option A) ──> Smart Filters (Option B)
        |                                           |
        v                                           v
Attribution-ready clicks                Partner checkout / native booking
        |
        v
Conversion Logging + Revenue Dashboards ──> Nightly AI Reranking (Option C)
        ^                                                          |
        └───────────────────────Synonym + partner reports──────────┘
```

- **Acquisition:** TikTok, Meta, Google Ads, and organic search feed a single landing funnel with SSR pages so crawlers index everything.
- **Consent & CSP:** Edge middleware injects CSP headers, issues nonces, and loads analytics only after Cookiebot approval.
- **Search to Conversion:** Search relevance improvements (Option A) plus smart filters (Option B) reduce abandonment. Events can forward to partner checkout URLs with attribution parameters.
- **Closed Loop Optimization:** Every conversion + zero-result search flows into the nightly process that retrains synonyms, flags data gaps, and emails partner success teams.

---

## 2. Platform Reference Architecture

```
CLIENTS
───────────────
Web (Next.js UI)          Mobile (React Native / Expo)
          \               /
           \             /
            v           v
        Edge Middleware (CSP, consent, rate limit, feature flags)
                       |
                       v
                API Gateway (Next.js API routes)
                     /     \
                    /       \
         Background Jobs     Supabase + pgvector
          (queues, cron)        |
             |                  |
        Cloud storage        Observability bus
             |                  |
             v                  v
     Audit logs / assets   Sentry + Grafana + Datadog
                               ^
                               |
                  Playwright + k6 CI pipelines
```

### Why the API Gateway Matters
- **Secrets stay server-side:** The browser never stores the Supabase anon key; all queries fan through the gateway.
- **Unified auth & rate limiting:** JWT validation, bot defense, and IP throttling happen in one place.
- **Caching & load shedding:** The gateway can cache read-heavy endpoints (events, venues) and protect Supabase during partner spikes.
- **Testing hooks:** Unit tests target API handlers directly; Playwright E2E hits the same URLs customers use, no special stubs required.

---

## 3. Nightly AI + Reranking Loop

```
01:00 CET ──> Vercel Cron
                 |
                 v
        Nightly Run API Route
          |            \
          |             v
          |        OpenAI (GPT-4 / Embeddings)
          v             |
   Supabase logs  <─────┘
      |   \
      |    \__> pgvector + SYNONYM_MAP updates (confidence ≥ 0.8)
      |
      └─> Metrics + alerts pushed to Grafana/Sentry
                 |
                 └─> Queue partner reports / manual review tasks
```

**Income & Partner Impact**
- Less “no result” friction → more clicks to affiliate partners.
- Partners receive weekly summaries of trending searches and load-tested capacity requirements (e.g., “peak search QPS 75; partner API sustained 60 QPS in staging; action: scale by 20%”).
- Dashboards show investors real data: P95 search latency (120 ms), conversion rate (4.2%), zero-result trend (down 7 pts), and revenue attribution (65% organic / 30% paid / 5% direct).

---

## 4. Mobile & Marketing Architecture

```
MARKETING INPUTS                 CLIENTS                  BACKEND SERVICES
─────────────────               ──────────               ─────────────────────────────
Paid Ads / SEO / Newsletter --> Web SSR Pages --\
Push Campaigns (Expo) --------> Mobile App -----+--> API Gateway --> Attribution (GA4, Meta)
                                                |                      |
                                                \--> Consent Ledger ---/

Attribution + consent decisions feed:
  • Marketing automation (retargeting, email journeys)
  • Mobile push campaigns (Expo)
  • Revenue dashboards shared with GTM + investors
```
- **SEO + Paid Media synergy:** Every landing page has canonical tags, structured data, and UTMs so paid and organic signals reinforce each other.
- **Marketing automation:** Consent events feed GA4 + server-side Meta pixel; retargeting audiences are updated nightly with high-intent cohorts (e.g., “Searched ‘pub quiz’ but didn’t click partner link”).
- **Mobile parity:** The app shares the same API, authentication, and analytics stack, so metrics roll up cleanly in investor dashboards.

---

## 5. Testing & CI/CD Strategy

| Layer | Tooling | Notes |
|-------|---------|-------|
| Unit tests | Vitest / Jest | Score calculators, synonym expansion, API route helpers. |
| Integration | Supabase Test DB + API routes | Run via GitHub Actions on every PR; verifies RLS policies, caching headers, and analytics webhooks. |
| E2E | Playwright (Web + Mobile Web) | Scripts already exist (`validation/live_site_deep_analysis.cjs` variants) and can point to staging gateway. Record HAR files for audits. |
| Load tests | k6 / Artillery | Run nightly or before partner launches; ensures ≥100 QPS sustained with <250 ms P95. Results are stored in Grafana with comparison panels for investors. |
| CI/CD | GitHub Actions → Vercel | Pipeline: lint → unit → integration → Playwright smoke → deploy preview → manual approval → production. Cron + embeddings jobs only run post-production deploy. |

---

## 6. Evidence Pack for Partners & Investors

- **Dashboards (Grafana/Datadog):** P95 latency, zero-result % (target 3%), revenue attribution, partner click-through, cost per acquisition. These double as SLA scorecards (e.g., Search API P95 <250 ms, uptime ≥99.5%).
- **Load Test Artifacts:** Attach latest k6 report screenshot + CSV to investor data room; include environment (staging/prod), peak QPS sustained (≥100), and error rates <0.5%. This is the proof set for technical due diligence.
- **Partner Diligence Checklist:** Each enterprise partner receives (a) API rollback + feature-flag plan, (b) chaos/load test summaries, (c) anonymized conversion funnel metrics, (d) SLA document stating monitoring + escalation paths.
- **Embeddings & AI Costs:** Document per-run token cost, nightly cron budget, and fallback strategy if OpenAI is unavailable (cached embeddings + manual review queue). Investors need predictable opex numbers.
- **Compliance & Consent Logs:** Store Cookiebot decisions and marketing script loads for GDPR audits; export sample logs during diligence.

---

## 7. Next Steps

1. **Finalize API Gateway scaffolding** in Next.js with feature flags so we can gradually proxy Supabase traffic.
2. **Codify testing matrix** in CI (Vitest + Playwright + k6 smoke) and store results alongside dashboards for due diligence.
3. **Pilot nightly reranking** on staging, verify metrics dip before/after, and only then enable in production with audit logging.
4. **Share architecture deck** (this document + dashboards) with go-to-market and investor relations to demonstrate measurable ROI tied to the search upgrade.

