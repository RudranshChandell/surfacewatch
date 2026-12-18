package com.surfacewatch.repository;

import com.surfacewatch.model.ScanEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ScanEventRepository extends JpaRepository<ScanEvent, Long> {
    List<ScanEvent> findTop50ByOrderByCreatedAtDesc();
}
