export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080"
).replace(/\/+$/, "");

export interface HealthResponse {
  status: string;
  service: string;
  aiProvider: string;
}

export interface OverviewResponse {
  totalAssets: number;
  shadowAssets: number;
  totalApis: number;
  undocumentedApis: number;
  totalCves: number;
  applicableCves: number;
  filteredFalsePositives: number;
  thirdPartyDependencies: number;
  recentChanges: number;
  averageRiskScore: number;
  maxRiskScore: number;
  aiProvider: string;
}

export interface RiskScoreBreakdown {
  totalScore: number;
  environmentExposureScore: number;
  cveScore: number;
  apiExposureScore: number;
  shadowAssetPenalty: number;
  thirdPartyRiskScore: number;
  applicableOrReviewCves: number;
  filteredFalsePositiveCves: number;
  explanation: string;
}

export interface Asset {
  id: number;
  domain: string;
  parentDomain: string | null;
  ipAddress: string | null;
  asn: string | null;
  cdnWaf: string | null;
  tlsIssuer: string | null;
  tlsExpiry: string | null;
  environment: string;
  attributedToOrg: boolean;
  attributionConfidence: number;
  attributionEvidence: string | null;
  isShadowAsset: boolean;
  riskScore: number;
  riskBreakdownJson: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface ApiEndpoint {
  id: number;
  assetId: number;
  domain: string;
  path: string;
  method: string;
  protocol: "REST" | "SOAP" | "GRAPHQL";
  version: string | null;
  authRequired: boolean;
  documented: boolean;
  exposure: "EXTERNAL" | "INTERNAL_LEAKED" | "PARTNER";
  evidence: string | null;
  confidence: number;
}

export interface Technology {
  id: number;
  assetId: number;
  domain: string;
  product: string;
  version: string;
  category: string;
  evidence: string | null;
  confidence: number;
}

export interface VulnerabilityFinding {
  id: number;
  assetId: number;
  domain: string;
  technologyId: number | null;
  cveId: string;
  title: string;
  cvssScore: number;
  epssScore: number;
  cisaKev: boolean;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  aiApplicable: boolean;
  aiVerdict: "APPLICABLE" | "LIKELY_FALSE_POSITIVE" | "NEEDS_REVIEW";
  aiReasoning: string | null;
  evidence: string | null;
  confidence: number;
  humanApprovedForTicket: boolean;
}

export interface ThirdPartyDependency {
  id: number;
  assetId: number;
  domain: string;
  vendorName: string;
  vendorType: "CDN" | "PAYMENT" | "ANALYTICS" | "SAAS" | "OPEN_SOURCE";
  hostOrPackage: string;
  attackPathSummary: string | null;
  businessImpact: string | null;
  riskLevel: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  evidence: string | null;
  confidence: number;
}

export interface ScanEvent {
  id: number;
  eventType:
    | "ASSET_DISCOVERED"
    | "ASSET_UPDATED"
    | "SHADOW_ASSET_FLAGGED"
    | "TARGET_BLOCKED";
  domain: string;
  summary: string;
  payloadJson: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  action:
    | "SCAN_REQUESTED"
    | "TARGET_ALLOWED"
    | "TARGET_BLOCKED"
    | "DISCOVERY_EVENT"
    | "TICKET_APPROVED";
  target: string;
  actor: string;
  details: string | null;
  timestamp: string;
}

export interface AllowlistEntry {
  id: number;
  target: string;
  scopeType: "DOMAIN" | "SUBDOMAIN" | "CIDR";
  owner: string;
  addedBy: string;
  active: boolean;
  createdAt: string;
}

export interface GraphNode {
  id: string;
  type: "ORG" | "ASSET" | "SHADOW_ASSET" | "TECHNOLOGY" | "CVE" | "THIRD_PARTY";
  label: string;
  subtitle: string;
  riskLevel: string;
  metadata: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface EvaluationResponse {
  shadowAssetDetectionCount: number;
  totalCves: number;
  applicableCves: number;
  filteredFalsePositives: number;
  falsePositiveReductionRate: number;
  averageConfidenceScore: number;
  totalEvidenceBackedFindings: number;
  humanApprovedTickets: number;
}

export interface DiscoverResponse {
  target: string;
  mode: string;
  assetsProcessed: number;
  note: string;
  assets: Asset[];
}

export interface SimulateChangeResponse {
  created: boolean;
  eventPublished: boolean;
  message: string;
  asset: Asset;
}

export interface ResetDemoResponse {
  removedSimulatedAsset: boolean;
  resetTicketApprovals: number;
  message: string;
  timestamp: string;
}

export class ApiError extends Error {
  status: number;
  errorCode?: string;
  target?: string;

