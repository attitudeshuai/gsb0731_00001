package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.Instant;

public record MindmapNodeDto(Long id, String nodeUid, String parentUid, String content,
                             JsonNode style, Boolean collapsed, Integer sortOrder,
                             Instant createdAt, Instant updatedAt) {
}
