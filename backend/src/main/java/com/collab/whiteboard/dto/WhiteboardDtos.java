package com.collab.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.Map;

/**
 * Whiteboard, canvas object, mindmap node and operation log payloads.
 */
public class WhiteboardDtos {

    public record CreateWhiteboardRequest(
            @NotBlank @Size(max = 128) String title,
            String background
    ) {}

    public record UpdateWhiteboardRequest(
            @NotBlank @Size(max = 128) String title,
            String background
    ) {}

    public record WhiteboardView(
            Long id,
            Long spaceId,
            String title,
            String background,
            Instant createdAt,
            Instant updatedAt
    ) {}

    // ----- Canvas objects -----
    public record CanvasObjectRequest(
            @NotBlank String objectUid,
            @NotBlank String type,
            Integer layerIndex,
            Boolean locked,
            Boolean hidden,
            Map<String, Object> data
    ) {}

    public record CanvasObjectView(
            Long id,
            Long whiteboardId,
            String objectUid,
            String type,
            Integer layerIndex,
            Boolean locked,
            Boolean hidden,
            Map<String, Object> data,
            Long createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {}

    // ----- Mindmap nodes -----
    public record MindmapNodeRequest(
            @NotBlank String nodeUid,
            String parentUid,
            String text,
            Boolean collapsed,
            String layout,
            Map<String, Object> style,
            Integer orderIndex
    ) {}

    public record MindmapNodeView(
            Long id,
            Long whiteboardId,
            String nodeUid,
            String parentUid,
            String text,
            Boolean collapsed,
            String layout,
            Map<String, Object> style,
            Integer orderIndex,
            Instant createdAt,
            Instant updatedAt
    ) {}

    // ----- Operation logs -----
    public record OperationLogView(
            Long id,
            Long whiteboardId,
            Long userId,
            Long seq,
            String opType,
            Map<String, Object> payload,
            Instant createdAt
    ) {}
}
