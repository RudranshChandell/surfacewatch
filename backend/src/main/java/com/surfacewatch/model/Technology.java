package com.surfacewatch.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "technologies", indexes = {
        @Index(name = "idx_technologies_asset_id", columnList = "assetId")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Technology {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long assetId;

    @Column(nullable = false, length = 255)
    private String domain;

    @Column(nullable = false, length = 128)
    private String product;

    @Column(nullable = false, length = 64)
    private String version;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private TechCategory category;

    @Column(columnDefinition = "TEXT")
    private String evidence;

    @Column(nullable = false)
    private double confidence;
}
