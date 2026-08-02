package com.whiteboard.config;

import com.whiteboard.service.PresenceRegistry;
import org.springframework.context.ApplicationListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 监听 STOMP 会话断开，清理在线状态并广播最新在线列表。
 */
@Component
public class WebSocketPresenceListener implements ApplicationListener<SessionDisconnectEvent> {

    private final PresenceRegistry presenceRegistry;
    private final SimpMessagingTemplate messagingTemplate;

    public WebSocketPresenceListener(PresenceRegistry presenceRegistry, SimpMessagingTemplate messagingTemplate) {
        this.presenceRegistry = presenceRegistry;
        this.messagingTemplate = messagingTemplate;
    }

    @Override
    public void onApplicationEvent(SessionDisconnectEvent event) {
        String sessionId = event.getSessionId();
        if (sessionId == null) {
            return;
        }
        Long whiteboardId = presenceRegistry.removeBySession(sessionId);
        if (whiteboardId != null) {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("type", "PRESENCE");
            payload.put("users", presenceRegistry.users(whiteboardId));
            messagingTemplate.convertAndSend("/topic/whiteboard." + whiteboardId + ".presence", payload);
        }
    }
}
