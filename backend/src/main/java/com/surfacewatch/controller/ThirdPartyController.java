package com.surfacewatch.controller;

import com.surfacewatch.model.ThirdPartyDependency;
import com.surfacewatch.repository.ThirdPartyDependencyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/third-parties")
@RequiredArgsConstructor
public class ThirdPartyController {

    private final ThirdPartyDependencyRepository thirdPartyDependencyRepository;

    @GetMapping
    public List<ThirdPartyDependency> listThirdParties() {
        return thirdPartyDependencyRepository.findAll();
    }
}
