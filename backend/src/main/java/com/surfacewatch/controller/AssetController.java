package com.surfacewatch.controller;

import com.surfacewatch.model.Asset;
import com.surfacewatch.repository.AssetRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/assets")
@RequiredArgsConstructor
public class AssetController {

    private final AssetRepository assetRepository;

    @GetMapping
    public List<Asset> listAssets(@RequestParam(name = "shadowOnly", defaultValue = "false") boolean shadowOnly) {
        if (shadowOnly) {
            return assetRepository.findByIsShadowAssetTrueOrderByRiskScoreDesc();
        }
        return assetRepository.findAllByOrderByRiskScoreDesc();
    }
}