  constructor(
    status: number,
    message: string,
    errorCode?: string,
    target?: string
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
    this.target = target;
  }
}

async function requestJson<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
    });

    if (!response.ok) {
      let message = `Request failed with HTTP ${response.status}`;
      let errorCode: string | undefined;
      let target: string | undefined;
      try {
        const errBody = (await response.json()) as {
          message?: string;
          error?: string;
          target?: string;
        };
        if (errBody.message) message = errBody.message;
        if (errBody.error) errorCode = errBody.error;
        if (errBody.target) target = errBody.target;
      } catch {
        // Leave fallback status message
      }
      throw new ApiError(response.status, message, errorCode, target);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(
      0,
      `Unable to reach SurfaceWatch backend at ${API_BASE_URL}.`
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export const api = {
  getHealth: () => requestJson<HealthResponse>("/api/health"),
  getOverview: () => requestJson<OverviewResponse>("/api/overview"),
  getAssets: (shadowOnly = false) =>
    requestJson<Asset[]>(shadowOnly ? "/api/assets?shadowOnly=true" : "/api/assets"),
  getApis: (undocumentedOnly = false) =>
    requestJson<ApiEndpoint[]>(
      undocumentedOnly ? "/api/apis?undocumentedOnly=true" : "/api/apis"
    ),
  getTechnologies: () => requestJson<Technology[]>("/api/technologies"),
  getVulnerabilities: (applicableOnly = false) =>
    requestJson<VulnerabilityFinding[]>(
      applicableOnly
        ? "/api/vulnerabilities?applicableOnly=true"
        : "/api/vulnerabilities"
    ),
  approveTicket: (id: number) =>
    requestJson<VulnerabilityFinding>(`/api/vulnerabilities/${id}/approve-ticket`, {
      method: "POST",
      headers: { "X-Actor": "secops-dashboard" },
    }),
  getThirdParties: () =>
    requestJson<ThirdPartyDependency[]>("/api/third-parties"),
  getEvents: () => requestJson<ScanEvent[]>("/api/events"),
  getAuditLogs: () => requestJson<AuditLog[]>("/api/audit-logs"),
  getAllowlist: () => requestJson<AllowlistEntry[]>("/api/allowlist"),
  getGraph: () => requestJson<GraphResponse>("/api/graph"),
  getEvaluation: () => requestJson<EvaluationResponse>("/api/evaluation"),
  discover: (target: string, mode: "mock" | "passive" = "mock") =>
    requestJson<DiscoverResponse>("/api/scans/discover", {
      method: "POST",
      headers: { "X-Actor": "secops-dashboard" },
      body: JSON.stringify({ target, mode }),
    }),
  simulateChange: () =>
    requestJson<SimulateChangeResponse>("/api/scans/simulate-change", {
      method: "POST",
      headers: { "X-Actor": "secops-dashboard" },
    }),
  resetDemo: () =>
    requestJson<ResetDemoResponse>("/api/demo/reset", {
      method: "POST",
      headers: { "X-Actor": "secops-dashboard" },
    }),
};

export function parseRiskBreakdown(
  json: string | null
): RiskScoreBreakdown | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as RiskScoreBreakdown;
  } catch {
    return null;
  }
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return `${Math.max(1, diffSec)}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString();
}
