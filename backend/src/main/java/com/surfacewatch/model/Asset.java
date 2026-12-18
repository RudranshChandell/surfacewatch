package com.surfacewatch.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "assets", indexes = {
        @Index(name = "idx_assets_parent_domain", columnList = "parentDomain"),
        @Index(name = "idx_assets_shadow", columnList = "isShadowAsset")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Asset {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String domain;

    @Column(length = 255)
    private String parentDomain;

    @Column(length = 64)
    private String ipAddress;

    @Column(length = 64)
    private String asn;

    @Column(length = 128)
    private String cdnWaf;

    @Column(length = 255)
    private String tlsIssuer;

    private Instant tlsExpiry;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private EnvironmentType environment;

    @Column(nullable = false)
    private boolean attributedToOrg;

    @Column(nullable = false)
    private double attributionConfidence;

    @Column(columnDefinition = "TEXT")
    private String attributionEvidence;

    @JsonProperty("isShadowAsset")
    @Column(nullable = false)
    private boolean isShadowAsset;

    @Column(nullable = false)
    private double riskScore;

    @Column(columnDefinition = "TEXT")
    private String riskBreakdownJson;

    @Column(nullable = false, updatable = false)
    private Instant firstSeenAt;

    @Column(nullable = false)
    private Instant lastSeenAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.firstSeenAt == null) {
            this.firstSeenAt = now;
        }
        if (this.lastSeenAt == null) {
            this.lastSeenAt = now;
        }
        if (this.environment == null) {
            this.environment = EnvironmentType.UNKNOWN;
        }
    }

    @PreUpdate
    void onUpdate() {
        this.lastSeenAt = Instant.now();
    }
}
