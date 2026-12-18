package com.surfacewatch.controller;

import com.surfacewatch.model.ScanEvent;
import com.surfacewatch.repository.ScanEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class ScanEventController {

    private final ScanEventRepository scanEventRepository;

    @GetMapping
    public List<ScanEvent> latestEvents() {
        return scanEventRepository.findTop50ByOrderByCreatedAtDesc();
    }
}
