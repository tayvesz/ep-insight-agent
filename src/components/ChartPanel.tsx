"use client";

import { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { BarChart3, LineChart as LineChartIcon, PieChart as PieChartIcon, Table2 } from "lucide-react";
import type { ChartType, QueryRow } from "@/lib/types";

const SERIES_COLORS = [
  "#0B2545", // EPO Navy
  "#1D6FA5", // EPO Accent Blue
  "#0F766E", // Teal
  "#D97706", // Amber
  "#6366F1", // Indigo
  "#C8102E", // EPO Red
];

function formatLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\bep a\b/gi, "EP-A")
    .replace(/\bep b\b/gi, "EP-B")
    .replace(/\bpct\b/gi, "(%)")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

interface ChartPanelProps {
  chartType: ChartType;
  xKey: string;
  yKeys: string[];
  columns: string[];
  rows: QueryRow[];
}

export function ChartPanel({
  chartType,
  xKey,
  yKeys,
  columns,
  rows,
}: ChartPanelProps) {
  const [activeType, setActiveType] = useState<ChartType>(chartType);

  useEffect(() => {
    setActiveType(chartType);
  }, [chartType]);

  const canPlot = rows.length > 0 && Boolean(xKey) && yKeys.length > 0;
  const effectiveType: ChartType = canPlot ? activeType : "table";

  const chartData = rows.map((r) => {
    const next: Record<string, string | number> = {
      [xKey]: r[xKey] !== null && r[xKey] !== undefined ? String(r[xKey]) : "N/A",
    };
    for (const k of yKeys) {
      const val = r[k];
      next[k] = typeof val === "number" ? val : Number(val) || 0;
    }
    return next;
  });

  const primaryY = yKeys[0] ?? "";

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Interactive Visualization
          </h3>
          <p className="text-xs text-slate-500">
            Rendered directly from exact SQLite query output ({rows.length}{" "}
            {rows.length === 1 ? "row" : "rows"})
          </p>
        </div>

        {canPlot && (
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: "bar", label: "Bar", icon: BarChart3 },
                { id: "line", label: "Line", icon: LineChartIcon },
                { id: "pie", label: "Pie", icon: PieChartIcon },
                { id: "table", label: "Table", icon: Table2 },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveType(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  effectiveType === id
                    ? "bg-white text-epo-navy shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-5">
        {rows.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
            No rows returned for this query.
          </div>
        ) : effectiveType === "table" ? (
          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="whitespace-nowrap px-3.5 py-2.5 font-semibold">
                      {formatLabel(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {columns.map((col) => (
                      <td
                        key={col}
                        className="whitespace-nowrap px-3.5 py-2 font-mono text-slate-800"
                      >
                        {row[col] === null || row[col] === undefined
                          ? "—"
                          : String(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : effectiveType === "bar" ? (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 20, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                {yKeys.map((key, idx) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={formatLabel(key)}
                    fill={SERIES_COLORS[idx % SERIES_COLORS.length]}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={56}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : effectiveType === "line" ? (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 20, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                {yKeys.map((key, idx) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={formatLabel(key)}
                    stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ r: 4, strokeWidth: 2, fill: "#FFFFFF" }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey={primaryY}
                  nameKey={xKey}
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={110}
                  paddingAngle={2}
                  label={({ name, percent }) =>
                    `${name} (${Math.round((percent ?? 0) * 100)}%)`
                  }
                >
                  {chartData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={SERIES_COLORS[idx % SERIES_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #E2E8F0",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
