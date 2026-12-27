import fs from "node:fs";
import path from "node:path";
import initSqlJs, { type Database } from "sql.js";
import type { PatentRecord, QueryRow } from "./types";

const FORBIDDEN_SQL_PATTERN =
  /\b(DROP|DELETE|UPDATE|INSERT|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX|LOAD_EXTENSION)\b/i;

const globalForSql = globalThis as unknown as {
  __epInsightDbPromise?: Promise<Database>;
};

export function validateReadOnlySql(rawSql: string): string {
  const cleaned = rawSql
    .trim()
    .replace(/^```sql\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim()
    .replace(/;+\s*$/, "");

  if (!cleaned) {
    throw new Error("Generated SQL query is empty.");
  }

  if (cleaned.includes(";")) {
    throw new Error("Multiple SQL statements are not allowed.");
  }

  if (/(--|\/\*|\*\/)/.test(cleaned)) {
    throw new Error("SQL comments are not permitted for security reasons.");
  }

  if (!/^(SELECT|WITH)\b/i.test(cleaned)) {
    throw new Error("Only read-only SELECT queries are permitted.");
  }

  const forbiddenMatch = cleaned.match(FORBIDDEN_SQL_PATTERN);
  if (forbiddenMatch) {
    throw new Error(
      `Forbidden SQL operation detected: ${forbiddenMatch[0].toUpperCase()}. Read-only SELECT queries only.`
    );
  }

  return cleaned;
}

async function createDatabase(): Promise<Database> {
  const wasmPath = path.join(
    process.cwd(),
    "node_modules",
    "sql.js",
    "dist",
    "sql-wasm.wasm"
  );
  const wasmBinary = fs.readFileSync(wasmPath);

  const SQL = await initSqlJs({
    wasmBinary: wasmBinary.buffer.slice(
      wasmBinary.byteOffset,
      wasmBinary.byteOffset + wasmBinary.byteLength
    ),
  });

  const db = new SQL.Database();

  db.run(`
    CREATE TABLE patents (
      pub_nr TEXT NOT NULL,
      kind_code TEXT NOT NULL,
      doc_stage TEXT NOT NULL,
      filing_year INTEGER NOT NULL,
      pub_year INTEGER NOT NULL,
      applicant_name TEXT NOT NULL,
      applicant_type TEXT NOT NULL,
      applicant_country TEXT NOT NULL,
      cpc_section TEXT NOT NULL,
      tech_domain TEXT NOT NULL,
      title TEXT NOT NULL,
      is_euro_pct INTEGER NOT NULL
    );
  `);

  const dataPath = path.join(process.cwd(), "data", "ep_patents_sample.json");
  const records: PatentRecord[] = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  const stmt = db.prepare(`
    INSERT INTO patents (
      pub_nr, kind_code, doc_stage, filing_year, pub_year,
      applicant_name, applicant_type, applicant_country,
      cpc_section, tech_domain, title, is_euro_pct
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.run("BEGIN TRANSACTION;");
  for (const r of records) {
    stmt.run([
      r.pub_nr,
      r.kind_code,
      r.doc_stage,
      r.filing_year,
      r.pub_year,
      r.applicant_name,
      r.applicant_type,
      r.applicant_country,
      r.cpc_section,
      r.tech_domain,
      r.title,
      r.is_euro_pct ? 1 : 0,
    ]);
  }
  db.run("COMMIT;");
  stmt.free();

  db.run(`
    CREATE INDEX idx_patents_stage ON patents(doc_stage);
    CREATE INDEX idx_patents_pub_year ON patents(pub_year);
    CREATE INDEX idx_patents_cpc ON patents(cpc_section);
    CREATE INDEX idx_patents_country ON patents(applicant_country);
    CREATE INDEX idx_patents_type ON patents(applicant_type);
    CREATE INDEX idx_patents_pub_nr ON patents(pub_nr);
  `);

  return db;
}

async function getDatabase(): Promise<Database> {
  if (!globalForSql.__epInsightDbPromise) {
    globalForSql.__epInsightDbPromise = createDatabase();
  }
  return globalForSql.__epInsightDbPromise;
}

export async function executeReadOnlyQuery(rawSql: string): Promise<{
  sql: string;
  columns: string[];
  rows: QueryRow[];
  executionMs: number;
}> {
  const safeSql = validateReadOnlySql(rawSql);
  const db = await getDatabase();

  const start = performance.now();
  const results = db.exec(safeSql);
  const executionMs = Math.max(1, Math.round(performance.now() - start));

  if (!results || results.length === 0) {
    return { sql: safeSql, columns: [], rows: [], executionMs };
  }

  const first = results[0];
  const columns = first.columns;
  const rows: QueryRow[] = first.values.slice(0, 500).map((vals) => {
    const obj: QueryRow = {};
    columns.forEach((col, idx) => {
      const val = vals[idx];
      obj[col] = val instanceof Uint8Array ? Buffer.from(val).toString("utf8") : (val as string | number | null);
    });
    return obj;
  });

  return { sql: safeSql, columns, rows, executionMs };
}
