package com.whiteboard.dto;

import java.time.Instant;

public class CollabDtos {

    public record CursorMessage(
            Long userId,
            String username,
            String color,
            Double x,
            Double y,
            Long boardId
    ) {}

    public record OperationMessage(
            String opType,
            String objectId,
            Object payload,
            Long version,
            Long userId,
            String username,
            Instant timestamp
    ) {}

    public record PresenceMessage(
            Long userId,
            String username,
            String color,
            String status
    ) {}
}
