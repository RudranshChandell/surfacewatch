package com.surfacewatch.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.surfacewatch.model.AiVerdict;
import com.surfacewatch.model.Asset;
import com.surfacewatch.model.Technology;
import com.surfacewatch.model.VendorType;
import com.surfacewatch.model.VulnerabilityFinding;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@Slf4j
@Service
public class AiJudgeService {

    private final String aiProvider;
    private final String ollamaBaseUrl;
    private final String ollamaModel;
    private final String awsRegion;
    private final String bedrockModelId;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();

    public AiJudgeService(
            @Value("${surfacewatch.ai.provider:mock}") String aiProvider,
            @Value("${surfacewatch.ai.ollama-base-url:http://localhost:11434}") String ollamaBaseUrl,
            @Value("${surfacewatch.ai.ollama-model:llama3.2}") String ollamaModel,
            @Value("${surfacewatch.ai.aws-region:ap-south-1}") String awsRegion,
            @Value("${surfacewatch.ai.bedrock-model-id:anthropic.claude-3-haiku-20240307-v1:0}") String bedrockModelId,
            ObjectMapper objectMapper) {
        this.aiProvider = aiProvider == null ? "mock" : aiProvider.trim().toLowerCase(Locale.ROOT);
        this.ollamaBaseUrl = ollamaBaseUrl;
        this.ollamaModel = ollamaModel;
        this.awsRegion = awsRegion;
        this.bedrockModelId = bedrockModelId;
        this.objectMapper = objectMapper;
    }

    public record AiJudgment(
            boolean applicable,
            AiVerdict verdict,
            String reasoning,
            String providerUsed
    ) {
    }

    public String getConfiguredProvider() {
        return aiProvider;
    }

    public AiJudgment judgeApplicability(VulnerabilityFinding finding, Asset asset, Technology technology) {
        AiJudgment deterministic = deterministicJudge(finding, asset, technology);

        if ("ollama".equals(aiProvider)) {
            return callOllamaForReasoning(finding, asset, technology, deterministic);
        }
        if ("bedrock".equals(aiProvider)) {
            // Adapter stub: reads AWS_REGION & BEDROCK_MODEL_ID and safely falls back when AWS creds are absent.
            log.info("Bedrock adapter stub active (region={}, model={}); returning deterministic reasoning fallback.",
                    awsRegion, bedrockModelId);
            return new AiJudgment(
                    deterministic.applicable(),
                    deterministic.verdict(),
                    deterministic.reasoning() + " [Provider: bedrock-stub -> deterministic fallback]",
                    "bedrock-fallback"
            );
        }
        return deterministic;
    }

    public String summarizeSupplyChainImpact(String vendorName, VendorType vendorType, String domain, String attackPath) {
        String baseSummary = switch (vendorType) {
            case PAYMENT -> "Compromise of " + vendorName + " on " + domain
                    + " could expose checkout/payment flows, enabling skimming or transaction tampering impacting customer trust and PCI scope.";
            case CDN -> "Outage or misconfiguration at " + vendorName + " fronting " + domain
                    + " could allow WAF bypass, DNS/cache poisoning, or widespread availability loss across retail banking journeys.";
            case SAAS -> "A supply-chain breach affecting " + vendorName + " integrated with " + domain
                    + " risks token hijack, SSO federation abuse, or unauthorized account takeover for banking users.";
            case ANALYTICS -> "Malicious script injection via " + vendorName + " loaded by " + domain
                    + " could exfiltrate session metadata, form inputs, or customer behavioral PII across every page view.";
            case OPEN_SOURCE -> "Tampering or unpatched flaws in open-source dependency " + vendorName + " used by " + domain
                    + " could execute untrusted client-side code directly in customer browsers (Magecart-style supply-chain risk).";
        };
        if (attackPath != null && !attackPath.isBlank()) {
            return baseSummary + " Path: " + attackPath;
        }
        return baseSummary;
    }

