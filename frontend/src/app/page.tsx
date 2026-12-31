"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  ClipboardList,
  Download,
  EyeOff,
  Flame,
  Gauge,
  GitFork,
  Globe,
  Network,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Webhook,
  Zap,
} from "lucide-react";
import {
  API_BASE_URL,
  ApiError,
  type AllowlistEntry,
  type ApiEndpoint,
  type Asset,
  type AuditLog,
  type EvaluationResponse,
  type GraphResponse,
  type HealthResponse,
  type OverviewResponse,
  type ScanEvent,
  type Technology,
  type ThirdPartyDependency,
  type VulnerabilityFinding,
  api,
  formatRelativeTime,
} from "@/lib/api";
import { AttackGraph } from "@/components/AttackGraph";
import { downloadExecutiveReport } from "@/lib/exportReport";
import { AssetsApisTab } from "@/components/AssetsApisTab";
import { VulnerabilitiesTab } from "@/components/VulnerabilitiesTab";
import { ThirdPartiesTab } from "@/components/ThirdPartiesTab";
import { ChangesAuditTab } from "@/components/ChangesAuditTab";
import { EvaluationTab } from "@/components/EvaluationTab";

type TabId =
  | "overview"
  | "assets"
  | "cves"
  | "third-parties"
  | "changes"
  | "evaluation";

type GuardBanner = {
  tone: "blocked" | "allowed" | "drift" | "error";
  title: string;
  message: string;
};

const TABS: { id: TabId; label: string; icon: typeof Network }[] = [
  { id: "overview", label: "Overview & Graph", icon: Network },
  { id: "assets", label: "Assets & APIs", icon: Globe },
  { id: "cves", label: "CVEs & AI Judge", icon: Sparkles },
  { id: "third-parties", label: "Third-Party Paths", icon: GitFork },
  { id: "changes", label: "Changes & Audit", icon: ClipboardList },
  { id: "evaluation", label: "Evaluation", icon: Gauge },
];

