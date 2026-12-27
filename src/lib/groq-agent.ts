import Groq from "groq-sdk";
import type { ChartType, QueryRow, SqlPlan } from "./types";

const DEFAULT_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

function getGroqClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing GROQ_API_KEY environment variable. Add it to .env.local or your Vercel project settings."
    );
  }
  return new Groq({ apiKey });
}

const SQL_SYSTEM_PROMPT = `You are a Principal Patent Data Engineer at the European Patent Office (EPO) Chief Economist Unit / Observatory on Patents and Technology.
Your task is to translate natural-language analytical questions (in English or French) into a single, deterministic, read-only SQLite query against the table \`patents\` (aligned with PATSTAT / EPAB schemas) and specify the best visualization.

## SQLite Table Schema: \`patents\`
- \`pub_nr\` (TEXT): Root patent publication number (e.g. 'EP3456789'). Shared between an EP-A application and its subsequent EP-B grant.
- \`kind_code\` (TEXT): 'A1', 'A2' (applications), 'B1', 'B2' (grants).
- \`doc_stage\` (TEXT): 'EP-A' (Application) or 'EP-B' (Granted Patent).
- \`filing_year\` (INTEGER): Filing year (2016 to 2024).
- \`pub_year\` (INTEGER): Publication year (2018 to 2025).
- \`applicant_name\` (TEXT): Organization name (e.g. 'Siemens AG', 'CNRS', 'Mistral AI SAS', 'ASML Netherlands B.V.').
- \`applicant_type\` (TEXT): Exactly one of 'Corporate', 'Startup/SME', 'University/PRO'.
- \`applicant_country\` (TEXT): ISO2 country code: 'DE', 'FR', 'US', 'CN', 'JP', 'NL', 'CH', 'GB', 'SE', 'KR'.
- \`cpc_section\` (TEXT): 'G06' (AI & Computing), 'Y02' (Clean Energy), 'A61' (Biotech & MedTech), 'H01' (Semiconductors), 'H04' (Telecom & 5G).
- \`tech_domain\` (TEXT): 'AI & Computing', 'Clean Energy', 'Biotech & MedTech', 'Semiconductors', 'Telecom & 5G'.
- \`title\` (TEXT): English technical patent title.
- \`is_euro_pct\` (INTEGER): 1 if Euro-PCT route, 0 otherwise.

## Strict EPO Business Rules (MANDATORY)
1. Always distinguish \`EP-A\` (applications) from \`EP-B\` (granted patents). Never silently mix them when a question asks about applications or grants.
2. Whenever counting unique inventions/patents (especially across stages or for shares/grant rates), ALWAYS use \`COUNT(DISTINCT pub_nr)\` to prevent double counting between EP-A and EP-B records.
3. Generate ONLY read-only \`SELECT\` (or \`WITH ... SELECT\`) SQLite queries. NEVER generate \`DROP\`, \`DELETE\`, \`UPDATE\`, \`INSERT\`, \`ALTER\`, \`CREATE\`, \`PRAGMA\`, or multi-statement SQL. Do not include SQL comments.
4. For comparing two series over time (e.g., EP-A vs EP-B per year), return one row per \`pub_year\` with separate aggregated columns (e.g. \`ep_a_applications\`, \`ep_b_grants\`) ordered by \`pub_year ASC\`, and list both column names in \`yKeys\`.
5. For grant rate calculations, use:
   \`ROUND(100.0 * COUNT(DISTINCT CASE WHEN doc_stage = 'EP-B' THEN pub_nr END) / NULLIF(COUNT(DISTINCT pub_nr), 0), 1) AS grant_rate_pct\`
6. Use clean, snake_case column aliases (no spaces or special characters). Limit list/ranking queries appropriately (e.g. LIMIT 10 or LIMIT 20) unless all categories fit cleanly.

## Output Format (STRICT JSON ONLY)
Return a single JSON object with these exact keys:
{
  "sql": "SELECT ...",
  "chartType": "bar" | "line" | "pie" | "table",
  "xKey": "exact_column_name_for_x_axis",
  "yKey": "primary_numeric_column_name_for_y_axis",
  "yKeys": ["list_of_numeric_columns_to_plot"],
  "methodologyNote": "1-2 concise sentences explaining scope, stage filter (EP-A/EP-B), and deduplication on pub_nr."
}`;

