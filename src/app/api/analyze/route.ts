import { NextResponse } from "next/server";
import { generateExecutiveInsight, generateSqlPlan } from "@/lib/groq-agent";
import { executeReadOnlyQuery } from "@/lib/sql-engine";
import type { AnalyzeResponse, QueryRow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveChartKeys(
  columns: string[],
  rows: QueryRow[],
  planXKey: string,
  planYKey: string,
  planYKeys?: string[]
): { xKey: string; yKey: string; yKeys: string[] } {
  if (columns.length === 0) {
    return { xKey: "", yKey: "", yKeys: [] };
  }

  const xKey = columns.includes(planXKey) ? planXKey : columns[0];

  const numericCols = columns.filter((col) => {
    if (col === xKey) return false;
    return rows.some((r) => typeof r[col] === "number" && !Number.isNaN(r[col]));
  });

  const validPlanYKeys = (planYKeys ?? []).filter(
    (k) => columns.includes(k) && k !== xKey
  );

  let yKeys: string[] = [];
  if (validPlanYKeys.length > 0) {
    yKeys = validPlanYKeys;
  } else if (planYKey && columns.includes(planYKey) && planYKey !== xKey) {
    yKeys = [planYKey];
  } else if (numericCols.length > 0) {
    yKeys = numericCols.slice(0, 3);
  } else if (columns.length > 1) {
    yKeys = [columns[1]];
  }

  const yKey = yKeys[0] || "";
  return { xKey, yKey, yKeys };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { question?: string };
    const question = body?.question?.trim();

    if (!question || question.length < 3) {
      return NextResponse.json(
        { error: "Please enter a valid analytical question (at least 3 characters)." },
        { status: 400 }
      );
    }

    if (question.length > 500) {
      return NextResponse.json(
        { error: "Question is too long (maximum 500 characters)." },
        { status: 400 }
      );
    }

    const oidcToken = request.headers.get("x-vercel-oidc-token");

    // Step 1: Groq / AI Gateway Text-to-SQL + Chart Spec
    let plan = await generateSqlPlan(question, undefined, oidcToken);
    let retried = false;
    let queryResult: Awaited<ReturnType<typeof executeReadOnlyQuery>>;

    // Step 2: Deterministic SQLite execution with 1 automatic retry on SQL error
    try {
      queryResult = await executeReadOnlyQuery(plan.sql);
    } catch (firstErr) {
      const errorMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);

      // Do not retry if the user explicitly attempted a forbidden write/DDL operation
      if (/Forbidden SQL operation|Only read-only SELECT|Multiple SQL statements/i.test(errorMsg)) {
        return NextResponse.json(
          { error: errorMsg, sql: plan.sql },
          { status: 400 }
        );
      }

      retried = true;
      plan = await generateSqlPlan(question, { sql: plan.sql, error: errorMsg }, oidcToken);
      queryResult = await executeReadOnlyQuery(plan.sql);
    }

    const { xKey, yKey, yKeys } = resolveChartKeys(
      queryResult.columns,
      queryResult.rows,
      plan.xKey,
      plan.yKey,
      plan.yKeys
    );

    // Step 3: Executive Insight grounded strictly on SQL results
    const insight = await generateExecutiveInsight({
      question,
      sql: queryResult.sql,
      methodologyNote: plan.methodologyNote,
      rows: queryResult.rows,
      oidcToken,
    });

    const response: AnalyzeResponse = {
      insight,
      methodologyNote: plan.methodologyNote,
      sql: queryResult.sql,
      chartType: queryResult.rows.length === 0 ? "table" : plan.chartType,
      xKey,
      yKey,
      yKeys,
      columns: queryResult.columns,
      rows: queryResult.rows,
      rowCount: queryResult.rows.length,
      executionMs: queryResult.executionMs,
      retried,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error during analysis.";
    const status = message.includes("GROQ_API_KEY") ? 500 : 422;
    return NextResponse.json({ error: message }, { status });
  }
}
