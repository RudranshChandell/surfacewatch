"use client";

import { Fragment, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  EyeOff,
  Lock,
  LockOpen,
  ShieldAlert,
  Webhook,
} from "lucide-react";
import {
  type ApiEndpoint,
  type Asset,
  parseRiskBreakdown,
} from "@/lib/api";

interface AssetsApisTabProps {
  assets: Asset[];
  apis: ApiEndpoint[];
}

const ENV_STYLES: Record<string, string> = {
  PRODUCTION: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  UAT: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  QA: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  DEV: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  TESTING: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  SANDBOX: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  UNKNOWN: "border-slate-600/50 bg-slate-800/80 text-slate-300",
};

function riskColor(score: number): string {
  if (score >= 80) return "text-rose-400";
  if (score >= 60) return "text-amber-400";
  if (score >= 35) return "text-sky-400";
  return "text-emerald-400";
}

function riskBarColor(score: number): string {
  if (score >= 80) return "bg-rose-500";
  if (score >= 60) return "bg-amber-500";
  if (score >= 35) return "bg-sky-500";
  return "bg-emerald-500";
}

export function AssetsApisTab({ assets, apis }: AssetsApisTabProps) {
  const [shadowOnly, setShadowOnly] = useState(false);
  const [undocumentedOnly, setUndocumentedOnly] = useState(false);
  const [expandedAssetId, setExpandedAssetId] = useState<number | null>(null);

  const visibleAssets = shadowOnly
    ? assets.filter((a) => a.isShadowAsset)
    : assets;

  const visibleApis = undocumentedOnly
    ? apis.filter((a) => !a.documented)
    : apis;

  return (
    <div className="flex flex-col gap-6">
      {/* Assets Table */}
      <section className="rounded-2xl border border-slate-800/80 bg-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">
              External Asset Inventory
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Click any row to inspect the deterministic risk score breakdown
              and attribution evidence.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setShadowOnly(false)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                !shadowOnly
                  ? "bg-cyan-500/20 text-cyan-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All ({assets.length})
            </button>
            <button
              type="button"
              onClick={() => setShadowOnly(true)}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium transition ${
                shadowOnly
                  ? "bg-amber-500/20 text-amber-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <EyeOff className="h-3 w-3" />
              Shadow Only ({assets.filter((a) => a.isShadowAsset).length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-slate-900/60 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="w-8 px-4 py-3" />
                <th className="px-4 py-3">Asset Domain</th>
                <th className="px-4 py-3">Environment</th>
                <th className="px-4 py-3">Network / WAF</th>
                <th className="px-4 py-3">Attribution</th>
                <th className="px-4 py-3 text-right">Risk Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {visibleAssets.map((asset) => {
                const isExpanded = expandedAssetId === asset.id;
                const breakdown = parseRiskBreakdown(asset.riskBreakdownJson);
                return (
                  <Fragment key={asset.id}>
                    <tr
                      onClick={() =>
                        setExpandedAssetId(isExpanded ? null : asset.id)
                      }
                      className="cursor-pointer transition hover:bg-slate-900/70"
                    >
                      <td className="px-4 py-3.5 text-slate-500">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 text-cyan-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-slate-100">
                            {asset.domain}
                          </span>
                          {asset.isShadowAsset && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                              <EyeOff className="h-2.5 w-2.5" />
                              Shadow
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          TLS: {asset.tlsIssuer || "Unknown"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium ${
                            ENV_STYLES[asset.environment] || ENV_STYLES.UNKNOWN
                          }`}
                        >
                          {asset.environment}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-slate-300">
                          {asset.ipAddress || "—"}{" "}
                          <span className="text-slate-500">
                            {asset.asn ? `(${asset.asn})` : ""}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          WAF: {asset.cdnWaf || "None"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-cyan-300">
                        {Math.round(asset.attributionConfidence * 100)}%
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="ml-auto flex w-28 flex-col items-end gap-1">
                          <span
                            className={`font-mono text-sm font-semibold ${riskColor(
                              asset.riskScore
                            )}`}
                          >
                            {asset.riskScore.toFixed(1)}
                          </span>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full rounded-full ${riskBarColor(
                                asset.riskScore
                              )}`}
                              style={{
                                width: `${Math.min(100, asset.riskScore)}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-950/75">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="grid gap-4 lg:grid-cols-2">
                            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                                Deterministic Risk Score Breakdown
                              </p>
                              {breakdown ? (
                                <>
                                  <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-3">
                                    <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
                                      <p className="text-slate-500">Env/WAF</p>
                                      <p className="mt-0.5 text-slate-100">
                                        +{breakdown.environmentExposureScore}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
                                      <p className="text-slate-500">
                                        CVEs ({breakdown.applicableOrReviewCves})
                                      </p>
                                      <p className="mt-0.5 text-rose-300">
                                        +{breakdown.cveScore}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
                                      <p className="text-slate-500">APIs</p>
                                      <p className="mt-0.5 text-sky-300">
                                        +{breakdown.apiExposureScore}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
                                      <p className="text-slate-500">Shadow</p>
                                      <p className="mt-0.5 text-amber-300">
                                        +{breakdown.shadowAssetPenalty}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-2">
                                      <p className="text-slate-500">
                                        3rd Party
                                      </p>
                                      <p className="mt-0.5 text-violet-300">
                                        +{breakdown.thirdPartyRiskScore}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2">
                                      <p className="text-emerald-300/80">
                                        FPs Excluded
                                      </p>
                                      <p className="mt-0.5 text-emerald-200">
                                        {breakdown.filteredFalsePositiveCves}
                                      </p>
                                    </div>
                                  </div>
                                  <p className="mt-3 font-mono text-[11px] text-slate-400">
                                    {breakdown.explanation}
                                  </p>
                                </>
                              ) : (
                                <p className="mt-2 text-xs text-slate-500">
                                  No breakdown JSON available yet.
                                </p>
                              )}
                            </div>

                            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                                Attribution Evidence
                              </p>
                              <p className="mt-2 break-words font-mono text-[11px] leading-relaxed text-slate-300">
                                {asset.attributionEvidence ||
                                  "No attribution evidence recorded."}
                              </p>
                              {asset.tlsExpiry && (
                                <p className="mt-3 text-[11px] text-slate-500">
                                  TLS Expiry:{" "}
                                  <span className="font-mono text-slate-300">
                                    {new Date(
                                      asset.tlsExpiry
                                    ).toLocaleDateString()}
                                  </span>
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {visibleAssets.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No assets match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* API Inventory Table */}
      <section className="rounded-2xl border border-slate-800/80 bg-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Webhook className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Discovered API Inventory
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Highlights undocumented shadow APIs and unauthenticated external
                or leaked internal routes.
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setUndocumentedOnly(false)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                !undocumentedOnly
                  ? "bg-sky-500/20 text-sky-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All ({apis.length})
            </button>
            <button
              type="button"
              onClick={() => setUndocumentedOnly(true)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                undocumentedOnly
                  ? "bg-rose-500/20 text-rose-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Undocumented ({apis.filter((a) => !a.documented).length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800/80 bg-slate-900/60 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Protocol</th>
                <th className="px-4 py-3">Exposure</th>
                <th className="px-4 py-3">Auth / Docs</th>
                <th className="px-4 py-3">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {visibleApis.map((endpoint) => (
                <tr
                  key={endpoint.id}
                  className="transition hover:bg-slate-900/60"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                        {endpoint.method}
                      </span>
                      <span className="font-mono text-slate-100">
                        {endpoint.path}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {endpoint.domain}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-300">
                    {endpoint.protocol}{" "}
                    {endpoint.version && (
                      <span className="text-slate-500">{endpoint.version}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                        endpoint.exposure === "INTERNAL_LEAKED"
                          ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                          : endpoint.exposure === "PARTNER"
                          ? "border-violet-500/30 bg-violet-500/10 text-violet-300"
                          : "border-sky-500/30 bg-sky-500/10 text-sky-300"
                      }`}
                    >
                      {endpoint.exposure === "INTERNAL_LEAKED" && (
                        <ShieldAlert className="h-3 w-3" />
                      )}
                      {endpoint.exposure}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                          endpoint.authRequired
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                            : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {endpoint.authRequired ? (
                          <Lock className="h-2.5 w-2.5" />
                        ) : (
                          <LockOpen className="h-2.5 w-2.5" />
                        )}
                        {endpoint.authRequired ? "Auth" : "No Auth"}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                          endpoint.documented
                            ? "border-slate-700 bg-slate-800/70 text-slate-300"
                            : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {endpoint.documented ? "Documented" : "Undocumented"}
                      </span>
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-[11px] text-slate-400">
                    {endpoint.evidence || "—"}
                    <span className="ml-1.5 font-mono text-slate-500">
                      ({Math.round(endpoint.confidence * 100)}%)
                    </span>
                  </td>
                </tr>
              ))}
              {visibleApis.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No API endpoints match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
