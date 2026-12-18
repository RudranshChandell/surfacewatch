"use client";

import { useMemo, useRef, useState } from "react";
import {
  Maximize2,
  MousePointerClick,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  Asset,
  GraphNode,
  GraphResponse,
  Technology,
  ThirdPartyDependency,
  VulnerabilityFinding,
} from "@/lib/api";

interface AttackGraphProps {
  graph: GraphResponse | null;
  assets: Asset[];
  technologies: Technology[];
  vulnerabilities: VulnerabilityFinding[];
  thirdParties: ThirdPartyDependency[];
}

type PositionedNode = GraphNode & {
  x: number;
  y: number;
  width: number;
  height: number;
  colorKey: string;
};

type ColorStyle = {
  label: string;
  fill: string;
  stroke: string;
  dot: string;
  text: string;
  badge: string;
};

const NODE_STYLES: Record<string, ColorStyle> = {
  ORG: {
    label: "Org",
    fill: "#0c1f35",
    stroke: "#22d3ee",
    dot: "bg-cyan-400",
    text: "text-cyan-200",
    badge: "border-cyan-500/40 bg-cyan-500/15 text-cyan-200",
  },
  ASSET: {
    label: "Asset",
    fill: "#0f1e36",
    stroke: "#38bdf8",
    dot: "bg-sky-400",
    text: "text-sky-200",
    badge: "border-sky-500/40 bg-sky-500/15 text-sky-200",
  },
  SHADOW_ASSET: {
    label: "Shadow Asset",
    fill: "#261a0b",
    stroke: "#f59e0b",
    dot: "bg-amber-400",
    text: "text-amber-200",
    badge: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  },
  TECHNOLOGY: {
    label: "Technology",
    fill: "#171c2b",
    stroke: "#94a3b8",
    dot: "bg-slate-400",
    text: "text-slate-200",
    badge: "border-slate-500/40 bg-slate-500/15 text-slate-200",
  },
  CVE_APPLICABLE: {
    label: "Applicable CVE",
    fill: "#2a1219",
    stroke: "#fb7185",
    dot: "bg-rose-400",
    text: "text-rose-200",
    badge: "border-rose-500/40 bg-rose-500/15 text-rose-200",
  },
  CVE_FILTERED: {
    label: "Filtered FP CVE",
    fill: "#0f241f",
    stroke: "#34d399",
    dot: "bg-emerald-400",
    text: "text-emerald-200",
    badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  },
  THIRD_PARTY: {
    label: "Third Party",
    fill: "#1e1330",
    stroke: "#a78bfa",
    dot: "bg-violet-400",
    text: "text-violet-200",
    badge: "border-violet-500/40 bg-violet-500/15 text-violet-200",
  },
};

const NODE_WIDTH = 228;
const NODE_HEIGHT = 56;
const COLUMN_X = {
  0: 36, // Org
  1: 318, // Assets / Shadow Assets
  2: 604, // Technologies
  3: 890, // CVEs
  4: 1176, // Third Parties
};

