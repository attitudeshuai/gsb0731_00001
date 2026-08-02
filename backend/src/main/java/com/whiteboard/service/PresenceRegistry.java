package com.whiteboard.service;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 在线状态内存注册表：whiteboardId → sessionId → username。
 */
@Component
public class PresenceRegistry {

    private final Map<Long, Map<String, String>> presence = new ConcurrentHashMap<>();

    /** 登记在线，返回该白板当前在线用户名列表（去重） */
    public List<String> join(Long whiteboardId, String sessionId, String username) {
        presence.computeIfAbsent(whiteboardId, k -> new ConcurrentHashMap<>())
                .put(sessionId, username);
        return users(whiteboardId);
    }

    /** 按会话移除，返回受影响的白板 id；未找到返回 null */
    public Long removeBySession(String sessionId) {
        for (Map.Entry<Long, Map<String, String>> entry : presence.entrySet()) {
            if (entry.getValue().remove(sessionId) != null) {
                if (entry.getValue().isEmpty()) {
                    presence.remove(entry.getKey(), entry.getValue());
                }
                return entry.getKey();
            }
        }
        return null;
    }

    /** 该白板当前在线用户名列表（去重） */
    public List<String> users(Long whiteboardId) {
        Map<String, String> sessions = presence.get(whiteboardId);
        if (sessions == null) {
            return List.of();
        }
        return new ArrayList<>(sessions.values().stream().distinct().sorted().toList());
    }
}
