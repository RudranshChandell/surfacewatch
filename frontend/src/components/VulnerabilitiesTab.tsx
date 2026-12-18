"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Filter,
  ShieldCheck,
  Sparkles,
  TicketCheck,
} from "lucide-react";
import type { VulnerabilityFinding } from "@/lib/api";

interface VulnerabilitiesTabProps {
  vulnerabilities: VulnerabilityFinding[];
  onApproveTicket: (id: number) => Promise<void>;
}

type FilterMode = "all" | "applicable" | "filtered";

export function VulnerabilitiesTab({
  vulnerabilities,
  onApproveTicket,
}: VulnerabilitiesTabProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [approvingId, setApprovingId] = useState<number | null>(null);

  const applicableCount = vulnerabilities.filter((v) => v.aiApplicable).length;
  const filteredCount = vulnerabilities.filter(
    (v) => v.aiVerdict === "LIKELY_FALSE_POSITIVE"
  ).length;

  const visible = vulnerabilities.filter((v) => {
    if (filterMode === "applicable") return v.aiApplicable;
    if (filterMode === "filtered") return v.aiVerdict === "LIKELY_FALSE_POSITIVE";
    return true;
  });

  const handleApprove = async (id: number) => {
    setApprovingId(id);
    try {
      await onApproveTicket(id);
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800/80 bg-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-violet-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              CVEs &amp; AI Applicability Judge
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Deterministic CVSS/EPSS/KEV correlation paired with AI
              false-positive triage. Human approval is required before ticketing.
            </p>
          </div>
        </div>

        <div className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950 p-1">
          <Filter className="mx-2 h-3.5 w-3.5 text-slate-500" />
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              filterMode === "all"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            All ({vulnerabilities.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("applicable")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              filterMode === "applicable"
                ? "bg-rose-500/20 text-rose-200"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Applicable ({applicableCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("filtered")}
            className={`rounded-md px-3 py-1 text-xs font-medium transition ${
              filterMode === "filtered"
                ? "bg-emerald-500/20 text-emerald-200"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Filtered FPs ({filteredCount})
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800/80 bg-slate-900/60 text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3">CVE &amp; Asset</th>
              <th className="px-4 py-3">Severity Signals</th>
              <th className="px-4 py-3">AI Verdict</th>
              <th className="px-4 py-3">Reasoning &amp; Evidence</th>
              <th className="px-4 py-3 text-right">Human Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {visible.map((vuln) => {
              const isFp = vuln.aiVerdict === "LIKELY_FALSE_POSITIVE";
              return (
                <tr
                  key={vuln.id}
                  className={`transition hover:bg-slate-900/60 ${
                    isFp ? "bg-emerald-950/10" : ""
                  }`}
                >
                  <td className="px-4 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-white">
                        {vuln.cveId}
                      </span>
                      {vuln.cisaKev && (
                        <span className="rounded border border-rose-500/50 bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-rose-200">
                          CISA KEV
                        </span>
                      )}
                    </div>
                    <p className="mt-1 max-w-[240px] text-[11px] font-medium text-slate-300">
                      {vuln.title}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {vuln.domain}
                    </p>
                  </td>

                  <td className="px-4 py-4 align-top font-mono">
                    <p className="text-slate-200">
                      CVSS{" "}
                      <span
                        className={
                          vuln.cvssScore >= 9
                            ? "font-semibold text-rose-400"
                            : vuln.cvssScore >= 7
                            ? "font-semibold text-amber-400"
                            : "text-sky-400"
                        }
                      >
                        {vuln.cvssScore.toFixed(1)}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      EPSS {(vuln.epssScore * 100).toFixed(0)}%
                    </p>
                    <p className="mt-1 text-[11px] text-cyan-400">
                      Conf {Math.round(vuln.confidence * 100)}%
                    </p>
                  </td>

                  <td className="px-4 py-4 align-top">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                        vuln.aiVerdict === "APPLICABLE"
                          ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                          : isFp
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {vuln.aiVerdict === "APPLICABLE" ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      {vuln.aiVerdict.replaceAll("_", " ")}
                    </span>
                  </td>

                  <td className="max-w-md px-4 py-4 align-top">
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      {vuln.aiReasoning || "No AI reasoning recorded."}
                    </p>
                    <p className="mt-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 font-mono text-[10px] text-slate-400">
                      Evidence: {vuln.evidence || "—"}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-right align-top">
                    {vuln.humanApprovedForTicket ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Ticket Approved
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={approvingId === vuln.id}
                        onClick={() => void handleApprove(vuln.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50"
                      >
                        <TicketCheck className="h-3.5 w-3.5" />
                        {approvingId === vuln.id
                          ? "Approving..."
                          : "Approve Ticket"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-slate-500"
                >
                  No vulnerability findings match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
