"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Check,
  Download,
  ExternalLink,
} from "lucide-react";
import type { QueryRow } from "@/lib/types";

const EP_PUB_NR_REGEX = /^EP\d{5,9}[A-Z]?\d?$/i;

function getEspacenetUrl(pubNr: string): string {
  return `https://worldwide.espacenet.com/patent/search?q=pn%3D${encodeURIComponent(pubNr.trim())}`;
}

interface SqlInspectorProps {
  sql: string;
  columns: string[];
  rows: QueryRow[];
  executionMs: number;
  retried: boolean;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function SqlInspector({
  sql,
  columns,
  rows,
  executionMs,
  retried,
}: SqlInspectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExportCsv = () => {
    if (columns.length === 0) return;
    const header = columns.map(escapeCsvCell).join(",");
    const body = rows
      .map((row) => columns.map((col) => escapeCsvCell(row[col])).join(","))
      .join("\n");
    const csv = `${header}\n${body}`;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ep-insight-export-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
      >
        <div className="flex items-center gap-2.5">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-500" />
          )}
          <Code2 className="h-4 w-4 text-epo-red" />
          <span className="text-sm font-semibold text-slate-900">
            Inspect SQL &amp; Raw Data
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
            {rows.length} rows • {executionMs} ms
          </span>
          {retried && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
              Auto-repaired SQL (1 retry)
            </span>
          )}
        </div>
        <span className="text-xs font-medium text-epo-red">
          {isOpen ? "Hide" : "Show transparency panel"}
        </span>
      </button>

      {isOpen && (
        <div className="space-y-5 border-t border-slate-100 px-5 py-4">
          {/* SQL Block */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Generated Read-Only SQL (SQLite)
              </span>
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy SQL
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
              <code>{sql}</code>
            </pre>
          </div>

          {/* Raw Table + CSV Export */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Raw Query Output ({rows.length} rows)
              </span>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={rows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            {rows.length === 0 ? (
              <p className="text-xs text-slate-500">No rows returned.</p>
            ) : (
              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-600">
                    <tr>
                      {columns.map((col) => (
                        <th
                          key={col}
                          className="whitespace-nowrap px-3.5 py-2 font-mono font-semibold"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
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
                              className="whitespace-nowrap px-3.5 py-2 font-mono text-slate-800"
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
