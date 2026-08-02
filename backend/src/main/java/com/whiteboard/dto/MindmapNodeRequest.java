package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;

public record MindmapNodeRequest(
        @NotBlank(message = "nodeUid 不能为空") String nodeUid,
        String parentUid,
        String content,
        JsonNode style,
        Boolean collapsed,
        Integer sortOrder) {
}
