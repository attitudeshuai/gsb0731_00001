package com.collab.whiteboard.dto;

import java.util.Map;

/**
 * Generic realtime collaboration message exchanged over STOMP.
 *
 * <p>{@code type} examples: CURSOR, OBJECT_ADD, OBJECT_UPDATE, OBJECT_DELETE,
 * MINDMAP_UPDATE, PRESENCE_JOIN, PRESENCE_LEAVE, USERS.
 */
public record RealtimeMessage(
        String type,
        Long whiteboardId,
        Long userId,
        String username,
        String avatarColor,
        Map<String, Object> payload,
        Long timestamp
) {}
