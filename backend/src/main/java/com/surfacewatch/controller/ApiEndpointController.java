package com.surfacewatch.controller;

import com.surfacewatch.model.ApiEndpoint;
import com.surfacewatch.repository.ApiEndpointRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/apis")
@RequiredArgsConstructor
public class ApiEndpointController {

    private final ApiEndpointRepository apiEndpointRepository;

    @GetMapping
    public List<ApiEndpoint> listApis(
            @RequestParam(name = "undocumentedOnly", defaultValue = "false") boolean undocumentedOnly) {
        if (undocumentedOnly) {
            return apiEndpointRepository.findByDocumentedFalse();
        }
        return apiEndpointRepository.findAll();
    }
}
