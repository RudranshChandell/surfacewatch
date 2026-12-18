"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Database,
  EyeOff,
  GitFork,
  Globe,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Webhook,
  Workflow,
} from "lucide-react";

type BackendHealth = {
  status: string;
  service: string;
  aiProvider: string;
};

type ConnectionState = "checking" | "online" | "offline";

const BACKEND_HEALTH_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL
    ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/health`
    : "http://localhost:8080/api/health";

const CORE_PILLARS = [
  {
    id: "discovered-assets",
    title: "Discovered Assets",
    value: "—",
    caption: "Domains, subdomains, IPs & cloud endpoints in authorised scope",
    badge: "Inventory",
    icon: Globe,
    accent: "text-cyan-400",
    ring: "border-cyan-500/20 bg-cyan-500/10",
  },
  {
    id: "shadow-assets",
    title: "Shadow Assets",
    value: "—",
    caption: "Unregistered services & drifted infrastructure outside CMDB",
    badge: "Shadow IT",
    icon: EyeOff,
    accent: "text-amber-400",
    ring: "border-amber-500/20 bg-amber-500/10",
  },
  {
    id: "exposed-apis",
    title: "Exposed APIs",
    value: "—",
    caption: "Public REST, GraphQL & Swagger schemas detected externally",
    badge: "API Surface",
    icon: Webhook,
    accent: "text-sky-400",
    ring: "border-sky-500/20 bg-sky-500/10",
  },
  {
    id: "verified-cves",
    title: "Verified CVEs",
    value: "—",
    caption: "Confirmed exploitable vulnerabilities mapped to active assets",
    badge: "Risk",
    icon: AlertTriangle,
    accent: "text-rose-400",
    ring: "border-rose-500/20 bg-rose-500/10",
  },
  {
    id: "third-party-paths",
    title: "Third-Party Paths",
    value: "—",
    caption: "External scripts, SaaS dependencies & vendor trust chains",
    badge: "Supply Chain",
    icon: GitFork,
    accent: "text-violet-400",
    ring: "border-violet-500/20 bg-violet-500/10",
  },
  {
    id: "recent-changes",
    title: "Recent Changes",
    value: "—",
    caption: "New ports, TLS expirations & DNS mutations streamed via Kafka",
    badge: "Drift",
    icon: Activity,
    accent: "text-emerald-400",
    ring: "border-emerald-500/20 bg-emerald-500/10",
  },
];

export default function HomePage() {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("checking");
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const checkBackend = useCallback(async () => {
    setConnectionState("checking");
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    try {
      const response = await fetch(BACKEND_HEALTH_URL, {
        cache: "no-store",
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = (await response.json()) as BackendHealth;
      setHealth(data);
      setConnectionState(data.status === "UP" ? "online" : "offline");
    } catch {
      setHealth(null);
      setConnectionState("offline");
    } finally {
      clearTimeout(timeoutId);
      setLastChecked(new Date().toLocaleTimeString());
    }
  }, []);

  useEffect(() => {
    void checkBackend();
    const interval = setInterval(() => {
      void checkBackend();
    }, 30000);
    return () => clearInterval(interval);
  }, [checkBackend]);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_rgba(6,182,212,0.12),_transparent_50%)]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-8 lg:px-10">
        {/* Header */}
        <header className="flex flex-col gap-5 rounded-2xl border border-slate-800/80 bg-panel/90 p-6 backdrop-blur md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">
                SurfaceWatch
              </h1>
              <p className="mt-0.5 text-sm italic text-slate-400">
                Authorised External Attack Surface &amp; Supply Chain Intelligence
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live Backend Status Badge */}
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                connectionState === "online"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : connectionState === "checking"
                  ? "border-slate-700 bg-slate-800/70 text-slate-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  connectionState === "online"
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                    : connectionState === "checking"
                    ? "animate-pulse bg-slate-400"
                    : "bg-rose-400"
                }`}
              />
              <span>
                {connectionState === "online"
                  ? "Backend Online"
                  : connectionState === "checking"
                  ? "Checking Backend..."
                  : "Backend Offline"}
              </span>
              {health?.aiProvider && connectionState === "online" && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-200">
                  AI: {health.aiProvider}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void checkBackend()}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-500/40 hover:text-white"
              title={
                lastChecked ? `Last checked at ${lastChecked}` : "Refresh status"
              }
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  connectionState === "checking" ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>
          </div>
        </header>

        {/* Overview Strip */}
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800/70 bg-slate-900/40 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-medium text-slate-200">
              Security Operations Overview
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Local skeleton is ready. Start a discovery scan once ingestion
              workers are connected to populate live telemetry.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-400">
            API:{" "}
            <span className="text-slate-200">{BACKEND_HEALTH_URL}</span>
            {lastChecked && (
              <span className="ml-3 text-slate-500">
                Checked {lastChecked}
              </span>
            )}
          </div>
        </section>

        {/* 6 Core Pillar KPI Cards */}
        <section
          aria-label="Core EASM pillars"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {CORE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-panel p-6 transition hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-4">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg border ${pillar.ring} ${pillar.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    {pillar.badge}
                  </span>
                </div>

                <div className="mt-6">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {pillar.title}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-semibold text-white">
                      {pillar.value}
                    </span>
                    <span className="text-xs text-slate-500">
                      awaiting scan data
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">
                    {pillar.caption}
                  </p>
                </div>
              </article>
            );
          })}
        </section>

        {/* Infrastructure Topology Footer */}
        <footer className="grid gap-3 rounded-2xl border border-slate-800/70 bg-panel/60 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800/60 bg-slate-900/50 px-4 py-3">
            <Server className="h-4 w-4 text-cyan-400" />
            <div>
              <p className="text-xs font-medium text-slate-200">
                Spring Boot 3.4 API
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                localhost:8080
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-800/60 bg-slate-900/50 px-4 py-3">
            <Database className="h-4 w-4 text-sky-400" />
            <div>
              <p className="text-xs font-medium text-slate-200">
                PostgreSQL 16 + Redis 7
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                :5432 / :6379
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-800/60 bg-slate-900/50 px-4 py-3">
            <Workflow className="h-4 w-4 text-emerald-400" />
            <div>
              <p className="text-xs font-medium text-slate-200">
                Apache Kafka 3.8 (KRaft)
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                localhost:9092
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-800/60 bg-slate-900/50 px-4 py-3">
            <Sparkles className="h-4 w-4 text-violet-400" />
            <div>
              <p className="text-xs font-medium text-slate-200">AI Triage Engine</p>
              <p className="font-mono text-[11px] text-slate-500">
                {health?.aiProvider ?? "mock"} | bedrock | ollama
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
