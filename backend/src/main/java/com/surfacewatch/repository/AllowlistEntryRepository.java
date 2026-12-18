package com.surfacewatch.repository;

import com.surfacewatch.model.AllowlistEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AllowlistEntryRepository extends JpaRepository<AllowlistEntry, Long> {
    List<AllowlistEntry> findByActiveTrue();
    Optional<AllowlistEntry> findByTargetIgnoreCase(String target);
    boolean existsByTargetIgnoreCase(String target);
}