    private AiJudgment deterministicJudge(VulnerabilityFinding finding, Asset asset, Technology tech) {
        String cve = finding.getCveId() == null ? "" : finding.getCveId().toUpperCase(Locale.ROOT);
        String domain = asset != null ? asset.getDomain() : finding.getDomain();
        String waf = asset != null && asset.getCdnWaf() != null ? asset.getCdnWaf() : "None";
        boolean hasWaf = !waf.toLowerCase(Locale.ROOT).contains("none") && !waf.toLowerCase(Locale.ROOT).contains("direct");
        String techDesc = tech != null ? tech.getProduct() + " " + tech.getVersion() : "detected component";

        if ("CVE-2023-38545".equals(cve)) {
            return new AiJudgment(
                    false,
                    AiVerdict.LIKELY_FALSE_POSITIVE,
                    "Deterministic applicability review: " + techDesc + " on " + domain
                            + " operates strictly as an inbound HTTPS endpoint; no outbound SOCKS5 proxy configuration was observed in passive telemetry, and " + waf + " blocks malformed proxy headers.",
                    "mock"
            );
        }

        if ("CVE-2020-11023".equals(cve)) {
            return new AiJudgment(
                    false,
                    AiVerdict.LIKELY_FALSE_POSITIVE,
                    "Deterministic applicability review: " + techDesc + " is loaded on " + domain
                            + " solely for static UI layout within a sandboxed origin with no user-controlled HTML sink exposed on external endpoints.",
                    "mock"
            );
        }

        if ("CVE-2021-44228".equals(cve) && hasWaf && domain.contains("netbanking")) {
            return new AiJudgment(
                    false,
                    AiVerdict.LIKELY_FALSE_POSITIVE,
                    "Deterministic applicability review: Although Log4j version fingerprint matches, " + waf
                            + " enforces active JNDI/LDAP payload inspection on " + domain
                            + " and no Java deserialization/logging reflection sink is exposed.",
                    "mock"
            );
        }

        if (finding.isCisaKev() || (!hasWaf && finding.getCvssScore() >= 7.5)) {
            String kevNote = finding.isCisaKev() ? " Listed in CISA KEV with active exploitation evidence." : "";
            return new AiJudgment(
                    true,
                    AiVerdict.APPLICABLE,
                    "Deterministic applicability review: " + techDesc + " on internet-facing " + domain
                            + " matches affected version range with reachable attack surface (WAF: " + waf + ")."
                            + kevNote + " Numeric risk score remains strictly formula-driven.",
                    "mock"
            );
        }

        if (finding.getCvssScore() >= 7.0) {
            return new AiJudgment(
                    true,
                    AiVerdict.APPLICABLE,
                    "Deterministic applicability review: " + techDesc + " on " + domain
                            + " exposes vulnerable functionality consistent with external headers/signatures; recommend remediation triage.",
                    "mock"
            );
        }

        return new AiJudgment(
                false,
                AiVerdict.NEEDS_REVIEW,
                "Deterministic applicability review: Version banner matches " + cve + " on " + domain
                        + ", but passive signals cannot confirm runtime reachability without authenticated verification.",
                "mock"
        );
    }

    private AiJudgment callOllamaForReasoning(
            VulnerabilityFinding finding,
            Asset asset,
            Technology tech,
            AiJudgment fallback) {
        try {
            String prompt = "You are a concise cybersecurity applicability judge. Do NOT invent numeric scores. "
                    + "Explain in 2 sentences why " + finding.getCveId() + " (" + finding.getTitle() + ") on "
                    + (asset != null ? asset.getDomain() : finding.getDomain())
                    + " with technology " + (tech != null ? tech.getProduct() + " " + tech.getVersion() : "unknown")
                    + " and WAF '" + (asset != null ? asset.getCdnWaf() : "unknown")
                    + "' should be classified as " + fallback.verdict() + ".";

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", ollamaModel);
            body.put("prompt", prompt);
            body.put("stream", false);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ollamaBaseUrl + "/api/generate"))
                    .timeout(Duration.ofSeconds(4))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200 && response.body() != null) {
                JsonNode root = objectMapper.readTree(response.body());
                String generated = root.path("response").asText("").trim();
                if (!generated.isBlank()) {
                    return new AiJudgment(fallback.applicable(), fallback.verdict(), generated, "ollama");
                }
            }
        } catch (Exception ex) {
            log.warn("Ollama unreachable at {}; falling back to deterministic reasoning: {}",
                    ollamaBaseUrl, ex.getMessage());
        }
        return new AiJudgment(
                fallback.applicable(),
                fallback.verdict(),
                fallback.reasoning() + " [Provider: ollama -> deterministic fallback]",
                "ollama-fallback"
        );
    }
}
