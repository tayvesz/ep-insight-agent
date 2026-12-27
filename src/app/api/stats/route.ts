import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import type { DatasetStats, PatentRecord } from "@/lib/types";

export const runtime = "nodejs";

let cachedStats: DatasetStats | null = null;

function computeStats(): DatasetStats {
  if (cachedStats) return cachedStats;
  const dataPath = path.join(process.cwd(), "data", "ep_patents_sample.json");
  const records: PatentRecord[] = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  const uniquePubs = new Set<string>();
  const domains = new Set<string>();
  const countries = new Set<string>();
  let epACount = 0;
  let epBCount = 0;
  let minYear = Infinity;
  let maxYear = -Infinity;

  for (const r of records) {
    uniquePubs.add(r.pub_nr);
    domains.add(r.tech_domain);
    countries.add(r.applicant_country);
    if (r.doc_stage === "EP-A") epACount++;
    if (r.doc_stage === "EP-B") epBCount++;
    if (r.pub_year < minYear) minYear = r.pub_year;
    if (r.pub_year > maxYear) maxYear = r.pub_year;
  }

  cachedStats = {
    totalRecords: records.length,
    uniqueInventions: uniquePubs.size,
    epACount,
    epBCount,
    minYear,
    maxYear,
    domainsCount: domains.size,
    countriesCount: countries.size,
  };
  return cachedStats;
}

export async function GET() {
  return NextResponse.json(computeStats());
}
