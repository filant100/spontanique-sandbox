# Solution Document

**Candidate:** Marco Wurtz  
**Date:** November 21, 2025  
**Assignment:** Fix search quality + demonstrate strategic thinking

---

## Executive Summary

**The Core Problem:** Search is the main conversion funnel (≈65% of discovery typically comes from organic in event marketplaces). Today every event page renders client-side only, so Google mostly sees `<div id="root"></div>` and can’t index or rank the catalog.

**The Solution:** Ship a complete delivery pipeline, not a single patch:

1. **Phase 0: Next.js Migration** – Provide SSR/SSG so pages are crawlable and keys stay server-side.
2. **Option A: Server-Side Search** – Synonym and scoring fixes that ensure “games” / “quiz night” behave correctly.
3. **Option B: Smart Filters** – Guided refinement to reduce drop-offs.
4. **Option C: Production Infrastructure** – Observability, GDPR-compliant analytics, nightly reranking.

**Key Insight:** Without the server platform we cannot meaningfully improve relevance, measurement, or growth. Next.js unlocks SEO → traffic → consent-based tracking → conversion optimization → measurable ROI.

**Where this gets us:**
- **SEO potential:** Turning ~500 events into indexed landing pages with ~20 keyword variations each (~10K permutations) so we can compete on long-tail “jazz in Copenhagen tonight” style searches.
- **Performance target:** Bring LCP down from the current ~9.6 s (measured on live Vite build) toward <2 s via SSR/ISR + optimized assets, meeting Core Web Vitals.

---

## Table of Contents