export async function generateSqlPlan(
  question: string,
  previousAttempt?: { sql: string; error: string }
): Promise<SqlPlan> {
  const groq = getGroqClient();

  const messages: Array<{ role: "system" | "user"; content: string }> = [
    { role: "system", content: SQL_SYSTEM_PROMPT },
    {
      role: "user",
      content: previousAttempt
        ? `Question: ${question}\n\nYour previous SQL failed in SQLite:\nSQL: ${previousAttempt.sql}\nError: ${previousAttempt.error}\n\nFix the SQL query and return valid JSON only.`
        : `Question: ${question}\n\nReturn valid JSON only.`,
    },
  ];

  const completion = await groq.chat.completions.create({
    model: DEFAULT_MODEL,
    temperature: 0,
    response_format: { type: "json_object" },
    messages,
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("Groq returned an empty SQL plan.");
  }

  const parsed = JSON.parse(raw) as Partial<SqlPlan>;
  const validChartTypes: ChartType[] = ["bar", "line", "pie", "table"];
  const chartType: ChartType = validChartTypes.includes(parsed.chartType as ChartType)
    ? (parsed.chartType as ChartType)
    : "bar";

  if (!parsed.sql || typeof parsed.sql !== "string") {
    throw new Error("Groq response did not include a valid SQL query.");
  }

  return {
    sql: parsed.sql,
    chartType,
    xKey: parsed.xKey || "",
    yKey: parsed.yKey || "",
    yKeys: Array.isArray(parsed.yKeys) && parsed.yKeys.length > 0 ? parsed.yKeys : undefined,
    methodologyNote:
      parsed.methodologyNote ||
      "Query executed deterministically on the PATSTAT/EPAB-aligned SQLite sample.",
  };
}

const INSIGHT_SYSTEM_PROMPT = `You are a Senior Economist in the Chief Economist Unit at the European Patent Office (EPO).
You receive a user's analytical question, the exact SQL query that was executed, and the exact resulting rows (up to 50 rows).

## Strict Rules
1. Base your commentary EXCLUSIVELY on the exact numbers present in the SQL result rows. NEVER invent, extrapolate, or hallucinate any figure.
2. Reply in the SAME language as the user's question (English or French).
3. Produce 3 to 4 concise, high-signal executive bullet points suitable for policymakers and patent economists.
4. Highlight concrete leaders, gaps, trends, or structural takeaways using exact figures from the table.
5. Return STRICT JSON ONLY in this format:
{
  "bullets": [
    "First concise insight with exact figures...",
    "Second concise insight...",
    "Third concise insight..."
  ]
}`;

export async function generateExecutiveInsight(params: {
  question: string;
  sql: string;
  methodologyNote: string;
  rows: QueryRow[];
}): Promise<string[]> {
  const groq = getGroqClient();
  const sampleRows = params.rows.slice(0, 50);

  if (sampleRows.length === 0) {
    return [
      "No matching patent records were found for this query scope in the current sample.",
      "Try broadening the publication year range, technology domain (CPC section), or document stage (EP-A / EP-B).",
    ];
  }

  const completion = await groq.chat.completions.create({
    model: DEFAULT_MODEL,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: INSIGHT_SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({
          question: params.question,
          methodologyNote: params.methodologyNote,
          executedSql: params.sql,
          totalRowsReturned: params.rows.length,
          rows: sampleRows,
        }),
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    return ["SQL query executed successfully. Inspect the chart and table below for exact figures."];
  }

  const parsed = JSON.parse(raw) as { bullets?: unknown };
  if (Array.isArray(parsed.bullets) && parsed.bullets.length > 0) {
    return parsed.bullets.map((b) => String(b)).slice(0, 4);
  }

  return ["SQL query executed successfully. Inspect the chart and table below for exact figures."];
}
