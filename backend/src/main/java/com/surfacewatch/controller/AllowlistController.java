package com.surfacewatch.controller;

import com.surfacewatch.dto.CreateAllowlistRequest;
import com.surfacewatch.model.AllowlistEntry;
import com.surfacewatch.repository.AllowlistEntryRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/allowlist")
@RequiredArgsConstructor
public class AllowlistController {

    private final AllowlistEntryRepository allowlistEntryRepository;

    @GetMapping
    public List<AllowlistEntry> listAllowlist() {
        return allowlistEntryRepository.findAll();
    }

    @PostMapping
    public ResponseEntity<AllowlistEntry> createAllowlistEntry(@Valid @RequestBody CreateAllowlistRequest request) {
        String normalizedTarget = request.target().trim().toLowerCase(Locale.ROOT);
        while (normalizedTarget.endsWith(".")) {
            normalizedTarget = normalizedTarget.substring(0, normalizedTarget.length() - 1);
        }

        if (allowlistEntryRepository.existsByTargetIgnoreCase(normalizedTarget)) {
            throw new IllegalStateException("Allowlist entry already exists for target: " + normalizedTarget);
        }

        AllowlistEntry entry = allowlistEntryRepository.save(AllowlistEntry.builder()
                .target(normalizedTarget)
                .scopeType(request.scopeType())
                .owner(request.owner().trim())
                .addedBy(request.addedBy() == null || request.addedBy().isBlank() ? "admin" : request.addedBy().trim())
                .active(request.active() == null || request.active())
                .createdAt(Instant.now())
                .build());

        return ResponseEntity.status(HttpStatus.CREATED).body(entry);
    }
}
