"use client";

import {
  Activity,
  Ban,
  CheckCircle2,
  ClipboardList,
  EyeOff,
  Radio,
  ShieldCheck,
  TicketCheck,
} from "lucide-react";
import {
  type AllowlistEntry,
  type AuditLog,
  type ScanEvent,
  formatRelativeTime,
} from "@/lib/api";

interface ChangesAuditTabProps {
  events: ScanEvent[];
  auditLogs: AuditLog[];
  allowlist: AllowlistEntry[];
}

const EVENT_BADGE: Record<string, string> = {
  ASSET_DISCOVERED: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  ASSET_UPDATED: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  SHADOW_ASSET_FLAGGED: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  TARGET_BLOCKED: "border-rose-500/40 bg-rose-500/15 text-rose-300",
};

const AUDIT_BADGE: Record<string, string> = {
  TARGET_ALLOWED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  TARGET_BLOCKED: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  SCAN_REQUESTED: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  DISCOVERY_EVENT: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  TICKET_APPROVED: "border-violet-500/40 bg-violet-500/15 text-violet-300",
};

export function ChangesAuditTab({
  events,
  auditLogs,
  allowlist,
}: ChangesAuditTabProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* What Changed Since Last Scan (Kafka Events) */}
      <section className="flex flex-col rounded-2xl border border-slate-800/80 bg-panel overflow-hidden xl:col-span-5">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                What Changed Since Last Scan
              </h2>
              <p className="text-xs text-slate-400">
                Kafka topic:{" "}
                <span className="font-mono text-slate-300">
                  surfacewatch.discovery.events
                </span>
              </p>
            </div>
          </div>
          <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400">
            {events.length} events
          </span>
        </div>

        <div className="flex max-h-[540px] flex-col divide-y divide-slate-800/60 overflow-y-auto">
          {events.map((event) => (
            <div key={event.id} className="p-4 transition hover:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    EVENT_BADGE[event.eventType] || EVENT_BADGE.ASSET_UPDATED
                  }`}
                >
                  {event.eventType === "SHADOW_ASSET_FLAGGED" && (
                    <EyeOff className="h-2.5 w-2.5" />
                  )}
                  {event.eventType === "TARGET_BLOCKED" && (
                    <Ban className="h-2.5 w-2.5" />
                  )}
                  {event.eventType === "ASSET_DISCOVERED" && (
                    <Activity className="h-2.5 w-2.5" />
                  )}
                  {event.eventType.replaceAll("_", " ")}
                </span>
                <span
                  className="font-mono text-[10px] text-slate-500"
                  title={new Date(event.createdAt).toLocaleString()}
                >
                  {formatRelativeTime(event.createdAt)}
                </span>
              </div>
              <p className="mt-2 font-mono text-xs font-medium text-slate-100">
                {event.domain}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {event.summary}
              </p>
            </div>
          ))}
          {events.length === 0 && (
            <p className="p-8 text-center text-xs text-slate-500">
              No discovery events recorded yet. Click &ldquo;Simulate Drift&rdquo;
              in the header to publish one.
            </p>
          )}
        </div>
      </section>

      {/* Allowlist + Audit Log */}
      <div className="flex flex-col gap-6 xl:col-span-7">
        {/* Active Allowlist Scope */}
        <section className="rounded-2xl border border-slate-800/80 bg-panel p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Authorised Scope Allowlist
            </h2>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {allowlist.map((entry) => (
              <div
                key={entry.id}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="font-mono font-semibold text-cyan-100">
                  {entry.target}
                </span>
                <span className="rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {entry.scopeType}
                </span>
                <span className="text-[11px] text-cyan-200/70">
                  {entry.owner}
                </span>
              </div>
            ))}
            {allowlist.length === 0 && (
              <span className="text-xs text-slate-500">
                No allowlist entries loaded.
              </span>
            )}
          </div>
        </section>

        {/* Audit Log Table */}
        <section className="flex flex-col rounded-2xl border border-slate-800/80 bg-panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <ClipboardList className="h-4 w-4 text-sky-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Immutable Audit Trail
                </h2>
                <p className="text-xs text-slate-400">
                  Every allowed check, 403 block, Kafka event, and human ticket
                  approval.
                </p>
              </div>
            </div>
            <span className="font-mono text-[10px] text-slate-500">
              Latest {auditLogs.length}
            </span>
          </div>

          <div className="max-h-[410px] overflow-x-auto overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-800/80 bg-slate-900 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Target</th>
                  <th className="px-4 py-2.5">Details</th>
                  <th className="px-4 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {auditLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="transition hover:bg-slate-900/50"
                  >
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          AUDIT_BADGE[log.action] || AUDIT_BADGE.SCAN_REQUESTED
                        }`}
                      >
                        {log.action === "TARGET_ALLOWED" && (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        )}
                        {log.action === "TARGET_BLOCKED" && (
                          <Ban className="h-2.5 w-2.5" />
                        )}
                        {log.action === "TICKET_APPROVED" && (
                          <TicketCheck className="h-2.5 w-2.5" />
                        )}
                        {log.action.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-[11px] text-slate-200">
                      {log.target}
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        by {log.actor}
                      </p>
                    </td>
                    <td className="max-w-sm px-4 py-3 align-top text-[11px] text-slate-400">
                      {log.details || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top font-mono text-[10px] text-slate-500">
                      {formatRelativeTime(log.timestamp)}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No audit logs yet. Try testing the Allowlist Guard in the
                      header!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
