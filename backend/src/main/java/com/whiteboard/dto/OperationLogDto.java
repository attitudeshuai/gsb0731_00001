package com.whiteboard.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.Instant;

public record OperationLogDto(Long id, String opType, JsonNode payload,
                              String username, Instant createdAt) {
}