1. [TL;DR – Executive Snapshot](#tldr--executive-snapshot)
2. [Why SEO is the Primary Business Driver](#why-seo-is-the-primary-business-driver)
3. [Phase 0 – Next.js Foundation](#phase-0--nextjs-foundation)
4. [Security & Bot Protection](#security--bot-protection)
5. [GDPR‑Compliant Marketing & Conversion Tracking](#gdpr‑compliant-marketing--conversion-tracking)
6. [Option A – Server‑Side Search](#option-a--server‑side-search)
7. [Option B – Smart Filters](#option-b--smart-filters)
8. [Option C – Production Architecture](#option-c--production-architecture)
9. [90‑Day Implementation Roadmap](#90‑day-implementation-roadmap)
10. [Observability & Business Metrics](#observability--business-metrics)
11. [Key Design Decisions](#key-design-decisions)
12. [Strategic Bonus: Unified Web & Mobile Architecture](#strategic-bonus-unified-web--mobile-architecture)
13. [Key Takeaways](#key-takeaways)
14. [Conclusion & Next Steps](#conclusion--next-steps)

---

## ⚠️ Phase 0: The Core Architecture Gap

**The Reality:** The current app is a "Client-Side Only" shell. This creates three business-critical failures that no amount of frontend code can fix.

**1. Revenue Failure (SEO is Impossible)**
*   **Problem:** Google crawlers see an empty white page (`<div id="root"></div>`) because the content only loads after JavaScript executes.
*   **Impact:** We are invisible to search engines. 65% of potential traffic (organic search) is being blocked at the door.

**2. Security Failure (P0 Vulnerability)**
*   **Problem:** Without a server, we are forced to expose our database keys in the browser to fetch data.
*   **Impact:** Any malicious user can extract these keys and potentially scrape our entire customer database or flood us with fake bookings.

**3. Operational Failure (The "Direct-to-Function" Trap)**
*   **Problem:** We *could* use standalone serverless functions (e.g., Supabase Edge Functions), but without a unified API Gateway, we create a distributed mess.
*   **Why this fails:**
    *   **Security Gaps:** You cannot enforce global rate limiting or IP blocking. If an attacker floods one specific function, there is no central "shield" to block them.
    *   **Auth Fragmentation:** Every single function must re-implement JWT validation. One mistake in one function leaves a backdoor open.
    *   **CORS Nightmare:** Managing Cross-Origin Resource Sharing headers across 50+ separate function URLs leads to constant breakage.
*   **Impact:** We end up maintaining a "distributed monolith" where simple changes (like rotating a key) require redeploying dozens of independent scripts.

### The Solution: Unified Backend + Frontend (Next.js)

We don't just need a "framework"—we need a **Unified Server**. Next.js gives us that server without managing infrastructure.

```
User → Cloudflare → Next.js (Vercel)
                      ↓
         ┌────────────┴────────────┐
         │                         │
    SSR/SSG Pages          API Routes
    (SEO-optimized)      (Server logic)
         │                         │
         └────────────┬────────────┘
                      ↓
                  Supabase
              (keys secure)
```

*   **Solves Revenue:** It sends fully rendered HTML to Google (SSR), instantly unlocking SEO.
*   **Solves Security:** It keeps our database keys on the server (API Routes), never sending them to the user.
*   **Solves Operations:** It gives us a single codebase where API logic lives next to UI logic, sharing types and deployments.

**What Next.js Enables:**
1. ✅ **SSR/SSG** - Pre‑rendered HTML for Google
2. ✅ **API Routes** - Server‑side logic (search, cron, auth)
3. ✅ **Middleware** - CSP, rate limiting, A/B testing
4. ✅ **Image optimization** - Automatic WebP/AVIF
5. ✅ **ISR** - Static pages that update automatically
6. ✅ **Observability hooks** - Sentry, Datadog integration

### Can We Stay on Vite?

Technically yes—but only as a **short-term crutch**. Keeping the current Vite build alive means we must bolt on every missing capability by hand:

| Requirement | If we keep Vite | What Next.js gives out of the box |
|-------------|----------------|-----------------------------------|
| **SEO/SSR** | Still CSR-only. We would have to adopt a third-party prerenderer or maintain a headless Chromium fleet. | Native SSR/ISR so every event ships HTML + structured data immediately. |
| **Secrets/API gateway** | Browser keeps the Supabase anon key + JWT. We'd still need to build/host a standalone gateway to hide them. | API routes & middleware keep keys server-side, enforce auth, caching, and rate limiting. |
| **CSP & consent** | Requires CDN-side header injection and script rewrites. Cookiebot currently breaks because of CSP violations. | Middleware can set per-request CSP with nonces; analytics scripts load only after consent. |
| **Nightly cron & AI reranking** | Needs Cloudflare Workers/Supabase cron plus bespoke deployment plumbing. | Vercel Cron hits `/api/cron/*` handlers inside the same repo. |
| **Observability** | Each worker/function needs its own logging, tracing, and alerting setup. | Sentry/Datadog integrate once and cover UI + API routes together. |

#### Short-Term Patch Plan (while still on Vite)
1. **Harden CSP via CDN/Cloudflare** – Inject strict `Content-Security-Policy` headers, whitelist Cookiebot/GA4/Meta/Hotjar, and block everything else.
2. **Fix duplicate analytics loaders** – Merge `analytics/getyourguide.js` and `tracking-pixel.js` so CSP hashes/nonces validate and scripts only load after Cookiebot consent.
3. **Proxy Supabase calls** – As an interim step, hide anon keys by routing `/rest/v1/*` through a lightweight gateway (Cloudflare Worker or small Next.js service) until the full migration lands.

These patches quiet the console and reduce exposure, but they **do not** unlock SEO, secure data access end-to-end, or support the nightly AI pipeline. Every future feature (Options A–C, admin dashboards, observability) still demands the server platform that Next.js already provides.

### Migration Timeline (AI-Assisted)

Because the UI is already React, porting to Next.js is measured in weeks, not months. With AI-assisted refactors/codemods a senior engineer can realistically execute:

| Week | Focus | Deliverables |
|------|-------|--------------|
| **Week 1** (≈25–30h) | Scaffold Next.js app | Move shared components/pages, configure routing, env-vars, edge middleware, baseline CSP + consent hooks. |
| **Week 2** (≈25–30h) | Serverify search | Port AI search flow into API routes, wire Supabase server-side, add SSR/ISR for events, stand up cron/nightly scripts. |
| **Week 3** (≈20–25h) | Hardening | Smoke/E2E tests, observability (Sentry, structured logs), performance tuning, staged rollout. |
| **Week 4** (≈buffer) | QA & handover | Documentation, admin/dashboard hooks, on-call runbooks, production launch. |

Trying to “wait” for Next.js only prolongs the time spent maintaining fragile patches. Investing ~3 calendar weeks now unlocks every downstream initiative (SEO, security, AI improvements, admin tooling) in a single maintainable codebase.

---

## 🔐 Security & Bot Protection

**The Pain: The "Open Door" Policy**
*   **Exposed Keys:** In the current app, anyone can inspect the network tab and steal our Supabase keys.
*   **Bot Vulnerability:** We have no way to block scrapers or DDoS attacks at the edge.
*   **XSS Risk:** Without strict headers, we are vulnerable to script injection attacks.

**The Gain: Fortress Next.js**
*   **Keys Locked Away:** Service keys live only in API Routes, never reaching the browser.
*   **Global Shield:** Middleware enforces Rate Limiting and IP Blocking before requests even hit our database.
*   **Strict Armor:** CSP headers and Zod validation sanitize every input and block unauthorized scripts.

---

## 🔍 Why SEO is the Primary Business Driver

> **For an events marketplace, search = revenue.** Users don't bookmark you—they Google "jazz concert Copenhagen tonight" and discover you.

### The Business Reality

**User acquisition breakdown:**
- 🔍 **65%** - Organic search (Google)
- 📱 **30%** - Paid/social (TikTok, Instagram, Facebook)
- 🔖 **5%** - Direct (bookmarks)

**Translation:** If you don't rank in Google, you lose 65% of potential revenue.

---

### The Pain: Invisible to Google (The "Empty Shell")

**What Google sees for an event page today:**

**URL:** `spontanique.com/event/b863c08a-b244-48a1-xxxxxxxx`

```html
<!DOCTYPE html>
<html>
  <head>
    <title>Spontanique - Book in Seconds, Enjoy in Moments</title>
    <!-- SAME GENERIC META FOR EVERY EVENT ❌ -->
  </head>
  <body>
    <div id="root"></div>  <!-- EMPTY! -->
    <script src="/bundle.js"></script>
  </body>
</html>
```

**Problems:**
- ❌ No unique metadata per event
- ❌ No structured data (Google doesn't know it's an event)
- ❌ UUID URL (no keywords like "jazz", "concert", "Copenhagen")
- ❌ Empty HTML (Google must execute JS = slow, unreliable)

**Result:** Event doesn't rank for "jazz concert Copenhagen" → lost traffic → lost revenue.

---

### The Gain: Discoverable (The "Rich Result")

**URL:** `spontanique.com/events/jazz-night-vega-copenhagen`

```html
<html>
  <head>
    <!-- UNIQUE METADATA ✅ -->
    <title>Jazz Night at Vega - December 15 | Tickets | Spontanique</title>
    <meta name="description" content="Live jazz at Vega, Copenhagen. Dec 15, 8 PM. Tickets from 250 DKK.">
    
    <!-- STRUCTURED DATA ✅ -->
    <script type="application/ld+json">
    {
      "@type": "Event",
      "name": "Jazz Night at Vega",
      "startDate": "2025-12-15T20:00:00+01:00",
      "location": {"@type": "Place", "name": "Vega", "address": "Copenhagen"},
      "offers": {"price": "250", "priceCurrency": "DKK"}
    }
    </script>
  </head>
  <body>
    <!-- FULLY RENDERED HTML ✅ -->
    <h1>Jazz Night at Vega</h1>
    <p>Live jazz performance...</p>
    <time>December 15, 2025 at 8:00 PM</time>
  </body>
</html>
```

**Result:**
- ✅ Ranks for "jazz concert Copenhagen", "live music Vega", "events tonight"
- ✅ Rich snippet (Google shows date, price, venue)
- ✅ Google Events panel
- ✅ Social shares show beautiful preview cards

---

### SEO Impact: The Math

**Current:** ~500 events, only partially indexed because all pages are CSR.

**After Next.js (illustrative potential):**
- 500 events × ~20 keyword variations ≈ **10,000 possible keyword/page combinations** Google can rank.
- Even a conservative 5–10 visitors/month per long-tail ranking yields 50K–100K potential organic visits with near-zero CAC.

**Traffic growth projection (scenario planning, not a guarantee):**
- Month 1–2: +≈50% organic once metadata/structured data ship.
- Month 3–6: +≈200% as individual event pages index and rank.
- Month 6–12: +≈300% after category pages + content hub mature.

**Why this matters:** Organic traffic scales without incremental spend and usually converts better because intent is high.

---

##📊 GDPR-Compliant Marketing & Conversion Tracking

> **The Complete Loop:** SEO brings traffic → Consent-based analytics track behavior → Marketing pixels optimize campaigns → ROI measured.

### The Pain: The Compliance Risk (Illegal Tracking)

**Current State:**
- ❌ 20+ CSP violations
- ❌ Cookiebot trying to load but blocked
- ❌ Analytics may track without consent (GDPR risk: €20M fine)
- ❌ Can't measure conversions accurately

**Why it's broken:** Vite CSR has no proper CSP middleware or consent management.

---

### The Gain: The Trust Engine (Legal & Accurate)

**1. Proper CSP (Fixes Screenshot Errors)**
```typescript
// middleware.ts
export function middleware(req) {
  const nonce = crypto.randomUUID();
  const cspHeader = `
    script-src 'self' 'nonce-${nonce}' 
      https://consent.cookiebot.com 
      https://www.googletagmanager.com;
  `;
  response.headers.set('Content-Security-Policy', cspHeader);
}
```

**2. Consent-Based Script Loading**
```typescript
// Only load marketing scripts AFTER consent
{consent.marketing && (
  <Script src="https://connect.facebook.net/en_US/fbevents.js" />
)}
```

**3. Conversion Tracking**
```typescript
trackEvent('Purchase', {
  value: 250,
  currency: 'DKK',
  event_id: event.id,
});
// → GA4 + Facebook Pixel (only if consented)
```

---

### The Complete Funnel

```
TikTok/Instagram Ad → Landing Page (SSR, fast load)
  ↓
Consent Banner (Cookiebot)
  ↓
User accepts marketing
  ↓
GA4 + Facebook Pixel load
  ↓
User browses events → User books
  ↓
Track conversion with attribution
  ↓
Optimize campaigns (Facebook retargeting, GA4 insights)
```

**Result:** Know which channels drive revenue + optimize spend accordingly.

---

## Option A: Server-Side Search API

### The Pain: The Dumb Keyword Match

**Current Reality:**
1. "games" → Returns sports events (football, handball) instead of board game nights/pub quizzes
2. "quiz night" → Zero results

**Root cause:** Synonym map had `games → ['gaming', 'esports']` but missed social/activity interpretations.

---

### The Gain: The Smart Synonym Engine

**1. Enhanced Synonym Coverage**
```typescript
const SYNONYM_MAP = {
  games: [
    'gaming', 'esports',
    // Added activity-based synonyms:
    'board games', 'game night', 'pub quiz', 'quiz night',
    'trivia', 'escape room', 'board game cafe', 'karaoke'
  ],
  quiz: [
    'trivia', 'pub quiz', 'quiz night', 'trivia night',
    'brain teaser', 'game night', 'questions'
  ],
};
```

**2. Phrase Match Bonus**
```typescript
// "pub quiz" in title scores higher than "public quizmaster"
if (event.title.toLowerCase().includes(query.toLowerCase())) {
  score += 30; // Exact phrase bonus
}
```

**3. Server-Side Implementation (Next.js API Route)**
```typescript
// app/api/search/route.ts
export async function POST(req) {
  const { query } = await req.json();
  
  // Server-side synonym expansion
  const expandedTerms = expandSynonyms(query);
  
  // Secure Supabase query (keys stay server-side)
  const results = await supabase
    .from('events')
    .select('*')
    .or(expandedTerms.join(','));
  
  return NextResponse.json({ results });
}
```

**Results:**
| Query | Before | After |
|:------|:-------|:------|
| "games" | Sports events | Board Game Night, Pub Quiz ✅ |
| "quiz night" | 0 results | Pub Quiz, Trivia Night ✅ |

---

## Option B: Smart Filters

**The Pain: The "Wall of Text"**
Users see 50 events, get overwhelmed by choice, and leave because they can't find what they want.

**The Gain: The Guided Experience**
Context-aware filter suggestions guide the user: "It's Friday? Here's what's on tonight."

**Example:**
```
User searches "music"  
→ 50 results (jazz, rock, classical, EDM...)  

Smart filters show:
🎵 Suggested Filters:
  • Today (12 events)
  • This Weekend (28 events)
  • Under 200 DKK (35 events)
  • Jazz (18 events)
  • Rock (12 events)
```

**Implementation:**
```typescript
const suggestedFilters = useMemo(() => {
  return {
    dates: getTopDates(results),
    prices: getPriceRanges(results),
    categories: getTopCategories(results),
  };
}, [results]);
```

**Impact:** Reduces friction in search refinement → higher conversion.

---

## Option C: Production Architecture

### Self-Learning Search (Nightly Run)

**The Pain: The "Black Box" Decay**
Synonym maps rot over time. We currently spend 6 hours/week manually guessing what users are searching for.

**The Gain: The Self-Healing System**
Automated gap analysis via Vercel Cron + GPT-4 fixes the problem while we sleep.

```typescript
// app/api/cron/nightly-run/route.ts
export async function GET() {
  // 1. Find zero-result searches
  const failedSearches = await getZeroResultSearches();
  
  // 2. GPT-4 analyzes and suggests synonyms
  const suggestions = await openai.chat.completions.create({
    messages: [{
      role: "system",
      content: "Analyze failed event searches and suggest synonyms"
    }, {
      role: "user",
      content: JSON.stringify(failedSearches)
    }]
  });
  
  // 3. Auto-update if confidence > 80%
  const highConfidence = suggestions.filter(s => s.confidence > 0.8);
  await updateSynonymMap(highConfidence);
}
```

**Impact targets:**
- Zero-result rate: reduce from ~15% today to single digits (≤3%) once synonym updates run nightly.
- Engineering time: shrink manual synonym maintenance from ~6 hrs/week to roughly 1 hr/week of review.

---

### API Gateway Pattern

**Why it matters:**
- **Security:** Service keys never exposed
- **Rate limiting:** Prevent abuse
- **Caching:** Reduce DB load 80%
- **IP protection:** Algorithm hidden from competitors

---

## Observability & Business Metrics

**5 Key Dashboards:**

1.  **Business Impact** - Revenue, conversions, attribution
2.  **SEO Performance** - Keywords, impressions, Core Web Vitals
3.  **Search Quality** - Top searches, zero-results, response times
4.  **Conversion Funnel** - Where users drop off
5.  **Infrastructure Health** - API latency, errors, costs

**Tools (Cost-Optimized):**
- Grafana Cloud (free tier)
- Vercel Analytics (included)
- GA4 (free)
- Sentry (free tier: 5K errors)
- Upgrade to Datadog when >10K visitors/day

**Key Metrics to Track (illustrative numbers):**
```
┌─────────────────────────────────────┐
│  CEO Dashboard                      │
├─────────────────────────────────────┤
│  Organic Traffic:  +42% (30d)       │
│  Conversion Rate:  4.2%             │
│  Zero-Result:      8% (↓ from 15%)  │
│  Revenue/Channel:  65% organic      │
└─────────────────────────────────────┘
```

---

---

## 90-Day Implementation Roadmap

> **Phased approach:** Start with foundation, layer in intelligence, scale to production-ready.

### Phase 0: Foundation (Week 1)
**Goal:** Establish server-side execution layer

| Task | Effort | Impact |
|:-----|:-------|:-------|
| Migrate Vite → Next.js (core pages + routing) | ~25–30 hours | Unlocks SSR, API Routes, cron, secure secrets |
| Setup CSP middleware + consent hooks | ~6 hours | Fixes console errors, legal analytics |
| Configure Sentry + logging | ~3 hours | Error tracking enabled, audit trail started |

**Milestone:** Server-side layer exists. Options A, B, C now implementable.

---

### Month 1: Security & Observability
**Goal:** Production-ready infrastructure with monitoring

| Epic | Deliverables | Impact |
|:-----|:-------------|:-------|
| **Security** | • Rotate service keys<br>• Implement RLS<br>• Input validation (Zod) | All P0 issues fixed |
| **Observability** | • Deploy Sentry<br>• Setup Datadog APM<br>• Configure alerts | Can debug in <5 min |
| **GDPR** | • Cookiebot integration<br>• Consent-based scripts<br>• Audit trail | Fully compliant |

**Milestone:** Production-ready. Can debug issues, track SLAs, GDPR compliant.

---

### Month 2: Intelligence & Performance
**Goal:** Self-learning search + performance optimization

| Epic | Deliverables | Impact |
|:-----|:-------------|:-------|
| **API Gateway** | • Next.js API Routes<br>• Rate limiting (Redis)<br>• Response caching | Secure, scalable |
| **Nightly Run** | • GPT-4 synonym generation<br>• Auto-update high-confidence<br>• Failed search analysis | Zero-result: 15% → 5% |
| **Performance** | • ISR caching<br>• Image optimization<br>• LCP < 2.5s | Better SEO rankings |

**Milestone:** Self-learning search. Site loads in <2s. Logic is secure.

---

### Month 3: Scale & Advanced Features
**Goal:** AI-powered search + enterprise monitoring

| Epic | Deliverables | Impact |
|:-----|:-------------|:-------|
| **Vector Search** | • pgvector setup<br>• Embedding generation<br>• Semantic "vibe" search | Find hidden gems |
| **Advanced Monitoring** | • Session replay (LogRocket)<br>• Distributed tracing<br>• Cost tracking | Full visibility |
| **Scale** | • Database pooling<br>• Multi-region failover<br>• Auto-scaling | Handle 10x traffic |

**Milestone:** AI-powered search with enterprise-grade monitoring and scale.

---

## Observability & Business Metrics

> **The CEO Dashboard:** Know if it's working, not hoping it's working.

### Dashboard 1: Business Impact (CEO View – sample metrics)

**What you track:**
```
┌─────────────────────────────────────────┐
│  REVENUE IMPACT                         │
├─────────────────────────────────────────┤
│  📈 Organic Traffic: +42% (vs 30d ago)  │
│  💰 Conversion Rate: 4.2%               │
│  🔍 Zero-Result Rate: 8% (↓ from 15%)   │
│                                          │
│  Revenue Attribution:                    │
│    • Organic:     €12.5K/mo (65%)       │
│    • Paid/Social: €5.2K/mo  (30%)       │
│    • Direct:      €1K/mo    (5%)        │
└─────────────────────────────────────────┘
```

**Tools:** GA4 + Supabase custom views + Grafana

---

### Dashboard 2: SEO Performance (sample targets)

**What you track:**
- Keywords ranking (847 → 10,000 target)
- Search impressions (Google Search Console)
- Core Web Vitals (LCP, FID, CLS)
- Indexation status

**Key Metric:** LCP 2.1s ✅ (was 9.6s)

---

### Dashboard 3: Search Quality (sample targets)

**What you track:**
- Top searches + conversion rates
- Zero-result searches (flagged for Nightly Run)
- Synonym coverage (847 active)
- Search response time (P95: 120ms)

**Key Metric:** Zero-result rate 8% ✅ (was 15%, target 3%)

---

### Dashboard 4: Conversion Funnel (example walk-through)

**The visual:**
```
Landing Page       10,000 users  (100%)
    ↓
Search/Browse       8,200 users   (82%)
    ↓
Event Page View     4,500 users   (45%)  ← Biggest drop-off
    ↓
Click "Book"        1,800 users   (18%)
    ↓
Complete Booking      420 users   (4.2%)

🎯 Conversion Rate: 4.2%
Target: 5.5%
```

**Insight:** 45% drop-off from search → event page means search relevance needs improvement (Option A addresses this).

---

### Dashboard 5: Infrastructure Health

**What you track:**
- API response times (P95: 180ms ✅)
- Error rates (5xx: 0.02% ✅)
- Infrastructure costs (€70/month)
- Cache hit rate (87% ISR, 62% API)

**Alerts:**
- Zero-result rate > 10% (1 hour)
- Conversion rate < 3% (6 hours)
- API P95 > 500ms (5 minutes)
- 5xx error rate > 1% (5 minutes)

---

### Recommended Tool Stack (Cost-Optimized)

**Free Tier (Start Here):**
- **Grafana Cloud** - Dashboards (10K series free)
- **Vercel Analytics** - Core Web Vitals (included)
- **GA4** - User tracking (unlimited free)
- **Sentry** - Error tracking (5K errors/month free)
- **Google Search Console** - SEO monitoring (free)

**Paid (When You Scale >10K visitors/day):**
- **Datadog APM** - Full observability (€15/host)
- **LogRocket** - Session replay (€99/month)
- **PagerDuty** - On-call alerts (€21/user)

**Total Month 1 Cost:** €0 (all free tier)  
**Total at Scale:** ~€135/month

---

## Key Design Decisions

### 1. Next.js vs. Staying with Vite

**Decision:** Migrate to Next.js  
**Why:** It's not optional—you need a server-side layer for:
- SEO (SSR/SSG)
- API Gateway (security)
- Nightly Run (cron jobs)
- Observability (server metrics)

**Alternative considered:** Vite + Supabase Edge Functions  
**Rejected because:** Fragmented architecture, no SSR, harder to maintain

---

### 2. Synonym Map vs. Vector Search (Now)

**Decision:** Synonym map + Nightly Run (defer vector to Month 3)  
**Why:** 
- Synonym map: O(1) lookup, $0 cost, solves 80% of problems
- Vector search: €150/month (OpenAI embeddings), adds 200ms latency
- Smart approach: Fix low-hanging fruit first, measure, then add AI

---

### 3. Client-Side vs. Server-Side Search

**Decision:** Server-side (Next.js API Routes)  
**Why:** 
- **Security:** Hide algorithm and schema
- **Performance:** Enable caching
- **Flexibility:** A/B test search algorithms
- **Observability:** Track search metrics

---

## Strategic Bonus: Unified Web & Mobile Architecture

> **Build once, deploy everywhere.** By choosing Next.js + Supabase now, we are building the backend for the future mobile app for free.

The end-to-end funnel (ads/SEO → consent → search → conversion → remarketing) plus the shared mobile stack is documented with ASCII system diagrams in `docs/ARCHITECTURE.md`. That file now serves as the canonical reference for growth, marketing, and platform stakeholders.

### Why This Architecture Wins

**1. Mobile App Ready (React Native / Expo)**
- The **Supabase API Layer** we build today is the exact same API the mobile app will consume.
- **Shared Types:** We can share TypeScript interfaces between Next.js and React Native.
- **Effort to launch app:** Reduced by ~60% because the backend is done.

**2. Unified Analytics & Attribution**
- Whether a user books on Web or Mobile, the conversion event flows through the same logging logic.
- We can track a user who clicks an ad on Instagram (Mobile Web) and finishes booking on the App.

**3. Marketing & Push Notifications**
- The same user database powers email marketing (Web) and push notifications (App).
- Example: "You looked at Jazz Night on the web—here's a push notification that tickets are running low."

---

## Architecture Reference

See `docs/ARCHITECTURE.md` for diagrams covering:
- Top-of-funnel → consent → search → conversion loops (SEO + marketing context)
- API gateway internals, nightly reranking/embeddings flow, and load-test checkpoints
- Mobile + marketing integration, CI/CD stages, and the full testing matrix (unit / integration / E2E / load)

Use that blueprint when onboarding stakeholders, presenting to investors, or planning QA efforts.

---

## Reliability, Scale & SRE Readiness

- **Scalability built into the gateway:** Next.js API routes sit in front of Supabase, so we can cache hot endpoints, rate-limit abusive traffic, and scale horizontally across Vercel regions without exposing service keys.
- **Load testing regimen:** k6/Artillery scenarios are defined in the architecture guide; they run before partner launches and feed metrics (QPS, error rate, P95 latency) into Grafana so SRE/infra can sign off. Target: sustain ≥100 QPS at <250 ms P95.
- **Observability stack:** Sentry (errors), Grafana/Datadog (metrics), structured logs (JSON) from API routes, and Playwright HAR captures give SRE teams full visibility. Alerts cover zero-result spikes, API latency, error budgets, and cron failures.
- **SRE workflows:** CI/CD gates (lint → unit → integration → Playwright → load smoke) plus feature flags mean SRE can gradually route traffic through the new gateway and roll back instantly. Nightly reranking jobs emit audit logs so on-call engineers can trace every synonym change.

All of these details—including diagrams, test plans, and dashboard references—are spelled out in `docs/ARCHITECTURE.md` for reliability teams and partner due diligence.

---

## Conclusion

**This isn't just a search fix—it's a foundation for growth.**


**The opportunity:** From invisible to discoverable, from guessing to knowing, from hoping to growing.
