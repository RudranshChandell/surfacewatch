package com.surfacewatch.dto;

import java.util.List;
import java.util.Map;

public record GraphResponse(
        List<GraphNode> nodes,
        List<GraphEdge> edges
) {
    public record GraphNode(
            String id,
            String type,
            String label,
            String subtitle,
            String riskLevel,
            Map<String, Object> metadata
    ) {
    }

    public record GraphEdge(
            String id,
            String source,
            String target,
            String label
    ) {
    }
}
