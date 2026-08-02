package com.whiteboard.dto;

import java.time.Instant;

public record WhiteboardDto(Long id, Long spaceId, String title,
                            Long createdBy, String createdByUsername,
                            Instant createdAt, Instant updatedAt) {
}
