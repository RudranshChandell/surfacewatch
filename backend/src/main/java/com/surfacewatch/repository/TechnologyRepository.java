package com.surfacewatch.repository;

import com.surfacewatch.model.Technology;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TechnologyRepository extends JpaRepository<Technology, Long> {
    List<Technology> findByAssetId(Long assetId);
}
