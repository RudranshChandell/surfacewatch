package com.surfacewatch.repository;

import com.surfacewatch.model.ThirdPartyDependency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ThirdPartyDependencyRepository extends JpaRepository<ThirdPartyDependency, Long> {
    List<ThirdPartyDependency> findByAssetId(Long assetId);
}