export default function SurfaceWatchDashboard() {
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [online, setOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [apis, setApis] = useState<ApiEndpoint[]>([]);
  const [technologies, setTechnologies] = useState<Technology[]>([]);
  const [vulnerabilities, setVulnerabilities] = useState<VulnerabilityFinding[]>([]);
  const [thirdParties, setThirdParties] = useState<ThirdPartyDependency[]>([]);
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [allowlist, setAllowlist] = useState<AllowlistEntry[]>([]);
  const [graph, setGraph] = useState<GraphResponse | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResponse | null>(null);

  const [guardTarget, setGuardTarget] = useState("evil-external.com");
  const [guardBusy, setGuardBusy] = useState(false);
  const [driftBusy, setDriftBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [guardBanner, setGuardBanner] = useState<GuardBanner | null>(null);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [wakeAttempt, setWakeAttempt] = useState(0);
  const isRemoteBackend = !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(API_BASE_URL);
  const isWaking = isRemoteBackend && online === false && wakeAttempt < 24;

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const healthRes = await api.getHealth();
      setHealth(healthRes);
      setOnline(healthRes.status === "UP");

      const [
        overviewRes,
        assetsRes,
        apisRes,
        techRes,
        vulnsRes,
        thirdPartyRes,
        eventsRes,
        auditRes,
        allowlistRes,
        graphRes,
        evalRes,
      ] = await Promise.all([
        api.getOverview(),
        api.getAssets(false),
        api.getApis(false),
        api.getTechnologies(),
        api.getVulnerabilities(false),
        api.getThirdParties(),
        api.getEvents(),
        api.getAuditLogs(),
        api.getAllowlist(),
        api.getGraph(),
        api.getEvaluation(),
      ]);

      setOverview(overviewRes);
      setAssets(assetsRes);
      setApis(apisRes);
      setTechnologies(techRes);
      setVulnerabilities(vulnsRes);
      setThirdParties(thirdPartyRes);
      setEvents(eventsRes);
      setAuditLogs(auditRes);
      setAllowlist(allowlistRes);
      setGraph(graphRes);
      setEvaluation(evalRes);
      setLastSynced(new Date().toLocaleTimeString());
      setWakeAttempt(0);
    } catch {
      setOnline(false);
      setHealth(null);
      setWakeAttempt((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!isWaking) return;
    const timer = window.setTimeout(() => {
      void loadAll();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [isWaking, wakeAttempt, loadAll]);

  const handleGuardScan = async (targetOverride?: string) => {
    const target = (targetOverride ?? guardTarget).trim();
    if (!target) return;
    if (targetOverride) setGuardTarget(targetOverride);

    setGuardBusy(true);
    setGuardBanner(null);
    try {
      const res = await api.discover(target, "mock");
      setGuardBanner({
        tone: "allowed",
        title: `200 Allowed — ${res.target}`,
        message: `${res.note} Logged TARGET_ALLOWED in audit trail.`,
      });
      await loadAll();
      setTimeout(() => void loadAll(), 700);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setGuardBanner({
          tone: "blocked",
          title: `403 Blocked by Allowlist Guard — ${err.target || target}`,
          message: `${err.message} Logged TARGET_BLOCKED in the immutable audit trail.`,
        });
        await loadAll();
        setTimeout(() => void loadAll(), 700);
      } else if (err instanceof ApiError) {
        setGuardBanner({
          tone: "error",
          title: err.status === 0 ? "Backend Offline" : `Error (${err.status})`,
          message: err.message,
        });
      }
    } finally {
      setGuardBusy(false);
    }
  };

  const handleSimulateDrift = async () => {
    setDriftBusy(true);
    setGuardBanner(null);
    try {
      const res = await api.simulateChange();
      setGuardBanner({
        tone: "drift",
        title: res.created
          ? `New Drift Detected — ${res.asset.domain}`
          : `Drift Refreshed — ${res.asset.domain}`,
        message: `${res.message} ${
          res.eventPublished
            ? "Kafka consumer updating Changes & Audit timeline."
            : "Kafka publish queued/unavailable."
        }`,
      });
      await loadAll();
      setTimeout(() => void loadAll(), 800);
    } catch (err) {
      if (err instanceof ApiError) {
        setGuardBanner({
          tone: "error",
          title: err.status === 0 ? "Backend Offline" : `Drift Error (${err.status})`,
          message: err.message,
        });
      }
    } finally {
      setDriftBusy(false);
    }
  };

  const handleApproveTicket = async (id: number) => {
    try {
      const updated = await api.approveTicket(id);
      setGuardBanner({
        tone: "allowed",
        title: `Ticket Approved — ${updated.cveId}`,
        message: `Human analyst approved remediation ticketing for ${updated.domain}. Logged TICKET_APPROVED in Audit Trail.`,
      });
      await loadAll();
    } catch (err) {
      if (err instanceof ApiError) {
        setGuardBanner({
          tone: "error",
          title: `Approval Error (${err.status})`,
          message: err.message,
        });
      }
    }
  };

  const handleExportReport = () => {
    downloadExecutiveReport({
      overview,
      assets,
      apis,
      vulnerabilities,
      thirdParties,
      evaluation,
    });
    setGuardBanner({
      tone: "allowed",
      title: "Executive Report Exported",
      message:
        "Downloaded surfacewatch-executive-report.md from currently loaded live telemetry.",
    });
  };

  const handleResetDemo = async () => {
    setResetBusy(true);
    setGuardBanner(null);
    try {
      const res = await api.resetDemo();
      setGuardBanner({
        tone: "allowed",
        title: "Demo Reset Complete",
        message: `${res.message} Simulated asset removed: ${res.removedSimulatedAsset ? "yes" : "no"} • Ticket approvals reset: ${res.resetTicketApprovals}.`,
      });
      await loadAll();
    } catch (err) {
      if (err instanceof ApiError) {
        setGuardBanner({
          tone: "error",
          title: err.status === 0 ? "Backend Offline" : `Reset Error (${err.status})`,
          message: err.message,
        });
      }
    } finally {
      setResetBusy(false);
    }
  };

  const topRiskyAsset = useMemo(
    () => (assets.length > 0 ? assets[0] : null),
    [assets]
  );
  const latestEvent = useMemo(
    () => (events.length > 0 ? events[0] : null),
    [events]
  );

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(6,182,212,0.12),_transparent_48%)]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        {/* Header Bar */}
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-800/80 bg-panel/95 p-5 backdrop-blur">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            {/* Brand + Status */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">
                    SurfaceWatch
                  </h1>
                  <p className="text-xs italic text-slate-400">
                    Authorised External Attack Surface &amp; Supply Chain
                    Intelligence
                  </p>
                </div>
              </div>

              <div
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
                  online === true
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : online === null || isWaking
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    online === true
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                      : online === null || isWaking
                      ? "animate-pulse bg-amber-400"
                      : "bg-rose-400"
                  }`}
                />
                <span>
                  {online === true
                    ? "Backend Online"
                    : online === null
                    ? "Connecting..."
                    : isWaking
                    ? "Waking Backend..."
                    : "Backend Offline"}
                </span>
                {health?.aiProvider && online === true && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] uppercase text-emerald-200">
                    AI: {health.aiProvider}
                  </span>
                )}
              </div>
            </div>

            {/* Interactive Guard Test & Simulate Drift */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleGuardScan();
                }}
                className="flex flex-1 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 p-1.5"
              >
                <span className="hidden pl-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 md:inline">
                  Guard
                </span>
                <input
                  type="text"
                  value={guardTarget}
                  onChange={(e) => setGuardTarget(e.target.value)}
                  placeholder="evil-external.com"
                  className="w-44 bg-transparent px-2 py-1 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none sm:w-52"
                />
                <button
                  type="submit"
                  disabled={guardBusy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {guardBusy ? "Checking..." : "Scan"}
                </button>
              </form>

              <button
                type="button"
                disabled={driftBusy}
                onClick={() => void handleSimulateDrift()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" />
                {driftBusy ? "Simulating..." : "Simulate Drift"}
              </button>

              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-500/40 hover:text-white"
                title="Download Markdown executive report"
              >
                <Download className="h-3.5 w-3.5 text-cyan-400" />
                Export Report
              </button>

              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-cyan-500/40 hover:text-white"
                title={lastSynced ? `Last synced ${lastSynced}` : "Refresh"}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
          </div>

          {/* Quick preset pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-[11px]">
            <div className="flex flex-wrap items-center gap-2 text-slate-400">
              <span>Test Allowlist Guard:</span>
              <button
                type="button"
                onClick={() => void handleGuardScan("evil-external.com")}
                className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[10px] text-rose-300 transition hover:bg-rose-500/20"
              >
                Try evil-external.com (403)
              </button>
              <button
                type="button"
                onClick={() => void handleGuardScan("api.aurum-bank-mock.in")}
                className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300 transition hover:bg-emerald-500/20"
              >
                Try api.aurum-bank-mock.in (200)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={resetBusy}
                onClick={() => void handleResetDemo()}
                className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-medium text-slate-400 transition hover:border-amber-500/40 hover:text-amber-200 disabled:opacity-50"
                title="Clear simulated drift asset and reset ticket approvals"
              >
                <RotateCcw className="h-3 w-3" />
                {resetBusy ? "Resetting..." : "Reset Demo"}
              </button>
              <span className="font-mono text-[10px] text-slate-500">
                API: {API_BASE_URL}
                {lastSynced ? ` • Synced ${lastSynced}` : ""}
              </span>
            </div>
          </div>

          {/* Guard / Drift Result Alert */}
          {guardBanner && (
            <div
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                guardBanner.tone === "blocked"
                  ? "border-rose-500/50 bg-rose-500/15 text-rose-100"
                  : guardBanner.tone === "drift"
                  ? "border-amber-500/50 bg-amber-500/15 text-amber-100"
                  : guardBanner.tone === "allowed"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-100"
                  : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {guardBanner.tone === "blocked" ? (
                  <Ban className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                ) : guardBanner.tone === "drift" ? (
                  <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <div>
                  <p className="font-semibold">{guardBanner.title}</p>
                  <p className="mt-0.5 opacity-90">{guardBanner.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuardBanner(null)}
                className="text-[11px] opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Cold-start / Offline Notice */}
          {online === false && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs ${
                isWaking
                  ? "border-amber-500/30 bg-amber-950/30 text-amber-200"
                  : "border-rose-500/30 bg-rose-950/30 text-rose-200"
              }`}
            >
              {isWaking ? (
                <>
                  Waking up the cloud backend at{" "}
                  <span className="font-mono">{API_BASE_URL}</span> (Render free
                  tier cold start takes ~30–60s). Auto-connecting — retry{" "}
                  <span className="font-mono">{wakeAttempt}/24</span>…
                </>
              ) : isRemoteBackend ? (
                <>
                  Could not reach the cloud backend at{" "}
                  <span className="font-mono">{API_BASE_URL}</span>. It may
                  still be starting up — click <strong>Refresh</strong> to try
                  again.
                </>
              ) : (
                <>
                  Backend is currently offline at{" "}
                  <span className="font-mono">{API_BASE_URL}</span>. Run{" "}
                  <span className="font-mono text-white">
                    .\mvnw.cmd spring-boot:run
                  </span>{" "}
                  inside <span className="font-mono">backend/</span> (with Docker
                  Compose up) and click <strong>Refresh</strong>.
                </>
              )}
            </div>
          )}
        </header>

        {/* Executive KPI Strip */}
        <section
          aria-label="Executive KPIs"
          className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-6"
        >
          <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Total Assets
              </span>
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-white">
              {overview ? overview.totalAssets : "—"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Authorised scope
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Shadow Assets
              </span>
              <EyeOff className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-amber-300">
              {overview ? overview.shadowAssets : "—"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Outside CMDB
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Undocumented APIs
              </span>
              <Webhook className="h-3.5 w-3.5 text-sky-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-sky-300">
              {overview ? overview.undocumentedApis : "—"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              of {overview ? overview.totalApis : "—"} discovered
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Applicable CVEs
              </span>
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-rose-300">
              {overview ? overview.applicableCves : "—"}
            </p>
            <p className="mt-1 text-[11px] text-emerald-400">
              {overview
                ? `${overview.filteredFalsePositives} FPs filtered`
                : "AI triage pending"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Third-Party Deps
              </span>
              <GitFork className="h-3.5 w-3.5 text-violet-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-violet-300">
              {overview ? overview.thirdPartyDependencies : "—"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Supply-chain paths
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                Max Risk Score
              </span>
              <Flame className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-white">
              {overview ? overview.maxRiskScore.toFixed(1) : "—"}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Avg {overview ? overview.averageRiskScore.toFixed(1) : "—"} / 100
            </p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <nav
          aria-label="Dashboard sections"
          className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-800/80 bg-panel/70 p-1.5"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition ${
                  isActive
                    ? "border border-cyan-500/40 bg-cyan-500/15 text-white shadow-sm"
                    : "border border-transparent text-slate-400 hover:bg-slate-900/80 hover:text-slate-200"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    isActive ? "text-cyan-400" : "text-slate-500"
                  }`}
                />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Active Tab View */}
        <main>
          {activeTab === "overview" && (
            <div className="flex flex-col gap-5">
              {/* Quick Highlights */}
              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400">
                    Top Risky Asset
                  </p>
                  {topRiskyAsset ? (
                    <>
                      <p className="mt-1.5 truncate font-mono text-sm font-semibold text-white">
                        {topRiskyAsset.domain}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Risk{" "}
                        <span className="font-mono font-semibold text-rose-300">
                          {topRiskyAsset.riskScore.toFixed(1)}
                        </span>{" "}
                        • {topRiskyAsset.environment} •{" "}
                        {topRiskyAsset.cdnWaf || "No WAF"}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">Awaiting data</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    AI False-Positive Reduction
                  </p>
                  {overview ? (
                    <>
                      <p className="mt-1.5 font-mono text-sm font-semibold text-white">
                        {overview.filteredFalsePositives} of{" "}
                        {overview.totalCves} CVEs filtered out
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Excluded from deterministic asset risk scoring until
                        runtime reachability is proven.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">Awaiting data</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-panel p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                      Latest Change Event
                    </p>
                    <Activity className="h-3.5 w-3.5 text-cyan-400" />
                  </div>
                  {latestEvent ? (
                    <>
                      <p className="mt-1.5 truncate font-mono text-sm font-semibold text-white">
                        {latestEvent.domain}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                        {latestEvent.summary} •{" "}
                        <span className="font-mono text-slate-500">
                          {formatRelativeTime(latestEvent.createdAt)}
                        </span>
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">Awaiting events</p>
                  )}
                </div>
              </div>

              {/* Interactive Attack Surface Graph */}
              <AttackGraph
                graph={graph}
                assets={assets}
                technologies={technologies}
                vulnerabilities={vulnerabilities}
                thirdParties={thirdParties}
              />
            </div>
          )}

          {activeTab === "assets" && (
            <AssetsApisTab assets={assets} apis={apis} />
          )}

          {activeTab === "cves" && (
            <VulnerabilitiesTab
              vulnerabilities={vulnerabilities}
              onApproveTicket={handleApproveTicket}
            />
          )}

          {activeTab === "third-parties" && (
            <ThirdPartiesTab thirdParties={thirdParties} />
          )}

          {activeTab === "changes" && (
            <ChangesAuditTab
              events={events}
              auditLogs={auditLogs}
              allowlist={allowlist}
            />
          )}

          {activeTab === "evaluation" && (
            <EvaluationTab evaluation={evaluation} />
          )}
        </main>
      </div>
    </div>
  );
}
