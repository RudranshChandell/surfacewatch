package com.surfacewatch.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "api_endpoints", indexes = {
        @Index(name = "idx_api_endpoints_asset_id", columnList = "assetId"),
        @Index(name = "idx_api_endpoints_documented", columnList = "documented")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApiEndpoint {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long assetId;

    @Column(nullable = false, length = 255)
    private String domain;

    @Column(nullable = false, length = 255)
    private String path;

    @Column(nullable = false, length = 16)
    private String method;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ApiProtocol protocol;

    @Column(length = 32)
    private String version;

    @Column(nullable = false)
    private boolean authRequired;

    @Column(nullable = false)
    private boolean documented;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ApiExposure exposure;

    @Column(columnDefinition = "TEXT")
    private String evidence;

    @Column(nullable = false)
    private double confidence;
}
