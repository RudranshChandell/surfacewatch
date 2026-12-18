"use client";

import { ArrowRight, GitFork, ShieldAlert } from "lucide-react";
import type { ThirdPartyDependency } from "@/lib/api";

interface ThirdPartiesTabProps {
  thirdParties: ThirdPartyDependency[];
}

const RISK_BADGE: Record<string, string> = {
  CRITICAL: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  HIGH: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  MEDIUM: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  LOW: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
};

export function ThirdPartiesTab({ thirdParties }: ThirdPartiesTabProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-panel/70 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <GitFork className="h-4 w-4 text-violet-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Third-Party Supply Chain Paths
            </h2>
            <p className="text-xs text-slate-400">
              Multi-hop vendor dependencies mapped from Aurum assets to external
              SaaS, payment, CDN, analytics, and open-source origins.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs text-slate-400">
          {thirdParties.length} dependencies
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {thirdParties.map((dep) => {
          const hops = (dep.attackPathSummary || "")
            .split("->")
            .map((h) => h.trim())
            .filter(Boolean);

          return (
            <article
              key={dep.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-panel p-5 transition hover:border-slate-700"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        {dep.vendorName}
                      </h3>
                      <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-violet-300">
                        {dep.vendorType.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      {dep.hostOrPackage}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      RISK_BADGE[dep.riskLevel] || RISK_BADGE.MEDIUM
                    }`}
                  >
                    {dep.riskLevel === "CRITICAL" && (
                      <ShieldAlert className="h-3 w-3" />
                    )}
                    {dep.riskLevel}
                  </span>
                </div>

                {/* Visual Attack Path Chain */}
                {hops.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/80 bg-slate-950/70 p-3">
                    {hops.map((hop, idx) => (
                      <span
                        key={`${dep.id}-${idx}`}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span className="rounded-md border border-slate-700/80 bg-slate-900 px-2 py-1 text-[10px] font-medium text-slate-200">
                          {hop}
                        </span>
                        {idx < hops.length - 1 && (
                          <ArrowRight className="h-3 w-3 text-violet-400" />
                        )}
                      </span>
                    ))}
                  </div>
                )}

                <p className="mt-4 text-xs leading-relaxed text-slate-300">
                  {dep.businessImpact || "No business impact summary available."}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-[11px]">
                <span className="truncate font-mono text-slate-500">
                  Evidence: {dep.evidence || "—"}
                </span>
                <span className="shrink-0 font-mono text-cyan-400">
                  Conf {Math.round(dep.confidence * 100)}%
                </span>
              </div>
            </article>
          );
        })}

        {thirdParties.length === 0 && (
          <div className="col-span-full rounded-2xl border border-slate-800 bg-panel p-10 text-center text-sm text-slate-500">
            No third-party dependencies found.
          </div>
        )}
      </div>
    </div>
  );
}
