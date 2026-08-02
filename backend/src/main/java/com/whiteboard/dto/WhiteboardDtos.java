package com.whiteboard.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.List;

public class WhiteboardDtos {

    public record CreateBoardRequest(
            @NotBlank String title
    ) {}

    public record UpdateBoardRequest(
            String title,
            String thumbnail
    ) {}

    public record BoardDto(
            Long id,
            Long spaceId,
            String title,
            String thumbnail,
            Long version,
            Long createdBy,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record CanvasObjectDto(
            Long id,
            String objectId,
            String objectType,
            Object data,
            Integer zIndex,
            Boolean locked,
            Boolean visible,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record CanvasSnapshotDto(
            Long boardId,
            Long version,
            List<CanvasObjectDto> objects,
            List<MindmapNodeDto> mindmap
    ) {}

    public record UpsertObjectRequest(
            @NotBlank String objectId,
            @NotBlank String objectType,
            Object data,
            Integer zIndex,
            Boolean locked,
            Boolean visible
    ) {}

    public record MindmapNodeDto(
            String nodeId,
            String parentId,
            String title,
            String layout,
            Boolean collapsed,
            Integer sortOrder,
            Instant updatedAt
    ) {}

    public record UpsertNodeRequest(
            @NotBlank String nodeId,
            String parentId,
            @NotBlank String title,
            String layout,
            Boolean collapsed,
            Integer sortOrder
    ) {}
}
