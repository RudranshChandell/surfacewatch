package com.surfacewatch.controller;

import com.surfacewatch.dto.GraphResponse;
import com.surfacewatch.service.IntelligenceQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/graph")
@RequiredArgsConstructor
public class GraphController {

    private final IntelligenceQueryService intelligenceQueryService;

    @GetMapping
    public GraphResponse graph() {
        return intelligenceQueryService.getGraph();
    }
}
