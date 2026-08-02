package com.whiteboard.websocket;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class WebSocketEventListener {

    private final PresenceRegistry presence;
    private final SimpMessagingTemplate messaging;
    private final Map<String, Long> sessionBoards = new ConcurrentHashMap<>();
    private final Map<String, Long> sessionUsers = new ConcurrentHashMap<>();

    public WebSocketEventListener(PresenceRegistry presence, SimpMessagingTemplate messaging) {
        this.presence = presence;
        this.messaging = messaging;
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();
        Long boardId = sessionId == null ? null : sessionBoards.remove(sessionId);
        Long userId = sessionId == null ? null : sessionUsers.remove(sessionId);
        if (boardId != null && userId != null) {
            presence.leave(boardId, userId);
            messaging.convertAndSend("/topic/board." + boardId + ".presence",
                    new com.whiteboard.dto.CollabDtos.PresenceMessage(
                            userId, "User", "#888888", "offline"));
        }
    }
}
