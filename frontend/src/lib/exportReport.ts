import type {
  ApiEndpoint,
  Asset,
  EvaluationResponse,
  OverviewResponse,
  ThirdPartyDependency,
  VulnerabilityFinding,
} from "@/lib/api";

interface ReportData {
  overview: OverviewResponse | null;
  assets: Asset[];
  apis: ApiEndpoint[];
  vulnerabilities: VulnerabilityFinding[];
  thirdParties: ThirdPartyDependency[];
  evaluation: EvaluationResponse | null;
}

export function buildExecutiveReportMarkdown(data: ReportData): string {
  const { overview, assets, apis, vulnerabilities, thirdParties, evaluation } =
    data;
  const generatedAt = new Date().toISOString();

  const lines: string[] = [];
  lines.push("# SurfaceWatch — Executive Security Report");
  lines.push("");
  lines.push(`- **Generated:** ${generatedAt}`);
  lines.push("- **Scope:** `aurum-bank-mock.in` (seeded synthetic demo dataset)");
  lines.push(
    `- **AI Applicability Provider:** \`${overview?.aiProvider ?? "mock"}\``
  );
  lines.push(
    "- **Safety Note:** Passive, authorised-only discovery. Numeric risk scores are strictly formula-based; AI only judges applicability and explains reasoning."
  );
  lines.push("");

  lines.push("## 1. Executive Summary KPIs");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| :--- | :--- |");
  lines.push(`| Total Assets | ${overview?.totalAssets ?? assets.length} |`);
  lines.push(
    `| Shadow Assets | ${overview?.shadowAssets ?? assets.filter((a) => a.isShadowAsset).length} |`
  );
  lines.push(
    `| Undocumented APIs | ${overview?.undocumentedApis ?? apis.filter((a) => !a.documented).length} / ${overview?.totalApis ?? apis.length} |`
  );
  lines.push(
    `| Applicable CVEs | ${overview?.applicableCves ?? vulnerabilities.filter((v) => v.aiApplicable).length} / ${overview?.totalCves ?? vulnerabilities.length} |`
  );
  lines.push(
    `| AI-Filtered False Positives | ${overview?.filteredFalsePositives ?? vulnerabilities.filter((v) => v.aiVerdict === "LIKELY_FALSE_POSITIVE").length} |`
  );
  lines.push(
    `| Third-Party Dependencies | ${overview?.thirdPartyDependencies ?? thirdParties.length} |`
  );
  lines.push(
    `| Max / Average Risk Score | ${overview ? `${overview.maxRiskScore.toFixed(1)} / ${overview.averageRiskScore.toFixed(1)}` : "N/A"} |`
  );
  lines.push("");

  lines.push("## 2. Top Risky Assets & Shadow Assets");
  lines.push("");
  const sortedAssets = [...assets].sort((a, b) => b.riskScore - a.riskScore);
  const topAssets = sortedAssets.slice(0, 5);
  const shadowAssets = sortedAssets.filter((a) => a.isShadowAsset);
  const highlighted = [
    ...topAssets,
    ...shadowAssets.filter((s) => !topAssets.some((t) => t.id === s.id)),
  ];

  if (highlighted.length === 0) {
    lines.push("_No assets loaded._");
  } else {
    for (const asset of highlighted) {
      const shadowTag = asset.isShadowAsset ? " **[SHADOW ASSET]**" : "";
      lines.push(
        `- **\`${asset.domain}\`**${shadowTag} — Risk: **${asset.riskScore.toFixed(1)}/100**, Environment: \`${asset.environment}\`, WAF: ${asset.cdnWaf || "None"}, Attribution Confidence: ${Math.round(asset.attributionConfidence * 100)}%`
      );
      if (asset.attributionEvidence) {
        lines.push(`  - Evidence: \`${asset.attributionEvidence}\``);
      }
    }
  }
  lines.push("");

  const undocumentedApis = apis.filter((a) => !a.documented);
  if (undocumentedApis.length > 0) {
    lines.push("### Undocumented / Shadow APIs");
    lines.push("");
    for (const api of undocumentedApis) {
      lines.push(
        `- \`${api.method} ${api.path}\` on \`${api.domain}\` (\`${api.protocol}\`, exposure: \`${api.exposure}\`, auth: ${api.authRequired ? "required" : "MISSING"}) — ${api.evidence || "No evidence recorded"}`
      );
    }
    lines.push("");
  }

  lines.push("## 3. CVEs: Applicable vs. AI-Filtered False Positives");
  lines.push("");
  const applicableCves = vulnerabilities.filter((v) => v.aiApplicable);
  const filteredCves = vulnerabilities.filter(
    (v) => v.aiVerdict === "LIKELY_FALSE_POSITIVE"
  );

  lines.push("### Applicable CVEs (Prioritized for Remediation)");
  lines.push("");
  if (applicableCves.length === 0) {
    lines.push("_No applicable CVEs._");
  } else {
    for (const vuln of applicableCves) {
      const kev = vuln.cisaKev ? " | **CISA KEV**" : "";
      const approved = vuln.humanApprovedForTicket ? " | Ticket Approved" : "";
      lines.push(
        `- **${vuln.cveId}** (${vuln.title}) on \`${vuln.domain}\` — CVSS **${vuln.cvssScore.toFixed(1)}**, EPSS **${(vuln.epssScore * 100).toFixed(0)}%**${kev}${approved}`
      );
      if (vuln.aiReasoning) {
        lines.push(`  - Reasoning: ${vuln.aiReasoning}`);
      }
    }
  }
  lines.push("");

  lines.push("### AI-Filtered False Positives (Excluded from Asset Risk Inflation)");
  lines.push("");
  if (filteredCves.length === 0) {
    lines.push("_No filtered false positives._");
  } else {
    for (const vuln of filteredCves) {
      lines.push(
        `- **${vuln.cveId}** (${vuln.title}) on \`${vuln.domain}\` — CVSS ${vuln.cvssScore.toFixed(1)}, EPSS ${(vuln.epssScore * 100).toFixed(0)}%`
      );
      if (vuln.aiReasoning) {
        lines.push(`  - Reasoning: ${vuln.aiReasoning}`);
      }
    }
  }
  lines.push("");

  lines.push("## 4. Third-Party Supply-Chain Attack Paths");
  lines.push("");
  if (thirdParties.length === 0) {
    lines.push("_No third-party dependencies loaded._");
  } else {
    for (const dep of thirdParties) {
      lines.push(
        `- **${dep.vendorName}** (\`${dep.vendorType}\` | Risk: **${dep.riskLevel}**) — \`${dep.hostOrPackage}\` (via \`${dep.domain}\`)`
      );
      if (dep.attackPathSummary) {
        lines.push(`  - Path: ${dep.attackPathSummary}`);
      }
      if (dep.businessImpact) {
        lines.push(`  - Impact: ${dep.businessImpact}`);
      }
    }
  }
  lines.push("");

  lines.push("## 5. Evaluation Metrics");
  lines.push("");
  lines.push(
    "> _Computed live from PostgreSQL against the seeded synthetic `aurum-bank-mock.in` dataset. No unauthorized public targets are scanned._"
  );
  lines.push("");
  if (evaluation) {
    lines.push("| Evaluation Metric | Live Value |");
    lines.push("| :--- | :--- |");
    lines.push(
      `| False-Positive Reduction Rate | ${(evaluation.falsePositiveReductionRate * 100).toFixed(1)}% (${evaluation.filteredFalsePositives}/${evaluation.totalCves}) |`
    );
    lines.push(
      `| Shadow Assets Detected | ${evaluation.shadowAssetDetectionCount} |`
    );
    lines.push(
      `| Average Confidence Score | ${(evaluation.averageConfidenceScore * 100).toFixed(1)}% |`
    );
    lines.push(
      `| Total Evidence-Backed Findings | ${evaluation.totalEvidenceBackedFindings} |`
    );
    lines.push(
      `| Human-Approved Remediation Tickets | ${evaluation.humanApprovedTickets} |`
    );
  } else {
    lines.push("_Evaluation metrics unavailable._");
  }
  lines.push("");

  return lines.join("\n");
}

export function downloadExecutiveReport(data: ReportData): void {
  const markdown = buildExecutiveReportMarkdown(data);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "surfacewatch-executive-report.md";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
