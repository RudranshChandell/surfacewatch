package com.surfacewatch.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "third_party_dependencies", indexes = {
        @Index(name = "idx_third_party_asset_id", columnList = "assetId")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ThirdPartyDependency {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long assetId;

    @Column(nullable = false, length = 255)
    private String domain;

    @Column(nullable = false, length = 128)
    private String vendorName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private VendorType vendorType;

    @Column(nullable = false, length = 255)
    private String hostOrPackage;

    @Column(columnDefinition = "TEXT")
    private String attackPathSummary;

    @Column(columnDefinition = "TEXT")
    private String businessImpact;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Severity riskLevel;

    @Column(columnDefinition = "TEXT")
    private String evidence;

    @Column(nullable = false)
    private double confidence;
}
