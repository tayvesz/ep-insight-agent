"use client";

import { useState, useEffect, useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  BarChart3,
  LineChart as LineChartIcon,
  AreaChart as AreaChartIcon,
  PieChart as PieChartIcon,
  Table2,
  ExternalLink,
} from "lucide-react";
import type { ChartType, QueryRow } from "@/lib/types";

const EP_PUB_NR_REGEX = /^EP\d{5,9}[A-Z]?\d?$/i;

function getEspacenetUrl(pubNr: string): string {
  return `https://worldwide.espacenet.com/patent/search?q=pn%3D${encodeURIComponent(pubNr.trim())}`;
}

type VisualMode = ChartType | "area";

// Official EPO-aligned institutional palette
const EPO_SERIES_COLORS = [
  "#E30613", // EPO Red
  "#005A9C", // EPO Institutional Blue
  "#1D252C", // EPO Charcoal
  "#00857C", // Observatory Teal
  "#D97706", // Warm Amber
  "#64748B", // Cool Slate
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
  const numericColumns = useMemo(() => {
    return columns.filter(
      (col) =>
        col !== xKey &&
        rows.some((r) => {
          const v = r[col];
          return typeof v === "number" || (typeof v === "string" && v !== "" && !Number.isNaN(Number(v)));
        })
    );
  }, [columns, rows, xKey]);

  const effectiveYKeys = useMemo(() => {
    const valid = yKeys.filter((k) => columns.includes(k) && k !== xKey);
    if (valid.length > 0) return valid;
    return numericColumns.slice(0, 3);
  }, [yKeys, columns, xKey, numericColumns]);

  const canPlot = rows.length > 0 && Boolean(xKey) && effectiveYKeys.length > 0;

  // Prefer visual chart when numeric data exists even if model defaulted to table
  const initialMode: VisualMode =
    canPlot && chartType === "table" ? "bar" : chartType;

  const [activeMode, setActiveMode] = useState<VisualMode>(initialMode);
  const [selectedMetric, setSelectedMetric] = useState<string>("__all__");

  useEffect(() => {
    setActiveMode(canPlot && chartType === "table" ? "bar" : chartType);
    setSelectedMetric("__all__");
  }, [chartType, canPlot, xKey, rows]);

  const displayedYKeys =
    selectedMetric !== "__all__" && effectiveYKeys.includes(selectedMetric)
      ? [selectedMetric]
      : effectiveYKeys;

  const effectiveMode: VisualMode = canPlot ? activeMode : "table";

  const chartData = useMemo(() => {
    return rows.map((r) => {
      const next: Record<string, string | number> = {
        [xKey]:
          r[xKey] !== null && r[xKey] !== undefined ? String(r[xKey]) : "N/A",
      };
      for (const k of effectiveYKeys) {
        const val = r[k];
        next[k] = typeof val === "number" ? val : Number(val) || 0;
      }
      return next;
    });
  }, [rows, xKey, effectiveYKeys]);

  const primaryY = displayedYKeys[0] ?? "";

  return (
    <div className="rounded-xl border border-epo-border bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-epo-charcoal">
            Interactive Chart &amp; Visual Analysis
          </h3>
          <p className="text-xs text-slate-500">
            Generated deterministically from exact SQL output ({rows.length}{" "}
            {rows.length === 1 ? "row" : "rows"})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPlot && effectiveYKeys.length > 1 && effectiveMode !== "table" && (
            <select
              aria-label="Select metric to plot"
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="rounded-lg border border-epo-border bg-white px-2.5 py-1.5 text-xs font-medium text-epo-charcoal focus:border-epo-red focus:outline-none"
            >
              <option value="__all__">All metrics ({effectiveYKeys.length})</option>
              {effectiveYKeys.map((k) => (
                <option key={k} value={k}>
                  {formatLabel(k)}
                </option>
              ))}
            </select>
          )}

          {canPlot && (
            <div className="inline-flex items-center rounded-lg border border-epo-border bg-epo-surface p-0.5">
              {(
                [
                  { id: "bar", label: "Bar", icon: BarChart3 },
                  { id: "line", label: "Line", icon: LineChartIcon },
                  { id: "area", label: "Area", icon: AreaChartIcon },
                  { id: "pie", label: "Pie", icon: PieChartIcon },
                  { id: "table", label: "Table", icon: Table2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveMode(id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    effectiveMode === id
                      ? "bg-epo-red text-white shadow-sm"
                      : "text-slate-600 hover:text-epo-charcoal"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="p-5">
        {rows.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-epo-border text-sm text-slate-500">
            No rows returned for this query.
          </div>
        ) : effectiveMode === "table" ? (
          <div className="max-h-96 overflow-auto rounded-lg border border-epo-border">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="sticky top-0 bg-epo-surface text-epo-charcoal">
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col}
                      className="whitespace-nowrap px-3.5 py-2.5 font-semibold"
                    >
                      {formatLabel(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-epo-ice/50">
                    {columns.map((col) => {
                      const rawVal = row[col];
                      const strVal =
                        rawVal === null || rawVal === undefined
                          ? "—"
                          : String(rawVal);
                      const isPatentId =
                        (col === "pub_nr" || EP_PUB_NR_REGEX.test(strVal)) &&
                        EP_PUB_NR_REGEX.test(strVal);

                      return (
                        <td
                          key={col}
                          className="whitespace-nowrap px-3.5 py-2 font-mono text-epo-charcoal"
                        >
                          {isPatentId ? (
                            <a
                              href={getEspacenetUrl(strVal)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open official dossier on EPO Espacenet"
                              className="inline-flex items-center gap-1 font-semibold text-epo-blue hover:text-epo-red hover:underline"
                            >
                              {strVal}
                              <ExternalLink className="h-3 w-3 opacity-75" />
                            </a>
                          ) : (
                            strVal
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : effectiveMode === "bar" ? (
          <div style={{ width: "100%", height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 12, right: 20, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: "#2F3A44", fontSize: 12 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#2F3A44", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #DCE2E8",
                    boxShadow: "0 4px 12px rgba(29, 37, 44, 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                {displayedYKeys.map((key, idx) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={formatLabel(key)}
                    fill={EPO_SERIES_COLORS[idx % EPO_SERIES_COLORS.length]}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={56}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : effectiveMode === "line" ? (
          <div style={{ width: "100%", height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 20, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: "#2F3A44", fontSize: 12 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#2F3A44", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #DCE2E8",
                    boxShadow: "0 4px 12px rgba(29, 37, 44, 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                {displayedYKeys.map((key, idx) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={formatLabel(key)}
                    stroke={EPO_SERIES_COLORS[idx % EPO_SERIES_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ r: 4, strokeWidth: 2, fill: "#FFFFFF" }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : effectiveMode === "area" ? (
          <div style={{ width: "100%", height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 12, right: 20, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: "#2F3A44", fontSize: 12 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#2F3A44", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #DCE2E8",
                    boxShadow: "0 4px 12px rgba(29, 37, 44, 0.08)",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                {displayedYKeys.map((key, idx) => {
                  const color = EPO_SERIES_COLORS[idx % EPO_SERIES_COLORS.length];
                  return (
                    <Area
                      key={key}
                      type="monotone"
                      dataKey={key}
                      name={formatLabel(key)}
                      stroke={color}
                      fill={color}
                      fillOpacity={0.14}
                      strokeWidth={2.5}
                    />
                  );
                })}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={{ width: "100%", height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey={primaryY}
                  nameKey={xKey}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={116}
                  paddingAngle={2}
                  label={({ name, percent }) =>
                    `${name} (${Math.round((percent ?? 0) * 100)}%)`
                  }
                >
                  {chartData.map((_, idx) => (
                    <Cell
                      key={idx}
                      fill={EPO_SERIES_COLORS[idx % EPO_SERIES_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #DCE2E8",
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
