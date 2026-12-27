export interface PatentRecord {
  pub_nr: string;
  kind_code: "A1" | "A2" | "B1" | "B2";
  doc_stage: "EP-A" | "EP-B";
  filing_year: number;
  pub_year: number;
  applicant_name: string;
  applicant_type: "Corporate" | "Startup/SME" | "University/PRO";
  applicant_country: string;
  cpc_section: string;
  tech_domain: string;
  title: string;
  is_euro_pct: boolean;
}

export type ChartType = "bar" | "line" | "pie" | "table";

export interface SqlPlan {
  sql: string;
  chartType: ChartType;
  xKey: string;
  yKey: string;
  yKeys?: string[];
  methodologyNote: string;
}

export type QueryRow = Record<string, string | number | null>;

export interface AnalyzeResponse {
  insight: string[];
  methodologyNote: string;
  sql: string;
  chartType: ChartType;
  xKey: string;
  yKey: string;
  yKeys: string[];
  columns: string[];
  rows: QueryRow[];
  rowCount: number;
  executionMs: number;
  retried: boolean;
}

export interface DatasetStats {
  totalRecords: number;
  uniqueInventions: number;
  epACount: number;
  epBCount: number;
  minYear: number;
  maxYear: number;
  domainsCount: number;
  countriesCount: number;
}
