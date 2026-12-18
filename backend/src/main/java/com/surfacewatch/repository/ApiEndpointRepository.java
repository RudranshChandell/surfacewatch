package com.surfacewatch.repository;

import com.surfacewatch.model.ApiEndpoint;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApiEndpointRepository extends JpaRepository<ApiEndpoint, Long> {
    List<ApiEndpoint> findByDocumentedFalse();
    List<ApiEndpoint> findByAssetId(Long assetId);
}
