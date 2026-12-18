package com.surfacewatch.controller;

import com.surfacewatch.model.Technology;
import com.surfacewatch.repository.TechnologyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/technologies")
@RequiredArgsConstructor
public class TechnologyController {

    private final TechnologyRepository technologyRepository;

    @GetMapping
    public List<Technology> listTechnologies() {
        return technologyRepository.findAll();
    }
}
