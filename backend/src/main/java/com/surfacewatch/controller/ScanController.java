package com.surfacewatch.controller;

import com.surfacewatch.dto.DiscoverRequest;
import com.surfacewatch.dto.DiscoverResponse;
import com.surfacewatch.dto.SimulateChangeResponse;
import com.surfacewatch.service.DiscoveryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/scans")
@RequiredArgsConstructor
public class ScanController {

    private final DiscoveryService discoveryService;

    @PostMapping("/discover")
    public DiscoverResponse discover(
            @Valid @RequestBody DiscoverRequest request,
            @RequestHeader(value = "X-Actor", required = false, defaultValue = "api-client") String actor) {
        return discoveryService.discover(request, actor);
    }

    @PostMapping("/simulate-change")
    public SimulateChangeResponse simulateChange(
            @RequestHeader(value = "X-Actor", required = false, defaultValue = "api-client") String actor) {
        return discoveryService.simulateChange(actor);
    }
}
