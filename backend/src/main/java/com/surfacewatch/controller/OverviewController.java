package com.surfacewatch.controller;

import com.surfacewatch.dto.OverviewResponse;
import com.surfacewatch.service.IntelligenceQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/overview")
@RequiredArgsConstructor
public class OverviewController {

    private final IntelligenceQueryService intelligenceQueryService;

    @GetMapping
    public OverviewResponse overview() {
        return intelligenceQueryService.getOverview();
    }
}