function getColorKey(node: GraphNode): string {
  if (node.type === "CVE") {
    return node.riskLevel === "FILTERED" ||
      node.metadata?.aiVerdict === "LIKELY_FALSE_POSITIVE"
      ? "CVE_FILTERED"
      : "CVE_APPLICABLE";
  }
  return node.type in NODE_STYLES ? node.type : "ASSET";
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function AttackGraph({
  graph,
  assets,
  technologies,
  vulnerabilities,
  thirdParties,
}: AttackGraphProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hiddenKinds, setHiddenKinds] = useState<Record<string, boolean>>({});
  const [zoom, setZoom] = useState(0.84);
  const [pan, setPan] = useState({ x: 8, y: 10 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const { positionedNodes, visibleEdges, canvasHeight, nodeMap } = useMemo(() => {
    const rawNodes = graph?.nodes ?? [];
    const rawEdges = graph?.edges ?? [];

    const columns: Record<number, GraphNode[]> = {
      0: [],
      1: [],
      2: [],
      3: [],
      4: [],
    };

    for (const node of rawNodes) {
      const colorKey = getColorKey(node);
      if (hiddenKinds[colorKey]) continue;

      if (node.type === "ORG") columns[0].push(node);
      else if (node.type === "ASSET" || node.type === "SHADOW_ASSET")
        columns[1].push(node);
      else if (node.type === "TECHNOLOGY") columns[2].push(node);
      else if (node.type === "CVE") columns[3].push(node);
      else if (node.type === "THIRD_PARTY") columns[4].push(node);
    }

    const rowGap = 74;
    const maxRows = Math.max(
      1,
      ...Object.values(columns).map((list) => list.length)
    );
    const totalHeight = Math.max(520, maxRows * rowGap + 90);

    const positioned: PositionedNode[] = [];
    const map = new Map<string, PositionedNode>();

    for (const colIdx of [0, 1, 2, 3, 4] as const) {
      const list = columns[colIdx];
      const colHeight = list.length * rowGap;
      const startY = Math.max(58, (totalHeight - colHeight) / 2);
      list.forEach((node, idx) => {
        const p: PositionedNode = {
          ...node,
          x: COLUMN_X[colIdx],
          y: startY + idx * rowGap,
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
          colorKey: getColorKey(node),
        };
        positioned.push(p);
        map.set(p.id, p);
      });
    }

    const edges = rawEdges.filter(
      (edge) => map.has(edge.source) && map.has(edge.target)
    );

    return {
      positionedNodes: positioned,
      visibleEdges: edges,
      canvasHeight: totalHeight,
      nodeMap: map,
    };
  }, [graph, hiddenKinds]);

  const activeFocusId = hoveredNodeId || selectedNodeId;
  const { connectedIds, highlightedEdgeIds } = useMemo(() => {
    const nodes = new Set<string>();
    const edges = new Set<string>();
    if (!activeFocusId) {
      return { connectedIds: nodes, highlightedEdgeIds: edges };
    }

    // Build adjacency lists for transitive upstream and downstream traversal
    const outgoing = new Map<string, typeof visibleEdges>();
    const incoming = new Map<string, typeof visibleEdges>();
    for (const edge of visibleEdges) {
      const outList = outgoing.get(edge.source) ?? [];
      outList.push(edge);
      outgoing.set(edge.source, outList);

      const inList = incoming.get(edge.target) ?? [];
      inList.push(edge);
      incoming.set(edge.target, inList);
    }

    nodes.add(activeFocusId);

    // Walk downstream
    const downQueue = [activeFocusId];
    while (downQueue.length > 0) {
      const current = downQueue.shift()!;
      for (const edge of outgoing.get(current) ?? []) {
        edges.add(edge.id);
        if (!nodes.has(edge.target)) {
          nodes.add(edge.target);
          downQueue.push(edge.target);
        }
      }
    }

    // Walk upstream
    const upQueue = [activeFocusId];
    while (upQueue.length > 0) {
      const current = upQueue.shift()!;
      for (const edge of incoming.get(current) ?? []) {
        edges.add(edge.id);
        if (!nodes.has(edge.source)) {
          nodes.add(edge.source);
          upQueue.push(edge.source);
        }
      }
    }

    return { connectedIds: nodes, highlightedEdgeIds: edges };
  }, [activeFocusId, visibleEdges]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;

  const selectedDetails = useMemo(() => {
    if (!selectedNode) return null;
    const rawId = Number(selectedNode.id.split(":")[1]);
    if (selectedNode.type === "ASSET" || selectedNode.type === "SHADOW_ASSET") {
      const asset = assets.find((a) => a.id === rawId);
      if (asset) {
        return {
          confidence: `${Math.round(asset.attributionConfidence * 100)}%`,
          risk: `${asset.riskScore.toFixed(1)} / 100`,
          evidence: asset.attributionEvidence || "Seeded asset scope match",
          extra: `Env: ${asset.environment} • IP: ${asset.ipAddress || "—"} • WAF: ${asset.cdnWaf || "None"}`,
        };
      }
    }
    if (selectedNode.type === "TECHNOLOGY") {
      const tech = technologies.find((t) => t.id === rawId);
      if (tech) {
        return {
          confidence: `${Math.round(tech.confidence * 100)}%`,
          risk: tech.category,
          evidence: tech.evidence || "Header/HTML signature match",
          extra: `Host: ${tech.domain}`,
        };
      }
    }
    if (selectedNode.type === "CVE") {
      const vuln = vulnerabilities.find((v) => v.id === rawId);
      if (vuln) {
        return {
          confidence: `${Math.round(vuln.confidence * 100)}%`,
          risk: `CVSS ${vuln.cvssScore} • EPSS ${(vuln.epssScore * 100).toFixed(0)}%${vuln.cisaKev ? " • CISA KEV" : ""}`,
          evidence: vuln.evidence || "Version correlation evidence",
          extra: vuln.aiReasoning || "",
        };
      }
    }
    if (selectedNode.type === "THIRD_PARTY") {
      const dep = thirdParties.find((d) => d.id === rawId);
      if (dep) {
        return {
          confidence: `${Math.round(dep.confidence * 100)}%`,
          risk: `${dep.riskLevel} (${dep.vendorType})`,
          evidence: dep.evidence || "External dependency signature",
          extra: dep.attackPathSummary || dep.businessImpact || "",
        };
      }
    }
    return {
      confidence: "100%",
      risk: "Authorised Scope Root",
      evidence: "Active allowlist entry: aurum-bank-mock.in",
      extra: "Aurum Small Finance Bank external attack surface root node.",
    };
  }, [selectedNode, assets, technologies, vulnerabilities, thirdParties]);

  const toggleKind = (key: string) => {
    setHiddenKinds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetView = () => {
    setZoom(0.84);
    setPan({ x: 8, y: 10 });
    setSelectedNodeId(null);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest("[data-node='true']")) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      setZoom((prev) =>
        Math.max(0.45, Math.min(1.6, Number((prev - e.deltaY * 0.0008).toFixed(2))))
      );
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border border-slate-800/80 bg-panel overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900/50 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {Object.entries(NODE_STYLES).map(([key, style]) => {
            const hidden = !!hiddenKinds[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleKind(key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  hidden
                    ? "border-slate-800 bg-slate-950/60 text-slate-600 line-through"
                    : "border-slate-700/80 bg-slate-900/80 text-slate-200 hover:border-slate-600"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${hidden ? "bg-slate-700" : style.dot}`}
                />
                {style.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="mr-2 hidden items-center gap-1 text-[11px] text-slate-500 xl:inline-flex">
            <MousePointerClick className="h-3.5 w-3.5" />
            Click node to inspect • Drag to pan
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.12).toFixed(2))))}
            className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-500/40 hover:text-white"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[44px] text-center font-mono text-[11px] text-slate-400">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.12).toFixed(2))))}
            className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-500/40 hover:text-white"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-white"
            title="Reset graph view"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Canvas + Side Inspector */}
      <div className="relative flex flex-col lg:flex-row">
        <div className="relative h-[520px] flex-1 bg-[radial-gradient(circle_at_1px_1px,_rgba(51,65,85,0.45)_1px,_transparent_0)] [background-size:22px_22px] overflow-hidden">
          {!graph || positionedNodes.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-slate-500">
              <Maximize2 className="h-6 w-6 text-slate-600" />
              <span>No graph nodes available. Start the backend or enable node filters.</span>
            </div>
          ) : (
            <svg
              className="h-full w-full cursor-grab active:cursor-grabbing select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onWheel={handleWheel}
            >
              <defs>
                <marker
                  id="arrow-default"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                </marker>
                <marker
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
                </marker>
              </defs>

              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {/* Column headers */}
                {[
                  { x: COLUMN_X[0], text: "1. ORGANISATION" },
                  { x: COLUMN_X[1], text: "2. ASSETS & SHADOW IT" },
                  { x: COLUMN_X[2], text: "3. TECHNOLOGIES" },
                  { x: COLUMN_X[3], text: "4. CVES (AI JUDGE)" },
                  { x: COLUMN_X[4], text: "5. THIRD PARTIES" },
                ].map((col) => (
                  <text
                    key={col.text}
                    x={col.x}
                    y={24}
                    fill="#64748b"
                    fontSize={10}
                    fontWeight={600}
                    letterSpacing="0.08em"
                  >
                    {col.text}
                  </text>
                ))}

                {/* Edges */}
                {visibleEdges.map((edge) => {
                  const src = nodeMap.get(edge.source);
                  const tgt = nodeMap.get(edge.target);
                  if (!src || !tgt) return null;

                  const x1 = src.x + src.width;
                  const y1 = src.y + src.height / 2;
                  const x2 = tgt.x;
                  const y2 = tgt.y + tgt.height / 2;
                  const dx = Math.max(40, (x2 - x1) * 0.5);

                  const isHighlighted =
                    !!activeFocusId && highlightedEdgeIds.has(edge.id);
                  const isDimmed = !!activeFocusId && !isHighlighted;
                  const isFilteredFp = edge.label === "FILTERED_FP";

                  return (
                    <path
                      key={edge.id}
                      d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={
                        isHighlighted
                          ? isFilteredFp
                            ? "#34d399"
                            : "#22d3ee"
                          : isFilteredFp
                          ? "#10b981"
                          : edge.label === "SHADOW_ATTRIBUTED"
                          ? "#f59e0b"
                          : "#334155"
                      }
                      strokeWidth={isHighlighted ? 2.6 : 1.3}
                      strokeDasharray={isFilteredFp ? "4 4" : undefined}
                      opacity={isDimmed ? 0.1 : isHighlighted ? 1 : 0.65}
                      markerEnd={
                        isHighlighted
                          ? "url(#arrow-active)"
                          : "url(#arrow-default)"
                      }
                    />
                  );
                })}

                {/* Nodes */}
                {positionedNodes.map((node) => {
                  const style = NODE_STYLES[node.colorKey] || NODE_STYLES.ASSET;
                  const isSelected = selectedNodeId === node.id;
                  const isDimmed =
                    !!activeFocusId && !connectedIds.has(node.id);

                  return (
                    <g
                      key={node.id}
                      data-node="true"
                      transform={`translate(${node.x}, ${node.y})`}
                      onClick={() =>
                        setSelectedNodeId((prev) =>
                          prev === node.id ? null : node.id
                        )
                      }
                      onMouseEnter={() => setHoveredNodeId(node.id)}
                      onMouseLeave={() => setHoveredNodeId(null)}
                      style={{
                        cursor: "pointer",
                        opacity: isDimmed ? 0.18 : 1,
                        transition: "opacity 150ms ease",
                      }}
                    >
                      <rect
                        width={node.width}
                        height={node.height}
                        rx={10}
                        fill={style.fill}
                        stroke={
                          isSelected
                            ? "#ffffff"
                            : activeFocusId && connectedIds.has(node.id)
                            ? style.stroke
                            : style.stroke
                        }
                        strokeWidth={
                          isSelected
                            ? 2.4
                            : activeFocusId && connectedIds.has(node.id)
                            ? 2.0
                            : 1.3
                        }
                      />
                      <circle
                        cx={14}
                        cy={18}
                        r={4}
                        fill={style.stroke}
                      />
                      <text
                        x={24}
                        y={22}
                        fill="#f1f5f9"
                        fontSize={11.5}
                        fontWeight={600}
                      >
                        {truncate(node.label, 29)}
                      </text>
                      <text
                        x={12}
                        y={41}
                        fill="#94a3b8"
                        fontSize={9.5}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {truncate(node.subtitle, 34)}
                      </text>
                    </g>
                  );
                })}

                {/* Bottom padding spacer */}
                <rect x={0} y={canvasHeight} width={1} height={1} opacity={0} />
              </g>
            </svg>
          )}
        </div>

        {/* Side Inspector Panel */}
        <aside className="w-full shrink-0 border-t border-slate-800/80 bg-slate-950/70 p-5 lg:w-80 lg:border-l lg:border-t-0">
          {selectedNode && selectedDetails ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                      (NODE_STYLES[selectedNode.colorKey] || NODE_STYLES.ASSET)
                        .badge
                    }`}
                  >
                    {(NODE_STYLES[selectedNode.colorKey] || NODE_STYLES.ASSET)
                      .label}
                  </span>
                  <h3 className="mt-2 break-all text-sm font-semibold text-white">
                    {selectedNode.label}
                  </h3>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {selectedNode.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Confidence
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-cyan-300">
                    {selectedDetails.confidence}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">
                    Risk / Class
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-200">
                    {selectedDetails.risk}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Evidence
                </p>
                <p className="mt-1.5 break-words font-mono text-[11px] leading-relaxed text-slate-300">
                  {selectedDetails.evidence}
                </p>
              </div>

              {selectedDetails.extra && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Context &amp; Reasoning
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {selectedDetails.extra}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col justify-center gap-3 text-center lg:py-20">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-500">
                <MousePointerClick className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-200">
                  Node Inspector
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Select any asset, shadow IT domain, technology, CVE, or
                  third-party vendor node to inspect its deterministic score,
                  confidence, and evidence.
                </p>
              </div>
              <div className="mt-2 rounded-xl border border-slate-800/80 bg-slate-900/40 p-3 text-left font-mono text-[11px] text-slate-400">
                <p>Nodes: {positionedNodes.length}</p>
                <p>Edges: {visibleEdges.length}</p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
