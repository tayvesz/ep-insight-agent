# EP-Insight Agent

**EP-Insight Agent** is a deterministic conversational Patent Intelligence POC designed for economic analysis workflows aligned with the European Patent Office (**EPO**) **PATSTAT** and **EPAB** data models.

Unlike generic chatbots that risk statistical hallucinations, every figure displayed in EP-Insight Agent is computed deterministically via read-only SQL before being visualized and summarized.

---

## Architecture (Deterministic Text-to-SQL Pipeline)

```text
User Question (EN / FR)
        │
        ▼
[1] Groq API (llama-3.3-70b-versatile) ──► Read-only SQLite SELECT + Chart Spec + Methodology Note
        │
        ▼
[2] SQL Safety Validator + In-Memory SQLite (sql.js) ──► Exact Rows (with 1 auto-retry on SQL error)
        │
        ▼
[3] Groq API (Executive Insight) ──► 3–4 Economist Bullet Points grounded strictly in SQL output
        │
        ▼
Interactive Recharts Visual + "Inspect SQL & Raw Data" + CSV Export
```

### Enforced EPO Methodological Rules
1. **Stage Separation**: Always distinguishes `EP-A` (applications: `A1`, `A2`) from `EP-B` (granted patents: `B1`, `B2`).
2. **Deduplication**: Uses `COUNT(DISTINCT pub_nr)` whenever counting unique inventions across publication stages to prevent double counting between `EP-A` and `EP-B`.
3. **Read-Only Guardrails**: Programmatically rejects `DROP`, `DELETE`, `UPDATE`, `INSERT`, `ALTER`, `PRAGMA`, SQL comments, and multi-statement queries before touching the database.

---

## Project Structure

```text
ep-insight-agent/
├── data/
│   └── ep_patents_sample.json       # 1,000 PATSTAT/EPAB-aligned synthetic records (2018–2025)
├── scripts/
│   └── generate-data.mjs            # Deterministic (seeded) dataset generator
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analyze/route.ts     # Text-to-SQL -> SQLite execution -> Executive Insight
│   │   │   └── stats/route.ts       # Dataset KPIs endpoint
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ChartPanel.tsx           # Adaptive Recharts (bar, line, pie, table)
│   │   ├── EpInsightApp.tsx         # Main institutional UI & 1-click demos
│   │   └── SqlInspector.tsx         # Collapsible SQL viewer, raw table & CSV export
│   └── lib/
│       ├── groq-agent.ts            # Groq SDK calls (Text-to-SQL + Executive Insight)
│       ├── sql-engine.ts            # Serverless sql.js SQLite engine + SQL guardrails
│       └── types.ts                 # Shared TypeScript contracts
├── .env.example
├── next.config.ts                   # Serverless WASM + JSON file tracing for Vercel
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

---

## Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure Groq API key**:
   Create `.env.local` from `.env.example` and add your key from [Groq Console](https://console.groq.com/keys):
   ```env
   GROQ_API_KEY=gsk_your_groq_api_key_here
   ```
3. **Run the dev server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

*(Optional)* Regenerate the deterministic 1,000-record dataset at any time:
```bash
npm run generate-data
```

---

## Deploy to Vercel in 3 Steps

1. **Push to GitHub**: Push `ep-insight-agent` to a GitHub repository.
2. **Import in Vercel**: Go to [vercel.com/new](https://vercel.com/new), import the repository (Next.js is auto-detected; zero external database required).
3. **Add Environment Variable & Deploy**: Add `GROQ_API_KEY` under *Settings → Environment Variables* and click **Deploy**.

> **Note**: Before sharing your live URL with recruiters, update the `LinkedIn / CV` link in `src/components/EpInsightApp.tsx`.

---

## Replacing the Sample with Real PATSTAT / EPO TIP / BigQuery Data

The architecture separates the **query planner** (`src/lib/groq-agent.ts`) from the **execution adapter** (`src/lib/sql-engine.ts`):

- **Option A — Static PATSTAT / TIP Export**: Export a filtered CSV/JSON extract from EPO Technology Intelligence Platform (TIP) matching the 12-column schema into `data/ep_patents_sample.json` (no code changes needed).
- **Option B — Live BigQuery / Postgres Warehouse**: Replace `executeReadOnlyQuery()` in `src/lib/sql-engine.ts` with a read-only `@google-cloud/bigquery` or `pg` client pointing to your governed PATSTAT/EPAB tables (e.g. `tls201_appln`, `tls206_person`, `tls211_pat_publn`, `tls224_appln_cpc`), and update the schema description in `SQL_SYSTEM_PROMPT`.

---

## Reference Links

- **EPO Patent Data & Search**: https://www.epo.org/en/searching-for-patents
- **EPO PATSTAT**: https://www.epo.org/en/searching-for-patents/business/patstat
- **EPO Observatory on Patents and Technology**: https://www.epo.org/en/about-us/observatory
- **EPO Open Patent Services (OPS)**: https://developers.epo.org
- **Groq API Docs**: https://console.groq.com/docs/overview
- **Vercel Platform**: https://vercel.com
