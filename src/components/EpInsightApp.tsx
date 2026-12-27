"use client";

import { useState, useEffect, type FormEvent } from "react";
import {
  Search,
  Sparkles,
  ShieldCheck,
  Database,
  ExternalLink,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  Info,
  ArrowRight,
} from "lucide-react";
import { ChartPanel } from "./ChartPanel";
import { SqlInspector } from "./SqlInspector";
import type { AnalyzeResponse, DatasetStats } from "@/lib/types";

const DEMO_QUESTIONS = [
  {
    label: "EP-A vs EP-B Trend",
    question: "Compare EP-A applications vs EP-B grants per year since 2019",
  },
  {
    label: "Clean Tech Leaders",
    question: "Top 5 countries in Clean Tech (Y02) granted patents (EP-B)",
  },
  {
    label: "AI Ecosystem Mix",
    question: "Share of Universities vs Startups vs Corporates in AI (G06)",
  },
  {
    label: "Grant Rates by Domain",
    question: "Which technology domains have the highest grant rate?",
  },
];

export function EpInsightApp() {
  const [question, setQuestion] = useState("");
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [stats, setStats] = useState<DatasetStats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: DatasetStats | null) => {
        if (data) setStats(data);
      })
      .catch(() => {});
  }, []);

  const runAnalysis = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setQuestion(trimmed);
    setActiveQuestion(trimmed);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to execute analysis.");
      }

      setResult(data as AnalyzeResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runAnalysis(question);
  };

  return (
    <div className="flex min-h-screen flex-col bg-epo-surface">
      {/* EPO Official Brand Top Stripe */}
      <div className="h-1.5 w-full bg-epo-red" />

      {/* Institutional Header (EPO White + Red + Charcoal) */}
      <header className="border-b border-epo-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-epo-red text-white shadow-sm">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg font-bold tracking-tight text-epo-charcoal">
                  EP-Insight Agent
                </h1>
                <span className="rounded-full border border-epo-red/20 bg-epo-red/5 px-2.5 py-0.5 text-[11px] font-semibold text-epo-red">
                  POC • PATSTAT / EPAB Schema
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Deterministic Text-to-SQL Patent Intelligence for Economic Analysis
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-4 text-xs font-medium text-epo-slate">
            <a
              href="https://www.epo.org/en/about-us/observatory"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-epo-red"
            >
              EPO Observatory
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </a>
            <a
              href="https://www.epo.org/en/searching-for-patents/business/patstat"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-epo-red"
            >
              PATSTAT
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </a>
            <a
              href="https://developers.epo.org"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-epo-red"
            >
              EPO OPS API
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </a>
          </nav>
        </div>
      </header>

      {/* Dataset Context Bar (EPO Charcoal) */}
      <div className="border-b border-epo-charcoal bg-epo-charcoal text-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              Zero Statistical Hallucination (Read-Only SQL)
            </span>
            {stats && (
              <>
                <span className="hidden text-slate-600 sm:inline">|</span>
                <span>
                  <strong className="text-white">
                    {stats.totalRecords.toLocaleString()}
                  </strong>{" "}
                  records ({stats.epACount} EP-A / {stats.epBCount} EP-B)
                </span>
                <span className="hidden text-slate-600 md:inline">|</span>
                <span className="hidden md:inline">
                  <strong className="text-white">
                    {stats.uniqueInventions.toLocaleString()}
                  </strong>{" "}
                  unique <code className="font-mono text-[11px] text-slate-300">pub_nr</code>
                </span>
                <span className="hidden text-slate-600 lg:inline">|</span>
                <span className="hidden lg:inline">
                  {stats.minYear}–{stats.maxYear} • {stats.domainsCount} CPC domains •{" "}
                  {stats.countriesCount} countries
                </span>
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            EN / FR queries supported
          </span>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-7 sm:px-6">
        {/* Query Card */}
        <section className="rounded-xl border border-epo-border bg-white p-5 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <label
              htmlFor="patent-question"
              className="block text-sm font-semibold text-epo-charcoal"
            >
              Ask an analytical question on European patent filings &amp; grants
            </label>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="patent-question"
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="e.g. Compare EP-A applications vs EP-B grants per year since 2019..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-epo-charcoal placeholder:text-slate-400 focus:border-epo-red focus:outline-none focus:ring-2 focus:ring-epo-red/15"
                  disabled={loading}
                />
              </div>
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-epo-red px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-epo-redDark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing…
                  </>
                ) : (
                  <>
                    Run SQL Analysis
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* 4 Quick Demo Buttons + Espacenet Drill-Down */}
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1-Click Analytical Demos
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void runAnalysis(
                    "List 10 recent Clean Tech (Y02) granted patents (EP-B) with pub_nr, pub_year, applicant_name, applicant_country, and title"
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-epo-blue transition-colors hover:text-epo-red hover:underline disabled:opacity-50"
              >
                Try patent-level drill-down (Espacenet links)
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_QUESTIONS.map((demo) => (
                <button
                  key={demo.label}
                  type="button"
                  disabled={loading}
                  onClick={() => void runAnalysis(demo.question)}
                  className="group flex flex-col items-start rounded-lg border border-epo-border bg-epo-surface/70 px-3.5 py-2.5 text-left transition-all hover:border-epo-red hover:bg-red-50/40 disabled:opacity-50"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-epo-red">
                    {demo.label}
                  </span>
                  <span className="mt-0.5 text-xs text-epo-slate group-hover:text-epo-charcoal">
                    {demo.question}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Error Alert */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-epo-red" />
            <div>
              <p className="font-semibold">Query could not be completed</p>
              <p className="mt-0.5 text-xs leading-relaxed text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="rounded-xl border border-epo-border bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3 text-sm text-epo-slate">
              <Loader2 className="h-5 w-5 animate-spin text-epo-red" />
              <span>
                Translating question to read-only SQL, executing on in-memory
                PATSTAT/EPAB SQLite, and synthesizing economic insights…
              </span>
            </div>
          </div>
        )}

        {/* Empty Initial State */}
        {!loading && !result && !error && (
          <div className="rounded-xl border border-dashed border-epo-border bg-white/80 p-8 text-center">
            <p className="text-sm font-medium text-epo-charcoal">
              Select one of the 4 demo queries above or type your own question in English or French.
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              Every figure and chart is computed deterministically via SQLite with strict{" "}
              <code className="font-mono text-epo-charcoal">EP-A</code> /{" "}
              <code className="font-mono text-epo-charcoal">EP-B</code> separation and{" "}
              <code className="font-mono text-epo-charcoal">COUNT(DISTINCT pub_nr)</code>{" "}
              deduplication.
            </p>
          </div>
        )}

        {/* Results Area */}
        {!loading && result && (
          <div className="space-y-5">
            {/* Executive Insight Card */}
            <section className="rounded-xl border border-epo-border bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-epo-red" />
                  <h2 className="text-sm font-semibold text-epo-charcoal">
                    Executive Insight
                  </h2>
                </div>
                {activeQuestion && (
                  <span className="text-xs italic text-slate-500">
                    “{activeQuestion}”
                  </span>
                )}
              </div>

              <ul className="mt-3.5 space-y-2.5 text-sm leading-relaxed text-epo-slate">
                {result.insight.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-epo-red" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              {/* Methodology Note */}
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-epo-blue/15 bg-epo-ice px-3.5 py-2.5 text-xs text-epo-slate">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-epo-blue" />
                <div>
                  <span className="font-semibold text-epo-charcoal">
                    Methodology Note:{" "}
                  </span>
                  {result.methodologyNote}
                </div>
              </div>
            </section>

            {/* Interactive Recharts Visualization (Bar / Line / Area / Pie / Table) */}
            <ChartPanel
              chartType={result.chartType}
              xKey={result.xKey}
              yKeys={result.yKeys}
              columns={result.columns}
              rows={result.rows}
            />

            {/* Collapsible SQL & Raw Data Inspector */}
            <SqlInspector
              sql={result.sql}
              columns={result.columns}
              rows={result.rows}
              executionMs={result.executionMs}
              retried={result.retried}
            />
          </div>
        )}
      </main>

      {/* Institutional Footer */}
      <footer className="mt-auto border-t border-epo-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <p>
            Built on a synthetic EPAB/PATSTAT-aligned sample (1,000 records) —
            architecture ready to connect to EPO TIP / BigQuery.
          </p>
          <div className="flex items-center gap-3 whitespace-nowrap">
            <a
              href="https://www.linkedin.com/in/yves-t-a-z-4b7b7724"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-epo-red hover:underline"
            >
              Yves Zango, PhD — LinkedIn
            </a>
            <span className="text-slate-300">•</span>
            <a
              href="https://www.epo.org/en/searching-for-patents"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-epo-charcoal hover:underline"
            >
              EPO Patent Data Portal
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
