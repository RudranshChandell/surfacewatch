"use client";

import {
  CheckCircle2,
  EyeOff,
  FileCheck2,
  Gauge,
  ShieldCheck,
  Sparkles,
  TicketCheck,
} from "lucide-react";
import type { EvaluationResponse } from "@/lib/api";

interface EvaluationTabProps {
  evaluation: EvaluationResponse | null;
}

export function EvaluationTab({ evaluation }: EvaluationTabProps) {
  if (!evaluation) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-panel p-10 text-center text-sm text-slate-500">
        Evaluation metrics unavailable. Start the backend to compute live
        database statistics.
      </div>
    );
  }

  const fpPercent = Math.round(evaluation.falsePositiveReductionRate * 1000) / 10;
  const confPercent = Math.round(evaluation.averageConfidenceScore * 1000) / 10;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-5 py-4">
        <div className="flex items-center gap-3">
          <Gauge className="h-5 w-5 text-cyan-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Live Platform Evaluation Metrics
            </h2>
            <p className="text-xs text-slate-400">
              Computed dynamically from PostgreSQL on the seeded{" "}
              <span className="font-mono text-cyan-300">aurum-bank-mock.in</span>{" "}
              dataset via{" "}
              <span className="font-mono text-slate-300">GET /api/evaluation</span>
              —zero hardcoded figures.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
          Live DB Snapshot
        </span>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-emerald-500/30 bg-panel p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              FP Reduction Rate
            </span>
            <Sparkles className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 font-mono text-4xl font-semibold text-emerald-300">
            {fpPercent.toFixed(1)}%
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(100, fpPercent)}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-slate-400">
            {evaluation.filteredFalsePositives} of {evaluation.totalCves} CVEs
            filtered as LIKELY_FALSE_POSITIVE
          </p>
        </article>

        <article className="rounded-2xl border border-amber-500/30 bg-panel p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Shadow Assets Detected
            </span>
            <EyeOff className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-3 font-mono text-4xl font-semibold text-amber-300">
            {evaluation.shadowAssetDetectionCount}
          </p>
          <p className="mt-4 text-xs text-slate-400">
            Unregistered assets flagged outside CMDB via TLS SAN, DNS CNAME, or
            drift events
          </p>
        </article>

        <article className="rounded-2xl border border-cyan-500/30 bg-panel p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Avg Confidence Score
            </span>
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-3 font-mono text-4xl font-semibold text-cyan-300">
            {confPercent.toFixed(1)}%
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-500 transition-all"
              style={{ width: `${Math.min(100, confPercent)}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs text-slate-400">
            Mean attribution &amp; fingerprint confidence across all active
            records
          </p>
        </article>

        <article className="rounded-2xl border border-sky-500/30 bg-panel p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Evidence-Backed Findings
            </span>
            <FileCheck2 className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-3 font-mono text-4xl font-semibold text-sky-300">
            {evaluation.totalEvidenceBackedFindings}
          </p>
          <p className="mt-4 text-xs text-slate-400">
            Assets, APIs, technologies, CVEs, and vendors backed by concrete
            passive evidence
          </p>
        </article>
      </div>

      {/* Breakdown Row */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/80 bg-panel p-6">
          <div className="flex items-center gap-2">
            <TicketCheck className="h-4 w-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-white">
              Human-in-the-Loop Governance
            </h3>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold text-white">
            {evaluation.humanApprovedTickets}{" "}
            <span className="text-xs font-normal text-slate-400">
              / {evaluation.applicableCves} applicable CVEs approved for ticketing
            </span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            No automated remediation ticket is opened without explicit analyst
            sign-off on the <span className="text-slate-200">CVEs &amp; AI Judge</span>{" "}
            tab. Every approval writes a permanent{" "}
            <span className="font-mono text-slate-300">TICKET_APPROVED</span>{" "}
            audit record.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/80 bg-panel p-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Evaluation Methodology
            </h3>
          </div>
          <ul className="mt-3 space-y-2 text-xs text-slate-400">
            <li>
              • <strong className="text-slate-200">Deterministic Risk:</strong>{" "}
              Numeric scores are strictly formula-based; AI never alters risk
              numbers directly.
            </li>
            <li>
              • <strong className="text-slate-200">False-Positive Control:</strong>{" "}
              WAF-mitigated or unreachable CVEs are labeled{" "}
              <span className="font-mono text-emerald-300">
                LIKELY_FALSE_POSITIVE
              </span>{" "}
              and excluded from asset risk inflation.
            </li>
            <li>
              • <strong className="text-slate-200">Benchmark Scope:</strong>{" "}
              Metrics update live whenever you click{" "}
              <span className="text-slate-200">Simulate Drift</span> or approve a
              ticket on <span className="font-mono">aurum-bank-mock.in</span>.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
