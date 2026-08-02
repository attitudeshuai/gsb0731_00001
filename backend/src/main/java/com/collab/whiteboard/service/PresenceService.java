package com.collab.whiteboard.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Tracks which users are currently connected to each whiteboard.
 * Keyed by STOMP session id so disconnects can be resolved to a whiteboard.
 */
@Service
public class PresenceService {

    public record Presence(Long userId, String username, String avatarColor) {}

    /** whiteboardId -> (sessionId -> presence) */
    private final Map<Long, Map<String, Presence>> byBoard = new ConcurrentHashMap<>();
    /** sessionId -> whiteboardId */
    private final Map<String, Long> sessionBoard = new ConcurrentHashMap<>();

    public void join(Long whiteboardId, String sessionId, Long userId, String username, String avatarColor) {
        if (sessionId == null) return;
        byBoard.computeIfAbsent(whiteboardId, k -> new ConcurrentHashMap<>())
                .put(sessionId, new Presence(userId, username, avatarColor));
        sessionBoard.put(sessionId, whiteboardId);
    }

    public void leave(Long whiteboardId, String sessionId) {
        if (sessionId == null) return;
        Map<String, Presence> map = byBoard.get(whiteboardId);
        if (map != null) {
            map.remove(sessionId);
            if (map.isEmpty()) {
                byBoard.remove(whiteboardId);
            }
        }
        sessionBoard.remove(sessionId);
    }

    /** Resolves and removes a disconnected session, returning its whiteboard id (or null). */
    public Long onDisconnect(String sessionId) {
        Long whiteboardId = sessionBoard.remove(sessionId);
        if (whiteboardId != null) {
            Map<String, Presence> map = byBoard.get(whiteboardId);
            if (map != null) {
                map.remove(sessionId);
                if (map.isEmpty()) {
                    byBoard.remove(whiteboardId);
                }
            }
        }
        return whiteboardId;
    }

    public List<Presence> usersOf(Long whiteboardId) {
        Map<String, Presence> map = byBoard.get(whiteboardId);
        if (map == null) return List.of();
        // De-duplicate by userId (a user may have multiple sessions/tabs).
        Map<Long, Presence> distinct = new java.util.LinkedHashMap<>();
        for (Presence p : map.values()) {
            if (p.userId() != null) {
                distinct.putIfAbsent(p.userId(), p);
            }
        }
        return new ArrayList<>(distinct.values());
    }
}
