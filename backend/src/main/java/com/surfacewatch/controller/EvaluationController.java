package com.surfacewatch.controller;

import com.surfacewatch.dto.EvaluationResponse;
import com.surfacewatch.service.IntelligenceQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/evaluation")
@RequiredArgsConstructor
public class EvaluationController {

    private final IntelligenceQueryService intelligenceQueryService;

    @GetMapping
    public EvaluationResponse evaluation() {
        return intelligenceQueryService.getEvaluation();
    }
}
