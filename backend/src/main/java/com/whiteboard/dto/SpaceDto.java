package com.whiteboard.dto;

import java.time.Instant;

public record SpaceDto(Long id, String name, Long ownerId, String ownerName,
                       Instant createdAt, Instant updatedAt) {
}
