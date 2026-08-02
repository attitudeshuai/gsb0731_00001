package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.Instant;

public record CanvasObjectDto(Long id, String objectUid, String type, JsonNode payload,
                              Integer zIndex, Boolean locked, Boolean hidden,
                              Long version,
                              Instant createdAt, Instant updatedAt) {
}
