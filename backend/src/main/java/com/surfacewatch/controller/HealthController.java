package com.surfacewatch.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final String serviceName;
    private final String aiProvider;

    public HealthController(
            @Value("${spring.application.name:surfacewatch-backend}") String serviceName,
            @Value("${surfacewatch.ai.provider:mock}") String aiProvider) {
        this.serviceName = serviceName;
        this.aiProvider = aiProvider;
    }

    @GetMapping("/health")
    public ResponseEntity<HealthResponse> health() {
        return ResponseEntity.ok(new HealthResponse("UP", serviceName, aiProvider));
    }

    public record HealthResponse(String status, String service, String aiProvider) {
    }
}
