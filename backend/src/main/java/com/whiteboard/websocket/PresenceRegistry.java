package com.whiteboard.websocket;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class PresenceRegistry {

    private final Map<Long, Set<Long>> boardUsers = new ConcurrentHashMap<>();

    public void join(Long boardId, Long userId) {
        boardUsers.computeIfAbsent(boardId, k -> ConcurrentHashMap.newKeySet()).add(userId);
    }

    public void leave(Long boardId, Long userId) {
        Set<Long> users = boardUsers.get(boardId);
        if (users != null) {
            users.remove(userId);
            if (users.isEmpty()) {
                boardUsers.remove(boardId);
            }
        }
    }

    public Set<Long> getUsers(Long boardId) {
        return boardUsers.getOrDefault(boardId, Set.of());
    }
}
