package com.surfacewatch.controller;

import com.surfacewatch.model.AuditAction;
import com.surfacewatch.model.AuditLog;
import com.surfacewatch.model.VulnerabilityFinding;
import com.surfacewatch.repository.AssetRepository;
import com.surfacewatch.repository.AuditLogRepository;
import com.surfacewatch.repository.VulnerabilityFindingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/demo")
@RequiredArgsConstructor
public class DemoController {

    private static final String SIMULATED_DOMAIN = "new-upi-gateway.aurum-bank-mock.in";

    private final AssetRepository assetRepository;
    private final VulnerabilityFindingRepository vulnerabilityFindingRepository;
    private final AuditLogRepository auditLogRepository;

    @PostMapping("/reset")
    @Transactional
    public Map<String, Object> resetDemo(
            @RequestHeader(value = "X-Actor", required = false, defaultValue = "secops-dashboard") String actor) {
        boolean removedSimulated = false;
        var simulatedOpt = assetRepository.findByDomainIgnoreCase(SIMULATED_DOMAIN);
        if (simulatedOpt.isPresent()) {
            assetRepository.delete(simulatedOpt.get());
            removedSimulated = true;
        }

        List<VulnerabilityFinding> allFindings = vulnerabilityFindingRepository.findAll();
        int resetTickets = 0;
        for (VulnerabilityFinding finding : allFindings) {
            if (finding.isHumanApprovedForTicket()) {
                finding.setHumanApprovedForTicket(false);
                resetTickets++;
            }
        }
        if (resetTickets > 0) {
            vulnerabilityFindingRepository.saveAll(allFindings);
        }

        String details = "Demo reset executed: removedSimulatedAsset=" + removedSimulated
                + " (" + SIMULATED_DOMAIN + "), resetTicketApprovals=" + resetTickets + ".";

        auditLogRepository.save(AuditLog.builder()
                .action(AuditAction.SCAN_REQUESTED)
                .target("aurum-bank-mock.in")
                .actor(actor == null || actor.isBlank() ? "secops-dashboard" : actor)
                .details(details)
                .timestamp(Instant.now())
                .build());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("removedSimulatedAsset", removedSimulated);
        body.put("resetTicketApprovals", resetTickets);
        body.put("message", removedSimulated || resetTickets > 0
                ? "Demo state reset cleanly."
                : "Demo state was already clean.");
        body.put("timestamp", Instant.now().toString());
        return body;
    }
}
